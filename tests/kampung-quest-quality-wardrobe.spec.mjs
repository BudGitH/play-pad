// Kampung Quest quality round, wardrobe: switching the Character in the tailor's wardrobe must never
// leave two looks on the hero (old body + new hair, extra rigs, stale meshes), neither on the frame
// right after the tap nor after ten quick switches, and Cancel must put the saved look back exactly.
// Run: npx playwright test tests/kampung-quest-quality-wardrobe.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";

/** Boot to a running game with the wardrobe open on the Character tab. */
async function openWardrobe(page) {
  await page.setViewportSize({ width: 960, height: 540 });
  await page.goto(GAME);
  await expect
    .poll(() => page.evaluate(() => window.__kq?.loaded), { timeout: 200_000 })
    .toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => page.evaluate(() => window.__kq.ready), { timeout: 30_000 }).toBe(true);
  await page.evaluate(() => window.__kq.openWardrobe());
  await page.evaluate(() => window.__kq.step(1500));
  await page.locator('.kq-wd-tab[data-tab="character"]').click();
}

/** The hero's figure rigs and meshes, and what the merged draw holds right now (no frame drawn). */
const rigState = (page) =>
  page.evaluate(() => {
    const S = window.KQ.Game.S;
    const g = S.player.group;
    let meshes = 0;
    let skinned = 0;
    g.traverse((o) => {
      if (o.isMesh) meshes += 1;
      if (o.isSkinnedMesh && o.visible) skinned += 1;
    });
    const m = S.player.rig.merged;
    const mats = Array.isArray(m.mesh.material) ? m.mesh.material : [m.mesh.material];
    return {
      heroGroups: S.scene.children.filter((c) => c.name === "hero").length,
      meshes,
      skinned,
      verts: (S.player.rig.villagerBody || m.mesh).geometry.attributes.position.count,
      // does the merged draw hold the parts' CURRENT geometry and material? (stale = the glitch)
      // every hero's body is a skinned mesh of its own: only Dani's head piece is in the merged draw
      fresh: m.parts.every((o, i) => {
        const shown = o.visible && o === S.player.rig.accessory && S.player.gender === "dani";
        return !shown || m.last[2 * i] === o.geometry;
      }),
      mapId: mats[0] && mats[0].map ? mats[0].map.uuid : null,
      gender: S.player.gender,
    };
  });

/** Tap a Character tile by its label. */
const pick = (page, name) =>
  page.locator(".kq-wd-panel button", { hasText: new RegExp("^\\s*" + name) }).click();

test("ten quick Character switches leave exactly one rig and a fresh merged mesh", async ({
  page,
}, testInfo) => {
  test.setTimeout(400_000);
  await openWardrobe(page);
  const first = await rigState(page);
  await page.screenshot({ path: testInfo.outputPath("before.png") });
  const order = ["Girl", "Dani", "Boy", "Dani", "Girl", "Boy", "Dani", "Boy", "Girl", "Dani"];
  for (const name of order) {
    await pick(page, name);
    const now = await rigState(page); // before any frame is drawn: the first frame must already be right
    expect(now.heroGroups).toBe(1);
    expect(now.skinned, name).toBe(2); // the merged draw (a head piece, or nothing) and the one body
    expect(now.fresh, name + ": merged mesh is stale").toBe(true);
    expect(now.meshes, name).toBeLessThanOrEqual(first.meshes + 2);
    expect(now.gender).toBe(name.toLowerCase());
  }
  await page.evaluate(() => window.__kq.step(800));
  const last = await rigState(page);
  expect(last.heroGroups).toBe(1);
  await page.screenshot({ path: testInfo.outputPath("after.png") });
});

test("Cancel restores exactly the look the hero had, Surprise me and saved looks stay single", async ({
  page,
}) => {
  test.setTimeout(400_000);
  await openWardrobe(page);
  const before = await rigState(page);
  await pick(page, "Girl");
  await page.locator(".kq-wd-surprise").click();
  await page.locator(".kq-wd-slot").first().click(); // empty slot: stores the look
  await page.locator(".kq-wd-slot").first().click();
  for (const n of [1, 2, 3]) {
    await page.locator(".kq-wd-surprise").click();
    const s = await rigState(page);
    expect(s.fresh, "surprise " + n).toBe(true);
    expect(s.heroGroups).toBe(1);
  }
  await page.getByRole("button", { name: "Cancel" }).click();
  const after = await rigState(page);
  expect(after.fresh).toBe(true);
  expect(after.gender).toBe(before.gender);
  expect(after.verts).toBe(before.verts);
  expect(after.meshes).toBe(before.meshes);
  expect(await page.evaluate(() => window.__kq.wardrobe().open)).toBe(false);
});
