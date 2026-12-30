/* ============================================================================
 * FILE: shoot.mjs
 * PURPOSE: Take the pictures of Kampung Quest's station-sign menus (PLAY-038) from the running game,
 *          into games/kampung-quest/assets/menu/. The table of cameras is below.
 * USAGE (from the repository root; needs Playwright, Chromium and Python with Pillow):
 *   node features/kampung-quest-menus/tools/shoot.mjs <group> [key ...]
 *   groups: kampung | haramain        places-<group>.webp (no key = every cell)
 *           line-kampung | line-haramain
 *           start                     keys: kampung-wide kampung-tall haramain-wide haramain-tall
 *           figures                   keys: stand-dani stand-boy stand-girl walk-dani walk-boy walk-girl
 *                                     stand-block walk-block
 *   e.g.  node features/kampung-quest-menus/tools/shoot.mjs kampung prata
 * A picture taken alone replaces only its own cell. KQ_PORT names the port of a running
 * `node tools/serve.mjs` (default 5599); when nothing answers there, one is started. PW_CHROMIUM_PATH
 * names a pre-installed Chromium, as for the repository's tests.
 * ========================================================================== */
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openGame, takeShot, figureStage, takeFigure } from "./stage.mjs";
import { GROUPS } from "./cameras.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../../..");
const OUT = join(ROOT, "games/kampung-quest/assets/menu");
const PORT = Number(process.env.KQ_PORT) || 5599;

/** Is the game being served on PORT? */
async function served() {
  try {
    return (await fetch(`http://localhost:${PORT}/games/kampung-quest/index.html`)).ok;
  } catch {
    return false;
  }
}

/** Start the repository's static server when none answers; returns the process to stop, or null. */
async function serve() {
  if (await served()) return null;
  const child = spawn("node", [join(ROOT, "tools/serve.mjs"), String(PORT)], { stdio: "ignore" });
  for (let i = 0; i < 50 && !(await served()); i++) {
    await new Promise((done) => setTimeout(done, 100));
  }
  return child;
}

/** Run one command of sheets.py. */
function python(...args) {
  execFileSync("python3", [join(HERE, "sheets.py"), ...args.map(String)], { stdio: "inherit" });
}

/** A page of the game for this region, hero and size, opened once. */
async function pageFor(browser, pages, { region = "kampung", hero = "dani", view }) {
  const [width, height] = view;
  const key = `${region}-${hero}-${width}x${height}`;
  if (!pages.has(key)) {
    pages.set(key, await openGame(browser, { port: PORT, region, hero, width, height }));
  }
  return pages.get(key);
}

/** A sheet of cells: take the asked ones, then lay the sheet out. */
async function sheet(browser, pages, group, keys, raw) {
  for (const key of keys) {
    const spec = group.shots[key];
    const page = await pageFor(browser, pages, { ...group, hero: spec.hero });
    await takeShot(page, spec, join(raw, `${key}.png`));
  }
  const order = Object.keys(group.shots).join(",");
  python("sheet", join(OUT, group.file), group.size, group.cols, group.kb, raw, order);
}

/** The start pictures, each a file of its own. */
async function photos(browser, pages, group, keys, raw) {
  for (const key of keys) {
    const spec = group.shots[key];
    const page = await pageFor(browser, pages, spec);
    const png = join(raw, `${key}.png`);
    await takeShot(page, spec, png);
    python("photo", join(OUT, `start-${key}.webp`), ...spec.view, group.kb, png);
  }
}

/** The cut-out heroes. */
async function figures(browser, pages, group, keys, raw) {
  for (const key of keys) {
    const spec = group.shots[key];
    const page = await pageFor(browser, pages, { view: group.view, hero: spec.hero });
    await figureStage(page);
    const base = join(raw, key);
    await takeFigure(page, spec, base);
    const out = join(OUT, `${key}.webp`);
    python("cut", out, group.height, group.kb, `${base}-black.png`, `${base}-white.png`);
  }
}

/** Read the command line, take the pictures, tidy up. */
async function main() {
  const [name, ...asked] = process.argv.slice(2);
  const group = GROUPS[name];
  const keys = asked.length ? asked : Object.keys(group?.shots || {});
  const unknown = keys.filter((k) => !group?.shots[k]);
  if (!group || unknown.length) {
    console.error(`usage: shoot.mjs <${Object.keys(GROUPS).join("|")}> [key ...] ${unknown}`);
    process.exit(1);
  }
  mkdirSync(OUT, { recursive: true });
  const raw = mkdtempSync(join(tmpdir(), "kq-menu-"));
  const server = await serve();
  const { chromium } = createRequire(import.meta.url)("playwright");
  const exe = process.env.PW_CHROMIUM_PATH;
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--enable-unsafe-swiftshader"],
    ...(exe ? { executablePath: exe } : {}),
  });
  const run = { sheet, photos, figures }[group.kind];
  try {
    await run(browser, new Map(), group, keys, raw);
  } finally {
    await browser.close();
    server?.kill();
    rmSync(raw, { recursive: true, force: true });
  }
}

await main();
