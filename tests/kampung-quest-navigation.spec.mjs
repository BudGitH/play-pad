// Kampung Quest: the way to where you are going (PLAY-034). After "Go here" the radar shows the route and how far it is, the
// ground has arrows, the route follows paths on foot and streets at the wheel, is worked out again when the hero strays,
// works for missions, for every place of every city, and leads to the bus or train for the other city.
// Also here: the prayer mat lies on top of any floor (never flickers) and is a padded mat, not a sheet of paper.
// Pure maths: tests/kampung-quest/nav-route.test.mjs. Run: npx playwright test tests/kampung-quest-navigation.spec.mjs
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const nav = (page) => kq(page, () => window.__kq.nav());

const shared = {};
/** One booted page per region. */
async function region(browser, key) {
  if (shared[key]) return shared[key];
  const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(GAME + (key === "holy" ? "&region=haramain" : ""));
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 90_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 40_000 }).toBe(true);
  await kq(page, () => {
    window.__kq.setMinute(600);
    window.__kq.step(200);
  });
  return (shared[key] = { page, errors });
}

test.describe.configure({ mode: "serial", timeout: 180_000 });
test.afterAll(async () => {
  for (const r of Object.values(shared)) await r.page.close();
});

/** Stand at (x, z) and choose a place on the map. */
async function goTo(page, at, city, place) {
  await kq(
    page,
    ([x, z, c, id]) => {
      const G = window.KQ.Game;
      window.__kq.place(x, z, 0);
      G.MapTarget.set(G.MapPlaces.find(G.S, c, id));
      window.__kq.step(300);
    },
    [...at, city, place],
  );
}

/** How many pixels of the radar have (nearly) this colour. */
const radarInk = (page, rgb) =>
  kq(
    page,
    (want) => {
      const c = document.querySelector("#kqHud canvas.kq-minimap");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4)
        if (want.every((v, k) => Math.abs(d[i + k] - v) < 10)) n += 1;
      return n;
    },
    rgb,
  );
const BLUE = [56, 189, 248];

test("Go here draws the route and the distance on the radar, and arrows on the ground", async ({
  browser,
}) => {
  const { page, errors } = await region(browser, "kampung");
  expect((await nav(page)).lead).toBeNull();
  const before = await radarInk(page, BLUE);
  await goTo(page, [26, -12], "kampung", "tailor");
  const { lead } = await nav(page);
  expect(lead).toMatchObject({ key: "goto", mode: "walk" });
  expect(lead.left).toBeGreaterThan(20);
  expect((await radarInk(page, BLUE)) - before, "a thick blue line and pill").toBeGreaterThan(900);
  const way = await kq(page, () => {
    const w = window.KQ.Game.S.markers.way;
    return { n: w.count, on: w.visible, color: w.material.color.getHexString() };
  });
  expect(way.on).toBe(true);
  expect(way.n).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});

test("the distance falls on the way; off the way a new route is made, on it the old one is kept", async ({
  browser,
}) => {
  const { page } = await region(browser, "kampung");
  const a = await nav(page);
  const p = a.lead.pts[2];
  const at = (x, z) =>
    kq(page, ([u, v]) => (window.__kq.place(u, v, 0), window.__kq.step(200), window.__kq.nav()), [
      x,
      z,
    ]);
  const b = await at(p.x, p.z);
  expect(b.lead.left).toBeLessThan(a.lead.left - 3);
  expect(b.plans, "still on the way: the same route").toBe(a.plans);
  const c = await at(p.x + 40, p.z);
  expect(c.plans, "far off: a new one").toBe(a.plans + 1);
});

test("arriving clears it all", async ({ browser }) => {
  const { page } = await region(browser, "kampung");
  await kq(page, () => {
    const t = window.KQ.Game.MapTarget.active();
    window.__kq.place(t.x, t.z, 0);
    window.__kq.step(400);
  });
  expect((await nav(page)).lead).toBeNull();
  expect(await kq(page, () => window.KQ.Game.S.markers.way.visible)).toBe(false);
});

test("a mission has a pink route of its own; the place the player chose leads", async ({
  browser,
}) => {
  const { page } = await region(browser, "kampung");
  await kq(page, () => {
    window.KQ.Game.S.sim.missions.accept("recycling_hero");
    window.__kq.place(120, 5, 0);
    window.__kq.step(400);
  });
  expect((await nav(page)).lead).toMatchObject({ key: "objective" });
  await goTo(page, [120, 5], "kampung", "library");
  const n = await nav(page);
  expect(n.lines.map((l) => l.key)).toEqual(["objective", "goto"]);
  expect(n.lead.key).toBe("goto");
  await kq(page, () => window.KQ.Game.MapTarget.clear());
});

test("at the wheel the route keeps to the street, ends on foot, and the radar shows more ground", async ({
  browser,
}) => {
  const { page, errors } = await region(browser, "kampung");
  await kq(page, () => {
    const G = window.KQ.Game;
    const v = G.Vehicles.debug().list.find((c) => c.kind === "car");
    window.__kq.place(v.x + 2, v.z, 0);
    window.__kq.step(200);
    G.Vehicles.press("vehicle:" + v.id);
    G.Vehicles.finishScene();
    G.MapTarget.set(G.MapPlaces.find(G.S, "kampung", "masjid_gelam"));
    window.__kq.step(2500);
  });
  const n = await nav(page);
  expect(n.lead.mode).toBe("drive");
  expect(n.zoom).toBeGreaterThan(1.4);
  const drive = n.lead.pts.slice(1).filter((p) => !p.w);
  const foot = n.lead.pts.filter((p) => p.w);
  drive.forEach((p) => expect(Math.min(Math.abs(p.z), Math.abs(p.x), Math.abs(p.x - 150))).toBeLessThan(4)); // prettier-ignore
  expect(foot.length).toBeGreaterThan(0);
  const goalSide = Math.sign(foot[foot.length - 1].z);
  expect(
    foot.every((p) => Math.sign(p.z) === goalSide),
    "the walk never crosses the street",
  ).toBe(true);
  expect(errors).toEqual([]);
  await kq(page, () => {
    window.KQ.Game.Vehicles.press("");
    window.KQ.Game.MapTarget.clear();
    window.__kq.step(300);
  });
});

for (const key of ["kampung", "holy"])
  test(`every place on the ${key} map has a way to every other`, async ({ browser }) => {
    const { page } = await region(browser, key);
    const lost = await kq(page, () => {
      const G = window.KQ.Game;
      const N = window.KQ.Sim.Nav;
      const { paths } = G.NavGuide.graphs(G.S);
      return G.MapPlaces.cities(G.S).flatMap((c) => {
        const all = G.MapPlaces.list(G.S, c);
        return all.filter((p) => !N.over(paths, all[0], p)).map((p) => c + " " + p.id);
      });
    });
    expect(lost).toEqual([]);
  });

test("a place in the other city: the way leads to the bus or train here, and goes on after the ride", async ({
  browser,
}) => {
  const { page, errors } = await region(browser, "holy");
  await goTo(page, [0, -95], "madinah", "quba");
  const here = await nav(page);
  const end = here.lead.pts[here.lead.pts.length - 1];
  const stops = await kq(page, () =>
    ["miqat", "makkah_station"]
      .map((id) => window.KQ.Game.S.world.pois[id].pos)
      .map((p) => [p.x, p.z]),
  );
  expect(stops.some(([x, z]) => Math.hypot(end.x - x, end.z - z) < 0.5)).toBe(true);
  const there = await kq(page, () => {
    const { world } = window.KQ.Game.S;
    world.setCity("madinah"); // as the bus ride does
    const p = world.pois.busStop.pos;
    window.__kq.place(p.x, p.z, 0);
    window.__kq.step(300);
    return { nav: window.__kq.nav(), goal: window.KQ.Game.MapTarget.active() };
  });
  const last = there.nav.lead.pts[there.nav.lead.pts.length - 1];
  expect(Math.hypot(last.x - there.goal.x, last.z - there.goal.z)).toBeLessThan(0.5);
  expect(errors).toEqual([]);
});

/** In the page: paint the laid mat flat pink, with depth as in the game or drawn over everything, and count its pixels. */
function matPixels(over) {
  const { S, PrayerMat } = window.KQ.Game;
  const { mesh } = PrayerMat.state;
  const own = mesh.material;
  const material = new window.THREE.MeshBasicMaterial({
    color: 0xff00ff,
    fog: false,
    toneMapped: false,
    polygonOffset: own.polygonOffset,
    polygonOffsetFactor: own.polygonOffsetFactor,
    polygonOffsetUnits: own.polygonOffsetUnits,
    depthTest: !over,
    transparent: over,
  });
  Object.assign(mesh, { material, renderOrder: over ? 999 : 0 });
  S.renderer.render(S.scene, S.camera);
  Object.assign(mesh, { material: own, renderOrder: 0 });
  const gl = S.renderer.getContext();
  const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
  gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let n = 0;
  for (let i = 0; i < px.length; i += 4)
    if (px[i] > 200 && px[i + 1] < 70 && px[i + 2] > 200) n += 1;
  return n;
}

/** In the page: lay the mat at (x, z) and look at it from `d` metres. */
function layAndLook([x, z, d]) {
  const { S, PrayerMat } = window.KQ.Game;
  const y = S.world.heightAt(x, z);
  PrayerMat.rollUp(true);
  PrayerMat.lay({ x, z, heading: 0.6 }, y, true, true);
  S.camera.position.set(x + d * 0.5, y + 1.6, z - d * 0.85);
  S.camera.lookAt(x, y, z);
  S.camera.updateMatrixWorld();
}

/** How much of the mat is seen there: 1 = all of it. */
const matShare = (page, at) =>
  kq(page, `(${layAndLook})(${JSON.stringify(at)}); (${matPixels})(false) / (${matPixels})(true)`);

test("the prayer mat is padded and lies on top of paving, road paint and carpet from near and far", async ({
  browser,
}) => {
  const { page } = await region(browser, "kampung");
  expect(await kq(page, () => window.KQ.Sim.PrayerMat.SIZE.thick)).toBeGreaterThanOrEqual(0.025);
  const hall = await kq(page, () => {
    window.__kq.place(60, -30, 0);
    return window.KQ.Game.S.world.pois.mosque_hall.pos;
  });
  const spots = { paving: [26, -9], crossing: [5, 1], grass: [40, -30], hall: [hall.x, hall.z] };
  for (const [name, at] of Object.entries(spots))
    for (const d of [2.5, 5])
      expect(await matShare(page, [...at, d]), `${name}, ${d} m`).toBeGreaterThan(0.93);
  await kq(page, () => window.KQ.Game.PrayerMat.rollUp(true));
});
