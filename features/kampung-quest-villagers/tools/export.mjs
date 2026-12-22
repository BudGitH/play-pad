// Dev-only: the drawn villager meshes (rest pose, colours and atlas) as JSON for models/compare.py and the video.
// Usage: node tools/serve.mjs 5611 & then
//   PW_CHROMIUM_PATH=... node features/kampung-quest-villagers/tools/export.mjs <out-dir> <look>...
/* global KQ */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { figureScripts, launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";

const BASE = "http://localhost:5611";
const [dir, ...looks] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const b = await chromium.launch(launchArgs());
const page = await b.newPage();
await page.goto(BASE + "/games/kampung-quest/assets/audio/azan_license.txt");
await page.setContent(`<!doctype html><body>${figureScripts(BASE).join("")}</body>`, {
  waitUntil: "load",
});
for (const id of looks) {
  const m = await page.evaluate((key) => {
    const mesh = KQ.Figures.build(KQ.Figures.VILLAGERS[key]).userData.rig.villagerBody;
    const g = mesh.geometry;
    const list = (n) => (g.attributes[n] ? Array.from(g.attributes[n].array) : null);
    const [position, normal, uv, color] = ["position", "normal", "uv", "color"].map(list);
    const atlas = mesh.material.map.image.toDataURL("image/png");
    const flip = mesh.material.map.flipY;
    return { position, normal, uv, color, index: Array.from(g.index.array), atlas, flip };
  }, id);
  writeFileSync(`${dir}/${id}.png`, Buffer.from(m.atlas.split(",")[1], "base64"));
  delete m.atlas;
  writeFileSync(`${dir}/${id}.json`, JSON.stringify(m));
}
await b.close();
