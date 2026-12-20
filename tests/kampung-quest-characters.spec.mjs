// Kampung Quest, the humanoid heroes (homes round, C1-C3): the picker offers four heroes, choosing Dani or
// Iqbal builds the humanoid rig (same joints, new body, smooth parts, a face you can change), the choice
// survives a reload, the face switches by repainting (no geometry rebuild), and the toy hero comes back.
// Pure rules: tests/kampung-quest/hero-gender.test.mjs. Run: npx playwright test tests/kampung-quest-characters.spec.mjs
import { test, expect } from "@playwright/test";

const URL = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const card = (page, g) => page.locator(`#kqHeroPick .kq-hero-card[data-hero="${g}"]`);

/** Collect console errors and uncaught exceptions (GL driver chatter is a warning, not an error). */
function watch(page) {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  return errors;
}

async function load(page, url = URL) {
  await page.goto(url);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
}

async function startGame(page) {
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.step(200));
}

/** The hero's rig as built now: the body kind, joints, head size and face. */
const rigInfo = (page) =>
  kq(page, () => {
    const P = window.KQ.Game.S.player;
    const r = P.rig;
    const joints = [
      "hips",
      "legL",
      "kneeL",
      "legR",
      "kneeR",
      "torso",
      "head",
      "armL",
      "foreL",
      "handL",
      "armR",
      "foreR",
      "handR",
      "accessory",
    ];
    return {
      gender: P.gender,
      human: Boolean(r.dims.human),
      proportion: r.dims.proportion,
      headScale: r.dims.headScale,
      joints: joints.every((j) => Boolean(r[j])),
      face: r.expression,
      meshes: window.KQ.Figures.stats(P.group).drawCalls,
    };
  });

test.describe.configure({ timeout: 240_000 });

test("the picker shows four heroes; Dani and Iqbal pre-select from ?hero=", async ({ page }) => {
  const errors = watch(page);
  await load(page);
  await expect(page.getByRole("radio")).toHaveCount(4);
  for (const g of ["boy", "girl", "dani", "iqbal"]) {
    await expect(card(page, g)).toBeVisible();
  }
  await card(page, "iqbal").click();
  await expect(card(page, "iqbal")).toHaveAttribute("aria-checked", "true");
  await load(page, URL + "&hero=dani");
  await expect(card(page, "dani")).toHaveAttribute("aria-checked", "true");
  expect(errors).toEqual([]);
});

for (const who of ["dani", "iqbal"]) {
  test(`choosing ${who} builds the humanoid rig, saves, and reloads`, async ({ page }) => {
    const errors = watch(page);
    await load(page, URL + "&hero=" + who);
    await startGame(page);
    const r = await rigInfo(page);
    expect(r).toMatchObject({ gender: who, human: true, joints: true, face: "happy" });
    expect(r.headScale, "a big chibi head").toBeGreaterThan(1.5);
    expect(r.meshes, "no more meshes than the toy rig").toBeLessThanOrEqual(15);
    expect(await kq(page, () => window.KQ.Game.Loop.save())).toBe(true);
    const saved = await kq(page, () => JSON.parse(localStorage.getItem("kampung-quest:v1")));
    expect(saved.hero.gender).toBe(who);
    await load(page);
    await startGame(page);
    expect(await rigInfo(page)).toMatchObject({ gender: who, human: true });
    expect(errors).toEqual([]);
  });
}

test("the face switches by repainting, and the poses still work on the humanoid body", async ({
  page,
}) => {
  const errors = watch(page);
  await load(page, URL + "&hero=dani");
  await startGame(page);
  const geo = await kq(page, () => window.KQ.Game.S.player.rig.head.geometry.uuid);
  for (const face of ["laugh", "surprised", "wink", "sad", "happy"]) {
    const s = await kq(page, (f) => window.__kq.expression(f), face);
    expect(s.name).toBe(face);
  }
  expect(await kq(page, () => window.KQ.Game.S.player.rig.head.geometry.uuid), "no rebuild").toBe(
    geo,
  );
  expect(
    await kq(page, () => window.KQ.Figures.setExpression(window.KQ.Game.S.player.rig, "nope")),
  ).toBe(false);
  await kq(page, () => window.__kq.step(400));
  for (const pose of ["sit", "ruku", "sujud", "wave"]) {
    const ok = await kq(
      page,
      (p) => {
        const P = window.KQ.Game.S.player;
        P.forcedPose = p;
        window.__kq.step(600);
        const y = new window.THREE.Box3().setFromObject(P.group).min.y;
        P.forcedPose = null;
        return Number.isFinite(y) && y > P.pos.y - 0.2;
      },
      pose,
    );
    expect(ok, pose + " keeps the body above the ground").toBe(true);
  }
  expect(errors).toEqual([]);
});

test("the tailor switches the hero to Iqbal (chibi) and back to the humanoid boy (kid)", async ({
  page,
}) => {
  const errors = watch(page);
  await load(page);
  await startGame(page);
  expect(await rigInfo(page)).toMatchObject({ gender: "boy", human: true, proportion: "kid" });
  await kq(page, () => window.__kq.openWardrobe());
  await page.locator('.kq-wd-tab[data-tab="character"]').click();
  await page.locator('.kq-wd-gender[data-hero="iqbal"]').click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await kq(page, () => window.__kq.step(300));
  expect(await rigInfo(page)).toMatchObject({ gender: "iqbal", human: true, proportion: "chibi" });
  await kq(page, () => window.__kq.openWardrobe());
  await page.locator('.kq-wd-tab[data-tab="character"]').click();
  await page.locator('.kq-wd-gender[data-hero="boy"]').click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await kq(page, () => window.__kq.step(300));
  expect(await rigInfo(page)).toMatchObject({ gender: "boy", human: true, proportion: "kid" });
  expect(errors).toEqual([]);
});
