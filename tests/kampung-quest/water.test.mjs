// Where wudu may be taken (pure, js/sim/water.js): only at a water point, nearest usable one,
// men's and women's taps kept apart.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const { Water } = loadSim().Sim;
const men = { id: "wudu_tap_1", x: 0, z: 0, side: "men" };
const women = { id: "wudu_tap_w1", x: 10, z: 0, side: "women" };
const sink = { id: "home_wudu", x: 50, z: 50, side: "any" };
const all = [men, women, sink];

test("water ids: the ablution taps and the home sink, nothing else", () => {
  assert.equal(Water.isWaterId("wudu_tap_4"), true);
  assert.equal(Water.isWaterId("wudu_tap_w2"), true);
  assert.equal(Water.isWaterId("home_wudu"), true);
  assert.equal(Water.isWaterId("prayer_spot"), false);
  assert.equal(Water.isWaterId(undefined), false);
});

test("a boy gets the men's taps and a girl the women's; a sink is for both", () => {
  assert.equal(Water.usable(men, "men"), true);
  assert.equal(Water.usable(men, "women"), false);
  assert.equal(Water.usable(women, "women"), true);
  assert.equal(Water.usable(women, "men"), false);
  assert.equal(Water.usable(sink, "men") && Water.usable(sink, "women"), true);
  assert.equal(Water.usable(null, "men"), false);
  assert.equal(Water.usable({ id: "x" }, "men"), true, "no side means anyone");
});

test("nearest picks the closest usable point and skips the other side's", () => {
  assert.equal(
    Water.nearest(all, 9, 0, "men").point,
    men,
    "the women's taps are 1 m away but not for a boy",
  );
  assert.equal(Water.nearest(all, 9, 0, "women").point, women);
  assert.equal(Water.nearest(all, 48, 48, "men").point, sink);
  assert.equal(Water.nearest([], 0, 0, "men"), null);
  assert.equal(Water.nearest(null, 0, 0, "men"), null);
});

test("check: at a tap is ok; away from water is refused with the hint and the tap to walk to", () => {
  const at = Water.check(all, 1, 1, "men");
  assert.equal(at.ok, true);
  assert.equal(at.point, men);
  const away = Water.check(all, 30, 0, "men");
  assert.equal(away.ok, false);
  assert.equal(away.hint, "Find water for wudu");
  assert.equal(away.point, null);
  assert.equal(away.target, men, "the nearest usable tap is the go-here target");
  assert.ok(away.dist > Water.RANGE);
  assert.equal(Water.check(all, 3, 0, "men", 4).ok, true, "a wider range is honoured");
  const none = Water.check([], 0, 0, "men");
  assert.equal(none.ok, false);
  assert.equal(none.target, null);
  assert.equal(none.dist, Infinity);
});
