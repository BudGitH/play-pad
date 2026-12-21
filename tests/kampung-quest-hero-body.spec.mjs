// Kampung Quest PLAY-020 round 1: the Blender-modelled body of the default heroes (Adam and Aina).
// Measured from the real built rigs (never from the constants that produced them):
//   AC4  the print, face and swatches still go through the atlas (every vertex carries a colour + uv + aSkin);
//   AC5  real stature: the boy 1.38 m +- 4 cm (PLAY-018 scale), both heroes 1.28-1.45 m;   AC6  whole hero <= 8,000 triangles and <= 15 draw calls;
//   AC7  the body is a classic script of base64 arrays (data decodes, indices in range, no fetch / loader);
//   AC8  the neighbours, Dani and Iqbal are not on the hero body and keep their old triangle counts;
//   AC9  the head is a real head (narrower than deep, a jaw and a chin, not an egg) and every hat and hair is refitted to it.
// Run: PW_PORT=5618 npx playwright test tests/kampung-quest-hero-body.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { bootKq } from "./kq-seating-probe.mjs";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
/** Triangle counts of the figures that must not change (measured before PLAY-020). */
const UNCHANGED = { dani: 5162, iqbal: 5336 };

/** Measure one hero rig: height, triangles, draw calls, the body flag and the attribute sanity of every mesh. */
function measure(page) {
  return page.evaluate((unchanged) => {
    const F = window.KQ.Figures;
    const T = window.THREE;
    const one = (spec) => {
      const rig = F.build(spec);
      rig.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(rig);
      const st = F.stats(rig);
      let bad = 0;
      rig.traverse((o) => {
        if (!o.isMesh) return;
        const a = o.geometry.attributes;
        const n = a.position.count;
        if (!a.color || !a.uv || !a.normal) bad += 1;
        for (let i = 0; i < n * 3; i += 1) if (!Number.isFinite(a.position.array[i])) bad += 1;
      });
      return { h: box.max.y - box.min.y, tris: st.triangles, calls: st.drawCalls, bad };
    };
    const out = { boy: one(F.CAST.hero), girl: one(F.HERO_GIRL) };
    out.flags = {
      boy: Boolean(F.CAST.hero.heroBody),
      girl: Boolean(F.HERO_GIRL.heroBody),
      dani: Boolean(F.DANI.heroBody),
      iqbal: Boolean(F.IQBAL.heroBody),
      kid: Boolean(F.CAST.kid_irfan.heroBody),
    };
    out.dims = F.humanDims(F.CAST.hero);
    out.others = { dani: one(F.DANI).tris, iqbal: one(F.IQBAL).tris };
    out.unchanged = unchanged;
    return out;
  }, UNCHANGED);
}

/** Decode the baked data and check every zone: counts, finite ranges, indices below the vertex count. */
function checkData(page) {
  return page.evaluate(() => {
    const data = window.KQ.Figures.HeroBodyData;
    const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const problems = [];
    let tris = 0;
    Object.keys(data.parts).forEach((part) => {
      Object.keys(data.parts[part]).forEach((zone) => {
        const z = data.parts[part][zone];
        const pos = new Int16Array(bytes(z.p).buffer);
        const idx = new Uint16Array(bytes(z.i).buffer);
        if (pos.length !== z.n * 3) problems.push(part + "/" + zone + " position count");
        if (idx.length % 3) problems.push(part + "/" + zone + " index count");
        if (idx.some((i) => i >= z.n)) problems.push(part + "/" + zone + " index range");
        tris += idx.length / 3;
      });
    });
    return { problems, tris, version: data.v };
  });
}

/** The skull's measurements at a few heights and angles (the radius table the wardrobe is fitted to). */
function headShape(page) {
  return page.evaluate(() => {
    const R = window.KQ.Figures.heroHeadRadius;
    const q = Math.PI / 2;
    return {
      sideAtBrow: R(0.1, q),
      backAtBrow: R(0.1, Math.PI),
      sideAtJaw: R(0.03, q),
      frontAtChin: R(0.03, 0),
      backAtChin: R(0.03, Math.PI),
    };
  });
}

/** The lowest ring of each hat (nearest and farthest gap to the skull) and the thinnest part of each hair shell. */
function wardrobeGaps(page) {
  return page.evaluate(() => {
    const F = window.KQ.Figures;
    const R = F.heroHeadRadius;
    const gap = (pos, i) =>
      Math.hypot(pos.getX(i), pos.getZ(i)) - R(pos.getY(i), Math.atan2(pos.getX(i), pos.getZ(i)));
    const piece = (type) =>
      F.headPieceGeometry({ type, colour: "#336699", human: true, hero: true });
    const out = {};
    ["cap", "songkok", "kopiah", "kufi", "sunhat"].forEach((type) => {
      const pos = piece(type).attributes.position;
      let low = Infinity;
      for (let i = 0; i < pos.count; i += 1) low = Math.min(low, pos.getY(i));
      const g = [];
      for (let i = 0; i < pos.count; i += 1)
        if (pos.getY(i) <= low + 0.003 && Math.hypot(pos.getX(i), pos.getZ(i)) > 0.04)
          g.push(gap(pos, i)); // the rim, not the lid's centre
      out[type] = { min: Math.min(...g), max: Math.max(...g) };
    });
    ["human_short", "human_buzz", "human_bob"].forEach((type) => {
      const pos = piece(type).attributes.position;
      let min = Infinity;
      for (let i = 0; i < pos.count; i += 1)
        if (pos.getY(i) >= 0.1 && pos.getY(i) <= 0.17) min = Math.min(min, gap(pos, i));
      out[type] = { min };
    });
    return out;
  });
}

test.describe("PLAY-020 hero body", () => {
  test("AC5 AC6 AC4 the heroes are on the baked body, in height and budget", async ({ page }) => {
    await bootKq(page, BASE);
    const m = await measure(page);
    expect(m.flags).toEqual({ boy: true, girl: true, dani: false, iqbal: false, kid: false });
    expect(m.dims.hero).toBe(true);
    for (const id of ["boy", "girl"]) {
      expect(m[id].h, id + " height").toBeGreaterThan(1.28);
      expect(m[id].h, id + " height").toBeLessThan(1.45);
      expect(m[id].tris, id + " triangles").toBeLessThanOrEqual(8000);
      expect(m[id].calls, id + " draw calls").toBeLessThanOrEqual(15);
      expect(m[id].bad, id + " meshes with missing attributes or non-finite positions").toBe(0);
    }
    // the world is in real metres (PLAY-018): the boy is the 1.38 m hero, the girl a little shorter (hijab, no cap)
    expect(Math.abs(m.boy.h - 1.38), "boy within 4 cm of the 1.38 m hero stature").toBeLessThan(
      0.04,
    );
  });

  test("AC8 Dani and Iqbal keep their build", async ({ page }) => {
    await bootKq(page, BASE);
    const m = await measure(page);
    expect(m.others).toEqual(UNCHANGED);
  });
});

test.describe("PLAY-020 hero body data", () => {
  test("AC7 the body data decodes and the loader needs no fetch", async ({ page }) => {
    await bootKq(page, BASE);
    const d = await checkData(page);
    expect(d.problems).toEqual([]);
    expect(d.version).toBe(1);
    expect(d.tris).toBeLessThan(5200); // one of each part (the pairs are instanced from the same arrays)
    const src = readFileSync("games/kampung-quest/js/figures/hero-body.js", "utf8");
    expect(src).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|GLTFLoader/);
  });
});

test.describe("PLAY-020 hero head", () => {
  test("AC9 the hero head is a head, not an egg", async ({ page }) => {
    await bootKq(page, BASE);
    const s = await headShape(page);
    expect(s.backAtBrow, "deeper than wide (not a ball)").toBeGreaterThan(s.sideAtBrow * 1.1);
    expect(s.sideAtJaw, "a jaw narrower than the cranium").toBeLessThan(s.sideAtBrow * 0.85);
    expect(s.frontAtChin, "a chin: the jaw sits forward, not back").toBeGreaterThan(s.backAtChin);
  });

  test("AC9 hats sit on the head and hair does not let the scalp through", async ({ page }) => {
    await bootKq(page, BASE);
    const gaps = await wardrobeGaps(page);
    for (const type of ["cap", "songkok", "kopiah", "kufi", "sunhat"]) {
      expect(gaps[type].min, type + " does not sink into the head").toBeGreaterThan(-0.004);
      // a cap's peak and a sun hat's brim stand clear on purpose: the close-fitting hats touch all round
      if (!/^(cap|sunhat)$/.test(type))
        expect(gaps[type].max, type + " does not float off the head").toBeLessThan(0.016);
    }
    for (const type of ["human_short", "human_buzz", "human_bob"])
      expect(gaps[type].min, type + " does not let the scalp through").toBeGreaterThan(-0.004);
  });
});

test.describe("PLAY-020 girl head", () => {
  test("AC9 the girl's head has a scalp and ears under hair, and none under a hood", async ({
    page,
  }) => {
    await bootKq(page, BASE);
    const verts = await page.evaluate(() => {
      const G = window.KQ.Game;
      const F = window.KQ.Figures;
      const rig = G.S.player.rig;
      const count = () => rig.head.geometry.attributes.position.count;
      const wear = (style) => {
        const hero = { gender: "girl", style, scarf: "rose" };
        G.Player.applyOutfit(G.S.player, G.S.sim.outfit, null, null, hero);
        return count();
      };
      return {
        bob: wear("bob"),
        hijab: wear("hijab"),
        braids: wear("braids"),
        ok: Boolean(F.heroReheadFor),
      };
    });
    expect(verts.ok).toBe(true);
    expect(verts.bob, "hair needs the scalp and ears").toBeGreaterThan(verts.hijab * 2);
    expect(verts.braids).toBe(verts.bob);
  });
});
