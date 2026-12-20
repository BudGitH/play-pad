// Kampung Quest: family at home (quality round). Nobody paces back and forth; "Watch TV" (Makkah: "Sit
// together") seats the hero and the family side by side; "Ask for a meal" makes a parent cook for free and
// the family eats with the hero, with 0 coins.
// Run: PW_PORT=5616 npx playwright test tests/kampung-quest-quality-family.spec.mjs --project=kampung-quest
// The page runs with `?still=1` (time moves only through __kq.step), like the other Kampung Quest specs.
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const CITIES = [
  { name: "kampung", url: BASE, gather: "home_tv", parent: "home_ibu" },
  { name: "makkah", url: BASE + "&region=haramain", gather: "home_majlis", parent: "home_umm" },
];
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const step = (page, ms, quiet) => kq(page, (a) => window.__kq.step(a[0], a[1]), [ms, quiet]);
const family = (page) => kq(page, () => window.KQ.Game.HomeFamily.debug().members);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

let page;

/** Boot the game, press Start and wait until it runs. */
async function boot(page, url) {
  await page.goto(url);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kq button.primary").first().click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await step(page, 300);
}

/** Morning at home, inside the flat with the family about. */
async function inside(page, minute) {
  await kq(
    page,
    (m) => {
      window.__kq.setMinute(m);
      window.__kq.goHome({ instant: true });
    },
    minute,
  );
  await step(page, 1000, true);
}

/** Total distance a member walked and how far from where they began, over `seconds` of game play. */
async function track(page, seconds) {
  const start = await family(page);
  const path = Object.fromEntries(start.map((m) => [m.id, 0]));
  let last = start;
  for (let i = 0; i < seconds * 2; i += 1) {
    await step(page, 500, true);
    const now = await family(page);
    now.forEach((m, k) => (path[m.id] += dist(m, last[k])));
    last = now;
  }
  return { path, net: Object.fromEntries(last.map((m, k) => [m.id, dist(m, start[k])])) };
}

/** Run the game until `done(page)` is true (or fail after `seconds`). */
async function until(page, seconds, done) {
  for (let i = 0; i < seconds * 2; i += 1) {
    await step(page, 500, true);
    if (await done()) return;
  }
  throw new Error("the scene did not reach its goal in " + seconds + " s");
}

/** A hungry hero with an empty purse. */
const hungry = (page) =>
  kq(page, () => {
    const s = window.KQ.Game.S.sim;
    s.needs.restore({ hunger: 20, energy: 80 });
    s.economy.spend(s.economy.coins);
  });

/** Nobody paces: settled people stay put and a routine change is one walk. */
function routineTests() {
  test("settled people stay put: nobody paces back and forth", async () => {
    await inside(page, 9 * 60 + 10);
    await step(page, 40_000, true); // let the morning routine settle
    const { path, net } = await track(page, 20);
    for (const id of Object.keys(path)) {
      // a settled person (sitting, standing, cooking) is not walking in place or shuffling
      expect(path[id], id + " path").toBeLessThan(0.6);
      expect(net[id], id + " net").toBeLessThan(0.6);
    }
    const walkers = (await family(page)).filter((m) => m.walking);
    expect(walkers).toHaveLength(0);
  });

  test("a change of routine is one clean walk, not a back-and-forth", async () => {
    await kq(page, () => window.__kq.setMinute(11 * 60 + 5));
    const first = await family(page);
    const { path, net } = await track(page, 30);
    for (const [k, m] of first.entries()) {
      // path length is at most 1.6x the straight line plus a metre of detour round furniture
      expect(path[m.id], m.id).toBeLessThan(net[m.id] * 1.6 + 1.0);
      expect(k).toBeGreaterThanOrEqual(0);
    }
    const after = await family(page);
    expect(after.filter((m) => m.walking)).toHaveLength(0);
    for (const m of after) expect(m.pose, m.id).not.toBe("walk");
  });
}

/** The TV canvas reduced to one number, so two frames can be compared. */
const screenHash = () =>
  kq(page, () => {
    const imgs = [];
    window.KQ.Game.Home.home().group.traverse((o) => {
      const t = o.material && o.material.map;
      if (t && t.image && t.image.getContext) imgs.push(t.image);
    });
    const img = imgs.find((c) => c.width === 160 && c.height === 100);
    if (!img) return 0;
    const px = img.getContext("2d").getImageData(0, 0, 160, 100).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 1) sum = (sum * 31 + px[i]) % 1000003;
    return sum;
  });

/** Sit together: the family and the hero have their own places. */
function sitTests(city) {
  test("the family sits together and the hero joins them", async () => {
    await inside(page, 9 * 60 + 10);
    await kq(page, (id) => window.__kq.homeAct(id), city.gather);
    await until(page, 25, async () => {
      const tv = await kq(page, () => window.KQ.Game.HomeTv.debug());
      const sit = await kq(page, () => window.KQ.Game.Sit.debug().mode);
      return tv.on && sit === "seated";
    });
    const members = await family(page);
    expect(members.filter((m) => m.walking)).toHaveLength(0);
    // everybody has their own place (no two on one seat)
    for (let i = 0; i < members.length; i += 1)
      for (let j = i + 1; j < members.length; j += 1)
        expect(dist(members[i], members[j])).toBeGreaterThan(0.45);
    const tv = await kq(page, () => window.KQ.Game.HomeTv.debug());
    expect(tv.chip).toBe(true);
    if (city.gather === "home_tv") expect(tv.screen).toBe(true);
  });

  test("the TV picture moves", async () => {
    test.skip(city.gather !== "home_tv", "Makkah gathers round a tray, not a TV");
    const a = await screenHash();
    await step(page, 1500, true);
    expect(a).toBeGreaterThan(0);
    expect(await screenHash()).not.toBe(a);
  });
}

/** Getting up, and the prayer gate. */
function getUpTests(city) {
  test("Get up frees the hero and lets the family go on", async () => {
    await page.locator(".kq-getup").click();
    await step(page, 2500, true);
    expect(await kq(page, () => window.KQ.Game.HomeTv.debug().on)).toBe(false);
    expect(await kq(page, () => window.KQ.Game.Sit.debug().mode)).not.toBe("seated");
    expect(await kq(page, () => window.__kq.state().locked)).toBe(false);
  });

  test("no sitting together during a prayer call", async () => {
    await inside(page, 12 * 60 + 20);
    await kq(page, () => window.__kq.forcePrayer("zohor"));
    await step(page, 500, true);
    await kq(page, (id) => window.__kq.homeAct(id), city.gather);
    await step(page, 1500, true);
    expect(await kq(page, () => window.KQ.Game.HomeTv.debug().on)).toBe(false);
  });
}

/** Ask for the meal with an empty purse; the parent walks to the stove. */
async function askToCook() {
  await inside(page, 9 * 60 + 41);
  const idle = await kq(page, () => window.__kq.state().targets.map((t) => t.id));
  expect(idle).not.toContain("home_cook"); // not hungry: no offer
  await hungry(page);
  await step(page, 500, true);
  const targets = await kq(page, () => window.__kq.state().targets.map((t) => t.id));
  expect(targets[0]).toBe("home_cook");
  expect(await kq(page, () => window.KQ.Game.S.sim.economy.coins)).toBe(0);
  await kq(page, () => window.__kq.homeAct("home_cook"));
}

/** The parent stirs a pot with steam; she stands at the stove. */
async function watchCooking(city) {
  const stage = () => kq(page, () => window.KQ.Game.HomeCook.debug().stage);
  await until(page, 40, async () => (await stage()) === "cooking");
  const cooking = await kq(page, () => window.KQ.Game.HomeCook.debug());
  expect(cooking.cook).toBe(city.parent);
  expect(cooking.pot).toBe(true);
  await step(page, 4000, true);
  const steam = await kq(page, () => window.KQ.Game.HomeCook.debug().steam);
  expect(Math.max(...steam)).toBeGreaterThan(0);
  const cook = (await family(page)).find((m) => m.id === city.parent);
  expect(cook.walking).toBe(false);
}

/** Cooking, then the family eats with the hero, at no cost. */
function cookTests(city) {
  test("a parent cooks for a hungry hero with no coins, then the family eats together @slow", async () => {
    await askToCook();
    await watchCooking(city);
    await until(page, 40, () => kq(page, () => Boolean(document.querySelector(".kq-eat-next"))));
    await step(page, 3000, true);
    expect((await family(page)).filter((m) => m.eating).length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < 12; i += 1) {
      const next = page.locator(".kq-eat-next");
      if (!(await next.count())) break;
      await next.click();
      await step(page, 600, true);
    }
    await until(page, 60, async () => !(await kq(page, () => window.KQ.Game.HomeCook.active())));
    expect(await kq(page, () => window.KQ.Game.S.sim.economy.coins)).toBe(0);
    expect(await kq(page, () => window.__kq.state().locked)).toBe(false);
  });
}

for (const city of CITIES) {
  test.describe.serial(city.name, () => {
    test.beforeAll(async ({ browser }) => {
      page = await browser.newPage({ viewport: { width: 960, height: 600 } });
      await boot(page, city.url);
    });
    test.afterAll(async () => page.close());
    routineTests();
    sitTests(city);
    getUpTests(city);
    cookTests(city);
  });
}
