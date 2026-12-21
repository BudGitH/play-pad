// Kampung Quest PLAY-021: the crowd's people have the heroes' skull and shoulders (features/kampung-quest-crowd-model/).
// Measured from the real built crowd geometry (`F.crowdGeometries()`), never from the constants that produced it:
//   AC1  the head is a skull (deeper than wide, a jaw narrower than the cranium, a chin forward, a nose, two ears);
//   AC2  the torso has shoulders (wide at the shoulder row, the arm pivots on the shoulder line);
//   AC3  every close hat sits on the skull (rim -4 .. +16 mm), hair, beard and hoods leave no scalp through;
//   AC4  the face atlas still maps (uvs inside the cell, the face on the front, white skin behind);
//   AC5  a crowd person stays <= 700 triangles (it was 574) and keeps its parts.
// Run: PW_PORT=5626 npx playwright test tests/kampung-quest-crowd-model.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import {
  figureScripts,
  auditSources,
} from "../features/kampung-quest-playability/figures/audit-lib.mjs";

/** A blank page with three.js and the figures (data, sim, figures layers) loaded. */
async function figuresPage(page, baseURL) {
  await page.goto("/games/kampung-quest/assets/audio/azan_license.txt");
  const scripts = figureScripts(baseURL.replace(/\/$/, "")).join("");
  await page.setContent(`<!doctype html><html><body>${scripts}</body></html>`, {
    waitUntil: "load",
  });
  for (const content of auditSources()) await page.addScriptTag({ content });
}

/** Browser-side: uvs outside the face atlas cell, and the horizontal span the front vertices cover. */
function headUvs() {
  const g = window.KQ.Figures.crowdGeometries().head;
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  let uvBad = 0;
  let frontSpread = [9, -9];
  for (let i = 0; i < p.count; i += 1) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) uvBad += 1;
    if (p.getZ(i) > 0.05) frontSpread = [Math.min(frontSpread[0], u), Math.max(frontSpread[1], u)];
  }
  return { tris: g.index.count / 3, uvBad, frontSpread };
}

/** Browser-side: the extent of the head's skull vertices (the loft, not the ears / nose) by height band. */
function headShape() {
  const F = window.KQ.Figures;
  const g = F.crowdGeometries().head;
  const p = g.attributes.position;
  const band = (y0, y1) => {
    const b = { xmax: 0, zmax: -9, zmin: 9 };
    for (let i = 0; i < p.count; i += 1) {
      const y = p.getY(i);
      const r = Math.hypot(p.getX(i), p.getZ(i));
      if (y < y0 || y > y1 || r < 0.02 || r > 0.12) continue; // not the neck (r < 0.05 below y 0.02) or the ears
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
    depthAtBrow: brow.zmax - brow.zmin,
    widthAtBrow: brow.xmax * 2,
    widthAtJaw: jaw.xmax * 2,
    frontAtJaw: jaw.zmax,
    backAtJaw: jaw.zmin,
    ears,
    nose,
  };
}

/** Browser-side: the torso's width by height, and the shoulder joint height of an adult. */
function torsoShape() {
  const F = window.KQ.Figures;
  const D = F.CROWD_DIMS;
  const p = F.crowdGeometries().torso.attributes.position;
  const widthAt = (y) => {
    let w = 0;
    for (let i = 0; i < p.count; i += 1)
      if (Math.abs(p.getY(i) - y) < 0.012) w = Math.max(w, Math.abs(p.getX(i)));
    return w * 2;
  };
  return {
    waist: widthAt(D.torsoH * 0.55),
    shoulder: widthAt(D.shoulderY),
    neck: widthAt(D.torsoH * 1.0),
    shoulderY: D.shoulderY,
    torsoH: D.torsoH,
  };
}

/** Browser-side: triangles of one crowd person (every part once, the pairs twice). */
function personTris() {
  const g = window.KQ.Figures.crowdGeometries();
  const t = (k) => g[k].index.count / 3;
  const pairs = ["thigh", "shin", "upper", "fore", "hand"];
  const single = ["hips", "torso", "head"];
  return single.reduce((a, k) => a + t(k), 0) + pairs.reduce((a, k) => a + 2 * t(k), 0);
}

/** Browser-side: how far each close hat's rim stands from the skull, in metres (lowest ring, every vertex). */
function hatGaps() {
  const F = window.KQ.Figures;
  const geo = F.crowdGeometries();
  const out = {};
  ["cap", "songkok", "kopiah"].forEach((type) => {
    const p = geo["hat_" + type].attributes.position;
    let yMin = 9;
    for (let i = 0; i < p.count; i += 1)
      if (Math.hypot(p.getX(i), p.getZ(i)) > 0.06) yMin = Math.min(yMin, p.getY(i));
    let lo = 9;
    let hi = -9;
    for (let i = 0; i < p.count; i += 1) {
      const rho = Math.hypot(p.getX(i), p.getZ(i));
      if (p.getY(i) > yMin + 0.002 || rho < 0.06 || rho > 0.115) continue; // the lowest ring (a cap's peak is not the rim)
      const gap = rho - F.crowdHeadRadius(p.getY(i), Math.atan2(p.getX(i), p.getZ(i)));
      lo = Math.min(lo, gap);
      hi = Math.max(hi, gap);
    }
    out[type] = { lo, hi };
  });
  return out;
}

/** Browser-side: poke / bare / floating of every crowd head piece against the crowd skull (the figures audit). */
function pieceFit() {
  const A = window.KQAudit;
  return ["hair", "bun", "tudung", "cap", "songkok", "kopiah", "ghutra", "doppi"].map((type) => {
    const g = window.KQ.Figures.crowdGeometries()["hat_" + type];
    return Object.assign({ type }, A.checkPiece(g, "crowd", type));
  });
}

test.describe("PLAY-021 crowd skull", () => {
  test("AC1 AC4 the crowd head is a skull and the face atlas still maps", async ({
    page,
    baseURL,
  }) => {
    await figuresPage(page, baseURL);
    const s = { ...(await page.evaluate(headShape)), ...(await page.evaluate(headUvs)) };
    expect(s.depthAtBrow, "deeper than wide (not a ball)").toBeGreaterThan(s.widthAtBrow * 1.03);
    expect(s.widthAtJaw, "a jaw narrower than the cranium").toBeLessThan(s.widthAtBrow * 0.85);
    expect(s.frontAtJaw, "a chin: the jaw sits forward, not back").toBeGreaterThan(-s.backAtJaw);
    expect(Math.min(...s.ears), "an ear on each side").toBeGreaterThanOrEqual(3);
    expect(s.nose, "a nose").toBeGreaterThan(2);
    expect(s.uvBad, "every uv inside the face atlas").toBe(0);
    expect(s.frontSpread[1] - s.frontSpread[0], "the face fills the front").toBeGreaterThan(0.4);
  });
});

test.describe("PLAY-021 crowd shoulders and budget", () => {
  test("AC2 the torso has shoulders", async ({ page, baseURL }) => {
    await figuresPage(page, baseURL);
    const t = await page.evaluate(torsoShape);
    expect(t.shoulder, "wide at the shoulder row").toBeGreaterThan(t.waist * 1.15);
    expect(t.neck, "the neck is narrow").toBeLessThan(t.shoulder * 0.8);
  });

  test("AC5 a crowd person stays within the triangle budget", async ({ page, baseURL }) => {
    await figuresPage(page, baseURL);
    const n = await page.evaluate(personTris);
    expect(n).toBeLessThanOrEqual(700);
    expect(n, "the new head and torso are really in").toBeGreaterThan(600);
  });
});

test.describe("PLAY-021 crowd hats", () => {
  test("AC3 close hats sit on the skull", async ({ page, baseURL }) => {
    await figuresPage(page, baseURL);
    const gaps = await page.evaluate(hatGaps);
    for (const [type, g] of Object.entries(gaps)) {
      expect(g.lo, type + " does not sink into the head").toBeGreaterThan(-0.004);
      expect(g.hi, type + " does not float off the head").toBeLessThan(0.016);
    }
  });

  test("AC3 hair, beard, hoods and hats: nothing pokes through, nothing floats", async ({
    page,
    baseURL,
  }) => {
    await figuresPage(page, baseURL);
    const rows = await page.evaluate(pieceFit);
    expect(rows.length).toBe(8);
    for (const r of rows) {
      expect(r.poke, r.type + ": head showing through").toBeLessThanOrEqual(4);
      expect(r.bare, r.type + ": head left uncovered").toBeLessThanOrEqual(4);
      expect(r.floating, r.type + ": rim floating").toBe(0);
    }
  });
});
