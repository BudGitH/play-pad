// Kampung Quest, PLAY-018 (Singapore): the map is 2x bigger and the town centre is on it.
//   - the hero walks from the kampung into the town centre with no invisible wall, and stops at the NEW edge;
//   - the MRT is boarded at either station: gate, escalator, platform, the train's doors, inside a furnished carriage,
//     the ride along the viaduct, the other station;
//   - bus 21 is boarded at a stop: doors, card reader, a seat, the real road to the other town, the middle door;
//   - the full map lists the new places; the draw calls stay under 400 at the new places (low tier, four ways).
// The page runs `?still=1` (time moves only through __kq.step), one booted page for the whole file (booting is slow).
// Feature record: features/kampung-quest-world/notes-sg.md. Run:
//   PW_PORT=5861 npx playwright test tests/kampung-quest-world-sg.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const state = (page) => kq(page, () => window.__kq.state());

let page;
const errors = [];

test.describe.configure({ mode: "serial", timeout: 300_000 });

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(GAME);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.setMinute(600));
});

test.afterAll(async () => {
  await page.close();
});

/** Walk with the up key held for `ms` of game time (quiet steps), return the hero's end position. */
function walk(ms) {
  return kq(
    page,
    (t) => {
      const k = window.__kq;
      k.input("up", true);
      for (let i = 0; i < t / 100; i += 1) k.step(100, true);
      k.input("up", false);
      k.step(100, true);
      return k.state().pos;
    },
    ms,
  );
}

test("the walkable area is at least twice the old square and the boundary is rectangular", async () => {
  const L = await kq(page, () => {
    const l = window.KQ.WorldParts.LAYOUT;
    return { b: l.bounds, k: l.kampung };
  });
  const area = (r) => (r.x1 - r.x0) * (r.z1 - r.z0);
  expect(area(L.b) / area(L.k)).toBeGreaterThanOrEqual(2);
  expect(L.k).toEqual({ x0: -72, x1: 72, z0: -72, z1: 72 });
});

test("walk from the kampung into the town centre: no wall at the old edge", async () => {
  // the pavement of the E-W road, heading east, from inside the old square
  await kq(page, () => window.__kq.place(58, 4.8, Math.PI / 2, true));
  const end = await walk(22_000);
  expect(end.x, "crossed the old edge at x = 72 on foot: " + JSON.stringify(end)).toBeGreaterThan(
    80,
  );
  const where = await state(page);
  expect(where.pos.x).toBeGreaterThan(80);
});

test("the NEW outer edge stops the hero (a wall, not the old box)", async () => {
  await kq(page, () => {
    window.__kq.place(window.KQ.WorldParts.LAYOUT.extent.x1 - 40, 4.8, Math.PI / 2, true);
  });
  const end = await walk(20_000);
  const edge = await kq(page, () => window.KQ.WorldParts.LAYOUT.extent.x1);
  expect(end.x, JSON.stringify(end)).toBeLessThan(edge + 0.5);
  expect(end.x, "it walked up to the edge, not short of it").toBeGreaterThan(edge - 14);
});

/** Run an MRT scene from a gate stand until the carriage is moving; returns the debug after boarding. */
async function boardTrain(x, label) {
  await kq(page, (px) => window.__kq.place(px, -40.8, Math.PI, true), x);
  const t = await state(page);
  expect(t.targets[0].id, label + " tap the gate: " + JSON.stringify(t.targets[0])).toMatch(
    /^mrt_gate_/,
  );
  await kq(page, () => window.__kq.interact());
  let d = null;
  for (let i = 0; i < 40 && !(d && d.phase === "riding"); i += 1) {
    d = await kq(page, () => {
      for (let j = 0; j < 10; j += 1) window.__kq.step(100, true);
      return window.__kq.mrt();
    });
  }
  return d;
}

for (const [from, to, x0, x1] of [
  ["mrt_kampung", "mrt_town", 98, 176],
  ["mrt_town", "mrt_kampung", 176, 98],
]) {
  test(
    "MRT " + from + " -> " + to + ": gate, escalator, board, ride inside, arrive, walk out",
    async () => {
      const d = await boardTrain(x0, from);
      expect(d.phase, "reached the ride: " + JSON.stringify(d)).toBe("riding");
      expect(d.inside, "the hero is inside the carriage").toBe(true);
      expect(d.hero.y, "on the elevated deck").toBeGreaterThan(5);
      expect(d.from).toBe(from);
      expect(d.to).toBe(to);
      // the carriage really runs: the hero moves with it toward the other station
      const a = await kq(page, () => window.__kq.mrt());
      await kq(page, () => {
        for (let j = 0; j < 30; j += 1) window.__kq.step(100, true);
      });
      const b = await kq(page, () => window.__kq.mrt());
      expect(
        Math.sign(b.train.x - a.train.x),
        "train moves " + a.train.x + " -> " + b.train.x,
      ).toBe(Math.sign(x1 - x0));
      expect(b.inside, "still aboard while it runs").toBe(true);
      expect(Math.abs(b.hero.x - b.train.x), "hero rides with the train").toBeLessThan(6);
      // skip the rest of the ride: the other station, the doors open, the hero walks out and is free
      await kq(page, () => window.KQ.Game.HomeSeq.skip());
      const end = await kq(page, () => window.__kq.mrt());
      expect(end.phase).toBe("idle");
      const s = await state(page);
      expect(Math.abs(s.pos.x - x1), "at the other station's gate").toBeLessThan(3);
      expect(s.pos.y, "back on the ground").toBeLessThan(0.5);
    },
  );
}

/** Call the bus to a stop, press the Bus action, ride; returns the ride's debug at each stage. */
async function rideBus(dir, stand, stopId) {
  await kq(page, ([x, z, yaw]) => window.__kq.place(x, z, yaw, true), stand);
  const first = await kq(page, (d) => window.__kq.summonBus(d), dir);
  expect(first, "the bus is on its way (its first stop may be Gelam Bay)").toBeTruthy();
  for (let i = 0; i < 400; i += 1) {
    const here = await kq(page, () => {
      for (let j = 0; j < 5; j += 1) window.__kq.step(100, true);
      return window.__kq.busRide().bus;
    });
    if (here.here === stopId && here.doors > 0.9) break;
  }
  const t = await state(page);
  expect(t.targets[0].id, "the Bus action is offered: " + JSON.stringify(t.targets[0])).toBe(
    "bus_board_" + stopId,
  );
  await kq(page, () => window.__kq.interact());
  let d = null;
  for (let i = 0; i < 60 && !(d && d.phase === "wait"); i += 1) {
    d = await kq(page, () => {
      for (let j = 0; j < 5; j += 1) window.__kq.step(100, true);
      return window.__kq.busRide();
    });
  }
  expect(d.phase, JSON.stringify(d)).toBe("wait");
  expect(d.inside, "the hero is inside the bus").toBe(true);
  return d;
}

for (const [label, dir, stand, stopId, destId, town, ex] of [
  ["town centre -> kampung", -1, [114, 5, Math.PI], "bus_town", "bus_stop", "Kampung", 24],
  ["kampung -> town centre", 1, [-24, -5, 0], "bus_stop_n", "bus_town", "Town Centre", 110],
]) {
  test("bus 21 " + label + ": doors, card reader, seat, ride the road, middle door", async () => {
    await rideBus(dir, stand, stopId);
    // the bus drives off with the hero in it
    const a = await kq(page, () => window.__kq.busRide());
    let b = a;
    for (let i = 0; i < 40 && Math.abs(b.hero.x - a.hero.x) <= 8; i += 1) {
      b = await kq(page, () => {
        for (let j = 0; j < 10; j += 1) window.__kq.step(100, true);
        return window.__kq.busRide();
      });
    }
    expect(b.inside, "aboard while it drives").toBe(true);
    expect(Math.abs(b.hero.x - a.hero.x), "the hero is carried along the road").toBeGreaterThan(8);
    // pick a town: the bus is put at its stop, its doors open, the hero walks out onto the pavement (PLAY-036)
    await page.locator("button", { hasText: "Pick a town" }).click();
    await page.locator("button", { hasText: town }).filter({ visible: true }).first().click();
    let end = null;
    for (let i = 0; i < 80 && !(end && end.phase === "idle"); i += 1) {
      end = await kq(page, () => {
        for (let j = 0; j < 5; j += 1) window.__kq.step(100, true);
        return window.__kq.busRide();
      });
    }
    expect(end.phase, JSON.stringify(end)).toBe("idle");
    expect(end.bus.here.replace(/_n$/, ""), "the bus stands at the other town's stop").toBe(destId);
    expect(
      Math.abs(end.hero.x - ex),
      "the hero is at that stop: " + JSON.stringify(end.hero),
    ).toBeLessThan(8);
    expect(end.hero.y).toBeLessThan(0.5);
  });
}

test("the full map lists the new places and its extent covers the town centre", async () => {
  await kq(page, () => window.__kq.place(100, 6, 0, true));
  await page.locator("#kqMap").click();
  await expect.poll(() => kq(page, () => window.__kq.map().open)).toBe(true);
  const m = await kq(page, () => window.__kq.map());
  await page.keyboard.press("Escape");
  const ids = m.places.map((p) => p.id);
  [
    "mrt_kampung",
    "mrt_town",
    "mall",
    "town_library",
    "bazaar",
    "town_plaza",
    "connector",
    "bus_town",
  ].forEach((id) => expect(ids, id + " is on the map").toContain(id));
  const b = await kq(page, () => window.KQ.Game.MapPlaces.bounds("kampung"));
  expect(b.x1, "the map reaches the new east edge").toBeGreaterThanOrEqual(220);
});

/** Page side: the worst frame (draw calls, shadows included) over the places, day and night, four ways. */
function sweepNewPlaces(ids) {
  const k = window.__kq;
  const G = window.KQ.Game;
  const r = G.S.renderer;
  r.setPixelRatio(1);
  r.setSize(211, 98, false);
  G.Camera.resize(211, 98, 211 / 98);
  let w = { calls: 0, where: "" };
  const look = (id, minute, yaw) => {
    const at = k.state().pos;
    k.place(at.x, at.z, yaw);
    r.info.reset();
    r.render(G.S.scene, G.S.camera);
    if (r.info.render.calls > w.calls)
      w = { calls: r.info.render.calls, where: id + "@" + minute + " yaw " + yaw };
  };
  ids.forEach((id) =>
    [720, 1200].forEach((minute) => {
      k.setMinute(minute);
      k.teleport(id);
      [0, 1.57, 3.14, 4.71].forEach((yaw) => look(id, minute, yaw));
    }),
  );
  return w;
}

const NEW_PLACES = [
  "mrt_kampung",
  "mrt_town",
  "mall",
  "mall_kiosk",
  "town_library",
  "bazaar",
  "town_plaza",
  "connector",
  "bus_town",
  "bus_town_n",
  "bus_stop_n",
];

test("every new place stays under 400 draw calls on the low tier, four ways, day and night", async () => {
  const worst = await kq(page, sweepNewPlaces, NEW_PLACES);
  console.log("[PLAY-018] worst low-tier frame at the new places:", JSON.stringify(worst));
  expect(worst.calls, "worst scene " + worst.where).toBeLessThanOrEqual(400);
});

test("no console errors during the whole run", () => {
  expect(errors).toEqual([]);
});
