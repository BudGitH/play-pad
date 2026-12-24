// Kampung Quest, PLAY-033 (the clinic): a visit to the doctor from the desk to the sticker.
//   - the hero stands, sits and lies where the furniture is, and the doctor comes along to each place;
//   - each reason to come has its own words; a check-up fills the energy;
//   - "Not now" works at any moment, also while sitting; a closed clinic says when it opens;
//   - the haircut next door still has its chair, and the clinic keeps to the draw-call budget.
// Feature record: features/kampung-quest-environment/. Run:
//   PW_PORT=5864 npx playwright test tests/kampung-quest-clinic.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { bootVisits, begin } from "./kq-visit-driver.mjs";

const MORNING = 600; // Dr Nurul is in her room
const EVENING = 1140; // the doctor on duty
const NIGHT = 1300;

/** Page side: how far the doctor is from the hero, and from the place meant for him or her. */
function doctorAt() {
  const G = window.KQ.Game;
  const { helper: doctor, wanted } = G.VisitStaff.debug();
  const P = G.S.player.pos;
  const gap = (p) => Math.hypot(doctor.x - p.x, doctor.z - p.z);
  return { id: doctor && doctor.id, hero: gap(P), place: wanted ? gap(wanted) : 0 };
}

/** Play the whole visit: every card at its place, in the right pose, with the right thing in the hands. */
async function deskToSticker(page) {
  expect(await begin(page, "clinic", MORNING)).toBe(true);
  const cards = await page.evaluate(() => window.visits.play(0));
  const places = [...new Set(cards.map((c) => c.where))];
  expect(places).toEqual(["desk", "wait", "scale", "couch", "eyes", "room"]);
  cards.forEach((c) => {
    expect(c.ready, c.title).toBe(true);
    expect(c.off, c.title + ": the hero is at the place").toBeLessThan(0.08);
    expect(c.short, c.title + ": the hands reach what they hold").toBeLessThan(0.05);
    const pose = { wait: "sit", couch: "sit", eyes: "look" }[c.where] || "idle";
    expect(c.pose, c.title).toBe(pose);
  });
  const held = [...new Set(cards.map((c) => c.model).filter(Boolean))];
  expect(held).toEqual(["try_number", "try_heart", "try_thermo", "try_sticker_star"]);
}

/** After the last card: full of energy, one stamp, and the hero is free again. */
async function feelsBetter(page) {
  const energy = await page.evaluate(() => window.KQ.Game.S.sim.needs.snapshot().energy);
  expect(energy).toBeGreaterThan(99);
  const left = await page.evaluate(() => window.visits.leave("finish"));
  expect(left).toEqual({ open: false, locked: false, busy: false });
  const stamps = await page.evaluate(() => window.KQ.Game.S.sim.visits.snapshot());
  expect(stamps).toEqual(["kampung:klinik"]);
}

/** The doctor of that time of day comes to every place of the check-up and stands beside the hero. */
async function doctorComes(page, cast, minute) {
  expect(await begin(page, "clinic", minute)).toBe(true);
  const seen = {};
  for (let i = 0; i < 10; i += 1) {
    await page.evaluate(() => {
      window.visits.settle();
      window.visits.work(1);
      window.__kq.step(2500, true);
    });
    const { where } = await page.evaluate(() => window.visits.now());
    if (!["desk", "wait"].includes(where)) seen[where] = await page.evaluate(doctorAt);
    await page.evaluate(() => window.visits.turn());
  }
  expect(Object.keys(seen)).toEqual(["scale", "couch", "eyes", "room"]);
  Object.entries(seen).forEach(([where, d]) => {
    expect(d.id === "dr_nurul", where).toBe(cast);
    expect(d.place, where + ": at the place meant").toBeLessThan(0.35);
    expect(d.hero, where + ": beside the hero, not in the hero").toBeGreaterThan(0.6);
    expect(d.hero, where).toBeLessThan(2.6);
  });
  await page.evaluate(() => window.visits.leave("stop"));
}

/** Page side: how far the bar of the height rod is above the top of the head, once one stands tall. */
function barAboveHead() {
  const G = window.KQ.Game;
  window.visits.cards(2, 0);
  window.visits.work(0);
  window.__kq.step(2000, true);
  const box = new window.THREE.Box3().setFromObject(G.S.player.group);
  return G.VisitStaff.debug().bar - box.max.y;
}

/** Page side: "Not now" on the couch, then a step forward. */
function stopOnCouch() {
  const v = window.visits;
  const { S } = window.KQ.Game;
  v.cards(3, 0);
  const sat = [v.now().where, S.player.forcedPose, S.player.pos.y > 0.3];
  const left = v.leave("stop");
  const { pos } = S.player;
  const above = Math.abs(pos.y - S.world.heightAt(pos.x, pos.z));
  const from = { x: pos.x, z: pos.z };
  window.__kq.input("down", true);
  window.__kq.step(900, true);
  window.__kq.input("down", false);
  const walked = Math.hypot(pos.x - from.x, pos.z - from.z);
  const held = S.npcs.seats.filter((s) => s.taken === "hero").length;
  return { sat, left, above, walked, held };
}

/** Page side: draw calls from the middle of the clinic, looking four ways. */
function callsInside() {
  const { middle } = window.KQ.ShopSpots.get("clinic");
  const k = window.__kq;
  k.setMinute(660);
  return [0, 1, 2, 3].map((n) => {
    k.place(middle.x, middle.z, (n * Math.PI) / 2, true);
    k.step(400);
    return k.stats().calls;
  });
}

test.describe.configure({ mode: "serial", timeout: 240_000 });

test.describe("the clinic (one shared page)", () => {
  const errors = [];
  let page;
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    page = await bootVisits(browser, "&hero=girl", errors);
  });
  test.afterAll(() => page.close());

  test("from the desk to the sticker, every card at its place", () => deskToSticker(page));
  test("the visit fills the energy, gives one stamp and lets go", () => feelsBetter(page));
  test("Dr Nurul comes along to every place by day", () => doctorComes(page, true, MORNING));
  test("the doctor on duty comes along in the evening", () => doctorComes(page, false, EVENING));

  test("the bar of the scale comes down onto the head", async () => {
    await begin(page, "clinic", MORNING);
    const gap = await page.evaluate(barAboveHead);
    expect(gap).toBeGreaterThan(-0.01);
    expect(gap).toBeLessThan(0.04);
    await page.evaluate(() => window.visits.leave("stop"));
  });

  test("'Not now' on the couch: down to the floor, free to walk, and the seat is free", async () => {
    await begin(page, "clinic", MORNING);
    const out = await page.evaluate(stopOnCouch);
    expect(out.sat).toEqual(["couch", "sit", true]);
    expect(out.left).toEqual({ open: false, locked: false, busy: false });
    expect(out.above).toBeLessThan(0.02);
    expect(out.walked).toBeGreaterThan(0.2);
    expect(out.held).toBe(0);
  });

  test("a closed clinic says when it opens", async () => {
    expect(await begin(page, "clinic", NIGHT)).toBe(false);
    await expect(page.locator(".kq-toast").first()).toContainText(/open/i);
  });

  test("low tier: inside the draw-call budget", async () => {
    const calls = await page.evaluate(callsInside);
    calls.forEach((n) => expect(n).toBeGreaterThan(20)); // a frame was drawn
    calls.forEach((n) => expect(n).toBeLessThanOrEqual(400));
  });

  test("no console errors", () => expect(errors).toEqual([]));
});
