// Unit tests of js/sim/villagers.js: who the ten villagers are, where they live and what they wear on a day.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const KQ = loadSim();
const V = KQ.Sim.Villagers;

test("ten villagers have a profile, words and a voice, and stay out of the cast of 16", () => {
  assert.equal(V.IDS.length, 10);
  assert.equal(KQ.Sim.NPC_IDS.length, 16);
  V.IDS.forEach((id) => {
    const p = KQ.Sim.NPC_PROFILE[id];
    assert.ok(p.name && p.villager, id);
    assert.ok(!KQ.Sim.NPC_IDS.includes(id), id + " is not in the cast list");
    assert.ok(V.PEOPLE[id].voice.pitch > 0.9 && V.PEOPLE[id].voice.pitch <= 1.2, id);
  });
});

test("only Muslim villagers are in Makkah and Madinah, and only they open with the salaam", () => {
  const holy = V.villagersOf("haramain");
  assert.equal(holy.length, 8);
  holy.forEach((id) => assert.ok(KQ.Sim.NPC_PROFILE[id].muslim, id));
  Object.values(V.HOLY).forEach((city) =>
    Object.keys(city).forEach((id) => assert.ok(holy.includes(id), id)),
  );
  V.IDS.forEach((id) => {
    ["kampung", "haramain"].forEach((region) => {
      const salaam = /Assalamualaikum/.test(V.chatOf(id, region)[0]);
      assert.equal(salaam, KQ.Sim.NPC_PROFILE[id].muslim, id + " in " + region);
    });
  });
});

test("a villager wears another look each day and never the same two days running", () => {
  V.IDS.forEach((id) => {
    const looks = V.PEOPLE[id].looks.kampung;
    assert.ok(looks.length >= 3, id + " has at least three looks");
    assert.equal(V.lookOf(id, "kampung", 1), id + "_" + looks[0]);
    for (let d = 1; d < 12; d += 1)
      assert.notEqual(V.lookOf(id, "kampung", d), V.lookOf(id, "kampung", d + 1));
    assert.equal(V.lookOf(id, "kampung", NaN), V.lookOf(id, "kampung", 1));
  });
});

test("their days use known places, start at midnight and end at home indoors", () => {
  V.IDS.forEach((id) => {
    const blocks = KQ.Sim.Schedule.ROUTINES[id];
    assert.equal(blocks[0][0], 0);
    blocks.forEach((b, i) => {
      assert.ok(KQ.Sim.isPoi(b[1]), id + " " + b[1]);
      assert.ok(KQ.Sim.Schedule.ACTIVITIES.includes(b[2]), id + " " + b[2]);
      if (i) assert.ok(b[0] > blocks[i - 1][0], id + " blocks are in order");
    });
    assert.equal(KQ.Sim.Schedule.routineFor(id, 23 * 60, null).indoors, true, id);
    assert.equal(KQ.Sim.Schedule.routineFor(id, 9 * 60, null).indoors, false, id);
  });
});

test("Muslim villagers go to the mosque as the cast does; Ling and Veer keep their own day", () => {
  const at = (id, name) =>
    KQ.Sim.Schedule.routineFor(id, 19 * 60, { current: { name, sinceMin: 1 } }).activity;
  V.IDS.forEach((id) => {
    const p = KQ.Sim.NPC_PROFILE[id];
    assert.equal(at(id, "maghrib") === "pray", p.muslim, id);
    assert.equal(at(id, "zohor") === "pray", p.muslim && p.adult, id);
  });
});

test("the children who pray at the mosque change into long clothes in the evening", () => {
  ["adi", "faiz", "suri", "hadi", "bakri", "zaki"].forEach((id) => {
    const evening = V.lookOf(id, "kampung", 1, 18 * 60);
    assert.equal(evening, id + "_" + V.PEOPLE[id].evening);
    assert.equal(V.lookOf(id, "kampung", 4, 19 * 60), evening);
    assert.notEqual(V.lookOf(id, "kampung", 1, 9 * 60), evening);
  });
  assert.equal(V.lookOf("veer", "kampung", 1, 19 * 60), "veer_blue");
});
