// Kampung Quest: what looks solid is solid (PLAY-048, features/kampung-quest-solid-world, AC-5 and AC-6). Everything that can
// be seen and reached is laid over the colliders: nothing higher than about 0.4 m may be open to people and cars.
// Run: npx playwright test tests/kampung-quest-solid-world.spec.mjs
import { test, expect } from "@playwright/test";
import { installSolidProbe } from "./kq-solid-probe.mjs";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low&stream=0";
const TILE = 120;
/** Grass, hanging leaves, hens, a small fire and low desert plants: one walks through them. */
const SOFT = /^(grassTufts|batch:leaf|hens|cookFire|holyScrub|camel)/;
/** What is no higher than this (m) is stepped over; the foot of a hill or a boulder slopes, so it is solid from knee height. */
const STEP_OVER = 0.45;
const SLOPE = /^holy(Hills|Boulders)/;
const KNEE = 0.8;
/** Fewer 10 cm squares than this are a sliver of something that is solid. */
const SLIVER = 12;

const WORLDS = [
  {
    name: "the kampung, the town and Pasir Ris",
    url: GAME,
    area: [140000, 175000],
    outside: [
      [475.2, 20], // the sea beside the long bridge
      [475.2, -20],
      [500, 60],
      [-76, 0],
    ],
  },
  {
    name: "Makkah, Madinah and Ta'if",
    url: GAME + "&region=haramain",
    area: [240000, 330000],
    outside: [
      [-315, 0],
      [150, 300],
    ],
  },
];

/** Browser-side: the lanes of the moving stairs, which one steps on to and rides: { x0, x1, z } each. */
function escalators() {
  const { Escalator, LAYOUT } = window.KQ.WorldParts;
  const M = LAYOUT.centre && LAYOUT.centre.mrt;
  if (!M) return [];
  return M.stations
    .flatMap((st) => Escalator.lanes(st, M))
    .map((l) => ({ x0: l.cx - 8, x1: l.cx + 8, z: l.z }));
}

/** What of the open things counts, as text: not the soft, the low, the slivers and the moving stairs. */
function what(open, rides) {
  const ridden = (t) =>
    rides.some((r) => Math.abs((t.z0 + t.z1) / 2 - r.z) < 0.5 && t.x0 > r.x0 && t.x1 < r.x1);
  return open
    .filter((t) => !ridden(t) && t.n >= SLIVER && !SOFT.test(t.name))
    .filter((t) => t.top > (SLOPE.test(t.name) ? KNEE : STEP_OVER))
    .sort((a, b) => b.n - a.n)
    .map(
      (t) => `${t.name} x ${t.x0}..${t.x1} z ${t.z0}..${t.z1} (${t.n} squares, ${t.top} m high)`,
    );
}

for (const w of WORLDS) {
  test(`${w.name}: nothing one can see and reach lets people and cars through`, async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await page.goto(w.url);
    await expect
      .poll(() => page.evaluate(() => window.__kq?.loaded), { timeout: 120_000 })
      .toBe(true);
    await page.evaluate(() => window.__kq.start(true));
    await page.evaluate(installSolidProbe);
    const area = await page.evaluate(() => {
      const { x, z } = window.KQ.Game.S.player.pos;
      return window.__solid.flood(x, z);
    });
    // the probe has really walked the world, and has not got out of it
    expect(area).toBeGreaterThan(w.area[0]);
    expect(area).toBeLessThan(w.area[1]);
    const out = await page.evaluate(
      (list) => list.filter(([x, z]) => window.__solid.reachedAt(x, z)),
      w.outside,
    );
    expect(out, "places outside the map").toEqual([]);

    const box = await page.evaluate(() => window.__solid.box);
    const open = [];
    for (let x = box.x0; x < box.x1; x += TILE)
      for (let z = box.z0; z < box.z1; z += TILE)
        open.push(
          ...(await page.evaluate((t) => window.__solid.tile(...t), [x, x + TILE, z, z + TILE])),
        );
    expect(await page.evaluate(() => window.__solid.looked())).toBeGreaterThan(1e6);
    // the far parts of the town, which the game hides until the hero comes near, were looked at too
    expect(await page.evaluate(() => window.__solid.cells())).toBeGreaterThan(200);
    const through = what(open, await page.evaluate(escalators));
    expect(through).toEqual([]);
  });
}
