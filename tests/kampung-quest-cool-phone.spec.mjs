// Browser spec for a phone that stays cool (PLAY-050): how many pictures a second Kampung Quest draws, and when.
// - a phone draws 30 a second in play, 60 with "Keep phone cool" off, 5 behind a full menu or paused, 15 left alone;
// - the first touch after a pause in play brings the full pace back, and a new size is drawn at once;
// - a phone that keeps its steady 30 is not taken for a slow one;
// - the switch is there on touch devices only, and is remembered;
// - the glows of the HUD come to rest on touch devices;
// - while the town grows, no piece of work is long and pictures are sent before they are needed;
// - a street event needs no shader that is not there yet.
// Pictures are counted, not painted: software GL could not draw 30 a second. Counts are checked from above only.
// Run: npx playwright test tests/kampung-quest-cool-phone.spec.mjs
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?q=low";
const PHONE = {
  viewport: { width: 844, height: 390 },
  screen: { width: 844, height: 390 },
  hasTouch: true,
  isMobile: true,
};

/** Open the game, press Start, and let the graphics card do nothing. */
async function play(page, query = "") {
  await page.goto(GAME + query);
  await page.waitForFunction(() => window.__kq?.loaded, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const gl = window.KQ.Game.S.renderer.getContext();
    ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"].forEach(
      (fn) => (gl[fn] = () => {}),
    );
    document.getElementById("kqStart").click();
  });
  await page.waitForFunction(() => window.__kq.ready);
}

/** Pictures drawn in `ms`, and the pace that was asked for. */
const count = (page, ms) =>
  page.evaluate(async (time) => {
    const { Loop, S } = window.KQ.Game;
    const { info } = S.renderer;
    let n = 0;
    let last = info.render.frame;
    const t0 = performance.now();
    while (performance.now() - t0 < time) {
      await new Promise((next) => requestAnimationFrame(next));
      if (info.render.frame !== last) n += 1;
      last = info.render.frame;
    }
    return { fps: window.__kq.pace().fps, n: (n * 1000) / (performance.now() - t0), ok: !!Loop };
  }, ms);

/** Pause, then Settings. */
async function openSettings(page) {
  await page.keyboard.press("Escape");
  await page.locator("#kq .kq-pausebox").getByRole("button", { name: "Settings" }).click();
  await expect(page.locator("#kq .kq-settings")).toBeVisible();
}

/** How often the longest build of the far town lets the game draw a picture. */
const breaths = (page) =>
  page.evaluate(function () {
    const { WorldParts, Game } = window.KQ;
    const made = WorldParts.AOField.build(WorldParts.LAYOUT, Game.S.world.colliders);
    let n = 0;
    while (!made.next().done) n += 1;
    return n;
  });

const pace = (page) => page.evaluate(() => window.__kq.pace().fps);

test.use(PHONE);

test("30 pictures a second in play, 5 behind a full menu and paused, 15 left alone", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await play(page);
  const walking = await count(page, 3000);
  expect(walking.fps).toBe(30);
  expect(walking.n).toBeLessThan(33);
  expect(walking.n, "it does draw").toBeGreaterThan(1);

  await page.evaluate(() => window.KQ.Game.Loop.setPaused(true));
  const paused = await count(page, 3000);
  expect(paused.fps).toBe(5);
  expect(paused.n).toBeLessThan(6.5);
  expect(paused.n, "it still draws").toBeGreaterThan(0.5);
  // a menu that hides the town does the same while the game goes on behind it
  const behind = await page.evaluate(() => {
    const { Loop, UI } = window.KQ.Game;
    const show = (variant) => {
      UI.openSheet({ el: document.createElement("div"), label: "Test", variant });
      Loop.setPaused(false);
      return window.__kq.pace().fps;
    };
    const fps = [show("full"), show("strip")];
    UI.closeSheet("button");
    return fps;
  });
  expect(behind, "behind a full menu, behind a strip").toEqual([5, 30]);
  expect(await pace(page)).toBe(30);

  // left alone: the clock of the last touch goes on without us
  const alone = await page.evaluate(() => {
    const real = Date.now;
    Date.now = () => real() + 61_000;
    const fps = window.__kq.pace().fps;
    window.__back = () => (Date.now = real);
    return fps;
  });
  expect(alone).toBe(15);
  await page.touchscreen.tap(420, 200);
  expect(await pace(page), "the first touch wakes it").toBe(30);
});

test("the switch: on at first, remembered, 60 when off; a steady 30 is no slow phone", async ({
  page,
}) => {
  test.setTimeout(200_000);
  await play(page);
  await openSettings(page);
  const cool = page.getByRole("group", { name: "Keep phone cool" });
  await expect(cool.getByRole("button", { name: "On" })).toHaveAttribute("aria-pressed", "true");
  const over = await page
    .locator("#kq .kq-settings")
    .evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
  expect(Math.max(...over), "all choices on one screen of a phone on its side").toBeLessThan(3);
  await cool.getByRole("button", { name: "Off" }).tap();
  await page.evaluate(() => {
    window.KQ.Game.UI.closeSheet("button");
    window.KQ.Game.UI.closeSheet("button");
    window.KQ.Game.Loop.setPaused(false);
  });
  expect(await pace(page)).toBe(60);
  await page.evaluate(() => window.KQ.Game.Loop.save());
  await play(page);
  expect(await pace(page), "after a reload").toBe(60);

  const rule = await page.evaluate(() => {
    const { Pace } = window.KQ.Sim;
    return [Pace.slow(1 / 30, 30), Pace.slow(1 / 20, 30), Pace.slow(1 / 30, 60)];
  });
  expect(rule, "a steady 30 is no slow phone; 20 of 30, or 30 of 60, is one").toEqual([false, true, true]); // prettier-ignore
});

test("turning the phone draws at once, and glows come to rest", async ({ page }) => {
  test.setTimeout(120_000);
  await play(page);
  await page.evaluate(() => window.KQ.Game.Loop.setPaused(true));
  await count(page, 400);
  const waited = await page.evaluate(async () => {
    const { Loop, S } = window.KQ.Game;
    const before = S.renderer.info.render.frame;
    Loop.resize();
    await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
    return S.renderer.info.render.frame > before;
  });
  expect(waited, "a picture within two refreshes, though paused").toBe(true);
  const endless = await page.evaluate(() => {
    const el = document.querySelector("#kq .kq-status");
    el.classList.add("is-due");
    return getComputedStyle(el).animationIterationCount;
  });
  expect(endless).not.toContain("infinite");
});

test("the town grows in small pieces", async ({ page }) => {
  test.setTimeout(200_000);
  await play(page, "&autoq=0");
  await page.evaluate(() => {
    const { Stream } = window.KQ.WorldParts;
    const { Crowd } = window.KQ.Game;
    window.__seen = { pruned: [], steps: 0, photos: 0 };
    const { renderer } = window.KQ.Game.S;
    const send = renderer.initTexture;
    renderer.initTexture = (t) => ((window.__seen.photos += 1), send.call(renderer, t));
    const step = Stream.step;
    Stream.step = () => ((window.__seen.steps += 1), step());
    const update = Crowd.update;
    Crowd.update = function (C, ...rest) {
      if (C.kit && !C.pruned) window.__seen.pruned.push("late"); // would try every place in one picture
      return update.call(this, C, ...rest);
    };
  });
  await page.waitForFunction(() => window.__kq.stream().state !== "busy", null, {
    timeout: 110_000,
  });
  const seen = await page.evaluate(() => ({
    ...window.__seen,
    people: window.KQ.Game.S.crowd.slots.length,
    left: window.KQ.WorldParts.Stream.pending(),
  }));
  expect(seen.steps).toBeGreaterThan(20);
  expect(seen.pruned).toEqual([]);
  expect(seen.photos, "pictures sent before they are needed").toBeGreaterThan(5);
  expect(await breaths(page)).toBeGreaterThan(3);
  expect(seen.people).toBeGreaterThan(100);
  expect(seen.left).toBe(0);
});

test("a street event comes without a new shader: they are built with those of the town", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await play(page, "&autoq=0");
  await page.waitForFunction(() => window.__kq.stream().state === "done", null, {
    timeout: 110_000,
  });
  const seen = await page.evaluate(async function () {
    const { S, WorldEvents } = window.KQ.Game;
    const known = new Set(S.renderer.info.programs.map((p) => p.cacheKey));
    const out = { came: [], fresh: [] };
    for (const id of ["football", "icecream", "catchase", "rain", "balloon"]) {
      if (window.__kq.forceEvent(id)) out.came.push(id);
      const from = S.renderer.info.render.frame;
      while (S.renderer.info.render.frame < from + 20) await new Promise(requestAnimationFrame);
      S.renderer.info.programs
        .filter((p) => !known.has(p.cacheKey))
        .forEach((p) => out.fresh.push(`${id}: ${p.name} ${p.cacheKey.slice(0, 20)}`));
      WorldEvents.stop();
    }
    return out;
  });
  expect(seen.came).toEqual(["football", "icecream", "catchase", "rain", "balloon"]);
  expect(seen.fresh).toEqual([]);
});

test.describe("a computer", () => {
  test.use({ viewport: { width: 1280, height: 720 }, hasTouch: false, isMobile: false });

  test("draws at every refresh in play, rests behind a full menu, and has no switch", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await play(page);
    expect(await pace(page)).toBe(null);
    await openSettings(page);
    expect(await pace(page)).toBe(5);
    await expect(page.getByRole("group", { name: "Picture quality" })).toHaveCount(1);
    await expect(page.getByRole("group", { name: /Keep (phone|tablet) cool/ })).toHaveCount(0);
  });
});
