// Kampung Quest, a vehicle of the hero's in the way of the bus (PLAY-044, features/kampung-quest-town-life/):
//   AC-H1  the bus waits, the player hears of it, and within about half a minute a neighbour drives the vehicle off;
//   AC-H2  whoever sits idle at the wheel gets out first; whoever drives is left alone;
//   AC-H3  a bicycle is pushed to the side; the bus goes on in every case;
//   AC-H4  the vehicle is not lost: it stands in its own parking place (or at the roadside), solid, and can be used.
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low&enter=0&hero=boy";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** Browser-side: the bus on its way west, a vehicle of `kind` across its lane 25 m ahead, the hero on the pavement. */
function block({ kind, turn }) {
  const G = window.KQ.Game;
  const { __kq } = window;
  G.Vehicles.returnAll();
  G.Bus.call("bus_stop");
  const bus = G.Bus.debug();
  const x = bus.x + bus.dir * 14;
  const v = G.Vehicles.all().find((o) => o.kind === kind);
  G.Vehicles.lend(v);
  Object.assign(v.sim, { x, z: 0.3, heading: turn });
  G.Vehicles.setDown(v);
  __kq.place(x, 6.2, Math.PI, true);
  return { id: v.id, x, home: v.home, dir: bus.dir };
}

/** Browser-side: let `secs` seconds go by; the seconds at which each stage of the help was first seen, and where all is. */
function live({ secs, id }) {
  const G = window.KQ.Game;
  const seen = {};
  const { helped } = G.RoadHelp.debug();
  const says = [];
  const { toast } = G.UI;
  G.UI.toast = (text, ...rest) => (says.push(text), toast(text, ...rest));
  try {
    for (let t = 0; t < secs; t += 0.1) {
      window.__kq.step(100, true);
      const d = G.RoadHelp.debug();
      if (d.stage && seen[d.stage] === undefined) seen[d.stage] = Number(t.toFixed(1));
      if (d.helped > helped && seen.done === undefined) seen.done = Number(t.toFixed(1));
    }
  } finally {
    G.UI.toast = toast;
  }
  const v = G.Vehicles.byId(id);
  return {
    seen,
    says,
    bus: G.Bus.debug(),
    at: { x: v.sim.x, z: v.sim.z },
    solid: Boolean(v.boxes),
    lent: Boolean(v.lent),
    mounted: G.Vehicles.mounted(),
  };
}

test.describe.configure({ mode: "serial" });
let page;
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  await page.goto(BASE);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await kq(page, () => {
    window.__kq.start(true);
    window.__kq.setMinute(10 * 60);
    window.__kq.step(300, true);
  });
});
test.afterAll(() => page.close());

for (const [name, turn] of [
  ["across the road", 0],
  ["nose to nose with the bus", Math.PI / 2],
]) {
  test(`a car left ${name} is driven away and stands at home again, and the bus goes on`, async () => {
    const b = await kq(page, block, { kind: "car", turn });
    const before = await kq(page, live, { secs: 9, id: b.id });
    expect(before.seen, "nobody comes at once").toEqual({});
    const r = await kq(page, live, { secs: 90, id: b.id });
    expect(r.says.join(" ")).toMatch(/bus is waiting behind your car/);
    expect(r.says.join(" ")).toMatch(/kind neighbour/);
    expect(r.seen.walk, "help sets off after about half a minute").toBeLessThan(32);
    expect(r.seen.drive).toBeLessThan(r.seen.walk + 20);
    expect(Math.hypot(r.at.x - b.home.x, r.at.z - b.home.z)).toBeLessThan(0.1);
    expect([r.solid, r.lent]).toEqual([true, false]);
    expect((r.bus.x - b.x) * b.dir, "the bus is past the place").toBeGreaterThan(0);
  });
}

test("a bicycle is pushed to the side of the road and can be taken there", async () => {
  const b = await kq(page, block, { kind: "bike", turn: 0 });
  const r = await kq(page, live, { secs: 80, id: b.id });
  expect(r.seen.push).toBeGreaterThan(20);
  expect(Math.abs(r.at.z), "off the road").toBeGreaterThan(2.9);
  expect(Math.abs(r.at.x - b.x)).toBeLessThan(1);
  expect([r.solid, r.lent]).toEqual([true, false]);
  expect((r.bus.x - b.x) * b.dir).toBeGreaterThan(0);
});

test("a passenger of a mission gets out before the neighbour drives the car away", async () => {
  const calls = await kq(page, () => {
    const G = window.KQ.Game;
    const { letOut } = G.MissionLift;
    window.__let = [];
    G.MissionLift.letOut = (v) => (window.__let.push(Boolean(v.lent)), letOut(v));
    return window.__let.length;
  });
  expect(calls).toBe(0);
  const b = await kq(page, block, { kind: "car", turn: 0 });
  await kq(page, live, { secs: 45, id: b.id });
  expect(await kq(page, () => window.__let), "asked once, before the car is lent").toEqual([false]);
  await kq(page, live, { secs: 60, id: b.id });
});

test("a player idle at the wheel gets out and is helped; one who drives is left alone", async () => {
  const b = await kq(page, block, { kind: "car", turn: 0 });
  await kq(page, (id) => window.KQ.Game.Vehicles.press("vehicle:" + id), b.id);
  const busy = await kq(
    page,
    ({ id, fn }) => {
      const G = window.KQ.Game;
      for (let i = 0; i < 25; i += 1) {
        window.__kq.input("right", i % 2 === 0); // turning the wheel now and then
        new Function("return " + fn)()({ secs: 2, id });
      }
      window.__kq.input("right", false);
      return { mounted: G.Vehicles.mounted(), help: G.RoadHelp.debug().stage };
    },
    { id: b.id, fn: live.toString() },
  );
  expect(busy).toEqual({ mounted: true, help: null });
  // the turning moved it a little: across the lane again, and now the player does nothing
  await kq(page, (o) => Object.assign(window.KQ.Game.Vehicles.byId(o.id).sim, { x: o.x, z: 0.3, heading: 0, speed: 0 }), b); // prettier-ignore
  await kq(page, () => window.KQ.Game.Bus.call("bus_stop"));
  const r = await kq(page, live, { secs: 130, id: b.id });
  expect(r.mounted, JSON.stringify(r)).toBe(false);
  expect(r.seen.drive).toBeGreaterThan(20);
  expect(r.lent).toBe(false);
});
