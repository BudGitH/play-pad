// The colours of the vehicles (js/data/vehicle-colours.js) and which one stands where (js/game/vehicle-spots.js):
// PLAY-032 AC-6, "many variations of the vehicles in terms of colours". Also that the game's sets are the ones the
// approval pictures were made from (features/kampung-quest-vehicle-models/models/colours.json).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { plain } from "./load-sim.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const JS = path.join(ROOT, "games/kampung-quest/js");
const MODELS = path.join(ROOT, "features/kampung-quest-vehicle-models/models");
/** The sheet's own colour is the first of each set. */
const LEAST = { seal: 8, alphard: 8, dyna: 8, vstrom: 8, buzz: 8, mobot: 6, bus: 6, taxi: 4 };

/** The colour data, and the parking spots of a region, as the browser would load them. */
function load(region) {
  const sandbox = {
    KQ: {
      region,
      WorldParts: { LAYOUT: { centre: { busPark: { bus: { x: 91, z: 8, heading: 0 } } } } },
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const f of ["data/vehicle-colours.js", "sim/vehicle.js", "game/vehicle-spots.js"])
    vm.runInContext(fs.readFileSync(path.join(JS, f), "utf8"), sandbox, { filename: f });
  return sandbox.KQ;
}

/** How different two colours look: the straight distance in RGB, 0 to 441. */
function apart(a, b) {
  const part = (c, k) => (c >> k) & 255;
  return Math.hypot(...[16, 8, 0].map((k) => part(a, k) - part(b, k)));
}

test("every vehicle comes in many colours, no two of a set alike", () => {
  const { SETS } = load("kampung").VehicleColours;
  assert.deepEqual(Object.keys(SETS).sort(), Object.keys(LEAST).sort());
  for (const [model, set] of Object.entries(SETS)) {
    assert.ok(set.length >= LEAST[model], `${model}: ${set.length} colours`);
    assert.equal(new Set(set.map((c) => c[0])).size, set.length, `${model}: a name twice`);
    set.forEach((a, i) =>
      set.slice(i + 1).forEach((b) => {
        const far = Math.max(apart(a[1], b[1]), apart(a[2] ?? 0, b[2] ?? 0));
        assert.ok(far > 20, `${model}: ${a[0]} and ${b[0]} look the same`);
      }),
    );
  }
});

test("the game's colours are the approved ones, the reference sheet's own first", () => {
  const { SETS } = load("kampung").VehicleColours;
  const approved = JSON.parse(fs.readFileSync(path.join(MODELS, "colours.json"), "utf8"));
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");
  for (const [model, set] of Object.entries(approved)) {
    const mine = SETS[model].map(([name, a, b]) => [name, hex(a), b === undefined ? null : hex(b)]);
    const theirs = Object.entries(set).map(([name, c]) => [name, c.paint, c.paint2 ?? null]);
    assert.deepEqual(plain(mine), theirs, model); // plain: out of the sandbox
  }
});

test("pick goes round a set for ever, and a kind without a set has no look", () => {
  const { pick, of } = load("kampung").VehicleColours;
  const n = of("car", "sedan").length;
  assert.equal(pick("car", "sedan", n).color, pick("car", "sedan", 0).color);
  assert.equal(pick("car", "sedan", -1).color, pick("car", "sedan", n - 1).color);
  assert.ok(
    Number.isFinite(pick("lorry", "lorry", 1).color2),
    "the lorry's bed has a colour of its own",
  );
  assert.ok(!("color2" in pick("car", "mpv", 1)), "a car has one colour");
  assert.ok(Number.isFinite(pick("car", "buzz", 0).color2), "the van has two");
  assert.deepEqual(Object.keys(pick("bike", "bike", 0)), []);
});

test("no two parked cars or motorcycles of the kampung have the same look, and one bus stands ready", () => {
  const spots = load("kampung").Game.VehicleSpots.spots();
  for (const kind of ["car", "moto"]) {
    const looks = spots.filter((s) => s.kind === kind).map((s) => s.style + ":" + s.color);
    assert.ok(looks.length >= 6, `${kind}: ${looks.length} parked`);
    assert.equal(new Set(looks).size, looks.length, `${kind}: ${looks}`);
  }
  assert.equal(spots.filter((s) => s.kind === "bus").length, 1);
  assert.equal(spots.filter((s) => s.kind === "lorry").length, 1);
});
