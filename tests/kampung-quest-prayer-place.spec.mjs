// Kampung Quest: where a prayer happens and who comes near (PLAY-048, features/kampung-quest-solid-world). A prayer started
// nose to the wall, or in the middle of a row, moves to the nearest free floor; the camera never looks out of a wall, a head
// or a neighbour; people on their way in the mosque never walk round the hero in circles; Pudina's forehead is on the floor.
// Run: npx playwright test tests/kampung-quest-prayer-place.spec.mjs
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=med&hero=block";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** Browser-side helpers: run the game, and start a prayer at a place. */
function installPrayer() {
  const G = window.KQ.Game;
  const S = G.S;
  window.__run = (seconds, hz = 20) => {
    for (let i = 0; i < seconds * hz; i += 1) G.Loop.frame(1 / hz, true);
  };
  /** Stand at (x, z), wudu done, and press Pray. */
  window.__prayAt = (x, z, heading = -Math.PI / 2) => {
    const prayer = S.sim.prayer;
    window.__kq.place(x, z, heading);
    const owed = prayer.state().due || (prayer.state().qada[0] || {}).name;
    prayer.startFlow(owed || window.KQ.Sim.Prayer.SUNAT);
    for (let s = prayer.nextWuduStep(); s; s = prayer.nextWuduStep()) prayer.wuduStep(s.id);
    G.PrayerFlow.next();
    window.__run(0.5);
    if (!G.PrayerFlow.state.pui) throw new Error("the prayer did not open");
    const at = G.PrayerFlow.state.praySpot;
    return { x: at.x, z: at.z, heading: at.heading, room: window.__room(at) };
  };
  window.__stop = () => {
    G.UI.closeSheet();
    S.sim.prayer.cancelFlow();
    window.__run(0.5);
  };
}

/** Browser-side: room round a prayer and who stands before the camera, measured without the game's own rules. */
function installMeasures() {
  const S = window.KQ.Game.S;
  /** Measured here, not asked of the game: metres from the line step-onto-the-mat to forehead to the nearest box and person. */
  window.__room = (at) => {
    const line = [];
    for (let d = -0.5; d <= 1; d += 0.1)
      line.push([at.x + Math.sin(at.heading) * d, at.z + Math.cos(at.heading) * d]);
    const gap = (v, lo, hi) => Math.max(lo - v, v - hi, 0);
    const toBox = (c) =>
      Math.min(...line.map(([x, z]) => Math.hypot(gap(x, c.minX, c.maxX), gap(z, c.minZ, c.maxZ))));
    const toOne = (p) => Math.min(...line.map(([x, z]) => Math.hypot(x - p.x, z - p.z)));
    return {
      walls: Math.min(...S.world.colliders.map(toBox)),
      people: Math.min(99, ...window.__still().map(toOne)),
    };
  };
  /** Who stands or sits in one place now. */
  window.__still = () =>
    S.crowd.members
      .filter((m) => m.show > 0.5 && !(m.walker && m.path.length))
      .concat(S.npcs.agents.filter((a) => !a.hidden && a.pose !== "walk"));
  /** Who hides the hero from the camera: near the line of sight, and as tall as it runs there (kneeling people do not reach it). */
  window.__inFront = () => {
    const P = S.player.pos;
    const cam = window.KQ.Game.Camera.state.pos;
    const at = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map((k) => ({
      x: P.x + (cam.x - P.x) * k,
      z: P.z + (cam.z - P.z) * k,
      up: 0.6 + (cam.y - P.y - 0.6) * k,
    }));
    const tall = (p) => (p.pose === "julus" || p.seat ? 1 : 1.6);
    const hides = (p) => at.some((o) => o.up < tall(p) && Math.hypot(o.x - p.x, o.z - p.z) < 0.3);
    // the crowd leaves out whoever is in the way (crowd.js inTheWay): only those who are drawn count
    return window
      .__still()
      .filter((p) => !S.crowd.members.includes(p) || S.crowd.vis.includes(p))
      .filter(hides)
      .map((p) => p.id);
  };
}

/** Browser-side: watch who walks round the hero. */
function installWatch() {
  const G = window.KQ.Game;
  const S = G.S;
  /** Turns (1 = all the way round) each person within 1.3 m walked round the hero, and who stood inside him. */
  window.__watch = (seconds) => {
    const P = S.player.pos;
    const seen = {};
    const inside = {};
    const near = new Set();
    for (let i = 0; i < seconds * 20; i += 1) {
      G.Loop.frame(1 / 20, true);
      const people = S.crowd.members.filter((m) => m.show > 0.5);
      people.concat(S.npcs.agents.filter((a) => !a.hidden)).forEach((o) => {
        const d = Math.hypot(o.x - P.x, o.z - P.z);
        if (d < 4) near.add(o.id);
        if (d < 0.35) inside[o.id] = (inside[o.id] || 0) + 1 / 20;
        if (d > 1.3) return;
        const a = Math.atan2(o.x - P.x, o.z - P.z);
        const s = seen[o.id] || (seen[o.id] = { a, turn: 0 });
        s.turn += Math.atan2(Math.sin(a - s.a), Math.cos(a - s.a)) / (Math.PI * 2);
        s.a = a;
      });
    }
    return {
      near: near.size,
      circling: Object.keys(seen).filter((id) => Math.abs(seen[id].turn) > 0.9),
      inside: Object.keys(inside).filter((id) => inside[id] > 1),
    };
  };
}

let page;
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  page = await browser.newPage({ viewport: { width: 412, height: 840 } });
  await page.goto(GAME);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await kq(page, () => window.__kq.start(true));
  await kq(page, installPrayer);
  await kq(page, installMeasures);
  await kq(page, installWatch);
});
test.afterAll(() => page.close());

test("a prayer started nose to a wall moves to free floor beside it, and is filmed from the open side", async () => {
  await kq(page, () => window.__kq.setMinute(1018, true));
  const walls = [
    [-31.25, -46], // the mosque's outer wall (the owner's screenshot)
    [-31.25, -36],
    [-31.25, -22],
  ];
  for (const [x, z] of walls) {
    const r = await kq(
      page,
      ([X, Z]) => {
        const at = window.__prayAt(X, Z);
        window.__run(3);
        const G = window.KQ.Game;
        const { pos } = G.S.player;
        const { frame } = G.Camera.state;
        const cam = G.Camera.state.pos;
        const out = {
          at,
          moved: Math.hypot(at.x - X, at.z - Z),
          arm: Math.hypot(cam.x - pos.x, cam.z - pos.z) / (frame.dist * Math.cos(frame.pitch)),
        };
        window.__stop();
        return out;
      },
      [x, z],
    );
    expect(r.at.room.walls, `from the wall at ${x},${z}`).toBeGreaterThan(0.3);
    expect(r.at.room.people, `from people at ${x},${z}`).toBeGreaterThan(0.6);
    expect(r.at.heading, "still facing the qibla").toBeCloseTo(-Math.PI / 2, 2);
    expect(r.moved, "no further than it has to be").toBeLessThan(2);
    expect(r.arm, "the camera has its distance").toBeGreaterThan(0.75);
  }
});

test("on free floor the prayer stays exactly where the hero stands", async () => {
  const r = await kq(page, () => {
    window.__kq.setMinute(900, true);
    window.__kq.place(-40.2, -35, -Math.PI / 2);
    window.__run(1);
    const spots = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: -40.2, z: -33 - i }));
    const want = spots.find(function (s) {
      const room = window.__room({ ...s, heading: -Math.PI / 2 });
      return room.walls > 0.5 && room.people > 0.9;
    });
    const at = window.__prayAt(want.x, want.z);
    window.__stop();
    return { at: [at.x, at.z], want: [want.x, want.z] };
  });
  expect(r.at).toEqual(r.want);
});

test("in the full hall nobody stands in the hero, and nobody walks round him in circles", async () => {
  test.setTimeout(240_000);
  const cases = [
    { name: "in a row, before Maghrib", x: -40.2, z: -36, minute: 1134 },
    { name: "on the aisle people come in by", x: -33.6, z: -32, minute: 1133 },
    { name: "behind a row, as people leave", x: -39.05, z: -35, minute: 1157 },
  ];
  for (const c of cases) {
    const { near, ...r } = await kq(
      page,
      (o) => {
        window.__kq.setMinute(o.minute - 4, true);
        window.__kq.place(o.x, o.z, -Math.PI / 2);
        window.__run(3);
        window.__prayAt(o.x, o.z);
        window.__run(3);
        const inFront = window.__inFront();
        const seen = { ...window.__watch(15), inFront };
        window.__stop();
        return seen;
      },
      c,
    );
    expect(near, `${c.name}: people within 4 m`).toBeGreaterThan(2);
    expect(r, c.name).toEqual({ circling: [], inside: [], inFront: [] });
  }
});

test("Pudina prays and washes with his whole hard body: forehead down in sujud, hands at the face in wudu", async () => {
  const r = await kq(page, () => {
    const F = window.KQ.Figures;
    const { rig } = window.KQ.Game.S.player;
    const box = new THREE.Box3();
    const low = (part) => box.setFromObject(rig[part]).min.y;
    const hand = (part) => box.setFromObject(rig[part]).getCenter(new THREE.Vector3());
    const at = (pose) => {
      F.pose(rig, pose, 0.1, 1);
      rig.root.updateMatrixWorld(true);
    };
    at("sujud");
    const out = { forehead: low("head") - Math.min(low("kneeL"), low("kneeR")) };
    at("idle");
    const idle = hand("handR").y;
    out.raised = ["wudu_mouth", "wudu_nose", "wudu_face", "wudu_head", "wudu_ears"].map((pose) => {
      at(pose);
      return hand("handR").y - idle;
    });
    return out;
  });
  expect(Math.abs(r.forehead), "metres between his forehead and the floor").toBeLessThan(0.03);
  r.raised.forEach((up) => expect(up, "the hand is up at the head").toBeGreaterThan(0.2));
});
