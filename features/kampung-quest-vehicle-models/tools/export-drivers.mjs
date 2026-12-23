// Dev-only: the real heroes in their driving and riding poses, as triangles, so that a new vehicle can be fitted
// round them in Blender (models/fit.py) before anything is packed into the game.
// Usage: node tools/serve.mjs 5599 &  then
//   node features/kampung-quest-vehicle-models/tools/export-drivers.mjs <out-dir> <dani|boy|girl>
// Poses come from models/poses.json, metres from the middle of the hip joints: `lean` back (degrees), the ankles
// and the grips of the left side (the right side mirrors them). They are solved with the game's own reach code.
// Frame: the hero's heading is +z, the middle of the hip joints is the origin, metres.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";

const [, , out, who] = process.argv;
const BASE = process.env.BASE || "http://localhost:5599";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchArgs());
const page = await browser.newPage({ viewport: { width: 480, height: 320 } });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto(`${BASE}/games/kampung-quest/index.html?still=1&autoq=0&q=low&enter=0&hero=${who}`);
await page.waitForFunction(() => window.__kq?.loaded, null, { timeout: 120_000 });
await page.locator("#kqStart").click();
await page.waitForFunction(() => window.__kq.ready, null, { timeout: 60_000 });

/** In the page: get on the first vehicle of a kind and let the pose settle. */
function mount(kind) {
  const G = window.KQ.Game;
  G.Vehicles.returnAll();
  const v = G.Vehicles.debug().list.find((x) => x.kind === kind);
  if (!v) return null;
  window.__kq.place(v.x + Math.cos(v.heading) * 1.3, v.z - Math.sin(v.heading) * 1.3, 0);
  for (let i = 0; i < 3; i += 1) G.Loop.frame(1 / 30, true);
  G.Vehicles.press("vehicle:" + v.id);
  if (G.Vehicles.entering()) G.Vehicles.finishScene();
  for (let i = 0; i < 45; i += 1) G.Loop.frame(1 / 30, true);
  return G.Vehicles.debug().mounted;
}

/** In the page: put the hero in a pose of poses.json; returns what the arms and legs could not reach (m). */
function pose(p) {
  const T = window.THREE;
  const P = window.KQ.Game.S.player;
  const R = P.rig;
  const { Reach } = window.KQ.Figures;
  const a = (p.lean * Math.PI) / 180;
  R.post = null;
  R.torso.rotation.set(-a, 0, 0);
  R.head.rotation.set(a * 0.7, 0, 0);
  P.group.updateMatrixWorld(true);
  const spot = (o) => o.getWorldPosition(new T.Vector3());
  const mid = spot(R.legL).add(spot(R.legR)).multiplyScalar(0.5);
  const turn = new T.Matrix4().makeRotationY(P.heading);
  const at = ([x, y, z], side) => new T.Vector3(x * side, y, z).applyMatrix4(turn).add(mid);
  const out = {};
  Reach.foot(R, "L", mid, 0);
  Reach.foot(R, "R", mid, 0);
  R._reachlegL.pole.set(p.knees || 0, 0.1, 1).normalize();
  R._reachlegR.pole.set(-(p.knees || 0), 0.1, 1).normalize();
  [1, -1].forEach((side) => {
    const n = side > 0 ? "L" : "R";
    out["foot" + n] = Reach.foot(R, n, at(p.feet, side), 1);
    out["hand" + n] = Reach.hand(R, n, at(p.hands, side), 1);
  });
  P.group.updateMatrixWorld(true);
  const s = R.dims.scale;
  return { short: out, arm: Reach.armLength(R), scale: s, group: P.group.scale.x };
}

/** In the page: a reader of a material's picture, (u, v) -> [r, g, b], or null without one. */
function textureReader(m) {
  const image = m.map && m.map.image;
  if (!image || !image.width) return null;
  const c = document.createElement("canvas");
  c.width = image.width;
  c.height = image.height;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(image, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const at = (q, n) => Math.min(n - 1, Math.max(0, Math.floor(q * n)));
  return (u, v) => {
    const i = at(m.map.flipY ? 1 - v : v, c.height) * c.width + at(u, c.width);
    return [0, 1, 2].map((k) => d[i * 4 + k] / 255);
  };
}

/** In the page: the colour of a vertex: material x picture x vertex colour. */
function vertexColour(m, read, at, i) {
  let c = m.color ? m.color.toArray() : [1, 1, 1];
  if (read && at.uv) {
    const pic = read(at.uv.getX(i), at.uv.getY(i));
    c = c.map((q, k) => q * pic[k]);
  }
  if (m.vertexColors && at.color)
    c = c.map((q, k) => q * at.color.array[i * at.color.itemSize + k]);
  return c.map((q) => +q.toFixed(3));
}

/** In the page: add the triangles a mesh draws, posed, to `out` (pos, col); `local` maps world to hip frame. */
function addMesh(o, local, out) {
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  if (o.isInstancedMesh || (m.transparent && m.opacity < 0.5)) return;
  const g = o.geometry;
  const at = g.attributes;
  const read = window.textureReader(m);
  const first = g.drawRange.start;
  const whole = (g.index ? g.index.count : at.position.count) - first;
  const n = Math.floor(Math.min(whole, g.drawRange.count) / 3) * 3; // whole triangles that are drawn
  const v = new window.THREE.Vector3();
  if (o.skeleton) o.skeleton.update();
  for (let t = 0; t < n; t += 1) {
    const i = g.index ? g.index.getX(first + t) : first + t;
    v.fromBufferAttribute(at.position, i);
    if (o.isSkinnedMesh) o.boneTransform(i, v);
    local(v.applyMatrix4(o.matrixWorld));
    out.pos.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4));
    if (t % 3 === 0) out.col.push(...window.vertexColour(m, read, at, i));
  }
}

/** In the page: read the posed hero as triangles with one colour each, and the main joints. */
function readHero() {
  const T = window.THREE;
  const P = window.KQ.Game.S.player;
  P.group.updateMatrixWorld(true);
  const R = P.rig;
  const spot = (o) => o.getWorldPosition(new T.Vector3());
  const mid = spot(R.legL).add(spot(R.legR)).multiplyScalar(0.5);
  const turn = new T.Matrix4().makeRotationY(-P.heading);
  const local = (v) => v.sub(mid).applyMatrix4(turn);
  const out = { pos: [], col: [], joints: {} };
  const shown = (o) => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  P.group.traverse((o) => {
    if (o.isMesh && o.geometry.attributes.position && shown(o)) window.addMesh(o, local, out);
  });
  const names = ["head", "handL", "handR", "footL", "footR", "kneeL", "kneeR", "armL", "armR"];
  names.forEach((k) => {
    if (R[k]) out.joints[k] = local(spot(R[k])).toArray();
  });
  return out;
}

await page.addScriptTag({ content: [textureReader, vertexColour, addMesh].join("\n") });
const poses = JSON.parse(readFileSync(new URL("../models/poses.json", import.meta.url), "utf8"));
const kinds = [...new Set(Object.values(poses).map((p) => p.kind))];
for (const kind of kinds) {
  await page.evaluate(mount, kind);
  for (const [name, p] of Object.entries(poses).filter(([, q]) => q.kind === kind)) {
    const got = await page.evaluate(pose, p);
    const data = await page.evaluate(readHero);
    writeFileSync(`${out}/${who}-${name}.json`, JSON.stringify(data));
    const ys = data.pos.filter((_, i) => i % 3 === 1);
    const span = [ys.reduce((a, b) => Math.min(a, b)), ys.reduce((a, b) => Math.max(a, b))];
    console.log(who, name, "y", span, data.pos.length / 9, JSON.stringify(got));
  }
  await page.evaluate(() => window.KQ.Game.Vehicles.press("vehicle:exit"));
}
await browser.close();
