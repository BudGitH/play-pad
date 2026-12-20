// Kampung Quest, quality pass (AC3 + AC4): the MRT station is built like a real elevated station and its
// escalators really move.
//   - every tread moves along its lane's direction of travel (up lane east, down lane west) frame by frame;
//   - a hero who stands still on the up lane is CARRIED up to the platform (y rises, x advances, no input), and
//     down on the down lane; on the platform she is on the deck (5.65 m) and cannot walk onto the track;
//   - the scripted MRT ride uses the same escalator (the hero's height rises while she stands still on it);
//   - the concourse, the escalator, the platform and the train are drawn (four screenshots attached).
// The page runs `?still=1`: the hero's own movement runs in quiet steps; the treads move in world.update, which
// runs on a drawn frame, so the tread test uses drawn steps. One booted page for the whole file.
// Run: PW_PORT=5611 npx playwright test tests/kampung-quest-quality-mrt.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const CX = 98; // the kampung station's gate x
const kq = (page, fn, arg) => page.evaluate(fn, arg);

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

/** The up and down lane of the kampung station (world numbers: z of the lane, x of its top). */
const lanes = () =>
  kq(page, () => {
    const R = window.KQ.Game.EscalatorRide;
    const up = R.laneOf("mrt_kampung", "up");
    const down = R.laneOf("mrt_kampung", "down");
    return { upZ: up.z, downZ: down.z, xt: up.g.xt };
  });

/** Where the hero is: x, z, the height of her feet, and the collider level in force. */
const hero = () =>
  kq(page, () => {
    const P = window.KQ.Game.S.player;
    return {
      x: P.pos.x,
      z: P.pos.z,
      y: P.base,
      level: window.KQ.Game.EscalatorRide.level(),
      onLane: window.KQ.Game.EscalatorRide.debug().onLane,
    };
  });

/** Quiet steps of game time (no frame drawn). */
const run = (ms) => kq(page, (t) => window.__kq.step(t, true), ms);

test("the world builds with no console error and the sign atlas for the centre has room", async () => {
  expect(errors, errors.join("\n")).toEqual([]);
  const fill = await kq(page, () => window.KQ.WorldParts.Centre.fill);
  expect(fill.signs2, "the centre's own sign atlas stays under its height").toBeLessThanOrEqual(
    fill.h2,
  );
});

test("AC4 treads scroll along the direction of travel every frame", async () => {
  const probe = (id) => kq(page, (i) => window.KQ.Game.S.world.train.escalators.probe(i), id);
  const a = { up: await probe("mrt_kampung:up"), down: await probe("mrt_kampung:down") };
  let last = a.up.s;
  for (let i = 0; i < 12; i += 1) {
    await kq(page, () => window.__kq.step(34)); // a drawn frame: world.update runs
    const now = (await probe("mrt_kampung:up")).s;
    expect(now, "the tread moves every frame (tick " + i + ")").not.toBe(last);
    last = now;
  }
  const b = { up: await probe("mrt_kampung:up"), down: await probe("mrt_kampung:down") };
  expect(b.up.x - a.up.x, "up lane: step 0 moves east").toBeGreaterThan(0.2);
  expect(b.down.x - a.down.x, "down lane: step 0 moves west").toBeLessThan(-0.2);
  expect(b.up.z, "a lane never shifts sideways").toBeCloseTo(a.up.z, 3);
});

test("AC4 standing still on the up escalator carries the hero up to the platform", async () => {
  const L = await lanes();
  await kq(page, (z) => window.__kq.place(98 - 1.4, z, Math.PI / 2, true), L.upZ);
  await run(300);
  const start = await hero();
  expect(start.y, "starts on the ground").toBeLessThan(0.3);
  expect(start.level).toBe("low");
  // no input from here on: the treads do the work
  await run(4000);
  const mid = await hero();
  expect(mid.onLane, "on the up lane").toBe("mrt_kampung:up");
  expect(mid.y, "rising with no input").toBeGreaterThan(start.y + 1.5);
  expect(mid.x, "moving east with the treads").toBeGreaterThan(start.x + 2);
  expect(Math.abs(mid.z - L.upZ), "stays in the lane").toBeLessThan(0.2);
  await run(9000);
  const top = await hero();
  expect(top.y, "carried onto the platform deck").toBeGreaterThan(5.5);
  expect(top.y).toBeLessThan(5.8);
  expect(top.level, "the platform's colliders are in force").toBe("high");
});

test("AC4 standing still on the down escalator carries the hero down", async () => {
  const L = await lanes();
  await kq(
    page,
    ([x, z]) => {
      const P = window.KQ.Game.S.player;
      P.pos.set(x, P.base, z); // the top of the down lane, on the deck
    },
    [CX + L.xt - 0.2, L.downZ],
  );
  await run(500);
  const a = await hero();
  await run(5000);
  const b = await hero();
  expect(b.onLane, "on the down lane").toBe("mrt_kampung:down");
  expect(b.y, "going down with no input").toBeLessThan(a.y - 2);
  expect(b.x, "moving west with the treads").toBeLessThan(a.x - 2);
  await run(9000);
  const end = await hero();
  expect(end.y, "back on the concourse").toBeLessThan(0.4);
  expect(end.level).toBe("low");
});

test("AC3 on the platform the hero cannot step onto the track", async () => {
  await kq(page, () => {
    const R = window.KQ.Game;
    const P = R.S.player;
    R.Player.place(P, 98 + 6, -48.2, Math.PI, R.S.world.heightAt);
    P.base = 5.65; // she is on the deck (as after the escalator)
  });
  await run(300);
  await kq(page, () => window.__kq.input("up", true));
  await run(3000);
  await kq(page, () => window.__kq.input("up", false));
  const h = await hero();
  expect(h.level, "platform level").toBe("high");
  expect(h.y, "still on the deck").toBeGreaterThan(5.5);
  expect(h.z, "stopped by the screen doors, not on the track (z -51)").toBeGreaterThan(-49.3);
});

test("AC3 the scripted ride rides the escalator: the hero's height rises while she stands still", async () => {
  await kq(page, () => window.__kq.place(98, -40.8, Math.PI, true));
  await kq(page, () => window.__kq.interact());
  const ys = [];
  let d = null;
  for (let i = 0; i < 60 && !(d && d.phase === "riding"); i += 1) {
    d = await kq(page, () => {
      for (let j = 0; j < 10; j += 1) window.__kq.step(100, true);
      const m = window.__kq.mrt();
      return { phase: m.phase, y: m.hero.y, x: m.hero.x, z: m.hero.z, inside: m.inside };
    });
    ys.push(d);
  }
  expect(d.phase, "reached the ride").toBe("riding");
  expect(d.inside).toBe(true);
  const rise = ys.filter((r) => r.y > 0.4 && r.y < 5.4 && Math.abs(r.z + 45.9) < 0.3);
  expect(rise.length, "several seconds on the incline").toBeGreaterThan(4);
  for (let i = 1; i < rise.length; i += 1) {
    expect(rise[i].y, "up the whole way").toBeGreaterThan(rise[i - 1].y);
    expect(rise[i].x, "east along the lane").toBeGreaterThan(rise[i - 1].x);
  }
  expect(d.y, "on the platform deck inside the train").toBeGreaterThan(5.5);
  await kq(page, () => window.KQ.Game.HomeSeq.skip());
  const end = await hero();
  expect(end.y, "after the ride the hero is on the ground of the other station").toBeLessThan(0.5);
  expect(end.level, "concourse colliders back in force").toBe("low");
});

test("AC3 the four views draw: concourse, escalator, platform, train", async () => {
  const testInfo = test.info();
  const views = {
    concourse: [[CX + 1, 2.0, -38.3], [CX - 2, 1.4, -45.5], 70],
    escalator: [[CX - 4.5, 2.2, -43.6], [CX + 1, 2, -46.4], 60],
    platform: [[CX - 14, 7.6, -38.5], [CX + 4, 6.0, -48], 70],
    train: [[CX + 12, 7.2, -42], [CX - 2, 6.2, -50.8], 60],
  };
  await kq(page, () => {
    const t = window.KQ.Game.S.world.train;
    t.hold(true);
    t.stopAt("mrt_kampung");
    t.hold(true);
    const css = document.createElement("style");
    css.textContent = "#kq > :not(canvas){display:none !important}";
    document.head.appendChild(css);
  });
  for (const [name, [cam, look, fov]] of Object.entries(views)) {
    await kq(
      page,
      ([c, l, f]) => {
        const s = window.KQ.Game.S;
        s.camera.fov = f;
        s.camera.updateProjectionMatrix();
        s.camera.position.set(c[0], c[1], c[2]);
        s.camera.lookAt(l[0], l[1], l[2]);
        s.camera.updateMatrixWorld(true);
        s.renderer.render(s.scene, s.camera);
      },
      [cam, look, fov],
    );
    const png = await page.screenshot();
    expect(png.length, name + " is not a blank frame").toBeGreaterThan(20_000);
    await testInfo.attach(name, { body: png, contentType: "image/png" });
  }
  expect(errors, errors.join("\n")).toEqual([]);
});

test("AC3 deck commuters stand on the platform, clear of the escalator opening", async () => {
  const r = await kq(page, () => {
    const G = window.KQ.Game;
    const M = window.KQ.WorldParts.LAYOUT.centre.mrt;
    const E = window.KQ.WorldParts.Escalator;
    const slots = G.S.crowd.slots.filter((s) => /:deck:/.test(s.id));
    const holes = M.stations.map((st) => E.holeRect(st, M));
    const bad = slots.filter(
      (s) =>
        Math.abs(s.y - (M.deckY + E.PLAT_RISE)) > 0.02 ||
        holes.some(
          (h) => s.x > h.x0 - 0.6 && s.x < h.x1 + 0.6 && s.z > h.z0 - 0.6 && s.z < h.z1 + 0.6,
        ),
    );
    return { n: slots.length, bad: bad.map((s) => s.id) };
  });
  expect(r.n, "deck commuters exist").toBeGreaterThan(5);
  expect(r.bad).toEqual([]);
});
