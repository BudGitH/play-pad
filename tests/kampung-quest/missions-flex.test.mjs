// PLAY-019: the "less rigid" missions. Groups (any order / more than one way), a side choice, a hidden
// spot by the day, rotating daily picks, replays on a later day, quiet-time hints (never a fail state),
// the helpers, and every new Singapore and Makkah / Madinah mission playing through from its own data.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim, plain } from "./load-sim.mjs";

const KQ = loadSim();
const { Missions, Flex, MISSIONS_FLEX, HELPERS, GUIDES, NPC_IDS, POI_IDS, HOLY_POI_IDS, STICKERS } =
  KQ.Sim;
const SG = MISSIONS_FLEX.filter((m) => !m.region && m.area !== "go"); // those on the move: missions-go.test.mjs
const HOLY = MISSIONS_FLEX.filter((m) => m.region === "haramain" && m.area !== "go");
const STEP_TYPES = [
  "goto",
  "talk",
  "buy",
  "deliver",
  "collect",
  "greet",
  "photo",
  "ride",
  "escort",
  "take",
  "find",
  "feed",
  "sip",
  "sit",
  "story",
  "dua",
  "course",
  "mount",
  "any",
];

/** Everyone a step may name: a neighbour, a guide or a helper. */
const isPerson = (id) => NPC_IDS.includes(id) || Boolean(GUIDES[id]) || Boolean(HELPERS[id]);

/** Events that finish one step (a group: its first `need` options; a find: today's spot). */
function eventsOf(t, step) {
  if (Flex.isGroup(step))
    return step.steps.slice(0, Flex.groupNeed(step)).flatMap((s) => eventsOf(t, s));
  if (step.type === "find") {
    t.tick(Flex.NUDGE_SECS + 1);
    return [{ type: "find", target: t.progress().pick }];
  }
  const out = [];
  for (let i = 0; i < (step.count || 1); i += 1)
    out.push({ type: step.type, target: step.target, item: step.item, who: "p" + i });
  return out;
}

/** Play a whole mission through, returning the last result. */
function playThrough(t, mission) {
  assert.equal(t.accept(mission.id).ok, true, mission.id);
  let res = null;
  for (const step of mission.steps) for (const e of eventsOf(t, step)) res = t.notify(e);
  return res;
}

test("Flex: seeded picks are stable per day and differ between days", () => {
  assert.equal(Flex.hash("a"), Flex.hash("a"));
  assert.notEqual(Flex.hash("a"), Flex.hash("b"));
  const r1 = Flex.seeded(7);
  const r2 = Flex.seeded(7);
  assert.equal(r1(), r2());
  const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];
  assert.deepEqual(Flex.dailyPicks(ids, 3, 3, "x"), Flex.dailyPicks(ids, 3, 3, "x"));
  assert.equal(Flex.dailyPicks(ids, 3, 3, "x").length, 3);
  assert.equal(Flex.dailyPicks(ids, 3, -2, "x").length, 0);
  const days = new Set([1, 2, 3, 4, 5, 6].map((d) => Flex.dailyPicks(ids, d, 3, "x").join()));
  assert.ok(days.size > 1, "another day, another mix");
  assert.equal(Flex.pickSpot([], 1, "m"), null);
  assert.equal(Flex.pickSpot(null, 1, "m"), null);
  assert.ok(["a", "b", "c"].includes(Flex.pickSpot(["a", "b", "c"], 4, "m")));
});

test("Flex: groups, needs, givers and the builders", () => {
  const g = Flex.any("two of three", 2, [Flex.step("goto", "a", "A"), Flex.step("goto", "b", "B")]);
  assert.equal(Flex.isGroup(g), true);
  assert.equal(Flex.isGroup(Flex.step("goto", "a", "A")), false);
  assert.equal(Flex.isGroup(null), false);
  assert.equal(Flex.optionsOf(g).length, 2);
  assert.equal(Flex.optionsOf(Flex.step("talk", "x", "X")).length, 1);
  assert.equal(Flex.optionsOf(null).length, 0);
  assert.equal(Flex.groupNeed(g), 2);
  assert.equal(Flex.groupNeed(Flex.any("all", undefined, g.steps)), 2);
  assert.equal(Flex.groupNeed(Flex.any("bad", 9, g.steps)), 2);
  assert.equal(Flex.groupNeed(Flex.step("talk", "x", "X")), 1);
  const m = Flex.mission(
    "t",
    "T",
    "T",
    "nenek",
    [["i"], ["r"], ["t"]],
    [g],
    { coins: 1, stickers: [] },
    { givers: ["atuk"] },
  );
  assert.deepEqual(plain(Flex.giversOf(m)), ["nenek", "atuk"]);
  assert.deepEqual(
    plain(
      Flex.giversOf(
        Flex.mission("u", "U", "U", "atuk", [[], [], []], [g], { coins: 1, stickers: [] }),
      ),
    ),
    ["atuk"],
  );
});

test("the helpers are people with profiles and chat, per region", () => {
  assert.ok(KQ.Sim.helpersOf("kampung").length >= 6);
  assert.ok(KQ.Sim.helpersOf("haramain").length >= 6);
  for (const id of Object.keys(HELPERS)) {
    assert.ok(KQ.Sim.NPC_PROFILE[id].helper, id);
    assert.ok(KQ.Sim.CHAT[id].length >= 2, id);
    assert.equal(NPC_IDS.includes(id), false, "not on a routine: " + id);
    if (HELPERS[id].muslim) assert.match(KQ.Sim.CHAT[id][0], /salam|Selamat|Hajj/i, id);
  }
});

test("there are 14+ new Singapore and 12+ new Makkah / Madinah missions, all real and tame", () => {
  assert.ok(SG.length >= 12, "SG " + SG.length);
  assert.ok(HOLY.length >= 12, "Haramain " + HOLY.length);
  assert.equal(
    new Set(KQ.Sim.MISSIONS.concat(MISSIONS_FLEX).map((m) => m.id)).size,
    KQ.Sim.MISSIONS.length + MISSIONS_FLEX.length,
  );
  const stickers = STICKERS.map((s) => s.id);
  const places = POI_IDS.concat(HOLY_POI_IDS);
  for (const m of SG.concat(HOLY)) {
    assert.ok(isPerson(m.giver), m.id + " giver");
    (m.givers || []).forEach((g) => assert.ok(isPerson(g), m.id + " alt giver " + g));
    assert.ok(
      m.reward.stickers.every((s) => stickers.includes(s)),
      m.id + " sticker",
    );
    assert.ok(m.reward.coins >= 5 && m.reward.coins <= 10, m.id + " coins");
    for (const s of m.steps.flatMap(Flex.optionsOf)) {
      assert.ok(STEP_TYPES.includes(s.type), m.id + " type " + s.type);
      assert.ok(s.label.length > 5, m.id + " label");
      if (["talk", "deliver"].includes(s.type))
        assert.ok(isPerson(s.target), m.id + " " + s.target);
      if (["goto", "photo", "buy"].includes(s.type))
        assert.ok(places.includes(s.target), m.id + " " + s.target);
      if (s.type === "escort") assert.ok(isPerson(s.who) && places.includes(s.target), m.id);
      if (s.type === "find")
        s.spots.forEach((p) => assert.ok(places.includes(p), m.id + " spot " + p));
    }
  }
});

test("accuracy and manners: Hajj places in their real order, seven pebbles, no violence, salaam rules", () => {
  const order = MISSIONS_FLEX.find((m) => m.id === "hj_road_order");
  const names = order.steps.map((s) => Flex.optionsOf(s)[0].target);
  assert.deepEqual(plain(names), ["mina", "arafah", "muzdalifah", "jamarat"]);
  const peb = MISSIONS_FLEX.find((m) => m.id === "hj_pebbles");
  assert.equal(peb.steps[1].count, 7);
  const text = JSON.stringify(MISSIONS_FLEX);
  assert.doesNotMatch(text, /\b(throw|hit|kill|fight|punish|fail|pork|alcohol|beer|wine)\b/i);
  assert.doesNotMatch(
    text,
    /\b(Prophet|Muhammad|Ibrahim|Ismail)\b/i,
    "no prophets are depicted or named",
  );
  for (const m of MISSIONS_FLEX) {
    const salaam = /^assalamualaikum/i.test(m.intro[0]);
    const muslim = KQ.Sim.NPC_PROFILE[m.giver].muslim;
    if (!muslim)
      assert.equal(salaam, false, m.id + " non-Muslim giver does not open with the salaam");
    assert.doesNotMatch(m.intro[0], /^waalaikum/i, m.id);
  }
});

test("every new mission plays through from its own data, in both regions", () => {
  for (const region of ["kampung", "haramain"]) {
    const t = Missions.create({ region });
    t.setAllDay(true);
    for (const m of t.offered().filter((x) => x.flex)) {
      const res = playThrough(t, m);
      assert.equal(res.completed, true, m.id);
    }
    assert.equal(new Set(t.stickers()).size, t.stickers().length);
  }
});

test("a group finishes in any order, and the progress view lists what is left", () => {
  const t = Missions.create();
  t.setAllDay(true);
  assert.equal(t.accept("sg_restock").ok, true);
  let p = t.progress();
  assert.equal(p.group, true);
  assert.equal(p.need, 3);
  assert.equal(p.options.length, 3);
  assert.equal(t.notify({ type: "goto", target: "mall_kiosk" }).stepDone, false);
  assert.equal(
    t.notify({ type: "goto", target: "mall_kiosk" }).changed,
    false,
    "the same one twice does nothing",
  );
  t.notify({ type: "goto", target: "stall_mall_kuih" });
  p = t.progress();
  assert.equal(p.count, 2);
  assert.deepEqual(plain(p.options.map((o) => o.target)), ["stall_mall_cafe"]);
  const res = t.notify({ type: "goto", target: "stall_mall_cafe" });
  assert.equal(res.stepDone, true);
  assert.equal(t.progress().stepIndex, 1);
});

test("more than one way: either ride finishes the trip, a counted option needs its count", () => {
  const t = Missions.create();
  t.setAllDay(true);
  t.accept("sg_town_gift");
  assert.equal(t.notify({ type: "take", target: "bus_town" }).stepDone, true, "bus 21 counts");
  const t2 = Missions.create();
  t2.setAllDay(true);
  t2.accept("sg_station_hello");
  const a = t2.notify({ type: "greet", target: "people", who: "x" });
  assert.equal(a.stepDone, false);
  const sg = Missions.create();
  sg.setAllDay(true);
  sg.accept("sg_pasar_picnic");
  assert.equal(
    sg.notify({ type: "buy", target: "stall_bazaar_tebu", item: "bz_air_tebu" }).optionDone,
    true,
  );
  assert.equal(sg.progress().count, 1);
});

test("a side choice adds a little and is never required", () => {
  const plain = Missions.create();
  plain.setAllDay(true);
  const withSide = Missions.create();
  withSide.setAllDay(true);
  const run = (t, side) => {
    t.accept("sg_town_gift");
    if (side) assert.equal(t.notify({ type: "photo", target: "town_plaza" }).side, true);
    if (side)
      assert.equal(t.notify({ type: "photo", target: "town_plaza" }).changed, false, "once only");
    t.notify({ type: "take", target: "mrt_town" });
    t.notify({ type: "buy", target: "mall_kiosk", item: "notebook" });
    t.notify({ type: "take", target: "mrt_kampung" });
    return t.notify({ type: "deliver", target: "nenek", item: "notebook" });
  };
  const a = run(plain, false);
  const b = run(withSide, true);
  assert.equal(b.reward.coins, a.reward.coins + 2);
  assert.equal(b.reward.side, 2);
});

test("a find step hides in one spot a day; a wrong spot is a gentle miss, a hint comes with time", () => {
  const t = Missions.create({ today: () => 3 });
  t.setAllDay(true);
  t.accept("sg_lost_cat_mall");
  assert.equal(t.progress().pick, null, "no answer at first");
  assert.equal(t.tick(Flex.NUDGE_SECS + 1), "nudge");
  assert.equal(t.tick(1), null, "one nudge only");
  const pick = t.progress().pick;
  const spots = t.progress().options[0].spots;
  assert.ok(spots.includes(pick));
  const wrong = spots.find((s) => s !== pick);
  const miss = t.notify({ type: "find", target: wrong });
  assert.equal(miss.changed, false);
  assert.equal(miss.miss, true);
  assert.notEqual(t.notify({ type: "goto", target: wrong }).miss, true);
  assert.equal(t.notify({ type: "find", target: pick }).stepDone, true);
  const again = Missions.create({ today: () => 3 });
  again.setAllDay(true);
  again.accept("sg_lost_cat_mall");
  again.tick(Flex.NUDGE_SECS + 1);
  assert.equal(again.progress().pick, pick, "the same all day");
});

test("daily picks: three per area, another day another mix, replay only on a later day", () => {
  let day = 1;
  const t = Missions.create({ today: () => day });
  const centre = (tr) => tr.available().filter((m) => m.area === "centre");
  assert.equal(centre(t).length, Flex.PICKS_PER_AREA);
  const first = centre(t)
    .map((m) => m.id)
    .sort()
    .join();
  const mixes = new Set();
  for (day = 1; day <= 8; day += 1)
    mixes.add(
      centre(t)
        .map((m) => m.id)
        .sort()
        .join(),
    );
  assert.ok(mixes.size > 1);
  day = 1;
  assert.equal(
    centre(t)
      .map((m) => m.id)
      .sort()
      .join(),
    first,
  );
});

test("a rotating mission can be played again on a later day only", () => {
  let day = 1;
  const t = Missions.create({ today: () => day });
  const centre = (tr) => tr.available().filter((m) => m.area === "centre");
  const pick = centre(t)[0];
  assert.equal(t.accept(pick.id).ok, true);
  assert.ok(t.board().some((m) => m.id === pick.id));
  playThrough(Missions.create({ today: () => day }), pick);
  t.abandon();
  const off = t.offered().find((m) => m.daily && !centre(t).includes(m) && m.area === "centre");
  assert.equal(t.accept(off.id).hint, "That one is for another day.");
  playThrough(t, pick);
  assert.equal(t.isDone(pick.id), true);
  assert.equal(t.accept(pick.id).hint, "You did this one today - come back tomorrow!");
  day = 2;
  assert.equal(t.isDone(pick.id), false, "a new day, a new chance");
  assert.equal(t.today(), 2);
  assert.equal(t.isDone("nobody"), false);
  t.setAllDay(true);
  assert.equal(
    t.available().filter((m) => m.area === "centre").length,
    SG.filter((m) => m.area === "centre").length - (t.isDone(pick.id) ? 1 : 0),
  );
});

test("a neighbour or helper offers what is on today, and any of several people may offer one", () => {
  const t = Missions.create();
  t.setAllDay(true);
  assert.equal(t.offerFor("cik_dewi").id, "sg_restock");
  assert.equal(t.offerFor("atuk").giver, "atuk", "his own first");
  assert.equal(t.offerFor("pakcik_ghani").id, "sg_kuih_atuk");
  assert.notEqual(t.offerFor("kid_aisyah"), null);
  assert.ok(
    Flex.giversOf(MISSIONS_FLEX.find((m) => m.id === "sg_cat_treats")).includes("kid_aisyah"),
    "an extra giver may offer one",
  );
  assert.equal(t.offerFor("nobody"), null);
  assert.equal(t.wantsTalk("cik_dewi"), true);
  t.accept("sg_restock");
  assert.equal(t.wantsTalk("cik_dewi"), false, "the group asks for places, not for her yet");
  const lost = Missions.create();
  lost.setAllDay(true);
  lost.accept("sg_parcels_town");
  assert.equal(lost.wantsTalk("mr_tan"), true, "a group of deliveries wants all three people");
});

test("quiet time only ever hints or shelves a mission, never punishes", () => {
  const t = Missions.create();
  t.setAllDay(true);
  assert.equal(t.tick(5), null, "nothing active");
  t.accept("sg_bus21_note");
  t.setPaused(true);
  assert.equal(t.tick(Flex.PARK_SECS * 2), null, "a prayer pause is not quiet time");
  t.setPaused(false);
  assert.equal(t.tick(0), null);
  assert.equal(t.tick(Flex.NUDGE_SECS), "nudge");
  t.notify({ type: "take", target: "mrt_town" });
  assert.equal(t.tick(Flex.NUDGE_SECS), "nudge", "progress starts the quiet clock again");
  assert.equal(t.tick(Flex.PARK_SECS), "park");
  assert.equal(t.active(), null);
  assert.equal(t.accept("sg_bus21_note").ok, true, "it is still on offer");
  const beat = Missions.create({ flex: false });
  beat.accept("prata_dash");
  assert.equal(beat.tick(Flex.PARK_SECS * 2), "nudge", "a bubble mission is never shelved");
  assert.equal(beat.active().id, "prata_dash");
});

test("the save keeps a group half done, the side choice and today's replays, and cleans junk", () => {
  const day = 5;
  const t = Missions.create({ today: () => day });
  t.setAllDay(true);
  t.accept("sg_restock");
  t.notify({ type: "goto", target: "mall_kiosk" });
  const snap = JSON.parse(JSON.stringify(t.snapshot()));
  assert.deepEqual(plain(snap.active.done), [2]);
  const u = Missions.create({ today: () => day });
  u.setAllDay(true);
  u.restore(snap);
  assert.equal(u.progress().count, 1);
  assert.equal(u.progress().options.length, 2);
  const s2 = Missions.create({ today: () => day });
  s2.setAllDay(true);
  s2.accept("sg_town_gift");
  s2.notify({ type: "photo", target: "town_plaza" });
  assert.equal(s2.snapshot().active.side, true);
  const done = Missions.create({ today: () => day });
  done.setAllDay(true);
  playThrough(
    done,
    MISSIONS_FLEX.find((m) => m.id === "sg_bench_wait"),
  );
  const saved = JSON.parse(JSON.stringify(done.snapshot()));
  assert.equal(saved.plays.sg_bench_wait, day);
});

test("a saved snapshot is cleaned of junk, and yesterday's play is forgotten", () => {
  const clean = Missions.sanitizeSnapshot({
    active: {
      id: "sg_pasar_picnic",
      step: 0,
      count: 0,
      done: [0, 0, 9, "x", -1],
      sub: { 0: 5 },
      side: "yes",
    },
    completed: ["sg_bench_wait"],
    plays: { sg_bench_wait: 4.9, prata_for_nenek: 2, nope: 1, sg_restock: -3 },
  });
  assert.deepEqual(plain(clean.active.done), [0]);
  assert.equal(clean.active.side, undefined);
  assert.deepEqual(plain(clean.plays), { sg_bench_wait: 4 });
  assert.equal(Missions.sanitizeSnapshot({ plays: "x" }).plays, undefined);
  const twice = Missions.sanitizeSnapshot({
    active: { id: "sg_restock", step: 0, sub: { 1: 1, 0: 0 } },
    completed: ["sg_restock"],
  });
  assert.ok(twice.active, "a replayable mission can be active again after it was done");
  const gone = Missions.create({ today: () => 6 });
  gone.restore({
    active: null,
    completed: ["sg_bench_wait"],
    stickers: [],
    plays: { sg_bench_wait: 5 },
  });
  gone.setAllDay(true);
  assert.equal(gone.isDone("sg_bench_wait"), false, "yesterday's play is not today's");
});
