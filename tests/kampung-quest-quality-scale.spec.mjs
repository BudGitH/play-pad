// Kampung Quest quality pass, "relative scale" (AC15, owner: "the humanoid is smaller than the pots, the pans
// and the tables; make everything relative"). The world is in real metres, so the figures must be real people:
//   * adult man ~1.70 m, adult woman ~1.58 m, elders 1.60 / 1.52, cast kids ~1.34, little Adik ~1.12, the hero
//     ~1.38, the instanced crowd to the same statures;
//   * counter 0.90 m, table 0.75 m (hawker table top 0.895 on a 0.147 floor is the hawker's own, 0.75 above it),
//     stool 0.45 m, door lintel 2.1 m, each within 10 % of the reference.
// Heights are MEASURED from the real meshes (a Box3 of the built rig, a ray down onto the furniture), never read
// from the constants that produced them.
// Run: PW_PORT=5618 npx playwright test tests/kampung-quest-quality-scale.spec.mjs --project=kampung-quest
/* eslint-disable max-lines-per-function -- the describe block holds the four tests */
import { test, expect } from "@playwright/test";
import { bootKq } from "./kq-seating-probe.mjs";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const TOL = 0.1;

/** [cast id, target height in metres]. */
const FIGURES = [
  ["pakcik_rahman", 1.7],
  ["hawker_ali", 1.7],
  ["imam_hakim", 1.7],
  ["uncle_lim", 1.7],
  ["makcik_siti", 1.58],
  ["aunty_mei", 1.58],
  ["dr_nurul", 1.58],
  ["atuk", 1.6],
  ["nenek", 1.52],
  ["kid_irfan", 1.34],
  ["kid_aisyah", 1.34],
  ["kid_wei", 1.34],
  ["home_adik", 1.12],
  ["hero", 1.38],
  ["hero_girl", 1.38],
  ["dani", 1.35],
];

/** Heights of the built rigs, by id (the standing pose, hair and shoes included). */
function measureFigures(page, ids) {
  return page.evaluate((list) => {
    const F = window.KQ.Figures;
    const T = window.THREE;
    const out = {};
    list.forEach((id) => {
      const spec = { hero_girl: F.HERO_GIRL, dani: F.DANI }[id] || id;
      let rig;
      try {
        rig = F.build(spec);
      } catch (e) {
        out[id] = null;
        return;
      }
      rig.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(rig);
      out[id] = box.max.y - box.min.y;
    });
    return out;
  }, ids);
}

/** Crowd statures: the baked unit body times the sampled outfit scale, for adults of each sex and kids. */
function measureCrowd(page) {
  return page.evaluate(() => {
    const KQ = window.KQ;
    const F = KQ.Figures;
    const T = window.THREE;
    const kit = F.CrowdKit.create(new T.Scene(), 1);
    const unit = {};
    /** The drawn height of the body an outfit wears, head piece included, at scale 1. */
    const bodyOf = (o) => {
      const id = F.CrowdCast.bodyOf(o);
      if (unit[id]) return unit[id];
      F.CrowdKit.begin(kit);
      const at = { x: 0, y: 0, z: 0, heading: 0, scale: 1, pose: "idle", phase: 0, kid: o.kid };
      F.CrowdKit.add(kit, {
        ...at,
        outfit: { ...o, head: /^tudung/.test(o.head) ? o.head : "none" },
      });
      const ys = window.KQCrowd.posed(kit).flatMap((m) => m.points.map((p) => p[1]));
      return (unit[id] = Math.max(...ys) - Math.min(...ys));
    };
    const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
    const stat = (age, female) => {
      const hs = [];
      for (let i = 0; i < 80; i += 1) {
        const o = KQ.Sim.Crowd.outfit("scale:" + age + female + i, age, female);
        hs.push(bodyOf(o) * (o.scale || 1));
      }
      return { mean: mean(hs), min: Math.min(...hs), max: Math.max(...hs) };
    };
    return { man: stat("adult", false), woman: stat("adult", true), kid: stat("kid", false) };
  });
}

/** Furniture heights above the floor under them, measured with rays on the street and in the flat. */
function measureFurniture(page) {
  return page.evaluate(() => {
    const G = window.KQ.Game;
    const T = window.THREE;
    const world = G.S.world;
    const meshes = [];
    world.group.traverse((o) => {
      const there = o.visible || o.userData.span || /^batch:/.test(o.name); // cells of a far district are hidden, not gone
      if (o.isMesh && there && !/^(sky|shadow|lampPools|contactShadows)/i.test(o.name || ""))
        meshes.push(o);
    });
    const rc = new T.Raycaster();
    const down = new T.Vector3(0, -1, 0);
    const floorUnder = (x, z, y) => {
      rc.set(new T.Vector3(x, y, z), down);
      const hit = rc.intersectObjects(meshes, false)[0];
      return hit ? hit.point.y : null;
    };
    const stools = G.S.npcs.seats.filter((s) => s.kind === "stool");
    const heights = stools.map((s) => {
      const seatTop = floorUnder(s.x, s.z, s.y + 0.3); // the stool's own top surface
      const floor = seatTop === null ? null : floorUnder(s.x, s.z, seatTop - 0.12);
      const top = s.table ? floorUnder(s.table.x, s.table.z, s.table.top + 0.3) : null;
      const tf = top === null ? null : floorUnder(s.table.x, s.table.z, top - 0.12);
      return {
        stool: floor === null ? null : seatTop - floor,
        table: tf === null ? null : top - tf,
      };
    });
    return { n: stools.length, heights };
  });
}

/** Counter top and door lintel in the HDB flat (a ray down on the kitchen run, a ray up in the doorway). */
function measureFlat(page) {
  return page.evaluate(() => {
    const G = window.KQ.Game;
    const T = window.THREE;
    const h = G.Home.home();
    const o = h.origin;
    const meshes = [];
    h.group.traverse((m) => {
      if (m.isMesh) meshes.push(m);
    });
    h.group.updateMatrixWorld(true);
    const rc = new T.Raycaster();
    const ray = (x, y, z, dy) => {
      rc.set(new T.Vector3(o.x + x, y, o.z + z), new T.Vector3(0, dy, 0));
      const hit = rc.intersectObjects(meshes, false)[0];
      return hit ? hit.point.y : null;
    };
    const base = ray(8.6, 0.5, -1.3, -1); // the flat's floor
    const counter = ray(12.2, 1.4, -0.35, -1); // clear worktop, between the hob and the sink
    const lintel = ray(8.6, 1.0, 0.0, 1);
    return { base, counter, lintel };
  });
}

const near = (value, ref) => Math.abs(value - ref) / ref <= TOL;

test.describe("relative scale: people, furniture and doors in one real-metre world", () => {
  test.setTimeout(300_000);

  test("figures stand at real heights (men 1.70, women 1.58, elders, kids, hero)", async ({
    page,
  }) => {
    await bootKq(page, BASE);
    const got = await measureFigures(
      page,
      FIGURES.map((f) => f[0]),
    );
    const bad = FIGURES.filter(([id, ref]) => got[id] === null || !near(got[id], ref)).map(
      ([id, ref]) => `${id}: ${got[id] && got[id].toFixed(2)} m, want ${ref} m +-10%`,
    );
    expect(bad).toEqual([]);
    // the order of people holds: man > woman > kid > Adik
    expect(got.pakcik_rahman).toBeGreaterThan(got.makcik_siti);
    expect(got.makcik_siti).toBeGreaterThan(got.kid_irfan);
    expect(got.kid_irfan).toBeGreaterThan(got.home_adik);
  });

  test("the instanced crowd matches the same statures", async ({ page }) => {
    await bootKq(page, BASE);
    const c = await measureCrowd(page);
    expect(near(c.man.mean, 1.7), `crowd man ${c.man.mean}`).toBe(true);
    expect(near(c.woman.mean, 1.58), `crowd woman ${c.woman.mean}`).toBe(true);
    expect(c.kid.mean).toBeGreaterThan(1.15);
    expect(c.kid.max).toBeLessThan(1.5);
    expect(c.man.max).toBeLessThan(1.95);
    expect(c.woman.min).toBeGreaterThan(1.35);
  });

  test("hawker stools are 0.45 m and tables 0.75 m above their own floor", async ({ page }) => {
    await bootKq(page, BASE);
    const f = await measureFurniture(page);
    expect(f.n).toBeGreaterThan(4);
    const bad = [];
    f.heights.forEach((h, i) => {
      if (h.stool !== null && !near(h.stool, 0.45)) bad.push(`stool ${i}: ${h.stool.toFixed(3)}`);
      if (h.table !== null && !near(h.table, 0.75)) bad.push(`table ${i}: ${h.table.toFixed(3)}`);
    });
    expect(bad).toEqual([]);
  });

  test("the flat: counter 0.90 m, door 2.1 m, and the cook fits between them", async ({ page }) => {
    await bootKq(page, BASE);
    await page.evaluate(() => window.__kq.goHome({ instant: true }));
    await page.evaluate(() => window.__kq.step(300, true));
    const m = await measureFlat(page);
    expect(m.base).not.toBeNull();
    expect(near(m.counter - m.base, 0.9), `counter ${m.counter - m.base}`).toBe(true);
    expect(near(m.lintel - m.base, 2.1), `door ${m.lintel - m.base}`).toBe(true);
    const mum = await measureFigures(page, ["makcik_siti", "pakcik_rahman"]);
    expect(m.lintel - m.base - mum.pakcik_rahman).toBeGreaterThan(0.3); // a tall man clears the door
    expect(m.counter - m.base).toBeLessThan(mum.makcik_siti * 0.65); // a woman cooks at hip height
  });
});
