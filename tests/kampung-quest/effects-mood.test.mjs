// How strong the extra effects are at each place and hour (js/sim/effects-mood.js with js/data/effects-looks.js), PLAY-047.
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { loadSim } from "./load-sim.mjs";

const JS = "../../games/kampung-quest/js/";
const SUN = { rise: 411, set: 1134 }; // Singapore, 26 November
const MAKKAH = { rise: 398, set: 1058 };
const { D, M } = load();
const street = { base: "street", near: {} };
const near = (place, share) => ({ base: "street", near: { [place]: share } });
const plain = (row) => JSON.parse(JSON.stringify(row)); // out of the sandbox

/** A fresh copy of the sim and its data. */
function load() {
  const sandbox = loadSim(["../data/effects-looks", "effects-mood"]);
  return { D: sandbox.EFFECTS_LOOKS, M: sandbox.Sim.EffectsMood };
}

/** The sim on a desk of the test's own, so that the owner may change anything on the real one. */
function withRows(rows) {
  const copy = load();
  copy.D.base = { ao: 100, reach: 50, haze: 0, bloom: 60, start: 55, exp: 100, con: 20, warm: 8, sat: 100, edge: 15 }; // prettier-ignore
  copy.D.rows = { "street.dawn": {}, "street.day": {}, "street.dusk": {}, "street.night": {}, ...rows }; // prettier-ignore
  copy.D.margin = 12;
  copy.D.places = { street: {}, bay: {}, hawker: {}, haramain: {}, home: { always: true } };
  copy.D.marks = [["night", "rise", -60], ["dawn", "rise", 0], ["dawn", "rise", 90], ["day", "rise", 180], ["day", "set", -150], ["dusk", "set", -60], ["dusk", "set", 15], ["night", "set", 75]]; // prettier-ignore
  return copy;
}

test("each place and hour has the look of its row, on top of the base", () => {
  const { D: desk, M: mood } = withRows({
    "street.dawn": { haze: 1 },
    "street.day": { haze: 2 },
    "street.dusk": { haze: 3 },
    "street.night": { haze: 4 },
    "bay.dawn": { haze: 5 },
    "hawker.night": { haze: 6 },
    "haramain.dusk": { haze: 7 },
    "home.always": { haze: 8 },
  });
  const cases = [
    ["07:50 bus stop", 470, SUN, street, 1],
    ["10:00 bus stop", 600, SUN, street, 2],
    ["18:25 main road", 1105, SUN, street, 3],
    ["21:00 bus stop", 1260, SUN, street, 4],
    ["08:00 Gelam Bay", 480, SUN, near("bay", 1), 5],
    ["10:00 Gelam Bay, no row of its own", 600, SUN, near("bay", 1), 2],
    ["21:00 hawker centre", 1260, SUN, near("hawker", 1), 6],
    ["17:50 Makkah plaza", 1070, MAKKAH, { base: "haramain", near: {} }, 7],
    ["at home at night", 1260, SUN, { base: "home", near: {} }, 8],
  ];
  for (const [name, minute, sun, where, haze] of cases)
    assert.deepEqual(plain(mood.at(minute, sun, where)), { ...plain(desk.base), haze }, name);
});

test("every row names a real place and part of the day, and every value is within its slider", () => {
  const parts = new Set(D.marks.map((mark) => mark[0]));
  const inRange = ([id, value]) => value >= D.controls[id].min && value <= D.controls[id].max;
  assert.deepEqual(Object.keys(D.base).sort(), Object.keys(D.controls).sort());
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

test("every box of a place is one of the world's layout", () => {
  const window = {}; // these files ask for a window
  for (const name of ["layout", "layout-centre", "layout-gelam", "layout-pasir"])
    vm.runInNewContext(readFileSync(new URL(`${JS}world/${name}.js`, import.meta.url), "utf8"), { window }); // prettier-ignore
  const { LAYOUT } = window.KQ.WorldParts;
  for (const [id, place] of Object.entries(D.places))
    for (const name of place.boxes || []) {
      const box = name.split(".").reduce((at, key) => at && at[key], LAYOUT);
      assert.ok(["x0", "x1", "z0", "z1"].every((k) => Number.isFinite(box?.[k])), id + ": no box " + name); // prettier-ignore
    }
});

/** The largest step between two rows, as a part of each slider's range. */
const step = (a, b) =>
  Math.max(
    ...Object.entries(D.controls).map(([id, c]) => Math.abs(a[id] - b[id]) / (c.max - c.min)),
  );

test("the owner's look changes smoothly through the day in every place, over midnight too", () => {
  const places = [street, near("bay", 1), near("hawker", 1), near("bay", 0.5), { base: "haramain", near: {} }]; // prettier-ignore
  for (const sun of [SUN, MAKKAH])
    for (const where of places) {
      const day = Array.from({ length: 1441 }, (_, m) => M.at(m, sun, where));
      const steps = day.slice(1).map((row, i) => step(row, day[i]));
      assert.ok(Math.max(...steps) <= 0.05, "largest step " + Math.max(...steps));
    }
});

test("the look fades in on the way to a place", () => {
  const { M: mood } = withRows({ "hawker.night": { sat: 150 } });
  const box = { x0: 0, x1: 20, z0: 0, z1: 20 };
  assert.equal(mood.share(10, 10, box), 1);
  assert.equal(mood.share(-12, 10, box), 0);
  assert.equal(mood.share(-6, 10, box), 0.5);
  assert.equal(mood.share(1000, -1000, box), 0);
  const way = Array.from({ length: 31 }, (_, i) => mood.at(1260, SUN, near("hawker", mood.share(-15 + i / 2, 10, box)))); // prettier-ignore
  const steps = way.slice(1).map((row, i) => step(row, way[i]));
  assert.deepEqual([way[0].sat, way[30].sat], [100, 150]);
  assert.ok(Math.max(...steps) <= 0.05, "largest step " + Math.max(...steps));
});

test("a home looks the same at every hour", () => {
  const { M: mood } = withRows({ "street.night": { haze: 50 }, "home.always": { sat: 90 } });
  const home = { base: "home", near: {} };
  for (const m of [0, 411, 720, 1134, 1300]) assert.deepEqual(mood.at(m, SUN, home), mood.at(600, SUN, home)); // prettier-ignore
  assert.equal(mood.at(1300, SUN, home).sat, 90);
});

test("the look is data: changed, removed and new rows, places and times are simply used", () => {
  const { D: desk, M: mood } = withRows({ "hawker.night": { sat: 90 } });
  desk.rows["street.dusk"].haze = 5;
  assert.equal(mood.at(1105, SUN, street).haze, 5);
  delete desk.rows["hawker.night"];
  assert.deepEqual(plain(mood.at(1260, SUN, near("hawker", 1))), plain(mood.at(1260, SUN, street)));
  delete desk.places.home;
  delete desk.rows["home.always"];
  assert.deepEqual(mood.at(600, SUN, { base: "home", near: {} }), mood.at(600, SUN, street));
  desk.places.beach = {};
  desk.rows["beach.day"] = { sat: 120 };
  assert.equal(mood.at(720, SUN, near("beach", 1)).sat, 120);
  desk.marks.splice(3, 0, ["noon", "rise", 120]);
  desk.rows["street.noon"] = { con: 50 };
  assert.equal(mood.at(SUN.rise + 120, SUN, street).con, 50);
});

test("the neutral row is every slider at its off value", () => {
  for (const [id, off] of Object.entries(M.neutral())) assert.equal(off, D.controls[id].off, id);
  assert.deepEqual(Object.keys(M.neutral()), Object.keys(D.controls));
});
