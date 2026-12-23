// Dev-only: a hero in a helmet inside the real game: standing, driving, riding and in bed.
// Usage: node tools/serve.mjs 5599 &  then
//   node features/kampung-quest-helmets/tools/shoot-game.mjs <out-prefix> <dani|boy|girl> '<wardrobe json>' [scale]
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";

const [, , out, who, wear, scale] = process.argv;
const BASE = process.env.BASE || "http://localhost:5599";
const browser = await chromium.launch(launchArgs());
const page = await browser.newPage({
  viewport: { width: 760, height: 520 },
  deviceScaleFactor: Number(scale) || 1,
});
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto(`${BASE}/games/kampung-quest/index.html?still=1&autoq=0&q=low&enter=0&hero=${who}`);
await page.waitForFunction(() => window.__kq?.loaded, null, { timeout: 120_000 });
await page.locator("#kqStart").click();
await page.waitForFunction(() => window.__kq.ready, null, { timeout: 60_000 });

/** In the page: put the clothes on. */
function dress([gender, look]) {
  const G = window.KQ.Game;
  const { Hero } = window.KQ.Sim;
  const hero = Hero.sanitize({ ...G.S.sim.hero, gender, ...look });
  const w = Hero.wardrobeFor(gender).sanitize(look);
  Object.assign(G.S.sim, { hero, wardrobe: w });
  G.Player.applyOutfit(G.S.player, G.S.sim.outfit, { ihram: false, cut: "none" }, w, hero);
}
/** In the page: run on, then a picture of the hero by a camera of our own, `yaw` round from their back. */
function look([yaw, dist, up, frames]) {
  const G = window.KQ.Game;
  for (let i = 0; i < frames; i += 1) G.Loop.frame(1 / 30, true);
  const { renderer, scene, player } = G.S;
  player.group.updateMatrixWorld(true);
  const at = player.rig.head.getWorldPosition(new window.THREE.Vector3());
  const a = player.heading + Math.PI + yaw;
  const cam = new window.THREE.PerspectiveCamera(38, 760 / 520, 0.05, 200);
  cam.position.set(at.x + Math.sin(a) * dist, at.y + up, at.z + Math.cos(a) * dist);
  cam.lookAt(at.x, at.y - 0.1, at.z);
  renderer.info.reset(); // a new frame, or the skeletons keep the last one
  renderer.render(scene, cam);
  return renderer.domElement.toDataURL("image/png");
}
/** In the page: get on the first vehicle of a kind. */
function mount(kind) {
  const G = window.KQ.Game;
  G.Vehicles.returnAll();
  const v = G.Vehicles.debug().list.find((x) => x.kind === kind);
  const h = v.heading;
  window.__kq.place(v.x + Math.cos(h) * 1.3, v.z - Math.sin(h) * 1.3, 0);
  for (let i = 0; i < 3; i += 1) G.Loop.frame(1 / 30, true);
  G.Vehicles.press("vehicle:" + v.id);
  return G.Vehicles.debug().mounted;
}
const shot = async (name, view) => {
  const url = await page.evaluate(look, view);
  writeFileSync(`${out}-${name}.png`, Buffer.from(url.split(",")[1], "base64"));
};
const front = Math.PI - 0.6;

await page.evaluate(dress, [who, JSON.parse(wear)]);
await shot("back", [0.3, 2.6, 0.4, 5]);
await shot("front", [front, 2.4, 0.1, 1]);
for (const kind of ["car", "moto", "bike"]) {
  console.log(kind, await page.evaluate(mount, kind));
  await shot(kind, [front, kind === "car" ? 3.2 : 2.6, 0.3, 45]);
  await page.evaluate(() => window.KQ.Game.Vehicles.press("vehicle:exit"));
}
await browser.close();
