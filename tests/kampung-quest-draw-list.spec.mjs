// Kampung Quest, PLAY-045 (a lighter hawker centre): what a frame leaves out must never be missed.
//   - the same moment drawn with everything and drawn as the game does is the same picture, pixel for pixel, in several
//     places, four ways, at noon and with the long shadows of morning and evening;
//   - the check can fail: with the room around people and vehicles taken away, pictures differ;
//   - after a frame everything is switched on again, and a neighbour who moved unseen is drawn in the new posture.
// Feature record: features/kampung-quest-light-hawker/. Run:
//   PW_PORT=5871 npx playwright test tests/kampung-quest-draw-list.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** Open a region, start playing and set up a small picture. Returns: the page. */
async function boot(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  await page.goto(url);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, installShot);
  await kq(page, installCompare);
  return page;
}

/** Page side: a small picture, and window.shot(answers) that draws the moment once more by the given answers to "can it be seen?". */
function installShot() {
  const G = window.KQ.Game;
  const { Sight } = window.KQ.WorldParts;
  const [W, H] = [320, 180];
  const real = { ...Sight };
  const s = G.S;
  s.frozen = true;
  s.renderer.setPixelRatio(1);
  s.renderer.setSize(W, H, false);
  G.Camera.resize(W, H, W / H);
  const gl = s.renderer.getContext();
  window.shot = function (answers) {
    Object.assign(Sight, answers);
    s.paused = true;
    G.Loop.frame(0);
    s.paused = false;
    Object.assign(Sight, real);
    const px = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return { px, calls: s.renderer.info.render.calls };
  };
}

/**
 * Page side: window.compare(place, minute, slack) draws four ways, with everything and as the game does, and counts the
 * colour values that differ by more than `slack` steps of 255.
 */
function installCompare() {
  const G = window.KQ.Game;
  const { shot } = window;
  const { sphere } = window.KQ.WorldParts.Sight;
  const everything = { sphere: () => true, box: () => true };
  const off = (a, b, slack) =>
    a.px.reduce((n, v, i) => n + (Math.abs(v - b.px[i]) > slack ? 1 : 0), 0);
  /** Draw until two pictures are the same: after a jump in time the light of Makkah eases in, drawing by drawing. */
  const settled = function (slack) {
    let last = shot(everything);
    for (let i = 0; i < 40; i += 1) {
      for (let k = 0; k < 6; k += 1) G.S.world.update(0, { minute: G.S.sim.clock.minute });
      const next = shot(everything);
      if (!off(last, next, slack)) return next;
      last = next;
    }
    return last;
  };
  window.compare = function (place, minute, slack) {
    window.__kq.setMinute(minute);
    window.__kq.teleport(place);
    return [0, 1.6, 3.1, 4.7].map(function (yaw) {
      G.Camera.state.yaw = yaw;
      for (let i = 0; i < 4; i += 1) G.Loop.frame(1 / 30, i < 3);
      const all = settled(slack);
      const game = shot({});
      const none = shot({ sphere: (x, y, z) => sphere(x, y, z, -4) });
      const bare = shot({ box: () => false });
      const [diff, broken, noShade] = [game, none, bare].map((p) => off(all, p, slack));
      return {
        at: `${place} ${minute} ${yaw}`,
        diff,
        broken,
        noShade,
        saved: all.calls - game.calls,
      };
    });
  };
}

const PLACES = {
  Singapore: { url: GAME, views: [["hawker", 720], ["hawker", 450], ["hawker", 1110], ["bus_stop", 1110]] }, // prettier-ignore
  "Singapore, medium": { url: GAME.replace("q=low", "q=med"), views: [["hawker", 1110]] },
  // the last steps of its easing light: one step of 255 is let pass there
  Makkah: {
    slack: 1, url: GAME + "&region=haramain", views: [[null, 720], [null, 1060]] }, // prettier-ignore
};

for (const [name, { url, views, slack = 0 }] of Object.entries(PLACES)) {
  test(`${name}: what is left out of a frame cannot be seen`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await boot(browser, url);
    const rows = [];
    for (const [place, minute] of views) {
      const at = place || (await kq(page, () => Object.keys(window.KQ.Game.S.world.pois)[0]));
      rows.push(...(await kq(page, ([p, m, n]) => window.compare(p, m, n), [at, minute, slack])));
    }
    console.log(`[PLAY-045] ${name}:`, JSON.stringify(rows));
    expect(rows.filter((r) => r.diff).map((r) => `${r.at}: ${r.diff}`)).toEqual([]);
    expect(
      rows.reduce((n, r) => n + r.saved, 0),
      "draw calls saved",
    ).toBeGreaterThan(0);
    if (name === "Singapore")
      expect(
        rows.some((r) => r.broken > 0),
        "too little room is noticed",
      ).toBe(true);
    expect(
      rows.some((r) => r.noShade > 0),
      "a missing shadow is noticed",
    ).toBe(true);
    await page.close();
  });
}

test("a frame leaves everything switched on, and joints that moved unseen are sent again", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const page = await boot(browser, GAME);
  const r = await kq(page, () => {
    const G = window.KQ.Game;
    const { Sight } = window.KQ.WorldParts;
    window.__kq.setMinute(720);
    window.__kq.teleport("hawker");
    G.Loop.frame(1 / 30);
    G.S.paused = true; // from here on a frame only draws
    const seen = () => G.S.scene.children.map((o) => o.visible);
    const A = G.S.npcs.agents.find((a) => a.group.visible && a.rig.villagerBody);
    const { sphere } = Sight;
    const before = seen();
    Sight.sphere = () => false;
    G.Loop.frame(0);
    const after = seen();
    const { skeleton } = A.rig.villagerBody;
    const old = Array.from(skeleton.boneMatrices);
    A.rig.armL.rotation.x += 1;
    A.group.matrixWorldAutoUpdate = true;
    A.rig.still = true; // as if the last pose had been a while ago
    G.Loop.frame(0);
    const unseen = Array.from(skeleton.boneMatrices);
    Sight.sphere = () => true;
    G.Loop.frame(0);
    Sight.sphere = sphere;
    const moved = (a, b) => a.some((v, i) => Math.abs(v - b[i]) > 1e-4);
    return {
      same: before.every((v, i) => v === after[i]),
      root: A.rig.root.visible,
      unseen: moved(old, unseen),
      drawn: moved(old, Array.from(skeleton.boneMatrices)),
    };
  });
  expect(r).toEqual({ same: true, root: true, unseen: false, drawn: true });
  await page.close();
});

test("the title backdrop's shadows, drawn once for all its views, leave out nothing", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const page = await boot(browser, GAME);
  const asked = await kq(page, () => {
    const { S, Loop } = window.KQ.Game;
    const { Sight } = window.KQ.WorldParts;
    const { box } = Sight;
    let n = 0;
    Sight.box = (b) => ((n += 1), box(b));
    S.paused = true;
    Loop.frame(0);
    const inGame = n;
    S.renderer.render(S.scene, S.camera); // as the backdrop does (boot.js titleOrbit)
    Sight.box = box;
    return { inGame: inGame > 0, outside: n - inGame };
  });
  expect(asked).toEqual({ inGame: true, outside: 0 });
  await page.close();
});
