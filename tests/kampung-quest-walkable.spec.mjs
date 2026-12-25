// Kampung Quest, walkability hotfix (owner's phone: "I am stuck", "a bush near my entrance", "buses have no wheels",
// "my character looks weird"). Four guards:
//   1. NOT STUCK: every spot the game puts the hero on in both flats (bed, wardrobe, door, lift, kitchen ...) is on the
//      same floor as the flat's front door (a flood fill of the free floor for the hero's body circle), no pocket the
//      body could be put in is shut off, and the hero (girl, boy, Dani) walks the real input path (the camera-relative
//      stick) round every room, to the bed and back, from the street lobby up the lift and out again. Plus the safety
//      net: a hero shut in a closed pocket who keeps pushing for 3 s is lifted out (`Collide.escape`).
//   2. NO PLANTING at the entrances: nothing planted or standing in the street lift's 2.5 m x 4 m approach (both
//      cities) or in the flat door's approach inside the home.
//   3. WHEELS: every four-wheeler (bus, lorry, five cars, both quality tiers) shows its wheels from the side: the
//      first thing a ray from outside hits at each wheel's centre is the wheel.
//   4. THE HIJAB: every hijab style hugs the head (hood crown within 2.5 cm of the skull, drape inside the shoulders).
// Run: PW_PORT=5905 npx playwright test tests/kampung-quest-walkable.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

const TOOLS = fileURLToPath(new URL("./kampung-quest/walk-tools.js", import.meta.url));

async function boot(page, hero, region) {
  await page.addInitScript({ path: TOOLS });
  await page.goto(BASE + (hero ? "&hero=" + hero : "") + (region ? "&region=haramain" : ""));
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.step(200, true));
}

/** Browser-side: stand in the flat (instant lift trip) and return the home's origin and spots. */
function enterHome() {
  window.__kq.setMinute(10 * 60 + 30);
  window.__kq.goHome({ instant: true });
  window.__kq.step(400, true);
  const h = window.KQ.Game.Home.home();
  const inside = window.KQ.Game.Home.debug().inside;
  return { ox: h.origin.x, oz: h.origin.z, spots: JSON.parse(JSON.stringify(h.spots)), inside };
}

/** Browser-side: which spots share the front door's floor, and the free pockets (>= 0.2 m2) shut off from it. */
function reachFromDoor() {
  const G = window.KQ.Game;
  const T = window.__tools;
  const h = G.Home.home();
  const g = T.grid(h.colliders, 0.05);
  const { comp, sizes } = T.components(g);
  const door = T.compAt(g, comp, h.spots.flatIn);
  const where = {};
  ["flatIn", "flatDoorOut", "bedStand", "wardrobe", "sink", "leave", "lobby"].forEach(
    (k) => (where[k] = T.compAt(g, comp, h.spots[k]) === door),
  );
  where.kitchen = T.compAt(g, comp, h.spots.meal.kitchen) === door;
  const o = h.origin;
  const rooms = (x, z) =>
    (x > o.x + 2.7 && x < o.x + 13.3 && z > o.z - 10.1 && z < o.z - 0.2) ||
    (x > o.x - 6.4 && x < o.x + 21.9 && z > o.z + 0.2 && z < o.z + 1.85);
  const car = (x, z) => Math.abs(x - o.x) < 1.25 && z > o.z - 2.6 && z < o.z;
  const shut = new Set();
  for (let i = 0; i < g.nx; i += 1)
    for (let j = 0; j < g.nz; j += 1) {
      const id = comp[i * g.nz + j];
      const x = g.b.x0 + i * g.step;
      const z = g.b.z0 + j * g.step;
      if (id >= 0 && id !== door && rooms(x, z) && !car(x, z)) shut.add(id);
    }
  const pockets = [...shut]
    .map((id) => +(sizes[id] * g.step * g.step).toFixed(2))
    .filter((a) => a >= 0.2);
  return { where, pockets };
}

const ALL_REACHABLE = {
  flatIn: true,
  flatDoorOut: true,
  bedStand: true,
  wardrobe: true,
  sink: true,
  leave: true,
  lobby: true,
  kitchen: true,
};

/** Walk to `to` over the home's own colliders; the result as text for the failure message. */
async function walkTo(page, to) {
  const res = await kq(
    page,
    (t) => window.__tools.walk(t, window.KQ.Game.Home.home().colliders),
    to,
  );
  return res.ok ? "ok" : JSON.stringify(res);
}

/** The stops of the tour: every room of the flat and the corridor. */
function tour(home) {
  const s = home.spots;
  const at = (x, z) => ({ x: home.ox + x, z: home.oz + z });
  return [
    ["flat door", s.flatIn],
    ["bed side", s.bedStand],
    ["wardrobe", s.wardrobe],
    ["bedroom door", at(5.9, -3.9)],
    ["living room", at(8.6, -7.0)],
    ["kitchen", s.meal.kitchen],
    ["dining end", at(9.0, -4.4)],
    ["flat door again", s.flatIn],
    ["corridor east", at(18, 1.0)],
    ["lift lobby", s.lobby],
  ];
}

test.describe.configure({ timeout: 300_000 });

for (const city of [
  { name: "kampung", region: false },
  { name: "makkah", region: true },
]) {
  test(`${city.name}: every spot in the flat is on the front door's floor and no pocket can shut the hero in`, async ({
    page,
  }) => {
    await boot(page, "girl", city.region);
    expect((await kq(page, enterHome)).inside).toBe(true);
    const r = await kq(page, reachFromDoor);
    expect(r.where, "every spot reachable from the front door").toEqual(ALL_REACHABLE);
    expect(r.pockets, "no closed pocket big enough to stand in").toEqual([]);
  });

  test(`${city.name}: the girl walks every room, to the bed and back, and down the lift`, async ({
    page,
  }) => {
    await boot(page, "girl", city.region);
    const home = await kq(page, enterHome);
    for (const [name, to] of tour(home))
      expect(await walkTo(page, to), `walk to ${name}`).toBe("ok");
    expect(
      await kq(page, () => window.KQ.Game.S.player.unstuck || 0),
      "the safety net was not needed",
    ).toBe(0);
    await kq(page, () => window.__kq.homeAct("home_lift_down"));
    for (let i = 0; i < 200 && (await kq(page, () => window.__kq.home().scene)); i += 1)
      await kq(page, () => window.__kq.step(250, true));
    expect((await kq(page, () => window.__kq.home())).inside).toBe(false);
  });
}

test("kampung: the boy and Dani reach the bed side and the wardrobe from the flat door and come back", async ({
  page,
}) => {
  for (const hero of ["boy", "dani"]) {
    await boot(page, hero, false);
    const home = await kq(page, enterHome);
    for (const to of [home.spots.bedStand, home.spots.wardrobe, home.spots.flatIn])
      expect(await walkTo(page, to), `${hero} walks to ${JSON.stringify(to)}`).toBe("ok");
  }
});

/** Browser-side: push the stick for 5 s with `walls` round the hero's feet; where the hero ends up. */
function pushInside(walls) {
  const G = window.KQ.Game;
  const P = G.S.player;
  const start = { x: P.pos.x, z: P.pos.z };
  const cols = G.S.world.colliders;
  const boxes = walls(start).map(([a, b, c, d]) => ({
    minX: a,
    maxX: b,
    minZ: c,
    maxZ: d,
    kind: "prop",
  }));
  boxes.forEach((w) => cols.push(w));
  const real = G.Input.move;
  try {
    const yaw = G.Camera.state.yaw;
    // straight at +z whatever the camera yaw (the wall test) or forward (the pocket test)
    G.Input.move = () => ({ x: Math.sin(yaw), y: Math.cos(yaw), mag: 1, run: false });
    for (let i = 0; i < 100; i++) window.__kq.step(50, true);
  } finally {
    G.Input.move = real;
    boxes.forEach((w) => cols.splice(cols.indexOf(w), 1));
  }
  return {
    moved: Math.hypot(P.pos.x - start.x, P.pos.z - start.z),
    dz: P.pos.z - start.z,
    unstuck: P.unstuck || 0,
  };
}

test("a hero shut in a closed pocket who keeps pushing is lifted out after 3 s (safety net)", async ({
  page,
}) => {
  await boot(page, "girl", false);
  const r = await kq(
    page,
    `(${pushInside})((p) => [
      [p.x - 0.9, p.x - 0.7, p.z - 0.9, p.z + 0.9],
      [p.x + 0.7, p.x + 0.9, p.z - 0.9, p.z + 0.9],
      [p.x - 0.9, p.x + 0.9, p.z - 0.9, p.z - 0.7],
      [p.x - 0.9, p.x + 0.9, p.z + 0.7, p.z + 0.9],
    ])`,
  );
  expect(r.moved).toBeGreaterThan(1.2);
  expect(r.unstuck).toBeGreaterThanOrEqual(1);
});

test("leaning on a wall in the open does not move the hero (the safety net is only for closed pockets)", async ({
  page,
}) => {
  await boot(page, "girl", false);
  const r = await kq(page, `(${pushInside})((p) => [[p.x - 20, p.x + 20, p.z + 1, p.z + 1.3]])`);
  expect(r.unstuck).toBe(0);
  expect(r.dz).toBeLessThan(0.75);
});

/** Browser-side: what stands in the street lift's approach (2.5 m wide, 4 m deep) and which potted plants stand before the flat door (1.2 m to each side: the corridor has plants since PLAY-037). */
function entranceCheck() {
  const G = window.KQ.Game;
  const h = G.Home.home();
  const st = h.street;
  const door = st.stand.z - st.s * 0.95;
  const z0 = Math.min(door, door + st.s * 4);
  const z1 = Math.max(door, door + st.s * 4);
  const x0 = st.stand.x - 1.25;
  const x1 = st.stand.x + 1.25;
  const colliders = G.S.world.colliders
    .filter((c) => c.maxX > x0 && c.minX < x1 && c.maxZ > z0 + 0.15 && c.minZ < z1)
    .map((c) => c.kind);
  const planting = [];
  const m = new window.THREE.Matrix4();
  const v = new window.THREE.Vector3();
  G.S.scene.traverse((o) => {
    if (!o.isInstancedMesh || !/shrub|hedge|tuft|plant|bush|tree|flower/i.test(o.name || ""))
      return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld);
      if (v.x > x0 && v.x < x1 && v.z > z0 && v.z < z1) planting.push(o.name);
    }
  });
  h.build();
  const dx = h.origin.x + 8.6;
  const dz = h.origin.z;
  const plants = h.plants || [];
  const atDoor = plants.filter((p) => Math.abs(p.x - dx) < 1.2 && p.z > dz - 4 && p.z < dz + 1.9);
  return { colliders, planting, atDoor: atDoor.length, listed: Array.isArray(h.plants) };
}

test("entrances stay clear of planting: the street lift (both cities) and the flat door", async ({
  page,
}) => {
  for (const region of [false, true]) {
    await boot(page, "girl", region);
    const r = await kq(page, entranceCheck);
    expect(r.colliders, "nothing stands in the lift approach").toEqual([]);
    expect(r.planting, "no shrub, hedge or tuft in the lift approach").toEqual([]);
    expect(r.listed).toBe(true);
    expect(r.atDoor, "no potted plant at the flat door").toBe(0);
  }
});

/** Browser-side: for every four-wheeler and tier, how many wheels a ray from the side meets first. */
function wheelsFromTheSide() {
  const F = window.KQ.Figures;
  const T = window.THREE;
  const out = [];
  const kinds = [["bus"], ["lorry"]].concat(F.Vehicles.STYLES().map((s) => ["car", s]));
  const first = (v, from, dir) =>
    new T.Raycaster(from, dir)
      .intersectObject(v.group, true)
      .filter((h) => h.object.visible && h.object.name !== "blob")[0];
  [false, true].forEach((low) =>
    kinds.forEach(([kind, style]) => {
      const v = F.Vehicles.build(kind, 0xcc4444, { style, low });
      v.group.updateMatrixWorld(true);
      let seen = 0;
      let hidden = 0;
      v.wheels.forEach((w) => {
        const box = new T.Box3().setFromObject(w);
        const c = box.getCenter(new T.Vector3());
        const single = box.max.x - box.min.x <= 0.6;
        [1, -1].forEach((s) => {
          if (single && Math.sign(c.x || 1) !== s) return;
          const hit = first(v, new T.Vector3(s * 4, c.y, c.z), new T.Vector3(-s, 0, 0));
          if (hit && hit.object.name === "wheel") seen++;
          else hidden++;
        });
      });
      out.push({ kind, style: style || "", low, wheels: v.wheels.length, seen, hidden });
    }),
  );
  return out;
}

test("every four-wheeler shows its wheels from the side (bus, lorry, five cars; both tiers)", async ({
  page,
}) => {
  await boot(page, "girl", false);
  for (const v of await kq(page, wheelsFromTheSide)) {
    expect(v.wheels, `${v.kind} ${v.style} has wheel meshes`).toBeGreaterThanOrEqual(2);
    expect(v.hidden, `${v.kind} ${v.style} low=${v.low}: a wheel is hidden from the side`).toBe(0);
    expect(v.seen).toBeGreaterThanOrEqual(4);
  }
});

/** Browser-side: the size of each hijab style's hood and drape (head units; the head is 0.19 tall, 0.105 wide). */
function hijabSizes() {
  const F = window.KQ.Figures;
  const styles = [
    "hijab",
    "hijab_sport",
    "hijab_flower",
    "hijab_bawal",
    "hijab_instant",
    "hijab_shawl",
  ];
  return styles.map((type) => {
    const hd = { type, colour: "#2f8f8f", accent: "#ffffff" };
    const hood = F.headPieceGeometry(hd);
    hood.computeBoundingBox();
    const p = hood.attributes.position;
    let brow = 0;
    let face = 0;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const r = Math.hypot(p.getX(i), p.getZ(i));
      if (Math.abs(y - 0.1) < 0.02) brow = Math.max(brow, r);
      if (y > 0.03 && y < 0.14 && Math.abs(Math.atan2(p.getX(i), p.getZ(i))) < 0.5)
        face = Math.max(face, r);
    }
    const drape = F.headDrapeGeometry(hd);
    drape.computeBoundingBox();
    const b = drape.boundingBox;
    return {
      type,
      crown: hood.boundingBox.max.y,
      brow,
      face,
      drapeWidth: (b.max.x - b.min.x) * 1.38,
    };
  });
}

test("every hijab style fits the head: hood close to the skull, the face open to the chin, the drape no wider than the shoulders", async ({
  page,
}) => {
  await boot(page, "girl", false);
  for (const h of await kq(page, hijabSizes)) {
    expect(h.crown, `${h.type} crown`).toBeLessThan(0.19 + 0.025);
    expect(h.brow, `${h.type} brow reach`).toBeLessThan(0.105 + 0.02);
    expect(h.face, `${h.type} face opening`).toBeLessThan(0.1);
    expect(h.drapeWidth, `${h.type} drape width`).toBeLessThan(0.345);
  }
});
