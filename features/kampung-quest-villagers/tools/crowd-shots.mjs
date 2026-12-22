/* global KQ */
// Dev-only: a picture of crowd people drawn by the real crowd renderer. Usage: node tools/serve.mjs 5611 & then
//   PW_CHROMIUM_PATH=... node features/kampung-quest-villagers/tools/crowd-shots.mjs out.png <json>
// json: { list: "kampung" | "holy" | "bodies", poses: ["idle"], cols, w, h, yaw, zoom, prop, n }
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { figureScripts, launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";

const BASE = "http://localhost:5611";
const [out, opt = "{}"] = process.argv.slice(2);
const b = await chromium.launch(launchArgs());
const page = await b.newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
page.on("console", (m) => /error|warn/.test(m.type()) && console.log(m.text().slice(0, 900)));
await page.goto(BASE + "/games/kampung-quest/assets/audio/azan_license.txt");
await page.setContent(`<!doctype html><body>${figureScripts(BASE).join("")}</body>`, {
  waitUntil: "load",
});

/** Browser-side: the outfits to show. */
function pickOutfits(o) {
  const C = KQ.Sim.Crowd;
  const n = o.n || 24;
  const make = {
    kampung: (i) =>
      C.outfit("shot:" + i, ["adult", "adult", "elder", "kid", "teen", "student"][i % 6]),
    holy(i) {
      const seed = ["tawaf:", "pray:", "tawaf:tour3:", "street:"][i % 4] + i;
      const code = ["ihram", "thobe", "ihram", "mix"][i % 4];
      return C.PilgrimDress.dress(C.outfit(seed, "any"), seed, code);
    },
  }[o.list || "kampung"];
  window.outfits = Array.from({ length: n }, (_, i) => make(i));
}

/** Browser-side: one drawing of everyone in rows, a pose per row. */
function draw(o) {
  const F = KQ.Figures;
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(o.w || 1800, o.h || 1100);
  r.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdfe7f5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x998877, 0.75));
  const sun = new THREE.DirectionalLight(0xffffff, 0.55);
  sun.position.set(2, 3, 3);
  scene.add(sun);
  const kit = F.CrowdKit.create(scene, 200);
  const cols = o.cols || 12;
  const poses = o.poses || ["idle"];
  const gap = [o.gap || 0.95, 2.05];
  const rows = Math.ceil(window.outfits.length / cols);
  F.CrowdKit.begin(kit);
  window.outfits.forEach(function (f, i) {
    const row = Math.floor(i / cols);
    F.CrowdKit.add(kit, {
      ...{ x: ((i % cols) - (cols - 1) / 2) * gap[0], y: -row * gap[1], z: 0 },
      ...{ heading: (o.yaw || 0) + (o.spin ? i * o.spin : 0), scale: f.scale, girth: f.girth },
      ...{ pose: poses[i % poses.length], phase: (i * 0.17) % 1, kid: f.kid, outfit: f },
      prop: o.prop || null,
    });
  });
  F.CrowdKit.end(kit);
  const half = ((cols * gap[0]) / 2) * (o.zoom || 1);
  const tall = (half * (o.h || 1100)) / (o.w || 1800);
  const cam = new THREE.OrthographicCamera(-half, half, tall, -tall, 0.1, 50);
  const mid = o.mid === undefined ? 0.9 - ((rows - 1) * gap[1]) / 2 : o.mid;
  cam.position.set(0, mid + 2, 12);
  cam.lookAt(0, mid, 0);
  r.render(scene, cam);
  return { url: r.domElement.toDataURL("image/png"), info: r.info.render };
}

const o = JSON.parse(opt);
await page.evaluate(pickOutfits, o);
const res = await page.evaluate(draw, o);
writeFileSync(out, Buffer.from(res.url.split(",")[1], "base64"));
console.log(JSON.stringify(res.info));
await b.close();
