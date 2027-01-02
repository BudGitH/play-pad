// How smooth the first seconds after Start are, while the rest of the town is still being built (PLAY-050). Dev-only.
// A phone-like page with a CPU four times slower; pictures are counted, not painted (software GL is no phone).
//   node tools/serve.mjs 5599 & node features/kampung-quest-cool-phone/stutter.mjs [base url] [seconds on the title screen before Start is tapped]
import { chromium } from "@playwright/test";

const BASE = process.argv[2] || "http://localhost:5599";
const TITLE_S = Number(process.argv[3] || 0);

/** Page side, before the game's scripts: note each gap between two refreshes, and the long pieces of work in it. */
function watch() {
  const log = (window.__gaps = []);
  let last = 0;
  let parts = [];
  const tick = (ts) => {
    if (last) log.push({ at: ts, ms: ts - last, parts });
    parts = [];
    last = ts;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__timed = function (where, name, label) {
    const fn = where[name];
    where[name] = function (...a) {
      const t0 = performance.now();
      try {
        return fn.apply(this, a);
      } finally {
        const ms = performance.now() - t0;
        if (ms > 12) parts.push(`${label || name} ${Math.round(ms)}`);
      }
    };
  };
}

/** Page side, when Start is enabled: count the pictures instead of painting, and time the suspects. */
function instrument() {
  const { Game: G, WorldParts: P } = window.KQ;
  const gl = G.S.renderer.getContext();
  ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"].forEach((fn) => {
    gl[fn] = () => {};
  });
  window.__timed(G.S.renderer, "render");
  window.__timed(G.Loop, "frame", "launch frame");
  window.__timed(G.BootStream, "hurry");
  window.__timed(P.Stream, "step", "scenery");
  window.__timed(G.Npcs, "grow", "neighbour");
  window.__timed(G.Npcs, "snapAll");
  window.__timed(G.Crowd, "prune", "crowd prune");
  window.__timed(G.Crowd, "update", "crowd");
  window.__timed(G.Warm, "link", "shaders");
  window.__timed(G.Warm, "linkOther", "shaders low");
  window.__timed(G.Defer, "flushUngated");
  window.__timed(G.Player, "applyOutfit");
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
const cdp = await context.newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await page.addInitScript(watch);
await page.goto(`${BASE}/games/kampung-quest/index.html`);
await page.waitForFunction(() => window.__kq?.loaded, null, { timeout: 120_000 });
await page.evaluate(instrument);
await page.waitForTimeout(TITLE_S * 1000);
await page.evaluate(() => {
  window.__startAt = performance.now();
  document.getElementById("kqStart").click();
});
await page.waitForFunction(() => !window.KQ.Game.BootStream.busy(), null, { timeout: 120_000 });
const { gaps, from, to, slow } = await page.evaluate(() => ({
  gaps: window.__gaps,
  from: window.__startAt,
  to: performance.now(),
  slow: window.__kq.stream(),
}));
const play = gaps.filter((g) => g.at > from);
const over = (ms) => play.filter((g) => g.ms > ms);
const lost = (list, ms) => Math.round(list.reduce((n, g) => n + g.ms - ms, 0));
console.log(
  JSON.stringify({
    startEnabledMs: Math.round(from),
    buildingSeconds: +((to - from) / 1000).toFixed(1),
    frames: play.length,
    over50: over(50).length,
    over100: over(100).length,
    over250: over(250).length,
    worst: Math.round(Math.max(...play.map((g) => g.ms))),
    stuckMs: lost(over(100), 100),
    longestPiece: `${slow.longest} ${slow.slow}`,
  }),
);
over(90)
  .sort((a, b) => b.ms - a.ms)
  .slice(0, 22)
  .forEach((g) =>
    console.log(
      `+${((g.at - from) / 1000).toFixed(1)}s ${Math.round(g.ms)} ms: ${g.parts.join(", ")}`,
    ),
  );
await browser.close();
