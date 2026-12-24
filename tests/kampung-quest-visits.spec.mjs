// Kampung Quest, PLAY-033 (every shop has its experience): look round, make something, buy.
//   - every shop of both cities has a visit, and each of its cards has a place where the hero can stand, that is clear
//     and faces the thing the card is about;
//   - one shop of every trade is played from the first card to the last: the hero is where the card says, the hands
//     reach what they hold, every choice shows;
//   - a visit is stamped once, "Not now" works in the middle of a walk, a prayer that falls due waits its turn, and
//     nothing is left behind in the scene.
// Feature record: features/kampung-quest-environment/. Run:
//   PW_PORT=5865 npx playwright test tests/kampung-quest-visits.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { bootVisits, begin } from "./kq-visit-driver.mjs";

const OPEN = 660;

/** Page side: one shop id for every trade (the sign it hangs out), the clinic left out: it has a spec of its own. */
function onePerTrade() {
  const seen = new Map();
  window.KQ.ShopSpots.list(window.KQ.region).forEach((s) => {
    if (s.id !== "clinic" && !seen.has(s.sign)) seen.set(s.sign, s.id);
  });
  return [...seen.entries()];
}

/**
 * Page side: every place of every shop. Where the hero really stands (the place itself, or the nearest free spot beside
 * it): is there room for a body, is it on the floor, does it look at its thing from near by?
 */
function badPlaces() {
  const { KQ } = window;
  const { S, CrowdZones, VisitStage } = KQ.Game;
  window.__kq.setMinute(660); // open: the shutters are up
  window.__kq.step(500, true);
  const bad = [];
  let count = 0;
  const check = (at, p) => {
    count += 1;
    const turn = Math.atan2(p.look.x - p.x, p.look.z - p.z) - p.heading;
    if (Math.cos(turn) < 0.99) bad.push(at + "looks away");
    const far = Math.hypot(p.look.x - p.x, p.look.z - p.z);
    if (far < 0.25 || far > 6.5) bad.push(at + "too far or too near " + far.toFixed(2));
    const plate = at === "clinic scale: "; // one stands on the scale, against its rod
    if (!plate && !CrowdZones.clear(S.world, p.x, p.z, 0.2)) bad.push(at + "in the furniture");
    if (Math.abs(S.world.heightAt(p.x, p.z) - 0.14) > 0.16) bad.push(at + "not on the floor");
  };
  KQ.ShopSpots.list(KQ.region).forEach((shop) => {
    const all = Object.entries({ ...shop.spots, make: shop.make });
    all.forEach(([name, p]) => check(`${shop.id} ${name}: `, p.seats ? p : VisitStage.standing(p)));
  });
  return { bad, count };
}

/** Play the visit of one shop from the first card to the last and check every card. */
async function playThrough(page, [sign, id], pick) {
  expect(await begin(page, id, OPEN), sign).toBe(true);
  const cards = await page.evaluate((n) => window.visits.play(n), pick);
  const kinds = cards.map((c) => c.kind);
  expect(kinds.filter((k) => k === "see").length, sign + ": things to look at").toBeGreaterThan(1);
  expect(
    kinds.some((k) => k === "pick" || k === "tap" || k === "quiz"),
    sign + ": to do",
  ).toBe(true);
  expect(kinds.at(-1), sign).toBe("end");
  cards.forEach((c) => {
    const at = `${sign}, ${c.title}: `;
    expect(c.ready, at + "arrived").toBe(true);
    expect(c.off, at + "at its place").toBeLessThan(0.13); // from less than 12 cm nobody walks
    if (c.model) expect(c.short, at + "the hands reach").toBeLessThan(0.06);
    if (c.kind === "see") expect(c.model, at + "empty hands while looking").toBeFalsy();
    expect(c.words.length, at + "words").toBeGreaterThan(5);
    expect(c.words, at + "no gaps in the words").not.toMatch(/\{\d\}|undefined|NaN/);
  });
  expect(
    cards.at(-1).model || cards.some((c) => c.model),
    sign + ": something in the hands",
  ).toBeTruthy();
  return page.evaluate(() => window.visits.leave("finish"));
}

/** Page side: leave in the middle of a walk to the next thing (some things lie one step apart: no walk to stop). */
function stopWhileWalking(id) {
  const v = window.visits;
  const k = window.__kq;
  const { S } = window.KQ.Game;
  const before = S.scene.children.length;
  v.begin(id, 660);
  const underWay = () => {
    v.settle();
    v.work(0);
    v.turn();
    k.step(300, true);
    return !v.now().ready;
  };
  const walking = [1, 2, 3].some(underWay);
  const left = v.leave("stop");
  k.input("up", true);
  const from = { x: S.player.pos.x, z: S.player.pos.z };
  k.step(700, true);
  k.input("up", false);
  k.input("down", true);
  k.step(700, true);
  k.input("down", false);
  const moved = Math.hypot(S.player.pos.x - from.x, S.player.pos.z - from.z) > 0.05;
  return { walking, left, moved, more: S.scene.children.length - before };
}

/** Page side: a prayer falls due during a visit, and later Pray is pressed while the card is tucked away. */
function prayerDuring(id) {
  const v = window.visits;
  const k = window.__kq;
  const G = window.KQ.Game;
  v.begin(id, 660);
  v.settle();
  k.forcePrayer("zohor");
  k.step(1500, true);
  const during = { visit: G.ShopVisit.open(), pray: G.PrayerFlow.screenOpen() };
  G.RitualUI.active.minimise("child");
  G.PrayerFlow.pressPray();
  k.step(2500, true);
  const { player } = G.S;
  const after = {
    visit: G.ShopVisit.open(),
    locked: player.locked,
    waits: G.PrayerFlow.state.later,
  };
  return { during, after, way: Boolean(G.PrayerFlow.state.guide || G.MapTarget.active()) };
}

test.describe.configure({ mode: "serial", timeout: 300_000 });

/** A second visit to a shop: no second stamp, no more coins. */
async function secondVisit(page) {
  const [first] = await page.evaluate(onePerTrade);
  const had = () =>
    page.evaluate(() => {
      const { economy, visits } = window.KQ.Game.S.sim;
      return [economy.coins, visits.snapshot().length];
    });
  await playThrough(page, first, 1);
  const before = await had();
  expect(before[1]).toBeGreaterThan(0);
  await playThrough(page, first, 0);
  expect(await had()).toEqual(before);
}

/** "Not now" on the way to a thing, and a prayer that falls due during a visit. */
async function interrupted(page) {
  const [[, id]] = await page.evaluate(onePerTrade);
  const stop = await page.evaluate(stopWhileWalking, id);
  expect(stop.walking).toBe(true);
  expect(stop.left).toEqual({ open: false, locked: false, busy: false });
  expect(stop.moved).toBe(true);
  expect(stop.more).toBeLessThanOrEqual(0);
  const { during, after, way } = await page.evaluate(prayerDuring, id);
  expect(during).toEqual({ visit: true, pray: false });
  expect(after).toEqual({ visit: false, locked: false, waits: false });
  expect(way).toBe(true); // shown the way to water
}

/** One shop of every trade from the first card to the last, and one stamp for each. */
async function everyTrade(page, pick) {
  const trades = await page.evaluate(onePerTrade);
  expect(trades.length).toBeGreaterThan(10);
  for (const t of trades) {
    const left = await playThrough(page, t, pick);
    expect(left, t[0]).toEqual({ open: false, locked: false, busy: false });
  }
  const stamps = await page.evaluate(() => window.KQ.Game.S.sim.visits.snapshot());
  expect(new Set(stamps).size).toBe(stamps.length);
  expect(stamps.length).toBe(trades.length);
}

/** The tests of one region on one shared page. */
function visitsOf(region, query, pick) {
  const errors = [];
  let page;
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    page = await bootVisits(browser, query, errors);
  });
  test.afterAll(() => page.close());

  test(`${region}: every place to stand is clear and faces its thing`, async () => {
    const { bad, count } = await page.evaluate(badPlaces);
    expect(count).toBeGreaterThan(40);
    expect(bad).toEqual([]);
  });
  test(`${region}: one shop of every trade, first card to last`, () => everyTrade(page, pick));
  test(`${region}: a second visit gives no second stamp and no coins`, () => secondVisit(page));
  test(`${region}: "Not now" on the way; a prayer waits its turn`, () => interrupted(page));
  test(`${region}: no console errors`, () => expect(errors).toEqual([]));
}

test.describe("Singapore (one shared page)", () => visitsOf("Singapore", "&hero=boy", 1));
test.describe("Makkah (one shared page)", () =>
  visitsOf("Makkah", "&region=haramain&hero=girl", 2));
