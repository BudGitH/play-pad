// Writes the pieces of the block hero (js/figures/block-shape.js, the one source of his shape) as JSON for
// check_block.py. Run: node dump_block.mjs out.json
import fs from "node:fs";
import vm from "node:vm";

const ROOT = new URL("../../../games/kampung-quest/", import.meta.url).pathname;
globalThis.window = globalThis;
globalThis.self = globalThis;
const run = (file) => vm.runInThisContext(fs.readFileSync(ROOT + file, "utf8"), { filename: file });
const page = fs.readFileSync(ROOT + "index.html", "utf8");
run(page.match(/src="([^"?]*three[^"?]*)/)[1]);
const { THREE } = globalThis;
globalThis.KQ = { Figures: { trueLin: (c) => new THREE.Color(c) } };
run("js/figures/block-shape.js");
const { PX, SCALE, J, pieces } = globalThis.KQ.Figures.BlockShape;
const parts = {};
let triangles = 0;
for (const [name, g] of Object.entries(pieces(false))) {
  const { position, color } = g.attributes;
  parts[name] = { p: [...position.array], c: [...color.array], i: [...g.index.array] };
  triangles += g.index.count / 3;
}
fs.writeFileSync(process.argv[2], JSON.stringify({ px: PX, scale: SCALE, J, parts }));
console.log("triangles", triangles);
