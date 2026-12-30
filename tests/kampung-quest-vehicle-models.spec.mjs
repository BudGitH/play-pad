// Kampung Quest, the five traced vehicles in the game (PLAY-032): BYD Seal, Toyota Alphard, Toyota Dyna, SG Bus and
// Suzuki V-Strom, driven by Dani, the boy and the girl.
//   AC-3 / AC-4  every hero gets in, drives and gets out; straight and at full lock nothing of the hero cuts the vehicle
//                but the hands on the rim and the body in the soft seat; the head keeps clear of the roof under every
//                hat, helmet, haircut and hijab
//   AC-5         doors open for the hero and nothing stays open or bent afterwards; the bus's tail follows the turn
//   AC-6 / AC-7  the town shows many colours at once; no parked vehicle overlaps another
//   AC-8         right-hand drive in the kampung, left-hand drive in Makkah and Madinah; the bus door at the kerb
//   AC-9 / AC-10 draw calls of a parked vehicle; one switch takes every maker's mark off
//   PIECES       no part of a model floats loose
// The measuring is in tests/kq-vehicle-fit-probe.mjs and kq-vehicle-town-probe.mjs. Colour data: tests/kampung-quest/vehicle-looks.test.mjs.
// Run: npx playwright test tests/kampung-quest-vehicle-models.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { installSeatProbe } from "./kq-seating-probe.mjs";
import { installVehicleFitProbe } from "./kq-vehicle-fit-probe.mjs";
import { loosePieces, townFacts } from "./kq-vehicle-town-probe.mjs";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** The traced models as the game lists them: [kind, body style]. */
const MODELS = [
  ["car", "sedan"],
  ["car", "mpv"],
  ["car", "buzz"],
  ["lorry", "lorry"],
  ["bus", "bus"],
  ["moto", "moto"],
];
/** What a part of the body may sink into (m): skin and cloth in the soft seat, fingers round the rim or a grip. */
const SOFT = { legL: 0.075, legR: 0.075, hips: 0.02, kneeL: 0.025, kneeR: 0.025, torso: 0.02 };
const HOLD = 0.055;
/** A skirt hangs over the saddle between the knees: its cloth meets the machine, not the legs. */
const SADDLE = 0.135;
/** The back of a bun, a ponytail or curls against the headrest. */
const HEADREST = 0.035;

test.describe.configure({ timeout: 240_000 });

/** Start the game as a hero in a region. */
async function boot(page, hero, more = "&enter=0") {
  await page.goto(`${BASE}&hero=${hero}${more}`);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 150_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await page.evaluate(installSeatProbe);
  await page.evaluate(installVehicleFitProbe);
  await page.evaluate(installHelpers);
  await page.evaluate(installHeads);
}

/** Browser-side: window.__vm, what the tests below share. */
function installHelpers() {
  const G = window.KQ.Game;
  const frames = (n, each) => {
    for (let i = 0; i < n; i += 1) {
      G.Loop.frame(1 / 30, true);
      if (each) each();
    }
  };
  const find = ([kind, style]) =>
    G.Vehicles.debug().list.find(
      (v) => v.kind === kind && G.Vehicles.byId(v.id).mesh.style === style,
    );
  /** Put the hero beside the first parked vehicle of a model and press Drive. */
  const enter = function (model) {
    G.Vehicles.returnAll();
    const v = find(model);
    const beside = model[0] === "bus" ? 2.4 : 1.5;
    window.__kq.place(
      v.x + Math.cos(v.heading) * beside,
      v.z - Math.sin(v.heading) * beside,
      v.heading,
      true,
    );
    G.Vehicles.press("vehicle:" + v.id);
    return G.Vehicles.byId(v.id);
  };
  const sticks = function (on) {
    ["up", "down", "left", "right"].forEach((k) => window.__kq.input(k, on.includes(k)));
  };
  /** Every doors' and gates' opening, 0..1. */
  const open = (v) => Math.max(0, ...(v.mesh.rig.doors || []).map((d) => d.t || 0));
  window.__vm = { frames, find, enter, sticks, open };
}

/** Browser-side: adds to window.__vm every head piece a hero can choose, and putting one on. */
function installHeads() {
  const { Sim, Game: G } = window.KQ;
  const C = Sim.Catalog;
  /** Every hat and helmet, then every haircut (the girl: every hair and hijab style) without a hat. */
  const heads = function (hero) {
    const hats = (hero === "girl" ? C.GIRL_HATS : C.ids(C.HATS)).filter((id) => id !== "none");
    const list = hats.map((hat) => ({ name: hat, wear: { hat } }));
    return hero === "girl"
      ? list.concat(
          Sim.Hero.STYLES.map((x) => ({ name: x.id, wear: { hat: "none" }, style: x.id })),
        )
      : list.concat(C.ids(C.HAIRS).map((hair) => ({ name: hair, wear: { hat: "none", hair } })));
  };
  const dress = function (hero, { wear, style }) {
    const h = { ...G.S.sim.hero, gender: hero, ...(style && { style }) };
    const w = Sim.Looks.clean({ hero: h, wardrobe: { wear: "hoodie", ...wear } });
    const plain = { ihram: false, cut: "none" };
    G.Player.applyOutfit(G.S.player, G.S.sim.outfit, plain, w.wardrobe, w.hero || h);
    window.__vm.frames(3);
  };
  Object.assign(window.__vm, { heads, dress });
}

/* ------------------------------ AC-3, AC-4: every hero in every vehicle ------------------------------ */

/** Browser-side: get in, sit, drive at full lock both ways, get out; the fit in each. */
function driveIt(model) {
  const G = window.KQ.Game;
  const T = window.__vm;
  const v = T.enter(model);
  T.frames(40);
  const out = { mounted: G.Vehicles.debug().mounted === v.id, fit: {}, short: {}, lean: {} };
  const look = function (name) {
    out.fit[name] = window.__vf.measure(2);
    out.lean[name] = v.mesh.group.rotation.z - v.roll;
    const { L, R } = G.DriveFit.debug();
    out.short[name] = Math.max(L, R);
  };
  const from = { x: v.sim.x, z: v.sim.z };
  look("straight");
  T.sticks(["up", "right"]);
  T.frames(24);
  look("right");
  T.sticks(["up", "left"]);
  T.frames(24);
  look("left");
  out.metres = Math.hypot(v.sim.x - from.x, v.sim.z - from.z);
  T.sticks([]);
  T.frames(45);
  G.Vehicles.press("vehicle:exit");
  T.frames(60);
  const P = G.S.player;
  out.left = G.Vehicles.debug().mounted === null;
  out.free = !G.Collide.blockedAt(G.S.world.colliders, P.pos.x, P.pos.z, 0.28);
  out.open = T.open(v);
  out.stand = v.kind === "moto" ? v.mesh.rig.stand : null;
  return out;
}

/** The most a part may sink into a layer of the vehicle, for a hero. */
function allowed(part, layer, kind, hero) {
  if (/^hand|^fore/.test(part)) return /rim|fork/.test(layer) ? HOLD : 0;
  if (layer !== "trim") return 0;
  if (kind === "moto" && hero === "girl" && /leg|knee/.test(part)) return SADDLE;
  return part === "head" ? HEADREST : SOFT[part] || 0;
}

/** The pokes of a measurement that are deeper than allowed, as short lines. */
const tooDeep = (fit, kind, hero) =>
  Object.entries(fit.parts)
    .filter(([part, w]) => w.deep > allowed(part, w.layer, kind, hero))
    .map(([part, w]) => `${part} ${w.deep} m into ${w.layer} at ${w.at}`);

for (const hero of ["dani", "boy", "girl"])
  test(`AC-3 AC-4 ${hero} gets into every vehicle, drives it without a clip and gets out`, async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await boot(page, hero);
    for (const model of MODELS) {
      const r = await kq(page, driveIt, model);
      const who = `${hero} in the ${model[1]}`;
      expect(r.mounted, `${who}: gets in`).toBe(true);
      expect(r.metres, `${who}: it drives (m)`).toBeGreaterThan(0.4);
      for (const [when, fit] of Object.entries(r.fit)) {
        expect(tooDeep(fit, model[0], hero), `${who}, ${when}`).toEqual([]);
        expect(r.short[when], `${who}, ${when}: hands to the wheel (m)`).toBeLessThan(0.025);
        if (model[0] === "moto") expect(fit.headroom, "open sky").toBeNull();
        else expect(fit.headroom, `${who}, ${when}: head to roof (m)`).toBeGreaterThan(0.018);
      }
      if (model[0] === "moto") {
        // rotation.z > 0 tilts the top to the right: a rider leans into the turn
        expect(r.lean.right, "leans right in a right turn").toBeGreaterThan(0.03);
        expect(r.lean.left, "leans left in a left turn").toBeLessThan(-0.03);
      }
      expect(r, `${who}: gets out on free ground, all shut`).toMatchObject({
        left: true,
        free: true,
        open: 0,
        stand: model[0] === "moto" ? "down" : null,
      });
    }
    expect(errors).toEqual([]);
  });

/** Browser-side: the head's room in a vehicle with every head piece this hero can choose. */
function everyHead([hero, model]) {
  const T = window.__vm;
  T.enter(model);
  T.frames(40);
  const rows = T.heads(hero).map(function (look) {
    T.dress(hero, look);
    const m = window.__vf.measure(1);
    return { name: look.name, room: m.headroom, head: m.parts.head || null };
  });
  window.KQ.Game.Vehicles.press("vehicle:exit");
  T.frames(40);
  return rows;
}

/** Browser-side: how far each head stands out of the rider's helmet above its rim (1 = the shell). */
function underHelmet(hero) {
  const T = window.__vm;
  const { player } = window.KQ.Game.S;
  const { helmet } = window.KQ.Game.Vehicles.byId(T.find(["moto", "moto"]).id).mesh.rig;
  const p = new THREE.Vector3();
  return T.heads(hero).map(function (look) {
    T.dress(hero, look);
    helmet.wear(player.group);
    const shell = helmet.mesh();
    shell.updateMatrix();
    const into = shell.matrix.clone().invert();
    const { position } = player.group.userData.rig.head.geometry.attributes;
    let out = 0;
    for (let k = 0; k < position.count; k += 1) {
      p.fromBufferAttribute(position, k).applyMatrix4(into);
      if (p.y > -0.18) out = Math.max(out, p.length() / 0.5);
    }
    helmet.remove(player.group);
    return { name: look.name, out };
  });
}

for (const hero of ["dani", "boy", "girl"])
  test(`AC-4 ${hero}: no hat, helmet, haircut or hijab goes through the roof of the lowest car`, async ({
    page,
  }) => {
    await boot(page, hero);
    const rows = await kq(page, everyHead, [hero, ["car", "sedan"]]);
    expect(rows.length).toBeGreaterThan(12);
    for (const r of rows) {
      expect(r.room, `${r.name}: head to roof (m)`).toBeGreaterThan(0);
      if (!r.head) continue;
      expect(r.head.layer, JSON.stringify(r)).toBe("trim");
      expect(r.head.deep, `${r.name}: against the headrest only`).toBeLessThan(HEADREST);
    }
    if (hero === "dani") return; // his head and hair are one mesh with the body: helmets spec
    for (const r of await kq(page, underHelmet, hero))
      expect(r.out, `${r.name}: inside the rider's helmet above its rim`).toBeLessThanOrEqual(1);
  });

/* ------------------------------ AC-5: the parts move, and go back ------------------------------ */

/** Browser-side: the whole scene of getting in and out of a vehicle: how far the doors opened, and what is left. */
function sceneOf(model) {
  const G = window.KQ.Game;
  const T = window.__vm;
  const v = T.enter(model);
  const r = { in: 0, out: 0 };
  T.frames(260, () => (r.in = Math.max(r.in, T.open(v))));
  r.mounted = G.Vehicles.debug().mounted === v.id;
  r.shutIn = T.open(v);
  G.Vehicles.press("vehicle:exit");
  T.frames(260, () => (r.out = Math.max(r.out, T.open(v))));
  r.left = G.Vehicles.debug().mounted === null;
  r.shutOut = T.open(v);
  return r;
}

test("AC-5 the door opens to get in and to get out, and is shut after both", async ({ page }) => {
  await boot(page, "boy", "");
  for (const model of MODELS.filter(([kind]) => kind !== "moto")) {
    const r = await kq(page, sceneOf, model);
    const why = `${model[1]} ${JSON.stringify(r)}`;
    expect(r, why).toMatchObject({ mounted: true, left: true, shutIn: 0, shutOut: 0 });
    expect(Math.min(r.in, r.out), why).toBeGreaterThan(0.9);
  }
});

/** Browser-side: drive the bus out on the road, turn, go straight on; how its rear section bends. */
function bendIt() {
  const T = window.__vm;
  const v = T.enter(["bus", "bus"]);
  T.frames(20);
  const { rear } = v.mesh;
  const turn = function (sticks, n) {
    let most = 0;
    T.sticks(sticks);
    T.frames(n, () => {
      if (Math.abs(rear.rotation.y) > Math.abs(most)) most = rear.rotation.y;
    });
    return most;
  };
  T.sticks(["up"]);
  T.frames(30);
  const right = turn(["up", "right"], 40);
  turn(["up"], 24);
  const straight = rear.rotation.y;
  const left = turn(["up", "left"], 40);
  T.sticks([]);
  T.frames(60);
  const folds = () => v.mesh.bellows.mesh.geometry.attributes.position.version;
  const before = folds();
  T.frames(20);
  const waiting = { bend: rear.rotation.y, folds: folds() - before };
  window.KQ.Game.Vehicles.press("vehicle:exit");
  T.frames(30);
  window.KQ.Game.Vehicles.returnAll();
  return { right, left, straight, waiting, home: rear.rotation.y, most: v.mesh.spec.joint.most };
}

test("AC-5 the bus bends at its joint: the tail trails the turn, straightens out and is straight in its park", async ({
  page,
}) => {
  await boot(page, "dani");
  const r = await kq(page, bendIt);
  const why = JSON.stringify(r);
  const limit = (r.most * Math.PI) / 180 + 0.01;
  expect(r.right, "turning right, the tail still points left: " + why).toBeGreaterThan(0.05);
  expect(r.left, "turning left, the other way: " + why).toBeLessThan(-0.05);
  expect(Math.max(r.right, -r.left), "no further than the joint goes").toBeLessThan(limit);
  expect(Math.abs(r.straight), "straighter after going straight: " + why).toBeLessThan(
    Math.abs(r.right) * 0.5,
  );
  expect(Math.abs(r.waiting.bend), "it stopped in the bend: " + why).toBeGreaterThan(0.004);
  expect(r.waiting.folds, "a bus that stands still folds nothing: " + why).toBe(0);
  expect(r.home, why).toBe(0);
});

/* ------------------------------ AC-6 to AC-10: the town ------------------------------ */

/** Browser-side: Makkah's shuttle: its driver's side, its door, and each stop's door and waiting place. */
function shuttleFacts() {
  const v = window.KQ.Figures.Vehicles.build("bus", 0xffffff, { lhd: true, low: true });
  const d = v.rig.doors[0];
  const hinges = d.leaves.map((q) => [q.hinge[0], q.hinge[2]]);
  const [lat, fwd] = [0, 1].map((k) => (hinges[0][k] + hinges[1][k]) / 2);
  const { Collide, Shuttle, S } = window.KQ.Game;
  const { SPECS } = window.KQ.Sim.Vehicle;
  /** What the bus would drive through on its way in to a stop and out again. */
  const inTheWay = function (s) {
    const hit = new Set();
    const sim = { spec: SPECS.bus };
    for (let u = -(s.pull || Shuttle.PULL); u <= Shuttle.LEAVE; u += 0.5) {
      Shuttle.putNear(s, u);
      const { x, z, heading } = window.__kq.shuttle().bus;
      window.KQ.Sim.Vehicle.circles(Object.assign(sim, { x, z, heading })).forEach((c) =>
        S.world.colliders
          .filter((q) => q.kind !== "edge") // the unseen wall round the map: no picture, no harm
          .filter((q) => Collide.blockedAt([q], c.x, c.z, SPECS.bus.ring.r))
          .forEach((q) => hit.add(q.vehicle || q.kind)),
      );
    }
    return [...hit];
  };
  Shuttle.ride("haram", "mina"); // a trip builds the bus
  const stops = window.KQ.WorldParts.HolyShuttle.STOPS.map(function (s) {
    const [sin, cos] = [Math.sin(s.bus.heading), Math.cos(s.bus.heading)];
    const at = [s.bus.x + cos * lat + sin * fwd, s.bus.z - sin * lat + cos * fwd];
    const out = (s.stand.x - s.bus.x) * -cos + (s.stand.z - s.bus.z) * sin; // to the right of the bus
    return {
      id: s.id,
      door: Math.hypot(at[0] - s.door.x, at[1] - s.door.z),
      near: out,
      way: inTheWay(s),
    };
  });
  return { driver: v.rig.seats[0].pos.x, door: d.side, stops };
}

/** The facts that hold in every region. */
function checkTown(t) {
  expect(t.overlap, "parked vehicles that share ground").toEqual([]);
  const of = (kind) => t.rows.filter((r) => r.kind === kind);
  const cars = new Set(of("car").map((r) => r.colour));
  expect(cars.size, "different car colours at once").toBeGreaterThanOrEqual(5);
  expect(new Set(of("moto").map((r) => r.colour)).size).toBeGreaterThanOrEqual(3);
  of("car").forEach((r) => expect(r.draws, JSON.stringify(r)).toBeLessThanOrEqual(10));
}

test("AC-6 AC-7 AC-8 the kampung: many colours, nobody parked in another, right-hand drive, bus door at the kerb", async ({
  page,
}) => {
  await boot(page, "boy");
  const t = await kq(page, townFacts);
  checkTown(t);
  expect(new Set(t.rows.map((r) => r.style))).toEqual(
    new Set(["sedan", "mpv", "buzz", "taxi", "lorry", "bus", "moto"]),
  );
  t.rows
    .filter((r) => r.kind !== "moto")
    .forEach((r) => expect(r.seat, r.id + ": the driver sits on the right").toBeLessThan(-0.3));
  expect(t.rows.find((r) => r.kind === "bus").doors, "the kerb is on the left").toEqual(["L"]);
});

test("AC-6 AC-7 AC-8 Makkah and Madinah: many colours, nobody parked in another, left-hand drive", async ({
  page,
}) => {
  await boot(page, "boy", "&enter=0&region=haramain");
  const t = await kq(page, townFacts);
  checkTown(t);
  t.rows
    .filter((r) => r.kind === "car")
    .forEach((r) => expect(r.seat, r.id + ": the driver sits on the left").toBeGreaterThan(0.3));
  const bus = await kq(page, shuttleFacts);
  expect(bus.driver, "the shuttle's driver sits on the left").toBeGreaterThan(0.3);
  expect(bus.door, "its door is on the right").toBe("R");
  for (const s of bus.stops) {
    expect(s.door, s.id + ": the door's place is at the bus's door (m)").toBeLessThan(0.1);
    expect(s.near, s.id + ": the waiting place is on the door's side").toBeGreaterThan(1.25);
    expect(s.way, s.id + ": in the bus's way in or out").toEqual([]);
  }
});

/** Browser-side: the layers of every model with the marks on and off. */
function marks(models) {
  const F = window.KQ.Figures;
  const count = () =>
    models.map(function ([kind, style]) {
      let n = 0;
      const v = F.Vehicles.build(kind, undefined, { low: true, style });
      v.group.traverse((o) => (n += /^(decal|led)/.test(o.name) ? 1 : 0));
      return n;
    });
  const on = count();
  F.VehicleTraced.decals = false;
  const off = count();
  F.VehicleTraced.decals = true;
  return { on, off };
}

test("AC-10 one switch takes every maker's mark off; no piece of any model floats loose", async ({
  page,
}) => {
  await page.goto(BASE);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 150_000 }).toBe(true);
  const m = await kq(page, marks, [...MODELS, ["bike", "mobot"]]);
  m.on.forEach((n) => expect(n, "marks are layers of their own").toBeGreaterThan(0));
  expect(m.off).toEqual(m.on.map(() => 0));
  const loose = await kq(page, loosePieces);
  expect(loose.seen).toBeGreaterThan(100);
  expect(loose.out).toEqual([]);
});
