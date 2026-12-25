// The HDB lift's rules (js/sim/lift.js, PLAY-037): buttons stay lit until served, storeys are served in order on the way,
// nothing pressed takes the lift home, the door buttons do what they say, and the ride ends only at its goal.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const { Lift } = loadSim(["lift"]).Sim;
const { TIME } = Lift;
const make = (o) => Lift.create({ floors: 12, at: 1, goal: 7, ...o });

/** Run for at most `s` seconds or until the ride is over; returns the storeys stopped at and all events. */
function run(L, s, dt = 0.05) {
  const stops = [];
  const events = [];
  for (let t = 0; t < s && !L.over; t += dt) {
    const e = Lift.step(L, dt);
    if (e) events.push(e);
    if (e === "arrive") stops.push(L.at);
  }
  return { stops, events };
}

test("with nothing pressed the lift goes to its goal by itself and the ride ends with open doors", () => {
  const L = make();
  const { stops, events } = run(L, 60);
  assert.deepEqual(stops, [7]);
  assert.equal(events.filter((e) => e === "pass").length, 5);
  assert.equal(L.over, true);
  assert.equal(L.doors, 1);
});

test("pressed storeys are served in order on the way, whatever the order they were pressed in", () => {
  const L = make();
  [5, 3, 7].forEach((f) => assert.equal(Lift.press(L, f), true));
  assert.deepEqual([...L.calls].sort(), [3, 5, 7]);
  assert.deepEqual(run(L, 60).stops, [3, 5, 7]);
});

test("a button stays lit until the lift has been there, and lights once", () => {
  const L = make();
  Lift.press(L, 4);
  assert.equal(Lift.press(L, 4), false);
  while (L.phase !== "opening") {
    assert.ok(L.calls.includes(4));
    Lift.step(L, 0.05);
  }
  assert.equal(L.at, 4);
  assert.deepEqual([...L.calls], []);
});

test("a storey above the goal: the lift goes on up first when nobody steps out, then comes back", () => {
  const L = make();
  [9, 7].forEach((f) => Lift.press(L, f));
  const first = run(L, 60);
  assert.deepEqual(first.stops, [7, 9, 7]);
  assert.equal(L.over, true);
});

test("one may step out at the goal while other storeys are still lit, and nowhere else", () => {
  const L = make();
  [3, 9, 7].forEach((f) => Lift.press(L, f));
  while (L.phase !== "open") Lift.step(L, 0.05);
  assert.equal(L.at, 3);
  assert.equal(Lift.canLeave(L), false);
  assert.equal(Lift.leave(L), false);
  while (!(L.phase === "open" && L.at === 7)) Lift.step(L, 0.05);
  assert.equal(Lift.canLeave(L), true);
  assert.equal(Lift.leave(L), true);
});

test("doors: the open button keeps or brings them open, the close button shuts them at once", () => {
  const L = make();
  Lift.press(L, 2);
  while (L.phase !== "open") Lift.step(L, 0.05);
  Lift.closeDoors(L);
  assert.equal(L.phase, "closing");
  Lift.step(L, 0.3);
  assert.ok(L.doors < 1);
  Lift.openDoors(L);
  while (L.phase !== "open") Lift.step(L, 0.05);
  assert.equal(L.doors, 1);
  Lift.step(L, 0.8);
  const waited = L.t;
  Lift.openDoors(L);
  assert.ok(L.t < waited, "it waits afresh");
});

test("the doors never open between two storeys, and the car never moves with open doors", () => {
  const L = make();
  Lift.press(L, 6);
  for (let i = 0; i < 2000 && !L.over; i += 1) {
    if (i % 7 === 0) Lift.openDoors(L);
    if (i % 11 === 0) Lift.closeDoors(L);
    Lift.step(L, 0.05);
    if (L.phase === "move") assert.equal(L.doors, 0);
  }
});

test("pressing the storey one stands at opens the doors; storeys that do not exist are refused", () => {
  const L = make();
  assert.equal(Lift.press(L, 1), false);
  assert.equal(L.phase, "opening");
  [0, 13, 2.5, NaN, "3"].forEach((f) => assert.equal(Lift.press(L, f), false));
  assert.deepEqual([...L.calls], []);
});

test("down works like up, Skip ends at the goal, and a lift that stands at its goal just opens", () => {
  const down = make({ at: 7, goal: 1 });
  Lift.press(down, 4);
  assert.deepEqual(run(down, 60).stops, [4, 1]);
  const skip = make();
  Lift.press(skip, 3);
  Lift.finish(skip);
  assert.deepEqual([skip.at, skip.doors, skip.over, skip.calls.length], [7, 1, true, 0]);
  const here = make({ at: 7 });
  run(here, TIME.idle + 3);
  assert.equal(here.over, true);
});

test("the storeys have names to say", () => {
  assert.equal(Lift.word(7), "Seventh");
  assert.equal(Lift.word(12), "Twelfth");
  assert.equal(Lift.word(40), "Storey 40");
});

test("on the way down a storey pressed too late is still served before the street", () => {
  const L = make({ at: 7, goal: 1 });
  Lift.press(L, 1);
  while (L.at !== 4) Lift.step(L, 0.05);
  Lift.press(L, 5);
  const { stops } = run(L, 90);
  assert.deepEqual(stops, [5, 1]);
  assert.deepEqual([L.over, L.calls.length], [true, 0]);
});
