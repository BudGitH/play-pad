// A visit to a shop, one card at a time (KQ.Sim.Visit), and the words of every shop (js/data/shop-visits.js).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { loadSim, loadSimWithData, plain } from "./load-sim.mjs";

const { Sim, SHOP_VISITS } = loadSimWithData();
const { Visit } = Sim;
const EVERY = Object.keys(SHOP_VISITS).flatMap((r) =>
  Object.keys(SHOP_VISITS[r]).map((sign) => ({ r, sign, def: SHOP_VISITS[r][sign] })),
);
const CLINIC = SHOP_VISITS.kampung.KLINIK;
const SHOPS = EVERY.filter((e) => e.def !== CLINIC);
/** Every visit as it can be played: also the one a girl gets where the shop has another for her. */
const PLAYED = EVERY.flatMap((e) =>
  e.def.girl ? [e, { ...e, sign: e.sign + " (girl)", def: Visit.suited(e.def, true) }] : [e],
);
const CARD = {
  see: [["left", "🧵", "Cloth", "Words."]],
  make: {
    title: "Make",
    emoji: "🎨",
    end: "Your {0} cloth, a {1} one.",
    steps: [
      { say: "Pick", pick: [["r", "🔴", "Red", "#ff0000"], ["o", "🟠", "Orange", "#ff8000"]], into: "a", show: "try_x", hold: "floor" }, // prettier-ignore
      { say: "Again", pick: [["b", "🔵", "Blue", "#0000ff"], ["o", "🟠", "Orange", "#ff8000"]], into: "a", art: "ground" }, // prettier-ignore
      { say: "Stir", tap: 2, act: "Stir", unit: "turn", grow: true, spin: 3, shine: true, glow: true, pose: "press" }, // prettier-ignore
      { say: "Which?", quiz: [["y", "👍", "Yes", "#00ff00"], ["n", "👎", "No", "#ff0000"]], right: "y", yes: "Right!", show: "try_y" }, // prettier-ignore
      { say: "Look at it." },
    ],
  },
};

/** Play a visit to its end, taking option `n` wherever there is a choice; returns the cards seen. */
function play(def, n) {
  const v = Visit.open(def);
  const cards = [v.card()];
  for (let i = 0; i < 80; i += 1) {
    const c = v.card();
    if (c.choices && !c.ready) {
      const st = c.step;
      const id = st.quiz ? st.right : c.choices[n % c.choices.length].id;
      assert.equal(v.choose(id), "chosen");
    }
    const did = v.next();
    if (did === "end") return { v, cards, last: v.card() };
    cards.push(v.card());
  }
  throw new Error("the visit never ends");
}

test("look, choose, tap, answer, end: one card after the other", () => {
  const v = Visit.open(CARD);
  assert.deepEqual([v.card().kind, v.card().total, v.card().back], ["see", 7, false]);
  assert.equal(v.next(), "page");
  assert.equal(v.next(), "wait", "a choice is needed first");
  assert.equal(v.choose("zzz"), null);
  assert.equal(v.choose("r"), "chosen");
  assert.equal(v.first(), "r");
  assert.equal(v.next(), "page");
  assert.equal(v.choose("o"), "chosen");
  v.next();
  assert.deepEqual([v.next(), v.next(), v.next()], ["tap", "tap", "page"]);
  assert.equal(v.choose("n"), "nearly");
  assert.equal(v.card().ready, false);
  assert.match(v.card().note, /Nearly/);
  assert.equal(v.choose("y"), "chosen");
  assert.equal(v.card().note, "Right!");
  v.next();
  assert.equal(v.card().kind, "say");
  v.next();
  const end = v.card();
  assert.deepEqual([end.kind, end.lines[0]], ["end", "Your red cloth, an orange one."]);
  assert.equal(v.next(), "end");
});

test("the thing in the hands follows the steps: colours mix, it grows, it is put down", () => {
  const v = Visit.open(CARD);
  assert.equal(v.look().model, null);
  v.jump();
  v.choose("r");
  assert.deepEqual([v.look().model, v.look().hold, v.look().colours.a], ["try_x", "floor", "#ff0000"]); // prettier-ignore
  v.next();
  v.choose("b");
  assert.equal(v.look().colours.a, Visit.mix("#ff0000", "#0000ff"));
  assert.equal(v.look().art.ground.id, "b");
  v.next();
  v.next();
  const l = v.look();
  assert.deepEqual([l.grow, l.shine, l.glow, l.spin, l.pose, l.count], [0.5, 0.5, 0.5, 3, "press", 1]); // prettier-ignore
  v.next();
  v.next();
  assert.deepEqual([v.look().model, v.look().hold, v.look().grow, v.look().spin], ["try_y", "tray", 0, 0]); // prettier-ignore
});

test("Back goes one card back and what was done there can be done again", () => {
  const v = Visit.open(CARD);
  assert.equal(v.back(), false, "nothing before the first card");
  v.next();
  v.choose("r");
  v.next();
  assert.equal(v.back(), true);
  assert.equal(v.card().ready, false, "choose again");
  assert.equal(v.back(), true);
  assert.equal(v.card().kind, "see");
});

test("mixing keeps to the two colours, and article and capitals are right", () => {
  assert.equal(Visit.mix("#ff0000", "#ff0000"), "#ff0000");
  assert.match(Visit.mix("#ff0000", "#0000ff"), /^#b400b4$/);
  assert.equal(Visit.fill("A {0}!", ["Orchid"]), "An orchid!");
  assert.equal(Visit.fill("{0} and {1}", ["Rose", "Lime"]), "Rose and lime");
  assert.equal(Visit.fill("It is {0}", ["Ajwa"], true), "It is Ajwa");
});

test("every shop has three things to look at and something to make, in short plain words", () => {
  assert.equal(SHOPS.length, 40);
  const places = ["left", "right", "back", "table", "wall", "up", "front", "till"];
  SHOPS.forEach(({ sign, def }) => {
    assert.equal(def.see.length, 3, sign);
    def.see.forEach(([where, emoji, title, words]) => {
      assert.ok(places.includes(where) && emoji && title, sign);
      assert.ok(words.length > 20 && words.length <= 130, `${sign}: "${words}" is ${words.length}`);
    });
    assert.ok(def.make.steps.length >= 2 && def.make.steps.length <= 5, sign);
    assert.ok(def.make.steps[0].show, `${sign}: something to hold from the first step on`);
    def.make.steps.forEach((st) => {
      assert.ok(st.say.length <= 130, `${sign}: ${st.say}`);
      const options = st.pick || st.quiz || [];
      options.forEach((o) => assert.match(o[3], /^#[0-9a-f]{6}$/, sign));
      if (st.pick) assert.ok(st.into || st.art, `${sign}: a choice one can see`);
      if (st.quiz) assert.ok(st.quiz.some((o) => o[0] === st.right) && st.yes, sign);
      if (st.tap) assert.ok(st.tap <= 7 && st.act && st.unit, sign);
    });
  });
});

test("the doctor's visit: from the desk to the sticker, with other words for each reason to come", () => {
  const order = ["desk", "wait", "scale", "couch", "eyes", "room"];
  const [ask] = CLINIC.make.steps;
  assert.deepEqual(plain(ask.pick.map((o) => o[0])), ["check", "knee", "cough", "tired"]);
  const told = ask.pick.map((_, n) => {
    const { cards, last } = play(CLINIC, n);
    const at = [...new Set(cards.map((c) => c.where))];
    assert.deepEqual(plain(at), order, "one place after the other, never back");
    assert.equal(last.where, "room", "the end is where the last card was");
    assert.match(last.lines[0], /sticker for you/);
    return cards.map((c) => c.lines[0]).join("|");
  });
  assert.equal(new Set(told).size, 4, "each reason has a visit of its own");
  assert.match(told[1], /plaster/);
  assert.match(told[2], /cough/);
  assert.match(told[3], /tired/);
});

test("the words of a reason stand in for the usual ones, and nothing else changes", () => {
  const usual = CLINIC.make.steps;
  const { stepsFor, placeOf } = Visit;
  assert.deepEqual(plain(stepsFor(CLINIC, "check")).length, usual.length);
  const knee = stepsFor(CLINIC, "knee");
  assert.equal(knee.length, usual.length);
  const changed = knee.filter((st, i) => st.say !== usual[i].say || st.done !== usual[i].done);
  assert.equal(changed.length, 1);
  assert.ok(changed[0].pick && !changed[0].quiz, "a plaster is chosen, not guessed");
  assert.equal(CLINIC.make.steps, usual, "the data itself is as it was");
  const where = usual.map((_, at) => placeOf({ steps: usual, at }));
  assert.equal(where[0], "desk");
  assert.equal(where[4], "couch", "a step without a place stays where the last one was");
  assert.equal(
    placeOf({ steps: CARD.make.steps, at: 1 }),
    null,
    "a shop has one place to make things",
  );
});

test("a doctor's visit is gentle: nothing hurts, nobody is told off, and the words are short", () => {
  const say = JSON.stringify(CLINIC);
  assert.doesNotMatch(say, /needle|injection|blood|pain|hurt|naughty|bad\b|must not/i);
  CLINIC.make.steps.forEach((st) => {
    const all = [st, ...Object.values(st.by || {})];
    all.forEach((x) => [x.say, x.done, x.yes, x.host && x.host[1]].forEach((t) => assert.ok(!t || t.length <= 90, t))); // prettier-ignore
  });
});

test("every visit can be played to its end, whatever one chooses", () => {
  PLAYED.forEach(({ sign, def }) => {
    for (let n = 0; n < 3; n += 1) {
      const { last } = play(def, n);
      assert.equal(last.kind, "end", sign);
      assert.doesNotMatch(last.lines[0], /[{}]|undefined| {2}/, sign);
      assert.match(last.lines[0], /^[A-Z].*[.!]$/, sign);
    }
  });
});

test("the barber: hair falls with the snips and is brushed away again; a girl helps with the towels", () => {
  const { BARBER } = SHOP_VISITS.kampung;
  const v = Visit.open(BARBER);
  v.jump();
  const seen = [];
  for (let i = 0; i < 40 && v.card().kind !== "end"; i += 1) {
    const { choices, ready, kind } = v.card();
    if (choices && !ready) v.choose(choices[0].id);
    v.next();
    if (kind === "tap") seen.push(v.look().grow.toFixed(2));
  }
  const fall = seen.indexOf("1.00");
  assert.ok(fall > 0 && seen.slice(fall).includes("0.33"), seen.join(" "));
  assert.equal(v.look().grow, 0, "the cape is clean at the end");
  assert.equal(v.look().hold, "worn");

  const hers = Visit.suited(BARBER, true);
  assert.equal(Visit.suited(BARBER, false), BARBER);
  assert.equal(
    Visit.suited(CLINIC, true),
    CLINIC,
    "one visit for everybody unless the data has two",
  );
  assert.match(hers.make.title, /Help/);
  assert.equal(hers.more, undefined, "no haircut to choose at the end");
  assert.equal(hers.see, BARBER.see);
  assert.doesNotMatch(JSON.stringify(hers.make), /cape|snip|trim/i);
  assert.ok(BARBER.more, "the data itself is as it was");
});

test("a story turns its pages with the taps", () => {
  const v = Visit.open(SHOP_VISITS.kampung["BUKU LAMA"]);
  v.jump();
  v.choose("turtle");
  v.next();
  const said = [];
  while (v.next() === "tap") said.push(v.card().lines[0]);
  assert.equal(new Set(said).size, 4);
  assert.match(said[0], /Penyu/);
});

test("the models named are really packed, and every colour slot is on the model", () => {
  const file = path.resolve(
    import.meta.dirname,
    "../../games/kampung-quest/js/world/env-data-try.js",
  );
  const text = fs.readFileSync(file, "utf8");
  const drawn = ["try_cloth", "try_rug", "try_board", "try_paper", "try_mat", "try_brooch"];
  PLAYED.forEach(({ sign, def }) => {
    let model = null;
    def.make.steps.forEach((st) => {
      model = st.show || model;
      if (st.show === "none") model = null;
      if (model && !drawn.includes(model)) assert.ok([`${model}:`, `"${model}"`, `${model}_`].some((t) => text.includes(t)), `${sign}: ${model}`); // prettier-ignore
      if (st.into) assert.ok(text.includes(`@${st.into}=`), `${sign}: slot ${st.into}`);
    });
  });
});

test("the shops explored: once each, known ones only, and none without the data", () => {
  const seen = Visit.create();
  const [a] = Visit.all("kampung");
  assert.equal(a.id, Visit.idOf("kampung", a.sign));
  assert.ok(Visit.of("kampung", a.sign) && !Visit.of("haramain", "NOWHERE"));
  assert.equal(seen.add(a.id), true);
  assert.equal(seen.add(a.id), false, "the second time brings no coins");
  assert.equal(seen.add("kampung:nowhere"), false);
  assert.equal(seen.has(a.id), true);
  assert.deepEqual(plain(seen.snapshot()), [a.id]);
  seen.restore([a.id, a.id, "x", 7, null]);
  assert.deepEqual(plain(seen.snapshot()), [a.id]);
  seen.restore("junk");
  assert.deepEqual(plain(seen.snapshot()), []);
  assert.deepEqual(plain(loadSim().Sim.Visit.sanitize([a.id])), []);
  assert.equal(new Set(EVERY.map((e) => Visit.idOf(e.r, e.sign))).size, 41);
});
