/* ============================================================================
 * FILE: seat-views.mjs
 * PURPOSE: Look for the best view of every seat of the bus and print the table SEAT_VIEWS of js/game/camera-scene.js.
 *          Run it when the bus model or its seats change, and paste what it prints:
 *          node tools/serve.mjs 5599 & node features/kampung-quest-camera/tools/seat-views.mjs 5599
 * DEPENDENCIES: Playwright, tests/kq-seat-view-probe.mjs
 * ========================================================================== */
import { chromium } from "@playwright/test";
import { seatViews } from "../../../tests/kq-seat-view-probe.mjs";

const port = process.argv[2] || 5599;
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
  args: ["--use-gl=angle", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage();
await page.goto(`http://localhost:${port}/games/kampung-quest/index.html?still=1&autoq=0&q=low`);
await page.waitForFunction(() => window.__kq?.loaded, null, { timeout: 120_000 });
const rows = await page.evaluate(seatViews, { carrier: "bus", best: true });
for (const r of rows)
  console.log(
    `    ${r.index}: [${r.best.join(", ")}], // seen ${r.bestSeen.toFixed(2)}, now ${r.seen.toFixed(2)}`,
  );
await browser.close();
