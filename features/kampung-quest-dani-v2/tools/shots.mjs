/* eslint-disable max-lines-per-function -- dev-only: the page function must be self-contained */
/* global KQ */
// Dev-only: pictures of Dani v2 on the game's rig. Usage: node tools/serve.mjs 5611 & then
//   PW_CHROMIUM_PATH=... node features/kampung-quest-dani-v2/tools/shots.mjs out.png <joints|poses|name,name:phase,...> [yaw] [size]
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { figureScripts, launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";

const BASE = "http://localhost:5611";
const [out, what = "joints", yaw = "0.6", size = "300"] = process.argv.slice(2);
const b = await chromium.launch(launchArgs());
const page = await b.newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(BASE + "/games/kampung-quest/assets/audio/azan_license.txt");
await page.setContent(`<!doctype html><body>${figureScripts(BASE).join("")}</body>`, {
  waitUntil: "load",
});
const url = await page.evaluate(
  async ({ what, yaw, S }) => {
    const F = KQ.Figures;
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(S, S);
    r.outputEncoding = THREE.sRGBEncoding;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd5d9df);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x998877, 0.75));
    const sun = new THREE.DirectionalLight(0xffffff, 0.55);
    sun.position.set(2, 3, 3);
    scene.add(sun);
    scene.add(new THREE.GridHelper(2, 10, 0x888888, 0xb5b9bf));
    const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
    const g = F.build(F.CAST.hero);
    const rig = g.userData.rig;
    F.dressHuman(rig, F.DANI, null);
    F.wearDani(rig);
    F.setHeadPiece(
      rig,
      what === "joints" ? { type: "human_bald", colour: "#efbd96" } : F.DANI.head,
    );
    scene.add(g);
    await new Promise((ok) => setTimeout(ok, 600));
    const hat = (id) =>
      /^human/.test(id)
        ? { type: id, colour: "#1c1410" }
        : KQ.Sim.Wardrobe.headFor({ wear: "classic", hat: id, hair: "crop" });
    const HAIR = [
      ...["crop", "buzz", "side", "curly", "spiky", "fringe", "slick", "bald"].map(
        (h) => "human_" + h,
      ),
      ...["songkok", "kopiah", "kufi", "cap", "sunhat"],
    ];
    const BENDS = [
      ["rest", {}],
      ["T-pose", { armL: [0, 0, 1.45], armR: [0, 0, -1.45] }],
      ["elbows 100", { foreL: [-1.75, 0, 0], foreR: [-1.75, 0, 0] }],
      ["arms forward", { armL: [-1.57, 0, 0], armR: [-1.57, 0, 0] }],
      ["arms up", { armL: [-2.9, 0, 0.1], armR: [-2.9, 0, -0.1] }],
      ["hip 90", { legL: [-1.57, 0, 0], legR: [-1.57, 0, 0] }],
      [
        "sit",
        { legL: [-1.57, 0, 0], legR: [-1.57, 0, 0], kneeL: [1.57, 0, 0], kneeR: [1.57, 0, 0] },
      ],
      ["knees 130", { kneeL: [2.27, 0, 0], kneeR: [2.27, 0, 0] }],
      ["bow", { torso: [1.4, 0, 0] }],
      ["head", { head: [0.5, 0.7, 0] }],
      ["ankles", { footL: [0.6, 0, 0], footR: [-0.5, 0, 0] }],
    ];
    const list =
      what === "joints"
        ? BENDS
        : (what === "poses" ? F.POSE_NAMES.concat("jump") : what.split(",")).map((n) => [n]);
    if (what === "faces")
      list.splice(0, 9, ...F.EXPRESSIONS.concat("blink").map((n) => ["face " + n]));
    if (what === "hair") list.splice(0, 9, ...HAIR.map((n) => ["hair " + n]));
    const cols = Math.min(6, list.length);
    const c = document.createElement("canvas");
    c.width = cols * S;
    c.height = Math.ceil(list.length / cols) * S;
    const ctx = c.getContext("2d");
    ctx.font = "15px sans-serif";
    list.forEach(([label, bends], k) => {
      if (bends) {
        F.POSE_PARTS.JOINTS.concat("footL", "footR").forEach((j) => rig[j].rotation.set(0, 0, 0));
        rig.root.position.y = 0;
        Object.keys(bends).forEach((j) => rig[j].rotation.set(...bends[j]));
      } else {
        const [n, ph] = label.split(":");
        const [kind, id] = label.split(" ");
        if (kind === "face") F.setExpression(rig, id);
        if (kind === "hair") F.setHeadPiece(rig, hat(id));
        F.pose(rig, id ? "idle" : n, Number(ph || 0.3), 1);
      }
      g.updateMatrixWorld(true);
      cam.position.set(Math.sin(yaw) * 4.3, 1.1, Math.cos(yaw) * 4.3);
      cam.lookAt(0, 0.7, 0);
      if (what === "faces" || what === "hair") {
        cam.position.set(Math.sin(yaw) * 2.2, 1.35, Math.cos(yaw) * 2.2);
        cam.lookAt(0, 1.13, 0);
      }
      r.render(scene, cam);
      ctx.drawImage(r.domElement, (k % cols) * S, Math.floor(k / cols) * S);
      ctx.fillText(label, (k % cols) * S + 8, Math.floor(k / cols) * S + 18);
    });
    return c.toDataURL("image/png");
  },
  { what, yaw: Number(yaw), S: Number(size) },
);
writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
await b.close();
