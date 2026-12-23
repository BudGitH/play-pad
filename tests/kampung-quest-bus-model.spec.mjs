// Kampung Quest, the bus model: the traced MAN articulated bus (PLAY-032; first written for the owner's hotfix "Buses
// look like crap. The wheels are not correct").
//   1. WHEELS: as high as on the reference sheet (0.91 m), upright, each tyre's bottom within 2 cm of the ground (both
//      quality tiers), the rear axle is dual (an inner tyre behind each outer one), no hole through the hub.
//   2. MOTION: the wheels turn with the distance travelled (distance / radius), the front pair steers.
//   3. ARCHES: a ray from the side meets the wheel first, over its whole face.
//   4. BUDGET: the model stays within a handful of draw calls and a sane triangle count.
// Browser-side helpers build the bus themselves with KQ.Figures.Vehicles.build (no world needed).
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

async function boot(page) {
  await page.goto(BASE + "&hero=boy");
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
}

/** Browser-side: size and ground clearance of every wheel mesh of the bus, per tier. */
function wheelFacts() {
  const T = window.THREE;
  return [false, true].map((low) => {
    const v = window.KQ.Figures.Vehicles.build("bus", 0xf2f4f0, { low });
    v.group.updateMatrixWorld(true);
    const wheels = v.wheels.map((w) => {
      const b = new T.Box3().setFromObject(w);
      return { minY: b.min.y, maxY: b.max.y, width: b.max.x - b.min.x };
    });
    return { low, wheels, pivots: v.pivots.length, r: v.wheelR };
  });
}

test("bus wheels: 0.91 m high as on the sheet, upright, every tyre bottom within 2 cm of the ground", async ({
  page,
}) => {
  await boot(page);
  for (const t of await kq(page, wheelFacts)) {
    expect(t.wheels.length, `low=${t.low}: two steering wheels and the rear axle`).toBe(3);
    t.wheels.forEach((w) => {
      expect(Math.abs(w.minY), `low=${t.low}: tyre bottom ${w.minY}`).toBeLessThan(0.02);
      expect(w.maxY - w.minY, `low=${t.low}: wheel height`).toBeGreaterThan(0.89);
      expect(w.maxY - w.minY, `low=${t.low}: wheel height`).toBeLessThan(0.93);
    });
  }
});

/** Browser-side: roll the bus 20 m at 7 m/s and steer; return the wheels' turn and the steering pivots' yaw. */
function motionFacts() {
  const F = window.KQ.Figures;
  const v = F.Vehicles.build("bus", 0xf2f4f0, { low: true });
  const before = v.wheels.map((w) => w.rotation.x);
  for (let i = 0; i < 100; i += 1) F.Vehicles.animate(v, 0.2 / 7 / 1.0, 7, 0.0);
  const rolled = v.wheels.map((w, i) => w.rotation.x - before[i]);
  F.Vehicles.animate(v, 0.016, 0, 1);
  const right = v.pivots.map((p) => p.rotation.y);
  F.Vehicles.animate(v, 0.016, 0, -1);
  const left = v.pivots.map((p) => p.rotation.y);
  return { rolled, metres: 100 * (0.2 / 7) * 7, r: v.wheelR, right, left, pivots: v.pivots.length };
}

test("bus wheels turn with the distance travelled; the front pair steers", async ({ page }) => {
  await boot(page);
  const m = await kq(page, motionFacts);
  expect(m.pivots, "the two front wheels sit on steering pivots").toBe(2);
  m.rolled.forEach((a) => expect(a).toBeCloseTo(m.metres / m.r, 3));
  m.right.forEach((y) => expect(y).toBeLessThan(-0.1));
  m.left.forEach((y) => expect(y).toBeGreaterThan(0.1));
});

/** Browser-side: does the rear axle carry an inner (dual) tyre behind each outer one? */
function dualFacts() {
  const v = window.KQ.Figures.Vehicles.build("bus", 0xf2f4f0, { low: false });
  const axle = v.axle.children[0].geometry.attributes.position;
  const front = v.wheels[0].geometry.attributes.position;
  const treadAt = (pos, lo, hi) => {
    let n = 0;
    for (let i = 0; i < pos.count; i += 1) {
      const x = Math.abs(pos.getX(i));
      const rad = Math.hypot(pos.getY(i), pos.getZ(i));
      if (x > lo && x < hi && rad > 0.42) n += 1;
    }
    return n;
  };
  return { rear: treadAt(axle, 0.62, 0.92), front: treadAt(front, 0.62, 0.92) };
}

test("the rear axle is dual: an inner tyre shows behind each outer wheel", async ({ page }) => {
  await boot(page);
  const d = await kq(page, dualFacts);
  expect(d.rear, "tread vertices of the inner tyres").toBeGreaterThan(30);
  expect(d.front, "a single front wheel has none there").toBe(0);
});

/** Browser-side: what rays from each side meet first over the face of every wheel, per tier: { mesh name: rays }. */
function firstHits() {
  const T = window.THREE;
  return [false, true].map((low) => {
    const v = window.KQ.Figures.Vehicles.build("bus", 0xf2f4f0, { low });
    v.group.updateMatrixWorld(true);
    const out = {};
    const shoot = (s, y, z) => {
      const ray = new T.Raycaster(new T.Vector3(s * 5, y, z), new T.Vector3(-s, 0, 0));
      const hit = ray.intersectObject(v.group, true).filter((h) => h.object.visible)[0];
      const name = hit ? hit.object.name : "none";
      out[name] = (out[name] || 0) + 1;
    };
    v.contacts.forEach((c) => {
      for (let i = -3; i <= 3; i += 1)
        for (let j = -3; j <= 3; j += 1)
          if (Math.hypot(i, j) < 3.2)
            shoot(Math.sign(c.lat), v.wheelR * (1 + j * 0.28), c.fwd + v.wheelR * i * 0.28);
    });
    return { low, out };
  });
}

test("rays from the side meet the wheel first over its whole face (nothing in front, no hole in the hub)", async ({
  page,
}) => {
  await boot(page);
  for (const t of await kq(page, firstHits)) {
    const why = `low=${t.low}: ${JSON.stringify(t.out)}`;
    expect(Object.keys(t.out), why).toEqual(["wheel"]);
    expect(t.out.wheel, why).toBeGreaterThan(80);
  }
});

/** Browser-side: draw calls (meshes) and triangles of one bus per tier. */
function budget() {
  return [false, true].map((low) => {
    const v = window.KQ.Figures.Vehicles.build("bus", 0xf2f4f0, { low });
    let calls = 0;
    let tris = 0;
    v.group.traverse((o) => {
      if (!o.isMesh || o.name === "door" || o.name === "blob") return;
      calls += 1;
      const g = o.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    });
    return { low, calls, tris: Math.round(tris) };
  });
}

test("the bus stays within budget: few draw calls, bounded triangles", async ({ page }) => {
  await boot(page);
  const [hi, low] = await kq(page, budget);
  expect(hi.calls).toBeLessThanOrEqual(9);
  expect(low.calls).toBeLessThanOrEqual(9);
  expect(low.tris, JSON.stringify(low)).toBeLessThan(18000);
  expect(hi.tris, JSON.stringify(hi)).toBeLessThan(24000);
});

/** Browser-side: how far the tyres and the body reach to the side (m), and the lowest point of the body. */
function widths() {
  const T = window.THREE;
  const v = window.KQ.Figures.Vehicles.build("bus", 0xf2f4f0, { low: true });
  v.group.updateMatrixWorld(true);
  const wide = (o) => {
    const b = new T.Box3().setFromObject(o);
    return Math.max(b.max.x, -b.min.x);
  };
  const body = v.group.getObjectByName("body");
  return {
    wheels: Math.max(...v.wheels.map(wide)),
    body: wide(body),
    low: new T.Box3().setFromObject(body).min.y,
  };
}

test("the wheels sit inside the body side; the skirt clears the road by 15 cm", async ({
  page,
}) => {
  await boot(page);
  const f = await kq(page, widths);
  expect(f.wheels, JSON.stringify(f)).toBeLessThan(f.body);
  expect(f.low, JSON.stringify(f)).toBeGreaterThan(0.15);
});
