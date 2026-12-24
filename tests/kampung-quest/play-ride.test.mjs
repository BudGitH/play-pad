// The playground's motion (KQ.Sim.PlayRide): swings, planks, riders and the merry-go-round start gently, never pass
// their limit however often they are pushed, and come to rest; a child's round on the slide has no gaps.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const R = loadSim().Sim.PlayRide;
const kinds = Object.keys(R.KINDS);

/** Run a piece of equipment for `sec` seconds at 60 fps; returns the largest angle seen. */
function run(st, sec) {
  let top = 0;
  for (let i = 0; i < sec * 60; i += 1) top = Math.max(top, Math.abs(R.step(st, 1 / 60)));
  return top;
}

test("nothing moves until somebody gets on, and it starts gently", () => {
  kinds.forEach((kind) => {
    const st = R.create(kind, 0.4);
    assert.equal(run(st, 1), 0, kind + " at rest");
    R.occupy(st, true);
    assert.ok(run(st, 6) > 0.02, kind + " moves");
    assert.ok(R.liveliness(st) < 0.8, kind + " leaves room for a push");
  });
});

test("a push makes it livelier, never beyond the limit", () => {
  kinds.forEach((kind) => {
    const st = R.occupy(R.create(kind), true);
    const before = R.liveliness(st);
    assert.ok(R.push(st) > before, kind);
    for (let i = 0; i < 50; i += 1) R.push(st);
    assert.ok(R.liveliness(st) <= 1, kind + " stays in bounds");
    const { max } = R.KINDS[kind];
    if (kind === "wheel") return assert.ok(R.step(st, 1 / 60) <= max / 60 + 1e-9, "its speed");
    const top = run(st, 20);
    return assert.ok(
      top <= max + 1e-9 && top > max * 0.9,
      kind + " swings right up to its limit: " + top,
    );
  });
});

test("it comes to rest after the last one gets off", () => {
  kinds.forEach((kind) => {
    const st = R.occupy(R.create(kind), true);
    R.push(st);
    run(st, 5);
    const moving = st.angle;
    assert.notEqual(R.step(st, 1 / 60), moving, kind + " was moving");
    R.occupy(st, false);
    run(st, 40);
    const at = st.angle;
    for (let i = 0; i < 60; i += 1)
      assert.ok(Math.abs(R.step(st, 1 / 60) - at) === 0, kind + " is still");
    if (kind !== "wheel") assert.ok(Math.abs(at) < 1e-9, kind + " hangs straight");
  });
});

test("a swing keeps the time of a real one: about 2.7 s there and back", () => {
  const period = (2 * Math.PI) / R.KINDS.swing.w;
  assert.ok(Math.abs(period - 2.69) < 0.05, String(period));
});

test("a child's round on the slide is one unbroken loop of five legs", () => {
  const seen = [];
  let last = null;
  for (let t = 0; t < R.TOTAL; t += 0.01) {
    const { leg, k } = R.round(t);
    assert.ok(k >= 0 && k <= 1);
    if (last && last.leg === leg) assert.ok(k >= last.k - 1e-9, leg + " only goes forward");
    else seen.push(leg);
    last = { leg, k };
  }
  assert.deepEqual(seen, ["up", "sit", "down", "rest", "back"]);
  assert.deepEqual(R.round(-0.5), R.round(R.TOTAL - 0.5));
  assert.equal(R.round(R.TOTAL).leg, "up");
});

test("down the slide: speeding up, then braking, start to end", () => {
  assert.equal(R.slideWay(0), 0);
  assert.equal(R.slideWay(1), 1);
  assert.equal(R.slideWay(2), 1);
  assert.ok(R.slideWay(0.4) - R.slideWay(0.2) > R.slideWay(0.2));
  assert.ok(R.slideWay(1) - R.slideWay(0.95) < R.slideWay(0.85) - R.slideWay(0.8));
});

test("a point along a line: by length, with its heading and slope", () => {
  const pts = [
    { x: 0, y: 2, z: 0 },
    { x: 0, y: 2, z: 0 },
    { x: 3, y: 2, z: 0 },
    { x: 3, y: 1, z: 1 },
  ];
  const mid = R.along(pts, 1.5 / (3 + Math.SQRT2));
  assert.ok(Math.abs(mid.x - 1.5) < 1e-9);
  assert.ok(Math.abs(mid.heading - Math.PI / 2) < 1e-9);
  const end = R.along(pts, 5);
  assert.deepEqual([end.x, end.y, end.z], [3, 1, 1]);
  assert.ok(Math.abs(end.slope - Math.PI / 4) < 1e-9);
  assert.deepEqual(R.along(pts, 0).y, 2);
});
