// What stays at home (KQ.Sim.HomeState, PLAY-037 H3 / H4): the plant, the washing, the drawing, and a save nobody can break.
import test from "node:test";
import assert from "node:assert/strict";
import "../../games/kampung-quest/js/sim/home-state.js";

const { HomeState } = globalThis.KQ.Sim;

test("the plant grows once a day with water and never beyond full grown", () => {
  const h = HomeState.create();
  assert.equal(h.water(1), true);
  assert.equal(h.water(1), false, "a second can on the same day does no harm and no more");
  assert.equal(h.get().grown, 1);
  for (let day = 2; day < 20; day += 1) h.water(day);
  assert.equal(h.get().grown, HomeState.FULL_GROWN);
  assert.equal(HomeState.plantSize(HomeState.FULL_GROWN), 1);
  assert.ok(HomeState.plantSize(0) < 0.6);
});

test("the washing goes from the basket to the machine to the rack and round again", () => {
  const h = HomeState.create();
  assert.equal(h.wash(), "dirty");
  assert.deepEqual([h.launder(), h.launder(), h.launder()], ["clean", "hung", "dirty"]);
});

test("the fish: only the first food of a day counts as new", () => {
  const h = HomeState.create();
  assert.deepEqual([h.feed(3), h.feed(3), h.feed(4)], [true, false, true]);
});

test("everything comes back from a save", () => {
  const h = HomeState.create();
  h.water(2);
  h.launder();
  h.toggle("fan");
  h.draw([[2, 1, 10, 10, 50, 40, 100, 75]]);
  const again = HomeState.create();
  again.restore(JSON.parse(JSON.stringify(h.snapshot())));
  assert.deepEqual(again.snapshot(), h.snapshot());
  assert.equal(again.get().fan, false);
  assert.equal(again.get().art.length, 1);
});

test("a broken or hostile save gives a clean home", () => {
  for (const raw of [
    null,
    7,
    "x",
    [],
    { grown: 1e9, watered: "1", wash: -1, fan: "no", art: "<b>" },
  ]) {
    const s = HomeState.sanitize(raw);
    assert.deepEqual(s, HomeState.sanitize(null));
  }
  const bad = [
    [9, 0, 1, 1],
    [0, 0, 1],
    [0, 0, 1, NaN],
    [0, 0, 101, 1],
    [0, 0, 1, 76],
    [0, 0, "1", 1],
    [1, 2, 3, 4],
  ];
  assert.deepEqual(HomeState.cleanArt(bad), [[1, 2, 3, 4]]);
});

test("a drawing never grows beyond the paper", () => {
  const stroke = [0, 0, ...Array.from({ length: 200 }, () => 5)];
  const art = HomeState.cleanArt(Array.from({ length: 500 }, () => stroke));
  const points = art.reduce((n, s) => n + s.length / 2 - 1, 0);
  assert.ok(points <= HomeState.PAPER.points && art.length <= HomeState.PAPER.strokes);
});
