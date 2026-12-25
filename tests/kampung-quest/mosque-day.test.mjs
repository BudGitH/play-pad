// The day of a neighbourhood mosque (js/sim/mosque-day.js) and the late evening of the town (js/sim/crowd.js), PLAY-044.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const KQ = loadSim(["crowd", "mosque-day"]);
KQ.PRAYER_TIMES = {
  subuh: "05:29",
  syuruk: "06:51",
  zohor: "12:54",
  asar: "16:17",
  maghrib: "18:54",
  isyak: "20:08",
};
const D = KQ.Sim.MosqueDay;
const C = KQ.Sim.Crowd;
const at = (h, m) => h * 60 + (m || 0);
const taken = (minute, n = 40) =>
  Array.from({ length: n }, (_, i) => D.placeTaken("p" + i, i, n, minute)).filter(Boolean).length;

test("the rows fill before each prayer, are full while it is prayed and empty afterwards", () => {
  assert.equal(taken(at(18, 20)), 0, "nobody in the rows half an hour before");
  const half = taken(at(18, 42));
  assert.ok(half > 8 && half < 36, "filling: " + half);
  assert.equal(taken(at(18, 56)), 40, "the evening prayer fills the hall");
  assert.equal(taken(at(20, 12)), 40);
  assert.ok(taken(at(5, 35)) >= 15, "people come for Subuh too");
  assert.equal(taken(at(19, 30)), 0, "everybody has gone home again");
});

test("the rows fill from the front, one by one", () => {
  const n = 40;
  const rows = Array.from({ length: n }, (_, i) => D.placeTaken("p" + i, i, n, at(18, 42)));
  const last = rows.lastIndexOf(true);
  assert.ok(
    rows.slice(0, last).every((v) => v),
    "no gaps in front",
  );
});

test("the mosque is open at every hour: somebody is there, and somebody comes, day and night", () => {
  for (let m = 0; m < 1440; m += 10) {
    const readers = [0, 1, 2, 3, 4, 5, 6].filter((i) => D.readerHere(i, m)).length;
    assert.ok(readers >= D.ALWAYS, "readers at minute " + m);
    const flow = D.flow(m);
    assert.ok(flow.in > 0 || D.state(m).phase === "pray" || D.state(m).phase === "leave");
  }
  assert.ok(D.flow(at(18, 45)).in > D.flow(at(12, 45)).in, "the evening is the busiest");
});

test("odd input is harmless", () => {
  assert.equal(D.state(NaN).phase, "quiet");
  assert.equal(D.state(at(18, 56) + 1440).name, "maghrib");
  const bare = loadSim(["crowd", "mosque-day"]).Sim.MosqueDay;
  assert.equal(bare.state(at(18, 56)).phase, "quiet", "without prayer times nobody is called");
});

test("late in the evening few people stand about, and no children walk the streets", () => {
  for (const kind of ["chat", "loiter", "bench", "shop", "queue", "lift"]) {
    assert.ok(C.occupancy(kind, at(22, 30)) <= 0.03, kind + " at 22:30");
    assert.ok(C.occupancy(kind, at(18)) > 0.08, kind + " at 18:00");
  }
  assert.ok(C.walkerTarget(at(22, 30), "med") <= C.walkerTarget(at(20), "med") / 3);
  const night = C.walkerWeights(at(22));
  ["kid", "student", "family"].forEach((t) => assert.ok(!night[t], t + " at night"));
  for (let r = 0; r < 1; r += 0.05) assert.ok(night[C.walkerType(at(22), r)] > 0);
});
