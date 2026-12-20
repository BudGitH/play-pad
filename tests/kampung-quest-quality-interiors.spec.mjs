// Kampung Quest, PLAY-018 quality pass, interiors (AC1, AC2, AC7): nothing hovers, nothing sticks out of a wall, the
// camera never sits in a wall, and nobody walks into a hedge on the way into the HDB.
//   - the in-page overlap probe (tests/kq-overlap-probe.mjs) rebuilds each interior into a throw-away batch and finds
//     props that poke more than 2 cm into a wall or another prop, and props that touch nothing (hover): both are 0 in
//     the HDB flat, the Makkah flat, the mosque hall, the men's and the women's wudu places and the bus cabin;
//   - the HDB walk-in paths (linkways) carry no shrub spot, no planter and no solid collider, and the hero walks them;
//   - the camera, with a wall right behind the hero, keeps a clear sight line in the wudu places and the prayer hall.
// Run: PW_PORT=5614 npx playwright test tests/kampung-quest-quality-interiors.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { installOverlapProbe } from "./kq-overlap-probe.mjs";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

let page;
const errors = [];

test.describe.configure({ mode: "serial", timeout: 300_000 });

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(GAME);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 150_000 }).toBe(true);
  await page.locator("#kq button.primary").first().click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => {
    window.__kq.step(500);
    window.__kq.greetChance(0);
    window.__kq.setMinute(8 * 60);
  });
  await page.evaluate(installOverlapProbe);
});

test.afterAll(async () => {
  expect(errors, "no console errors").toEqual([]);
  await page.close();
});

/** A short, readable list of what a probe report found. */
function describeReport(r) {
  return {
    penetrations: r.penetrations.map((p) => `${p.pair} ${p.depth.toFixed(3)}`),
    floating: r.floating.map((f) => f.piece),
  };
}

for (const kind of ["hdb", "makkah"]) {
  test(`the ${kind} flat: no prop pokes into a wall or another prop, nothing hovers`, async () => {
    const r = await kq(page, (k) => window.__op.home(k), kind);
    expect(r.prims, "the probe saw the flat").toBeGreaterThan(150);
    expect(describeReport(r)).toEqual({ penetrations: [], floating: [] });
  });
}

test("the mosque: hall, men's wudu and women's wudu have no clipping prop and nothing hovers", async () => {
  const r = await kq(page, () => window.__op.mosque());
  for (const area of ["hall", "wudu", "womenWudu"]) {
    expect(r[area].prims, `the probe saw the ${area}`).toBeGreaterThan(20);
    expect(describeReport(r[area]), area).toEqual({ penetrations: [], floating: [] });
  }
});

test("the bus cabin: seats, poles, driver's cab and floor do not clip and nothing hovers", async () => {
  const r = await kq(page, () => window.__op.bus());
  expect(r.prims, "the probe saw the cabin").toBeGreaterThan(100);
  expect(describeReport(r)).toEqual({ penetrations: [], floating: [] });
});

test("the Makkah and Madinah wudu rows: taps, counter, drain and stools do not clip and nothing hovers", async () => {
  const r = await kq(page, () => window.__op.haramain());
  for (const city of ["makkah", "madinah"]) {
    expect(r[city].prims, `the probe saw the ${city} rows`).toBeGreaterThan(20);
    expect(describeReport(r[city]), city).toEqual({ penetrations: [], floating: [] });
  }
});

test("every car style's cabin: seats and console stand on the floor, nothing clips", async () => {
  const r = await kq(page, () => window.__op.car());
  const names = Object.keys(r);
  expect(names.length, "every style, both detail levels").toBeGreaterThanOrEqual(10);
  for (const name of names) {
    expect(r[name].prims, `the probe saw the ${name} cabin`).toBeGreaterThan(10);
    expect(describeReport(r[name]), name).toEqual({ penetrations: [], floating: [] });
  }
});

test.describe("HDB walk-in paths", () => {
  test("no shrub spot and no planter sits on a linkway", async () => {
    const r = await kq(page, () => {
      const P = window.KQ.WorldParts;
      const ways = P.LAYOUT.linkways;
      const inWay = (x, z, m) =>
        ways.some((w) => x > w.x0 - m && x < w.x1 + m && z > w.z0 - m && z < w.z1 + m);
      const shrubs = P.Town.shrubSpots().filter((s) => inWay(s.x, s.z, 0.2));
      const runs = [];
      ways.forEach((w) => {
        for (const z of [w.z0, (w.z0 + w.z1) / 2, w.z1]) {
          P.HdbDeck.planterRuns(w.x0 - 4, w.x1 + 4, z, z + 1).forEach((run) =>
            runs.push({ run: [run[0], run[1]], way: [w.x0, w.x1] }),
          );
        }
      });
      const overlap = runs.filter((q) => q.run[1] > q.way[0] + 0.01 && q.run[0] < q.way[1] - 0.01);
      return { shrubs: shrubs.length, overlap: overlap.length };
    });
    expect(r).toEqual({ shrubs: 0, overlap: 0 });
  });

  test("the hero walks block A's back linkway into the void deck and nothing blocks the way", async () => {
    const r = await kq(page, () => {
      const G = window.KQ.Game;
      const way = window.KQ.WorldParts.LAYOUT.linkways[0];
      const x = (way.x0 + way.x1) / 2;
      const blocked = [];
      for (let z = way.z0; z <= way.z1 + 1; z += 0.25) {
        if (G.Collide.blockedAt(G.S.world.colliders, x, z, G.Player.RADIUS)) blocked.push(z);
        for (const dx of z < way.z1 ? [-1.0, 1.0] : []) {
          if (G.Collide.blockedAt(G.S.world.colliders, x + dx, z, G.Player.RADIUS))
            blocked.push(z + dx / 100);
        }
      }
      return blocked;
    });
    expect(r, "no solid collider across the walk-in strip").toEqual([]);
  });
});

/** Test only: the first visible opaque non-hero mesh between the hero's head and the camera, or null when clear. */
function sightLine() {
  const S = window.KQ.Game.S;
  const T = window.THREE;
  const hero = new Set();
  S.player.group.traverse((o) => hero.add(o));
  const shown = (o) => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  const meshes = [];
  S.scene.traverse((o) => {
    if (!o.isMesh || hero.has(o) || !o.material || o.material.transparent) return;
    if (/sky|dome|backdrop/i.test(o.name || "") || !shown(o)) return;
    meshes.push(o);
  });
  const box = new T.Box3().setFromObject(S.player.group);
  const head = new T.Vector3(
    (box.min.x + box.max.x) / 2,
    box.max.y - 0.15,
    (box.min.z + box.max.z) / 2,
  );
  const cam = S.camera.position.clone();
  const dir = cam.clone().sub(head);
  const dist = dir.length();
  const hit = new T.Raycaster(head, dir.normalize(), 0.05, dist - 0.05).intersectObjects(
    meshes,
    false,
  )[0];
  return hit ? { name: hit.object.name || hit.object.type, at: hit.distance, dist } : null;
}

/** Spots to stand at with a wall just behind: [label, x, z, heading] (the camera follows behind the hero). */
function wallSpots() {
  const L = window.KQ.WorldParts.LAYOUT.mosque;
  const h = L.hall;
  const w = L.wudu;
  const mid = (a, b) => (a + b) / 2;
  return [
    ["men's wudu, back to the taps", mid(w.x0, w.x1), w.z0 + 1.15, 0],
    ["men's wudu, east end", w.x1 - 0.9, mid(w.z0, w.z1), Math.PI / 2],
    ["women's wudu, back to the taps", h.x0 + 3.5, h.z1 + 1.35, 0],
    ["hall, south-west corner", h.x0 + 0.9, h.z1 - 0.9, Math.PI / 4],
    ["hall, north-east corner", h.x1 - 0.9, h.z0 + 0.9, -Math.PI * 0.75],
    ["hall, against the qibla wall", mid(h.x0, h.x1), h.z0 + 0.9, 0],
  ];
}

test("the camera keeps a clear sight line with a wall right behind the hero (wudu places, prayer hall)", async () => {
  test.setTimeout(240_000);
  const spots = await kq(page, `(${wallSpots.toString()})()`);
  for (const [label, x, z, h] of spots) {
    await kq(
      page,
      ([sx, sz, sh]) => {
        window.__kq.place(sx, sz, sh, true);
        window.KQ.Game.Camera.snapBehind(sh);
      },
      [x, z, h],
    );
    for (let i = 0; i < 6; i += 1) await kq(page, () => window.__kq.step(300, true));
    const hit = await kq(page, `(${sightLine.toString()})()`);
    expect(hit, `${label}: nothing opaque between the camera and the hero's head`).toBeNull();
  }
});
