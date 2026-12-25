// Kampung Quest, PLAY-036: Ta'if, the third town of the "haramain" world. One booted page:
//   - it loads without errors and the modelled Ta'if assets stand in it;
//   - every place is clear of walls and can be walked to from the cable car station;
//   - the cable car goes down to Makkah and back up, and "Skip" ends it at once, never leaving the hero held;
//   - the prayer in the mosque faces west (Makkah lies to the west of Ta'if);
//   - the Ta'if courses run over free ground; low tier stays at 400 draw calls or fewer.
// Run: PW_PORT=5861 npx playwright test tests/kampung-quest-taif.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { followArrow } from "./kq-mission-arrow.mjs";
import { reach } from "./kq-reach.mjs";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low&region=haramain";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const MAX_CALLS = 400;
const errors = [];
/** Outside the cable car station (teleport() only knows the places of the town the hero is in). */
const STATION = [1043.2, -19.8];
let page;

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(GAME);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.setMinute(600));
});

test.afterAll(async () => page.close());

/** Page side: ride from where the hero stands; step until it ends (or `skipAt` seconds, then skip). */
function ride(skipAt) {
  const G = window.KQ.Game;
  if (!G.CableRide.ride()) return { started: false };
  let t = 0;
  const step = (n) => {
    for (let i = 0; i < n && G.CableRide.busy(); i += 1, t += 0.1) window.__kq.step(100, true);
  };
  step(skipAt ? skipAt * 10 : 600);
  const skippable = G.CableRide.busy();
  if (skipAt && skippable) {
    G.HomeSeq.skip();
    step(20);
  }
  const p = G.S.player;
  return {
    started: true,
    skippable,
    busy: G.CableRide.busy(),
    locked: p.locked,
    city: G.S.world.city(),
    blocked: Boolean(G.Collide.blockedAt(G.S.world.colliders, p.pos.x, p.pos.z, 0.3)),
  };
}

test("Ta'if loads and is built from its models", async () => {
  const missing = await kq(page, () => {
    const E = window.KQ.WorldParts.Env;
    const inside = ["tf_window", "tf_crest", "tf_bottle", "tf_cabin"]; // used inside others / moved by hand
    return Object.keys(window.KQ.EnvData.taif.t).filter((k) => !E.count(k) && !inside.includes(k));
  });
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test("every place is free and can be walked to", async () => {
  const want = await kq(page, () => {
    const w = window.KQ.Game.S.world;
    const pois = w.poisOf("taif");
    const out = Object.keys(pois).map((id) => [id, pois[id].pos.x, pois[id].pos.z]);
    window.KQ.ShopSpots.list("haramain").forEach((s) => {
      const at = Object.values(s.spots)[0];
      out.push([s.id, at.x, at.z]);
    });
    return out.filter(([, x]) => x > 1028);
  });
  expect(want.map((o) => o[0])).toContain("taif_rosehouse"); // its visit is played in the visits spec
  const box = [1028, -90, 1240, 90];
  expect((await kq(page, reach, { from: STATION, box, want })).missing).toEqual([]);
  const points = await kq(page, () => {
    const w = window.KQ.Game.S.world;
    const pois = w.poisOf("taif");
    return Object.keys(pois).filter((id) =>
      window.KQ.Game.Collide.blockedAt(w.colliders, pois[id].pos.x, pois[id].pos.z, 0.3),
    );
  });
  expect(points, "places inside a wall").toEqual([]);
});

test("the cable car goes down and up, and can be skipped", async () => {
  await kq(page, ([x, z]) => window.__kq.place(x, z, 0), STATION);
  const down = await kq(page, ride, 0);
  expect(down).toMatchObject({ started: true, busy: false, locked: false, city: "makkah" });
  expect(down.blocked).toBe(false);
  const up = await kq(page, ride, 8);
  expect(up).toMatchObject({ started: true, skippable: true, busy: false, locked: false });
  expect(up.city).toBe("taif");
  expect(up.blocked).toBe(false);
});

test("people are about in every part of the town", async () => {
  const thin = await kq(page, () => {
    const out = [];
    const G = window.KQ.Game;
    const places = G.S.world.poisOf("taif");
    window.__kq.setMinute(620);
    const ids = [
      "rose_terraces",
      "rose_house",
      "shubra_palace",
      "viewpoint",
      "taif_souq",
      "taif_garden",
    ];
    ids.forEach((id) => {
      const { x, z } = places[id].pos;
      window.__kq.place(x, z, 0, true);
      window.__kq.step(400, true);
      const near = G.S.crowd.members.filter((m) => Math.hypot(m.x - x, m.z - z) < 25).length;
      if (near < 6) out.push(id + " " + near);
    });
    return out;
  });
  expect(thin).toEqual([]);
});

test("the courses of the Ta'if missions run over free ground", async () => {
  const bad = await kq(page, () => {
    const G = window.KQ.Game;
    const list = Object.values(window.KQ.Sim.COURSES).filter((c) => c.city === "taif");
    return list.flatMap((c) =>
      c.at
        .filter(([x, z]) => G.Collide.blockedAt(G.S.world.colliders, x, z, 0.4))
        .map((p) => c.id + " " + p),
    );
  });
  expect(bad).toEqual([]);
});

test("the arrow leads through every mission of Ta'if to its party", async () => {
  const ids = await kq(page, () => {
    window.__kq.allMissions(true); // not only today's
    window.__kq.place(1043.2, -19.8, 0);
    const all = window.KQ.Sim.MISSIONS_FLEX.filter((m) => m.id.startsWith("tf_"));
    // (those on the move are played in kampung-quest-missions-go.spec.mjs)
    return all.filter((m) => m.steps.every((s) => s.type !== "course")).map((m) => m.id);
  });
  expect(ids.length).toBeGreaterThanOrEqual(2);
  for (const id of ids)
    expect(await kq(page, followArrow, id), id).toEqual({ bad: [], over: true, party: id });
});

test("the prayer in the mosque faces west", async () => {
  const facing = await kq(page, () => {
    const G = window.KQ.Game;
    window.__kq.place(1043.2, -19.8, 0);
    window.__kq.step(100);
    window.__kq.place(1176.5, 16.2, Math.PI); // at the men's second tap
    window.__kq.forcePrayer("zohor");
    window.__kq.step(500);
    G.PrayerFlow.next();
    for (let i = 0; i < 40 && G.PrayerFlow.wuduNeeded(); i += 1) {
      window.__kq.step(1500, true);
      G.PrayerFlow.pickTile(0);
    }
    window.__kq.step(3000, true);
    window.__kq.teleport("taif_hall");
    G.PrayerFlow.next();
    window.__kq.step(1500, true);
    const h = G.S.player.heading;
    return { wudu: G.PrayerFlow.wuduNeeded(), x: Math.sin(h), z: Math.cos(h) };
  });
  expect(facing.wudu).toBe(false);
  expect(facing.x).toBeCloseTo(-1, 2);
  expect(facing.z).toBeCloseTo(0, 2);
});

/** Page side: the most draw calls from a few places, four ways each. */
function sweep(ids) {
  const k = window.__kq;
  const G = window.KQ.Game;
  const r = G.S.renderer;
  let worst = { calls: 0, where: "" };
  const size = r.getSize(new window.THREE.Vector2());
  r.setSize(160, 90, false); // calls do not depend on the size, and a software renderer fills the frames one by one
  k.place(1043.2, -19.8, 0);
  k.step(100);
  ids.forEach((id) => {
    k.teleport(id);
    [0, 1.57, 3.14, 4.71].forEach((yaw) => {
      const at = k.state().pos;
      k.place(at.x, at.z, yaw);
      k.step(100);
      r.info.reset();
      r.render(G.S.scene, G.S.camera);
      if (r.info.render.calls > worst.calls)
        worst = { calls: r.info.render.calls, where: id + " " + yaw };
    });
  });
  r.setSize(size.x, size.y, false);
  return worst;
}

test("low tier: every place stays within the draw budget", async () => {
  await page.reload();
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.setMinute(600));
  const worst = await kq(page, sweep, [
    "taif_station",
    "viewpoint",
    "rose_house",
    "taif_souq",
    "palace_museum",
    "shubra_palace",
    "taif_hall",
    "taif_garden",
  ]);
  expect(worst.calls, worst.where).toBeLessThanOrEqual(MAX_CALLS);
  expect(errors).toEqual([]);
});

test("a hero saved in Ta'if wakes up there", async () => {
  test.setTimeout(240_000); // it boots a second time
  const saved = await kq(page, () => {
    const G = window.KQ.Game;
    window.__kq.place(1164, -43, Math.PI, true); // before the palace
    window.__kq.step(100, true);
    G.Loop.save();
    return { x: G.S.player.pos.x, z: G.S.player.pos.z };
  });
  await page.reload();
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  const now = await kq(page, () => {
    const { S } = window.KQ.Game;
    return { x: S.player.pos.x, z: S.player.pos.z, city: S.world.city(), locked: S.player.locked };
  });
  expect(Math.hypot(now.x - saved.x, now.z - saved.z)).toBeLessThan(3);
  expect(now).toMatchObject({ city: "taif", locked: false });
  expect(errors).toEqual([]);
});
