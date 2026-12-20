// Kampung Quest quality pass, phone area (features/kampung-quest-quality): AC8 / AC9 / AC10.
//   AC8  guided cards (wudu) in phone landscape are width-capped, never stretched edge to edge
//   AC9  the game follows rotation: no orientation lock, layout re-fits portrait <-> landscape
//   AC10 Screen Wake Lock held while playing, released after 60 s without input, re-taken on input
// Run: npx playwright test tests/kampung-quest-quality-phone.spec.mjs
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** Stub the Wake Lock API and a shiftable Date.now (window.__off, ms) before any game script runs. */
function fakeEnvironment() {
  window.__locks = { requests: 0, releases: 0, held: 0, orientationLocks: 0 };
  window.__off = 0;
  const realNow = Date.now.bind(Date);
  Date.now = () => realNow() + window.__off;
  Object.defineProperty(navigator, "wakeLock", {
    configurable: true,
    value: {
      request: async () => {
        window.__locks.requests += 1;
        window.__locks.held += 1;
        const lock = new EventTarget();
        lock.released = false;
        lock.release = async () => {
          if (lock.released) return;
          lock.released = true;
          window.__locks.releases += 1;
          window.__locks.held -= 1;
          lock.dispatchEvent(new Event("release"));
        };
        return lock;
      },
    },
  });
  const so = screen.orientation;
  if (so) so.lock = () => (window.__locks.orientationLocks++, Promise.reject(new Error("no")));
}

async function boot(browser, viewport) {
  const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.addInitScript(fakeEnvironment);
  const problems = [];
  page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
  await page.goto(GAME + "?still=1&autoq=0&q=low");
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 90_000 }).toBe(true);
  return { ctx, page, problems };
}

async function start(page) {
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 30_000 }).toBe(true);
  await kq(page, () => window.__kq.step(300));
}

async function openWudu(page) {
  await kq(page, () => window.__kq.teleport("mosque_wudu"));
  await kq(page, () => window.__kq.step(300));
  await page.keyboard.press("e");
  await expect(page.getByRole("dialog", { name: "Wudu steps" })).toBeVisible();
}

const box = (page, sel) => page.locator(sel).first().boundingBox();

test("AC8: guided wudu card is width-capped and the scene stays visible in phone landscape", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  for (const [w, h] of [
    [915, 412],
    [844, 390],
    [740, 330],
  ]) {
    const { ctx, page } = await boot(browser, { width: w, height: h });
    await start(page);
    await openWudu(page);
    const card = await box(page, ".kq-sheet-box");
    expect(card.width, `${w}x${h} card width`).toBeLessThanOrEqual(560);
    expect(card.width, `${w}x${h} card is not edge to edge`).toBeLessThan(w * 0.6);
    const next = await box(page, ".kq-wudu-act");
    expect(next.height, `${w}x${h} main button`).toBeGreaterThanOrEqual(48);
    expect(next.width, `${w}x${h} main button not full-screen wide`).toBeLessThan(w * 0.5);
    await ctx.close();
  }
});

test("AC8: a toast never overlaps the open side card in phone landscape", async ({ browser }) => {
  test.setTimeout(240_000);
  for (const [w, h] of [
    [915, 412],
    [740, 330],
  ]) {
    const { ctx, page } = await boot(browser, { width: w, height: h });
    await start(page);
    await openWudu(page);
    await kq(page, () =>
      window.KQ.Game.UI.toast("Nenek is waiting for you at home", "hint", 8000, "t"),
    );
    await expect(page.locator(".kq-toasts .kq-pill")).toBeVisible();
    const pill = await box(page, ".kq-toasts .kq-pill");
    const card = await box(page, ".kq-sheet-box");
    expect(pill.x + pill.width, `${w}x${h} toast ends before the card`).toBeLessThanOrEqual(card.x);
    await ctx.close();
  }
});

/** AC9: rotate portrait -> landscape -> portrait; the canvas follows both ways. */
async function rotateAndRefit(page) {
  const canvas = (k) => kq(page, (key) => document.querySelector("#kq canvas")[key], k);
  for (const [w, h] of [
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await expect.poll(() => canvas("clientWidth"), { timeout: 5000 }).toBe(w);
    // the height follows the visible-height variable (scripts/viewport.js), which settles a frame later
    await expect.poll(() => canvas("clientHeight"), { timeout: 5000 }).toBe(h);
  }
}

test("AC9 + AC10: rotation re-fits, no orientation lock, wake lock follows play and idle", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const { ctx, page, problems } = await boot(browser, { width: 390, height: 844 });
  const held = () => kq(page, () => window.__locks.held);
  const requests = () => kq(page, () => window.__locks.requests);
  expect(await held(), "no lock on the title screen").toBe(0);
  await start(page);
  await expect.poll(held, { timeout: 5000 }).toBe(1);

  await rotateAndRefit(page);
  expect(await kq(page, () => window.__locks.orientationLocks)).toBe(0);

  // AC10: idle for 61 s -> released
  await kq(page, () => (window.__off += 61_000));
  await expect.poll(held, { timeout: 5000 }).toBe(0);
  // any input -> re-acquired
  const before = await requests();
  await page.mouse.move(100, 100);
  await page.touchscreen.tap(200, 300);
  await expect.poll(held, { timeout: 5000 }).toBe(1);
  expect(await requests()).toBeGreaterThan(before);
  // paused -> released
  await kq(page, () => window.KQ.Game.Loop.setPaused(true));
  await expect.poll(held, { timeout: 5000 }).toBe(0);
  await kq(page, () => window.KQ.Game.Loop.setPaused(false));
  await page.touchscreen.tap(200, 300);
  await expect.poll(held, { timeout: 5000 }).toBe(1);
  expect(problems).toEqual([]);
  await ctx.close();
});

test("AC10: no wake lock support is not an error", async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const page = await ctx.newPage();
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "wakeLock", { value: undefined }),
  );
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto(GAME + "?still=1&autoq=0&q=low");
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 90_000 }).toBe(true);
  await start(page);
  // an intentional soak: let a few frames and the wake-lock tick run so a late error would surface
  await page.waitForTimeout(1500);
  expect(problems).toEqual([]);
  await ctx.close();
});
