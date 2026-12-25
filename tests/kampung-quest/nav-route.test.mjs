// The way-finding maths (js/sim/nav-route.js): shortest ways over paths and streets, what is left of a route, the
// ground arrows and the distance words (PLAY-034).
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim, plain } from "./load-sim.mjs";

const { Nav: N } = loadSim(["nav-route"]).Sim;
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ~ ${b}`);

/** A square of paths, 100 m a side, with one short cut that is not on the way. */
const SQUARE = N.graph(
  [
    { x: 0, z: 0 },
    { x: 100, z: 0 },
    { x: 100, z: 100 },
    { x: 0, z: 100 },
  ],
  [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
  ],
);
const ROADS = [
  { axis: "x", at: 0, from: -100, to: 100 },
  { axis: "z", at: 50, from: 5, to: 100 }, // stops 5 m short of the first: still joined to it
];

test("walk: hero -> nearest path -> along the paths -> the goal itself", () => {
  const w = plain(N.walk(SQUARE, { x: 10, z: -3 }, { x: 103, z: 40 }));
  assert.deepEqual(w[0], { x: 10, z: -3 });
  assert.deepEqual(w[w.length - 1], { x: 103, z: 40 });
  assert.ok(
    w.some((p) => p.x === 100 && p.z === 0),
    "round the corner",
  );
  near(N.length(w), 3 + 90 + 40 + 3, 1e-6);
});

test("walk: both ends on one path go straight along it, not to its ends and back", () => {
  near(N.length(N.walk(SQUARE, { x: 20, z: 0 }, { x: 60, z: 0 })), 40);
});

test("walk: a goal within reach is pointed at directly", () => {
  assert.equal(N.walk(SQUARE, { x: 50, z: 50 }, { x: 53, z: 52 }).length, 2);
});

test("walk: a goal near by but behind a wall is not pointed at through the wall", () => {
  const g = N.graph([{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 20, z: 6 }, { x: 0, z: 6 }], [[0, 1], [1, 2], [2, 3]]); // prettier-ignore
  const go = () => N.length(N.walk(g, { x: 0, z: 0 }, { x: 0, z: 6 }));
  near(go(), 6);
  g.clear = (a, b) => (a.z - 3) * (b.z - 3) >= 0; // a wall along z = 3
  near(go(), 46);
});

test("walk: no way over the graph falls back to a straight line", () => {
  const split = N.graph([{ x: 0, z: 0 }, { x: 9, z: 0 }, { x: 50, z: 0 }, { x: 59, z: 0 }], [[0, 1], [2, 3]]); // prettier-ignore
  assert.equal(N.over(split, { x: 0, z: 0 }, { x: 59, z: 0 }), null);
  near(N.length(N.walk(split, { x: 0, z: 0 }, { x: 59, z: 0 })), 59);
});

test("roadGraph joins streets that end a kerb short of each other; a closed stretch closes only itself", () => {
  const g = N.roadGraph(ROADS);
  near(N.length(N.over(g, { x: -20, z: 0 }, { x: 50, z: 60 })), 70 + 60);
  const shut = N.roadGraph(ROADS, (x) => x < 10 || x > 40);
  assert.equal(N.over(shut, { x: -20, z: 0 }, { x: 50, z: 60 }), null);
  assert.ok(N.over(shut, { x: -90, z: 0 }, { x: -20, z: 0 }), "the open part still works");
});

test("drive: by street to the kerb, and the last points are on foot", () => {
  const way = N.drive(N.roadGraph(ROADS), SQUARE, { x: -60, z: 2 }, { x: 100, z: 70 });
  const foot = way.filter((p) => p.w);
  assert.ok(foot.length >= 1 && foot.length < way.length);
  assert.deepEqual(plain(way[way.length - 1]), { x: 100, z: 70, w: true });
  assert.ok(way.findIndex((p) => p.w) > 1, "the drive comes first");
});

test("drive: not worth it when the goal is nearer than the street", () => {
  assert.equal(N.drive(N.roadGraph(ROADS), SQUARE, { x: 0, z: 60 }, { x: 5, z: 62 }), null);
});

test("follow: what is left shrinks along the way, and straying is measured", () => {
  const pts = [{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 100, z: 50 }]; // prettier-ignore
  near(N.follow(pts, 0, 0).left, 150);
  const mid = N.follow(pts, 60, 0);
  near(mid.left, 90);
  near(mid.off, 0);
  near(N.follow(pts, 60, 12).off, 12);
  assert.deepEqual(plain(mid.rest[0]), { x: 60, z: 0 });
  near(N.follow(pts, 100, 50).left, 0);
});

test("arrows stand still while the hero walks along them, face the way, and stop short of the hero", () => {
  const pts = [{ x: 0, z: 0 }, { x: 0, z: 40 }]; // prettier-ignore
  const at = (z) => plain(N.arrows(N.follow(pts, 0, z).rest, 2, 50, 1.5)).map((a) => a.z);
  const first = at(0);
  const later = at(7.3);
  later.forEach((z) =>
    assert.ok(
      first.some((q) => Math.abs(q - z) < 1e-6),
      `${z} did not move`,
    ),
  );
  assert.ok(Math.min(...later) >= 7.3 + 1.5);
  near(N.arrows(pts, 2, 5, 1)[0].yaw, 0);
  assert.equal(N.arrows(pts, 2, 5, 1).length, 5);
});

test("clean drops repeats and points in the middle of a straight, but keeps where the walking starts", () => {
  const a = N.clean([{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 5, z: 0 }, { x: 9, z: 0 }, { x: 9, z: 4 }]); // prettier-ignore
  assert.equal(a.length, 3);
  const b = N.clean([{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 9, z: 0, w: true }]); // prettier-ignore
  assert.equal(b.length, 3);
});

test("metres: round words", () => {
  assert.deepEqual([1, 7, 12, 44, 251].map(N.metres), ["5 m", "5 m", "10 m", "40 m", "250 m"]);
});

test("mend joins paths that never met, and makes a short cut where the way round is long; a street is crossed only when nothing else joins them", () => {
  // a U of paths (its open ends 10 m apart), and a path of its own 6 m away
  const nodes = [{ x: 0, z: 0 }, { x: 0, z: 40 }, { x: 10, z: 40 }, { x: 10, z: 0 }, { x: 16, z: 0 }, { x: 30, z: 0 }]; // prettier-ignore
  const u = N.graph(nodes, [[0, 1], [1, 2], [2, 3], [4, 5]]); // prettier-ignore
  const far = (g, a, b) => N.length(N.over(g, nodes[a], nodes[b]) || []);
  const open = N.mend(u, { clear: () => true, street: () => false });
  near(far(open, 0, 3), 10);
  near(far(open, 0, 5), 30);
  const road = N.mend(u, { clear: () => true, street: (a, b) => (a.x - 5) * (b.x - 5) < 0 });
  near(far(road, 0, 3), 90); // still round by the U
  assert.ok(N.over(road, nodes[0], nodes[5]), "a path of its own is joined even so");
  const walled = N.mend(u, { clear: () => false, street: () => false });
  assert.equal(N.over(walled, nodes[0], nodes[5]), null);
});

test("walk starts and ends on a path it can see, not on the nearest one behind a wall", () => {
  const g = N.graph([{ x: 0, z: 0 }, { x: 60, z: 0 }, { x: 60, z: 12 }, { x: 0, z: 12 }], [[0, 1], [1, 2], [2, 3]]); // prettier-ignore
  g.clear = (a, b) => (a.z - 4) * (b.z - 4) >= 0; // a wall along z = 4
  const way = plain(N.walk(g, { x: 0, z: 12 }, { x: 5, z: 5 }));
  assert.ok(N.length(way) < 20, "from the path on its own side of the wall");
});
