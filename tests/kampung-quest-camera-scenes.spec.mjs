// Kampung Quest, the camera in scenes and the player's own look (PLAY-043).
//   Scenes: on every slide, climb and tower, in the lift, on the escalator and the boat the hero stays in the picture
//   and the camera keeps its distance, on a phone held either way; the hero is IN the lift when its doors shut.
//   Look: a finger turns the view during a scene too, and it goes back by itself; a swipe up shows the sky; on a
//   desktop a click on the scene lets the mouse look round, and a menu gives the pointer back.
// Run: PW_PORT=5745 npx playwright test tests/kampung-quest-camera-scenes.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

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
    const { head } = window.__kq.heroScreen();
    const inside =
      head.x > 0 && head.x < window.innerWidth && head.y > 0 && head.y < window.innerHeight;
    if (!inside) m.off += 1;
    m.near = Math.min(m.near, Math.hypot(c.x - P.x, c.y - P.y - 0.9, c.z - P.z));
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

async function boot(browser, options) {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL);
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
    expect(film.near, ride.id).toBeGreaterThan(2);
    expect(film.off, ride.id).toBe(0);
  }
});

/** A finger dragged over the free part of the scene. */
async function swipe(page, dx, dy) {
  const cdp = await page.context().newCDPSession(page);
  const { width, height } = page.viewportSize();
  const at = (k) => [{ x: width * 0.5 + dx * k, y: height * 0.55 + dy * k }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let k = 1; k <= 5; k += 1)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(k / 5) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const face = (page) => page.evaluate(() => window.__cam.face());
const run = (page, n) => page.evaluate((k) => window.__cam.run(k), n);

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

test("desktop: a click on the scene lets the mouse look round; a menu gives the pointer back", async ({
  browser,
}) => {
  const { ctx, page, errors } = await boot(browser, { viewport: { width: 1280, height: 720 } });
  const locked = () => page.evaluate(() => window.KQ.Game.MouseLook.locked());
  const before = await face(page);
  await page.mouse.move(640, 300);
  await run(page, 2);
  expect(turn((await face(page)).yaw, before.yaw)).toBeLessThan(0.01); // not before the click
  await page.mouse.click(640, 300);
  await expect.poll(locked).toBe(true);
  await page.mouse.move(760, 300, { steps: 6 });
  await run(page, 2);
  expect(turn((await face(page)).yaw, before.yaw)).toBeGreaterThan(0.3);
  await page.evaluate(() => window.__kq.action("pause"));
  await run(page, 2);
  await page.evaluate(() => window.KQ.Game.MouseLook.update());
  await expect.poll(locked).toBe(false);
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.KQ.Game.Loop.setPaused(false));
  await run(page, 2);
  await expect.poll(locked).toBe(true); // and it goes on by itself
  await page.evaluate(() => document.exitPointerLock());
  await expect.poll(locked).toBe(false);
  await run(page, 5);
  expect(await locked()).toBe(false); // Esc means Esc
  expect(errors).toEqual([]);
  await ctx.close();
});
