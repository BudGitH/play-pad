// Unit tests for AC-14's judgement (tests/kq-frame-calibration.mjs): pure numbers, no browser.
import test from "node:test";
import assert from "node:assert/strict";
import {
  CAL_REFERENCE_MS,
  FRAME_LIMIT_MS,
  PROOF_SLOWDOWN,
  SPEED_RANGE,
  explain,
  judgeFrames,
} from "../kq-frame-calibration.mjs";

/** Three rounds of steady samples on a machine `speed` times slower than the reference; `ms` is reference time. */
const samples = (ms, speed = 1) =>
  [1, 2, 3].map(() => ({
    frame: Array(25).fill(ms * speed),
    cal: Array(26).fill(CAL_REFERENCE_MS * speed),
  }));

test("on the reference machine the limit is 27 ms", () => {
  assert.ok(Math.abs(FRAME_LIMIT_MS - 27) < 1e-9);
  assert.equal(judgeFrames(samples(26.9)).verdict, "pass");
  assert.equal(judgeFrames(samples(27.1)).verdict, "slow");
});

test("machine speed changes the reading, not the verdict", () => {
  for (const speed of [0.7, 1, 1.35, 1.55]) {
    const good = judgeFrames(samples(23, speed));
    assert.equal(good.verdict, "pass", `x${speed}`);
    assert.equal(good.refMs, 23);
    assert.equal(judgeFrames(samples(31, speed)).verdict, "slow", `x${speed}`);
  }
});

test("a slow game is caught on a fast machine even when its raw time is under 27 ms", () => {
  const row = judgeFrames(samples(35, 0.72));
  assert.ok(row.ms < FRAME_LIMIT_MS);
  assert.equal(row.verdict, "slow");
});

test("a machine outside the range fails and says why, however fast the frame", () => {
  for (const speed of [SPEED_RANGE.min * 0.95, SPEED_RANGE.max * 1.05]) {
    const row = judgeFrames(samples(5, speed));
    assert.equal(row.verdict, "out-of-range");
    assert.match(explain(row), /machine out of range/);
  }
});

test("a machine that slows down for one round does not change the verdict; the drift is reported", () => {
  const [a, b] = samples(23);
  const [slow] = samples(23, 1.5);
  const row = judgeFrames([a, b, slow]);
  assert.equal(row.verdict, "pass");
  assert.equal(row.refMs, 23);
  assert.equal(row.drift, 0.5);
});

test("a machine that flips between two speeds slows both sides alike", () => {
  // 13 of 25 game frames meet the slow speed but only 12 of 26 calibrations do: separate medians would read x1.6
  const speeds = Array.from({ length: 26 }, (_, i) => (i >= 13 && i < 25 ? 1.6 : 1));
  const flipping = {
    cal: speeds.map((x) => CAL_REFERENCE_MS * x),
    frame: speeds.slice(0, 25).map((x, i) => 20 * (i === 12 ? 1.6 : x)),
  };
  const row = judgeFrames([flipping, flipping, flipping]);
  assert.equal(row.verdict, "pass");
  assert.ok(Math.abs(row.refMs - 20) < 0.6, `refMs ${row.refMs}`);
});

test("one long hiccup inside a frame does not count", () => {
  const rounds = samples(23);
  rounds[1].frame[7] = 900;
  assert.equal(judgeFrames(rounds).refMs, 23);
});

test("the self-check's added cost is 35 % of the limit", () => {
  assert.ok(Math.abs(PROOF_SLOWDOWN * CAL_REFERENCE_MS - 0.35 * FRAME_LIMIT_MS) < 1e-9);
});
