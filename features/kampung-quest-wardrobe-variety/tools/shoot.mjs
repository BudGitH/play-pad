// Dev-only: contact sheets of the heroes in tailor looks, on a plain page with the real figure scripts.
// Usage: node tools/serve.mjs 5599 &  then
//   node features/kampung-quest-wardrobe-variety/tools/shoot.mjs <out.png> '<json>'
// json: { who: "boy"|"girl"|"dani", looks: [{ wear, tone, extras, hat, shoes, style, ... }], poses: ["idle"],
//   turns: [0, 2.6], per: looks a row, w, h: px of one picture }
import { chromium } from "@playwright/test";
import { figureScripts, launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";

const BASE = process.env.BASE || "http://localhost:5599";
const [, , out, text] = process.argv;
const job = Object.assign(
  { who: "boy", poses: ["idle"], turns: [0.45], w: 230, h: 330 },
  JSON.parse(text),
);

/** In the page: a renderer of W x H px and a lit scene with a floor. */
function stage(W, H) {
  const T = window.THREE;
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.setScissorTest(true);
  document.body.style.margin = "0";
  document.body.appendChild(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0xcfdbe8);
  scene.environment = window.KQ.Figures.makeEnv(renderer);
  scene.add(new T.HemisphereLight(0xffffff, 0x99a0aa, 0.55));
  const sun = new T.DirectionalLight(0xffffff, 1.2);
  sun.position.set(-1.5, 3, 3);
  scene.add(sun);
  const floor = new T.Mesh(
    new T.CircleGeometry(1.5, 40),
    new T.MeshStandardMaterial({ color: 0xa9b8a0 }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  return { renderer, scene };
}

/** In the page: dress a rig as one of the heroes in a wardrobe choice. */
function putOn(rig, who, look) {
  const F = window.KQ.Figures;
  const { Hero } = window.KQ.Sim;
  const rules = Hero.wardrobeFor(who);
  const f = rules.fill(look);
  const over = rules.specFor(f);
  if (who === "dani") {
    const own = rules.isDefault(f);
    const base = F.HUMAN_HEROES.dani;
    F.dressHuman(rig, base, own ? null : over);
    F.wearDani(rig, own ? null : rig.faceSpec);
    F.setHeadPiece(
      rig,
      own && rules.headIsOwn(f) ? base.head : F.humanHead(rules.headFor(f), base),
    );
  } else if (who === "girl") {
    const hero = { gender: "girl", style: look.style || "hijab", scarf: look.scarf || "rose" };
    F.dressHero(rig, over, F.HERO_GIRL);
    F.setHeadPiece(rig, Hero.headFor(hero, f));
  } else {
    F.dressHero(rig, over);
    F.setHeadPiece(rig, rules.headFor(f));
  }
  F.refreshRig(rig);
}

/** In the page: draw every look (row) in every pose and turn (columns). */
function draw(j) {
  const F = window.KQ.Figures;
  const cols = j.poses.length * j.turns.length;
  const per = Math.max(1, Math.floor(j.per || 6 / cols));
  const [W, H] = [cols * per * j.w, Math.ceil(j.looks.length / per) * j.h];
  const { renderer, scene } = window.stage(W, H);
  const cam = new window.THREE.PerspectiveCamera(24, j.w / j.h, 0.1, 20);
  cam.position.set(0, 1.07, 3.9);
  cam.lookAt(0, 0.72, 0);
  const g = F.build(F.CAST.hero);
  scene.add(g);
  const { rig } = g.userData;
  const views = j.poses.flatMap((pose) => j.turns.map((turn) => [pose, turn]));
  const info = j.looks.map(function (look, i) {
    window.putOn(rig, j.who, look);
    views.forEach(function ([pose, turn], c) {
      F.pose(rig, pose, 0.3, 1);
      g.rotation.y = turn;
      g.updateMatrixWorld(true);
      const at = [((i % per) * cols + c) * j.w, H - (Math.floor(i / per) + 1) * j.h, j.w, j.h];
      renderer.setViewport(...at);
      renderer.setScissor(...at);
      renderer.render(scene, cam);
    });
    const mesh = rig.villagerBody || rig.daniClothes;
    return [look.wear, mesh && mesh.geometry.index ? mesh.geometry.index.count / 3 : 0];
  });
  return { W, H, info };
}

const browser = await chromium.launch(launchArgs());
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("pageerror", e.message, e.stack.split("\n")[1]));
await page.goto(BASE + "/games/kampung-quest/assets/audio/azan_license.txt");
await page.setContent(
  "<!doctype html><html><body>" + figureScripts(BASE).join("") + "</body></html>",
  {
    waitUntil: "load",
  },
);
await page.addScriptTag({ content: `window.stage = ${stage}; window.putOn = ${putOn};` });
if (job.who === "dani") {
  await page.evaluate(() => {
    const F = window.KQ.Figures;
    window.putOn(F.build(F.CAST.hero).userData.rig, "dani", { wear: "own" });
  });
  await page.waitForTimeout(1500); // his painted skin is a picture that has to load
}
const r = await page.evaluate(draw, job);
await page.setViewportSize({ width: r.W, height: r.H });
await page.locator("canvas").last().screenshot({ path: out });
console.log(JSON.stringify(r.info));
await browser.close();
