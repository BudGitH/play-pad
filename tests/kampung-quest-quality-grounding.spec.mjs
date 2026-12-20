// Kampung Quest quality pass, "grounding" (owner feedback: stools hovering like discs, people sitting on bushes and
// on patches of grass). Three promises, each measured on the real scene:
//   AC6  every seat an NPC, a crowd extra or the hero can take is over a seat mesh (stool, bench, chair), never over
//        foliage, a hedge, a planter bed or bare grass; every picnic circle lies on a rug and out of the plants.
//   AC1  no prop hangs in the air: tests/kq-grounding-probe.mjs welds every static triangle into props, then checks
//        that each rests on something within 3 cm or is fixed to a wall / ceiling / another solid by design.
// Items still hanging in files other owners are editing (MRT signs, mosque lamps, HDB roof boxes) sit on KNOWN_OTHER
// below; the spec lists them so the day they are fixed the allow-list can shrink.
// Run: PW_PORT=5612 npx playwright test tests/kampung-quest-quality-grounding.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { bootGrounding } from "./kq-grounding-probe.mjs";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const HOLY = BASE + "&region=haramain";

/** Boxes (x0, z0, x1, z1) around floaters that live in files this area does not own. */
const KNOWN_OTHER = [
  [88, -52, 195, -36], // MRT station halls: sign boards, panels, lamps (centre-mrt*.js, new in this round)
  [-36, -52, -10, -36], // the west MRT station hall (centre-mrt-hall.js)
  [-31, -42, -29, -19], // mosque hanging lamps (mosque-inside.js)
  [-41, 19, -32, 52], // HDB block A rooftop plaster and bars (hdb.js / hdb-deck.js)
  [48, 49, 57, 52], // HDB block rooftop plaster and bars (hdb.js / hdb-deck.js)
];
const known = (f) =>
  KNOWN_OTHER.some(([x0, z0, x1, z1]) => f.x >= x0 && f.x <= x1 && f.z >= z0 && f.z <= z1);

/** Boot the game and install the probe; returns the page. */
async function boot(page, url) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await bootGrounding(page, url);
  return errors;
}

/** Per seat: is it over foliage, and what does a ray dropped from just above it hit first? */
function auditSeats(page) {
  return page.evaluate(() => {
    const G = window.KQ.Game;
    const T = window.THREE;
    const world = G.S.world;
    const meshes = [];
    world.group.traverse((o) => {
      if (o.isMesh && o.visible && !/^(sky|shadow|lampPools|contactShadows)/i.test(o.name || ""))
        meshes.push(o);
    });
    const rc = new T.Raycaster();
    const down = new T.Vector3(0, -1, 0);
    const bad = [];
    const seats = G.S.npcs.seats;
    seats.forEach((s) => {
      if (G.Seats.seatInFoliage(world, s)) {
        bad.push({ x: s.x, z: s.z, kind: s.kind, why: "foliage" });
        return;
      }
      rc.set(new T.Vector3(s.x, s.y + 0.3, s.z), down);
      const hit = rc.intersectObjects(meshes, false)[0];
      const name = hit ? hit.object.name || hit.object.material.name : "nothing";
      const dy = hit ? Math.abs(hit.point.y - s.y) : 9;
      const planted = /hedge|leaf|soil|grass|shrub|planter/i.test(name);
      if (dy > 0.15 || planted) bad.push({ x: s.x, z: s.z, y: s.y, kind: s.kind, name, dy });
    });
    return { count: seats.length, bad, rejected: G.Seats.rejected.length };
  });
}

/** Every picnic slot: does it have a rug, and is its spot clear of plants? */
function auditPicnics(page) {
  return page.evaluate(() => {
    const G = window.KQ.Game;
    const slots = G.S.crowd.slots.filter((s) => s.kind === "picnic");
    const rugs = [];
    G.S.scene.traverse((o) => {
      if (o.name === "picnicRugs") rugs.push(o.count);
    });
    const inPlants = slots.filter((s) => G.Seats.onFoliage(G.S.world, s.x, s.z));
    const noRug = slots.filter((s) => !s.rug);
    return { slots: slots.length, rugs, inPlants: inPlants.length, noRug: noRug.length };
  });
}

test("AC6 every seat is a real seat: none over a bush, hedge, bed or grass", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await boot(page, BASE);
  const r = await auditSeats(page);
  expect(r.count, "the world has seats to sit on").toBeGreaterThan(20);
  expect(
    r.bad,
    JSON.stringify(
      r.bad.map((b) => [b.kind, +b.x.toFixed(1), +b.z.toFixed(1), b.name, +(b.dy || 0).toFixed(2)]),
    ),
  ).toEqual([]);
  expect(errors).toEqual([]);
});

test("AC6 picnic circles sit on a rug and not in the plants", async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page, BASE);
  const r = await auditPicnics(page);
  expect(r.slots, "picnic circles exist").toBeGreaterThan(0);
  expect(r.rugs.length, "one rug mesh").toBe(1);
  expect(r.noRug).toBe(0);
  expect(r.inPlants).toBe(0);
});

test("AC6 a seat dropped in a bush is refused (the validator itself)", async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page, BASE);
  const r = await page.evaluate(() => {
    const G = window.KQ.Game;
    const w = G.S.world;
    const shrubs = [];
    w.group.traverse((o) => {
      if (o.name === "shrubs" && o.isInstancedMesh) shrubs.push(o);
    });
    if (!shrubs.length) return { skipped: true };
    const m = new window.THREE.Matrix4();
    shrubs[0].getMatrixAt(0, m);
    const x = m.elements[12];
    const z = m.elements[14];
    return {
      onFoliage: G.Seats.onFoliage(w, x, z),
      seatInFoliage: G.Seats.seatInFoliage(w, { x, z, y: 0.45, heading: 0, kind: "bench" }),
    };
  });
  expect(r.skipped || (r.onFoliage && r.seatInFoliage)).toBeTruthy();
});

test("AC1 @slow no prop floats in the kampung and the town centre", async ({ page }) => {
  test.setTimeout(300_000);
  await boot(page, BASE);
  const r = await page.evaluate(() => window.__gp.scan());
  expect(r.tris, "the scan saw the world").toBeGreaterThan(100_000);
  const floating = r.floating.filter((f) => !known(f));
  expect(floating, JSON.stringify(floating.slice(0, 5))).toEqual([]);
});

test("AC1 @slow no prop floats in Makkah and Madinah", async ({ page }) => {
  test.setTimeout(300_000);
  await boot(page, HOLY);
  const r = await page.evaluate(() => window.__gp.scan());
  expect(r.tris, "the scan saw the world").toBeGreaterThan(100_000);
  expect(r.floating, JSON.stringify(r.floating.slice(0, 5))).toEqual([]);
});
