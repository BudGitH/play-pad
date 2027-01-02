// Unit tests for the pace of the pictures (KQ.Sim.Pace, PLAY-050): run with `npm run test:kq`.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const P = loadSim(["pace"]).Sim.Pace;
const PLAY = { covered: false, touch: true, cool: true, busy: false, quiet: 0 };

/** The times (ms) of the pictures in `secs` seconds on a screen of `hz`, its clock up to `jitter` ms off. */
function drawn(hz, fps, secs = 2, jitter = 0) {
  const st = P.create();
  const out = [];
  for (let i = 0; i < hz * secs; i += 1) {
    const ts = 1000 + (i * 1000) / hz + (i % 2 ? jitter : -jitter);
    if (P.due(st, ts, fps)) out.push(ts);
  }
  return out;
}
const gaps = (times) => times.slice(1).map((t, i) => t - times[i]);

test("the pace of each moment", () => {
  assert.equal(P.rate(PLAY), 30);
  assert.equal(P.rate({ ...PLAY, cool: false }), 60, "the player wants it smooth");
  assert.equal(P.rate({ ...PLAY, touch: false }), Infinity, "a computer plays as before");
  assert.equal(P.rate({ ...PLAY, covered: true }), 5);
  assert.equal(P.rate({ ...PLAY, covered: true, touch: false }), 5, "behind a menu also there");
  assert.equal(P.rate({ ...PLAY, quiet: P.STILL_AFTER - 1 }), 30);
  assert.equal(P.rate({ ...PLAY, quiet: P.STILL_AFTER }), 15, "left alone");
  assert.equal(
    P.rate({ ...PLAY, quiet: 999, busy: true }),
    30,
    "a ride is watched without touching",
  );
  assert.equal(P.rate({ ...PLAY, quiet: 999, cool: false }), 60);
});

test("30 a second comes evenly on screens of 60, 90 and 120 Hz, also with an inexact clock", () => {
  for (const hz of [60, 90, 120]) {
    for (const jitter of [0, 1]) {
      const times = drawn(hz, 30, 2, jitter);
      assert.ok(Math.abs(times.length - 60) <= 1, `${hz} Hz: ${times.length} in 2 s`);
      for (const gap of gaps(times))
        assert.ok(Math.abs(gap - 1000 / 30) <= 2 * jitter + 0.01, `${hz} Hz: a gap of ${gap}`);
    }
  }
});

test("no pace means every refresh", () => {
  assert.equal(drawn(120, Infinity).length, 240);
  assert.equal(drawn(60, 60, 2, 1).length, 120);
});

test("a device slower than the pace draws whenever it can", () => {
  assert.equal(drawn(12, 30).length, 24);
});

test("one late picture is not followed by a burst", () => {
  const st = P.create();
  assert.ok(P.due(st, 0, 30));
  assert.ok(P.due(st, 500, 30));
  assert.equal(P.due(st, 516.7, 30), false);
  assert.ok(P.due(st, 533.3, 30));
});

test("play goes on at once after a slow pace", () => {
  const st = P.create();
  assert.ok(P.due(st, 0, 5));
  assert.equal(P.due(st, 33.3, 5), false);
  assert.ok(P.due(st, 50, 30), "the menu was closed");
});

test("a phone that keeps its 30 is not called slow, one that does not is", () => {
  assert.equal(P.slow(1 / 30, 30), false);
  assert.equal(P.slow(1 / 22, 30), true);
  assert.equal(P.slow(1 / 30, 60), true, "as before PLAY-050");
  assert.equal(P.slow(1 / 30, Infinity), true);
  assert.equal(P.slow(1 / 50, Infinity), false);
});

test("only the pace of play tells something about the device", () => {
  assert.deepEqual([5, 15, 30, 60, Infinity].map(P.playing), [false, false, true, true, true]);
});
