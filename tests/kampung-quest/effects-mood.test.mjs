// How strong the extra effects are at each place and hour (js/sim/effects-mood.js with js/data/effects-looks.js), PLAY-047.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const SUN = { rise: 411, set: 1134 }; // Singapore, 26 November
const MAKKAH = { rise: 398, set: 1058 };
const { KQ, D, M } = load();
const street = { base: "street", near: {} };
const near = (place, share) => ({ base: "street", near: { [place]: share } });
const plain = (row) => JSON.parse(JSON.stringify(row)); // out of the sandbox

/** A fresh copy of the sim and its data. */
function load() {
  const sandbox = loadSim(["../data/effects-looks", "effects-mood"]);
  return { KQ: sandbox, D: sandbox.EFFECTS_LOOKS, M: sandbox.Sim.EffectsMood };
}

const OWNER = { ao: 100, reach: 50, haze: 0, bloom: 60, start: 55, exp: 100, con: 20, warm: 8, sat: 100, edge: 15 }; // prettier-ignore
const CHOSEN = [
  ["07:50 bus stop", 470, SUN, street, { haze: 42, warm: 12 }],
  ["08:00 Gelam Bay", 480, SUN, near("bay", 1), { haze: 18, bloom: 50 }],
  ["10:00 bus stop", 600, SUN, street, { bloom: 40, start: 65, warm: 4 }],
  ["17:50 Makkah plaza", 1070, MAKKAH, { base: "haramain", near: {} }, { haze: 45, bloom: 90, warm: 10, exp: 108 }], // prettier-ignore
  ["18:25 main road", 1105, SUN, street, { haze: 55, bloom: 80, warm: 14 }],
  ["21:00 bus stop", 1260, SUN, street, { haze: 60, bloom: 130, start: 35, warm: 0, con: 10 }],
  ["21:00 hawker centre", 1260, SUN, near("hawker", 1), { start: 70, warm: 4 }],
];

for (const [name, minute, sun, where, own] of CHOSEN)
  test("the owner's settings: " + name, () => {
    assert.deepEqual(plain(M.at(minute, sun, where)), { ...OWNER, ...own });
  });

test("every row names a real place and part of the day, and every value is within its slider", () => {
  const parts = new Set(D.marks.map((mark) => mark[0]));
  const inRange = ([id, value]) => value >= D.controls[id].min && value <= D.controls[id].max;
  assert.deepEqual(Object.keys(D.base).sort(), Object.keys(D.controls).sort());
  assert.ok(Object.keys(D.rows).length >= 10);
  for (const [slot, row] of [["base", D.base], ...Object.entries(D.rows)]) {
    if (slot !== "base") {
      const [place, part] = slot.split(".");
      assert.ok(D.places[place], slot);
      assert.ok(D.places[place].always ? part === "always" : parts.has(part), slot);
    }
    for (const entry of Object.entries(row)) {
      assert.ok(D.controls[entry[0]], slot + ": no slider " + entry[0]);
      assert.ok(inRange(entry), slot + ": " + entry);
    }
  }
  for (const part of parts)
    assert.ok(D.rows["street." + part], "the street has every part: " + part);
  assert.ok(Object.values(D.controls).every((c) => c.off >= c.min && c.off <= c.max));
});

test("as shipped the effects are off, and only High would show them", () => {
  assert.equal(D.enabled, false);
  assert.deepEqual(plain(D.qualities), ["high"]);
});

/** The largest step between two rows, as a part of each slider's range. */
const step = (a, b) =>
  Math.max(
    ...Object.entries(D.controls).map(([id, c]) => Math.abs(a[id] - b[id]) / (c.max - c.min)),
  );

test("the look changes smoothly through the day in every place, over midnight too", () => {
  const places = [street, near("bay", 1), near("hawker", 1), near("bay", 0.5), { base: "haramain", near: {} }]; // prettier-ignore
  for (const sun of [SUN, MAKKAH])
    for (const where of places) {
      const day = Array.from({ length: 1441 }, (_, m) => M.at(m, sun, where));
      const steps = day.slice(1).map((row, i) => step(row, day[i]));
      assert.ok(Math.max(...steps) > 0, "the day does change");
      assert.ok(Math.max(...steps) <= 0.05, "largest step " + Math.max(...steps));
    }
});

test("the look fades in on the way to a place", () => {
  const box = { x0: 0, x1: 20, z0: 0, z1: 20 };
  assert.equal(M.share(10, 10, box), 1);
  assert.equal(M.share(-D.margin, 10, box), 0);
  assert.equal(M.share(-D.margin / 2, 10, box), 0.5);
  assert.equal(M.share(1000, -1000, box), 0);
  const way = Array.from({ length: 60 }, (_, i) => M.at(1260, SUN, near("hawker", M.share(-15 + i / 2, 10, box)))); // prettier-ignore
  const steps = way.slice(1).map((row, i) => step(row, way[i]));
  assert.ok(
    Math.max(...steps) > 0 && Math.max(...steps) <= 0.05,
    "largest step " + Math.max(...steps),
  );
});

test("a home looks the same at every hour", () => {
  const home = { base: "home", near: {} };
  for (const m of [0, 411, 720, 1134, 1300]) assert.deepEqual(plain(M.at(m, SUN, home)), plain(M.at(600, SUN, street))); // prettier-ignore
});

test("the look is data: changed, removed and new rows, places and times are simply used", () => {
  const { D: desk, M: mood } = load();
  desk.rows["street.dusk"].haze = 5;
  assert.equal(mood.at(1105, SUN, street).haze, 5);
  delete desk.rows["hawker.night"];
  assert.deepEqual(plain(mood.at(1260, SUN, near("hawker", 1))), plain(mood.at(1260, SUN, street)));
  desk.places.beach = {};
  desk.rows["beach.day"] = { sat: 120 };
  assert.equal(mood.at(720, SUN, near("beach", 1)).sat, 120);
  desk.marks.splice(3, 0, ["noon", "rise", 120]);
  desk.rows["street.noon"] = { con: 50 };
  assert.equal(mood.at(SUN.rise + 120, SUN, street).con, 50);
});

test("the neutral row is every slider at its off value", () => {
  assert.deepEqual(plain(M.neutral()), { ao: 0, reach: 50, haze: 0, bloom: 0, start: 55, exp: 100, con: 0, warm: 0, sat: 100, edge: 0 }); // prettier-ignore
  assert.ok(KQ.Sim.EffectsMood);
});
