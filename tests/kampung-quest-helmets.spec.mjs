// Kampung Quest PLAY-031, helmets for the firefighter and the astronaut, as they are really drawn.
//   AC-1  a suit puts its helmet on; "No hat" and the other helmets work, and the choice is kept;
//   AC-2  each helmet is its own shape on every hero, whole, one draw, within the triangle budget;
//   AC-3  nothing of the head pokes through a space helmet, and the face stays in its window;
//   AC-4  a helmet is off in the prayer and in bed, under a rider's helmet too, and back afterwards;
//   AC-5  a helmet goes on over a hijab, which is still there; other hats stay closed.
// Rules: tests/kampung-quest/helmets.test.mjs.
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const HELMETS = ["helm_fire", "helm_dragon", "helm_space", "helm_cat"];

async function boot(page, hero) {
  await page.goto(BASE + "&hero=" + hero);
  await expect
    .poll(() => page.evaluate(() => window.__kq?.loaded), { timeout: 120_000 })
    .toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => page.evaluate(() => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await page.evaluate(install);
}

/** In the page: window.__hm = { wear(look, hero), size(pose), tris(), worn() }. */
function install() {
  const G = window.KQ.Game;
  const F = window.KQ.Figures;
  const P = G.S.player;
  const rig = () => P.rig;
  const wear = function (look, hero) {
    const h = { ...G.S.sim.hero, ...hero };
    const w = window.KQ.Sim.Looks.clean({ hero: h, wardrobe: look });
    G.Player.applyOutfit(P, G.S.sim.outfit, { ihram: false, cut: "none" }, w.wardrobe, w.hero || h);
  };
  /** What the head is drawn from: the kit's whole skin (standing), or Dani's head piece. */
  const headGeo = () => (rig().villager ? rig().villager.geo : rig().accessory.geometry);
  /** Width, height and depth of what is on the head in a pose (m; of the kit, all above the shoulders). */
  const size = function (pose) {
    F.pose(rig(), pose, 0.3, 1);
    const p = headGeo().attributes.position;
    const from = rig().villager ? 0.9 : -9;
    const lo = [9, 9, 9];
    const hi = [-9, -9, -9];
    for (let i = 0; i < p.count; i += 1) {
      const at = [p.getX(i), p.getY(i), p.getZ(i)];
      if (at[1] < from) continue;
      at.forEach(function (n, k) {
        lo[k] = Math.min(lo[k], n);
        hi[k] = Math.max(hi[k], n);
      });
    }
    return hi.map((n, k) => +(n - lo[k]).toFixed(4));
  };
  const broken = () =>
    headGeo().attributes.position.array.filter((n) => !Number.isFinite(n)).length;
  /** The triangles on screen: the merged skin and, for Dani, his clothes. */
  const tris = function () {
    let n = 0;
    rig().group.traverse(function (o) {
      if (!o.isMesh || !o.visible || !o.layers.test(G.S.camera.layers)) return;
      n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    });
    return n;
  };
  window.__hm = { wear, size, broken, tris, headGeo };
}

/** In the page: every helmet on this hero, standing, in the postures and in bed. */
function everyHelmet([ids, hero]) {
  const H = window.__hm;
  H.wear({ wear: "hoodie", hat: "none" }, hero);
  const bare = H.size("idle");
  const rows = ids.map(function (id) {
    H.wear({ wear: "hoodie", hat: id }, hero);
    const row = { id, on: H.size("idle"), broken: H.broken(), tris: H.tris() };
    for (const pose of ["ruku", "sujud", "julus", "lie", "sit"]) row[pose] = H.size(pose);
    row.back = H.size("idle");
    return row;
  });
  return { bare, rows };
}

/**
 * In the page, the boy's and the girl's kit: rays at a helmet. `through`: rays from the back and the sides that
 * meet hair, an ear or the hijab before the helmet; `hidden`: rays from the front at the eyes and the smile
 * that meet the helmet before the face.
 */
function lookAt([id, hero]) {
  const T = window.THREE;
  const F = window.KQ.Figures;
  const H = window.__hm;
  H.wear({ wear: "hoodie", hat: id }, hero);
  const geo = H.headGeo();
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const hues = F.helmetHues({ type: id, ...window.KQ.Sim.Catalog.helmetSpec(id, {}, {}) });
  const inner = ["helm_lining", "helm_ink"];
  const mine = Object.keys(hues).filter((k) => !inner.includes(k));
  const shell = mine.map((k) => F.lin(hues[k]));
  const c = geo.attributes.color;
  const ray = new T.Raycaster();
  /** Is the first thing on the way the helmet? null = nothing there. */
  const helmetFirst = function (from, dir) {
    ray.set(from, dir.normalize());
    const hit = ray.intersectObject(mesh)[0];
    if (!hit) return null;
    const near = (q) =>
      Math.abs(q.r - c.getX(hit.face.a)) +
        Math.abs(q.g - c.getY(hit.face.a)) +
        Math.abs(q.b - c.getZ(hit.face.a)) <
      0.02;
    return shell.some(near);
  };
  const mid = new T.Vector3(0, 1.1242, 0);
  const out = { through: 0, hidden: 0, rays: 0 };
  for (let a = 75; a <= 285; a += 7.5)
    for (let up = -0.2; up <= 0.3; up += 0.05) {
      const from = new T.Vector3(Math.sin((a * Math.PI) / 180), up, Math.cos((a * Math.PI) / 180));
      const first = helmetFirst(from.clone().add(mid), new T.Vector3(-from.x, 0, -from.z));
      out.rays += 1;
      if (first === false) out.through += 1;
    }
  for (let x = -0.1; x <= 0.101; x += 0.02)
    for (let y = -0.16; y <= -0.02; y += 0.02)
      if (helmetFirst(new T.Vector3(x, 1.1242 + y, 1), new T.Vector3(0, 0, -1))) out.hidden += 1;
  return out;
}

/** In the page: the heaviest look there is, a suit in braids with every helmet and every extra at once. */
function heaviest(ids) {
  const H = window.__hm;
  const extras = window.KQ.Sim.Catalog.EXTRAS.map((e) => e.id);
  const tris = ids.flatMap((hat) =>
    ["firefighter", "astronaut", "dungarees", "raincoat"].map(function (wear) {
      H.wear({ wear, hat, extras }, { gender: "girl", style: "braids" });
      return H.tris();
    }),
  );
  return Math.max(...tris);
}

const wardrobe = (page) => page.evaluate(() => window.__kq.wardrobe());
const tab = (page, id) => page.locator(`.kq-wd-tab[data-tab="${id}"]`).click();
const tile = (page, attr, id) => page.locator(`.kq-wd-tile[data-${attr}="${id}"]`);

async function openSheet(page) {
  await page.evaluate(() => window.__kq.openWardrobe());
  await expect.poll(async () => (await wardrobe(page)).open).toBe(true);
}

/** In the page: a ride on a scooter in some clothes: what is drawn before, during and after. */
function ride([who, look]) {
  const G = window.KQ.Game;
  const H = window.__hm;
  const { rig } = G.S.player;
  const frames = (n) => {
    for (let i = 0; i < n; i += 1) G.Loop.frame(1 / 30, true);
  };
  const rider = () => rig.head.children.find((o) => o.isMesh && o.rotation.x < -0.1);
  H.wear(look, { gender: who });
  const worn = H.tris();
  G.Vehicles.returnAll();
  const v = G.Vehicles.debug().list.find((x) => x.kind === "moto");
  window.__kq.place(v.x + Math.cos(v.heading) * 1.3, v.z - Math.sin(v.heading) * 1.3, 0);
  frames(3);
  G.Vehicles.press("vehicle:" + v.id);
  frames(30);
  const riding = { tris: H.tris(), wide: rider() && rider().scale.x };
  G.Vehicles.press("vehicle:exit");
  frames(40);
  return { worn, riding, after: H.tris(), left: Boolean(rider()) };
}

/** Each helmet on this hero: whole, its own shape, in budget, off to pray and to sleep, and back. */
async function wearsThemAll(page, hero, most) {
  const { bare, rows } = await page.evaluate(everyHelmet, [HELMETS, hero]);
  expect(new Set(rows.map((r) => r.on.join())).size, "all different").toBe(HELMETS.length);
  for (const r of rows) {
    const name = `${r.id} on ${hero.style || hero.gender}`;
    expect(r.broken, name + ": broken corners").toBe(0);
    expect(r.on[0], name + ": it is on").toBeGreaterThan(bare[0] + 0.01);
    for (const pose of ["ruku", "sujud", "julus", "lie"])
      expect(r[pose][0], `${name}: off in ${pose}, as wide as the bare head`).toBe(bare[0]);
    expect(r.sit, name + ": on when sitting").toEqual(r.on);
    expect(r.back, name + ": back again").toEqual(r.on);
    expect(r.tris, name + ": triangles").toBeLessThanOrEqual(most);
  }
}

/** Rays at each helmet on a kit hero: nothing through a space helmet, no helmet before the face. */
async function fitsTheHead(page, hero) {
  for (const id of HELMETS) {
    const r = await page.evaluate(lookAt, [id, hero]);
    const name = `${id} on ${hero.style || hero.gender}`;
    expect(r.hidden, name + ": rays at the face that meet the helmet").toBe(0);
    // the open helmets are the control: the same rays do meet the ears and the neck there
    if (/space|cat/.test(id)) expect(r.through, name + ": rays that meet the head").toBe(0);
    else expect(r.through, name + ": the rays can find a head").toBeGreaterThan(20);
  }
}

/** On a scooter the rider's helmet takes the place of the dress-up one. */
async function swapsToRide(page, who) {
  const r = await page.evaluate(ride, [who, { wear: "astronaut" }]);
  expect(r.riding.wide, "the rider's helmet, a head's size (m)").toBeLessThan(0.36);
  expect(r.riding.tris, "the space helmet is off").toBeLessThan(r.worn - 500);
  expect(r.left, "the rider's helmet stays behind").toBe(false);
  expect(r.after, "the space helmet is back").toBe(r.worn);
}

test.describe.configure({ timeout: 240_000 });

test("AC-2 AC-4 Dani in the four helmets, praying, asleep and on a scooter", async ({ page }) => {
  await boot(page, "dani");
  await wearsThemAll(page, { gender: "dani" }, 11_500);
  await swapsToRide(page, "dani");
  const cap = await page.evaluate(ride, ["dani", { wear: "hoodie", hat: "cap" }]);
  expect(cap.riding.wide, "over a cap the rider's helmet is no larger (m)").toBeLessThan(0.36);
  expect(cap.riding.tris, "the cap is off").toBeLessThan(cap.worn);
  expect(cap.after, "the cap is back").toBe(cap.worn);
});

test("AC-2 AC-3 AC-4 the boy in the four helmets, praying, asleep and on a scooter", async ({
  page,
}) => {
  await boot(page, "boy");
  await wearsThemAll(page, { gender: "boy" }, 9_700);
  await fitsTheHead(page, { gender: "boy" });
  await swapsToRide(page, "boy");
});

test("AC-1 to AC-5 the girl in the four helmets, over her hair and her hijab; the wardrobe keeps one", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await boot(page, "girl");
  const as = (style) => ({ gender: "girl", style });
  for (const style of ["braids", "hijab"]) await wearsThemAll(page, as(style), 9_700);
  for (const style of ["braids", "bun", "hijab", "hijab_shawl"]) await fitsTheHead(page, as(style));
  // one hero is on screen, still one draw (docs/DECISIONS.md, PLAY-031)
  expect(await page.evaluate(heaviest, HELMETS), "the heaviest look").toBeLessThanOrEqual(11_800);

  await openSheet(page);
  await tab(page, "hair");
  await tile(page, "style", "hijab").click();
  await tab(page, "outfit");
  await tile(page, "outfit", "astronaut").click();
  expect(
    await page.evaluate(() => window.KQ.Sim.Hero.GIRL.helmetOf(window.__kq.wardrobe().draft)),
  ).toBe("helm_space");
  await tab(page, "head");
  for (const id of HELMETS) await expect(tile(page, "hat", id)).toBeEnabled();
  await expect(tile(page, "hat", "cap")).toBeDisabled();
  await tile(page, "hat", "helm_cat").click();
  await expect(tile(page, "hat", "helm_cat")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".kq-wd .kq-note").first()).toContainText("Astronaut, Space cat");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await boot(page, "girl");
  const kept = await page.evaluate(() => window.__kq.state().wardrobe);
  expect(kept).toMatchObject({ wear: "astronaut", hat: "helm_cat" });
  expect(errors).toEqual([]);
});
