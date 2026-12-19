// Kampung Quest camera occlusion (PLAY-018 follow-up, "the wall camera clips"): the camera never ends up behind scenery.
//   At 412x915 (phone portrait, low tier) the camera-to-head sight line hits no opaque, visible mesh, and the hero's
//   head is on screen, at: the void-deck pillars, the four flat corners, the wudu (bathroom) wall corner, a shop's
//   back wall, the flat's lift corridor while praying, and a walk along a railing. The check is exact (a triangle
//   raycast in the page, test only); the game itself uses the boxes in js/game/camera-occlude.js.
//   The cast must stay under 0.3 ms a frame on the low tier.
//   Screenshots: set KQ_SHOTS=<folder> to save cam-*-after.png there.
// Run: PW_PORT=5744 npx playwright test tests/kampung-quest-camera.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import path from "node:path";

const URL = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const PHONE = { width: 412, height: 915 };
test.describe.configure({ mode: "serial", timeout: 420_000 });

async function boot(browser) {
  const ctx = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(URL);
  await expect
    .poll(() => page.evaluate(() => window.__kq?.loaded), { timeout: 150_000 })
    .toBe(true);
  await page.locator("#kq button.primary").first().click();
  await expect.poll(() => page.evaluate(() => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => {
    window.__kq.step(500);
    window.__kq.greetChance(0);
    window.__kq.setMinute(8 * 60);
  });
  return { ctx, page };
}

/**
 * Test only: the first visible, opaque, non-hero mesh between the hero's head and the camera (exact triangles),
 * or null when the sight line is clear. Sky and glass are not walls.
 */
async function sightLine(page) {
  return page.evaluate(() => {
    const S = window.KQ.Game.S;
    const T = window.THREE;
    const hero = new Set();
    S.player.group.traverse((o) => hero.add(o));
    const shown = (o) => {
      for (let p = o; p; p = p.parent) if (!p.visible) return false;
      return true;
    };
    const meshes = [];
    S.scene.traverse((o) => {
      if (!o.isMesh || hero.has(o) || !o.material || o.material.transparent) return;
      if (/sky|dome|backdrop/i.test(o.name || "") || !shown(o)) return;
      meshes.push(o);
    });
    const box = new T.Box3().setFromObject(S.player.group);
    const head = new T.Vector3(
      (box.min.x + box.max.x) / 2,
      box.max.y - 0.15,
      (box.min.z + box.max.z) / 2,
    );
    const cam = S.camera.position.clone();
    const dir = cam.clone().sub(head);
    const dist = dir.length();
    const ray = new T.Raycaster(head, dir.normalize(), 0.05, dist - 0.05);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) return null;
    const chain = [];
    for (let p = hit.object; p && chain.length < 4; p = p.parent) {
      chain.push(`${p.name || p.type}${p.matrixAutoUpdate === false ? "(static)" : ""}`);
    }
    return {
      name: hit.object.name || hit.object.type,
      chain,
      at: Number(hit.distance.toFixed(2)),
      dist: Number(dist.toFixed(2)),
    };
  });
}

/** Let the camera settle for a little over a second of game time. */
async function settle(page, frames = 6) {
  for (let i = 0; i < frames; i += 1) await page.evaluate(() => window.__kq.step(300));
}

/** Free spots for the hero beside colliders of `kind`: the hero stands `gap` m off the box and faces away from it. */
async function spotsBeside(page, kind, gap = 0.9, max = 2) {
  return page.evaluate(
    ([kind, gap, max]) => {
      const G = window.KQ.Game;
      const cols = G.S.world.colliders.filter((c) => c.kind === kind);
      const out = [];
      for (const c of cols) {
        if (out.length >= max) break;
        const cx = (c.minX + c.maxX) / 2;
        const cz = (c.minZ + c.maxZ) / 2;
        const hx = (c.maxX - c.minX) / 2;
        const hz = (c.maxZ - c.minZ) / 2;
        for (const [ux, uz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const reach = (ux ? hx : hz) + gap;
          const x = cx + ux * reach;
          const z = cz + uz * reach;
          if (G.Collide.blockedAt(G.S.world.colliders, x, z, G.Player.RADIUS)) continue;
          out.push({ x, z, h: Math.atan2(ux, uz) }); // heading away from the box: the box is behind the hero
          break;
        }
      }
      return out;
    },
    [kind, gap, max],
  );
}

/** Put the hero at (x, z) facing h, with the camera straight behind (the follow view). */
async function placeBehind(page, spot) {
  await page.evaluate(({ x, z, h }) => {
    window.__kq.place(x, z, h, true);
    window.KQ.Game.Camera.snapBehind(h);
  }, spot);
}

async function heroHeadOnScreen(page) {
  const hs = await page.evaluate(() => window.__kq.heroScreen());
  expect(hs.head.ok, "the hero's head is in front of the camera").toBe(true);
  expect(
    hs.head.x >= 0 && hs.head.x <= PHONE.width && hs.head.y >= 0 && hs.head.y <= PHONE.height,
    "the hero's head is on screen",
  ).toBe(true);
}

async function snap(page, name) {
  const dir = process.env.KQ_SHOTS;
  if (dir) await page.screenshot({ path: path.join(dir, name) });
}

/** The camera has a clear view of the hero's head: the exact sight line is clear and the head is on screen. */
async function expectClearView(page, label, shotName) {
  await settle(page);
  const hit = await sightLine(page);
  expect(hit, `${label}: the sight line hits nothing opaque`).toBeNull();
  await heroHeadOnScreen(page);
  await snap(page, shotName);
}

test("void deck pillars: the pillar behind the hero never comes between the camera and the head", async ({
  browser,
}) => {
  const { ctx, page } = await boot(browser);
  const spots = await spotsBeside(page, "pillar", 0.9, 2);
  expect(spots.length, "two free spots beside void-deck pillars").toBeGreaterThanOrEqual(2);
  for (const [i, spot] of spots.entries()) {
    await placeBehind(page, spot);
    await expectClearView(
      page,
      `void-deck pillar ${i + 1}`,
      `cam-voiddeck-after${i ? "-" + (i + 1) : ""}.png`,
    );
  }
  await ctx.close();
});

/** The flat's walls (its shop-wall colliders near the flat's origin) give the room box; its corners are the test spots. */
async function flatCorners(page) {
  return page.evaluate(() => {
    const G = window.KQ.Game;
    const walls = G.S.world.colliders.filter(
      (c) => c.kind === "shop-wall" && Math.abs((c.minZ + c.maxZ) / 2 - 140) < 15,
    );
    const minX = Math.min(...walls.map((c) => c.minX)) + 0.6;
    const maxX = Math.max(...walls.map((c) => c.maxX)) - 0.6;
    const minZ = Math.min(...walls.map((c) => c.minZ)) + 0.6;
    const maxZ = Math.max(...walls.map((c) => c.maxZ)) - 0.6;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const free = (x, z) => !G.Collide.blockedAt(G.S.world.colliders, x, z, G.Player.RADIUS);
    return [
      [minX, minZ],
      [maxX, minZ],
      [minX, maxZ],
      [maxX, maxZ],
    ].map(([x0, z0]) => {
      // the nearest free spot within 1.2 m of the corner (furniture may stand in the corner itself)
      let spot = null;
      for (let d = 0; d <= 1.2 && !spot; d += 0.2) {
        for (let a = 0; a < 16 && !spot; a += 1) {
          const x = x0 + Math.sign(cx - x0) * Math.abs(Math.cos(a * 0.4)) * d;
          const z = z0 + Math.sign(cz - z0) * Math.abs(Math.sin(a * 0.4)) * d;
          if (free(x, z)) spot = { x, z };
        }
      }
      const x = spot ? spot.x : x0;
      const z = spot ? spot.z : z0;
      return { x, z, h: Math.atan2(cx - x, cz - z), free: Boolean(spot) }; // the corner behind the hero, the room in front
    });
  });
}

test("flat corners (all four): a ritual camera in the corner pulls in and the head stays on screen", async ({
  browser,
}) => {
  const { ctx, page } = await boot(browser);
  await page.evaluate(() => {
    window.__kq.goHome({ instant: true });
    window.__kq.skipHome();
  });
  await settle(page, 3);
  const corners = await flatCorners(page);
  for (const [i, c] of corners.entries()) {
    expect(c.free, `corner ${i + 1} is a free spot`).toBe(true);
    await page.evaluate(({ x, z, h }) => {
      const G = window.KQ.Game;
      G.S.player.pos.set(x, G.S.player.pos.y, z);
      G.Player.place(G.S.player, x, z, h, G.S.world.heightAt);
      G.Camera.shot(G.Shots.frame("front", { x, y: G.S.player.pos.y, z, heading: h }, "qiyam"));
    }, c);
    await expectClearView(
      page,
      `flat corner ${i + 1}`,
      i === 0 ? "cam-flat-corner-after.png" : `cam-flat-corner-${i + 1}-after.png`,
    );
    await page.evaluate(() => window.KQ.Game.Camera.clearShot());
  }
  await ctx.close();
});

test("wudu (bathroom) wall corner: the camera stays behind the wall's near side and the head is clear", async ({
  browser,
}) => {
  const { ctx, page } = await boot(browser);
  const spots = await spotsBeside(page, "wudu-wall", 0.9, 1);
  expect(spots.length, "a free spot beside the wudu wall").toBe(1);
  await placeBehind(page, spots[0]);
  await expectClearView(page, "wudu wall", "cam-bathroom-after.png");
  await ctx.close();
});

test("shop interior: a shop's back wall never comes between the camera and the hero", async ({
  browser,
}) => {
  const { ctx, page } = await boot(browser);
  const spots = await spotsBeside(page, "shop-back", 0.9, 1);
  expect(spots.length, "a free spot inside a shop").toBe(1);
  await placeBehind(page, spots[0]);
  await expectClearView(page, "shop interior", "cam-shop-after.png");
  await ctx.close();
});

test("lift corridor while praying: the camera stays out of the walls and the hero's head is on screen", async ({
  browser,
}) => {
  const { ctx, page } = await boot(browser);
  await page.evaluate(() => {
    window.__kq.goHome({ instant: true });
    window.__kq.skipHome();
  });
  await page.evaluate(() => {
    const G = window.KQ.Game;
    const P = G.S.player;
    G.Camera.shot(
      G.Shots.frame("front", { x: P.pos.x, y: P.pos.y, z: P.pos.z, heading: P.heading }, "qiyam"),
    );
  });
  await expectClearView(page, "lift corridor, praying", "cam-lift-pray-after.png");
  await ctx.close();
});

test("a walk along a railing: at each step the railing does not come between the camera and the head", async ({
  browser,
}) => {
  const { ctx, page } = await boot(browser);
  const spots = await page.evaluate(() => {
    const G = window.KQ.Game;
    const T = window.THREE;
    const rails = [];
    G.S.world.group.traverse((o) => {
      if (o.isMesh && /^batch:railing/.test(o.name || "") && rails.length < 1) rails.push(o);
    });
    const box = new T.Box3().setFromObject(rails[0]);
    const cx = (box.min.x + box.max.x) / 2;
    const cz = (box.min.z + box.max.z) / 2;
    const alongX = box.max.x - box.min.x >= box.max.z - box.min.z;
    const out = [];
    for (const t of [-0.3, 0, 0.3]) {
      const x = alongX ? cx + t * (box.max.x - box.min.x) : cx + 0.9;
      const z = alongX ? cz + 0.9 : cz + t * (box.max.z - box.min.z);
      if (G.Collide.blockedAt(G.S.world.colliders, x, z, G.Player.RADIUS)) continue;
      out.push({ x, z, h: alongX ? 0 : Math.PI / 2 }); // facing away from the railing (the rail is behind)
    }
    return out;
  });
  expect(spots.length, "railing spots are free").toBeGreaterThanOrEqual(2);
  for (const [i, spot] of spots.entries()) {
    await placeBehind(page, spot);
    await expectClearView(
      page,
      `railing step ${i + 1}`,
      i === 0 ? "cam-railing-after.png" : `cam-railing-${i + 1}-after.png`,
    );
  }
  await ctx.close();
});

test("a thin piece of scenery that blocks the camera fades to 75% and comes back", async ({
  browser,
}) => {
  const { ctx, page } = await boot(browser);
  const r = await page.evaluate(() => {
    const G = window.KQ.Game;
    const idx = G.CamOcclude.indexFor(G.S.world.group);
    const box = idx.boxes.find(
      (b) =>
        b.mesh &&
        !b.mesh.isInstancedMesh &&
        !/^batch:/.test(b.mesh.name || "") &&
        Math.min(b.maxX - b.minX, b.maxZ - b.minZ) < 0.6 &&
        b.maxY - b.minY > 0.5,
    );
    if (!box) return null;
    const mesh = box.mesh;
    const orig = mesh.material;
    G.CamOcclude.blocking(box);
    const faded = {
      transparent: mesh.material.transparent,
      opacity: mesh.material.opacity,
      same: mesh.material === orig,
    };
    for (let i = 0; i < 3; i += 1) G.CamOcclude.tick(0.05);
    const held = mesh.material !== orig;
    for (let i = 0; i < 10; i += 1) G.CamOcclude.tick(0.1);
    return { name: mesh.name, faded, held, restored: mesh.material === orig };
  });
  expect(r, "a thin, un-batched piece of scenery exists").not.toBeNull();
  expect(r.faded.transparent, "it becomes transparent").toBe(true);
  expect(r.faded.opacity, "at 25% transparency").toBeCloseTo(0.75, 2);
  expect(r.faded.same, "the material is a copy, not the shared original").toBe(false);
  expect(r.held, "it stays faded while it blocks").toBe(true);
  expect(r.restored, "and comes back once it stops blocking").toBe(true);
  await ctx.close();
});

test("the occlusion cast stays under 0.3 ms a frame on the low tier", async ({ browser }) => {
  const { ctx, page } = await boot(browser);
  for (let i = 0; i < 120; i += 1) await page.evaluate(() => window.__kq.step(16));
  const s = await page.evaluate(() =>
    window.KQ.Game.CamOcclude ? window.KQ.Game.CamOcclude.stats() : null,
  );
  expect(s, "the occluder index exists").not.toBeNull();
  expect(s.casts, "casts were recorded").toBeGreaterThan(0);
  expect(s.castMs / s.casts, "average cast ms per frame").toBeLessThan(0.3);
  await ctx.close();
});
