/* ============================================================================
 * FILE: stage.mjs
 * PURPOSE: Drive the running game for shoot.mjs: open a page, hide the HUD, stand the hero near a
 *          subject so it is built, set the camera by hand, render one frame and save it.
 * NOTE: The functions given to page.evaluate run inside the game, not in Node.
 * ========================================================================== */
/* global KQ, __kq */
import { PROPS } from "./props.mjs";

/** Open the game, press Start and hide everything but the canvas. */
export async function openGame(browser, { port, region, hero = "dani", width, height }) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => console.error("page:", e.message));
  const where = region === "haramain" ? "&region=haramain" : "";
  const url = `http://localhost:${port}/games/kampung-quest/index.html`;
  await page.goto(`${url}?still=1&autoq=0&q=high&hero=${hero}${where}`);
  await page.waitForFunction(() => window.__kq?.loaded, null, { timeout: 100000 });
  await page.click("#kqStart");
  await page.waitForFunction(() => window.__kq.ready);
  await page.addStyleTag({
    content: "#kq>*:not(canvas):not(.kq-stage){visibility:hidden!important}",
  });
  await page.evaluate(PROPS);
  return page;
}

/** Stand the hero at `spec.near` and step until the town around is built and settled. */
async function settle(page, spec) {
  await page.evaluate(({ minute, near, look }) => {
    const [x, z] = near || [look[0], look[2]];
    __kq.setMinute(minute || 660, true);
    __kq.place(x, z, 0, true);
    __kq.step(400, true);
  }, spec);
  for (let i = 0; i < 80; i++) {
    const busy = await page.evaluate(() => {
      __kq.step(100, true);
      return Boolean(KQ.WorldParts.Stream?.pending());
    });
    if (!busy) break;
    await page.waitForTimeout(60);
  }
  await page.evaluate(() => __kq.step(600, true));
}

/**
 * In the game: hide the hero, the beacons, arrows and stars (none of them belongs in a picture), and
 * whatever `hide` names: the start of a scene object's name ("npc-", "crowd", "vehicle-").
 */
function clearStage(hide) {
  const S = KQ.Game.S;
  __kq.step(16);
  KQ.Game.Defer.flush();
  KQ.Game.CourseLook.hide();
  S.scene.children.filter((o) => o.name === "shot-prop").forEach((o) => S.scene.remove(o));
  S.player.group.visible = false;
  const M = S.markers || {};
  ["mission", "mosque", "food", "goto", "trail", "way"].forEach((k) => {
    if (M[k]) M[k].visible = false;
  });
  Object.values(M.stars || {}).forEach((s) => (s.visible = false));
  S.scene.children.forEach((o) => {
    if (hide.some((h) => o.name.startsWith(h))) o.visible = false;
  });
}

/** In the game: aim the camera (x, y, z of eye and look) and draw one frame. */
function render({ eye, look, fov, exposure }) {
  const S = KQ.Game.S;
  S.renderer.toneMappingExposure = exposure || 0.95; // 0.95 is the game's own
  const c = S.camera;
  c.clearViewOffset();
  c.fov = fov || 45;
  c.near = 0.05;
  c.aspect = window.innerWidth / window.innerHeight;
  c.position.set(...eye);
  c.up.set(0, 1, 0);
  c.lookAt(new THREE.Vector3(...look));
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
  S.renderer.setRenderTarget(null);
  S.renderer.info.reset(); // a new frame number, or skinned figures keep the bones of the last step
  S.renderer.render(S.scene, c);
}

/**
 * Take one picture. spec: { eye, look, fov?, exposure?, near?, minute?, hide?, prop?: [name, ...args] }.
 * `props` are the in-game builders (see props.mjs), already installed as window.__props.
 */
export async function takeShot(page, spec, path) {
  await settle(page, spec);
  await page.evaluate(clearStage, spec.hide || []);
  const view = await page.evaluate(
    ([prop, spec2]) => (prop ? window.__props[prop[0]](spec2, ...prop.slice(1)) : null),
    [spec.prop || null, spec],
  );
  await page.evaluate(render, { ...spec, ...view });
  await page.screenshot({ path });
}

/** In the game: nothing but the hero and the lights, in a pose, seen from `yaw` round him. */
function posed({ yaw, pose, t }) {
  const S = KQ.Game.S;
  const hero = S.player.group;
  S.scene.children.forEach((o) => (o.visible = o === hero || Boolean(o.isLight)));
  hero.visible = true;
  S.scene.fog.near = 900;
  S.scene.fog.far = 999;
  S.player.rig.still = false;
  KQ.Figures.pose(S.player.rig, pose, t);
  hero.updateMatrixWorld(true);
  const at = S.player.pos;
  const c = S.camera;
  c.clearViewOffset();
  c.fov = 20;
  c.aspect = window.innerWidth / window.innerHeight;
  c.position.set(at.x + Math.sin(yaw) * 4.6, at.y + 0.95, at.z + Math.cos(yaw) * 4.6);
  c.lookAt(at.x, at.y + 0.72, at.z);
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
}

/** In the game: draw the posed hero in front of a flat ground of `colour`. */
function onGround(colour) {
  const S = KQ.Game.S;
  S.scene.background = new THREE.Color(colour);
  S.renderer.info.reset();
  S.renderer.render(S.scene, S.camera);
}

/** Stand the hero in the open at midday, facing the camera's side of the world. */
export async function figureStage(page) {
  await settle(page, { minute: 780, near: [817, -62], look: [817, 0, -62] });
  await page.evaluate(() => __kq.step(16));
}

/** One figure, drawn on black and then on white (sheets.py makes the alpha from the two). */
export async function takeFigure(page, spec, base) {
  await page.evaluate(posed, spec);
  for (const [name, colour] of [
    ["black", "#000000"],
    ["white", "#ffffff"],
  ]) {
    await page.evaluate(onGround, colour);
    await page.screenshot({ path: `${base}-${name}.png` });
  }
}
