// Kampung Quest: no menu is squashed, cut off or impossible to scroll (PLAY-034). Every sheet is opened on a phone
// upright, a phone sideways, a small phone both ways, a tablet and a laptop; everything in it can be brought into view and
// tapped, what scrolls is tall enough to use, a finger drag really scrolls it, and a list that goes on says so.
// Feature record: features/kampung-quest-navigation/. Run: npx playwright test tests/kampung-quest-menus.spec.mjs
import { test, expect } from "@playwright/test";
import { auditSheet } from "./kq-menu-audit.mjs";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const VIEWS = {
  "phone upright": [390, 664],
  "phone sideways": [844, 340],
  "small phone upright": [360, 560],
  "small phone sideways": [667, 331],
  tablet: [820, 1106],
  laptop: [1366, 620],
};
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** How each sheet is opened (runs in the page). */
const SHEETS = {
  pause: () => window.KQ.Game.Actions.handle("pause"),
  missions: () => window.KQ.Game.Actions.handle("missions"),
  bag: () => window.KQ.Game.Actions.handle("bag"),
  map: () => window.KQ.Game.Actions.handle("map"),
  "how to play": () => window.KQ.Game.Screens.howTo({}),
  credits: () => window.KQ.Game.Screens.credits({}),
  region: () => window.KQ.Game.Region.openSheet({}),
  "prayer day": () => window.KQ.Game.PrayerUI.dayCard({ sim: window.KQ.Game.S.sim }),
  "food stall": () => window.KQ.Game.Services.stall("counter_prata"),
  minimart: () => window.KQ.Game.Services.minimart("minimart"),
  dialogue: () =>
    window.KQ.Game.Dialogue.open({
      name: "Pakcik Ghani",
      lines: ["Assalamualaikum! ".repeat(14)],
      choices: ["Yes, I will help", "Tell me more first", "Not now, thank you"].map((label) => ({
        label,
      })),
    }),
  "shop visit": () => window.KQ.Game.ShopVisit.start("clinic"),
};

/** Every console error and page error, as text. */
function watch(page) {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  return errors;
}

const shared = {};
/** One booted page for the whole file, with touch and without sheet animations. */
async function game(browser) {
  if (shared.page) return shared;
  shared.page = await browser.newPage({ hasTouch: true, reducedMotion: "reduce" });
  shared.errors = watch(shared.page);
  await shared.page.goto(GAME);
  await expect.poll(() => kq(shared.page, () => window.__kq?.loaded), { timeout: 90_000 }).toBe(true); // prettier-ignore
  return shared;
}

/** Press Start once (the title screen test comes first). */
async function play(browser) {
  const { page, errors } = await game(browser);
  if (!(await kq(page, () => window.__kq.ready))) {
    await page.locator("#kqStart").click();
    await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 40_000 }).toBe(true);
    await kq(page, () => window.__kq.setMinute(600));
  }
  return { page, errors };
}

async function resize(page, view) {
  const [width, height] = VIEWS[view];
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(80);
}

/** Close whatever is open. */
const close = (page) =>
  kq(page, () => {
    const G = window.KQ.Game;
    if (G.ShopVisit.open()) G.ShopVisit.leave();
    G.UI.closeSheet("esc");
    G.Loop.setPaused(false);
  });

/** Open one sheet and return what is wrong with it. */
async function faults(page, name) {
  await kq(page, `(${SHEETS[name].toString()})(); 0`);
  await page.waitForTimeout(40);
  const out = await kq(page, auditSheet);
  await close(page);
  return out.map((f) => name + ": " + f);
}

/** Drag a finger up over the middle of an element, as touch events the browser itself turns into scrolling. */
async function swipeUp(page, selector) {
  const box = await page.locator(selector).boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const x = Math.round(box.x + box.width / 2);
  const touch = (type, y) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === null ? [] : [{ x, y }] });
  await touch("touchStart", box.y + box.height * 0.8);
  for (let i = 1; i <= 10; i += 1) {
    await touch("touchMove", box.y + box.height * (0.8 - i * 0.05));
    await page.waitForTimeout(16);
  }
  await touch("touchEnd", null);
  await cdp.detach();
}

const scrollTop = (page, selector) => page.locator(selector).evaluate((e) => e.scrollTop);

test.describe.configure({ mode: "serial", timeout: 180_000 });
test.afterAll(async () => shared.page?.close());

test("the title screen: everything on it can be reached at every size", async ({ browser }) => {
  const { page } = await game(browser);
  for (const view of Object.keys(VIEWS)) {
    await resize(page, view);
    expect(await kq(page, auditSheet), view).toEqual([]);
  }
});

for (const view of Object.keys(VIEWS))
  test(`every menu can be read, reached and tapped on a ${view}`, async ({ browser }) => {
    const { page, errors } = await play(browser);
    await resize(page, view);
    const bad = [];
    for (const name of Object.keys(SHEETS)) bad.push(...(await faults(page, name)));
    expect(bad).toEqual([]);
    expect(errors).toEqual([]);
  });

for (const view of [
  "phone upright",
  "phone sideways",
  "small phone upright",
  "small phone sideways",
])
  test(`the wardrobe and the prayer mat on a ${view}: every tab has room, a finger scrolls it`, async ({
    browser,
  }) => {
    const { page } = await play(browser);
    await resize(page, view);
    const bad = [];
    for (const open of ["Wardrobe", "PrayerMatSheet"]) {
      await kq(page, (o) => void window.KQ.Game[o].open("bag"), open);
      const tabs = page.locator(".kq-wd-tab");
      expect(await tabs.count()).toBeGreaterThan(1);
      for (let i = 0; i < (await tabs.count()); i += 1) {
        const tab = await tabs.nth(i).evaluate((e) => (e.click(), e.textContent));
        bad.push(...(await kq(page, auditSheet)).map((f) => `${open} ${tab}: ${f}`));
      }
      if (open === "Wardrobe") await wardrobeScrolls(page);
      await kq(page, () => window.KQ.Game.UI.closeSheet("cancel"));
    }
    expect(bad).toEqual([]);
  });

/** The outfits: room for a row and a half at least, "more below" shown, and a finger moves them. */
async function wardrobeScrolls(page) {
  await page.locator(".kq-wd-tab", { hasText: "Outfit" }).evaluate((e) => e.click());
  const list = page.locator(".kq-wd-scroll");
  await list.evaluate((e) => (e.scrollTop = 0));
  await expect(list).toHaveClass(/kq-can-down/);
  expect((await list.boundingBox()).height).toBeGreaterThan(130);
  await swipeUp(page, ".kq-wd-scroll");
  await expect.poll(() => scrollTop(page, ".kq-wd-scroll")).toBeGreaterThan(20);
  await list.evaluate((e) => (e.scrollTop = e.scrollHeight));
  await expect(list, "at the end nothing says there is more").not.toHaveClass(/kq-can-down/);
}

test("a finger scrolls the long sheets of a phone held sideways", async ({ browser }) => {
  const { page } = await play(browser);
  await resize(page, "phone sideways");
  for (const name of ["pause", "missions", "bag", "minimart"]) {
    await kq(page, `(${SHEETS[name].toString()})(); 0`);
    await expect(page.locator(".kq-sheet-box"), name).toHaveClass(/kq-can-down/);
    await swipeUp(page, ".kq-sheet-box");
    await expect
      .poll(() => scrollTop(page, ".kq-sheet-box"), { message: name })
      .toBeGreaterThan(20);
    await close(page);
  }
});

test("on a phone, picking a place folds the list, so its Go here button is in the open", async ({
  browser,
}) => {
  const { page } = await play(browser);
  for (const view of ["phone upright", "phone sideways"]) {
    await resize(page, view);
    await kq(page, SHEETS.map);
    await page.getByRole("button", { name: "Places", exact: true }).click();
    await page.locator('.kq-bm-item[data-place="tailor"]').click();
    await page.getByRole("button", { name: "Go here", exact: true }).click({ timeout: 5000 });
    expect(await kq(page, () => window.KQ.Game.MapTarget.active()?.id)).toBe("tailor");
    await kq(page, () => window.KQ.Game.MapTarget.clear());
    await close(page);
  }
});
