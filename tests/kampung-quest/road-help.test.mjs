// Unit tests for the rule of the helpful neighbour (KQ.Sim.RoadHelp, PLAY-044 AC-H1..H4): run with `npm run test:kq`.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const R = loadSim(["road-help"]).Sim.RoadHelp;

/** Run the count for `secs` in half seconds; the list of what it asked for, with the second. */
function run(st, secs, now) {
  const out = [];
  for (let t = 0.5; t <= secs; t += 0.5) {
    const what = R.step(st, 0.5, now);
    if (what) out.push([what, t]);
  }
  return out;
}

test("a word first, then help, within half a minute", () => {
  const st = R.create();
  assert.deepEqual(run(st, R.HELP, { id: "car1", acting: false }), [
    ["word", R.WORD],
    ["help", R.HELP],
  ]);
  assert.ok(R.HELP >= 20 && R.HELP <= 60, "not at once, and not for ever");
});

test("a player who is moving the vehicle is left alone", () => {
  const st = R.create();
  assert.deepEqual(run(st, 120, { id: "car1", acting: true }), []);
  run(st, R.HELP - 1, { id: "car1", acting: false });
  R.step(st, 0.5, { id: "car1", acting: true });
  assert.equal(st.t, 0, "touching the stick starts the count again");
});

test("nothing waits: no count; a short gap does not start it again, a long one does", () => {
  const st = R.create();
  assert.deepEqual(run(st, 60, { id: null, acting: false }), []);
  run(st, 8, { id: "car1", acting: false });
  run(st, 2, { id: null, acting: false });
  assert.equal(st.t, 8);
  run(st, 4, { id: null, acting: false });
  assert.equal(st.t, 0);
});

test("another vehicle in the way is another count", () => {
  const st = R.create();
  run(st, 20, { id: "car1", acting: false });
  R.step(st, 0.5, { id: "moto2", acting: false });
  assert.equal(st.t, 0.5);
});

test("forward when the nose points along the road, else in reverse", () => {
  assert.equal(R.gearFor(0, 0.4), 1);
  assert.equal(R.gearFor(Math.PI, 0), -1);
  assert.equal(R.gearFor(Math.PI / 2, 0), 1);
});
