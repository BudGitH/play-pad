// What the furnished shops sell (KQ.Sim.Goods): fair prices, halal food, one of each keepsake, and a collection that
// survives a save but never takes anything unknown from one.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const { Sim } = loadSim();
const { Goods } = Sim;
const plain = (v) => JSON.parse(JSON.stringify(v));

test("every item has a name in both languages, a small price, and is halal", () => {
  assert.ok(Goods.LIST.length >= 40, `${Goods.LIST.length} things to buy`);
  const ids = new Set(Goods.LIST.map((g) => g.id));
  assert.equal(ids.size, Goods.LIST.length, "ids are unique");
  Goods.LIST.forEach((g) => {
    assert.ok(g.name && g.nameMs, g.id);
    assert.ok(g.price >= 1 && g.price <= 5, `${g.id} costs ${g.price}`);
    assert.equal(g.halal, true, g.id);
    assert.ok(!Sim.MENU.some((m) => m.id === g.id), `${g.id} is not on the hawker menu too`);
  });
});

test("food fills, a keepsake does not and has a picture", () => {
  Goods.LIST.forEach((g) => {
    if (g.keep) {
      assert.equal(g.hunger + g.energy, 0, g.id);
      assert.ok(g.art && /^#[0-9a-f]{6}$/.test(g.tint), g.id);
      assert.match(g.id, /^ks_/);
    } else assert.ok(g.hunger > 0 && g.hunger <= 40, g.id);
  });
});

test("a board says what is sold; an unknown board sells nothing", () => {
  assert.deepEqual(plain(Goods.sells("TEH TARIK").map((g) => g.id)), [
    "sh_teh_tarik",
    "sh_roti_bakar",
  ]);
  assert.equal(Goods.sells("DATES")[0].id, "sh_dates");
  ["", "nothing", "toString", "__proto__", undefined].forEach((sign) =>
    assert.equal(Goods.sells(sign).length, 0, String(sign)),
  );
});

test("each region has its own keepsakes", () => {
  const here = Goods.keepsakes("kampung").map((g) => g.id);
  const there = Goods.keepsakes("haramain").map((g) => g.id);
  assert.ok(here.length >= 12 && there.length >= 10);
  assert.ok(here.every((id) => !there.includes(id)));
});

test("the hero keeps one of each and nothing that is not a keepsake", () => {
  const mine = Goods.create();
  assert.equal(mine.add("ks_wau"), true);
  assert.equal(mine.add("ks_wau"), false, "one is enough");
  assert.equal(mine.add("sh_teh_tarik"), false, "food is eaten");
  assert.equal(mine.add("ks_crown"), false, "unknown");
  assert.deepEqual(plain(mine.snapshot()), ["ks_wau"]);
  assert.equal(mine.has("ks_wau"), true);
});

test("a saved collection is cleaned: known keepsakes only, each once", () => {
  assert.deepEqual(plain(Goods.sanitize(["ks_wau", "ks_wau", "sh_dates", 7, null, "ks_x"])), [
    "ks_wau",
  ]);
  ["ks_wau", null, { 0: "ks_wau" }, 5].forEach((raw) =>
    assert.equal(Goods.sanitize(raw).length, 0),
  );
  const mine = Goods.create();
  mine.restore(["ks_oud", "<img>"]);
  assert.deepEqual(plain(mine.snapshot()), ["ks_oud"]);
});

test("the shop's things are paid like any other: the price goes, and no coins means no sale", () => {
  const economy = Sim.Economy.create();
  economy.setCoins(3);
  assert.equal(economy.buy("ks_wau").ok, true);
  assert.equal(economy.coins, 0);
  assert.equal(economy.buy("sh_teh_tarik").ok, false);
  assert.equal(economy.coins, 0);
});
