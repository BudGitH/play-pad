// Kampung Quest, Pudina the block hero (AC-H1..H6, features/kampung-quest-new-rides/requirements.md): he can be picked at
// the start and in the wardrobe, has no clothes to choose, is saved, and moves as a hard toy: every piece keeps its
// shape and its joint, no piece goes into another, his soles stay on the ground, and his hooks reach the bars of every
// vehicle. The measuring is tests/kq-block-probe.mjs (it does not use the shapes the game itself steers by).
// Pure rules: tests/kampung-quest/hero-gender.test.mjs. Seats and beds: tests/kampung-quest-seating.spec.mjs.
// Run: npx playwright test tests/kampung-quest-block-hero.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { installBlockProbe } from "./kq-block-probe.mjs";
import { installSeatProbe } from "./kq-seating-probe.mjs";
import { installVehicleFitProbe } from "./kq-vehicle-fit-probe.mjs";

const URL = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
/** Deepest one solid piece may be in another (mm): the lap against the body of a toy that sits. */
const CLIP = 14;
/** How far his soles may be off the ground when they carry him (m). */
const SOLE = 0.004;
/** How far the middle of a hook may be from the bar it holds (m): the bar then still lies in the hook, 9 cm across. */
const HOLD = 0.042;
/** Poses in which something else than his feet or shins carries him, or he flies between two steps (the runs). */
const CARRIED =
  /^(run|panic_run|jump|lie|drive|pedal|ride\w*|sit|sit_doa|sittalk|sitphone|eat|sew|swing|seesaw|spin_sit|slide|climb|spring)$/;

const kq = (page, fn, arg) => page.evaluate(fn, arg);
const card = (page, g) => page.locator(`#kqHeroPick .kq-hero-card[data-hero="${g}"]`);

/** Collect console errors and uncaught exceptions. */
function watch(page) {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  return errors;
}

async function load(page, url = URL) {
  await page.goto(url);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
}

async function start(page) {
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.step(200));
}

const hero = (page) =>
  kq(page, () => {
    const P = window.KQ.Game.S.player;
    return { gender: P.gender, block: window.KQ.Figures.isBlock(P.rig) };
  });

test.describe.configure({ timeout: 240_000 });

for (const [name, view] of Object.entries({
  "phone landscape": { width: 844, height: 390 },
  "phone portrait": { width: 390, height: 844 },
  desktop: { width: 1280, height: 720 },
})) {
  test(`${name}: his card is on the picker, and Start plays him`, async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize(view);
    await load(page);
    await card(page, "block").scrollIntoViewIfNeeded();
    await expect(card(page, "block")).toHaveText("Pudina");
    await card(page, "block").click();
    await expect(card(page, "block")).toHaveAttribute("aria-checked", "true");
    const [box, go] = [
      await card(page, "block").boundingBox(),
      await page.locator("#kqStart").boundingBox(),
    ];
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
    expect(go.y + go.height, "Start is on the screen").toBeLessThanOrEqual(view.height);
    await start(page);
    expect(await hero(page)).toEqual({ gender: "block", block: true });
    expect(errors).toEqual([]);
  });
}

test("the wardrobe offers him, and for him nothing but the hero cards; he survives a reload", async ({
  page,
}) => {
  const errors = watch(page);
  await load(page, URL + "&hero=girl");
  await start(page);
  await kq(page, () => window.__kq.openWardrobe());
  await page.locator('.kq-wd-tab[data-tab="character"]').click();
  await page.locator('.kq-wd-gender[data-hero="block"]').click();
  expect((await hero(page)).block, "tried on at once").toBe(true);
  await expect(page.locator(".kq-wd-tab:visible")).toHaveCount(1);
  await expect(page.locator(".kq-wd-looks")).toBeHidden();
  await expect(page.locator(".kq-wd-gender")).toHaveCount(4);
  await page.locator('.kq-wd-gender[data-hero="girl"]').click();
  expect((await hero(page)).block, "and off again").toBe(false);
  expect(await page.locator(".kq-wd-tab:visible").count()).toBeGreaterThan(3);
  await page.locator('.kq-wd-gender[data-hero="block"]').click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await kq(page, () => window.KQ.Game.Loop.save());
  await load(page);
  await start(page);
  expect(await hero(page)).toEqual({ gender: "block", block: true });
  await kq(page, () => window.__kq.openWardrobe());
  await page.locator('.kq-wd-gender[data-hero="dani"]').click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(await hero(page)).toEqual({ gender: "dani", block: false });
  expect(errors).toEqual([]);
});

test("hard body: in every pose no piece enters another, keeps its shape and joint, and his soles stand", async ({
  page,
}) => {
  await load(page);
  await kq(page, installBlockProbe);
  const bad = await kq(page, (o) => window.__bp.sweep(o), {
    clip: CLIP,
    sole: SOLE,
    carried: CARRIED.source,
  });
  expect(bad).toEqual([]);
});

test("fades between poses are clean too: walk, stop, wave, pray, sit", async ({ page }) => {
  await load(page);
  await kq(page, installBlockProbe);
  const bad = await kq(
    page,
    (CLIP) => {
      const F = window.KQ.Figures;
      const { rig } = window.__bp.build();
      const run = "idle walk run idle wave takbir qiyam ruku itidal sujud julus idle sit".split(
        " ",
      );
      const out = [];
      run.forEach(function (name) {
        for (let i = 0; i < 8; i += 1) {
          F.pose(rig, name, i / 16, 0.35); // as the animator fades: a share of the way each frame
          window.__bp
            .clips(rig)
            .forEach(
              (c) => c.mm > CLIP + 4 && out.push(`into ${name} ${i}: ${c.pair} ${c.mm.toFixed(1)}`),
            );
        }
      });
      return out;
    },
    CLIP,
  );
  expect(bad).toEqual([]);
});

test("in ruku he bows on straight legs, hands at the knees, and does not look as if he lay down", async ({
  page,
}) => {
  await load(page);
  await kq(page, installBlockProbe);
  const r = await kq(page, () => {
    const { rig } = window.__bp.build();
    window.KQ.Figures.pose(rig, "ruku", 0, 1);
    rig.root.updateMatrixWorld(true);
    const at = (k) => rig[k].getWorldPosition(new window.THREE.Vector3());
    const [hips, head, hand, knee] = ["torso", "head", "handR", "kneeR"].map(at);
    const rise = Math.atan2(head.y - hips.y, head.z - hips.z) * (180 / Math.PI);
    return { rise, knee: rig.kneeR.rotation.x, hand: (hand.y - knee.y) / rig.dims.scale };
  });
  expect(r.rise, "the back slopes up to the head (degrees)").toBeGreaterThan(18);
  expect(r.rise, "and it is a bow, not a nod").toBeLessThan(40);
  expect(r.knee, "straight legs").toBeCloseTo(0, 2);
  expect(Math.abs(r.hand), "the hooks are at the knees").toBeLessThan(0.15);
});

test("he rides and drives everything: both hooks round the bars", async ({ page }) => {
  const errors = watch(page);
  await load(page, URL + "&enter=0&hero=block");
  await start(page);
  const rides = await kq(page, () => {
    const G = window.KQ.Game;
    const out = {};
    const seen = {};
    G.Vehicles.debug().list.forEach(function ({ id, kind }) {
      const v = G.Vehicles.byId(id);
      const name = kind + ":" + v.mesh.style;
      if (seen[name]) return;
      seen[name] = true;
      const { x, z, heading } = v.sim;
      window.__kq.place(x + Math.cos(heading) * 1.6, z - Math.sin(heading) * 1.6, heading, true);
      G.Vehicles.press("vehicle:" + id);
      for (let i = 0; i < 50; i += 1) G.Loop.frame(1 / 30, true);
      const fit = kind === "bike" ? G.RideFit.debug() : G.DriveFit.debug();
      const gaps = kind === "bike" ? fit : [fit.L, fit.R];
      if (G.Vehicles.debug().mounted !== id) gaps.push(Infinity); // he did not get in
      out[name] = Math.max(...gaps.map(Math.abs));
      G.Vehicles.returnAll();
    });
    return out;
  });
  expect(Object.keys(rides).sort()).toEqual(
    expect.arrayContaining([
      ...["bike:bike", "bike:mobot", "car:buzz", "car:mpv", "car:sedan"],
      ...["bus:bus", "lorry:lorry", "moto:moto"],
    ]),
  );
  for (const [name, gap] of Object.entries(rides)) expect(gap, name).toBeLessThan(HOLD);
  expect(errors).toEqual([]);
});

/** In the page: ride the e-bike round one turn of the crank; how far each sole is from the drawn pedal (m, side view). */
function pedalling() {
  const G = window.KQ.Game;
  const T = window.THREE;
  const { id } = G.Vehicles.debug().list.find((v) => v.style === "mobot");
  const v = G.Vehicles.byId(id);
  const { x, z, heading } = v.sim;
  window.__kq.place(x + Math.cos(heading) * 1.6, z - Math.sin(heading) * 1.6, heading, true);
  G.Vehicles.press("vehicle:" + id);
  for (let i = 0; i < 50; i += 1) G.Loop.frame(1 / 30, true);
  const m = v.mesh;
  const P = G.S.player;
  /** Lowest and highest drawn point (a cut-out part shares its points with the rest: only its triangles count). */
  const span = function (o) {
    const p = new T.Vector3();
    const ys = [];
    o.traverse(function (mesh) {
      if (!mesh.isMesh) return;
      const { index, attributes } = mesh.geometry;
      for (let i = 0; i < (index || attributes.position).count; i += 1)
        ys.push(p.fromBufferAttribute(attributes.position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld).y); // prettier-ignore
    });
    return [ys.reduce((a, b) => Math.min(a, b)), ys.reduce((a, b) => Math.max(a, b))];
  };
  const gaps = [];
  for (let i = 0; i < 8; i += 1) {
    m.rolled = (i * Math.PI) / 4 / 0.55;
    m.rig.pedals(m.rolled * 0.55);
    G.Player.sync(P);
    P.anim.update(0.0001);
    P.group.updateMatrixWorld(true);
    m.group.updateMatrixWorld(true);
    m.treads.forEach(function ([tread], k) {
      gaps.push(span(P.rig["knee" + (k ? "R" : "L")])[0] - span(tread)[1]);
    });
  }
  G.Vehicles.press("vehicle:exit");
  for (let i = 0; i < 90; i += 1) G.Loop.frame(1 / 30, true);
  return { least: Math.min(...gaps), most: Math.max(...gaps) };
}

/** In the page: get on one animal of each kind; how high the hip block he sits on is over its back (m). */
function mounted() {
  const { Game: G } = window.KQ;
  const T = window.THREE;
  const K = window.__kq;
  const out = {};
  K.mounts().list.forEach(function (a) {
    if (a.kind in out) return;
    K.mountAct("mount:ride:" + a.id);
    K.step(1500);
    const { rig } = G.S.player;
    const from = rig.hips.getWorldPosition(new T.Vector3());
    const back = G.Mounts.byId(a.id).rig.mesh;
    const down = new T.Raycaster(from.clone().setY(from.y + 2), new T.Vector3(0, -1, 0));
    const hit = down.intersectObject(back, false)[0];
    rig.hips.updateWorldMatrix(true, false);
    const { position } = rig.hips.geometry.attributes;
    const v = new T.Vector3();
    let low = Infinity;
    for (let i = 0; i < position.count; i += 1)
      low = Math.min(low, v.fromBufferAttribute(position, i).applyMatrix4(rig.hips.matrixWorld).y);
    out[a.kind] = hit ? low - hit.point.y : Infinity;
    K.mountAct("mount:exit");
    K.step(2500);
  });
  return out;
}

test("his soles follow the e-bike's pedals, and he sits on the back of every animal", async ({
  page,
}) => {
  await load(page, URL + "&enter=0&hero=block");
  await start(page);
  const feet = await kq(page, pedalling);
  expect(feet.least, "a sole in or on its pedal (m)").toBeGreaterThan(-0.03);
  expect(feet.most, "a sole over its pedal (m)").toBeLessThan(0.06);
  const backs = await kq(page, mounted);
  await load(page, URL + "&enter=0&hero=block&region=haramain");
  await start(page);
  Object.assign(backs, await kq(page, mounted));
  expect(Object.keys(backs)).toEqual(expect.arrayContaining(["pony", "camel", "horse"]));
  for (const [kind, gap] of Object.entries(backs)) {
    expect(gap, `${kind}: over its back (m)`).toBeLessThan(0.02);
    expect(gap, `${kind}: in its back (m)`).toBeGreaterThan(-0.03);
  }
});

/** In the page: drive the first vehicle of [kind, style], straight and at full lock both ways; the fit in each. */
function cabin([kind, style]) {
  const G = window.KQ.Game;
  const { id } = G.Vehicles.debug().list.find((v) => v.kind === kind && v.style === style);
  const { x, z, heading } = G.Vehicles.byId(id).sim;
  const frames = (n) => {
    for (let i = 0; i < n; i += 1) G.Loop.frame(1 / 30, true);
  };
  const aside = kind === "bus" ? 2.4 : 1.6;
  window.__kq.place(x + Math.cos(heading) * aside, z - Math.sin(heading) * aside, heading, true);
  G.Vehicles.press("vehicle:" + id);
  frames(45);
  const out = { mounted: G.Vehicles.debug().mounted === id, fits: [] };
  [[], ["up", "right"], ["up", "left"]].forEach(function (keys) {
    ["up", "left", "right"].forEach((k) => window.__kq.input(k, keys.includes(k)));
    frames(keys.length ? 24 : 1);
    const { L, R } = G.DriveFit.debug();
    out.fits.push({ ...window.__vf.measure(2), short: Math.max(L, R) });
  });
  ["up", "left", "right"].forEach((k) => window.__kq.input(k, false));
  G.Vehicles.press("vehicle:exit");
  frames(90);
  const { root, dims } = G.S.player.rig;
  out.size = root.scale.x / dims.scale;
  return out;
}

/**
 * The most a part of him may be in a layer of the vehicle (m): the soft seat gives way, and at full lock the end of the
 * handlebar lies against the wrist of his one-piece arm. Nothing else does; his hooks hold.
 */
function gives(part, layer) {
  if (layer === "trim") return 0.035;
  return /^arm/.test(part) && layer === "fork" ? 0.055 : 0.005;
}

test("in every cabin his head keeps clear of the roof and nothing of him goes through the vehicle", async ({
  page,
}) => {
  await load(page, URL + "&enter=0&hero=block");
  await start(page);
  await kq(page, installSeatProbe);
  await kq(page, installVehicleFitProbe);
  const models = "car:sedan car:mpv car:buzz lorry:lorry bus:bus moto:moto";
  for (const model of models.split(" ").map((m) => m.split(":"))) {
    const r = await kq(page, cabin, model);
    expect(r.mounted, model[1]).toBe(true);
    expect(r.size, `${model[1]}: his own size again after it`).toBeCloseTo(1, 6);
    for (const fit of r.fits) {
      const deep = Object.entries(fit.parts)
        .filter(([part]) => !/^hand/.test(part))
        .filter(([part, w]) => w.deep > gives(part, w.layer))
        .map(([part, w]) => `${part} ${w.deep.toFixed(3)} m into ${w.layer} at ${w.at}`);
      expect(deep, model[1]).toEqual([]);
      expect(fit.short, `${model[1]}: hooks to the bar (m)`).toBeLessThan(HOLD);
      if (model[0] === "moto") expect(fit.headroom, "open sky").toBeNull();
      else expect(fit.headroom, `${model[1]}: head to roof (m)`).toBeGreaterThan(0.018);
    }
  }
});
