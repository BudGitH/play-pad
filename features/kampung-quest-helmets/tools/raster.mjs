/* Turn the SVGs of the reference page into PNGs. Run: node features/kampung-quest-helmets/tools/raster.mjs */
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const DIR = join(dirname(fileURLToPath(import.meta.url)), "../reference");
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
});
const files = ["sheet.svg", ...readdirSync(join(DIR, "planes")).map((f) => "planes/" + f)];
for (const f of files.filter((n) => n.endsWith(".svg"))) {
  const wide = f === "sheet.svg";
  const size = wide ? { width: 2240, height: 1605 } : { width: 1000, height: 800 };
  const page = await browser.newPage({ viewport: size });
  await page.setContent(
    `<style>body{margin:0}svg{width:100vw;display:block}</style>${readFileSync(join(DIR, f), "utf8")}`,
  );
  await page.screenshot({ path: join(DIR, f.replace(/svg$/, "png")) });
  await page.close();
}
await browser.close();
