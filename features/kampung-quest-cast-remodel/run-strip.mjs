/* global KQ */
// Dev-only: a side-on strip of the girl hero's run cycle (8 phases), for before / after checks of poses.js.
// Usage: node tools/serve.mjs 5611 &  then  PW_CHROMIUM_PATH=... node features/kampung-quest-cast-remodel/run-strip.mjs out.png [pose]
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { figureScripts, launchArgs } from "../kampung-quest-playability/figures/audit-lib.mjs";

const BASE = "http://localhost:5611";
const out = process.argv[2] || "run-strip.png";
const pose = process.argv[3] || "run";
const b = await chromium.launch(launchArgs());
const page = await b.newPage();
await page.goto(BASE + "/games/kampung-quest/assets/audio/azan_license.txt");
await page.setContent(`<!doctype html><body>${figureScripts(BASE).join("")}</body>`, {
  waitUntil: "load",
});
const url = await page.evaluate((poseName) => {
  const F = KQ.Figures;
  const N = 8,
    S = 260;
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(S, S);
  r.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd5d9df);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x667788, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  sun.position.set(2, 3, 2);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(3.2, 0.8, 0);
  cam.lookAt(0, 0.68, 0);
  const g = F.build(F.HERO_GIRL);
  scene.add(g);
  const c = document.createElement("canvas");
  c.width = N * S;
  c.height = S;
  const ctx = c.getContext("2d");
  for (let k = 0; k < N; k++) {
    F.pose(g.userData.rig, poseName, k / N, 1);
    if (F.refreshRig) F.refreshRig(g.userData.rig);
    g.updateMatrixWorld(true);
    r.render(scene, cam);
    ctx.drawImage(r.domElement, k * S, 0);
  }
  return c.toDataURL("image/png");
}, pose);
writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
await b.close();
