// Kampung Quest: the hero's home (PLAY-016 H1-H7). Both cities: the HDB flat in the kampung (lobby lift,
// corridor, flat) and the apartment in Makkah (lobby lift, corridor, flat). The lift trip reaches the flat,
// the interior has colliders, Sleep lies the hero on the bed and passes time, the Wardrobe opens the
// tailor's sheet, Leave and the lift down end on the street, and the flat stays under the draw-call budget.
// Run: PW_PORT=5617 npx playwright test tests/kampung-quest-homes.spec.mjs --project=kampung-quest
// The page runs with `?still=1` (time moves only through __kq.step), like the other Kampung Quest specs.
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const CITIES = [
  { name: "kampung", url: BASE },
  { name: "makkah", url: BASE + "&region=haramain" },
];
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const step = (page, ms, quiet) => kq(page, (a) => window.__kq.step(a[0], a[1]), [ms, quiet]);
const home = (page) => kq(page, () => window.__kq.home());

/** Boot the game, press Start and wait until it runs. */
async function boot(page, url) {
  await page.goto(url);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kq button.primary").first().click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await step(page, 300);
}

/** Play the running home scene to its end (0.25 s a step, at most 60 s of game time). */
async function finishScene(page) {
  for (let i = 0; i < 240; i += 1) {
    await step(page, 250, true);
    if (!(await home(page)).scene) return;
  }
  throw new Error("the home scene did not end");
}

/** Stand at the street lobby and take the lift up to the corridor. */
async function goUp(page) {
  await kq(page, () => window.__kq.goHome());
  await finishScene(page);
}

/** The lift trip up. */
function tripTests() {
  test("the lobby offers the Lift and the trip ends in the corridor on the home floor", async ({
    page,
  }) => {
    const h0 = await home(page);
    expect(h0.available).toBe(true);
    const stand = await kq(page, () => window.KQ.Game.Home.home().street.stand);
    await kq(page, (s) => window.__kq.place(s.x, s.z, s.heading, true), stand);
    const targets = await kq(page, () => window.__kq.state().targets.map((t) => t.id));
    expect(targets[0]).toBe("home_door");
    await kq(page, () => window.__kq.homeAct("home_door"));
    await step(page, 300, true);
    expect((await home(page)).scene).toBeTruthy();
    await finishScene(page);
    const h = await home(page);
    expect(h.inside).toBe(true);
    expect(h.part).toBe("corridor");
    expect(h.floor).toBeGreaterThanOrEqual(6);
    expect(h.doors).toBeLessThan(0.05);
    expect(await kq(page, () => window.__kq.state().locked)).toBe(false);
  });
}

/** Walls and the draw-call budget inside the flat. */
function wallTests() {
  test("the interior has colliders: the hero cannot walk through the flat's walls", async ({
    page,
  }) => {
    await goUp(page);
    const h = await home(page);
    expect(h.colliders).toBeGreaterThan(12);
    // drop the hero into the bedroom's north wall (not in its door gap): the push-out puts them clear
    const o = await kq(page, () => window.KQ.Game.Home.home().origin);
    await kq(page, (w) => window.__kq.place(w.x + 4, w.z - 3.6, 0, true), o);
    await step(page, 300, true);
    const after = await home(page);
    expect(Math.abs(after.pos.z - (o.z - 3.6))).toBeGreaterThan(0.3);
  });

  test("inside the flat the draw calls stay well under the budget", async ({ page }) => {
    await goUp(page);
    const sp = (await home(page)).spots;
    for (const s of [sp.flatIn, sp.bedStand, sp.lobby]) {
      await kq(page, (a) => window.__kq.place(a.x, a.z, a.heading, true), s);
      await step(page, 500);
      expect(await kq(page, () => window.__kq.stats().calls)).toBeLessThan(400);
    }
  });
}

/** Sleep: the lie-down, the time and the energy, and a due prayer. */
function sleepTests() {
  test("Sleep: the hero lies on the bed in the lie pose, time passes and the energy is full", async ({
    page,
  }) => {
    await goUp(page);
    await kq(page, () => window.__kq.setMinute(10 * 60));
    const sp = (await home(page)).spots;
    await kq(page, (s) => window.__kq.place(s.x, s.z, s.heading, true), sp.bedStand);
    const before = await kq(page, () => window.__kq.state());
    const target = await kq(page, () => window.__kq.state().targets.map((t) => t.id));
    expect(target).toContain("home_bed");
    await kq(page, () => window.__kq.homeAct("home_bed"));
    let lying = null;
    for (let i = 0; i < 240 && !lying; i += 1) {
      await step(page, 100, true);
      const h = await home(page);
      if (h.sleeping) lying = h;
    }
    expect(lying).toBeTruthy();
    expect(lying.pose).toBe("lie");
    expect(lying.blanket).toBe(true);
    expect(lying.pos.y).toBeGreaterThan(0.45); // on the mattress, not the floor
    // the HEAD rests on the pillow (F.SeatFit.lie), so a real-size body's origin sits half its extra length down the
    // bed from the spot (0.2 m for the 1.38 m hero; this was 0.1 for the old 0.96 m toy)
    expect(Math.abs(lying.pos.x - sp.bedLie.x)).toBeLessThan(0.35);
    await finishScene(page);
    const after = await kq(page, () => window.__kq.state());
    expect(after.minute - before.minute).toBeGreaterThanOrEqual(25);
    expect(after.energy).toBe(100);
    const h = await home(page);
    expect(h.sleeping).toBe(false);
    expect(h.pose).toBeNull();
  });
}

/** Sleep says no kindly while a prayer is due. */
function prayerTests() {
  test("Sleep says no kindly while a prayer is due", async ({ page }) => {
    await goUp(page);
    await kq(page, () => window.__kq.forcePrayer("zohor"));
    const sp = (await home(page)).spots;
    await kq(page, (s) => window.__kq.place(s.x, s.z, s.heading, true), sp.bedStand);
    const m0 = await kq(page, () => window.__kq.state().minute);
    await kq(page, () => window.__kq.homeAct("home_bed"));
    await step(page, 500, true);
    const h = await home(page);
    expect(h.scene).toBeNull();
    expect(h.sleeping).toBe(false);
    expect(await kq(page, () => window.__kq.state().minute)).toBeLessThan(m0 + 2);
  });
}

/** The Wardrobe, leaving the flat, and Home on the map. */
function outTests() {
  test("Wardrobe opens the clothes sheet", async ({ page }) => {
    await goUp(page);
    const sp = (await home(page)).spots;
    await kq(page, (s) => window.__kq.place(s.x, s.z, s.heading, true), sp.wardrobe);
    const target = await kq(page, () => window.__kq.state().targets.map((t) => t.id));
    expect(target).toContain("home_wardrobe");
    await kq(page, () => window.__kq.homeAct("home_wardrobe"));
    await finishScene(page);
    await step(page, 300, true);
    expect((await kq(page, () => window.__kq.wardrobe())).open).toBe(true);
  });

  test("Leave and the lift down arrive at the street lobby, and the street is back", async ({
    page,
  }) => {
    await goUp(page);
    const sp = (await home(page)).spots;
    await kq(page, (s) => window.__kq.place(s.x, s.z, s.heading, true), sp.leave);
    await kq(page, () => window.__kq.homeAct("home_leave"));
    await finishScene(page);
    expect((await home(page)).inside).toBe(true);
    await kq(page, (s) => window.__kq.place(s.x, s.z, s.heading, true), sp.liftCall);
    await kq(page, () => window.__kq.homeAct("home_lift_down"));
    await finishScene(page);
    const h = await home(page);
    expect(h.inside).toBe(false);
    expect(h.hidden).toBe(0);
    const stand = await kq(page, () => window.KQ.Game.Home.home().street.stand);
    expect(Math.hypot(h.pos.x - stand.x, h.pos.z - stand.z)).toBeLessThan(4);
    expect(await kq(page, () => window.__kq.state().locked)).toBe(false);
  });

  test("Home is a place on the map", async ({ page }) => {
    const has = await kq(page, () => Boolean(window.KQ.Game.S.world.pois.home));
    expect(has).toBe(true);
    const places = await kq(page, () => window.__kq.map().places || []);
    if (places.length) expect(places.some((p) => p.id === "home" || p.kind === "home")).toBe(true);
  });
}

for (const city of CITIES) {
  test.describe(city.name, () => {
    test.beforeEach(async ({ page }) => boot(page, city.url));
    tripTests();
    wallTests();
    sleepTests();
    prayerTests();
    outTests();
  });
}

test("Sleep after Isyak wakes the hero just before Subuh", async ({ page }) => {
  await boot(page, BASE);
  const r = await kq(page, () => {
    const S = window.KQ.Game.HomeSleep;
    const T = window.KQ.PRAYER_TIMES;
    const m = (t) => window.KQ.Sim.Clock.parseHHMM(t);
    const at = (minute) => ({ night: S.isNight(minute), n: S.sleepMinutes(minute) });
    return { subuh: m(T.subuh), late: at(m(T.isyak) + 30), small: at(60), day: at(600) };
  });
  expect(r.late.night).toBe(true);
  expect((m0() + r.late.n) % 1440).toBeGreaterThan(r.subuh - 30);
  expect((m0() + r.late.n) % 1440).toBeLessThanOrEqual(r.subuh);
  expect(r.small.night).toBe(true);
  expect(r.day).toEqual({ night: false, n: 30 });
});

/** The clock minute used for the "late" probe: Isyak + 30 (so the wrap past midnight is covered). */
function m0() {
  return 20 * 60 + 8 + 30;
}
