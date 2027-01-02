// How much work the game gives a phone per second of play (PLAY-050). Dev-only; never shipped.
//
// Heat follows the work per second, and a headless browser can count that: pictures drawn, draw calls, triangles, pixels
// of the shadow map and the picture, and the seconds the main thread is busy. It cannot feel a phone's temperature, and
// software GL is far slower than a phone, so the drawing itself is left out (counted, not painted) and the loop runs at
// the full 60 Hz of a phone's screen.
//
//   node tools/serve.mjs 5599 &
//   node features/kampung-quest-cool-phone/measure.mjs [base url] [--seconds 10] [--json out.json]
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const BASE = args[0]?.startsWith("http") ? args[0] : "http://localhost:5599";
const SECONDS = Number(option("--seconds", 10));
const SCENES = ["walk", "stand", "menu", "pause", "left alone"];

/** Page side: count what would be painted instead of painting it. */
function countOnly() {
  const gl = window.KQ.Game.S.renderer.getContext();
  ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"].forEach((fn) => {
    gl[fn] = () => {};
  });
  const { renderer } = window.KQ.Game.S;
  const { render } = renderer;
  const sum = (window.__work = { pictures: 0, calls: 0, tris: 0 });
  renderer.render = function (...a) {
    renderer.info.reset();
    render.apply(renderer, a);
    sum.pictures += 1;
    sum.calls += renderer.info.render.calls;
    sum.tris += renderer.info.render.triangles;
  };
  const ticks = () => {
    window.__ticks = (window.__ticks || 0) + 1;
    requestAnimationFrame(ticks);
  };
  ticks();
}

/** Page side: set one scene up at the hawker centre at noon, the busiest place. */
function setUp(scene) {
  const k = window.__kq;
  const G = window.KQ.Game;
  if (G.S.paused) G.Loop.setPaused(false);
  G.UI.closeSheet("button");
  k.setMinute(720);
  k.teleport("hawker");
  ["up", "right"].forEach((way) => k.input(way, scene === "walk"));
  if (scene === "menu") G.Actions.dock("missions");
  if (scene === "pause") G.Actions.dock("pause");
  if (G.Wake.quiet) G.Wake.quiet = () => (scene === "left alone" ? 70 : 0);
}

/** Main-thread seconds used so far. */
async function busy(cdp) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  return metrics.find((m) => m.name === "TaskDuration").value;
}

/** Work per second in one scene. */
async function measure(page, cdp, scene) {
  await page.evaluate(setUp, scene);
  await page.waitForTimeout(1500);
  const read = () =>
    page.evaluate(() => ({ ...window.__work, ticks: window.__ticks, t: performance.now() }));
  const [a, b0] = [await read(), await busy(cdp)];
  await page.waitForTimeout(SECONDS * 1000);
  const [z, b1] = [await read(), await busy(cdp)];
  const s = (z.t - a.t) / 1000;
  return {
    scene,
    refresh: Math.round((z.ticks - a.ticks) / s),
    pictures: +((z.pictures - a.pictures) / s).toFixed(1),
    calls: Math.round((z.calls - a.calls) / s),
    mtris: +((z.tris - a.tris) / s / 1e6).toFixed(2),
    cpu: +(((b1 - b0) / s) * 100).toFixed(1),
  };
}

const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
});
const context = await browser.newContext({
  viewport: { width: 844, height: 390 },
  deviceScaleFactor: 3,
  hasTouch: true,
  isMobile: true,
});
const page = await context.newPage();
await page.goto(`${BASE}/games/kampung-quest/index.html`);
await page.waitForFunction(() => window.__kq?.loaded, null, { timeout: 180_000 });
await page.evaluate(countOnly);
await page.locator("#kqStart").click();
await page.waitForFunction(() => window.__kq.ready && !window.KQ.Game.BootStream.busy(), null, {
  timeout: 240_000,
});
const cdp = await context.newCDPSession(page);
await cdp.send("Performance.enable");
const rows = [];
for (const scene of SCENES) rows.push(await measure(page, cdp, scene));
console.table(rows);
if (option("--json")) writeFileSync(option("--json"), JSON.stringify(rows, null, 2));
await browser.close();
