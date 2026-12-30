// Kampung Quest, the VW ID. Buzz and the MOBOT folding e-bike (AC-B1..B4, AC-V1..V3,
// features/kampung-quest-new-rides/requirements.md): where they stand, how light they are, that the e-bike sets its
// saddle, bar and cranks to every hero, that its pedals turn level under his feet, and that the van's side doors slide.
// The van's fit, roof, seats and colours are measured with the other traced vehicles: kampung-quest-vehicle-models.
// Pudina on them: kampung-quest-block-hero. Colours: tests/kampung-quest/vehicle-looks.test.mjs.
// Run: npx playwright test tests/kampung-quest-new-rides.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const URL = "/games/kampung-quest/index.html?still=1&autoq=0&enter=0";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** Collect console errors and uncaught exceptions. */
function watch(page) {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  return errors;
}

async function boot(page, hero, q = "low") {
  await page.goto(`${URL}&q=${q}&hero=${hero}`);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
}

/** In the page: get on the first e-bike; its record. */
function mountEbike() {
  const G = window.KQ.Game;
  const { id } = G.Vehicles.debug().list.find((v) => v.style === "mobot");
  const v = G.Vehicles.byId(id);
  const { x, z, heading } = v.sim;
  window.__kq.place(x + Math.cos(heading) * 1.6, z - Math.sin(heading) * 1.6, heading, true);
  G.Vehicles.press("vehicle:" + id);
  for (let i = 0; i < 50; i += 1) G.Loop.frame(1 / 30, true);
  window.__ebike = v;
}

/** In the page: pedal, and measure hands and feet at eight places of the crank; then get off. */
function rideEbike() {
  const G = window.KQ.Game;
  const T = window.THREE;
  const v = window.__ebike;
  const m = v.mesh;
  const { rig } = G.S.player;
  const at = (o) => m.group.worldToLocal(o.getWorldPosition(new T.Vector3()));
  // as drawn: the way up of the pedal in the world against the way up of the whole bike
  const up = (o) => new T.Vector3(0, 1, 0).transformDirection(o.matrixWorld);
  const out = { hands: 0, tilt: 0, treads: 0, feet: [0, 0], size: m.group.scale.x, crank: [] };
  for (let i = 0; i < 8; i += 1) {
    m.rolled = (i * Math.PI) / 4 / 0.55;
    m.rig.pedals(m.rolled * 0.55);
    G.Player.sync(G.S.player);
    G.S.player.anim.update(0.0001);
    G.S.player.group.updateMatrixWorld(true);
    out.hands = Math.max(out.hands, ...G.RideFit.debug().map(Math.abs));
    m.treads.forEach(([tread], k) => {
      const name = k ? "R" : "L";
      const foot = at(rig["foot" + name]);
      const { r, bbY, bbZ } = m.fit.pedal;
      out.tilt = Math.max(out.tilt, up(tread).angleTo(up(m.group)));
      const far = Math.hypot(tread.position.y - bbY, tread.position.z - bbZ) - r;
      out.treads = Math.max(out.treads, Math.abs(far));
      // the ankle over its own pedal: how far ahead or behind, and how high
      out.feet[0] = Math.max(out.feet[0], Math.abs(foot.z - tread.position.z) * out.size);
      out.feet[1] = Math.max(out.feet[1], (foot.y - tread.position.y) * out.size);
    });
  }
  // the drawn saddle right under his hips
  const down = new T.Vector3(0, -1, 0).transformDirection(m.group.matrixWorld);
  const from = rig.hips.getWorldPosition(new T.Vector3());
  const saddle = new T.Raycaster(from, down, 0, 0.4).intersectObjects(m.layers, false)[0];
  out.saddle = saddle ? saddle.distance : Infinity;
  G.Vehicles.press("vehicle:exit");
  for (let i = 0; i < 90; i += 1) G.Loop.frame(1 / 30, true);
  out.parked = { stand: m.stand.rotation.x, lean: v.lean };
  return out;
}

test.describe.configure({ timeout: 240_000 });

for (const hero of ["dani", "boy", "girl"])
  test(`the e-bike fits ${hero}: hands on the grips, feet on level pedals, on the saddle`, async ({
    page,
  }) => {
    const errors = watch(page);
    await boot(page, hero);
    await kq(page, mountEbike);
    const r = await kq(page, rideEbike);
    expect(r.hands, "a hand short of its grip (m)").toBeLessThan(0.01);
    expect(r.tilt, "the pedals stay level (radians)").toBeLessThan(0.001);
    expect(r.treads, "the pedals go round the bottom bracket").toBeLessThan(1e-6);
    expect(r.feet[0], "an ankle beside its pedal (m)").toBeLessThan(0.09);
    expect(r.feet[1], "an ankle over its pedal (m)").toBeLessThan(0.16);
    expect(r.feet[1]).toBeGreaterThan(0.02);
    expect(r.saddle, "his hip joints over the drawn saddle (m)").toBeLessThan(0.14);
    expect(r.saddle).toBeGreaterThan(0.02);
    expect(Math.abs(r.parked.stand), "its stand is down").toBeLessThan(0.01);
    expect(Math.abs(r.parked.lean), "it stands on its stand").toBe(0);
    expect(errors).toEqual([]);
  });

test("they stand where a new player finds them, and Makkah has the van too", async ({ page }) => {
  const errors = watch(page);
  await boot(page, "dani");
  const list = await kq(page, () =>
    window.KQ.Game.Vehicles.debug().list.map(({ style, x, z }) => ({ style, x, z })),
  );
  const near = (style) =>
    list.filter((v) => v.style === style && Math.hypot(v.x - 815, v.z + 50) < 50).length;
  expect(list.filter((v) => v.style === "mobot").length).toBeGreaterThanOrEqual(4);
  expect(list.filter((v) => v.style === "buzz").length).toBeGreaterThanOrEqual(3);
  expect(near("mobot"), "an e-bike by Block 483").toBeGreaterThanOrEqual(1);
  expect(near("buzz"), "a van by Block 483").toBeGreaterThanOrEqual(1);
  expect(errors).toEqual([]);
});

/** In the page: draw calls and triangles of both models in both tiers. */
function costs() {
  const out = {};
  for (const [style, kind] of Object.entries({ buzz: "car", mobot: "bike" }))
    for (const low of [false, true]) {
      const v = window.KQ.Figures.Vehicles.build(kind, undefined, { style, low });
      const cost = { calls: 0, triangles: 0 };
      v.group.traverse(function (m) {
        if (!m.isMesh || !m.visible) return;
        cost.calls += 1;
        cost.triangles += (m.geometry.index || m.geometry.attributes.position).count / 3;
      });
      out[style + (low ? "-low" : "")] = cost;
    }
  return out;
}

/** In the page: a van's side door run back, its second colour changed, its fuel. */
function vanParts() {
  const { Vehicles } = window.KQ.Figures;
  const van = Vehicles.build("car", undefined, { style: "buzz" });
  const side = van.rig.doors[2];
  const shut = side.pivot.position.z;
  side.open(1);
  const slides = shut - side.pivot.position.z;
  side.open(0);
  Vehicles.repaint(van, 0x1f4f96, 0xf1e6cf);
  const second = van.trimMat.userData.uPaintB.value.getHexString();
  return { slides, second, fuel: van.rig.exhaust.fuel };
}

/** In the page: how high the saddle stands on a new bike, and on one set for a child, at once or after Pudina. */
function saddles() {
  const make = () => window.KQ.Figures.Vehicles.build("bike", undefined, { style: "mobot" });
  const top = function (v) {
    const trim = v.layers.find((m) => m.userData.layer === "trim").geometry;
    trim.computeBoundingBox();
    return trim.boundingBox.max.y;
  };
  const [a, b] = [make(), make()];
  const tall = top(a);
  a.fitTo("block");
  a.fitTo("child");
  b.fitTo("child");
  return { tall, child: [top(a), top(b)] };
}

test("light enough for a phone, in both tiers; doors slide; two colours; other settings, same bike", async ({
  page,
}) => {
  await boot(page, "dani");
  const r = await kq(page, costs);
  expect(r.buzz.triangles).toBeLessThan(18_000);
  expect(r["buzz-low"].triangles).toBeLessThan(8_500);
  expect(r.mobot.triangles).toBeLessThan(12_600);
  expect(r["mobot-low"].triangles).toBeLessThan(5_800);
  for (const [name, { calls }] of Object.entries(r)) expect(calls, name).toBeLessThanOrEqual(10);
  const van = await kq(page, vanParts);
  expect(van.slides, "the side door runs back (m)").toBeGreaterThan(0.9);
  expect(van).toMatchObject({ second: "f1e6cf", fuel: "electric" });
  const s = await kq(page, saddles);
  expect(s.tall - s.child[0], "the saddle went down (m)").toBeGreaterThan(0.1);
  expect(s.child[0], "the settings do not add up").toBeCloseTo(s.child[1], 6);
});
