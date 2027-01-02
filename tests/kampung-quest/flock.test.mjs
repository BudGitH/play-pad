// Unit tests for when the roosters and geese come and go (KQ.Sim.Flock, PLAY-049): run with `npm run test:kq`.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const F = loadSim(["flock"]).Sim.Flock;
const DT = 0.1;
const BASE = {
  due: "1:zohor",
  half: false,
  azan: false,
  ready: true,
  safe: null,
  held: false,
  most: 24,
};

/** Run the watch for `secs`; the modes it went over to, each with the second. */
function run(st, secs, more) {
  const out = [];
  const now = { ...BASE, ...more };
  for (let t = DT; t <= secs + 1e-9; t += DT) {
    const mode = F.step(st, DT, now);
    if (mode) out.push([mode, Math.round(t)]);
  }
  return out;
}

/** A watch that is in the chase. */
function chasing() {
  const st = F.create();
  run(st, F.AFTER + F.WARN + 2);
  assert.equal(st.mode, "chase");
  return st;
}

test("they come after 3 minutes of play, the staring rooster first", () => {
  const st = F.create();
  assert.deepEqual(run(st, F.AFTER + F.WARN + 1), [
    ["warn", F.AFTER],
    ["chase", F.AFTER + F.WARN],
  ]);
  assert.equal(F.AFTER, 180);
});

test("halfway through the prayer's time they come sooner, but never in the first 45 seconds", () => {
  const st = F.create();
  assert.deepEqual(run(st, 60, { half: true })[0], ["warn", F.GRACE]);
});

test("never during the azan, in a menu or while the hero prays", () => {
  const st = F.create();
  assert.deepEqual(run(st, 400, { azan: true, half: true }), []);
  assert.deepEqual(run(st, 400, { held: true, half: true }), []);
  assert.equal(st.had, 0);
});

test("no prayer due (none, a missed one, another city): nobody comes", () => {
  assert.deepEqual(run(F.create(), 900, { due: null, half: true }), []);
});

test("they wait for their models, and for a hero who is at the mosque already", () => {
  assert.deepEqual(run(F.create(), 300, { ready: false }), []);
  assert.deepEqual(run(F.create(), 300, { safe: "mosque" }), []);
});

test("two at first, then one by one up to the most", () => {
  const st = F.create();
  run(st, F.AFTER + F.WARN + 0.2);
  assert.equal(st.count, F.FIRST);
  run(st, 60, { most: 5 });
  assert.equal(st.count, 5);
});

test("the gang builds up to 24, each new one sooner than the one before, full within 90 seconds", () => {
  const st = F.create();
  run(st, F.AFTER + F.WARN + 0.2);
  const joined = [];
  for (let t = 0; t < 90; t += DT) {
    const was = st.count;
    F.step(st, DT, BASE);
    if (st.count > was) joined.push(t);
  }
  assert.equal(st.count, 24);
  assert.ok(joined.at(-1) > 40, "not all at once");
  const gaps = joined.slice(1).map((t, i) => t - joined[i]);
  assert.ok(gaps[0] > 2 * gaps.at(-1), `first ${gaps[0]}, last ${gaps.at(-1)}`);
});

test("a safe place makes them wait as long as it takes; leaving it starts the chase again after a surprise", () => {
  const st = chasing();
  assert.equal(run(st, 120, { safe: "home" })[0][0], "wait");
  assert.equal(st.mode, "wait");
  const back = run(st, 5);
  assert.deepEqual(back, [["chase", Math.round(F.STARTLE)]]);
});

test("the prayer done, or its time over, sends them off, and they are gone in the end", () => {
  const st = chasing();
  assert.deepEqual(run(st, 1, { due: null })[0][0], "leave");
  run(st, F.LEAVE + 1, { due: null });
  assert.equal(st.mode, "off");
});

test("the next prayer starts a count of its own", () => {
  const st = chasing();
  const seen = run(st, F.LEAVE + 100, { due: "1:asar" });
  assert.deepEqual(seen, [["leave", 0]]);
  assert.equal(run(st, 100, { due: "1:asar" })[0][0], "warn");
});
