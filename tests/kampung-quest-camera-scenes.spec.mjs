// Kampung Quest, the camera in scenes and the player's own look (PLAY-043).
//   Scenes: on every slide, climb and tower, in the lift, on the escalator and the boat the hero stays in the picture
//   and the camera keeps its distance, on a phone held either way; the hero is IN the lift when its doors shut.
//   Look: a finger turns the view during a scene too, and it goes back by itself; a swipe up shows the sky; on a
//   desktop a click on the scene lets the mouse look round, and a menu gives the pointer back.
// Run: PW_PORT=5745 npx playwright test tests/kampung-quest-camera-scenes.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { seatViews } from "./kq-seat-view-probe.mjs";

const URL = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const UPRIGHT = { width: 390, height: 760 };
const SIDEWAYS = { width: 844, height: 390 };
/** The camera never comes nearer to the hero than this in a scene (m); before PLAY-043 it was 0.5 on a slide. */
const NEAREST = 2.4;
test.describe.configure({ mode: "serial", timeout: 240_000 });

/** Page side: helpers under window.__cam. `film(frames)` runs a scene and measures every picture of it. */
function helpers() {
  const G = window.KQ.Game;
  const frame = () => G.Loop.frame(1 / 30, true);
  const run = (n) => {
    for (let i = 0; i < n; i += 1) frame();
  };
  const measure = (m) => {
    const P = G.S.player.pos;
    const c = G.Camera.state.cam.position;
    const { head, hips } = window.__kq.heroScreen();
    const shown = (p) => p.x > 0 && p.x < window.innerWidth && p.y > 0 && p.y < window.innerHeight;
    const inside = shown(head) && shown(hips);
    if (!inside) m.off += 1;
    const d = Math.hypot(c.x - P.x, c.y - P.y - 0.9, c.z - P.z);
    if (d < m.near) Object.assign(m, { near: d, where: [G.HomeSeq.name(), m.n, P.x, P.y, P.z, c.x, c.y, c.z] }); // prettier-ignore
    m.n += 1;
  };
  /** Until `busy()` ends or `most` seconds; the first half second is the way from the old view. */
  const film = (busy, most) => {
    const m = { near: 99, off: 0, n: 0 };
    for (let i = 0; i < most * 30 && busy(); i += 1) {
      frame();
      if (i > 15 && !G.S.root.classList.contains("kq-fading")) measure(m);
    }
    return m;
  };
  const face = () => {
    const d = G.Camera.state.cam.getWorldDirection(new window.THREE.Vector3());
    return { yaw: Math.atan2(d.x, d.z), up: d.y };
  };
  window.__cam = { run, film, face };
}

async function boot(browser, { region = "kampung", ...options }) {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${URL}&region=${region}`);
  await expect
    .poll(() => page.evaluate(() => window.__kq?.loaded), { timeout: 150_000 })
    .toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => page.evaluate(() => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => {
    window.__kq.step(300);
    window.__kq.greetChance(0);
    window.__kq.setMinute(10 * 60);
  });
  await page.evaluate(helpers);
  return { ctx, page, errors };
}

let phone;
test.beforeAll(async ({ browser }) => {
  phone = await boot(browser, { viewport: UPRIGHT, hasTouch: true, isMobile: true });
});
test.afterAll(async () => {
  expect(phone.errors).toEqual([]);
  await phone.ctx.close();
});

/**
 * A finger dragged over the free part of the scene. It rests before it lifts: after a flick the browser coasts for up
 * to a second or so and takes the next tap as "stop", so the button gets the touch but no click.
 */
async function swipe(page, dx, dy) {
  const cdp = await page.context().newCDPSession(page);
  const { width, height } = page.viewportSize();
  const at = (k) => [{ x: width * 0.5 + dx * k, y: height * 0.55 + dy * k }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let k = 1; k <= 5; k += 1)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(k / 5) });
  await page.waitForTimeout(150);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const face = (page) => page.evaluate(() => window.__cam.face());
const run = (page, n) => page.evaluate((k) => window.__cam.run(k), n);

/** Page side: use every slide, climb and tower of every playground once; what each looked like. */
function everyRide() {
  const G = window.KQ.Game;
  const out = [];
  G.S.world.plays.forEach((play, i) => {
    Object.keys(play.rides).forEach((id) => {
      const from = play.rides[id].up[0];
      window.__kq.place(from.x, from.z, 0, true);
      window.__cam.run(10);
      G.PlayRide.press("play_" + id);
      out.push(Object.assign({ ride: i + ":" + id }, window.__cam.film(G.PlayRide.busy, 60)));
    });
  });
  return out;
}

for (const [name, size] of Object.entries({ upright: UPRIGHT, sideways: SIDEWAYS })) {
  test(`every slide, climb and tower, phone ${name}: the hero stays in the picture, never in close-up`, async () => {
    const { page } = phone;
    await page.setViewportSize(size);
    const rides = await page.evaluate(everyRide);
    expect(rides.length).toBeGreaterThanOrEqual(9);
    for (const r of rides) {
      expect(r.n, `${r.ride} ran`).toBeGreaterThan(60);
      expect(r.near, `${r.ride}: nearest (m)`).toBeGreaterThan(NEAREST);
      expect(r.off, `${r.ride}: pictures without his head`).toBe(0);
    }
  });
}

/** Page side: up with this lift. Where the hero is when the doors are shut again, and the pictures until the fade. */
function rideUp(id) {
  const G = window.KQ.Game;
  const st = G.Home.home().streets[id];
  window.__kq.place(st.out.x, st.out.z, st.stand.heading, true);
  window.__cam.run(20);
  G.HomeTrip.upFrom(id);
  const film = window.__cam.film(() => !G.S.root.classList.contains("kq-fading"), 30);
  const P = G.S.player.pos;
  const astray = Math.hypot(P.x - st.cavity.x, P.z - st.cavity.z);
  const doors = st.doors.open;
  G.HomeSeq.skip();
  window.__cam.run(5);
  return Object.assign(film, { astray, doors, inside: G.Home.state.inside });
}

/** Page side: down again; does the hero come out of the lift itself? */
function rideDown() {
  const G = window.KQ.Game;
  const st = G.Home.home().street;
  G.HomeTrip.down();
  for (let i = 0; i < 30 * 60 && G.Home.state.inside; i += 1) window.__cam.run(1);
  window.__cam.run(2);
  const P = G.S.player.pos;
  const from = Math.hypot(P.x - st.cavity.x, P.z - st.cavity.z);
  const film = window.__cam.film(G.HomeSeq.busy, 20);
  return Object.assign(film, { from, free: !G.S.player.locked });
}

test("the lift: the hero walks in, the doors shut on him, and he walks out of it again", async () => {
  const { page } = phone;
  await page.setViewportSize(UPRIGHT);
  for (const id of ["home_door", "home_door_118"]) {
    const up = await page.evaluate(rideUp, id);
    expect(up.astray, `${id}: metres from the middle of the lift`).toBeLessThan(0.1);
    expect(up.doors).toBe(0);
    expect(up.inside).toBe(true);
    expect(up.near, `${id}: nearest (m)`).toBeGreaterThan(NEAREST);
    expect(up.off, `${id}: pictures without his head`).toBe(0);
    const down = await page.evaluate(rideDown);
    expect(down.from, `${id}: comes out of the lift`).toBeLessThan(0.2);
    expect(down.near).toBeGreaterThan(2);
    expect(down.off, `${id}: pictures without his head`).toBe(0);
    expect(down.free).toBe(true);
  }
});

/** Page side: start a ride from its spot, film it for so many seconds, and leave it. */
function rideFor({ id, seconds }) {
  const G = window.KQ.Game;
  const it = G.S.world.interactables.find((q) => q.id === id);
  window.__kq.place(it.pos.x, it.pos.z, 0, true);
  window.__cam.run(20);
  G.Interact.activate({ kind: "obj", id, enabled: true });
  const film = window.__cam.film(G.HomeSeq.busy, seconds);
  G.HomeSeq.skip();
  window.__cam.run(5);
  return film;
}

test("the MRT's escalator and the boat: no close-up, always in the picture", async () => {
  const { page } = phone;
  for (const ride of [
    { id: "mrt_gate_town", seconds: 18 },
    { id: "bay_boat", seconds: 25 },
  ]) {
    const film = await page.evaluate(rideFor, ride);
    expect(film.n, `${ride.id} ran`).toBeGreaterThan(60);
    expect(film.near, `${ride.id}: ${film.where}`).toBeGreaterThan(2);
    expect(film.off, ride.id).toBe(0);
  }
});

/** Page side: bus 21 from the town centre: on board, four seconds in the seat, the bell, and out again. */
function rideTheBus() {
  const G = window.KQ.Game;
  window.__kq.place(114, 5, Math.PI, true);
  window.__kq.summonBus(-1);
  const there = () => window.__kq.busRide().bus;
  for (let i = 0; i < 2200 && !(there().here === "bus_town" && there().doors > 0.9); i += 1)
    window.__kq.step(100, true);
  window.__kq.interact();
  const phase = () => window.__kq.busRide().phase;
  const inside = () => {
    const car = G.Bus.model().B.car.sim; // the camera in the bus's own frame: metres to its side
    const c = G.Camera.state.cam.position;
    return Math.abs((c.x - car.x) * Math.cos(car.heading) - (c.z - car.z) * Math.sin(car.heading));
  };
  const aboard = window.__cam.film(() => phase() !== "wait", 30);
  let side = 0;
  let sat = 0;
  const seat = window.__cam.film(() => {
    side = Math.max(side, inside());
    sat += 1;
    return sat < 120;
  }, 5);
  return { aboard, seat, side };
}

test("every seat of the bus and of the shuttle: no seat back and no pole before his face", async () => {
  for (const carrier of ["bus", "shuttle"]) {
    const rows = await phone.page.evaluate(seatViews, { carrier });
    expect(rows.length, carrier).toBeGreaterThan(30);
    for (const r of rows) {
      expect(r.seen, `${carrier}, seat ${r.index}`).toBeGreaterThan(0.85);
      expect(r.aside, `${carrier}, seat ${r.index}: camera inside the wall`).toBeLessThan(1.15);
    }
  }
});

test("the bus: one sees him get in, and the camera rides inside with him", async () => {
  const { page } = phone;
  await page.setViewportSize(UPRIGHT);
  const ride = await page.evaluate(rideTheBus);
  expect(ride.aboard.n).toBeGreaterThan(60);
  expect(ride.aboard.off).toBe(0);
  expect(ride.aboard.near).toBeGreaterThan(1.8); // the aisle has no more room
  expect(ride.seat.n).toBeGreaterThan(60);
  expect(ride.seat.off).toBe(0);
  expect(ride.seat.near).toBeGreaterThan(1.8);
  expect(ride.side, "metres from the middle of the bus: inside its walls").toBeLessThan(1.15);
  await page.getByRole("button", { name: /Ring the bell/ }).click();
  const out = await page.evaluate(() => {
    const busy = () => window.__kq.busRide().phase !== "idle";
    for (let i = 0; i < 9000 && window.__kq.busRide().phase !== "out"; i += 1) window.__cam.run(1);
    return window.__cam.film(busy, 30);
  });
  expect(out.off).toBe(0);
  expect(out.near).toBeGreaterThan(1.8);
});

/** Page side: a ride until the scenic view is offered. */
function toTheRide(kind) {
  const G = window.KQ.Game;
  if (kind === "mrt") {
    const gate = G.S.world.interactables.find((q) => q.id === "mrt_gate_bay");
    window.__kq.place(gate.pos.x, gate.pos.z, 0, true);
    G.Mrt.ride(gate.id);
  } else {
    window.__kq.place(114, 5, Math.PI, true);
    window.__kq.summonBus(-1);
    const there = () => window.__kq.busRide().bus;
    for (let i = 0; i < 2200 && !(there().here === "bus_town" && there().doors > 0.9); i += 1)
      window.__kq.step(100, true);
    window.__kq.interact();
  }
  for (let i = 0; i < 3000 && !G.Scenic.debug().offered; i += 1) window.__cam.run(1);
  window.__cam.run(kind === "mrt" ? 60 : 240);
  return G.Scenic.debug();
}

/** Page side: film for so many seconds: the angles seen, how far off the camera is, and how much of the way is seen. */
function scenicFilm(seconds) {
  const G = window.KQ.Game;
  const seen = { angles: [], least: 99, most: 0, middle: 0, n: 0, calls: 0 };
  for (let i = 0; i < seconds * 30 && G.Scenic.on(); i += 1) {
    G.Loop.frame(1 / 30, i % 60 !== 59); // a picture every two seconds, for the draw calls
    if (i % 60 === 59) seen.calls = Math.max(seen.calls, window.__kq.stats().calls);
    const { angle } = G.Scenic.debug();
    if (angle === "inside" || !G.Scenic.on()) continue;
    if (!seen.angles.includes(angle)) seen.angles.push(angle);
    const P = G.S.player.pos;
    const cam = G.Camera.state.cam;
    const d = cam.position.distanceTo(P);
    seen.least = Math.min(seen.least, d);
    seen.most = Math.max(seen.most, d);
    const at = P.clone().project(cam);
    if (at.z < 1 && Math.abs(at.x) < 1 && Math.abs(at.y) < 1) seen.middle += 1;
    seen.n += 1;
  }
  return seen;
}

test("scenic view of the bus: one tap goes outside, the angle changes, a drag turns it, one tap goes back", async () => {
  const { page } = phone;
  await page.setViewportSize(SIDEWAYS);
  expect(await page.evaluate(toTheRide, "bus")).toMatchObject({ offered: true, on: false });
  await page.getByRole("button", { name: /^Scenic view/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^Back inside/ })).toBeFocused();
  const seen = await page.evaluate(scenicFilm, 26);
  expect(seen.angles.length, seen.angles.join()).toBeGreaterThanOrEqual(3);
  expect(seen.least).toBeGreaterThan(6);
  expect(seen.most).toBeLessThan(60);
  expect(seen.middle / seen.n, "the bus is in the picture").toBeGreaterThan(0.95);
  expect(seen.calls, "draw calls on the low tier").toBeGreaterThan(50);
  expect(seen.calls).toBeLessThan(400);
  const before = await face(page);
  await swipe(page, -160, 0);
  await run(page, 2);
  expect(await page.evaluate(() => window.KQ.Game.Scenic.debug().angle)).toBe("hand");
  await swipe(page, -160, 0);
  await run(page, 2);
  expect(turn((await face(page)).yaw, before.yaw)).toBeGreaterThan(0.5);
  await run(page, 30 * 8);
  expect(await page.evaluate(() => window.KQ.Game.Scenic.debug().angle)).not.toBe("hand");
  await page.getByRole("button", { name: /^Back inside/ }).tap();
  await run(page, 5);
  expect(await page.evaluate(() => window.KQ.Game.Scenic.on())).toBe(false);
  const inside = await page.evaluate(() => window.__cam.film(() => window.KQ.Game.S.t > 0, 1));
  expect(inside.near).toBeLessThan(4);
  expect(inside.off).toBe(0);
});

test("in his seat a finger looks out of the window, and it stays there for a while", async () => {
  const { page } = phone;
  const before = await face(page);
  await swipe(page, 200, 0);
  await run(page, 30 * 8);
  expect(turn((await face(page)).yaw, before.yaw)).toBeGreaterThan(0.4);
  const seat = await face(page);
  await page.evaluate(() => window.KQ.Game.Actions.handle("camLeft")); // the comma key
  await run(page, 2);
  expect(turn((await face(page)).yaw, seat.yaw), "by keyboard").toBeGreaterThan(0.25);
  await page.getByRole("button", { name: /Ring the bell/ }).tap();
  const left = await page.evaluate(() => {
    for (let i = 0; i < 9000 && window.__kq.busRide().phase !== "idle"; i += 1) window.__cam.run(1);
    return { phase: window.__kq.busRide().phase, scenic: window.KQ.Game.Scenic.debug() };
  });
  expect(left).toEqual({ phase: "idle", scenic: { on: false, offered: false, angle: "" } });
  await expect(page.getByRole("button", { name: /Scenic|Back inside/ })).toHaveCount(0);
});

test("scenic view of the train: it goes outside, and the ride ends as ever", async () => {
  const { page } = phone;
  await page.setViewportSize(UPRIGHT);
  expect(await page.evaluate(toTheRide, "mrt")).toMatchObject({ offered: true });
  await page.getByRole("button", { name: /^Scenic view/ }).tap();
  const seen = await page.evaluate(scenicFilm, 30);
  expect(seen.angles.length).toBeGreaterThanOrEqual(1);
  // outside from the first moment, also while the train is still under the station's roof
  expect(seen.n, "frames filmed from outside, of a ride of ten seconds").toBeGreaterThan(200);
  expect(seen.least).toBeGreaterThan(6);
  const end = await page.evaluate(() => {
    window.KQ.Game.HomeSeq.skip();
    window.__cam.run(10);
    const G = window.KQ.Game;
    return { busy: G.Mrt.busy(), on: G.Scenic.on(), cls: G.S.root.classList.contains("kq-scenic") };
  });
  expect(end).toEqual({ busy: false, on: false, cls: false });
});

test("scenic view of the shuttle in Makkah: outside, and off again at the stop", async ({
  browser,
}) => {
  const holy = await boot(browser, {
    viewport: SIDEWAYS,
    hasTouch: true,
    isMobile: true,
    region: "haramain",
  });
  const got = await holy.page.evaluate(() => {
    const G = window.KQ.Game;
    const { stand } = window.KQ.WorldParts.HolyShuttle.byId("haram");
    window.__kq.place(stand.x, stand.z, 0, true);
    G.Shuttle.ride("haram", "mina");
    for (let i = 0; i < 2000 && !G.Scenic.debug().offered; i += 1) window.__cam.run(1);
    return G.Scenic.debug().offered;
  });
  expect(got).toBe(true);
  await holy.page.getByRole("button", { name: /^Scenic view/ }).tap();
  const seen = await holy.page.evaluate(scenicFilm, 20);
  expect(seen.n).toBeGreaterThan(30);
  expect(seen.least).toBeGreaterThan(6);
  expect(await holy.page.evaluate(() => window.KQ.Game.Scenic.debug())).toMatchObject({
    on: false,
    offered: false,
  });
  expect(holy.errors).toEqual([]);
  await holy.ctx.close();
});

test("wherever one arrives, the camera has room: beside the hero when a wall is behind him", async () => {
  const { page } = phone;
  const r = await page.evaluate(() => {
    const G = window.KQ.Game;
    window.__kq.setMinute(10 * 60);
    const ids = Object.keys(G.S.world.pois).filter((id) => id !== "clinic_room"); // two metres wide
    const near = ids.filter(function (id) {
      window.__kq.teleport(id);
      window.__cam.run(30);
      const c = G.S.camera.position;
      const P = G.S.player.pos;
      return Math.hypot(c.x - P.x, c.y - P.y - 1, c.z - P.z) < 2.2;
    });
    return { n: ids.length, near };
  });
  expect(r.n).toBeGreaterThan(80);
  expect(r.near, "places where the camera sits at his head").toEqual([]);
});

/** Page side: buy the first thing in this shop; the pictures of the first four seconds at the till. */
function buyAt(id) {
  const G = window.KQ.Game;
  const it = G.S.world.interactables.find((q) => q.id === id);
  // by a jump from afar: then everybody is at work at once, also behind the till next door to the last one
  for (const dz of [150, 0]) {
    window.__kq.place(it.pos.x, it.pos.z + dz, 0, true);
    window.__cam.run(20);
  }
  G.Interact.activate({ kind: "obj", id, enabled: true });
  window.__cam.run(10);
  document.querySelector(".kq-tile").click();
  const film = window.__cam.film(G.OrderFlow.busy, 4);
  for (let i = 0; i < 600 && G.OrderFlow.busy(); i += 1) window.__cam.run(1);
  if (G.UI.modalOpen()) G.UI.closeSheet("test");
  window.__cam.run(30);
  return film;
}

test("buying in a small shop: the hero and the person behind the till both fit", async () => {
  const { page } = phone;
  const ids = await page.evaluate(() => {
    window.KQ.Game.S.sim.economy.add(200);
    window.__kq.setMinute(12 * 60);
    const all = window.KQ.Game.S.world.interactables.map((q) => q.id);
    return ["buku-pena", "basikal", "farmasi"].map((t) => all.find((i) => i.startsWith("shop_" + t))); // prettier-ignore
  });
  for (const id of ids) {
    const film = await page.evaluate(buyAt, id);
    expect(film.n, id).toBeGreaterThan(60);
    expect(film.off, id).toBe(0);
    expect(film.near, id).toBeGreaterThan(1.3);
  }
});

test("nobody who walks between the camera and the hero is drawn there", async () => {
  const { page } = phone;
  await page.evaluate(() => window.__kq.teleport("bus_stop"));
  const drawn = await page.evaluate(() => {
    const G = window.KQ.Game;
    window.__cam.run(30);
    const P = G.S.player.pos;
    const c = G.Camera.state.cam.position;
    const seen = [];
    const m = G.S.crowd.members[0];
    const owner = m.walker ? G.CrowdWalkers : G.CrowdMembers;
    const { update } = owner;
    const keep = { x: m.x, z: m.z };
    owner.update = (...a) => (a.includes(m) ? undefined : update(...a)); // this one stands where he is put
    try {
      for (const k of [0.5, 1.4]) {
        Object.assign(m, { show: 1, x: c.x + (P.x - c.x) * k, z: c.z + (P.z - c.z) * k });
        window.__cam.run(1);
        seen.push(G.S.crowd.vis.includes(m));
      }
    } finally {
      owner.update = update;
      Object.assign(m, keep);
    }
    return seen;
  });
  expect(drawn).toEqual([false, true]);
});

test("a finger looks round during a ride, up as well, and the view goes back by itself", async () => {
  const { page } = phone;
  await page.setViewportSize(UPRIGHT);
  await page.evaluate(() => {
    const G = window.KQ.Game;
    const spot = G.S.world.plays[0].use.swing;
    window.__kq.place(spot.x, spot.z, 0, true);
    window.__cam.run(10);
    G.PlayRide.press("play_swing");
    window.__cam.run(150);
  });
  const before = await face(page);
  await swipe(page, 130, 0);
  await run(page, 6);
  expect(turn((await face(page)).yaw, before.yaw)).toBeGreaterThan(0.5);
  await swipe(page, 0, -220);
  await run(page, 6);
  expect((await face(page)).up).toBeGreaterThan(before.up + 0.4);
  await run(page, 30 * 9);
  const after = await face(page);
  expect(turn(after.yaw, before.yaw)).toBeLessThan(0.1);
  expect(Math.abs(after.up - before.up)).toBeLessThan(0.1);
  await page.evaluate(() => window.KQ.Game.PlayRide.press("play_off"));
  await run(page, 60);
});

test("on foot a swipe up shows the sky, and walking on brings the view down again", async () => {
  const { page } = phone;
  await page.evaluate(() => window.__kq.teleport("bus_stop"));
  await run(page, 30);
  await swipe(page, 0, -260);
  await run(page, 6);
  expect((await face(page)).up).toBeGreaterThan(0.3);
  await page.evaluate(() => window.__kq.input("up", true));
  await run(page, 150);
  await page.evaluate(() => window.__kq.input("up", false));
  expect((await face(page)).up).toBeLessThan(0.05);
});

test("with reduced motion a scripted view cuts, and a touch never takes the pointer", async () => {
  const { page } = phone;
  const cut = await page.evaluate(() => {
    const G = window.KQ.Game;
    const real = G.Settings.reduced;
    const yawAfter = (reduced) => {
      G.Settings.reduced = () => reduced;
      const from = G.Camera.state.yaw;
      G.Camera.shot({ target: G.S.player.pos, yaw: from + 1.5, pitch: 0.2, dist: 4, lift: 0.9 });
      window.__cam.run(1);
      const turned = Math.abs(G.Camera.state.yaw - from);
      G.Camera.clearShot();
      return turned;
    };
    try {
      return { glides: yawAfter(false), cuts: yawAfter(true) };
    } finally {
      G.Settings.reduced = real;
    }
  });
  expect(cut.glides).toBeLessThan(0.5);
  expect(cut.cuts).toBeGreaterThan(1.4);
  await page.touchscreen.tap(195, 300);
  await run(page, 2);
  expect(await page.evaluate(() => window.KQ.Game.MouseLook.locked())).toBe(false);
});

/**
 * Page side: the taken mouse moves 120 px to the right; the view before and after. The events are made here because
 * the test browser reports each simulated move of a taken mouse forth and back (+660, -660), which adds up to nothing.
 */
function mouseTurns() {
  window.__cam.run(2);
  const from = window.__cam.face();
  for (let i = 0; i < 6; i += 1)
    document.dispatchEvent(new MouseEvent("mousemove", { movementX: 20, movementY: 0 }));
  window.__cam.run(2);
  return [from, window.__cam.face()];
}

test("desktop: a click on the scene lets the mouse look round; a menu gives the pointer back", async ({
  browser,
}) => {
  const { ctx, page, errors } = await boot(browser, { viewport: { width: 1280, height: 720 } });
  const locked = () => page.evaluate(() => window.KQ.Game.MouseLook.locked());
  // the first pause prepares the other quality tiers (boot.js compileRest): up to 8 s without an answer in CI
  const polled = () => expect.poll(locked, { timeout: 40_000 });
  const before = await face(page);
  await page.mouse.move(640, 300);
  await run(page, 2);
  expect(turn((await face(page)).yaw, before.yaw)).toBeLessThan(0.01); // not before the click
  await page.mouse.click(640, 300);
  await polled().toBe(true);
  const [from, to] = await page.evaluate(mouseTurns);
  expect(turn(to.yaw, from.yaw)).toBeGreaterThan(0.3);
  await page.mouse.click(760, 300); // a second click is the big button, without an error
  await run(page, 2);
  await page.evaluate(() => window.__kq.forcePrayer("zohor"));
  await run(page, 5);
  await expect(page.locator("#kqAzan .kq-azan-go")).toBeVisible(); // a button to press
  await polled().toBe(false);
  await page.locator("#kqAzan .kq-azan-hide").click();
  await run(page, 2);
  await polled().toBe(true); // the card is folded: looking round goes on
  await page.evaluate(() => window.__kq.action("pause"));
  await run(page, 2);
  await polled().toBe(false);
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.KQ.Game.Loop.setPaused(false));
  await run(page, 2);
  await polled().toBe(true); // and it goes on by itself
  await page.evaluate(() => document.exitPointerLock());
  await polled().toBe(false);
  await run(page, 5);
  expect(await locked()).toBe(false); // Esc means Esc
  expect(errors).toEqual([]);
  await ctx.close();
});
