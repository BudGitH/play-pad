// Unit tests for AC-14's judgement (tests/kq-frame-calibration.mjs): pure numbers, no browser.
import test from "node:test";
import assert from "node:assert/strict";
import {
  CAL_RANGE_MS,
  REL_LIMIT,
  expectedMs,
  explain,
  judgeFrames,
} from "../kq-frame-calibration.mjs";

/** Three rounds of steady samples: every game frame `ms`, every calibration frame `calMs`. */
const steady = (ms, calMs) =>
  [1, 2, 3].map(() => ({ frame: Array(25).fill(ms), cal: Array(26).fill(calMs) }));
/** The same for a frame that costs `rel` times what the baseline expects at `calMs`. */
const samples = (rel, calMs) => steady(expectedMs(calMs) * rel, calMs);

// Real first-attempt rows of Probes run 51117725630 (2026-12-22): the calibration, the frame, what must be said of it.
const REAL_ROWS = [
  { runner: "fastest, low hawker (refused before)", calMs: 3.42, ms: 16.32, verdict: "pass" },
  { runner: "fastest, slowed (refused before)", calMs: 3.16, ms: 21.42, verdict: "slow" },
  { runner: "median, low hawker", calMs: 7.56, ms: 28.41, verdict: "pass" },
  { runner: "median, slowed", calMs: 7.87, ms: 37.89, verdict: "slow" },
  { runner: "slowest, low mosque", calMs: 8.97, ms: 31.13, verdict: "pass" },
  { runner: "slowest, slowed", calMs: 7.78, ms: 40.94, verdict: "slow" },
  { runner: "highest plain row of the sample", calMs: 6.95, ms: 27.83, verdict: "pass" },
  { runner: "lowest slowed row (passed before)", calMs: 8.43, ms: 35.98, verdict: "slow" },
];

test("real CI rows from the fastest to the slowest runner get the right verdict", () => {
  for (const { runner, calMs, ms, verdict } of REAL_ROWS) {
    const row = judgeFrames(steady(ms, calMs));
    assert.equal(row.verdict, verdict, `${runner}: ${explain(row)}`);
  }
});

test("the same slowdown gets the same verdict on every machine in the range", () => {
  for (const calMs of [CAL_RANGE_MS.min, 5, 7.4, CAL_RANGE_MS.max]) {
    const good = judgeFrames(samples(REL_LIMIT - 0.01, calMs));
    assert.equal(good.verdict, "pass", `calibration ${calMs} ms`);
    assert.equal(good.rel, 1.19);
    assert.equal(judgeFrames(samples(REL_LIMIT + 0.01, calMs)).verdict, "slow", `${calMs} ms`);
  }
});

test("the logged row carries the expected time, the budget and the nominal figures", () => {
  const row = judgeFrames(steady(26, 7));
  assert.equal(row.expectedMs, 24.61); // 5.92 + 2.67 x 7
  assert.equal(row.rel, 1.056);
  assert.equal(row.budgetMs, 29.53);
  assert.deepEqual([row.targetMs, row.limitMs], [20, 27]);
  assert.match(explain(row), /1\.056x the 24\.61 ms expected .* 29\.53 ms/);
});

test("a machine outside the range fails however fast the frame, and the advice fits the place", () => {
  for (const calMs of [CAL_RANGE_MS.min * 0.95, CAL_RANGE_MS.max * 1.05]) {
    const row = judgeFrames(steady(5, calMs));
    assert.equal(row.verdict, "out-of-range");
    assert.match(explain(row, false), /machine out of range.*quieter machine/);
    assert.match(explain(row, true), /machine out of range.*re-derived for this runner class/);
  }
});

test("a machine that slows down for one round does not change the verdict; the drift is reported", () => {
  const [a, b] = samples(1, 5.8);
  const [slow] = samples(1, 8.7);
  const row = judgeFrames([a, b, slow]);
  assert.equal(row.verdict, "pass");
  assert.ok(Math.abs(row.rel - 1) < 0.01, `rel ${row.rel}`);
  assert.equal(row.drift, 0.5);
});

test("a machine that flips between two speeds slows both sides alike", () => {
  // 13 of 25 game frames meet the slow speed but only 12 of 26 calibrations do: separate medians would read x1.6
  const speeds = Array.from({ length: 26 }, (_, i) => (i >= 13 && i < 25 ? 1.6 : 1));
  const flipping = {
    cal: speeds.map((x) => 5.8 * x),
    frame: speeds.slice(0, 25).map((x, i) => expectedMs(5.8 * (i === 12 ? 1.6 : x))),
  };
  const row = judgeFrames([flipping, flipping, flipping]);
  assert.equal(row.verdict, "pass");
  assert.ok(Math.abs(row.rel - 1) < 0.03, `rel ${row.rel}`);
});

test("one long hiccup inside a frame does not count", () => {
  const rounds = samples(1, 5.8);
  rounds[1].frame[7] = 900;
  assert.equal(judgeFrames(rounds).rel, 1);
});
