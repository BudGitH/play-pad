// Kampung Quest PLAY-022: the cast neighbours, guides, helpers, event actors and the home family wear the heroes' skull,
// shoulders and limbs (features/kampung-quest-npc-model/). Measured from the real built rigs, never from the constants:
//   AC1  the head is a skull (deeper than wide, a jaw narrower than the cranium, a chin forward, a nose, ears);
//   AC2  the torso has shoulders (>= 1.15x its narrowest ring);
//   AC3  hair, beard, hoods and hats sit on that skull (nothing sunk into it);
//   AC4  the face atlas still maps (every uv inside the atlas);
//   AC5  (real scale, seating and poses: the quality-scale and seating specs, run unchanged)
//   AC6  Dani, Iqbal and both default heroes are not on the NPC look, and Dani / Iqbal keep their triangle counts;
//   AC7  an NPC stays <= 8,100 triangles (the hero budget; the heaviest was 7,126 before).
// Run: PW_PORT=5630 npx playwright test tests/kampung-quest-npc-model.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import {
  figureScripts,
  auditSources,
} from "../features/kampung-quest-playability/figures/audit-lib.mjs";

/** The triangle counts of Dani and Iqbal measured before PLAY-022 (they are never humanised). */
const UNCHANGED = { dani: 5162, iqbal: 5336 };
/** The default hero's cap and a hatted hero head as built before PLAY-022: [vertices, indices, checksum]. */
const HERO_PIECES = { cap: [1579, 4182, 826.1196], songkok: [214, null, null] };
/** Cast members whose whole head is built (men, boys): the hooded women's head mesh is the front of the face only. */
const FULL_HEADS = ["pakcik_rahman", "uncle_lim", "mr_tan", "kid_irfan", "kid_wei", "barber_raju"];

/** A blank page with three.js and the figures (data, sim, figures layers) loaded. */
async function figuresPage(page, baseURL) {
  await page.goto("/games/kampung-quest/assets/audio/azan_license.txt");
  const scripts = figureScripts(baseURL.replace(/\/$/, "")).join("");
  await page.setContent(`<!doctype html><html><body>${scripts}</body></html>`, {
    waitUntil: "load",
  });
  for (const content of auditSources()) await page.addScriptTag({ content });
}

/** Browser-side: the head mesh's shape facts for each full-head neighbour (head space, chin at the origin). */
function headShapes(ids) {
  const F = window.KQ.Figures;
  return ids.map((id) => {
    const p = F.build(F.CAST[id]).userData.rig.head.geometry.attributes.position;
    const band = (y0, y1) => {
      const b = { xmax: 0, zmax: -9, zmin: 9 };
      for (let i = 0; i < p.count; i += 1) {
        const y = p.getY(i);
        const r = Math.hypot(p.getX(i), p.getZ(i));
        if (y < y0 || y > y1 || r < 0.02 || r > 0.12) continue;
        b.xmax = Math.max(b.xmax, Math.abs(p.getX(i)));
        b.zmax = Math.max(b.zmax, p.getZ(i));
        b.zmin = Math.min(b.zmin, p.getZ(i));
      }
      return b;
    };
    const brow = band(0.1, 0.13);
    const jaw = band(0.03, 0.045);
    const ears = [0, 0];
    let nose = 0;
    for (let i = 0; i < p.count; i += 1) {
      if (Math.abs(p.getX(i)) > 0.083 && p.getY(i) > 0.06 && p.getY(i) < 0.11)
        ears[p.getX(i) > 0 ? 0 : 1] += 1;
      if (p.getZ(i) > 0.09 && Math.abs(p.getX(i)) < 0.02 && p.getY(i) > 0.07 && p.getY(i) < 0.1)
        nose += 1;
    }
    return {
      id,
      depthAtBrow: brow.zmax - brow.zmin,
      widthAtBrow: brow.xmax * 2,
      widthAtJaw: jaw.xmax * 2,
      frontAtJaw: jaw.zmax,
      backAtJaw: jaw.zmin,
      ears,
      nose,
    };
  });
}

/** Browser-side: the widest ring at the shoulder row and the narrowest ring below it, from a rig's torso mesh. */
function shoulderRings(rig) {
  const tp = rig.torso.geometry.attributes.position;
  const sy = rig.dims.shoulderY;
  const rings = {};
  for (let i = 0; i < tp.count; i += 1) {
    const k = Math.round(tp.getY(i) * 500); // a ring every 2 mm
    rings[k] = Math.max(rings[k] || 0, Math.abs(tp.getX(i)) * 2);
  }
  const keys = Object.keys(rings);
  const below = keys.filter((k) => k / 500 < sy - 0.03 && rings[k] > 0.05).map((k) => rings[k]);
  const at = keys.filter((k) => Math.abs(k / 500 - sy) < 0.03).map((k) => rings[k]);
  return { shoulder: Math.max(...at), narrowest: Math.min(...below) };
}

/** Browser-side: head uvs outside the face atlas cell, and the visible triangles of a built figure. */
function headUvsAndTris(g, rig) {
  let tris = 0;
  g.traverse((o) => {
    if (o.isMesh && o.visible && o.geometry.index) tris += o.geometry.index.count / 3;
  });
  const hp = rig.head.geometry.attributes;
  let uvBad = 0;
  for (let i = 0; i < hp.uv.count; i += 1) {
    const u = hp.uv.getX(i);
    const v = hp.uv.getY(i);
    if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) uvBad += 1;
  }
  return { tris, uvBad };
}

/** Browser-side: every non-hero cast member (neighbours, guides, helpers, actors, family): look flag, uvs, shoulders, triangles. */
function castFacts() {
  const F = window.KQ.Figures;
  return Object.keys(F.CAST)
    .filter((id) => id !== "hero")
    .map((id) => {
      const g = F.build(F.CAST[id]);
      const rig = g.userData.rig;
      return {
        id,
        look: Boolean(rig.faceSpec.heroLook),
        headHero: Boolean(rig.spec.head.hero),
        ...headUvsAndTris(g, rig),
        ...shoulderRings(rig),
      };
    });
}

/** Browser-side: hair, facial hair and close hats of every neighbour: vertices sunk into the skull.
 *  Hoods (their opening hugs the cheek) and caps (a peak, an inner lid) are audited by the figures spec's `checkPiece`. */
function sunkInSkull() {
  const F = window.KQ.Figures;
  return Object.keys(F.CAST)
    .filter(
      (id) => id !== "hero" && F.CAST[id].head.hero && !/^tudung|^cap$/.test(F.CAST[id].head.type),
    )
    .map((id) => {
      const p = F.headPieceGeometry(F.CAST[id].head).attributes.position;
      let sunk = 0;
      for (let i = 0; i < p.count; i += 1) {
        const y = p.getY(i);
        const rho = Math.hypot(p.getX(i), p.getZ(i));
        if (y < 0.02 || y > 0.15 || rho < 0.03) continue;
        if (rho < F.heroHeadRadius(y, Math.atan2(p.getX(i), p.getZ(i))) - 0.006) sunk += 1;
      }
      return { id, sunk };
    });
}

/** Browser-side: who is on the NPC look, and the triangles of Dani / Iqbal. */
function lookFlags() {
  const F = window.KQ.Figures;
  const tris = (spec) => {
    let n = 0;
    F.build(spec).traverse((o) => {
      if (o.isMesh && o.visible && o.geometry.index) n += o.geometry.index.count / 3;
    });
    return n;
  };
  /** A head piece's vertex count, index count and a position checksum (a change to the hero's hat shows here). */
  const pieceSum = (head) => {
    const g = F.headPieceGeometry(head);
    const p = g.attributes.position;
    let sum = 0;
    for (let i = 0; i < p.count; i += 1) sum += p.getX(i) + 2 * p.getY(i) + 3 * p.getZ(i);
    return [p.count, g.index.count, Math.round(sum * 1e4) / 1e4];
  };
  return {
    hero: Boolean(F.CAST.hero.heroLook),
    girl: Boolean(F.HERO_GIRL.heroLook),
    dani: Boolean(F.DANI.heroLook),
    iqbal: Boolean(F.IQBAL.heroLook),
    daniHead: Boolean(F.DANI.head && F.DANI.head.hero),
    iqbalHead: Boolean(F.IQBAL.head && F.IQBAL.head.hero),
    heroCap: pieceSum(F.CAST.hero.head),
    heroSongkok: pieceSum(
      F.humanizeHead({ type: "songkok", colour: "#1c1c22", hair: "#3a2416" }, true),
    ),
    daniTris: tris(F.DANI),
    iqbalTris: tris(F.IQBAL),
  };
}

test.describe("PLAY-022 NPC skull", () => {
  test("AC1 a neighbour's head is a skull", async ({ page, baseURL }) => {
    await figuresPage(page, baseURL);
    const rows = await page.evaluate(headShapes, FULL_HEADS);
    expect(rows.length).toBe(FULL_HEADS.length);
    for (const s of rows) {
      expect(s.depthAtBrow, s.id + ": deeper than wide").toBeGreaterThan(s.widthAtBrow * 1.03);
      expect(s.widthAtJaw, s.id + ": a jaw narrower than the cranium").toBeLessThan(
        s.widthAtBrow * 0.85,
      );
      expect(s.frontAtJaw, s.id + ": a chin").toBeGreaterThan(-s.backAtJaw);
      expect(Math.min(...s.ears), s.id + ": an ear on each side").toBeGreaterThanOrEqual(3);
      expect(s.nose, s.id + ": a nose").toBeGreaterThan(2);
    }
  });

  test("AC1 AC2 AC4 AC7 every neighbour is on the look, has shoulders, maps its face, fits the budget", async ({
    page,
    baseURL,
  }) => {
    await figuresPage(page, baseURL);
    // the helpers are plain functions: make them page globals so castFacts can call them
    await page.addScriptTag({ content: shoulderRings.toString() + headUvsAndTris.toString() });
    const rows = await page.evaluate(castFacts);
    expect(rows.length, "the whole cast is audited").toBeGreaterThan(40);
    for (const r of rows) {
      expect(r.look, r.id + ": on the hero look").toBe(true);
      expect(r.headHero, r.id + ": head flagged hero").toBe(true);
      expect(r.uvBad, r.id + ": every uv inside the face atlas").toBe(0);
      expect(r.shoulder, r.id + ": shoulders wider than the narrowest ring").toBeGreaterThan(
        r.narrowest * 1.15,
      );
      expect(r.tris, r.id + ": triangle budget").toBeLessThanOrEqual(8100);
    }
  });
});

test.describe("PLAY-022 NPC hair", () => {
  test("AC3 hair, beards and close hats do not sink into the skull", async ({ page, baseURL }) => {
    await figuresPage(page, baseURL);
    const rows = await page.evaluate(sunkInSkull);
    expect(rows.length).toBeGreaterThan(20);
    for (const r of rows)
      expect(r.sunk, r.id + ": vertices inside the skull").toBeLessThanOrEqual(4);
  });
});

test.describe("PLAY-022 who is left alone", () => {
  test("AC6 the heroes, Dani and Iqbal are not on the NPC look", async ({ page, baseURL }) => {
    await figuresPage(page, baseURL);
    const f = await page.evaluate(lookFlags);
    expect(f.dani, "Dani").toBe(false);
    expect(f.iqbal, "Iqbal").toBe(false);
    expect(f.daniHead || f.iqbalHead, "their heads are not the hero skull").toBe(false);
    expect(f.hero || f.girl, "the heroes use heroBody, not heroLook").toBe(false);
    expect(f.heroCap.slice(0, 2), "the hero's cap is as it was").toEqual(
      HERO_PIECES.cap.slice(0, 2),
    );
    expect(f.heroCap[2], "the hero's cap, vertex by vertex").toBeCloseTo(HERO_PIECES.cap[2], 2);
    expect(f.heroSongkok[0], "a hero's songkok with nape hair is as it was").toBe(
      HERO_PIECES.songkok[0],
    );
    expect(f.daniTris).toBe(UNCHANGED.dani);
    expect(f.iqbalTris).toBe(UNCHANGED.iqbal);
  });
});
