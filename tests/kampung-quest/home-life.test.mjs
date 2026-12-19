// A family's day at home (pure, js/sim/home-life.js): the three meals and the routines between them.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const { HomeLife } = loadSim().Sim;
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
  for (let m = 9 * 60; m < 12 * 60; m += 40) seen.add(HomeLife.activity("ibu", m, times));
  assert.ok(seen.has("kitchen") && seen.has("sofa"), "Ibu cooks, then sits");
  assert.ok(HomeLife.ROLES.abu.includes("quran") && HomeLife.ROLES.umm.includes("cushion"));
  assert.ok(["sofa"].includes(HomeLife.activity("nobody", 10 * 60, times)), "an unknown role sits");
});

test("the meal window wraps past midnight without breaking", () => {
  assert.equal(HomeLife.mealAt(23 * 60 + 50, { zohor: 13 * 60, maghrib: 23 * 60 + 30 }), "dinner");
  assert.equal(HomeLife.mealAt(5, { zohor: 13 * 60, maghrib: 23 * 60 + 30 }), "dinner");
});
