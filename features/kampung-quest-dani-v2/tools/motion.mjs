/* eslint-disable max-lines-per-function -- dev-only: the page function must be self-contained */
/* global KQ */
// Dev-only: Dani v2 in motion. Writes JPEG frames (three views side by side) for ffmpeg, and prints how far the
// skinned feet sink below the ground through the walk and run cycles.
// Usage: PW_CHROMIUM_PATH=... node features/kampung-quest-dani-v2/tools/motion.mjs <frames-dir|probe> [part/parts]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { figureScripts, launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";

const BASE = "http://localhost:5611";
const dir = process.argv[2];
const [part, parts] = (process.argv[3] || "0/1").split("/").map(Number);
if (dir !== "probe") mkdirSync(dir, { recursive: true });
const b = await chromium.launch(launchArgs());
const page = await b.newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(BASE + "/games/kampung-quest/assets/audio/azan_license.txt");
await page.setContent(`<!doctype html><body>${figureScripts(BASE).join("")}</body>`, {
  waitUntil: "load",
});
await page.evaluate(async () => {
  const F = KQ.Figures;
  const [W, H] = [420, 520];
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H);
  r.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd5d9df);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x998877, 0.75));
  const sun = new THREE.DirectionalLight(0xffffff, 0.55);
  sun.position.set(2, 3, 3);
  scene.add(sun);
  const grid = new THREE.GridHelper(8, 40, 0xb5b9bf, 0xb5b9bf);
  scene.add(grid);
  const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 50);
  const g = F.build(F.CAST.hero);
  const rig = g.userData.rig;
  F.dressHuman(rig, F.DANI, null);
  F.wearDani(rig);
  F.setHeadPiece(rig, { type: "human_bald", colour: "#efbd96" });
  scene.add(g);
  await new Promise((ok) => setTimeout(ok, 600));
  const c = document.createElement("canvas");
  c.width = W * 3;
  c.height = H;
  const ctx = c.getContext("2d");
  const S = Math.sin;
  const bend = {
    Elbows: (k) => ({ foreL: [-2 * k, 0, 0], foreR: [-2 * k, 0, 0] }),
    Shoulders: (k) => ({ armL: [0, 0, 1.5 * k], armR: [0, 0, -1.5 * k] }),
    Knees: (k) => ({ kneeL: [2 * k, 0, 0] }),
    Hips: (k) => ({ legL: [-1.5 * k, 0, 0], kneeL: [1.4 * k, 0, 0] }),
    Waist: (k) => ({ torso: [1.1 * k, 0, 0] }),
    Head: (k) => ({ head: [0.25 * k, 0.7 * S(k * 6.283), 0] }),
    Ankles: (k) => ({ footL: [0.6 * S(k * 6.283), 0, 0], footR: [-0.6 * S(k * 6.283), 0, 0] }),
  };
  const draw = (label) => {
    g.updateMatrixWorld(true);
    [0, 0.75, Math.PI / 2].forEach((yaw, i) => {
      cam.position.set(S(yaw) * 4.4, 0.95, Math.cos(yaw) * 4.4);
      cam.lookAt(0, 0.7, 0);
      r.render(scene, cam);
      ctx.drawImage(r.domElement, i * W, 0);
    });
    ctx.font = "bold 26px sans-serif";
    ctx.fillStyle = "#223";
    ctx.fillText(label, 16, 36);
    return c.toDataURL("image/jpeg", 0.93);
  };
  window.kqFrame = (n) => {
    const names = Object.keys(bend);
    const per = 24;
    if (n < names.length * per) {
      const k = 0.5 - 0.5 * Math.cos(((n % per) / per) * 6.283);
      F.POSE_PARTS.JOINTS.concat("footL", "footR").forEach((j) => rig[j].rotation.set(0, 0, 0));
      rig.root.position.set(0, 0, 0);
      const set = bend[names[Math.floor(n / per)]](k);
      Object.keys(set).forEach((j) => rig[j].rotation.set(...set[j]));
      return draw(names[Math.floor(n / per)]);
    }
    const m = n - names.length * per;
    if (m >= 168) return null;
    const run = m >= 96;
    const t = m / 24;
    const [pose, rate, speed] = run ? ["run", 1.6, 2.2] : ["walk", 1, 0.75];
    grid.position.z = -((t * speed) % 0.2);
    F.pose(rig, pose, (t * rate) % 1, 1);
    return draw(run ? "Run" : "Walk");
  };
  const probe = (pose) => {
    const pos = rig.daniBody.geometry.attributes.position;
    const p = new THREE.Vector3();
    const lows = [];
    for (let k = 0; k < 24; k += 1) {
      F.pose(rig, pose, k / 24, 1);
      g.updateMatrixWorld(true);
      rig.daniBody.skeleton.update();
      let low = 9;
      for (let i = 0; i < pos.count; i += 1) {
        if (pos.getY(i) > 0.12) continue;
        p.fromBufferAttribute(pos, i); // r147 reads the rest point from the target
        low = Math.min(low, rig.daniBody.boneTransform(i, p).y);
      }
      lows.push(Math.round(low * 1000));
    }
    return pose + " lowest point per phase (mm): " + lows.join(" ");
  };
  window.kqProbe = () => ["idle", "walk", "run"].map(probe).join("\n");
});
if (dir === "probe") console.log(await page.evaluate(() => window.kqProbe()));
for (let n = part; dir !== "probe"; n += parts) {
  const url = await page.evaluate((k) => window.kqFrame(k), n);
  if (!url) break;
  writeFileSync(
    `${dir}/f${String(n).padStart(4, "0")}.jpg`,
    Buffer.from(url.split(",")[1], "base64"),
  );
}
await b.close();
