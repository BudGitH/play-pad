// Kampung Quest PLAY-024: Dani v2, the Blender body skinned to the game's rig (pilot, behind ?dani=new).
//   AC-1 / AC-4  the baked data: triangle budget, indices in range, weights sum to 255;
//   AC-5         ankles: in idle and walk the lower sole stays on the ground;
//   AC-6         floor poses touch the floor (seats and the bed: "dani_v2" in kampung-quest-seating.spec.mjs);
//   AC-7         every expression and the blink repaint the face, and "happy" comes back exactly;
//   AC-8         every hair and hat is refitted: outside his skull, no scalp through the short hair;
//   AC-9         "Bald" is in the wardrobe and survives a reload;
//   AC-10        no more draw calls than the old Dani;   AC-11  switch off = the old body;
//   edge cases   ihram, a tailor outfit and another hero take the new body off, and it comes back.
// Run: PW_PORT=5624 npx playwright test tests/kampung-quest-dani-v2.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { bootKq } from "./kq-seating-probe.mjs";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low&hero=dani";

/** Is the hero in the new body, and how is it drawn? */
const wearing = (page) =>
  page.evaluate(() => {
    const P = window.KQ.Game.S.player;
    const shown = [];
    P.group.traverse((o) => o.isSkinnedMesh && o.visible && shown.push(o.name));
    return { gender: P.gender, v2: window.KQ.Figures.isDaniV2(P.rig), shown };
  });

test("baked data: budget, indices, weights, face pictures", async ({ page }) => {
  test.setTimeout(240_000);
  await bootKq(page, BASE);
  const r = await page.evaluate(() => {
    const D = window.KQ.Figures.DaniBodyData;
    const raw = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
    const idx = new Uint16Array(raw(D.f).buffer);
    const verts = raw(D.p).length / 6;
    const sw = raw(D.sw);
    let badWeights = 0;
    for (let i = 0; i < verts; i += 1) {
      if (sw[i * 4] + sw[i * 4 + 1] + sw[i * 4 + 2] + sw[i * 4 + 3] !== 255) badWeights += 1;
    }
    const maxBone = raw(D.si).reduce((a, b) => Math.max(a, b), 0);
    const maxIndex = idx.reduce((a, b) => Math.max(a, b), 0);
    return { tris: idx.length / 3, verts, badWeights, maxBone, maxIndex, atlas: D.atlas.size };
  });
  expect(r.tris).toBeLessThanOrEqual(6500);
  expect(r.maxIndex).toBeLessThan(r.verts);
  expect(r.badWeights).toBe(0);
  expect(r.maxBone).toBeLessThan(15);
  expect(r.atlas).toBeLessThanOrEqual(1024);
  expect((await wearing(page)).v2, "the switch is off by default").toBe(false);
});

/** A stand-alone Dani v2 in the page, with helpers, for the measuring tests (window.__dani). */
async function installDani(page) {
  await page.evaluate(async () => {
    const F = window.KQ.Figures;
    const g = F.build(F.CAST.hero);
    const rig = g.userData.rig;
    F.dressHuman(rig, F.DANI, null);
    F.wearDani(rig);
    F.setHeadPiece(rig, F.DANI.head);
    await rig.daniBody.material.userData.ready;
    const p = new window.THREE.Vector3();
    const body = rig.daniBody;
    /** Highest and lowest y of a mesh, through `at(i, v)` (its vertex i in the figure's space). */
    const span = (mesh, at) => {
      const a = mesh.geometry.attributes.position;
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < a.count; i += 1) {
        at(i, p.fromBufferAttribute(a, i));
        lo = Math.min(lo, p.y);
        hi = Math.max(hi, p.y);
      }
      return { lo, hi };
    };
    const pose = (name, phase) => {
      F.pose(rig, name, phase, 1);
      g.updateMatrixWorld(true);
      body.skeleton.update();
    };
    window.__dani = { F, rig, body, pose, span };
    window.__dani.bodySpan = () => span(body, (i, v) => body.boneTransform(i, v));
  });
}

test("poses: soles on the ground, kneeling and sitting on the floor", async ({ page }) => {
  test.setTimeout(240_000);
  await bootKq(page, BASE + "&dani=new");
  await installDani(page);
  const ground = await page.evaluate(() => {
    const out = {};
    ["idle", "walk", "sujud", "julus", "sit_cross"].forEach(function (n) {
      out[n] = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map(function (q) {
        window.__dani.pose(n, q);
        return window.__dani.bodySpan().lo;
      });
    });
    return out;
  });
  const limit = { idle: 0.01, walk: 0.01, sujud: 0.015, julus: 0.015, sit_cross: 0.015 };
  Object.keys(limit).forEach((n) =>
    ground[n].forEach((y) => expect(Math.abs(y), n).toBeLessThan(limit[n])),
  );
});

test("every haircut and hat is refitted over his skull", async ({ page }) => {
  test.setTimeout(240_000);
  await bootKq(page, BASE + "&dani=new");
  await installDani(page);
  const heads = await page.evaluate(() => {
    const { F, rig, pose, span, bodySpan } = window.__dani;
    const hairs = ["crop", "buzz", "side", "curly", "spiky", "fringe", "slick"];
    const out = {};
    hairs
      .map((h) => "human_" + h)
      .concat(["songkok", "kopiah", "kufi", "cap", "sunhat"])
      .forEach(function (type) {
        F.setHeadPiece(rig, { type, colour: "#222222", trim: "#ffffff" });
        pose("idle", 0);
        const top = span(rig.accessory, (i, v) => v.applyMatrix4(rig.accessory.matrixWorld)).hi;
        out[type] = top - bodySpan().hi;
      });
    return out;
  });
  expect(Object.keys(heads).length).toBe(12);
  Object.entries(heads).forEach(([type, over]) =>
    expect(over, type + " covers the crown").toBeGreaterThan(0),
  );
});

test("every expression and the blink repaint the face, and happy comes back exactly", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await bootKq(page, BASE + "&dani=new");
  await installDani(page);
  const r = await page.evaluate(() => {
    const { F, rig, body } = window.__dani;
    const c = body.material.map.image;
    const print = (name) => {
      F.setExpression(rig, name);
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      return d.reduce((h, v) => (h * 31 + v) | 0, 0);
    };
    const before = print("happy");
    const faces = F.EXPRESSIONS.concat(["blink"]).map(print);
    return { before, faces, after: print("happy") };
  });
  expect(new Set(r.faces).size).toBe(r.faces.length);
  expect(r.after).toBe(r.before);
});

test("in the game: worn with the switch, no more draw calls, fits the seats and the floor", async ({
  page,
}) => {
  test.setTimeout(300_000);
  await bootKq(page, BASE + "&dani=new");
  expect(await wearing(page)).toMatchObject({ gender: "dani", v2: true });
  const r = await page.evaluate(() => {
    const F = window.KQ.Figures;
    const S = window.KQ.Game.S;
    const count = () => {
      S.renderer.info.autoReset = true;
      S.renderer.render(S.scene, S.camera);
      return S.renderer.info.render.calls;
    };
    const rig = S.player.rig;
    const calls = count();
    const seat = { y: 0.45, low: F.SeatFit.silhouette(rig, "sit").low };
    const floor = F.SeatFit.silhouette(rig, "sit_cross").low;
    F.dressHuman(rig, F.DANI, null);
    F.setHeadPiece(rig, F.DANI.head);
    F.refreshRig(rig);
    return { calls, old: count(), seat, floor };
  });
  expect(r.calls).toBeLessThanOrEqual(r.old);
  expect(r.seat.low).toBeGreaterThan(0.2);
  expect(r.seat.low).toBeLessThan(0.45);
  expect(Math.abs(r.floor)).toBeLessThan(0.015);
});

test("another hero takes the new body off; it comes back", async ({ page }) => {
  test.setTimeout(300_000);
  await bootKq(page, BASE + "&dani=new");
  await page.evaluate(() => window.__kq.openWardrobe());
  await page.evaluate(() => window.__kq.step(1500));
  const tab = (t) => page.locator(`.kq-wd-tab[data-tab="${t}"]`).click();
  const pick = (name) =>
    page.locator(".kq-wd-panel button", { hasText: new RegExp("^\\s*" + name) }).click();
  await tab("character");
  for (const [name, v2] of [
    ["Iqbal", false],
    ["Dani", true],
    ["Girl", false],
    ["Dani", true],
  ]) {
    await pick(name);
    await page.evaluate(() => window.__kq.step(100));
    const now = await wearing(page);
    expect(now.gender).toBe(name.toLowerCase());
    expect(now.v2, name).toBe(v2);
    expect(now.shown.includes("daniBody"), name).toBe(v2);
  }
});

test("ihram and a tailor outfit use the old body, his own clothes the new one", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await bootKq(page, BASE + "&dani=new");
  const looks = await page.evaluate(() => {
    const G = window.KQ.Game;
    const W = window.KQ.Sim.Wardrobe;
    const P = G.S.player;
    const outfit = G.S.sim.outfit;
    const v2 = () => window.KQ.Figures.isDaniV2(P.rig);
    const plain = { ihram: false, cut: "none" };
    const hero = { ...G.S.sim.hero, gender: "dani" };
    const wear = W.OUTFITS[1].id;
    const wearOn = (look, w) => {
      G.Player.applyOutfit(P, outfit, look, w, hero);
      return v2();
    };
    return [
      wearOn(plain, W.DEFAULT),
      wearOn({ ihram: true, cut: "none" }, W.DEFAULT),
      wearOn(plain, W.DEFAULT),
      wearOn(plain, { ...W.DEFAULT, wear }),
      wearOn({ ihram: false, cut: "shave" }, W.DEFAULT),
    ];
  });
  expect(looks).toEqual([true, false, true, false, true]);
});

test("Bald is in the wardrobe, and survives a reload on the new body", async ({ page }) => {
  test.setTimeout(400_000);
  await bootKq(page, BASE + "&dani=new");
  await page.evaluate(() => window.__kq.openWardrobe());
  await page.evaluate(() => window.__kq.step(1500));
  await page.locator('.kq-wd-tab[data-tab="hair"]').click();
  await page.locator(".kq-wd-panel button", { hasText: /^\s*Bald/ }).click();
  await page
    .locator(".kq-wd button", { hasText: /^\s*(Wear|Save|Done)/ })
    .first()
    .click();
  const hair = () =>
    page.evaluate(() => window.KQ.Game.S.player.rig.accessory.geometry.attributes.position.count);
  const speck = await hair();
  await bootKq(page, "/games/kampung-quest/index.html?still=1&autoq=0&q=low"); // no flag: both are remembered
  expect((await wearing(page)).v2).toBe(true);
  expect(await hair()).toBe(speck);
  expect(speck).toBeLessThan(60);
});
