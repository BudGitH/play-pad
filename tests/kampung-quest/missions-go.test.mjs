// PLAY-035: missions on the move. Courses in order and in any order, stars for a time, the rival, things that run
// ahead, playing again for a better time, the clock and the saved best, and every new mission played from its data.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim, plain } from "./load-sim.mjs";

const KQ = loadSim();
const {
  Course,
  COURSES,
  Missions,
  MISSIONS_FLEX,
  NPC_IDS,
  HELPERS,
  GUIDES,
  POI_IDS,
  STICKERS,
  RIDE_WORD,
} = KQ.Sim;
const GO = MISSIONS_FLEX.filter((m) => m.area === "go");
const STEPS = ["mount", "course", "chase", "lift", "talk", "photo"];
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const LINE = { id: "line", mode: "gates", r: 2, at: [[0, 0], [10, 0], [10, 20]] }; // prettier-ignore

/** Do the current step of the active mission (every checkpoint of a course, one by one). */
function doStep(t, secs = 1) {
  const p = t.progress();
  const event = { type: p.type, target: p.target, item: p.item || undefined };
  let res = null;
  for (let i = p.count; i < p.need; i += 1) {
    res = t.notify(event);
    t.tick(secs);
  }
  return res;
}

test("along and placeOn: a point on the line, its direction, its end, and back again", () => {
  near(Course.length(LINE.at), 30);
  const p = Course.along(LINE.at, 15);
  near(p.x, 10);
  near(p.z, 5);
  near(p.yaw, 0);
  assert.equal(p.end, false);
  assert.equal(Course.along(LINE.at, 99).end, true);
  near(Course.placeOn(LINE.at, 11, 5), 15);
  assert.equal(Course.along([[3, 4]], 1).end, true);
});

test("a course in order takes only the next checkpoint; in any order takes each once", () => {
  const c = Course.create(LINE);
  assert.equal(Course.pass(c, 10, 0, null), -1, "the second one is not next");
  assert.equal(Course.pass(c, 0.5, 0.5, null), 0);
  assert.deepEqual(plain(Course.live(c)), [1]);
  assert.equal(Course.pass(c, 0.5, 0.5, null), -1);
  const any = Course.create({ ...LINE, mode: "any" }, [0]);
  assert.deepEqual(plain(Course.live(any)), [1, 2]);
  assert.equal(Course.pass(any, 10, 20, null), 2);
  assert.deepEqual(plain(Course.live(any)), [1]);
});

test("a course for a bicycle counts only on a bicycle, one on foot only on foot", () => {
  const bike = { ...LINE, ride: ["bike"] };
  assert.equal(Course.pass(Course.create(bike), 0, 0, null), -1);
  assert.equal(Course.pass(Course.create(bike), 0, 0, "car"), -1);
  assert.equal(Course.pass(Course.create(bike), 0, 0, "bike"), 0);
  assert.equal(Course.suits(LINE, "bike"), false);
  assert.equal(Course.suits(LINE, null), true);
});

test("stars: three for a good pace, two for a relaxed one, one for getting there", () => {
  const t = Course.times(LINE);
  assert.ok(t.three > 30 / 4.4, "nobody has to be faster than a run");
  assert.equal(Course.stars(LINE, t.three), 3);
  assert.equal(Course.stars(LINE, t.two), 2);
  assert.equal(Course.stars(LINE, t.two + 500), 1);
});

test("the rival waits when far ahead, hurries when far behind, and gets home", () => {
  const def = { ...LINE, at: [[0, 0], [100, 0]], rival: { speed: 4 } }; // prettier-ignore
  const c = Course.create(def);
  c.rival = 50;
  Course.runRival(c, 1, 0, 0);
  near(c.rival, 52.2);
  c.rival = 0;
  Course.runRival(c, 1, 50, 0);
  near(c.rival, 4.48);
  assert.equal(c.rivalHome, false);
  Course.runRival(c, 100, 95, 0);
  assert.equal(c.rivalHome, true);
});

test("a runaway trolley tires and can always be caught; a guide waits for the hero", () => {
  const roll = Course.runaway({ at: [[0, 0], [900, 0]], lead: { speed: 3.9, chase: true, reach: 1.5 } }); // prettier-ignore
  for (let i = 0; i < 120; i += 1) Course.flee(roll, 1, 20);
  near(roll.speed, 1.6);
  assert.equal(roll.caught, false);
  Course.flee(roll, 0.1, 1);
  assert.equal(roll.caught, true);
  const cat = Course.runaway({ at: [[0, 0], [10, 0]], lead: { speed: 2, wait: 8, reach: 3 } }); // prettier-ignore
  assert.equal(Course.flee(cat, 1, 20).moving, false);
  assert.equal(Course.flee(cat, 1, 2).moving, true);
  assert.equal(cat.caught, false, "not before the end of the walk");
  for (let i = 0; i < 9; i += 1) Course.flee(cat, 1, 2);
  assert.equal(cat.caught, true);
});

test("the missions on the move: known people and places, a course per timed step, four kinds of play at least", () => {
  assert.ok(GO.filter((m) => !m.region).length >= 10 && GO.length >= 14);
  const kinds = new Set();
  GO.forEach(function (m) {
    assert.ok(NPC_IDS.includes(m.giver) || HELPERS[m.giver] || GUIDES[m.giver], m.giver);
    assert.ok(m.again && !m.daily, m.id + " can always be played");
    if (m.medal) assert.ok(COURSES[m.medal], m.medal);
    assert.ok(STICKERS.some((s) => s.id === m.reward.stickers[0]), m.id + " sticker"); // prettier-ignore
    assert.ok(m.reward.coins <= 10, m.id + " coins");
    m.steps.forEach(function (s) {
      kinds.add(s.type);
      assert.ok(STEPS.includes(s.type) && s.label.length > 5, m.id + " " + s.type);
      if (s.type === "talk") assert.ok(NPC_IDS.includes(s.target) || HELPERS[s.target], s.target);
      (s.ride || []).forEach((r) => assert.ok(RIDE_WORD[r], r));
      if (s.type === "course") assert.equal(s.count, COURSES[s.target].at.length);
      if (s.type === "chase") assert.ok(COURSES[s.target].lead);
      if (s.type === "photo") assert.ok(POI_IDS.includes(s.target));
    });
  });
  ["mount", "course", "chase", "lift"].forEach((k) => assert.ok(kinds.has(k), k));
});

test("every mission on the move can be played to its end, with stars, coins and a sticker", () => {
  GO.forEach(function (m) {
    const t = Missions.create({ region: m.region || "kampung", hasPoi: () => true });
    assert.equal(t.accept(m.id).ok, true, m.id);
    let res = null;
    for (let i = 0; i < m.steps.length; i += 1) res = doStep(t);
    assert.equal(res.completed, true, m.id);
    assert.ok(res.run.stars >= 1 && res.run.stars <= 3);
    assert.ok(res.reward.coins >= 10);
    assert.equal(res.reward.stickers.length, 1);
  });
});

test("the clock runs from the first checkpoint, gives the stars, and keeps the best time", () => {
  const t = Missions.create({ region: "kampung", hasPoi: () => true });
  t.accept("go_race");
  t.tick(100);
  assert.equal(t.runClock(), null, "not before the first checkpoint");
  t.notify({ type: "course", target: "pond_race" });
  t.tick(2);
  near(t.runClock().secs, 2);
  assert.equal(t.runClock().three, Course.times(COURSES.pond_race).three);
  const slow = doStep(t, 60);
  assert.equal(slow.run.stars, 1);
  assert.equal(slow.run.record, false, "a first time is not a record");
  const first = t.bestOf("go_race");
  assert.equal(t.accept("go_race").ok, true, "again on the same day");
  const quick = doStep(t, 1);
  assert.equal(quick.run.stars, 3);
  assert.equal(quick.run.record, true);
  assert.ok(t.bestOf("go_race") < first);
  assert.equal(quick.reward.coins, 5, "two coins again today, three for the first gold run");
});

test("a giver offers the mission the player came for first, and a done race again", () => {
  const t = Missions.create({ region: "kampung", hasPoi: () => true });
  assert.equal(t.offerFor("kid_wei").id, "visit_the_ponies");
  t.want("go_race");
  assert.equal(t.wanted(), "go_race");
  assert.equal(t.offerFor("kid_wei").id, "go_race");
  assert.equal(t.againFor("kid_wei"), null);
  t.accept("go_race");
  doStep(t);
  assert.equal(t.offerFor("kid_wei").id, "visit_the_ponies");
  assert.equal(t.againFor("kid_wei").id, "go_race");
  assert.ok(!t.available().some((m) => m.id === "go_race"), "done for today, so it wears no star");
});

test("best times and a running clock survive a save; broken ones are dropped", () => {
  const t = Missions.create({ region: "kampung", hasPoi: () => true });
  t.accept("go_race");
  doStep(t);
  t.accept("go_race");
  t.notify({ type: "course", target: "pond_race" });
  t.tick(7);
  const saved = JSON.parse(JSON.stringify(t.snapshot()));
  const u = Missions.create({ region: "kampung", hasPoi: () => true });
  u.restore(saved);
  assert.equal(u.bestOf("go_race"), t.bestOf("go_race"));
  near(u.runClock().secs, 7);
  u.restore({
    best: { go_race: "soon", prata_dash: 9, nobody: 4 },
    active: { id: "go_race", clock: -4 },
  });
  assert.equal(u.bestOf("go_race"), null);
  assert.equal(u.bestOf("prata_dash"), null);
});

test("a prayer stops the clock and takes no checkpoint", () => {
  let praying = false;
  const t = Missions.create({ region: "kampung", hasPoi: () => true, isPaused: () => praying });
  t.accept("go_race");
  t.notify({ type: "course", target: t.progress().target });
  t.tick(5);
  const before = t.runClock().secs;
  praying = true;
  t.tick(60);
  t.notify({ type: "course", target: "pond_race" });
  praying = false;
  assert.equal(t.progress().count, 1);
  near(t.runClock().secs, before);
  t.tick(1);
  assert.ok(t.runClock().secs > before);
});

test("a round in any order goes on after a reload with the places that are really left", () => {
  const opts = { region: "kampung", hasPoi: () => true };
  const t = Missions.create(opts);
  t.accept("go_papers");
  t.notify({ type: "mount", target: t.progress().target });
  [4, 6, 4].forEach((who) => t.notify({ type: "course", target: "paper_round", who }));
  const saved = JSON.parse(JSON.stringify(t.snapshot()));
  const back = Missions.create(opts);
  back.restore(saved);
  assert.equal(back.progress().count, 2, "the same place twice counts once");
  assert.deepEqual(plain(back.progress().passed), [4, 6]);
  const run = Course.create(COURSES.paper_round, back.progress().passed);
  assert.deepEqual(plain(Course.live(run)), [0, 1, 2, 3, 5]);
  delete saved.active.seen;
  back.restore(saved);
  assert.deepEqual(plain(back.progress().passed), [0, 1], "an older save still loads");
});

test("a second go on the same day pays the small sum, however fast", () => {
  const t = Missions.create({ region: "kampung", hasPoi: () => true });
  const play = function () {
    t.accept("go_race");
    return doStep(t, 0.1);
  };
  const [first, second] = [play(), play()];
  assert.equal(first.run.stars, 3);
  assert.equal(second.run.stars, 3);
  assert.ok(first.reward.coins > 10);
  assert.equal(second.reward.coins, 2);
});
