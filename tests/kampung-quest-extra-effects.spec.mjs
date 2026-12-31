// Kampung Quest, PLAY-047 (extra effects): contact shading, haze, glow and colour grade on High picture quality.
//   - switched off nothing changes: no download, no extra drawing, the very same picture;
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
  if (options.block) await page.route(options.block, (route) => route.abort());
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
  await page.evaluate(installDesk);
  await page.evaluate(installShot);
  await page.evaluate(installDiffer);
  return page;
}

/** Page side: have the drawing code there before the first picture with effects (the game loads it when it needs it). */
const loadEffects = () =>
  window.KQ.Files.loadAll(["game/effects-shaders", "game/effects-passes"]).then(() => true);

/** Page side: numbers of the test's own on the control desk, so that the owner may change anything on the real one. */
function installDesk() {
  Object.assign(window.KQ.EFFECTS_LOOKS, {
    enabled: true,
    qualities: ["high"],
    sharpness: 1.5,
    margin: 12,
    places: { street: {}, bay: { boxes: ["gelam.zone"] }, hawker: { boxes: ["hawker"] }, haramain: {}, home: { always: true } }, // prettier-ignore
    base: { ao: 100, reach: 50, haze: 0, bloom: 60, start: 55, exp: 100, con: 20, warm: 8, sat: 100, edge: 15 }, // prettier-ignore
    rows: {
      "street.dawn": { haze: 42, sat: 110 },
      "street.day": {},
      "street.dusk": {},
      "street.night": { haze: 60, bloom: 130, start: 35, sat: 60 },
      "hawker.night": { sat: 70 },
      "bay.dawn": { sat: 80 },
      "haramain.dusk": { haze: 45, bloom: 90, sat: 130 },
      "home.always": { sat: 90 },
    },
    marks: [["night", "rise", -60], ["dawn", "rise", 0], ["dawn", "rise", 90], ["day", "rise", 180], ["day", "set", -150], ["dusk", "set", -60], ["dusk", "set", 15], ["night", "set", 75]], // prettier-ignore
  });
}

/** Page side: window.stand(place, minute, sunward) and window.shot(on, row, draw), which draws the moment and reads it back. */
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
  window.shot = function (on, row, draw = G.Effects.render) {
    G.Effects.force(on, row && { ...window.KQ.Sim.EffectsMood.neutral(), ...row });
    s.renderer.info.autoReset = false;
    s.renderer.info.reset();
    draw();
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

test("switched off, the picture is drawn as it always was, and nothing of them is downloaded", async ({
  browser,
}) => {
  const page = await boot(browser, STILL + "&fx=0");
  expect(page.early, "the drawing code").toEqual([]);
  const seen = await page.evaluate(function () {
    const s = window.KQ.Game.S;
    const asked = window.__kq.effects().on; // the owner's switch is on, the address says no
    window.stand("bus_stop", 1260);
    const plain = window.shot(false, undefined, () => s.renderer.render(s.scene, s.camera));
    const game = window.shot(false);
    const { on, size, supported } = window.__kq.effects();
    window.KQ.Game.Effects.force(true);
    window.KQ.Game.Loop.setQuality("med", true);
    const med = window.differ(
      window.shot(true, undefined, () => s.renderer.render(s.scene, s.camera)),
      window.shot(true),
    ).mean;
    window.KQ.Game.Loop.setQuality("high", true);
    window.KQ.Game.EffectsPasses.create = () => ({ draw: () => window.noSuchThing(), free() {} });
    const broken = window.shot(true).calls;
    const { tired } = window.__kq.effects();
    const extra = game.calls - plain.calls;
    return { asked, on, size, supported, med, extra, same: window.differ(plain, game).mean, broken, tired }; // prettier-ignore
  });
  expect(seen).toMatchObject({ asked: false, on: false, size: null, supported: true, med: 0, extra: 0, same: 0 }); // prettier-ignore
  expect(seen.broken, "drawing them fails: the frame is drawn without them").toBeGreaterThan(50);
  expect(seen.tired).toBe(true);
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
  expect(page.errors).toEqual([]);
  await page.close();
});

test("switched on and off ten times, they give all their memory back", async ({ browser }) => {
  const page = await boot(browser, STILL, { viewport: { width: 240, height: 150 } });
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
  expect(seen.mood.sat).toBe(130);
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

/** Page side: the mark (its `sat`) of the row the hero meets at each place; at home also the picture itself. */
function walkPlaces() {
  const sat = () => window.__kq.effects().mood.sat;
  const at = (place, minute) => {
    window.stand(place, minute);
    return sat();
  };
  const out = { hawker: at("hawker", 1260), bay: at("bay_jetty", 480), street: at("bus_stop", 1260) }; // prettier-ignore
  window.KQ.Game.S.frozen = false;
  window.__kq.goHome({ instant: true });
  window.__kq.step(300, true);
  window.KQ.Game.S.frozen = true;
  out.home = sat();
  const desk = window.KQ.EFFECTS_LOOKS;
  const { sharpness } = desk;
  desk.sharpness = Infinity; // both pictures of one size
  const off = window.shot(false);
  out.homeNeutral = window.differ(off, window.shot(true, {})).mean;
  out.homeFull = window.differ(off, window.shot(true)).mean;
  desk.sharpness = sharpness;
  return out;
}

test("the look follows the hero to the hawker centre, the bay and home; the picture follows the window", async ({
  browser,
}) => {
  const page = await boot(browser, STILL + "&fx=1", { ratio: 2 });
  await expect.poll(() => page.evaluate(() => window.KQ.Game.Home.home().ready()), { timeout: 60_000 }).toBe(true); // prettier-ignore
  const seen = await page.evaluate(walkPlaces);
  expect(seen).toMatchObject({ hawker: 70, bay: 80, street: 60, home: 90 });
  expect(seen.homeNeutral, "at home without any strength: the game's own picture").toBeLessThan(1);
  expect(seen.homeFull).toBeGreaterThan(1);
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
  const page = await boot(browser, GAME + "?q=high&fx=1&autoq=0", {
    ratio: 2,
    viewport: { width: 240, height: 150 },
  });
  await page.evaluate(function () {
    const s = window.KQ.Game.S;
    window.KQ.Game.Settings.prefs.autoQuality = true;
    s.autoQ = true; // only now: a slow machine would step back before the log begins
    window.KQ.Game.BootStream.making = () => false; // the monitor waits for the town to be built: not what is asked here
    window.KQ.EFFECTS_LOOKS.sharpness = 1.25;
    window.KQ.Game.Loop.resize();
    window.log = [[window.__kq.effects().on, s.quality, s.renderer.getPixelRatio()]];
    // a device of 20 frames a second, whatever this machine can do
    setInterval(function () {
      s.avgDt = 0.05;
      s.stalls = 9; // on a slow machine every frame is a long one: they count, as several in a row do
      const now = [window.__kq.effects().on, s.quality, s.renderer.getPixelRatio()];
      if (String(now) !== String(window.log[window.log.length - 1])) window.log.push(now);
    }, 5);
  });
  await expect.poll(() => page.evaluate(() => window.log.length), { timeout: 90_000 }).toBeGreaterThan(2); // prettier-ignore
  expect(await page.evaluate(() => window.log.slice(0, 3))).toEqual([
    [true, "high", 1.25],
    [false, "high", 1.25], // no more pixels than before, although the screen has 2
    [false, "med", 1.25],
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
  // a name every object knows is no answer: the owner's switch decides
  const odd = await boot(browser, STILL + "&fx=constructor");
  const switched = await odd.evaluate(function () {
    return [true, false].map(function (enabled) {
      window.KQ.EFFECTS_LOOKS.enabled = enabled;
      return window.__kq.effects().on;
    });
  });
  expect(switched).toEqual([true, false]);
  await odd.close();
});

test("the drawing code does not come: the game goes on without the effects", async ({
  browser,
}) => {
  const page = await boot(browser, STILL + "&fx=1", {
    before: () => window.addEventListener("error", (e) => e.target.src && (window.blocked = true), true), // prettier-ignore
    block: "**/effects-passes.js*",
  });
  const seen = await page.evaluate(function () {
    const { calls } = window.shot(true);
    return [window.blocked, calls > 50, window.__kq.effects().tired];
  });
  expect(seen).toEqual([true, true, true]);
  expect(page.errors).toEqual([]);
  await page.close();
});
