// Kampung Quest quality pass, AC5 "Humanoids": the heroes are well-proportioned humanoid kids, not the old
// blocky toy; every tailor outfit, hair and hijab style, and the ihram, fit that body.
//   1. Both heroes (Adam the boy, Aina the girl) use the humanoid kid body (rounded head, a real neck,
//      tapered limbs, skin hands, shoes) and their own head pieces are the human-fit ones.
//   2. Every boy and girl outfit and every girl hair / hijab style builds, and in ruku, sujud and julus
//      nothing goes through the floor (the humanoid knee and shoe need more room than the toy block).
//   3. The ihram (boy: wrap and shoulder cloth; girl: white modest clothes) fits the new body and comes
//      off again; taking an outfit off restores the hero's own humanoid build.
//   4. A figure stays inside the cast triangle budget.
//   5. In the real game both heroes boot as humanoids and a wardrobe change keeps them so.
// The geometry checks run on a bare page with the figure scripts and the audit helpers
// (features/kampung-quest-playability/figures/audit-*.js).
// Run: npx playwright test tests/kampung-quest-quality-humanoid.spec.mjs --trace off
import { test, expect } from "@playwright/test";
import {
  auditSources,
  figureScripts,
} from "../features/kampung-quest-playability/figures/audit-lib.mjs";

/** A blank page on the test server with the figures and the audit helpers loaded. */
async function figuresPage(page, baseURL) {
  await page.goto("/games/kampung-quest/assets/audio/azan_license.txt");
  const scripts = figureScripts(baseURL.replace(/\/$/, "")).join("");
  await page.setContent(`<!doctype html><html><body>${scripts}</body></html>`, {
    waitUntil: "load",
  });
  for (const content of auditSources()) await page.addScriptTag({ content });
}

/** Browser-side: the shape facts of both hero specs and their built rigs. */
function heroFacts() {
  const F = window.KQ.Figures;
  const girlSpec = Object.assign({}, F.HERO_GIRL, { id: "q_girl" });
  return [F.CAST.hero, girlSpec].map((spec) => {
    const g = F.build(spec);
    const rig = g.userData.rig;
    let tris = 0;
    g.traverse((o) => {
      if (o.isMesh && o.visible && o.geometry.index) tris += o.geometry.index.count / 3;
    });
    return {
      id: spec.id,
      body: spec.body,
      proportion: spec.proportion,
      hands: spec.hands || null,
      shoes: spec.footwear,
      face: Boolean(rig.faceSpec),
      headHuman: Boolean(spec.head && spec.head.human),
      neck: rig.dims.neckH,
      tris,
    };
  });
}

/** Browser-side: dress each outfit on a hero, pose it in the prayer postures and count samples under the floor. */
function outfitFloor(gender) {
  const F = window.KQ.Figures;
  const A = window.KQAudit;
  const W = gender === "girl" ? window.KQ.Sim.Hero.GIRL : window.KQ.Sim.Wardrobe;
  const base = gender === "girl" ? F.HERO_GIRL : undefined;
  const rows = [];
  W.OUTFITS.forEach((o) => {
    const w = W.choose(W.fill({}), o.id);
    const g = F.build(
      gender === "girl" ? Object.assign({}, F.HERO_GIRL, { id: "q_" + o.id }) : F.CAST.hero,
    );
    F.dressHero(g.userData.rig, W.isDefault(w) ? null : W.specFor(w), base);
    ["ruku", "sujud", "julus"].forEach((pose) => {
      const r = A.checkRigPose(g, pose);
      rows.push({ who: gender + " " + o.id, pose, floor: r.floor, parts: r.floorParts.join(" ") });
    });
  });
  return rows;
}

/** Browser-side: every girl hair / hijab style fits the head (no poke, no bare scalp, nothing floating). */
function girlStyles() {
  const F = window.KQ.Figures;
  const H = window.KQ.Sim.Hero;
  return H.STYLES.map((s) => {
    const hd = F.humanizeHead(H.headFor({ gender: "girl", style: s.id, scarf: "rose" }));
    return {
      style: s.id,
      type: hd.type,
      ...window.KQAudit.checkPiece(F.headPieceGeometry(hd), "human", hd.type),
    };
  });
}

/** Browser-side: the ihram on and off for both heroes, with the floor check in sujud while it is on. */
function ihramCycle() {
  const F = window.KQ.Figures;
  const A = window.KQAudit;
  const girlSpec = Object.assign({}, F.HERO_GIRL, { id: "q_ihram_girl" });
  return [
    ["boy", F.CAST.hero],
    ["girl", girlSpec],
  ].map(([who, spec]) => {
    const g = F.build(spec);
    const rig = g.userData.rig;
    F.setIhram(rig, true);
    const on = Boolean(rig.ihram && rig.ihram.on);
    const sujud = A.checkRigPose(g, "sujud");
    const julus = A.checkRigPose(g, "julus");
    F.setIhram(rig, false);
    const offCloths = !(rig.ihram && rig.ihram.on);
    return {
      who,
      on,
      offCloths,
      floor: sujud.floor + julus.floor,
      stillHuman: Boolean(rig.faceSpec),
    };
  });
}

test.describe.configure({ timeout: 240_000 });

test("both heroes are humanoid kids: head, neck, hands (boy's white gloves, girl's skin), shoes, human-fit head pieces", async ({
  page,
  baseURL,
}) => {
  await figuresPage(page, baseURL);
  const rows = await page.evaluate(heroFacts);
  expect(rows).toHaveLength(2);
  for (const r of rows) {
    expect(r.body, `${r.id}: humanoid body`).toBe("human");
    expect(r.proportion, `${r.id}: kid proportions`).toBe("kid");
    // the boy keeps the colour family's white gloves (game CLAUDE.md); the girl has skin hands
    expect(r.hands, `${r.id}: hands`).toBe(r.id === "hero" ? "#f6f5f0" : null);
    expect(r.shoes, `${r.id}: shoes`).toBe("shoe");
    expect(r.face, `${r.id}: a painted humanoid face`).toBe(true);
    expect(r.headHuman, `${r.id}: head piece fitted to the human skull`).toBe(true);
    expect(r.neck, `${r.id}: a visible neck`).toBeGreaterThanOrEqual(0.015);
  }
});

test("every girl hair and hijab style fits the head", async ({ page, baseURL }) => {
  await figuresPage(page, baseURL);
  const rows = await page.evaluate(girlStyles);
  expect(rows.length).toBeGreaterThanOrEqual(10);
  for (const r of rows) {
    expect(r.poke, `${r.style}: head showing through`).toBeLessThanOrEqual(4);
    expect(r.bare, `${r.style}: scalp left bare`).toBeLessThanOrEqual(4);
    expect(r.floating, `${r.style}: rim floating off the head`).toBe(0);
  }
});

for (const gender of ["boy", "girl"]) {
  test(`every ${gender} outfit: nothing goes through the floor in ruku, sujud and julus`, async ({
    page,
    baseURL,
  }) => {
    await figuresPage(page, baseURL);
    const rows = await page.evaluate(outfitFloor, gender);
    expect(rows.length).toBeGreaterThanOrEqual(27);
    for (const r of rows) expect(r.floor, `${r.who} ${r.pose}: ${r.parts}`).toBe(0);
  });
}

test("the ihram fits the humanoid body, stays off the floor and comes off again", async ({
  page,
  baseURL,
}) => {
  await figuresPage(page, baseURL);
  const rows = await page.evaluate(ihramCycle);
  for (const r of rows) {
    expect(r.on, `${r.who}: ihram on`).toBe(true);
    expect(r.offCloths, `${r.who}: ihram cloths hidden after`).toBe(true);
    expect(r.floor, `${r.who}: ihram in sujud / julus`).toBe(0);
    expect(r.stillHuman, `${r.who}: still the humanoid build`).toBe(true);
  }
});

test("a hero stays inside the cast triangle budget @slow", async ({ page, baseURL }) => {
  await figuresPage(page, baseURL);
  const rows = await page.evaluate(heroFacts);
  for (const r of rows) expect(r.tris, `${r.id}: triangles`).toBeLessThanOrEqual(9000);
});

const GAME_URL = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";

/** The hero's rig as painted now. */
const heroRig = (page) =>
  page.evaluate(() => {
    const P = window.KQ.Game.S.player;
    return {
      gender: P.gender,
      body: P.rig.spec.body,
      human: Boolean(P.rig.faceSpec),
      kid: P.rig.dims.proportion,
    };
  });

for (const gender of ["boy", "girl"]) {
  test(`in the game the ${gender} hero boots as a humanoid kid @slow`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    await page.goto(GAME_URL);
    await expect
      .poll(() => page.evaluate(() => window.__kq?.loaded), { timeout: 120_000 })
      .toBe(true);
    await page.locator(`#kqHeroPick .kq-hero-card[data-hero="${gender}"]`).click();
    await page.locator("#kqStart").click();
    await expect.poll(() => page.evaluate(() => window.__kq.ready), { timeout: 60_000 }).toBe(true);
    await page.evaluate(() => window.__kq.step(200));
    const r = await heroRig(page);
    expect(r.gender).toBe(gender);
    expect(r.body).toBe("human");
    expect(r.human).toBe(true);
    expect(r.kid).toBe("kid");
    expect(errors).toEqual([]);
  });
}
