// Unit tests for how the roosters and geese run (KQ.Sim.FlockMove, PLAY-049): run with `npm run test:kq`.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const M = loadSim(["flock-move"]).Sim.FlockMove;
const DT = 1 / 30;

/** An open field with a hero who stands in the middle. */
const field = (more) => ({
  mode: "chase",
  hero: { x: 0, z: 0, h: 0, v: 0 },
  hold: false,
  hidden: false,
  gate: null,
  zones: [],
  people: [],
  clear: () => true,
  solid: () => {},
  ...more,
});

/** A flock of n set down where they come from. */
function flock(n, now) {
  const W = M.create();
  for (let i = 0; i < n; i += 1) {
    const at = M.entrance(W, i, n, now, () => true);
    W.birds.push(
      M.bird(i, i % 2 ? "goose" : "rooster", 0.9 + (i % 3) * 0.1, at, ((i * 7) % 10) / 10),
    );
  }
  return W;
}

/** Let `secs` go by; `each` sees every step. */
function live(W, secs, now, each) {
  for (let t = 0; t < secs; t += DT) {
    M.step(W, DT, now);
    if (each) each(t);
  }
}

const dist = (b, p) => Math.hypot(b.x - p.x, b.z - p.z);

test("they come from several sides, from a distance", () => {
  const now = field();
  const W = flock(8, now);
  W.birds.forEach((b) => assert.ok(dist(b, now.hero) > 7 && dist(b, now.hero) < 23));
  const sides = new Set(
    W.birds.map((b) => Math.floor((Math.atan2(b.x, b.z) + Math.PI) / (Math.PI / 2))),
  );
  assert.ok(sides.size >= 2, "from at least two sides");
});

test("a hero who stands is circled from all sides, and never touched", () => {
  const now = field();
  const W = flock(8, now);
  live(W, 8, now);
  live(W, 10, now, () => W.birds.forEach((b) => assert.ok(dist(b, now.hero) >= M.ROOM - 0.02)));
  W.birds.forEach((b) =>
    assert.ok(dist(b, now.hero) < 3.6, `bird ${b.id} at ${dist(b, now.hero)}`),
  );
  const quarters = new Set(
    W.birds.map((b) => Math.floor((Math.atan2(b.x, b.z) + Math.PI) / (Math.PI / 2))),
  );
  assert.equal(quarters.size, 4);
});

test("a hero who runs is followed, and the way ahead stays open", () => {
  const now = field();
  const W = flock(8, now);
  live(W, 6, now);
  now.hero.v = 5.8;
  let ahead = 0;
  live(W, 12, now, (t) => {
    now.hero.z += now.hero.v * DT;
    if (t > 3)
      ahead += W.birds.filter(
        (b) => b.z > now.hero.z + 0.5 && Math.abs(b.x - now.hero.x) < 0.5,
      ).length;
  });
  assert.equal(ahead, 0);
  W.birds.forEach((b) =>
    assert.ok(dist(b, now.hero) < 6, `bird ${b.id} kept up (${dist(b, now.hero)})`),
  );
});

test("they move in curves: no jumps, no turns on the spot at speed", () => {
  const now = field();
  const W = flock(6, now);
  let last = null;
  live(W, 15, now, (t) => {
    now.hero.h = Math.floor(t / 3) * 1.9;
    now.hero.v = Math.floor(t / 5) % 2 ? 4 : 0;
    now.hero.x += Math.sin(now.hero.h) * now.hero.v * DT;
    now.hero.z += Math.cos(now.hero.h) * now.hero.v * DT;
    const at = W.birds.map((b) => ({ x: b.x, z: b.z, h: b.h }));
    if (last)
      at.forEach((p, i) => {
        assert.ok(dist(p, last[i]) < 0.45, "no jump");
        assert.ok(Math.abs(M.wrap(p.h - last[i].h)) < 0.3, "no snap of the heading");
      });
    last = at;
  });
});

test("a zone that is not theirs is never entered; at its gate they pace", () => {
  const zone = { minX: -10, maxX: 0, minZ: -10, maxZ: 10 };
  const now = field({ zones: [zone], hero: { x: 6, z: 0, h: -Math.PI / 2, v: 0 } });
  const W = flock(8, now);
  live(W, 6, now);
  Object.assign(now, { mode: "wait", gate: { x: 0, z: 0, h: Math.PI / 2, w: 6 } });
  now.hero.x = -5;
  live(W, 20, now, () => W.birds.forEach((b) => assert.ok(b.x > 0 || Math.abs(b.z) > 10)));
  W.birds.forEach((b) => assert.ok(b.x < 4.5 && Math.abs(b.z) < 5, `bird ${b.id} at the gate`));
});

test("while a scene has the hero they keep off", () => {
  const now = field({ hold: true });
  const W = flock(6, now);
  live(W, 12, now);
  W.birds.forEach((b) => assert.ok(dist(b, now.hero) > 2.3));
});

test("round a wall they follow the hero's trail; with no way at all they are lost", () => {
  const now = field();
  const W = flock(2, now);
  W.trail.push({ x: 3, z: 3 });
  now.clear = (a, b) => b.x === 3 && b.z === 3;
  live(W, 1, now);
  assert.ok(W.birds.every((b) => b.at && b.at.x === 3 && !b.lost));
  now.clear = () => false;
  live(W, 6, now);
  assert.ok(W.birds.every((b) => b.lost));
});

test("in the end they walk off in different directions and are gone", () => {
  const now = field();
  const W = flock(8, now);
  live(W, 8, now);
  now.mode = "leave";
  live(W, 5, now);
  const ways = W.birds.map((b) => b.h);
  const spread = Math.max(...ways) - Math.min(...ways);
  assert.ok(spread > 2.5, `spread ${spread}`);
  W.birds.forEach((b) => assert.ok(b.v < 2.2, "they walk"));
  live(W, 40, now);
  assert.equal(W.birds.length, 0);
});

test("without room anywhere the trail is where they come from, or nowhere", () => {
  const now = field();
  const W = M.create();
  assert.equal(
    M.entrance(W, 0, 2, now, () => false),
    null,
  );
  W.trail.push({ x: 1, z: 1 });
  const at = M.entrance(W, 0, 2, { ...now, clear: () => false }, () => true);
  assert.deepEqual([at.x, at.z, at.h], [1, 1, 0]);
});
