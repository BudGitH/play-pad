/* eslint-disable max-lines-per-function -- dev-only: the page function must be self-contained */
/* global KQ */
// Dev-only: pictures of the villagers on the game's rig. Usage: node tools/serve.mjs 5611 & then
//   PW_CHROMIUM_PATH=... node features/kampung-quest-villagers/tools/shots.mjs out.png <json>
// json: { ids: ["ling_kurung"], pose: "idle:0.3" | "T", yaw: [0.5], size, dist, at, high, face, cols, dani }
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { figureScripts, launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";

const BASE = "http://localhost:5611";
const [out, opt = "{}"] = process.argv.slice(2);
const b = await chromium.launch(launchArgs());
const page = await b.newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(BASE + "/games/kampung-quest/assets/audio/azan_license.txt");
await page.setContent(`<!doctype html><body>${figureScripts(BASE).join("")}</body>`, {
  waitUntil: "load",
});
const res = await page.evaluate(async (o) => {
  const F = KQ.Figures;
  const S = o.size || 300;
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(S, S);
  r.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdfe7f5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x998877, 0.75));
  const sun = new THREE.DirectionalLight(0xffffff, 0.55);
  sun.position.set(2, 3, 3);
  scene.add(sun);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.MeshLambertMaterial({ color: 0xcfd8e8 }),
  );
  floor.rotation.x = -Math.PI / 2;
  if (!o.nofloor) scene.add(floor);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
  const ids = o.ids === "all" ? Object.keys(F.VILLAGERS) : o.ids;
  const jobs = [];
  const poses = [].concat(o.pose || "idle:0.3");
  const faces = [].concat(o.face || "happy");
  for (const id of ids)
    for (const pose of poses)
      for (const f of faces)
        jobs.push(...[].concat(o.yaw || 0.5).map((yaw) => ({ id, pose, f, yaw })));
  const cols = o.cols || Math.min(6, jobs.length);
  const c = document.createElement("canvas");
  c.width = cols * S;
  c.height = Math.ceil(jobs.length / cols) * S;
  const ctx = c.getContext("2d");
  ctx.font = "13px sans-serif";
  const figs = {},
    info = {};
  // "boy" or "girl", then the wardrobe choice as json: 'girl {"wear":"dress","style":"braids"}'; ihram: true, cut: "trim"
  const hero = (id) => {
    const [, who, json] = /^(boy|girl)\s*(.*)$/.exec(id);
    const w = JSON.parse(json || "{}");
    const [H, W] = [KQ.Sim.Hero, who === "girl" ? KQ.Sim.Hero.GIRL : KQ.Sim.Wardrobe];
    const g = F.build("hero"),
      rig = g.userData.rig;
    const f = W.fill(w.wear ? w : Object.assign({}, W.DEFAULT, w));
    if (who === "girl") {
      F.dressHero(rig, w.ihram ? H.ihramSpec() : W.specFor(f), F.HERO_GIRL);
      F.setHeadPiece(rig, w.ihram ? H.ihramHead() : H.headFor({ gender: "girl", ...w }, f));
    } else {
      F.dressHero(rig, w.ihram || W.isDefault(f) ? null : W.specFor(f));
      F.setIhram(rig, Boolean(w.ihram), Boolean(w.tawaf));
      const own = w.ihram
        ? F.IHRAM_HEAD.none
        : W.isDefault(f) && W.headIsOwn(f)
          ? F.CAST.hero.head
          : W.headFor(f);
      F.setHeadPiece(rig, F.cutHead(own, w.cut));
    }
    F.mergeRig(g);
    info[id] = rig.villagerBody.geometry.index.count / 3;
    return g;
  };
  const make = async (id) => {
    if (figs[id]) return figs[id];
    const t = performance.now();
    if (id === "dani") {
      const g = F.build(F.CAST.hero),
        rig = g.userData.rig;
      F.dressHuman(rig, F.DANI, null);
      F.wearDani(rig);
      F.setHeadPiece(rig, F.DANI.head);
      F.mergeRig(g);
      await new Promise((ok) => setTimeout(ok, 700));
      return (figs[id] = g);
    }
    if (/^(boy|girl)\b/.test(id)) return (figs[id] = hero(id));
    const g = F.build(F.VILLAGERS[id] || F.CAST[id]);
    F.mergeRig(g);
    const m = g.userData.rig.villagerBody;
    info[id] = [m ? m.geometry.index.count / 3 : 0, Math.round(performance.now() - t)];
    return (figs[id] = g);
  };
  for (let k = 0; k < jobs.length; k += 1) {
    const { id, pose, f, yaw } = jobs[k];
    const g = await make(id),
      rig = g.userData.rig;
    scene.add(g);
    F.setExpression(rig, f);
    const [n, ph] = pose.split(":");
    if (n === "T") {
      F.pose(rig, "idle", 0, 1);
      F.POSE_PARTS.JOINTS.forEach((j) => rig[j].rotation.set(0, 0, 0));
      rig.armL.rotation.z = Math.PI / 2 - 0.1;
      rig.armR.rotation.z = -(Math.PI / 2 - 0.1);
    } else F.pose(rig, n, Number(ph || 0.3), 1);
    g.updateMatrixWorld(true);
    const at = o.at || [0, 0.7, 0],
      d = o.dist || 4.3;
    cam.position.set(
      at[0] + Math.sin(yaw) * d,
      at[1] + (o.high === undefined ? 0.35 : o.high),
      at[2] + Math.cos(yaw) * d,
    );
    cam.lookAt(...at);
    r.render(scene, cam);
    ctx.drawImage(r.domElement, (k % cols) * S, Math.floor(k / cols) * S);
    ctx.fillText(
      `${id} ${pose} ${f === "happy" ? "" : f}`,
      (k % cols) * S + 6,
      Math.floor(k / cols) * S + 15,
    );
    scene.remove(g);
  }
  return { url: c.toDataURL("image/png"), info };
}, JSON.parse(opt));
writeFileSync(out, Buffer.from(res.url.split(",")[1], "base64"));
console.log(JSON.stringify(res.info));
await b.close();
