// The Ta'if missions (PLAY-036): six of them, built from known step kinds, with people, places and courses that exist.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const KQ = loadSim();
const { MISSIONS_FLEX, HELPERS, GUIDES, HOLY_POI_IDS, STICKERS, COURSES, Course } = KQ.Sim;
const LIST = MISSIONS_FLEX.filter((m) => m.area === "taif");
const KINDS = new Set(["talk", "deliver", "buy", "goto", "photo", "take", "mount", "course"]);

const stepsOf = (m) => m.steps.flatMap((s) => s.of || [s]);

test("six missions of the holy cities, offered from a person in Ta'if", () => {
  assert.equal(LIST.length, 6);
  for (const m of LIST) {
    assert.equal(m.region, "haramain", m.id);
    assert.ok(HELPERS[m.giver] || GUIDES[m.giver], m.id + " giver " + m.giver);
    for (const id of m.needs) assert.ok(HOLY_POI_IDS.includes(id), m.id + " needs " + id);
    for (const id of m.reward.stickers)
      assert.ok(
        STICKERS.some((s) => s.id === id),
        id,
      );
  }
});

test("every step is a known kind with a target that exists", () => {
  for (const m of LIST) {
    for (const s of stepsOf(m)) {
      assert.ok(KINDS.has(s.type), m.id + " " + s.type);
      if (s.type === "course") assert.equal(s.count, COURSES[s.target].at.length, s.target);
      if (s.type === "talk") assert.ok(HELPERS[s.target], s.target);
      if (s.type === "photo" || s.type === "take") assert.ok(HOLY_POI_IDS.includes(s.target), s.target); // prettier-ignore
    }
  }
});

test("the Ta'if courses lie inside the town and can be run", () => {
  const mine = Object.values(COURSES).filter((c) => c.city === "taif");
  assert.equal(mine.length, 4);
  for (const c of mine) {
    for (const [x, z] of c.at) assert.ok(x > 1000 && x < 1240 && Math.abs(z) < 90, c.id);
    assert.ok(Course.create(c, c.at.length), c.id);
  }
});
