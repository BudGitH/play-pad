// Dev-only: a contact sheet of the block hero in every pose, and how deep any piece goes into another.
// Run: node tools/serve.mjs 5621 & PW_CHROMIUM_PATH=/opt/pw-browsers/chromium node block-lab.mjs out.png [pose,pose] [yaw]
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import { figureScripts, launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";
import { installBlockProbe } from "../../../tests/kq-block-probe.mjs";

const base = `http://localhost:${process.env.PW_PORT || 5621}`;
const [, , out, names, yaw] = process.argv;
const browser = await chromium.launch(launchArgs());
const page = await browser.newPage();
page.on("console", (m) => console.log(m.text()));
page.on("pageerror", (e) => console.log("ERROR", e.message));
await page.goto(base + "/games/kampung-quest/assets/audio/azan_license.txt");
await page.setContent(`<body>${figureScripts(base).join("")}</body>`, { waitUntil: "load" });
await page.evaluate(installBlockProbe);
const { png, report } = await page.evaluate(
  ({ names, yaw }) => window.__bp.sheet(names && names.split(","), yaw),
  { names, yaw: Number(yaw || 0.6) },
);
writeFileSync(out, Buffer.from(png.split(",")[1], "base64"));
report.forEach((r) => console.log(r));
await browser.close();
