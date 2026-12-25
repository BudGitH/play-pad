// Kampung Quest: the menus as station signs and the start screen (PLAY-038, direction C). The hero walks along five stops
// while the game loads; the start screen is a station with three heroes and Play; Pause, the missions and the bag are lines
// and pages of pictures that never scroll. Every menu can be read (contrast) and hit with a finger (48 px).
// Feature record: features/kampung-quest-menus/. Run: npx playwright test tests/kampung-quest-signs.spec.mjs
import { test, expect } from "@playwright/test";
import { readable } from "./kq-contrast-probe.mjs";
import { SHEETS, VIEWS } from "./kq-menu-sheets.mjs";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const loaded = (page) =>
  expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 90_000 }).toBe(true);
const shared = {};

/** One booted and started page for the whole file. */
async function play(browser) {
  if (shared.page) return shared.page;
  const page = await browser.newPage({ hasTouch: true, reducedMotion: "reduce" });
  shared.page = page;
  shared.errors = [];
  page.on("console", (m) => m.type() === "error" && shared.errors.push(m.text()));
  page.on("pageerror", (e) => shared.errors.push("pageerror: " + e.message));
  await page.goto(GAME);
  await loaded(page);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 40_000 }).toBe(true);
  await kq(page, () => window.__kq.setMinute(600)); // the clinic is open
  return page;
}

async function resize(page, view) {
  const [width, height] = VIEWS[view];
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(80);
}

const shut = (page) =>
  kq(page, () => {
    const G = window.KQ.Game;
    if (G.ShopVisit.open()) G.ShopVisit.leave();
    G.UI.closeSheet("esc");
    G.Loop.setPaused(false);
  });

/** Two more sheets, whose tabs the -menus spec goes through one by one. */
const DRESS = {
  wardrobe: () => void window.KQ.Game.Wardrobe.open(),
  "prayer mat": () => void window.KQ.Game.PrayerMatSheet.open("bag"),
};

const stop = (page, name) => page.locator(".kq-sheet-box .kq-stop", { hasText: name });

test.describe.configure({ mode: "serial", timeout: 180_000 });
test.afterAll(async () => shared.page?.close());

test("loading: the stops light up one after the other and the walk is told in numbers", async ({
  page,
}) => {
  const seen = [];
  await page.exposeFunction("lit", (n, now, said) => seen.push([n, now, said]));
  await page.addInitScript(() => {
    const watch = new MutationObserver(function () {
      const bar = document.querySelector("#kqTitle [role=progressbar]");
      if (!bar) return;
      const n = document.querySelectorAll("#kqLoadSteps .is-lit").length;
      const now = Number(bar.getAttribute("aria-valuenow"));
      window.lit(n, now, document.getElementById("kqLoadStatus").textContent);
    });
    watch.observe(document, { subtree: true, childList: true, attributeFilter: ["aria-valuenow"] });
  });
  await page.goto(GAME, { waitUntil: "commit" });
  await expect(page.locator("#kqNextStop")).toHaveText("Next stop: Block 483");
  await loaded(page);
  const lit = seen.map((s) => s[0]);
  expect([...lit].sort()).toEqual(lit); // never back
  expect([...new Set(lit)].length).toBeGreaterThanOrEqual(3);
  expect(lit.at(-1)).toBe(5);
  expect(seen.at(-1).slice(1)).toEqual([100, "Ready. 100%"]);
  await expect(page.locator(".kq-load")).toBeHidden();
});

test("start: Play and three heroes; the place button opens the regions and the credits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 667, height: 331 });
  await page.goto(GAME);
  await loaded(page);
  await expect(page.locator("#kqHeroPick .kq-hero-card")).toHaveCount(3);
  await expect(page.locator("#kqHeroPick .is-on")).toHaveText("Dani");
  await expect(page.locator("#kqDay"), "a new game has no day").toBeHidden();
  expect(await kq(page, readable)).toEqual([]);
  await page.locator("#kqTitleSound").click();
  await page.locator("#kqPlace").click();
  await expect(page.locator("#kqPlaces .kq-region-card")).toHaveCount(2);
  await expect(page.locator("#kqPlaces")).toContainText("Atcovi");
  expect(await kq(page, readable)).toEqual([]);
  expect(await page.locator("#kqStart").evaluate((e) => !!e.closest("[inert]"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator("#kqPlaces")).toBeHidden();
  await expect(page.locator("#kqPlace")).toBeFocused();
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 40_000 }).toBe(true);
  expect(await kq(page, () => window.KQ.Game.Audio.debug().muted)).toBe(true); // prettier-ignore
});

test("the start pictures and the font are light, and Play works without them", async ({
  browser,
}) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  let bytes = 0;
  await page.route("**/assets/menu/**", async function (route) {
    bytes += (await (await route.fetch()).body()).length;
    await route.abort();
  });
  await page.goto(GAME);
  await loaded(page);
  expect(bytes).toBeGreaterThan(40_000); // the pictures were asked for
  expect(bytes, "bytes of pictures and font before Play").toBeLessThan(250 * 1024);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 40_000 }).toBe(true);
  await page.close();
});

test("a returning player finds the hero waiting and the day on Play", async ({ browser }) => {
  const page = await play(browser);
  await kq(page, () => window.KQ.Game.Actions.setMuted(true));
  await kq(page, () => window.KQ.Game.Loop.save());
  await page.reload();
  await loaded(page);
  await expect(page.locator("#kqDay")).toHaveText(/^Day 1, \d\d:\d\d$/);
  await expect(page.locator("#kqMe img")).toBeVisible();
  await expect(page.locator("#kqHeroPick")).toBeHidden();
  await page.locator("#kqNew").click();
  await expect(page.locator("#kqHeroPick .kq-hero-card").first()).toBeVisible();
  await expect(page.locator("#kqMe")).toBeHidden();
  await expect(page.locator("#kqStart")).toContainText(/Back to\s*Day 1/); // the old game, by name
  expect(await kq(page, readable)).toEqual([]);
  await page.locator('.kq-hero-card[data-hero="girl"]').click();
  await page.locator("#kqNew").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 40_000 }).toBe(true);
  const now = () => [window.__kq.hero().hero.gender, window.KQ.Game.Audio.debug().muted];
  expect(await kq(page, now), "the hero picked, and the sound still off").toEqual(["girl", true]);
});

test("every menu, the wardrobe and the prayer mat: words 4.5:1 or more, buttons 48 px or more", async ({
  browser,
}) => {
  const page = await play(browser);
  await kq(page, () => window.__kq.setMinute(600)); // a new game began in the last test: open the clinic again
  const bad = [];
  for (const view of ["phone upright", "phone sideways", "laptop"]) {
    await resize(page, view);
    for (const [name, open] of Object.entries({ ...SHEETS, ...DRESS })) {
      await kq(page, `(${open.toString()})(); 0`);
      await page.waitForTimeout(60);
      bad.push(...(await kq(page, readable)).map((f) => `${view}, ${name}: ${f}`));
      await shut(page);
    }
  }
  expect(bad).toEqual([]);
});

test("Pause: six stops; each opens its screen, the settings come back to Pause", async ({
  browser,
}) => {
  const page = await play(browser);
  const label = { Map: /map/i, Missions: "My missions", Bag: "My bag", Clothes: /wardrobe/i };
  for (const view of ["phone sideways", "phone upright"]) {
    await resize(page, view);
    for (const name of Object.keys(label)) {
      await kq(page, () => window.KQ.Game.Actions.handle("pause"));
      await expect(page.locator(".kq-line .kq-stop")).toHaveCount(6);
      await stop(page, name).click();
      await expect(page.getByRole("dialog", { name: label[name] })).toBeVisible();
      await shut(page);
    }
    await kq(page, () => window.KQ.Game.Actions.handle("pause"));
    await stop(page, "Settings").click();
    expect(await kq(page, () => window.KQ.Game.S.paused)).toBe(true);
    await page.getByRole("dialog", { name: "Settings" }).getByRole("button", { name: "Close" }).click(); // prettier-ignore
    await expect(page.getByRole("dialog", { name: "Paused" })).toBeVisible();
    expect(await kq(page, () => window.KQ.Game.S.paused)).toBe(true);
    await stop(page, "Play on").click();
    expect(await kq(page, () => window.KQ.Game.S.paused)).toBe(false);
  }
});

/** Names of stops that lie over the picture of another one. */
function overlaps() {
  const box = (e) => e.getBoundingClientRect();
  const over = (a, b) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const pics = [...document.querySelectorAll(".kq-page .kq-stop-pic")];
  return [...document.querySelectorAll(".kq-page .kq-stop-name")]
    .filter((n) => pics.some((p) => over(box(n), box(p))))
    .map((n) => n.textContent);
}

test("missions: every one is a stop with a picture; pages reach them all, the one in hand first", async ({
  browser,
}) => {
  const page = await play(browser);
  await kq(page, () => window.KQ.Game.S.sim.missions.accept("prata_for_nenek"));
  for (const view of ["phone sideways", "small phone upright", "tablet"]) {
    await resize(page, view);
    await kq(page, SHEETS.missions);
    await expect(page.locator(".kq-page .kq-stop").first()).toHaveClass(/is-now/);
    expect(await kq(page, overlaps), view).toEqual([]);
    const seen = await everyPage(page, ".kq-stop");
    expect(seen.names.length, view).toBe(await kq(page, () => window.KQ.Game.S.sim.missions.board().length)); // prettier-ignore
    expect(seen.plain, "stops without a picture").toEqual([]);
    await shut(page);
  }
  await kq(page, () => window.KQ.Game.S.sim.missions.abandon?.());
});

/** Turn all pages with the arrow (in the page): the names seen, and the stops that show an icon instead of a picture. */
const everyPage = (page, what) =>
  kq(
    page,
    function (sel) {
      const names = [];
      const plain = [];
      const next = document.querySelector(".kq-page-btn:not(.is-back)");
      for (let i = 0; i < 60; i += 1) {
        document.querySelectorAll(".kq-page " + sel).forEach(function (e) {
          names.push(e.getAttribute("aria-label"));
          if (e.querySelector(".kq-stop-pic.is-icon")) plain.push(names.at(-1));
        });
        if (next.disabled) break;
        next.click();
      }
      return { names: [...new Set(names)], all: names.length, plain };
    },
    what,
  );

test("both regions: each mission has a picture that is in the sheet, and none shows a holy place", async ({
  browser,
}) => {
  const page = await play(browser);
  const bad = await kq(page, function () {
    const P = window.KQ.MenuPics;
    const all = window.KQ.Sim.MISSIONS.concat(window.KQ.Sim.MISSIONS_FLEX).map((m) => m.id);
    const known = { ...P.MISSION.kampung, ...P.MISSION.haramain };
    const out = all.filter((id) => !known[id]);
    for (const r of ["kampung", "haramain"])
      Object.keys(P.MISSION[r]).forEach(function (id) {
        if (!P.KEYS[r].includes(P.MISSION[r][id])) out.push(r + " " + id);
      });
    const holy = Object.values(P.MISSION.haramain).filter((k) =>
      /kaaba|haram$|nabawi|quba|prayer/.test(k),
    );
    return out.concat(holy);
  });
  expect(bad).toEqual([]);
});

test("the bag: what is found stands first in colour, of the rest only a few grey shapes", async ({
  browser,
}) => {
  const page = await play(browser);
  await resize(page, "phone sideways");
  await kq(page, () => window.KQ.Game.S.sim.keepsakes.add("ks_batik"));
  await kq(page, SHEETS.bag);
  await expect(page.locator(".kq-good").first()).toHaveClass(/is-mine/);
  const { names, all } = await everyPage(page, ".kq-good");
  expect(names.filter((n) => !n.startsWith("Still to find")).length).toBeGreaterThan(0);
  expect(all, "shapes on all pages").toBeLessThan(30);
  await expect(page.locator(".kq-count")).toHaveText(/^\d+ of 1\d\d found$/);
  await shut(page);
  expect(shared.errors).toEqual([]);
});
