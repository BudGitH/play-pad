// Browser spec for the published copy of the site (PLAY-042). Visitors do not get the files of the repository but the
// copy that tools/build-site.mjs makes of them on every deploy, so this spec builds it and plays from it:
// - every page of the site opens from the copy with no error;
// - Kampung Quest starts in both places, streams its town to the end, and has the same town as the sources;
// - it asks for a handful of scripts, all of them with an address that a browser may keep for good;
// - what the site hides from visitors is not in the copy.
// Run: npx playwright test tests/kampung-quest-published.spec.mjs
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import vm from "node:vm";
import { test, expect } from "@playwright/test";
import { build, hidden } from "../tools/build-site.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, "dist", `test-${process.pid}`);
const PORT = (Number(process.env.PW_PORT) || 5599) + 1000;
const SITE = `http://localhost:${PORT}`;
const GAME = "/games/kampung-quest/index.html?autoq=0&q=low";
/** The most scripts the game may ask for before Start: packs, three.js, two shared ones, the first model files. */
const SCRIPTS = 18;
let server;

test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

test.beforeAll(async () => {
  build(OUT);
  server = spawn(process.execPath, [join(ROOT, "tools/serve.mjs"), String(PORT), OUT], {
    stdio: "ignore",
  });
  const up = () => fetch(SITE).then((r) => r.ok, () => false); // prettier-ignore
  await expect.poll(up, { timeout: 15_000 }).toBe(true);
  expect(server.exitCode, "our own server answers, not another one on this port").toBe(null);
});

test.afterAll(() => {
  server?.kill();
  rmSync(OUT, { recursive: true, force: true });
});

/** Collect page errors, console errors and answers that are not there. */
function watch(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  return errors;
}

/** Play until the whole town stands; returns what it consists of and the scripts asked for before Start. */
async function play(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.__kq && window.__kq.loaded, null, { timeout: 90_000 });
  const scripts = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter(
        (r) =>
          /\.js/.test(r.name) &&
          r.startTime < performance.getEntriesByName("kq:ready")[0].startTime,
      )
      .map((r) => r.name),
  );
  await page.locator("#kqStart").click();
  await page.waitForFunction(() => window.__kq.stream().state === "done", null, {
    timeout: 110_000,
  });
  const town = await page.evaluate(() => {
    const { S, Seats } = window.KQ.Game;
    const meshes = {};
    S.world.group.traverse(function (o) {
      if (!o.isMesh || o.isInstancedMesh) return;
      meshes[o.name] =
        (meshes[o.name] || 0) + (o.geometry.index || o.geometry.attributes.position).count;
    });
    const cast = S.npcs.agents.map((a) => a.id).sort();
    // the cars of the traffic are not part of the town: each comes when there is room for it on the road
    const colliders = S.world.colliders.filter((c) => !/^traffic/.test(c.kind)).length;
    return { meshes, cast, colliders, badSeats: Seats.rejected.length };
  });
  return { town, scripts };
}

for (const region of ["kampung", "haramain"]) {
  test(`${region}: the published game starts with few scripts and is the same town as the sources`, async ({
    page,
    context,
  }) => {
    test.setTimeout(240_000);
    const errors = watch(page);
    const ours = await play(page, `${SITE}${GAME}&region=${region}`);
    expect(errors).toEqual([]);
    expect(ours.scripts.length).toBeLessThanOrEqual(SCRIPTS);
    const kept =
      /\/pack\/(?:code|own)-\d-[0-9a-f]{10}\.js$|\?v=[0-9a-f]{10}$|\/three\.min\.js$|\/scripts\/\w+\.js$/;
    expect(ours.scripts.filter((s) => !kept.test(s))).toEqual([]);
    await page.close();
    const theirs = await play(await context.newPage(), `${GAME}&region=${region}`);
    expect(ours.town).toEqual(theirs.town);
  });
}

test("every other page of the site opens from the copy with no error", async ({ page }) => {
  const window = {};
  vm.runInNewContext(readFileSync(join(ROOT, "games.js"), "utf8"), { window });
  const pages = window.GAMES.map((g) => g.href || g.path || g.url || `games/${g.slug}/index.html`);
  expect(pages.length).toBeGreaterThan(5);
  const errors = watch(page);
  for (const path of ["", ...pages.filter((p) => !/kampung-quest/.test(p))]) {
    await page.goto(`${SITE}/${path.replace(/^\//, "")}`);
    await expect(page.locator("body"), path).not.toBeEmpty();
  }
  expect(errors).toEqual([]);
});

test("the copy holds the rules and licences of the site, and nothing that is hidden from visitors", () => {
  const paths = hidden(readFileSync(join(ROOT, "_redirects"), "utf8"));
  expect(paths).toContain("docs");
  expect([...paths, "node_modules", ".git"].filter((p) => existsSync(join(OUT, p)))).toEqual([]);
  for (const file of [
    "_headers",
    "_redirects",
    "404.html",
    "LICENSE",
    "games/kampung-quest/three_license.txt",
  ])
    expect(existsSync(join(OUT, file)), file).toBe(true);
});
