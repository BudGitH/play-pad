// Kampung Quest, PLAY-033 (the modelled environment and the two new towns). One booted page per region:
//   - every model packed by Blender is on the page and the towns are built from them; the art atlas has room;
//   - Gelam Bay: its places are clear of walls, the train runs between three stations, the bumboat goes round the bay;
//   - the Hijaz quarter: its places, and the fast train to Madinah and back (walk on, desert, walk off);
//   - no merged cell of the town loses triangles, whatever the shadow pass leaves out (js/world/shadow-cast.js);
//   - low tier: every new place stays at 400 draw calls or fewer, four ways, day and night.
// Feature record: features/kampung-quest-environment/. Run:
//   PW_PORT=5861 npx playwright test tests/kampung-quest-environment.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
/** Low tier (docs: 400 with shadows). */
const MAX_CALLS = 400;

/** Open one region and start playing. Args: browser; url; errors, a list this fills. Returns: the page. */
async function boot(browser, url, errors) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(url);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.setMinute(600));
  return page;
}

/** The places on the full map (the map is opened to fill its list, then closed again). */
async function mapPlaces(page) {
  await page.locator("#kqMap").click();
  await expect.poll(() => kq(page, () => window.__kq.map().open)).toBe(true);
  const list = await kq(page, () => window.__kq.map().places.map((p) => p.poi || p.id));
  await page.keyboard.press("Escape");
  await expect.poll(() => kq(page, () => window.__kq.map().open)).toBe(false);
  return list;
}

/** Page side: the standing points of these places that are inside something solid. */
function blockedPlaces(ids) {
  const w = window.KQ.Game.S.world;
  const hit = (n) => window.KQ.Game.Collide.blockedAt(w.colliders, n.x, n.z, 0.33);
  const pois = Object.assign({}, ...["makkah", "madinah"].map((c) => w.poisOf?.(c)), w.pois);
  return ids.filter((id) => {
    const p = pois[id];
    return !p || hit(p.pos || p);
  });
}

/**
 * Page side: the merged cells of the town after a drawn frame. A builder that forgets to say how many of its triangles
 * throw a shadow used to lose them all: `holes` = cells with many corners that no triangle uses; `cut` = cells left with the
 * short draw range of the shadow pass, or without their shadow.
 */
function mergedCells() {
  const G = window.KQ.Game;
  window.__kq.step(100);
  const out = { cells: 0, holes: [], cut: [] };
  const casts = new Map();
  G.S.scene.traverse((m) => m.isMesh && /^batch:/.test(m.name) && casts.set(m, m.castShadow));
  G.S.renderer.render(G.S.scene, G.S.camera);
  casts.forEach((cast, m) => {
    const index = m.geometry.index;
    if (!index) return;
    const used = new Uint8Array(m.geometry.attributes.position.count);
    index.array.forEach((i) => (used[i] = 1));
    out.cells += 1;
    // the pole of a cone or a ball has corners without a triangle: up to 1 in 100
    const idle = used.reduce((n, u) => n + !u, 0);
    if (idle > 0.02 * used.length) out.holes.push(m.name);
    if (m.geometry.drawRange.count !== Infinity || m.castShadow !== cast) out.cut.push(m.name);
  });
  return out;
}

/** Every triangle of the town is drawn, and the shadow pass leaves no mesh cut short. */
async function checkMergedCells(page) {
  const r = await kq(page, mergedCells);
  expect(r.cells).toBeGreaterThan(300);
  expect(r.holes, "cells that lost triangles").toEqual([]);
  expect(r.cut, "cells left as the shadow pass needs them").toEqual([]);
}

/** Page side: the worst low-tier frame (shadows included) at these places, day and night, four ways. */
function sweep(ids) {
  const k = window.__kq;
  const G = window.KQ.Game;
  const r = G.S.renderer;
  r.setPixelRatio(1);
  r.setSize(211, 98, false);
  G.Camera.resize(211, 98, 211 / 98);
  const worst = { calls: 0, where: "", least: Infinity, frames: 0 };
  const look = (id, minute, yaw) => {
    const at = k.state().pos;
    k.place(at.x, at.z, yaw);
    r.info.reset();
    r.render(G.S.scene, G.S.camera);
    worst.frames += 1;
    worst.least = Math.min(worst.least, r.info.render.calls);
    if (r.info.render.calls <= worst.calls) return;
    worst.calls = r.info.render.calls;
    worst.where = id + "@" + minute + " yaw " + yaw;
  };
  ids.forEach((id) =>
    [720, 1200].forEach((minute) => {
      k.setMinute(minute);
      k.teleport(id);
      [0, 1.57, 3.14, 4.71].forEach((yaw) => look(id, minute, yaw));
    }),
  );
  k.setMinute(600);
  return worst;
}

/** Page side: step game time until `name`'s ride reaches a phase (or the limit). Returns the ride's debug. */
function stepRide([name, phase, seconds]) {
  const ride = window.KQ.Game[name];
  for (let i = 0; i < seconds * 10 && ride.debug().phase !== phase; i += 1)
    window.__kq.step(100, true);
  return ride.debug();
}

/**
 * Every model of these sets (or single models, by name) stands somewhere in the region but for those made for
 * `elsewhere`, and every slot of the art atlas found room.
 */
async function modelsAreUsed(page, sets, elsewhere) {
  const r = await kq(
    page,
    (list) => {
      const { Env, EnvArt } = window.KQ.WorldParts;
      const names = list.flatMap((set) => Object.keys(window.KQ.EnvData[set]?.t || { [set]: 1 }));
      const every = Object.values(window.KQ.EnvData).flatMap((set) => Object.entries(set.t));
      const inside = new Set(); // models that are a part of a placed model (a shutter of a shophouse)
      const open = (n) => every.find(([k]) => k === n)[1].u?.forEach((u) => add(u[0]));
      const add = (n) => inside.has(n) || (inside.add(n) && open(n));
      every.filter(([n]) => Env.count(n)).forEach(([n]) => open(n));
      return {
        unused: names.filter((n) => !Env.count(n) && !inside.has(n)),
        n: names.length,
        art: EnvArt.fullness(),
      };
    },
    sets,
  );
  expect(r.n).toBeGreaterThan(20);
  expect(r.unused, "models that are loaded and never placed").toEqual(elsewhere);
  expect(r.art.overflow, "the art atlas has room: " + JSON.stringify(r.art)).toBe(false);
}

/** Take the train at the town centre's gates to Gelam Bay. */
async function rideMrtToBay(page) {
  await kq(page, () => window.__kq.place(176, -40.8, Math.PI, true));
  const offers = await kq(page, () => window.__kq.state().targets.map((t) => t.id));
  const gates = offers.filter((id) => /^mrt_(gate|to)_/.test(id));
  expect(gates.length, "one choice per other station: " + offers.join()).toBe(2);
  const bay = gates.find((id) => /bay/.test(id));
  expect(bay, gates.join()).toBeTruthy();
  await kq(page, (id) => window.KQ.Game.CentreActions.run(id), bay);
  const aboard = await kq(page, stepRide, ["Mrt", "riding", 60]);
  expect(aboard, JSON.stringify(aboard)).toMatchObject({ phase: "riding", to: "mrt_bay" });
  await kq(page, () => window.KQ.Game.HomeSeq.skip());
  const at = await kq(page, () => window.__kq.state().pos);
  expect(Math.abs(at.x - 254), "at the Gelam Bay gates: " + JSON.stringify(at)).toBeLessThan(3);
}

/** Sail once round the bay on the bumboat. */
async function rideBumboat(page) {
  await kq(page, () => window.__kq.teleport("bay_jetty"));
  const start = await kq(page, () => window.__kq.state().pos);
  expect(await kq(page, () => window.KQ.Game.BoatRide.ride())).toBe(true);
  const trip = await kq(page, () => {
    const far = { d: 0, land: 0 };
    const ride = window.KQ.Game.BoatRide;
    const from = ride.debug().boat;
    for (let i = 0; i < 2400 && ride.busy(); i += 1) {
      window.__kq.step(100, true);
      const b = ride.debug().boat;
      far.d = Math.max(far.d, Math.hypot(b.x - from.x, b.z - from.z));
    }
    return Object.assign(far, { busy: ride.busy(), pos: window.__kq.state().pos });
  });
  expect(trip.d, "it sails out on the water").toBeGreaterThan(20);
  expect(trip.busy, "the ride ends by itself").toBe(false);
  const back = Math.hypot(trip.pos.x - start.x, trip.pos.z - start.z);
  expect(back, "back on the jetty: " + JSON.stringify(trip.pos)).toBeLessThan(8);
}

/** Take the fast train from one holy city to the other. */
async function rideFastTrain(page, from, to) {
  await kq(page, (c) => window.__kq.teleport(c + "_station"), from);
  expect(await kq(page, () => window.KQ.Game.RailRide.ride())).toBe(true);
  const out = await kq(page, stepRide, ["RailRide", "leaving", 30]);
  expect(out).toMatchObject({ riding: true, phase: "leaving", from, to });
  const desert = await kq(page, stepRide, ["RailRide", "desert", 30]);
  expect(desert.phase, JSON.stringify(desert)).toBe("desert");
  const end = await kq(page, () => {
    const ride = window.KQ.Game.RailRide;
    for (let i = 0; i < 900 && ride.busy(); i += 1) window.__kq.step(100, true);
    const { pos } = window.__kq.state();
    const city = window.KQ.Holy.cityOf(pos.x);
    const { cx } = window.KQ.WorldParts.RAIL[city];
    const { visible } = window.KQ.Game.S.player.rig.root;
    return { busy: ride.busy(), city, pos, cx, visible };
  });
  expect(end, JSON.stringify(end)).toMatchObject({ busy: false, city: to, visible: true });
  expect(Math.abs(end.pos.x - end.cx), "in the station's hall").toBeLessThan(6);
  expect(end.pos.y).toBeLessThan(0.6);
}

/** The places can be stood at, and `listed` ones are on the full map. */
async function placesWork(page, stand, listed) {
  expect(await kq(page, blockedPlaces, stand)).toEqual([]);
  const onMap = await mapPlaces(page);
  listed.forEach((id) => expect(onMap, id).toContain(id));
}

/** The worst low-tier frame at these places is inside the budget. */
async function lowTierFits(page, ids, label) {
  const worst = await kq(page, sweep, ids);
  console.log("[PLAY-033] worst low-tier frame in " + label + ":", JSON.stringify(worst));
  expect(worst.frames, "four looks by day and by night at every place").toBe(ids.length * 8);
  expect(worst.least, "every frame drew a town").toBeGreaterThan(40);
  expect(worst.calls, worst.where).toBeLessThanOrEqual(MAX_CALLS);
}

const BAY = ["masjid_gelam", "gelam_street", "lorong_warna", "rumah_gelam", "bay_promenade"].concat(
  ["bay_jetty", "bay_garden"],
);
const HIJAZ = ["hijaz_square", "souq_hijaz", "zuqaq_rawashin", "masjid_hijaz", "bayt_hijaz"].concat(
  ["kiswah_workshop", "hijaz_garden", "dallah_circle", "makkah_station", "madinah_station"],
);
/** The model sets of Singapore, and what in them is made for the stalls and souq shops of the holy cities only. */
const SETS = ["mrt", "station", "street", "gelam", "town", "green", "play", "cook", "shops"];
const HOLY_ONLY = ["cook_tannour", "cook_spit", "cook_spit_meat", "cook_sand"].concat([
  "bins_dates",
  "bins_nuts",
  "bins_beads",
  "sacks_spice",
]);
const CARTS = ["stall_hijaz_tamees", "stall_hijaz_qahwa"];

test.describe.configure({ mode: "serial", timeout: 300_000 });

test.describe("Singapore (one shared page)", () => {
  let page;
  const errors = [];
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    page = await boot(browser, GAME, errors);
  });
  test.afterAll(() => page.close());

  test("every model is used and the art atlas has room", () =>
    modelsAreUsed(page, SETS, HOLY_ONLY));
  test("Gelam Bay: every place can be stood at and is on the map", () =>
    placesWork(page, BAY.concat("mrt_bay", "bus_bay", "bus_bay_n"), BAY.concat("mrt_bay")));
  test("the MRT has three stations: a train each way from the town, one to Gelam Bay", () =>
    rideMrtToBay(page));
  test("no merged cell loses triangles, and the shadow pass puts all back", () =>
    checkMergedCells(page));
  test("the bumboat takes the hero round the bay and back to the jetty", () => rideBumboat(page));
  test("low tier: every new place stays inside the draw-call budget", () =>
    lowTierFits(page, BAY.concat("mrt_bay", "bus_bay"), "Gelam Bay"));
  test("no console errors in Singapore", () => expect(errors).toEqual([]));
});

test.describe("Makkah and Madinah (one shared page)", () => {
  let page;
  const errors = [];
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    page = await boot(browser, GAME + "&region=haramain", errors);
  });
  test.afterAll(() => page.close());

  test("every model is used and the art atlas has room", () =>
    modelsAreUsed(page, ["haram", "madinah", "hijaz", ...HOLY_ONLY], []));
  test("the Hijaz quarter: every place can be stood at and is on the map", () =>
    placesWork(
      page,
      HIJAZ.concat(CARTS),
      HIJAZ.filter((id) => id !== "madinah_station"),
    ));
  test("no merged cell loses triangles, and the shadow pass puts all back", () =>
    checkMergedCells(page));
  test("the fast train to Madinah: through the desert, and the hero walks off", () =>
    rideFastTrain(page, "makkah", "madinah"));
  test("the fast train back to Makkah", () => rideFastTrain(page, "madinah", "makkah"));
  test("low tier: every new place stays inside the draw-call budget", () =>
    lowTierFits(page, HIJAZ, "the Hijaz quarter"));
  test("no console errors in Makkah and Madinah", () => expect(errors).toEqual([]));
});
