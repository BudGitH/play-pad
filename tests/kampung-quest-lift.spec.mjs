// Kampung Quest: the HDB lift (PLAY-037 L1-L5). Doors that slide into the wall, call button, storeys to press on a big
// panel, the display that counts, a stop at every storey pressed, the way home by itself, and Skip.
// Run: PW_PORT=6130 npx playwright test tests/kampung-quest-lift.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const CITIES = [
  { name: "kampung", url: BASE },
  { name: "makkah", url: BASE + "&region=haramain" },
];
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const step = (page, ms) => kq(page, (a) => window.__kq.step(a, true), ms);

/** Boot the game, press Start and wait until it runs. */
async function boot(page, url) {
  await page.goto(url);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.KQ.Game.Home.home().ready());
  await expect
    .poll(() => kq(page, () => window.KQ.Game.Home.home().ready()), { timeout: 60_000 })
    .toBe(true);
}

/** Call the lift and wait until the hero rides in it. */
async function getIn(page) {
  await kq(page, () => window.__kq.goHome());
  await until(page, () => Boolean(window.__kq.lift()));
}

/** Step the game until `fn` holds in the page (at most 60 s of the game). */
async function until(page, fn) {
  for (let i = 0; i < 600; i += 1) {
    if (await kq(page, fn)) return;
    await step(page, 100);
  }
  throw new Error("never: " + fn);
}

/**
 * The leaves of one door, shut to open: the greatest z of any corner (the wall's face is z = 0, outside is +z), and the
 * free width between the leaves when open.
 */
function leavesOf(which) {
  const h = window.KQ.Game.Home.home().build();
  const doors = which === "street" ? h.street.doors : h.doors;
  const front = [];
  let free = 0;
  for (let k = 0; k <= 1.001; k += 0.1) {
    doors.set(Math.min(1, k));
    const boxes = doors.leaves.map((m) => {
      m.geometry.computeBoundingBox();
      return m.geometry.boundingBox.clone().translate(m.position);
    });
    front.push(Math.max(...boxes.map((b) => b.max.z)));
    const right = Math.min(...boxes.filter((b) => b.min.x + b.max.x > 0).map((b) => b.min.x));
    const left = Math.max(...boxes.filter((b) => b.min.x + b.max.x < 0).map((b) => b.max.x));
    free = right - left;
  }
  doors.set(0);
  return { front: Math.max(...front), free, leaves: doors.leaves.length };
}

/** L1. */
function doorTest() {
  test("the doors run inside the wall, in the street and upstairs", async ({ page }) => {
    for (const which of ["street", "flat"]) {
      const d = await kq(page, leavesOf, which);
      expect(d.leaves, which).toBeGreaterThanOrEqual(2);
      expect(d.front, which + ": no leaf before the wall").toBeLessThanOrEqual(0.001);
      expect(d.free, which + ": a wheelchair fits through").toBeGreaterThan(0.85);
    }
  });
}

/** L2, in the street: what the call plate, the display and the doors do, in the order it happens. */
function callTest() {
  test("the call button lights, the display counts down, then the doors open", async ({ page }) => {
    const seen = await kq(page, function () {
      const d = window.KQ.Game.Home.home().build().street.doors;
      const keep = { light: d.light, show: d.show, set: d.set };
      const out = { lit: [], shown: [], openAt: -1 };
      d.light = (way) => (out.lit.push(way), keep.light.call(d, way));
      d.show = (n, dir) => (out.shown.push(n), keep.show.call(d, n, dir));
      d.set = (k) => (k > 0 && out.openAt < 0 && (out.openAt = out.shown.at(-1)), keep.set.call(d, k)); // prettier-ignore
      try {
        window.__kq.goHome();
        for (let i = 0; i < 300 && out.openAt < 0; i += 1) window.__kq.step(100, true);
      } finally {
        Object.assign(d, keep);
      }
      return out;
    });
    expect(seen.lit).toEqual([1, 0]);
    const down = seen.shown.filter((n, i) => n !== seen.shown[i - 1]);
    expect(down.length, "counts more than one storey").toBeGreaterThan(2);
    expect(down).toEqual(down.map((_, i) => down[0] - i));
    expect(seen.openAt, "the doors wait for the lift").toBe(1);
  });
}

/** L5: bell, doors shut, doors open. */
function doorKeysTest() {
  test("the bell rings, and the door buttons shut and open the doors", async ({ page }) => {
    await getIn(page);
    const was = await kq(page, () => window.__kq.lift());
    await page.getByRole("button", { name: "bell" }).click();
    await expect(page.getByText("Ring!")).toBeVisible();
    expect((await kq(page, () => window.__kq.lift())).calls).toEqual(was.calls);
    await kq(page, () => window.__kq.liftPress("floor", 2));
    await until(page, () => window.__kq.lift().phase === "open" && window.__kq.lift().at === 2);
    await page.getByRole("button", { name: "Doors close" }).click();
    await step(page, 100);
    expect((await kq(page, () => window.__kq.lift())).phase).toBe("closing");
    await step(page, 300);
    await page.getByRole("button", { name: "Doors open" }).click();
    await until(page, () => window.__kq.lift().doors === 1);
    expect((await kq(page, () => window.__kq.lift())).at, "still at the second storey").toBe(2);
  });
}

/** L4: the storeys pressed, in order; the display. */
function pressTest() {
  test("a pressed storey glows, the lift stops there and then goes home", async ({ page }) => {
    await getIn(page);
    const goal = await kq(page, () => window.__kq.lift().goal);
    for (const n of [4, 3])
      await page.getByRole("button", { name: `Storey ${n}`, exact: true }).click();
    await expect(page.locator(".kq-lift-storeys .lit")).toHaveCount(2);
    const seen = await rideThrough(page);
    expect(seen.stops.filter((n) => n < goal)).toEqual([3, 4]);
    expect(seen.counted, "the display counts every storey").toEqual(
      Array.from({ length: goal }, (_, i) => i + 1),
    );
    const h = await kq(page, () => window.__kq.home());
    expect([h.part, h.floor]).toEqual(["corridor", goal]);
    await expect(page.locator(".kq-lift-pad")).toHaveCount(0);
  });
}

/** Ride until the scene is over; where the doors were open and which storeys were shown. */
async function rideThrough(page) {
  const seen = await kq(page, () => {
    const out = { stops: [], counted: [] };
    for (let i = 0; i < 900 && window.__kq.home().scene; i += 1) {
      window.__kq.step(100, true);
      const l = window.__kq.lift();
      if (!l) continue;
      if (!out.counted.includes(l.at)) out.counted.push(l.at);
      if (l.doors > 0.9 && !out.stops.includes(l.at)) out.stops.push(l.at);
    }
    return out;
  });
  expect(await kq(page, () => window.__kq.home().scene)).toBeFalsy();
  return seen;
}

/** L4: Skip. */
function skipTest() {
  test("Skip takes the hero home at once", async ({ page }) => {
    await getIn(page);
    await kq(page, () => window.__kq.skipHome());
    await step(page, 200);
    const h = await kq(page, () => window.__kq.home());
    expect(h.part).toBe("corridor");
    await expect(page.locator(".kq-lift-pad")).toHaveCount(0);
  });
}

for (const city of CITIES) {
  test.describe(city.name, () => {
    test.beforeEach(({ page }) => boot(page, city.url));
    doorTest();
    callTest();
    doorKeysTest();
    pressTest();
    skipTest();
  });
}

test("without the flat's files the hero steps out into the street, and can try again", async ({
  page,
}) => {
  await page.route("**/env-data-home.js*", (r) => r.abort());
  await page.goto(BASE);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.goHome());
  await step(page, 500);
  await kq(page, () => window.__kq.skipHome()); // Skip waits for the files too
  const settled = () =>
    kq(page, () => (window.__kq.step(200, true), window.KQ.Game.Home.home().ready()));
  await expect.poll(settled, { timeout: 60_000 }).toBe(true);
  await until(page, () => !window.__kq.home().scene);
  const free = await kq(page, () => [window.__kq.home().part, window.__kq.state().locked]);
  expect(free).toEqual(["street", false]);
  await page.unroute("**/env-data-home.js*");
  await kq(page, () => window.__kq.goHome());
  await kq(page, () => window.__kq.skipHome());
  const home = () => kq(page, () => (window.__kq.step(200, true), window.__kq.home().part));
  await expect.poll(home, { timeout: 60_000 }).toBe("corridor");
});

/** Every key inside the picture, large enough for a finger and not under another one. */
function padFit() {
  const keys = [...document.querySelectorAll(".kq-lift-pad button:not([hidden])")];
  const bad = keys.filter(function (b) {
    const r = b.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    const inside = r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    return !inside || r.width < 48 || r.height < 48 || !b.contains(document.elementFromPoint(x, y));
  });
  return { keys: keys.length, bad: bad.map((b) => b.textContent || b.getAttribute("aria-label")) };
}

test("the panel fits every screen", async ({ page }) => {
  await boot(page, BASE);
  await getIn(page);
  // stopped at home with a higher storey still to go: "Get out here" is there too
  await kq(page, () => [0, 1].forEach((n) => window.__kq.liftPress("floor", window.__kq.lift().goal + n))); // prettier-ignore
  await until(page, () => window.__kq.lift().phase === "open");
  await expect(page.getByRole("button", { name: "Get out here" })).toBeVisible();
  for (const [width, height] of [
    [1280, 720],
    [820, 1180],
    [844, 390],
    [667, 331],
    [390, 844],
    [360, 640],
  ]) {
    await page.setViewportSize({ width, height });
    const want = { keys: 16, bad: [] };
    await expect.poll(() => kq(page, padFit), `${width} x ${height}`).toEqual(want);
  }
});
