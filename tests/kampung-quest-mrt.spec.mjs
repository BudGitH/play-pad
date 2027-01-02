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

test("AC2 a train that comes near or is put elsewhere at full speed does not throw the straps", async () => {
  const worst = await kq(page, () => {
    const T = window.KQ.Game.S.world.train;
    const near = (dt, far) => T.update(dt, { x: T.state().x + far, z: T.car.position.z });
    T.hold(true, "mrt_bay");
    T.setX(560);
    for (let i = 0; i < 120; i += 1) near(0.05, 0); // at rest
    let most = 0;
    const watch = () => (most = Math.max(most, Math.abs(T.cars.straps.lean)));
    for (let i = 0; i < 100; i += 1) {
      T.setX(560 - i); // 20 m/s, out of sight for the first half
      near(0.05, i < 50 ? 400 : 0);
      if (i >= 50) watch();
    }
    T.setX(260);
    for (let i = 0; i < 20; i += 1) near(0.05, 0), watch();
    T.release("mrt_pasir");
    return most;
  });
  expect(worst).toBeLessThan(0.05);
});

// Minutes: two for every leg the train still has to run, round by the end of the line when it goes the other way.
test("AC3 after a ride to a stop in the middle the train goes on the same way, and the boards say so", async () => {
  const seen = await kq(page, () => {
    const T = window.KQ.Game.S.world.train;
    const at = { x: 98, z: -40 };
    const arrive = (from, to) => {
      T.stopAt(from);
      T.hold(true, to);
      T.setX(T.stations.find((s) => s.id === to).x);
      T.release(to);
      const says = JSON.parse(T.screens.text());
      for (let t = 0; t < 17; t += 0.1) T.update(0.1, at);
      return {
        last: says.last,
        boards: says.boards.map((b) => b.line),
        next: JSON.parse(T.screens.text()).stop.name,
      };
    };
    return [arrive("mrt_kampung", "mrt_town"), arrive("mrt_pasir", "mrt_town")];
  });
  expect(seen[0]).toEqual({
    last: "Pasir Ris",
    boards: ["10 min", "At platform", "2 min", "4 min"],
    next: "Gelam Bay",
  });
  expect(seen[1]).toEqual({
    last: "Kampung",
    boards: ["2 min", "At platform", "6 min", "8 min"],
    next: "Kampung",
  });
});

test("a train that waits at the platform stays there with its doors open for the hero", async () => {
  await goTo("mrt_kampung");
  const seen = await kq(page, () => {
    const G = window.KQ.Game;
    const T = G.S.world.train;
    T.stopAt("mrt_kampung");
    const home = T.state().x;
    G.Mrt.ride("mrt_gate_kampung");
    const rows = [];
    for (let i = 0; i < 600 && !window.__kq.mrt().aboard; i += 1) {
      if (!T.state().held) T.stopAt("mrt_kampung"); // it waits for him
      window.__kq.step(50, true);
      if (T.state().held) rows.push([Math.abs(T.state().x - home), T.state().doors]);
    }
    G.HomeSeq.skip();
    return { rows, after: T.state(), riding: window.__kq.mrt().riding };
  });
  expect(seen.rows.length).toBeGreaterThan(5);
  expect(Math.max(...seen.rows.map((r) => r[0]))).toBeLessThan(0.01);
  expect(Math.min(...seen.rows.map((r) => r[1]))).toBe(1);
  expect(seen.riding).toBe(false);
  expect([seen.after.at, seen.after.held, seen.after.doors]).toEqual(["mrt_town", false, 1]);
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
    const grips = G.TrainPeople.grips();
    G.Camera.clearShot();
    G.Player.release(P);
    window.__kq.place(98, -40.8, 0, true);
    window.__kq.step(50);
    return { near, held, grips, far: G.TrainPeople.debug().drawn };
  });
  expect(seen.near.aboard).toBe(20);
  expect(seen.near.drawn).toBeGreaterThan(4);
  expect(seen.far).toBe(0);
  expect(seen.held).toHaveLength(5);
  // a strap gives a little until its grip is in the hand: more than this and it would look like rubber
  for (const k of seen.held) expect(k).toBeGreaterThan(0.95);
  for (const k of seen.held) expect(k).toBeLessThan(1.34);
  expect(seen.grips).toHaveLength(5);
  expect(Math.max(...seen.grips)).toBeLessThan(0.03);
});

/** Ride and look at every phase: what the boards say and where the hero is on the screen. */
async function rideFrom(gate, station) {
  await goTo(station);
  expect(await kq(page, (g) => window.KQ.Game.Mrt.ride(g), gate)).toBe(true);
  const seen = [];
  for (let i = 0; i < 160; i += 1) {
    const now = await kq(
      page,
      (quiet) => {
        for (let k = 0; k < 9; k += 1) window.__kq.step(50, true);
        window.__kq.step(50, quiet); // every second look is drawn: 160 pictures took a slow runner over 5 minutes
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
      },
      i % 2 === 1,
    );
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

test("Skip ride stands ready from the gate on, clear of Jump, and one tap there is the whole ride", async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await goTo("mrt_pasir");
  await kq(page, () => {
    window.KQ.Game.Mrt.ride("mrt_gate_pasir");
    window.__kq.step(50);
  });
  const skip = page.getByRole("button", { name: /^Skip ride to/ });
  await expect(skip).toBeVisible();
  await expect(page.locator("#kqJump")).toBeHidden();
  await skip.click();
  const after = await kq(page, () => {
    window.__kq.step(50);
    const G = window.KQ.Game;
    return { mrt: window.__kq.mrt(), locked: Boolean(G.S.player.locked), x: G.S.player.pos.x };
  });
  expect([after.mrt.riding, after.locked]).toEqual([false, false]);
  expect(Math.abs(after.x - 254)).toBeLessThan(1); // Gelam Bay's gate
  await expect(skip).toBeHidden();
});

test("no error was logged on the way", async () => {
  expect(errors).toEqual([]);
});
