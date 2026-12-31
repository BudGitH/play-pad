// Kampung Quest, PLAY-047 (extra effects): contact shading, haze, glow and colour grade on High picture quality.
//   - as shipped nothing changes: off, no extra drawing, the very same picture;
//   - with every slider at its off value the picture is the game's own; each effect alone does only its part;
//   - they cost at most 11 draw calls and 5 shaders, give their memory back, and go first when the game is slow.
// Feature record: features/kampung-quest-extra-effects/. The numbers of the look: tests/kampung-quest/effects-mood.test.mjs.
// Run: PW_PORT=5872 npx playwright test tests/kampung-quest-extra-effects.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html";
const STILL = GAME + "?still=1&autoq=0&q=high";

/** Open the game at `url` and start playing. `before` runs in the page before its scripts. Returns: the page. */
async function boot(browser, url, options = {}) {
  const page = await browser.newPage({
    viewport: options.viewport || { width: 480, height: 300 },
    deviceScaleFactor: options.ratio || 1,
  });
  await page.addInitScript(() => performance.setResourceTimingBufferSize(3000));
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  if (options.before) await page.addInitScript(options.before);
  await page.goto(url);
  await expect
    .poll(() => page.evaluate(() => window.__kq?.loaded), { timeout: 120_000 })
    .toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => page.evaluate(() => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  page.early = await page.evaluate(() =>
    performance.getEntriesByType("resource").filter((r) => /effects-(passes|shaders)/.test(r.name)).map((r) => r.name)); // prettier-ignore
  await page.evaluate(loadEffects);
  await page.evaluate(installShot);
  await page.evaluate(installDiffer);
  return page;
}

/** Page side: have the drawing code there before the first picture with effects (the game loads it when it needs it). */
const loadEffects = () =>
  window.KQ.Files.loadAll(["game/effects-shaders", "game/effects-passes"]).then(() => true);

/** Page side: window.stand(place, minute, sunward) and window.shot(on, row), which draws the moment and reads it back. */
function installShot() {
  const G = window.KQ.Game;
  const s = G.S;
  const gl = s.renderer.getContext();
  window.stand = function (place, minute, sunward) {
    G.Effects.force(false);
    window.__kq.setMinute(minute, true);
    window.__kq.teleport(place);
    window.__kq.step(400);
    s.frozen = true;
    if (!sunward) return;
    const { sun } = s.world.lights;
    const way = sun.position.clone().sub(sun.target.position).setY(0).normalize();
    const { x, z } = s.player.pos;
    s.camera.position.set(x - way.x * 7, 1.7, z - way.z * 7);
    s.camera.lookAt(x + way.x * 10, 4.5, z + way.z * 10);
    s.camera.updateMatrixWorld();
  };
  window.shot = function (on, row) {
    G.Effects.force(on, row && { ...window.KQ.Sim.EffectsMood.neutral(), ...row });
    s.renderer.info.autoReset = false;
    s.renderer.info.reset();
    G.Effects.render();
    const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const { info } = s.renderer;
    return { px, calls: info.render.calls, programs: info.programs.length, textures: info.memory.textures, error: gl.getError() }; // prettier-ignore
  };
}

/** Page side: window.differ(a, b): how picture `b` differs from `a`. */
function installDiffer() {
  /** How `b` differs from `a`: the average step of 255, and the shares of values that are clearly darker and brighter. */
  window.differ = function (a, b) {
    const sum = { mean: 0, darker: 0, brighter: 0 };
    const n = a.px.length;
    for (let i = 0; i < n; i += 1) {
      const d = b.px[i] - a.px[i];
      sum.mean += Math.abs(d) / n;
      if (d < -3) sum.darker += 1 / n;
      if (d > 3) sum.brighter += 1 / n;
    }
    return sum;
  };
}

test("as shipped they are off, and the picture is drawn as it always was", async ({ browser }) => {
  const page = await boot(browser, STILL);
  expect(page.early, "nobody downloads the drawing code while the effects are off").toEqual([]);
  const seen = await page.evaluate(function () {
    const s = window.KQ.Game.S;
    window.stand("bus_stop", 1260);
    const game = window.shot(undefined);
    const { on, size, supported } = window.__kq.effects();
    s.renderer.info.reset();
    s.renderer.render(s.scene, s.camera);
    const calls = s.renderer.info.render.calls;
    const bare = window.shot(false);
    window.KQ.Game.Effects.force(true);
    window.KQ.Game.Loop.setQuality("med", true);
    const med = window.__kq.effects().on;
    return {
      on,
      size,
      supported,
      med,
      calls,
      game: game.calls,
      same: window.differ(game, bare).mean,
    };
  });
  expect(seen).toEqual({ on: false, size: null, supported: true, med: false, calls: seen.game, game: seen.game, same: 0 }); // prettier-ignore
  expect(seen.game).toBeGreaterThan(50);
  expect(page.errors).toEqual([]);
  await page.close();
});

/** Page side: the costs of the first frame with effects, and what each effect alone changes at the lamps and at dawn. */
function measureParts() {
  const out = {};
  const against = (off, row) => window.differ(off, window.shot(true, row));
  window.stand("bus_stop", 1260);
  const lamps = window.shot(false);
  const first = window.shot(true, {});
  out.cost = [first.calls - lamps.calls, first.programs - lamps.programs, first.error];
  out.lamps = window.differ(lamps, first).mean;
  out.glow = against(lamps, { bloom: 130, start: 35 });
  window.stand("bus_stop", 470, true);
  const dawn = window.shot(false);
  out.dawn = against(dawn, {}).mean;
  out.haze = against(dawn, { haze: 60 });
  out.contact = against(dawn, { ao: 100 });
  out.full = window.differ(dawn, window.shot(true)).mean;
  return out;
}

test("each effect does its part and no more, and all of them together stay within their budget", async ({
  browser,
}) => {
  const page = await boot(browser, STILL);
  const seen = await page.evaluate(measureParts);
  expect(seen.cost[0]).toBeGreaterThan(0);
  expect(seen.cost[0]).toBeLessThanOrEqual(11);
  expect(seen.cost[1]).toBe(5);
  expect(seen.cost[2]).toBe(0);
  expect(seen.lamps).toBeLessThan(3);
  expect(seen.dawn).toBeLessThan(3);
  for (const brightens of [seen.glow, seen.haze]) {
    expect(brightens.brighter).toBeGreaterThan(0.01);
    expect(brightens.darker).toBeLessThan(0.01);
  }
  expect(seen.contact.darker).toBeGreaterThan(0.01);
  expect(seen.contact.brighter).toBeLessThan(0.001);
  expect(seen.full).toBeGreaterThan(3);
  const memory = await page.evaluate(function () {
    window.shot(true);
    const before = window.shot(false).textures;
    for (let i = 0; i < 10; i += 1) [true, false].forEach((on) => window.shot(on));
    return { grown: window.shot(false).textures - before, size: window.__kq.effects().size };
  });
  expect(memory).toEqual({ grown: 0, size: null });
  expect(page.errors).toEqual([]);
  await page.close();
});

test("Makkah keeps its own light, and has its own look", async ({ browser }) => {
  const page = await boot(browser, STILL + "&region=haramain");
  const seen = await page.evaluate(function () {
    window.stand("mataf", 1070);
    const off = window.shot(false);
    const neutral = window.differ(off, window.shot(true, {})).mean;
    const full = window.differ(off, window.shot(true)).mean;
    return { neutral, full, mood: window.__kq.effects().mood };
  });
  expect(seen.neutral).toBeLessThan(3);
  expect(seen.full).toBeGreaterThan(1);
  expect(seen.mood).toMatchObject({ haze: 45, bloom: 90, warm: 10, exp: 108 });
  expect(page.errors).toEqual([]);
  await page.close();
});

/** The browser takes the graphics memory away: the game must come back, without the effects. */
async function loseGraphics(page) {
  await page.evaluate(function () {
    window.lose = window.KQ.Game.S.renderer.getContext().getExtension("WEBGL_lose_context");
    window.lose.loseContext();
  });
  const state = () => page.evaluate(() => [window.KQ.Game.S.contextLost, window.__kq.effects().tired]); // prettier-ignore
  await expect.poll(state).toEqual([true, true]);
  await page.evaluate(() => window.lose.restoreContext());
  await expect.poll(state).toEqual([false, true]);
  expect((await page.evaluate(() => window.shot(true))).error).toBe(0);
}

test("the look follows the hero to the hawker centre, the bay and home; the picture follows the window", async ({
  browser,
}) => {
  const page = await boot(browser, STILL + "&fx=1", { ratio: 2 });
  const moods = await page.evaluate(function () {
    const { Home } = window.KQ.Game;
    const at = (place, minute) => {
      window.stand(place, minute);
      return window.__kq.effects().mood;
    };
    const out = {
      hawker: at("hawker", 1260),
      bay: at("bay_jetty", 480),
      street: at("bus_stop", 1260),
    };
    Home.state.inside = true;
    out.home = window.__kq.effects().mood;
    Home.state.inside = false;
    return out;
  });
  expect(moods.hawker).toMatchObject({ haze: 0, bloom: 60, start: 70 });
  expect(moods.bay).toMatchObject({ haze: 18, bloom: 50 });
  expect(moods.street).toMatchObject({ haze: 60, bloom: 130 });
  expect(moods.home).toMatchObject({ haze: 0, bloom: 40, start: 65 });
  const size = () =>
    page.evaluate(function () {
      window.shot(true);
      return window.__kq.effects().size;
    });
  expect(await size()).toEqual({ w: 720, h: 450 }); // 1.5 pixels per CSS pixel, not the screen's 2
  await page.setViewportSize({ width: 300, height: 480 });
  await expect.poll(size).toEqual({ w: 450, h: 720 });
  await loseGraphics(page);
  expect(page.errors).toEqual([]);
  await page.close();
});

test("a slow game loses the effects first, and picture quality only after that", async ({
  browser,
}) => {
  const page = await boot(browser, GAME + "?q=high&fx=1", {
    ratio: 2,
  });
  await page.evaluate(function () {
    const s = window.KQ.Game.S;
    window.KQ.Game.Settings.prefs.autoQuality = true;
    window.log = [[window.__kq.effects().on, s.quality, s.renderer.getPixelRatio()]];
    // a device of 20 frames a second, whatever this machine can do
    setInterval(function () {
      s.avgDt = 0.05;
      s.stalls = 0;
      const now = [window.__kq.effects().on, s.quality, s.renderer.getPixelRatio()];
      if (String(now) !== String(window.log[window.log.length - 1])) window.log.push(now);
    }, 5);
  });
  await expect.poll(() => page.evaluate(() => window.log.length), { timeout: 90_000 }).toBeGreaterThan(2); // prettier-ignore
  expect(await page.evaluate(() => window.log.slice(0, 3))).toEqual([
    [true, "high", 1.5],
    [false, "high", 1.5], // no more pixels than before, although the screen has 2
    [false, "med", 1.5],
  ]);
  expect(page.errors).toEqual([]);
  await page.close();
});

test("without WebGL 2 the game plays on as before; only 0 and 1 count in the address", async ({
  browser,
}) => {
  const noWebgl2 = function () {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      return kind === "webgl2" ? null : real.call(this, kind, ...rest);
    };
  };
  const old = await boot(browser, STILL + "&fx=1", { before: noWebgl2 });
  const seen = await old.evaluate(function () {
    const { calls } = window.shot(true);
    return { calls, ...window.__kq.effects() };
  });
  expect(seen).toMatchObject({ on: false, supported: false });
  expect(seen.calls).toBeGreaterThan(50);
  expect(old.errors).toEqual([]);
  await old.close();
  const odd = await boot(browser, STILL + "&fx=yes");
  expect(await odd.evaluate(() => window.__kq.effects().on)).toBe(false);
  await odd.close();
});
