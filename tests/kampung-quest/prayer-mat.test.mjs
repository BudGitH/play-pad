// The prayer mat (sejadah): its choices, the cleaning of a saved spec (old and hostile saves stay valid),
// the "lay it by itself" memories, the geometry rules and how the mat travels through the save and the
// shared look. Pure rules: js/sim/prayer-mat.js and save.js.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim, plain, memoryStorage } from "./load-sim.mjs";

const KQ = loadSim();
const { PrayerMat: M, Save } = KQ.Sim;

test("the mat has 8 base colours, 6 patterns and 4 border colours, all with distinct ids", () => {
  assert.equal(M.BASES.length, 8);
  assert.equal(M.PATTERNS.length, 6);
  assert.equal(M.BORDERS.length, 4);
  for (const list of [M.BASES, M.PATTERNS, M.BORDERS]) {
    assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  }
  for (const b of M.BASES)
    for (const k of ["hex", "deep", "soft"]) assert.match(b[k], /^#[0-9a-f]{6}$/);
  for (const b of M.BORDERS) assert.match(b.hex, /^#[0-9a-f]{6}$/);
  assert.deepEqual(plain(M.BASES.map((b) => b.id)), [
    "green",
    "maroon",
    "navy",
    "teal",
    "beige",
    "grey",
    "burgundy",
    "sky",
  ]);
  assert.deepEqual(plain(M.BORDERS.map((b) => b.id)), ["gold", "cream", "white", "black"]);
});

test("no pattern shows a living being (only arches, stars, flowers, stripes)", () => {
  const names = M.PATTERNS.map((p) => p.name.toLowerCase()).join(" ");
  assert.doesNotMatch(names, /animal|bird|cat|dog|person|face|human|horse|camel|fish/);
});

test("the default mat is deep green with a star pattern, gold border, tassels, not automatic", () => {
  assert.deepEqual(plain(M.DEFAULT), {
    base: "green",
    pattern: "star",
    border: "gold",
    tassels: true,
    auto: false,
    hall: false,
  });
  assert.deepEqual(plain(M.sanitize(undefined)), plain(M.DEFAULT));
});

test("sanitize drops unknown ids and non-boolean flags, and old or hostile values give the default", () => {
  const hostile = [null, 7, "x", [], { base: "<script>", pattern: 3, border: {}, tassels: "yes" }];
  for (const raw of hostile) assert.deepEqual(plain(M.sanitize(raw)), plain(M.DEFAULT));
  const proto = JSON.parse('{"__proto__":{"auto":true},"base":"navy","auto":"true"}');
  const clean = M.sanitize(proto);
  assert.equal(clean.base, "navy");
  assert.equal(clean.auto, false);
  assert.equal(Object.keys(clean).length, 6);
  assert.deepEqual(
    plain(Object.keys(M.sanitize({ extra: 1 })).sort()),
    Object.keys(M.DEFAULT).sort(),
  );
});

test("sanitize keeps every valid choice", () => {
  for (const b of M.BASES)
    for (const p of M.PATTERNS) {
      const s = M.sanitize({ base: b.id, pattern: p.id, border: "black", tassels: false });
      assert.equal(s.base, b.id);
      assert.equal(s.pattern, p.id);
      assert.equal(s.border, "black");
      assert.equal(s.tassels, false);
    }
});

test("patch changes one thing and cleans the rest; find falls back to the first entry", () => {
  const s = M.patch(M.DEFAULT, { border: "cream", base: "nope" });
  assert.equal(s.border, "cream");
  assert.equal(s.base, "green");
  assert.equal(M.find(M.BASES, "teal").id, "teal");
  assert.equal(M.find(M.BASES, "zzz").id, "green");
});

test("nameOf describes the mat in words", () => {
  assert.equal(M.nameOf(M.DEFAULT), "Deep green mat, geometric star, gold border, with tassels");
  assert.match(
    M.nameOf({ base: "sky", pattern: "kids", border: "white", tassels: false }),
    /^Sky blue mat, kids' stars, white border$/,
  );
});

test("the lay-it-by-itself memory is kept apart for carpeted halls and everywhere else", () => {
  assert.equal(M.wantsAuto(M.DEFAULT, false), false);
  assert.equal(M.wantsAuto(M.DEFAULT, true), false);
  const street = M.remember(M.DEFAULT, false, true);
  assert.equal(M.wantsAuto(street, false), true);
  assert.equal(M.wantsAuto(street, true), false, "a hall stays off until chosen there");
  const hall = M.remember(street, true, true);
  assert.equal(M.wantsAuto(hall, true), true);
  const skipped = M.remember(hall, false, false);
  assert.equal(M.wantsAuto(skipped, false), false);
  assert.equal(M.wantsAuto(skipped, true), true);
});

test("the mat lies ahead of the hero, turned the way they face (the qibla), about 70 x 115 cm", () => {
  assert.ok(Math.abs(M.SIZE.width - 0.7) < 0.01 && Math.abs(M.SIZE.length - 1.15) < 0.01);
  const west = M.matAt(10, 5, -Math.PI / 2); // the kampung's qibla
  assert.ok(west.x < 10, "ahead of the hero is west");
  assert.ok(Math.abs(west.z - 5) < 1e-9);
  assert.equal(west.heading, -Math.PI / 2);
  const north = M.matAt(0, 0, 0);
  assert.ok(north.z > 0 && Math.abs(north.x) < 1e-9);
  // the hero's spot stays on the mat for every heading
  for (let h = -3; h <= 3; h += 0.5) {
    const c = M.matAt(2, -3, h);
    const dx = 2 - c.x;
    const dz = -3 - c.z;
    const along = dx * Math.sin(h) + dz * Math.cos(h);
    const across = dx * Math.cos(h) - dz * Math.sin(h);
    assert.ok(Math.abs(along) < M.SIZE.length / 2 && Math.abs(across) < M.SIZE.width / 2);
  }
});

test("the hero steps onto the mat from behind its foot end", () => {
  const from = M.stepOnFrom(0, 0, 0);
  assert.ok(from.z < 0 && Math.abs(from.x) < 1e-9);
  assert.ok(Math.abs(Math.hypot(from.x, from.z) - M.STEP_ON_M) < 1e-9);
});

test("angleBetween is the smallest turn in degrees, wrapping round", () => {
  assert.ok(Math.abs(M.angleBetween(0, 0)) < 1e-9);
  assert.ok(Math.abs(M.angleBetween(Math.PI / 2, -Math.PI / 2) - 180) < 1e-6);
  assert.ok(Math.abs(M.angleBetween(3.1, -3.1) - ((2 * Math.PI - 6.2) * 180) / Math.PI) < 1e-6);
  assert.ok(Math.abs(M.angleBetween(0.1, 0.0) - 5.7296) < 1e-3);
});

test("the mat is saved, cleaned on load, and an old save without one gets the default", () => {
  const fresh = Save.defaultState();
  assert.deepEqual(plain(fresh.mat), plain(M.DEFAULT));
  const old = Object.assign({}, plain(fresh));
  delete old.mat;
  assert.deepEqual(plain(Save.sanitize(old).mat), plain(M.DEFAULT));
  const custom = Object.assign({}, plain(fresh), {
    mat: {
      base: "navy",
      pattern: "floral",
      border: "cream",
      tassels: false,
      auto: true,
      hall: false,
      evil: 1,
    },
  });
  const clean = Save.sanitize(custom).mat;
  assert.deepEqual(plain(clean), {
    base: "navy",
    pattern: "floral",
    border: "cream",
    tassels: false,
    auto: true,
    hall: false,
  });
});

test("the mat round-trips through a save and is shared by every region's slot", () => {
  const storage = memoryStorage();
  const state = Save.defaultState();
  state.mat = M.patch(M.DEFAULT, { base: "maroon", pattern: "kids", auto: true });
  assert.equal(Save.save(storage, state).ok, true);
  const again = Save.load(storage);
  assert.equal(again.status, "loaded");
  assert.equal(again.state.mat.base, "maroon");
  assert.equal(again.state.mat.pattern, "kids");
  assert.equal(again.state.mat.auto, true);
  // another region's slot (no save of its own) wears the same mat through the shared look
  const shared = JSON.parse(storage.getItem("kampung-quest:look"));
  assert.equal(shared.mat.base, "maroon");
  const other = loadSim(undefined, "haramain").Sim.Save.load(storage);
  assert.equal(other.state.mat.base, "maroon");
  // a New game gives every region the default mat again
  Save.clear(storage);
  assert.equal(Save.load(storage).state.mat.base, "green");
});
