// Kampung Quest: people keep apart, go somewhere, and go home at night (PLAY-044, features/kampung-quest-town-life,
// AC-N1..N4): nobody walks through anybody, no crowd at a block door, few people about late in the evening.
// Run: npx playwright test tests/kampung-quest-night-life.spec.mjs
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=med&hero=boy";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

let page;
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  page = await browser.newPage();
  await page.goto(GAME);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await kq(page, () => window.__kq.start(true));
  await kq(page, () => {
    window.__run = (s) => {
      for (let i = 0; i < s * 30; i += 1) window.KQ.Game.Loop.frame(1 / 30, true);
    };
  });
});
test.afterAll(() => page.close());

/** Browser-side: 30 s at a place; how often two people are in one spot, per second, and who is about. */
function watch([poi, minute]) {
  const C = window.KQ.Game.S.crowd;
  window.__kq.setMinute(minute);
  window.__kq.teleport(poi);
  window.__run(12);
  let pairs = 0;
  let people = 0;
  for (let s = 0; s < 30; s += 1) {
    window.__run(1);
    const on = C.members.filter((m) => m.show > 0.5 && !m.slot.sit && !m.gone);
    people += on.length;
    on.forEach((a, i) =>
      on.slice(i + 1).forEach(function (b) {
        if ((a.walker || b.walker) && Math.hypot(a.x - b.x, a.z - b.z) < 0.4) pairs += 1;
      }),
    );
  }
  return { pairs: pairs / 30, people: people / 30 };
}

test("AC-N1: walkers go round each other instead of through each other", async () => {
  test.setTimeout(180_000);
  for (const spot of [
    ["hawker", 1090],
    ["bus_town", 1090],
    ["pasir_mall", 1090],
  ]) {
    const r = await kq(page, watch, spot);
    expect(r.people, "a busy place: " + spot[0]).toBeGreaterThan(50);
    // before PLAY-044: 12, 12 and 27 pairs at any moment
    expect(r.pairs, "pairs inside each other at " + spot[0]).toBeLessThan(2.5);
  }
});

test("AC-N2: nobody walks to and fro: the next stop is never one of the last three", async () => {
  const r = await kq(page, () => {
    const C = window.KQ.Game.S.crowd;
    window.__kq.setMinute(1000);
    window.__kq.teleport("hawker");
    const stops = new Map();
    for (let s = 0; s < 40; s += 1) {
      window.__run(1);
      // the walks are long: put everybody a step before the end of theirs
      C.members.forEach(function (m) {
        if (!m.walker || m.onArrive || m.linger > 0 || !m.path.length) return;
        const end = m.path[m.path.length - 1];
        Object.assign(m, { x: end.x, z: end.z, wp: m.path.length - 1 });
      });
      C.members.forEach((m) => m.walker && m.seen && stops.set(m.id, m.seen.slice()));
    }
    let back = 0;
    let legs = 0;
    stops.forEach(function (list) {
      for (let i = 1; i < list.length; i += 1) {
        legs += 1;
        const near = (k) => Math.hypot(list[i].x - list[k].x, list[i].z - list[k].z) < 15;
        if (list.slice(0, i).some((_, k) => near(k))) back += 1;
      }
    });
    return { back, legs };
  });
  expect(r.legs, "walks looked at").toBeGreaterThan(10);
  expect(r.back / r.legs, "walks that went back").toBeLessThan(0.15);
});

test("AC-N3: at most two neighbours at a block door by day, one at night", async () => {
  let met = 0;
  for (const [minute, most] of [
    [800, 2],
    [1300, 1],
  ]) {
    for (const poi of ["block_a", "block_b", "block_c"]) {
      const n = await kq(
        page,
        function ([m, id]) {
          const S = window.KQ.Game.S;
          window.__kq.setMinute(m);
          window.__kq.teleport(id);
          window.__run(4);
          return S.npcs.agents.filter(
            (A) => !A.hidden && A.goal && A.goal.kind === "hide" && A.goal.home === id,
          ).length;
        },
        [minute, poi],
      );
      expect(n, poi + " at minute " + minute).toBeLessThanOrEqual(most);
      met += n;
    }
  }
  expect(met, "somebody comes to the door now and then").toBeGreaterThan(0);
});

test("AC-N3: at nine in the evening nobody at a block door vanishes while one looks at them", async () => {
  const r = await kq(page, () => {
    const { S } = window.KQ.Game;
    let looked = 0;
    let gone = 0;
    ["block_a", "block_b", "block_c"].forEach(function (id) {
      window.__kq.setMinute(20 * 60 + 58);
      window.__kq.teleport(id);
      window.__run(3);
      const e = S.camera.matrixWorld.elements;
      const seen = S.npcs.agents.filter(
        (A) =>
          !A.hidden &&
          A.goal?.kind === "hide" &&
          !A.path.length &&
          (A.x - e[12]) * e[8] + (A.z - e[14]) * e[10] < 0,
      );
      looked += seen.length;
      window.__run(6); // three game minutes: past nine
      gone += seen.filter((A) => A.hidden).length;
    });
    return { looked, gone, minute: S.sim.clock.minute };
  });
  expect(r.looked).toBeGreaterThan(0);
  expect(r.minute).toBeGreaterThan(21 * 60);
  expect(r.gone).toBe(0);
});

test("AC-N4: late in the evening the streets are quiet and no child waits alone", async () => {
  test.setTimeout(120_000);
  const evening = await kq(page, watch, ["hawker", 1090]);
  const night = await kq(page, watch, ["hawker", 1350]);
  expect(night.people, "about at 22:30 against 18:10").toBeLessThan(evening.people / 4);
  const alone = await kq(page, () => {
    const S = window.KQ.Game.S;
    window.__kq.setMinute(1350);
    window.__kq.teleport("town_plaza");
    window.__run(3);
    const kids = S.crowd.members.filter((m) => m.walker && m.kid).length;
    const aina = S.npcs.byId.kid_aina;
    const by = aina.hidden;
    window.__kq.setMinute(600);
    window.__kq.teleport("town_plaza");
    window.__run(3);
    return { kids, by, day: aina.hidden };
  });
  expect(alone).toEqual({ kids: 0, by: true, day: false });
});
