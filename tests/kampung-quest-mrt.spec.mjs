// Kampung Quest, PLAY-040: the MRT as it is today. The new train and its ride:
//   - AC1 the doors of the train stand in front of the platform's screen doors at every station, and only the
//     platform side opens;
//   - AC2 the hand straps lag when the train starts, lean the other way when it brakes and come to rest;
//   - AC3 the displays on board name the next stop while the train runs and the stop itself when it stands there;
//   - AC4 people are aboard: on the benches and at the straps (the hand at the grip), drawn only near the train;
//   - AC5 from the gate to the other town's gate the hero is in the picture, phone landscape and portrait.
// The page runs `?still=1` and is driven by steps. One booted page for the whole file.
// Run: PW_PORT=5611 npx playwright test tests/kampung-quest-mrt.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
let page;
const errors = [];

test.describe.configure({ mode: "serial", timeout: 300_000 });

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(GAME);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.setMinute(600));
});

test.afterAll(async () => page.close());

/** Stand at a station's gates and wait until the models of the place have come. */
async function goTo(id) {
  await kq(
    page,
    (st) => {
      const s = window.KQ.WorldParts.LAYOUT.centre.mrt.stations.find((q) => q.id === st);
      window.__kq.place(s.gate.x, -40.8, 0, true);
    },
    id,
  );
  const pending = () =>
    kq(page, () => {
      window.__kq.step(100, true);
      return window.KQ.WorldParts.Stream.pending();
    });
  await expect.poll(pending, { timeout: 60_000 }).toBeFalsy();
}

test("AC1 the train's doors meet the screen doors at every station, on the platform side only", async () => {
  await goTo("mrt_pasir");
  const rows = await kq(page, () => {
    const W = window.KQ.Game.S.world;
    const m = new window.THREE.Matrix4();
    /** The x of every leaf of an instanced door mesh, in the world. */
    const xs = (name, side) => {
      const out = [];
      W.train.group.traverse((o) => {
        for (let i = 0; o.name === name && i < o.count; i += 1) {
          o.updateWorldMatrix(true, false);
          o.getMatrixAt(i, m);
          m.premultiply(o.matrixWorld);
          if (!side || Math.sign(m.elements[14] - W.train.car.position.z) === side)
            out.push(Number(m.elements[12].toFixed(2)));
        }
      });
      return out.sort((a, b) => a - b);
    };
    return W.train.stations.map((s) => {
      W.train.stopAt(s.id);
      const at = {};
      [0, 1].forEach((k) => {
        W.train.setDoors(k);
        at[k] = { mine: xs("mrtTrainDoors", 1), far: xs("mrtTrainDoors", -1) };
      });
      const psd = xs("mrtTrainScreenDoors").filter((x) => Math.abs(x - s.x) < 20);
      return { id: s.id, at, psd: psd.length };
    });
  });
  expect(rows).toHaveLength(4);
  for (const r of rows) {
    expect(r.at[0].mine.length, r.id).toBeGreaterThan(5);
    expect(r.psd, r.id).toBeGreaterThan(5);
    const slid = r.at[1].mine.map((x, i) => Math.abs(x - r.at[0].mine[i]));
    expect(Math.min(...slid), r.id).toBeGreaterThan(0.4); // every platform leaf slides away
    expect(r.at[1].far, r.id).toEqual(r.at[0].far); // the far side stays shut
  }
});

test("AC2 the straps lag, lean the other way at the brake and come to rest", async () => {
  const lean = await kq(page, () => {
    const T = window.KQ.Game.S.world.train;
    const at = { x: 0, z: T.car.position.z };
    T.hold(true, "mrt_bay");
    const out = [];
    for (let t = 0; t < 24; t += 0.05) {
      const k = Math.min(1, Math.max(0, (t - 1) / 12));
      at.x = 560 - 306 * (k * k * (3 - 2 * k));
      T.setX(at.x);
      T.update(0.05, at);
      out.push(T.cars.straps.lean);
    }
    T.release("mrt_pasir");
    return out;
  });
  const mean = (a, b) => lean.slice(a * 20, b * 20).reduce((s, v) => s + v, 0) / ((b - a) * 20);
  expect(Math.abs(mean(0, 1))).toBeLessThan(0.02);
  expect(mean(2, 5)).toBeGreaterThan(0.1); // the train goes west: they lag to the east
  expect(mean(9, 12)).toBeLessThan(-0.1);
  expect(Math.abs(mean(22, 24))).toBeLessThan(0.03);
  expect(Math.max(...lean.map(Math.abs))).toBeLessThan(1); // never up to the ceiling
});

test("AC4 people sit and hold the straps, and nobody is drawn when the train is far", async () => {
  const seen = await kq(page, () => {
    const G = window.KQ.Game;
    const T = G.S.world.train;
    const P = G.S.player;
    T.stopAt("mrt_pasir");
    window.__kq.place(560, -40.8, Math.PI, true);
    P.pos.set(T.car.position.x, 6.3, T.car.position.z);
    G.Player.lock(P, null, "idle");
    G.Camera.shot({ target: P.pos, yaw: -1.5, pitch: 0.1, dist: 3, open: true, cut: true });
    window.__kq.step(50);
    window.__kq.step(50);
    const near = G.TrainPeople.debug();
    const held = [...T.cars.straps.held.values()];
    G.Camera.clearShot();
    G.Player.release(P);
    window.__kq.place(98, -40.8, 0, true);
    window.__kq.step(50);
    return { near, held, far: G.TrainPeople.debug().drawn };
  });
  expect(seen.near.aboard).toBe(20);
  expect(seen.near.drawn).toBeGreaterThan(4);
  expect(seen.far).toBe(0);
  expect(seen.held).toHaveLength(5);
  // a strap gives a little until its grip is in the hand: more than this and it would look like rubber
  for (const k of seen.held) expect(k).toBeGreaterThan(0.95);
  for (const k of seen.held) expect(k).toBeLessThan(1.35);
});

/** Ride and look at every phase: what the boards say and where the hero is on the screen. */
async function rideFrom(gate, station) {
  await goTo(station);
  expect(await kq(page, (g) => window.KQ.Game.Mrt.ride(g), gate)).toBe(true);
  const seen = [];
  for (let i = 0; i < 160; i += 1) {
    const now = await kq(page, () => {
      for (let k = 0; k < 9; k += 1) window.__kq.step(50, true);
      window.__kq.step(50);
      const m = window.__kq.mrt();
      const H = window.__kq.heroScreen();
      return {
        riding: m.riding,
        phase: m.phase,
        aboard: m.aboard,
        chest: H.chest,
        says: window.KQ.Game.S.world.train.screens.text(),
        calls: window.__kq.stats().calls,
      };
    });
    seen.push(now);
    if (!now.riding) return seen;
  }
  throw new Error("the ride did not end");
}

for (const [name, w, h, gate, from, next] of [
  ["phone landscape", 844, 390, "mrt_to_bay_pasir", "mrt_bay", ["Pasir Ris", "EW 1"]],
  ["phone portrait", 390, 844, "mrt_to_town_kampung", "mrt_town", ["Kampung", "EW 4"]],
]) {
  test(`AC3 + AC5 the ride, ${name}: the boards name the stop and the hero is in the picture`, async () => {
    await page.setViewportSize({ width: w, height: h });
    const seen = await rideFrom(gate, from);
    const phases = [...new Set(seen.map((s) => s.phase))];
    expect(phases).toEqual(expect.arrayContaining(["gate", "riding", "arrived"]));
    const running = seen.filter((s) => s.phase === "riding").map((s) => JSON.parse(s.says));
    expect(running.length).toBeGreaterThan(3);
    for (const b of running) expect([b.stop.name, b.stop.code]).toEqual(next);
    const there = JSON.parse(seen.filter((s) => s.phase === "arrived").pop().says);
    expect([there.at, there.stop.name]).toEqual([true, next[0]]);
    const out = seen.filter(({ chest: c }) => !(c.x > 0 && c.x < w && c.y > 0 && c.y < h));
    expect(out.map((s) => [s.phase, s.chest])).toEqual([]);
    expect(Math.max(...seen.map((s) => s.calls))).toBeLessThan(400);
  });
}

test("no error was logged on the way", async () => {
  expect(errors).toEqual([]);
});
