// Kampung Quest PLAY-028: the boy and the girl, and everyone else, are made of the villager kit.
// Measured from the real built rigs:
//   AC-11  nobody is drawn with an older body: every figure but Dani is one skinned kit mesh;
//   AC-12  each hero keeps every outfit, haircut, hijab, hat and extra; no two outfits look the same;
//          real stature, <= 8,100 triangles, feet on the floor and nothing under it in the prayer postures;
//          the ihram goes on and comes off; a cap comes off for the bow; the switch to Dani and back is clean.
// Run: PW_PORT=5630 npx playwright test tests/kampung-quest-hero-kit.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { figureScripts } from "../features/kampung-quest-playability/figures/audit-lib.mjs";

const TRIS = 8100;
/** A suit with its helmet on (PLAY-031); measured at most 9,126. The hair under it is less than without. */
const SUIT_TRIS = 9700;

/** In the page, after install(): where both palms look in a pose. */
function installPalms() {
  const F = window.KQ.Figures;
  /** Where both palms look in a pose: the palm's normal [x, y up, z ahead]. */
  const palms = function (rig, pose) {
    F.pose(rig, pose, 0.3, 1);
    rig.group.updateMatrixWorld(true);
    const { bones } = F.VillagerKit;
    return ["handL", "handR"].map(function (k) {
      const bone = rig.villagerBody.skeleton.boneInverses[bones.indexOf(k)].clone();
      // the kit's hands are modelled palm down
      const n = new window.THREE.Vector3(0, -1, 0).transformDirection(bone);
      return n.transformDirection(rig[k].matrixWorld).toArray();
    });
  };
  window.__hk.palms = palms;
}

/** Browser-side helpers, installed as window.__hk: dress a hero, measure what is drawn. */
function install() {
  const F = window.KQ.Figures;
  const S = window.KQ.Sim;
  const rulesOf = (who) => (who === "girl" ? S.Hero.GIRL : S.Wardrobe);
  const dress = function (rig, who, w, style) {
    const f = rulesOf(who).fill(w);
    if (who === "girl") {
      F.dressHero(rig, S.Hero.GIRL.specFor(f), F.HERO_GIRL);
      F.setHeadPiece(rig, S.Hero.headFor({ gender: "girl", style: style || "hijab" }, f));
      return;
    }
    const own = S.Wardrobe.isDefault(f);
    F.dressHero(rig, own ? null : S.Wardrobe.specFor(f));
    const plain = own && S.Wardrobe.headIsOwn(f);
    F.setHeadPiece(rig, plain ? F.CAST.hero.head : S.Wardrobe.headFor(f));
  };
  const v = new window.THREE.Vector3();
  /** Lowest and highest point of the drawn skin in a pose. */
  const span = function (rig, pose) {
    F.pose(rig, pose, 0.3, 1);
    rig.group.updateMatrixWorld(true);
    const mesh = rig.villagerBody;
    const p = mesh.geometry.attributes.position;
    const out = { lo: 9, hi: -9 };
    for (let i = 0; i < p.count; i += 1) {
      v.fromBufferAttribute(p, i);
      mesh.boneTransform(i, v);
      v.applyMatrix4(mesh.matrixWorld);
      out.lo = Math.min(out.lo, v.y);
      out.hi = Math.max(out.hi, v.y);
    }
    return out;
  };
  const tris = (rig) => rig.villagerBody.geometry.index.count / 3;
  window.__hk = { dress, span, tris, rulesOf };
}

/** A blank page with three.js and the figures loaded, and the helpers above. */
async function figuresPage(page, baseURL) {
  await page.goto("/games/kampung-quest/assets/audio/azan_license.txt");
  const scripts = figureScripts(baseURL.replace(/\/$/, "")).join("");
  await page.setContent(`<!doctype html><html><body>${scripts}</body></html>`, {
    waitUntil: "load",
  });
  await page.evaluate(install);
  await page.evaluate(installPalms);
}

/** Browser-side: every haircut, hat, hijab and extra on a hero, and what each is made of. */
function everyHead() {
  const { dress, tris } = window.__hk;
  const { Catalog, Hero } = window.KQ.Sim;
  const F = window.KQ.Figures;
  const { rig } = F.build(F.CAST.hero).userData;
  const extras = Catalog.EXTRAS.map((e) => e.id);
  const out = [];
  const note = function (kind, id) {
    F.pose(rig, "idle", 0, 1);
    const v = rig.villagerSpec.villager;
    out.push({ kind, id, tris: tris(rig), look: JSON.stringify([v.wear, v.hat, v.hues.hat2]) });
  };
  Catalog.HAIRS.forEach(function (h) {
    dress(rig, "boy", { wear: "tee", hair: h.id });
    if (h.id !== "auto") note("hair", h.id);
  });
  Catalog.HATS.forEach(function (h) {
    dress(rig, "boy", { wear: "tee", hat: h.id });
    if (h.id !== "auto") note("hat", h.id);
  });
  Hero.STYLES.forEach(function (s) {
    dress(rig, "girl", { wear: "kurung", extras }, s.id);
    note("style", s.id);
  });
  extras.forEach(function (id) {
    dress(rig, "boy", { wear: "tee", extras: [id] });
    note("extra", id);
  });
  return out;
}

/** Browser-side: a boy bows in his cap, puts the ihram on and off, turns into Dani and back. */
function changes() {
  const { dress, span } = window.__hk;
  const F = window.KQ.Figures;
  const { rig } = F.build(F.CAST.hero).userData;
  const wear = () => rig.villagerSpec.villager.wear.slice();
  const out = { own: wear() };
  out.idleTop = span(rig, "idle").hi;
  span(rig, "ruku");
  out.capInBow = !rig.capOff;
  span(rig, "idle");
  out.capAfter = !rig.capOff;
  const helmet = F.VehicleRig.helmet("#cc3333");
  helmet.wear(rig.group);
  out.helmet = rig.capOff && helmet.mesh().parent === rig.head;
  helmet.remove(rig.group);
  out.helmetOff = !rig.capOff && !helmet.mesh().parent;
  F.setHeadPiece(rig, F.IHRAM_HEAD.none);
  F.setIhram(rig, true);
  F.refreshRig(rig);
  out.ihram = wear();
  F.setIhram(rig, false);
  dress(rig, "boy", { wear: "classic" });
  F.refreshRig(rig);
  out.back = wear();
  F.dressHuman(rig, F.DANI, null);
  F.wearDani(rig, null);
  out.dani = F.isDaniV2(rig) && !rig.villagerBody && !rig.kitBody.visible;
  dress(rig, "boy", { wear: "classic" });
  F.refreshRig(rig);
  out.fromDani = [wear(), span(rig, "idle").hi - out.idleTop, F.isDaniV2(rig)];
  return out;
}

/** Browser-side: the hands of a bowing figure: how far (m) their middle is from the height of the knee. */
function bowHands(rig) {
  const F = window.KQ.Figures;
  F.pose(rig, "ruku", 0.3, 1);
  rig.group.updateMatrixWorld(true);
  const p = rig.drawnPoints();
  const knee = rig.group.worldToLocal(rig.kneeL.getWorldPosition(new window.THREE.Vector3()));
  const mid = (e) => p.handL.reduce((a, q) => a + q[e], 0) / p.handL.length;
  const body = ["hips", "legL", "kneeL"].flatMap((b) => p[b]);
  const near = body.filter((q) => Math.abs(q[0] - mid(0)) < 0.07 && Math.abs(q[1] - mid(1)) < 0.06);
  return { up: mid(1) - knee.y, ahead: mid(2) - Math.max(...near.map((q) => q[2])) };
}

/** Browser-side: the lowest drawn point (m) of everyone in the postures of the prayer. */
function everyFloor() {
  const F = window.KQ.Figures;
  return Object.keys(F.CAST).map(function (id) {
    const { rig } = F.build(F.CAST[id]).userData;
    const low = {};
    ["ruku", "sujud", "julus"].forEach((p) => (low[p] = window.__hk.span(rig, p).lo));
    const palms = {};
    ["sujud", "julus", "salam_r", "doa", "sit_doa", "dua_stand"].forEach(
      (p) => (palms[p] = window.__hk.palms(rig, p)),
    );
    return { id, low, palms, bow: window.bowHands(rig) };
  });
}

test.describe.configure({ timeout: 240_000 });

test("AC-11 every figure in the cast is one skinned kit mesh, no older body is drawn", async ({
  page,
  baseURL,
}) => {
  await figuresPage(page, baseURL);
  const rows = await page.evaluate(() => {
    const F = window.KQ.Figures;
    const specs = Object.keys(F.CAST).map((id) => [id, F.CAST[id]]);
    specs.push(["girl", F.HERO_GIRL]);
    return specs.map(([id, spec]) => {
      const g = F.build(spec);
      F.mergeRig(g);
      const { rig } = g.userData;
      const others = [];
      g.traverse(function (o) {
        if (!o.isMesh || o === rig.villagerBody || !o.visible || !o.layers.test(g.layers)) return;
        if (o.geometry.index && o.geometry.index.count) others.push(o.name || o.type);
      });
      return { id, kit: Boolean(rig.villagerBody), others, tris: window.__hk.tris(rig) };
    });
  });
  expect(rows.length).toBeGreaterThan(45);
  for (const r of rows) {
    expect(r.kit, r.id + " wears the kit").toBe(true);
    expect(r.others, r.id + ": other meshes drawn").toEqual([]);
    expect(r.tris, r.id + " triangles").toBeLessThanOrEqual(TRIS);
  }
});

for (const who of ["boy", "girl"]) {
  test(`AC-12 the ${who}: every outfit is worn, unlike the others, in size, budget and above the floor`, async ({
    page,
    baseURL,
  }) => {
    await figuresPage(page, baseURL);
    const rows = await page.evaluate((hero) => {
      const { dress, span, tris, rulesOf } = window.__hk;
      const F = window.KQ.Figures;
      const { rig } = F.build(F.CAST.hero).userData;
      return rulesOf(hero).OUTFITS.map(function (o) {
        dress(rig, hero, { wear: o.id });
        const stand = span(rig, "idle");
        const low = {};
        ["walk", "ruku", "sujud", "julus"].forEach((p) => (low[p] = span(rig, p).lo));
        F.pose(rig, "idle", 0, 1);
        const v = rig.villagerSpec.villager;
        return {
          id: o.id,
          helmet: Boolean(o.helmet),
          stand,
          low,
          tris: tris(rig),
          look: JSON.stringify([v.wear, v.top]),
        };
      });
    }, who);
    expect(new Set(rows.map((r) => r.look)).size, "no two outfits alike").toBe(rows.length);
    for (const r of rows) {
      expect(Math.abs(r.stand.lo), r.id + " stands on the floor").toBeLessThan(0.012);
      expect(r.stand.hi, r.id + " stature").toBeGreaterThan(1.32);
      const top = r.helmet ? 1.56 : 1.5; // a star on an antenna, or a songkok
      expect(r.stand.hi, r.id + " stature with what is on top").toBeLessThan(top);
      expect(r.tris, r.id + " triangles").toBeLessThanOrEqual(r.helmet ? SUIT_TRIS : TRIS);
      for (const p of Object.keys(r.low))
        expect(r.low[p], `${r.id} in ${p}: under the floor`).toBeGreaterThan(-0.025);
    }
  });
}

test("AC-12 every haircut, hijab, hat and extra is its own look within the budget", async ({
  page,
  baseURL,
}) => {
  await figuresPage(page, baseURL);
  const rows = await page.evaluate(everyHead);
  for (const kind of ["hair", "hat", "style", "extra"]) {
    const some = rows.filter((r) => r.kind === kind);
    expect(some.length, kind).toBeGreaterThan(3);
    expect(new Set(some.map((r) => r.look)).size, kind + ": all different").toBe(some.length);
  }
  // braids with every extra at once, the scarf (PLAY-030) included, are the most: 9,283
  for (const r of rows) expect(r.tris, `${r.kind} ${r.id}`).toBeLessThanOrEqual(9300);
});

test("AC-12 the boy's ihram: two cloths, both shoulders or the right one bare, in budget in every posture", async ({
  page,
  baseURL,
}) => {
  await figuresPage(page, baseURL);
  const rows = await page.evaluate(() => {
    const { span, tris } = window.__hk;
    const F = window.KQ.Figures;
    const { rig } = F.build(F.CAST.hero).userData;
    return [false, true].map(function (bare) {
      F.setIhram(rig, true, bare);
      F.refreshRig(rig);
      const low = {};
      ["idle", "walk", "ruku", "sujud", "julus"].forEach((p) => (low[p] = span(rig, p).lo));
      F.pose(rig, "idle", 0, 1);
      return { bare, low, tris: tris(rig), wear: rig.villagerSpec.villager.wear };
    });
  });
  expect(rows[0].wear).toEqual(expect.arrayContaining(["sarong", "rida"]));
  expect(rows[1].wear).toEqual(expect.arrayContaining(["sarong", "ridabare"]));
  for (const r of rows) {
    expect(r.tris, `bare ${r.bare}: triangles`).toBeLessThanOrEqual(TRIS);
    for (const p of Object.keys(r.low))
      expect(r.low[p], `bare ${r.bare}, ${p}: under the floor`).toBeGreaterThan(-0.025);
  }
});

test("AC-12 ihram on and off, the cap off in the bow, and Dani and back", async ({
  page,
  baseURL,
}) => {
  await figuresPage(page, baseURL);
  const r = await page.evaluate(changes);
  expect(r.own).toEqual(expect.arrayContaining(["cap", "gloves", "zip", "shoes"]));
  expect(r.capInBow, "the peak would go into the mat").toBe(false);
  expect(r.capAfter).toBe(true);
  expect(r.helmet, "a helmet takes the place of the cap").toBe(true);
  expect(r.helmetOff).toBe(true);
  expect(r.ihram).toEqual(expect.arrayContaining(["sarong", "rida", "slippers"]));
  expect(r.ihram.join(" ")).not.toMatch(/cap|songkok|kopiah|gloves|shoes/);
  expect(r.back).toEqual(r.own);
  expect(r.dani, "Dani has his own body").toBe(true);
  expect(r.fromDani[0]).toEqual(r.own);
  expect(Math.abs(r.fromDani[1]), "the same height as before").toBeLessThan(0.002);
  expect(r.fromDani[2]).toBe(false);
});

test("AC-13 the hands are fitted the same for someone who is only just appearing (drawn at no size)", async ({
  page,
  baseURL,
}) => {
  await figuresPage(page, baseURL);
  const r = await page.evaluate(() => {
    const F = window.KQ.Figures;
    const turn = (size) => {
      const spec = Object.assign({}, F.CAST.nenek, { id: "size_" + size });
      const { rig } = F.build(spec).userData;
      return ["julus", "ruku", "doa"].map(function (pose) {
        rig.group.scale.setScalar(size);
        F.pose(rig, pose, 0.3, 0.4);
        F.pose(rig, pose, 0.3, 1);
        return [rig.armL, rig.foreL].map((o) => o.rotation.toArray().slice(0, 3));
      });
    };
    return [turn(1), turn(0), turn(0.001)].map((t) => t.flat(2));
  });
  for (const small of r.slice(1))
    small.forEach((v, i) => expect(Math.abs(v - r[0][i])).toBeLessThan(0.01));
});

test("AC-13 everyone rests on the floor in ruku, sujud and julus: palms down, palms tilted to the face in doa", async ({
  page,
  baseURL,
}) => {
  await figuresPage(page, baseURL);
  await page.addScriptTag({ content: `window.bowHands = ${bowHands}` });
  const rows = await page.evaluate(everyFloor);
  expect(rows.length).toBeGreaterThan(45);
  for (const { id, palms } of rows) {
    for (const [, y] of palms.sujud) expect(y, id + ": palms flat on the mat").toBeLessThan(-0.99);
    for (const [, y] of palms.julus.concat(palms.salam_r))
      expect(y, id + ": palms down on the thighs").toBeLessThan(-0.9);
    for (const [, y, z] of palms.doa.concat(palms.sit_doa, palms.dua_stand)) {
      expect(y, id + ": palms up in doa").toBeGreaterThan(0.55);
      expect(z, id + ": tilted back to the face, not flat").toBeLessThan(-0.45);
    }
  }
  for (const { id, bow } of rows) {
    expect(Math.abs(bow.up), id + ": the hands at the knees in ruku").toBeLessThan(0.09);
    expect(bow.ahead, id + ": the hands on the cloth, not in it").toBeGreaterThan(-0.03);
    expect(bow.ahead, id + ": the hands on the cloth, not off it").toBeLessThan(0.09);
  }
  for (const { id, low } of rows)
    for (const p of Object.keys(low)) {
      expect(low[p], `${id} in ${p}: under the floor`).toBeGreaterThan(-0.025);
      expect(low[p], `${id} in ${p}: in the air`).toBeLessThan(0.02);
    }
});
