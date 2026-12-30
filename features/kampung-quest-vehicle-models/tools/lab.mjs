// Dev-only: the game's own vehicles in a plain studio with the game's renderer settings (three.js, ACES, sRGB), one
// picture per sheet of views. Not CI. It loads only the data, sim and figures scripts, so it shows the models alone.
// Usage: node tools/serve.mjs 5599 &  then
//   node features/kampung-quest-vehicle-models/tools/lab.mjs <out-dir> <sheet>[,<sheet>...]
// NEAR="[[eye x,y,z,look x,y,z],...]" with the sheet "near-<vehicle>" takes close-ups.
// FLAT=1 leaves the shadows out.
// A sheet is "<vehicle>[-low][-lhd][-act]": e.g. seal, alphard-act (doors open, lamps on, wheels turned), colours-seal.
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { figureScripts, launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";

const [, , out, sheets] = process.argv;
const BASE = process.env.BASE || "http://localhost:5599";
const SCALE = Number(process.env.SCALE || 1);
mkdirSync(out, { recursive: true });

/** In the page: a renderer set up as the game's and a soft sky for reflections. */
function studio([w, h]) {
  const T = window.THREE;
  T.ColorManagement.legacyMode = false;
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(w, h);
  r.outputEncoding = T.sRGBEncoding;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  document.body.appendChild(r.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0xdfe5ec);
  const sky = new T.Scene();
  const geo = new T.SphereGeometry(20, 32, 16);
  const col = [];
  for (let i = 0; i < geo.attributes.position.count; i += 1) {
    const y = geo.attributes.position.getY(i) / 20;
    const c = new T.Color(y > 0 ? 0xbfd8f2 : 0x8a8f8a).lerp(
      new T.Color(y > 0 ? 0x4f8fd6 : 0x6d6f6a),
      Math.abs(y),
    );
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  sky.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
  scene.environment = new T.PMREMGenerator(r).fromScene(sky).texture;
  window.lab = { r, scene, w, h, cars: [] };
}

/** In the page: the sun, the sky light and the ground. */
function lights(flat) {
  const T = window.THREE;
  const { scene } = window.lab;
  const sun = new T.DirectionalLight(0xfff2dc, 1.7);
  sun.position.set(6, 11, 7);
  sun.castShadow = !flat;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
  sun.shadow.bias = -0.0006;
  scene.add(sun, new T.HemisphereLight(0xdceaff, 0x8c8474, 0.35));
  const floor = new T.Mesh(
    new T.PlaneGeometry(80, 80),
    new T.MeshStandardMaterial({ color: 0x8d9196, roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
}

/** In the page: one view of what is in the scene; [x, y, width, height] is its tile in pixels. */
function view([tile, eye, look, fov]) {
  const T = window.THREE;
  const { r, scene, h } = window.lab;
  const cam = new T.PerspectiveCamera(fov, tile[2] / tile[3], 0.05, 200);
  cam.position.fromArray(eye);
  cam.lookAt(...look);
  r.setScissorTest(true);
  r.setViewport(tile[0], h - tile[1] - tile[3], tile[2], tile[3]);
  r.setScissor(tile[0], h - tile[1] - tile[3], tile[2], tile[3]);
  r.info.reset();
  r.render(scene, cam);
  return { calls: r.info.render.calls, triangles: r.info.render.triangles };
}

/** In the page: put a vehicle into the scene; `act` moves everything that can move. */
function place([kind, color, opts, at, act]) {
  const F = window.KQ.Figures;
  const v = F.Vehicles.build(kind, color === null ? undefined : color, opts);
  v.group.position.set(at[0], 0, at[1]);
  v.group.rotation.y = at[2] || 0;
  if (act) {
    F.Vehicles.setOccupied(v, true);
    v.rig.doors.forEach((d) => d.open(1));
    if (v.rig.gates) ["gate0", "gate2"].forEach((k) => v.rig.gates(k, 1));
    v.rig.lights.setHead(true);
    v.rig.lights.setBrake(true);
    v.rig.lights.setIndicator("both");
    for (let i = 0; i < 40; i += 1) F.Vehicles.animate(v, 0.02, 0, 0.8);
    F.VehicleMoving.bend(v, 0.4);
  }
  window.lab.scene.add(v.group);
  window.lab.cars.push(v);
  return v.group.children.length;
}

/** In the page: empty the studio again. */
function clear() {
  window.lab.cars.forEach((v) => window.lab.scene.remove(v.group));
  window.lab.cars = [];
}

const KIND = {
  seal: ["car", { style: "sedan" }, 4.7],
  taxi: ["car", { style: "taxi" }, 4.7],
  alphard: ["car", { style: "mpv" }, 4.9],
  buzz: ["car", { style: "buzz" }, 4.7],
  dyna: ["lorry", {}, 4.6],
  bus: ["bus", {}, 11],
  vstrom: ["moto", {}, 1.6],
  bike: ["bike", {}, 1.3],
  mobot: ["bike", { style: "mobot" }, 1.15],
};
const [W, H] = [1400, 1000];

/** The six views of one vehicle: front and rear three-quarters, both sides, nose, tail. */
function views(size) {
  const d = size * 1.55 + 0.6;
  const y = size > 8 ? 1.3 : size < 2 ? 0.5 : 0.75;
  const at = (x, up, z) => [[x * d, up * d, z * d], [0, y, 0], 30];
  const list = [
    at(0.62, 0.3, 0.8),
    at(-0.62, 0.34, -0.8),
    at(1.02, 0.12, 0.02),
    at(-1.02, 0.12, 0.02),
    at(0.04, 0.12, 1.0),
    at(0.04, 0.16, -1.0),
  ];
  return list.map((v, i) => [[(i % 2) * (W / 2), Math.floor(i / 2) * (H / 3), W / 2, H / 3], ...v]);
}

/** Every colour of one vehicle, side by side. */
async function coloursSheet(page, of, low) {
  const [kind, opts, size] = KIND[of];
  const sets = await page.evaluate(
    ([k, s]) => window.KQ.VehicleColours.of(k, s),
    [kind, opts.style],
  );
  const cols = size > 8 ? 4 : 6;
  for (let i = 0; i < sets.length; i += 1) {
    const x = ((i % cols) - (cols - 1) / 2) * size * (size > 8 ? 0.45 : size < 2 ? 0.8 : 0.62);
    const at = [x, -Math.floor(i / cols) * size * 1.25, 0.5];
    const look = { ...opts, low, color2: sets[i][2] };
    await page.evaluate(place, [kind, sets[i][1], look, at, false]);
  }
  const rows = Math.ceil(sets.length / cols);
  const far = size * (size > 8 ? 2.6 : size < 2 ? 5 : 4.1);
  const mid = -size * 0.6 * (rows - 1);
  await page.evaluate(view, [[0, 0, W, H], [0, far * 0.62, mid + far], [0, 0, mid], 38]);
}

/** Close-ups of one vehicle: NEAR = [eye x, y, z, look x, y, z] each; PAINT = its colour, e.g. 0xeef0f1. */
async function nearSheet(page, of, low, act) {
  const [kind, opts] = KIND[of];
  const paint = process.env.PAINT ? Number(process.env.PAINT) : null;
  await page.evaluate(place, [kind, paint, { ...opts, low }, [0, 0, 0], act]);
  const eyes = JSON.parse(process.env.NEAR || "[[2.2,1.6,3.2,0.3,0.8,1.4]]");
  const n = Math.ceil(Math.sqrt(eyes.length));
  for (let i = 0; i < eyes.length; i += 1) {
    const tile = [(i % n) * (W / n), Math.floor(i / n) * (H / n), W / n, H / n];
    await page.evaluate(view, [tile, eyes[i].slice(0, 3), eyes[i].slice(3), 32]);
  }
}

/** The six views of one vehicle on one sheet; prints its draw calls and triangles. */
async function viewsSheet(page, name, look, act) {
  const [kind, opts, size] = KIND[name.split("-")[0]];
  await page.evaluate(place, [kind, null, { ...opts, ...look }, [0, 0, 0], act]);
  let info = null;
  for (const v of views(size)) info = await page.evaluate(view, v);
  console.log(name, JSON.stringify(info));
}

/** Take one sheet. */
async function shoot(page, name) {
  const parts = name.split("-");
  const [low, lhd, act] = ["low", "lhd", "act"].map((k) => parts.includes(k));
  await page.evaluate(clear);
  if (parts[0] === "colours") await coloursSheet(page, parts[1], low);
  else if (parts[0] === "near") await nearSheet(page, parts[1], low, act);
  else await viewsSheet(page, name, { low, lhd }, act);
  await page.locator("canvas").screenshot({ path: `${out}/${name}.png` });
}

const browser = await chromium.launch(launchArgs());
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
await page.goto(`${BASE}/features/_TEMPLATE/`, { waitUntil: "commit" }).catch(() => null);
await page.setContent(
  `<!doctype html><body style="margin:0">${figureScripts(BASE).join("")}</body>`,
  { waitUntil: "load" },
);
await page.evaluate(studio, [W, H]);
await page.evaluate(lights, Boolean(process.env.FLAT));
await page.evaluate(async () => {
  window.KQ.Figures.VehicleMats.decal(false);
  const { image } = window.KQ.Figures.VehicleMats.decal(false).map;
  await image.decode();
});
for (const name of sheets.split(",")) await shoot(page, name);
await browser.close();
