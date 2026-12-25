// PLAY-036: the bowling lane of Downtown East: what a ball knocks over, and the score of a short game.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim, plain } from "./load-sim.mjs";

const { Bowling } = loadSim().Sim;
const ALL = Array.from({ length: 10 }, () => true);

test("ten pins in four rows, the head pin first", () => {
  assert.equal(Bowling.PINS.length, 10);
  assert.deepEqual(plain(Bowling.PINS[0]), { x: 0, z: 0 });
});

test("near the middle a strike, less towards the side, nothing beside the pins", () => {
  const fell = (at) => Bowling.roll(ALL, at).length;
  assert.ok(
    [-0.08, -0.05, 0.05, 0.08].some((at) => fell(at) === 10),
    "a strike is there to be had",
  );
  assert.ok(fell(0) >= 7);
  assert.ok(fell(0.3) >= 1 && fell(0.3) < fell(0.05));
  assert.equal(fell(0.7), 0);
  for (let at = 0; at < 0.5; at += 0.03) assert.equal(fell(at), fell(-at), "the lane is even");
});

test("a pin falls once, only if it stands, and in the order the ball gets there", () => {
  const some = ALL.map((_, i) => i !== 0);
  const down = Bowling.roll(some, 0.02);
  assert.ok(!down.some((f) => f.pin === 0));
  assert.equal(new Set(down.map((f) => f.pin)).size, down.length);
  down.forEach((f, i) => i && assert.ok(f.t >= down[i - 1].t));
});

test("a game is three turns; a strike ends its turn, a second ball always does", () => {
  const g = Bowling.create();
  const first = Bowling.play(g, 0.7);
  assert.equal(first.count, 0);
  assert.equal(first.fresh, false);
  assert.equal(Bowling.play(g, 0.7).fresh, true);
  let last = null;
  for (let i = 0; i < 9 && !g.done; i += 1) last = Bowling.play(g, 0.05);
  assert.equal(g.turn, 3);
  assert.equal(last.done, true);
  assert.ok(g.total > 0 && g.total <= 20);
  assert.equal(Bowling.play(g, 0), null);
});
