// Browser spec for the start of Kampung Quest (PLAY-039): Start is there long before the whole town is; the rest is
// built while the player reads the title card or already walks about, and ends as exactly the town a full build makes.
// - Start is there while the stream still runs, for both places, and the final town equals a full build;
// - pressing Start at once gives a complete first view: ground, walls, the first neighbour, no missing piece near by;
// - the stream ends: every mesh, neighbour, seat, crowd spot, car and the bus are there, with no error on the way;
// - a saved game far from the default spot starts where the player was, with that place built;
// - there the camera has room behind the hero, also when a wall is to the south;
// - a model file that cannot be loaded costs its models, not the game (but for the kit all people are made of).
// - what is fetched and drawn before Start stays within a budget, and the models it needs are asked for at once.
// Times are not checked here: software GL on a shared runner says nothing about a phone. The order of things is.
// Run: npx playwright test tests/kampung-quest-startup.spec.mjs
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?autoq=0&q=low";
const NEAR = 40; // metres; everything this close must be there at Start (js/world/stream.js: WAIT_FOR)
test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

/** Collect page errors and console errors; the ones a test provokes itself are named in `expected`. */
function watch(page, expected = /^$/) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on(
    "console",
    (m) => m.type() === "error" && !expected.test(m.text()) && errors.push(m.text()),
  );
  return errors;
}

const loaded = (page) =>
  page.waitForFunction(() => window.__kq && window.__kq.loaded, null, { timeout: 90_000 });
const streamed = (page) =>
  page.waitForFunction(() => window.__kq.stream().state !== "busy", null, { timeout: 110_000 });

/** What the town consists of, as one comparable object. */
function census(page) {
  return page.evaluate(() => {
    const { S, Seats } = window.KQ.Game;
    const meshes = {};
    S.world.group.traverse(function (o) {
      if (!o.isMesh) return;
      const g = o.geometry;
      // of repeated things (trees, lamps) every one that was placed counts, not only those drawn at this distance
      const times = o.isInstancedMesh ? o.instanceMatrix.count : 1;
      const n = (g.index || g.attributes.position).count * times;
      meshes[o.name] = (meshes[o.name] || 0) + n;
    });
    return {
      meshes,
      colliders: S.world.colliders.length,
      cast: S.npcs.agents.map((a) => a.id).sort(),
      seats: S.npcs.seats.length,
      badSeats: Seats.rejected.length,
      spots: S.crowd.slots.length,
      vehicles: window.__kq.vehicles().ready,
    };
  });
}

for (const region of ["kampung", "haramain"]) {
  test(`${region}: Start comes first, then the rest, and it ends as the same town as a full build`, async ({
    page,
    context,
  }) => {
    test.setTimeout(300_000);
    const errors = watch(page);
    await page.goto(`${GAME}&region=${region}`);
    await loaded(page);
    await expect(page.locator("#kqStart")).toBeEnabled();
    const early = await page.evaluate(() => window.__kq.stream());
    expect(early.state, "Start does not wait for the whole town").toBe("busy");
    await streamed(page);
    const grown = await census(page);
    const stream = await page.evaluate(() => window.__kq.stream());
    expect(stream).toMatchObject({ state: "done", meshes: 0, cast: 0 });
    expect(errors).toEqual([]);
    await page.close();

    const full = await context.newPage();
    await full.goto(`${GAME}&region=${region}&stream=0`);
    await loaded(full);
    expect(await full.evaluate(() => window.__kq.stream().state)).toBe("off");
    // the animals to ride: the stream has made them by now (PLAY-050), a full build makes them when Start is pressed
    await full.evaluate(() => window.KQ.Game.Mounts.prepare((make) => make()));
    expect(grown).toEqual(await census(full));
  });
}

test("Start pressed at once: the place round the hero is complete, and the town grows during play", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  await page.goto(GAME);
  await loaded(page);
  const missing = await page.evaluate(function (near) {
    document.getElementById("kqStart").click();
    return window.KQ.WorldParts.Stream.missing(near);
  }, NEAR);
  expect(missing, "scenery near the hero that is not there yet").toEqual([]);
  expect(await page.evaluate(() => window.__kq.ready)).toBe(true);
  expect(await page.evaluate(() => window.__kq.npc("nenek") !== null)).toBe(true);
  await streamed(page);
  await page.waitForFunction(() => window.__kq.crowd().active > 20, null, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__kq.stream().state)).toBe("done");
  expect(await page.evaluate(() => window.KQ.Game.Warm.waiting().length), "held back").toBe(0);
  expect(errors).toEqual([]);
});

test("a saved game starts where the player was, with that place built", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  await page.goto(GAME + "&still=1");
  await loaded(page);
  const at = await page.evaluate(function () {
    document.getElementById("kqStart").click();
    const { S, Loop, Player } = window.KQ.Game;
    const [x, z] = [104, 6]; // by the town bus stop, 150 m from the void deck
    Player.place(S.player, x, z, 0, S.world.heightAt);
    Loop.save();
    return { x: S.player.pos.x, z: S.player.pos.z };
  });
  await page.goto(GAME);
  await loaded(page);
  const now = await page.evaluate(function (near) {
    const missing = window.KQ.WorldParts.Stream.missing(near);
    document.getElementById("kqStart").click();
    const { x, z } = window.KQ.Game.S.player.pos;
    return { missing, x, z };
  }, NEAR);
  expect(now.missing).toEqual([]);
  expect(Math.hypot(now.x - at.x, now.z - at.z)).toBeLessThan(3);

  await page.goto(GAME);
  await loaded(page);
  const x = await page.evaluate(function () {
    document.getElementById("kqNew").click(); // the first press asks who the hero is
    document.getElementById("kqNew").click();
    return window.KQ.Game.S.player.pos.x;
  });
  expect(x, "a new game begins at Block 483, not at the save").toBeGreaterThan(780);
  // what needs a model file that is still on its way follows as soon as it is there
  await page.waitForFunction((near) => !window.KQ.WorldParts.Stream.missing(near).length, NEAR, {
    timeout: 20_000,
  });
  expect(errors).toEqual([]);
});

/** Saved places with something right behind a hero who faces north: a void deck, and the door of Block 483. */
const TIGHT = { "a void deck": [-42.6, 22.4], "Block 483": [817.4, -64.4] };
for (const [where, spot] of Object.entries(TIGHT))
  test(`a returning player sees the hero from behind, not from above: ${where}`, async ({
    page,
  }) => {
    await page.goto(GAME);
    await loaded(page);
    await page.evaluate(function ([x, z]) {
      document.getElementById("kqStart").click();
      const { S, Loop, Player } = window.KQ.Game;
      Player.place(S.player, x, z, 0, S.world.heightAt);
      Loop.save();
    }, spot);
    await page.goto(GAME);
    await loaded(page);
    await page.evaluate(() => document.getElementById("kqStart").click());
    // the arm of the camera comes to rest within seconds of the game's clock, however few frames the machine draws
    const start = await page.evaluate(() => window.KQ.Game.S.t);
    await page.waitForFunction((t) => window.KQ.Game.S.t > t + 5, start, { timeout: 60_000 });
    const { hero, away, behind } = await page.evaluate(function () {
      const { S } = window.KQ.Game;
      const { x, z } = S.player.pos;
      const cam = S.camera.position;
      const away = Math.hypot(cam.x - x, cam.z - z);
      const h = S.player.heading;
      // 1 = the camera is straight behind the way the hero faces
      const behind = ((x - cam.x) * Math.sin(h) + (z - cam.z) * Math.cos(h)) / away;
      return { hero: [x, z], away, behind };
    });
    expect(Math.hypot(hero[0] - spot[0], hero[1] - spot[1]), "starts at the save").toBeLessThan(3);
    expect(away, "metres behind the hero").toBeGreaterThan(3);
    expect(behind, "straight behind").toBeGreaterThan(0.95);
  });

const LOST = {
  "scenery and vehicles": /env-data-(gelam|green|town|play)\.js|vehicle-data-seal\.js/,
  "the crowd's bodies and the helmets": /(crowd-body|helmet)-data\.js/,
};
for (const [what, lost] of Object.entries(LOST))
  test(`files that cannot be loaded cost their models, not the game: ${what}`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = watch(page, /Failed to load resource/);
    await page.route(lost, (route) => route.abort());
    await page.goto(GAME);
    await loaded(page);
    await streamed(page);
    const s = await page.evaluate(() => window.__kq.stream());
    expect(s).toMatchObject({ state: "done", cast: 0, meshes: 0 });
    await page.evaluate(() => document.getElementById("kqStart").click());
    await page.waitForTimeout(6000); // traffic and bus try to come
    expect(await page.evaluate(() => window.__kq.ready)).toBe(true);
    expect(errors).toEqual([]);
  });

/**
 * The most that may come before Start (files as they are on disk, uncompressed). These numbers ARE the start-up time on
 * a slow line or a slow phone (PLAY-041): when one is passed, first look for something that can come after Start
 * (docs: features/kampung-quest-startup/requirements.md); raise it only with a measured reason.
 */
const BUDGET = {
  // PLAY-050: +20 KB of code (0.4 %): the pace of the pictures, and the far town built in small steps
  // PLAY-049: +20 KB of code (0.4 %): taps on two porches, the shelters, the panic poses; the animals themselves come late
  // PLAY-048: +20 KB of code (0.4 %): solid boxes and the place to pray are needed from the first step on
  // PLAY-042: 350 KB went from code to models (Dani's body and the helmets are fetched beside them), fewer corners
  kampung: { codeKB: 5610, modelKB: 4350, photoKB: 1000, titleKB: 220, corners: 640000 },
  haramain: { codeKB: 5610, modelKB: 3850, photoKB: 1200, titleKB: 220, corners: 285000 },
};

/** What was fetched and what stands when Start is there. */
function costs(page) {
  return page.evaluate(() => {
    const ready = performance.getEntriesByName("kq:ready")[0].startTime;
    const kb = { codeKB: 0, modelKB: 0, photoKB: 0, titleKB: 0, corners: 0 };
    const sets = [];
    for (const r of performance.getEntriesByType("resource")) {
      if (r.startTime > ready) continue;
      const model =
        /js\/(world\/env-data-(\w+)|figures\/(?:villager-kit|dani-body|helmet)-data)/.exec(r.name);
      if (model && model[2]) sets.push({ set: model[2], at: r.startTime });
      const kind = model
        ? "modelKB"
        : /\.js/.test(r.name)
          ? "codeKB"
          : /textures\//.test(r.name)
            ? "photoKB"
            : /assets\/menu\//.test(r.name) // pictures and letters of the loading and start screens
              ? "titleKB"
              : null;
      if (kind) kb[kind] += Math.round(r.decodedBodySize / 1024);
    }
    window.KQ.Game.S.world.group.traverse(function (o) {
      if (o.isMesh && !o.isInstancedMesh) kb.corners += o.geometry.attributes.position.count;
    });
    return { kb, sets };
  });
}

for (const region of ["kampung", "haramain"]) {
  test(`${region}: what comes before Start stays within its budget, and its models are asked for at once`, async ({
    page,
  }) => {
    await page.addInitScript(() => performance.setResourceTimingBufferSize(3000));
    await page.goto(`${GAME}&region=${region}`);
    await loaded(page);
    const { kb, sets } = await costs(page);
    test.info().annotations.push({ type: "before Start", description: JSON.stringify(kb) });
    console.warn(region, JSON.stringify(kb), sets.map((s) => s.set).join(" "));
    for (const [what, most] of Object.entries(BUDGET[region]))
      expect(kb[what], `${what} before Start`).toBeLessThanOrEqual(most);
    expect(sets.length, "model sets are fetched before Start").toBeGreaterThan(0);
    const first = Math.min(...sets.map((s) => s.at));
    const late = sets.filter((s) => s.at > first + 50).map((s) => s.set);
    expect(
      late,
      "models found missing only after the town was laid out: add them to FIRST in files.js",
    ).toEqual([]);
  });
}
