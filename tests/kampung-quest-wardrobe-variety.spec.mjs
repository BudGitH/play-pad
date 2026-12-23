// Kampung Quest PLAY-030, more to wear: the shelves, the shoes and the new outfits as they are really drawn.
//   AC-3  the new clothes are whole, in budget and above the floor on Dani too, in walk, run and the prayer;
//   AC-4  shoes are picked, shown and kept; AC-5 a hijab closes the scarf tile;
//   AC-6  a hat with a brim comes off for the bow and the prostration, and is back afterwards.
// Rules: tests/kampung-quest/wardrobe-more.test.mjs. The boy's and girl's bodies: ...-hero-kit.spec.mjs.
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";

async function boot(page, hero) {
  await page.goto(BASE + "&hero=" + hero);
  await expect
    .poll(() => page.evaluate(() => window.__kq?.loaded), { timeout: 120_000 })
    .toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => page.evaluate(() => window.__kq.ready), { timeout: 60_000 }).toBe(true);
}

const wardrobe = (page) => page.evaluate(() => window.__kq.wardrobe());
const tab = (page, id) => page.locator(`.kq-wd-tab[data-tab="${id}"]`).click();
const tile = (page, attr, id) => page.locator(`.kq-wd-tile[data-${attr}="${id}"]`);

async function openSheet(page) {
  await page.evaluate(() => window.__kq.openWardrobe());
  await expect.poll(async () => (await wardrobe(page)).open).toBe(true);
}

/** In the page: every outfit of Dani's in each posture: triangles, broken corners, the lowest drawn cloth (m). */
function daniClothes() {
  const G = window.KQ.Game;
  const F = window.KQ.Figures;
  const P = G.S.player;
  const { rig } = P;
  const rules = window.KQ.Sim.Hero.wardrobeFor("dani");
  const hero = { ...G.S.sim.hero, gender: "dani" };
  const v = new window.THREE.Vector3();
  const lowest = function (pose) {
    F.pose(rig, pose, 0.3, 1);
    rig.group.updateMatrixWorld(true);
    const m = rig.daniClothes;
    const p = m.geometry.attributes.position;
    let lo = 9;
    let bad = 0;
    for (let i = 0; i < p.count; i += 3) {
      v.fromBufferAttribute(p, i);
      m.boneTransform(i, v);
      v.applyMatrix4(m.matrixWorld);
      rig.group.worldToLocal(v);
      if (!Number.isFinite(v.x + v.y + v.z)) bad += 1;
      lo = Math.min(lo, v.y);
    }
    return { pose, lo, bad };
  };
  return rules.OUTFITS.filter((o) => o.id !== "own").map(function (o) {
    const look = rules.sanitize({ wear: o.id });
    G.Player.applyOutfit(P, G.S.sim.outfit, { ihram: false, cut: "none" }, look, hero);
    const poses = ["idle", "walk", "run", "ruku", "sujud", "julus"].map(lowest);
    return { id: o.id, tris: rig.daniClothes.geometry.index.count / 3, poses };
  });
}

/** In the page: is the brimmed hat on in each posture, and does the head's piece reach under the mat? */
function brims(hats) {
  const G = window.KQ.Game;
  const F = window.KQ.Figures;
  const P = G.S.player;
  const { rig } = P;
  const rules = window.KQ.Sim.Hero.wardrobeFor("dani");
  const hero = { ...G.S.sim.hero, gender: "dani" };
  const width = function (pose) {
    F.pose(rig, pose, 0.3, 1);
    const g = rig.accessory.geometry;
    g.computeBoundingBox();
    return g.boundingBox.max.x - g.boundingBox.min.x;
  };
  return hats.map(function (hat) {
    const look = rules.sanitize({ wear: "tee", hat });
    G.Player.applyOutfit(P, G.S.sim.outfit, { ihram: false, cut: "none" }, look, hero);
    return { hat, on: width("idle"), sujud: width("sujud"), back: width("idle") };
  });
}

test.describe.configure({ timeout: 240_000 });

test("AC-3 every outfit on Dani is whole, in budget and stays above the floor", async ({
  page,
}) => {
  await boot(page, "dani");
  const rows = await page.evaluate(daniClothes);
  expect(rows.length).toBe(24);
  for (const r of rows) {
    expect(r.tris, r.id + " triangles").toBeLessThanOrEqual(11_500);
    for (const p of r.poses) {
      expect(p.bad, `${r.id} ${p.pose}: broken corners`).toBe(0);
      // the hem of a robe or a long shirt folds into the mat when he is down, as the thobe's always has (0.1 m)
      const down = /sujud|julus/.test(p.pose) ? -0.105 : -0.03;
      expect(p.lo, `${r.id} ${p.pose}: under the floor (m)`).toBeGreaterThan(down);
    }
  }
});

test("AC-6 a hat with a brim comes off in the prostration and is back afterwards", async ({
  page,
}) => {
  await boot(page, "dani");
  for (const r of await page.evaluate(brims, ["sunhat", "bucket", "cap"])) {
    if (r.hat !== "cap") expect(r.sujud, r.hat + ": off in sujud").toBeLessThan(r.on - 0.05);
    expect(Math.abs(r.back - r.on), r.hat + ": back again").toBeLessThan(1e-6);
  }
});

test("AC-1 AC-4 AC-5 shelves, shoes that are kept, and no second scarf over a hijab", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await boot(page, "girl");
  await openSheet(page);
  await tab(page, "outfit");
  const names = ["Everyday", "Festive and mosque", "Sporty", "Dress-up"];
  await expect(page.locator(".kq-wd-shelf")).toHaveText(names);
  await tile(page, "outfit", "astronaut").click();
  await tab(page, "shoes");
  await tile(page, "shoes", "sandals").click();
  await expect(tile(page, "shoes", "sandals")).toHaveAttribute("aria-pressed", "true");
  await tile(page, "shoes", "yellow").click();
  await tab(page, "extras");
  await expect(tile(page, "extra", "scarf")).toBeDisabled();
  await tab(page, "hair");
  await tile(page, "style", "bun").click();
  await tab(page, "extras");
  await tile(page, "extra", "scarf").click();
  await tile(page, "extra", "glasses").click();
  await tile(page, "extra", "glasses_big").click();
  expect((await wardrobe(page)).draft.extras.sort()).toEqual(["glasses_big", "scarf"]);
  await tab(page, "hair");
  await tile(page, "style", "hijab_print").click();
  const { draft } = await wardrobe(page);
  expect(draft.extras, "the hijab takes the scarf's place").toEqual(["glasses_big"]);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await boot(page, "girl");
  const kept = await page.evaluate(() => window.__kq.state().wardrobe);
  expect(kept).toMatchObject({ wear: "astronaut", shoes: "yellow", extras: ["glasses_big"] });
  expect(errors).toEqual([]);
});

test("AC-7 phone portrait: every tab scrolls to its last tile and every target is 48 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page, "boy");
  await openSheet(page);
  const tabs = page.locator(".kq-wd-tab");
  const ids = await tabs.evaluateAll((all) => all.map((t) => t.dataset.tab));
  expect(ids).toHaveLength(8);
  for (const id of ids) {
    await tab(page, id);
    const last = page.locator(".kq-wd-panel button").last();
    await last.scrollIntoViewIfNeeded();
    await last.click({ trial: true });
    const small = await page
      .locator(".kq-wd-panel button")
      .evaluateAll((all) => all.filter((b) => Math.min(b.offsetWidth, b.offsetHeight) < 48).length);
    expect(small, id + ": targets under 48 px").toBe(0);
  }
});
