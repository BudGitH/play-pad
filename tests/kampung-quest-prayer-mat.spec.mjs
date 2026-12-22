// Kampung Quest, the prayer mat (sejadah): at a prayer the card offers "Lay mat"; the mat unrolls in
// front of the hero turned to the qibla, the hero prays on it (sujud with the forehead toward its head
// end) and it is rolled up afterwards. The choice is remembered (automatic next time, "Skip mat" turns
// it off), a mosque hall starts without it but allows it, and "My prayer mat" (from the Bag) restyles
// it live and keeps the look across a reload. The mat is ONE mesh with one material (one draw call).
// Pure rules: tests/kampung-quest/prayer-mat.test.mjs. Run: npx playwright test tests/kampung-quest-prayer-mat.spec.mjs
import { test, expect } from "@playwright/test";

const URL = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const KAMPUNG_QIBLA = -Math.PI / 2; // the kampung mosque faces west
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const step = (page, ms) => kq(page, (t) => window.__kq.step(t), ms);
const mat = (page) => kq(page, () => window.__kq.mat());

function watch(page) {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  return errors;
}

async function begin(page) {
  await page.goto(URL);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await step(page, 300);
}

/** Take wudu with real clicks if the flow is in its wudu phase. */
async function wudu(page) {
  for (let i = 0; i < 60; i += 1) {
    if ((await kq(page, () => window.__kq.state().prayer.flow?.phase)) !== "wudu") return;
    await page.locator(".kq-wudu-act").click();
  }
}

/**
 * Make a prayer due and get to its prayer card at `poi`. Wudu only runs at water, so the wudu is taken
 * first at the mosque's men's taps (the flow starts there); the wudu stays clean, so the prayer then
 * opens where the hero stands at `poi`.
 */
async function startPrayer(page, poi, name) {
  await kq(page, () => window.__kq.teleport("mosque_wudu"));
  await step(page, 300);
  await kq(page, (n) => window.__kq.forcePrayer(n), name);
  await step(page, 200);
  await kq(page, () => window.KQ.Game.PrayerFlow.startHere());
  await step(page, 300);
  await wudu(page);
  await step(page, 300);
  await kq(page, (p) => window.__kq.teleport(p), poi);
  await step(page, 300);
  await kq(page, () => window.KQ.Game.PrayerFlow.startHere());
  await step(page, 900);
  await expect(page.getByRole("dialog", { name: "Prayer steps" })).toBeVisible();
}

/** Press Next until the card for `title` shows (sujud, julus ...). */
async function nextUntil(page, title) {
  for (let i = 0; i < 40; i += 1) {
    const t = await page.locator(".kq-stepper h3, .kq-step-title").first().textContent();
    if (new RegExp(title, "i").test(t || "")) return;
    await page.locator(".kq-step-next").click();
    await step(page, 700);
  }
  throw new Error("never reached " + title);
}

/** A prayer flow saved mid-way resumes after a reload: put it away ("Not now") so the Bag is reachable. */
async function dismissResumedFlow(page) {
  const card = page.getByRole("dialog", { name: /Prayer steps|Wudu steps/ });
  if (await card.isVisible()) await page.getByRole("button", { name: "Not now" }).click();
  await step(page, 300);
}

/** Finish the prayer with Next presses and close the praise card. */
async function finishPrayer(page) {
  for (
    let i = 0;
    i < 60 && (await kq(page, () => window.__kq.state().prayer.flow?.phase)) === "pray";
    i += 1
  ) {
    await page.locator(".kq-step-next").click();
    await step(page, 300);
  }
  await page.getByRole("button", { name: "Alhamdulillah" }).click();
  await step(page, 1200);
}

test.describe.configure({ mode: "serial", timeout: 300_000 });

/** The one heavy page every test of this file shares. */
const shared = { page: null, errors: [] };

/** The look the sheet test dresses the mat in. */
const NEW_LOOK = { base: "maroon", pattern: "floral", border: "cream", tassels: false };

/** Open "My prayer mat" from the Bag. */
async function openSheetFromBag(page) {
  await page.locator("#kqDock-bag").click();
  await step(page, 300);
  await page.locator(".kq-bag-mat").click();
  await step(page, 1000);
  await expect(page.getByRole("dialog", { name: "My prayer mat" })).toBeVisible();
}

/** Tap the colour, pattern, border and tassels of NEW_LOOK in the open sheet. */
async function tapNewLook(page) {
  await page.locator('[data-key="base:maroon"]').click();
  await page.locator('[data-tab="pattern"]').click();
  await page.locator('[data-key="pattern:floral"]').click();
  await page.locator('[data-tab="border"]').click();
  await page.locator('[data-key="border:cream"]').click();
  await page.locator('[data-key="tassels"]').click();
  await step(page, 600);
}

/** The open sheet's height as a share of the screen, and how many of its buttons are under 48 px. */
function sheetFacts(page) {
  return kq(page, () => {
    const box = document.querySelector(".kq-sheet-box").getBoundingClientRect();
    const small = [...document.querySelectorAll(".kq-sheet-box button")].filter((b) => {
      if (!b.offsetParent) return false; // hidden: on a phone Cancel stands in for the cross
      const r = b.getBoundingClientRect();
      return r.width < 47.5 || r.height < 47.5;
    });
    return { share: box.height / innerHeight, small: small.length };
  });
}

/** Reload the page and press Start again. */
async function reloadAndStart(page) {
  await page.reload();
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
}

/** The saved mat of the running game. */
const savedMat = (page) => kq(page, () => window.KQ.Game.S.sim.mat);

/** Lay the mat from the card: it unrolls, turns to the qibla (west in the kampung) and the hero stands on it. */
async function layTest() {
  const page = shared.page;
  await startPrayer(page, "carpark", "zohor");
  expect((await mat(page)).laid).toBe(false);
  await page.getByRole("button", { name: "Lay mat" }).click();
  await step(page, 300);
  expect((await mat(page)).unrolling).toBe(true);
  await step(page, 1800);
  const m = await mat(page);
  expect(m).toMatchObject({ laid: true, unrolling: false, heroOn: true, inScene: true });
  expect(m.scale).toBeCloseTo(1, 2);
  expect(m.materials).toBe(1); // one mesh, one material = one draw call
  expect(m.spec.auto).toBe(true); // remembered for next time
  const err = await kq(
    page,
    (q) => window.KQ.Sim.PrayerMat.angleBetween(window.__kq.mat().heading, q),
    KAMPUNG_QIBLA,
  );
  expect(err, "mat vs qibla, degrees").toBeLessThan(5);
  await expect(page.getByRole("button", { name: "Skip mat" })).toBeVisible();
}

/** Sujud on the mat, forehead toward its head end; then the prayer ends and the mat is rolled up. */
async function sujudAndRollTest() {
  const page = shared.page;
  await nextUntil(page, "Sujud");
  await step(page, 1200);
  const m = await mat(page);
  expect(m.heroOn).toBe(true);
  expect(m.local.z, "along the mat from its middle (head end is +)").toBeGreaterThan(-0.45);
  expect(m.local.z).toBeLessThan(0.1);
  expect(Math.abs(m.local.x)).toBeLessThan(0.1);
  expect(await kq(page, () => window.KQ.Game.S.player.anim.current())).toMatch(/sujud/);
  await finishPrayer(page);
  expect(await mat(page)).toMatchObject({ laid: false, inScene: false });
  expect(await kq(page, () => window.__kq.state().locked)).toBe(false);
}

/** The next prayer lays the mat by itself; Skip mat rolls it up and the choice sticks. */
async function autoAndSkipTest() {
  const page = shared.page;
  await startPrayer(page, "carpark", "asar");
  await step(page, 1500);
  expect((await mat(page)).laid).toBe(true);
  await page.getByRole("button", { name: "Skip mat" }).click();
  await step(page, 1200);
  expect(await mat(page)).toMatchObject({ laid: false, spec: { auto: false } });
  await expect(page.getByRole("button", { name: "Lay mat" })).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await step(page, 500);
  expect((await mat(page)).laid).toBe(false);
}

/** A carpeted hall starts without the mat but allows it, with a memory of its own. */
async function hallTest() {
  const page = shared.page;
  await startPrayer(page, "mosque_hall", "maghrib");
  expect((await mat(page)).laid).toBe(false);
  await page.getByRole("button", { name: "Lay mat" }).click();
  await step(page, 1800);
  expect(await mat(page)).toMatchObject({ laid: true, spec: { hall: true, auto: false } });
  await page.getByRole("button", { name: "Skip mat" }).click();
  await step(page, 1000);
  expect((await mat(page)).spec.hall).toBe(false);
  await page.getByRole("button", { name: "Not now" }).click();
  await step(page, 500);
}

/** The sheet restyles the mat live, fits a phone, saves, and the look survives a reload. */
async function sheetTest() {
  const page = shared.page;
  await page.setViewportSize({ width: 412, height: 915 });
  await openSheetFromBag(page);
  expect((await mat(page)).laid).toBe(true); // a preview mat lies ahead of the hero
  await tapNewLook(page);
  expect((await mat(page)).sheet.draft).toMatchObject(NEW_LOOK);
  const facts = await sheetFacts(page);
  expect(facts.share).toBeLessThanOrEqual(0.45);
  expect(facts.small, "buttons under 48 px").toBe(0);
  await page.getByRole("button", { name: "Save" }).click();
  await step(page, 600);
  expect(await savedMat(page)).toMatchObject(NEW_LOOK);
  expect((await mat(page)).laid).toBe(false); // the preview is put away
  await reloadAndStart(page);
  expect(await savedMat(page)).toMatchObject(NEW_LOOK);
}

/** Cancel puts the saved look back and gives the hero back. */
async function cancelTest() {
  const page = shared.page;
  await dismissResumedFlow(page);
  await openSheetFromBag(page);
  await page.locator('[data-key="base:navy"]').click();
  expect((await mat(page)).sheet.draft.base).toBe("navy");
  await page.getByRole("button", { name: "Cancel" }).click();
  await step(page, 500);
  expect((await mat(page)).sheet.open).toBe(false);
  expect((await savedMat(page)).base).toBe("maroon");
  expect(await kq(page, () => window.__kq.state().locked)).toBe(false);
}

test.describe("prayer mat", () => {
  test.beforeAll(async ({ browser }) => {
    shared.page = await browser.newPage();
    shared.errors = watch(shared.page);
    await begin(shared.page);
  });
  test.afterAll(async () => {
    expect(shared.errors).toEqual([]);
    await shared.page.close();
  });
  test("Lay mat turns the mat to the qibla and the hero stands on it", layTest);
  test("sujud is on the mat and it is rolled up afterwards", sujudAndRollTest);
  test("the next prayer lays it by itself; Skip mat is remembered", autoAndSkipTest);
  test("a carpeted mosque hall starts without the mat but allows it", hallTest);
  test("My prayer mat restyles it live, fits a phone and persists", sheetTest);
  test("Cancel in the sheet undoes the try-on", cancelTest);
});
