// A family's day at home (pure, js/sim/home-life.js): the three meals and the routines between them.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const { HomeLife } = loadSim().Sim;
/** Plain copy: the sim runs in a vm context, so its objects have another realm's prototypes. */
const plain = (v) => JSON.parse(JSON.stringify(v));
const times = { zohor: 13 * 60 + 10, maghrib: 19 * 60 + 15 };

test("breakfast is 07:00-08:00, lunch and dinner start at Zohor and Maghrib and last 45 minutes", () => {
  assert.equal(HomeLife.mealAt(6 * 60 + 59, times), "");
  assert.equal(HomeLife.mealAt(7 * 60, times), "breakfast");
  assert.equal(HomeLife.mealAt(7 * 60 + 59, times), "breakfast");
  assert.equal(HomeLife.mealAt(8 * 60, times), "");
  assert.equal(HomeLife.mealAt(times.zohor, times), "lunch");
  assert.equal(HomeLife.mealAt(times.zohor + 44, times), "lunch");
  assert.equal(HomeLife.mealAt(times.zohor + 45, times), "");
  assert.equal(HomeLife.mealAt(times.maghrib + 10, times), "dinner");
});

test("a meal puts everybody at the table; between meals each role has routines that change", () => {
  ["ibu", "ayah", "adik", "umm", "abu"].forEach((role) =>
    assert.equal(HomeLife.activity(role, 7 * 60 + 5, times), "eat"),
  );
  const seen = new Set();
  for (let m = 9 * 60; m < 14 * 60; m += 30) seen.add(HomeLife.activity("ibu", m, times));
  assert.ok(seen.has("kitchen") && seen.has("sofa"), "Ibu cooks, then sits");
  assert.ok(HomeLife.ROLES.abu.includes("quran") && HomeLife.ROLES.umm.includes("cushion"));
  assert.ok(["sofa"].includes(HomeLife.activity("nobody", 10 * 60, times)), "an unknown role sits");
});

test("the meal window wraps past midnight without breaking", () => {
  assert.equal(HomeLife.mealAt(23 * 60 + 50, { zohor: 13 * 60, maghrib: 23 * 60 + 30 }), "dinner");
  assert.equal(HomeLife.mealAt(5, { zohor: 13 * 60, maghrib: 23 * 60 + 30 }), "dinner");
});

test("a routine lasts long enough that nobody paces: the same one for at least three real minutes", () => {
  assert.ok(HomeLife.BUCKET * 2 >= 180, "2 real seconds a game minute");
  const a = HomeLife.activity("ibu", 9 * 60, times);
  assert.equal(
    HomeLife.activity("ibu", 9 * 60 + HomeLife.BUCKET - 1 - ((9 * 60) % HomeLife.BUCKET), times),
    a,
  );
});

test("cooking: the cook is the mother, it takes ~12 s at the stove, and a stuck cook starts anyway", () => {
  assert.equal(HomeLife.cookOf(["ayah", "adik", "ibu"]), "ibu");
  assert.equal(HomeLife.cookOf(["abu", "umm"]), "umm");
  assert.equal(HomeLife.cookOf(["abu"]), null);
  assert.equal(HomeLife.cookStage(0, false, 2), "walk");
  assert.equal(HomeLife.cookStage(0, true, 3), "cooking");
  assert.equal(HomeLife.cookStage(HomeLife.COOK_SECONDS - 0.1, true), "cooking");
  assert.equal(HomeLife.cookStage(HomeLife.COOK_SECONDS, true), "ready");
  assert.equal(HomeLife.cookStage(0, false, HomeLife.COOK_PATIENCE), "cooking", "patience rule");
  assert.ok(HomeLife.COOK_SECONDS >= 10 && HomeLife.COOK_SECONDS <= 15);
});

test("the steam builds, holds and dies away", () => {
  assert.equal(HomeLife.steam(0), 0);
  assert.ok(HomeLife.steam(1) > 0 && HomeLife.steam(1) < 1);
  assert.equal(HomeLife.steam(5), 1);
  assert.ok(HomeLife.steam(HomeLife.COOK_SECONDS + 0.5) < 1);
  assert.equal(HomeLife.steam(HomeLife.COOK_SECONDS + 1), 0);
});

test("a meal the hero asks for at home is free", () => {
  assert.equal(HomeLife.COST.coins, 0);
});

test("the meal ask is offered to a hungry hero inside the flat and to nobody else", () => {
  const ok = { inside: true, hungry: true, busy: false, blocked: false, cooking: false };
  assert.equal(HomeLife.offerCook(ok), true);
  for (const k of ["inside", "hungry"])
    assert.equal(HomeLife.offerCook({ ...ok, [k]: false }), false, k);
  for (const k of ["busy", "blocked", "cooking"])
    assert.equal(HomeLife.offerCook({ ...ok, [k]: true }), false, k);
});

/** Every place must be held by at most one person. */
function unique(plan) {
  const all = [plan.hero]
    .concat(Object.values(plan.members))
    .filter(Boolean)
    .map((p) => p.kind + p.i);
  assert.equal(new Set(all).size, all.length, "no seat is shared: " + all);
}

test("gathering on the kampung flat: the child takes the floor, the grown-ups keep their sofa seats, the hero the free one", () => {
  const room = { sofa: 3, floor: 1 };
  const now = {
    ibu: { kind: "sofa", i: 0 },
    ayah: { kind: "sofa", i: 1 },
    adik: { kind: "sofa", i: 2 },
  };
  const plan = HomeLife.gatherPlan(["ibu", "ayah", "adik"], room, now, [0, 1, 2]);
  unique(plan);
  assert.deepEqual(plain(plan.members.ibu), { kind: "sofa", i: 0 });
  assert.deepEqual(plain(plan.members.ayah), { kind: "sofa", i: 1 });
  assert.deepEqual(plain(plan.members.adik), { kind: "floor", i: 0 });
  assert.deepEqual(
    plain(plan.hero),
    { kind: "sofa", i: 2 },
    "the seat the child left, not a grown-up's",
  );
});

test("gathering when people are elsewhere: the hero picks the seat nearest them, the rest fill in", () => {
  const plan = HomeLife.gatherPlan(["ibu", "ayah", "adik"], { sofa: 3, floor: 1 }, {}, [1, 0, 2]);
  unique(plan);
  assert.deepEqual(plain(plan.hero), { kind: "sofa", i: 1 });
  assert.ok(plan.members.ibu && plan.members.ayah && plan.members.adik);
});

test("gathering in the Makkah majlis: cushions only, nobody on the floor spot, nobody shares", () => {
  const plan = HomeLife.gatherPlan(
    ["umm", "abu"],
    { cushion: 4 },
    { umm: { kind: "cushion", i: 0 } },
    [3, 2, 1, 0],
  );
  unique(plan);
  assert.equal(plan.members.umm.kind, "cushion");
  assert.deepEqual(plain(plan.hero), { kind: "cushion", i: 3 });
});

test("gathering with too few places leaves the surplus person without one, never on top of somebody", () => {
  const plan = HomeLife.gatherPlan(["ibu", "ayah", "adik"], { sofa: 1 }, {}, [0]);
  unique(plan);
  assert.equal(Object.values(plan.members).filter((p) => !p).length + (plan.hero ? 0 : 1), 3);
});

test("wander() tells a person who stays put from one who paces", () => {
  const still = Array.from({ length: 20 }, () => ({ x: 1, z: 1 }));
  assert.deepEqual(plain(HomeLife.wander(still)), { length: 0, net: 0, turns: 0 });
  assert.deepEqual(plain(HomeLife.wander([])), { length: 0, net: 0, turns: 0 });
  const walk = Array.from({ length: 20 }, (_, i) => ({ x: i * 0.1, z: 0 }));
  const w = HomeLife.wander(walk);
  assert.ok(Math.abs(w.length - w.net) < 1e-9 && w.turns === 0);
  const pace = Array.from({ length: 20 }, (_, i) => ({ x: i % 2 ? 0.4 : 0, z: 0 }));
  const p = HomeLife.wander(pace);
  assert.ok(p.turns >= 10 && p.length > p.net * 5, "back and forth shows");
});
