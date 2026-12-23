// PLAY-030, more to wear: every outfit sits on a shelf, the new ones are the player's to combine, shoes are a
// choice of their own, and things that cannot be worn together never are.
// Pure rules: js/sim/wardrobe-more.js, wardrobe-catalog.js, wardrobe.js, hero.js, looks.js.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim, plain } from "./load-sim.mjs";

const { Wardrobe, WardrobeMore, Hero, Looks, Catalog, Save } = loadSim().Sim;
const DANI = Hero.wardrobeFor("dani");
const HEX = /^#[0-9a-f]{6}$/;

test("ten new outfits for the boys and ten for the girl, every outfit on a known shelf", () => {
  assert.equal(WardrobeMore.BOYS.length, 10);
  assert.equal(WardrobeMore.GIRLS.length, 10);
  assert.equal(Wardrobe.OUTFITS.length, 24);
  assert.equal(DANI.OUTFITS.length, 25);
  assert.equal(Hero.GIRL.OUTFITS.length, 19);
  const shelves = Catalog.ids(Catalog.GROUPS);
  for (const rules of [Wardrobe, DANI, Hero.GIRL]) {
    const ids = rules.OUTFITS.map((o) => o.id);
    assert.equal(new Set(ids).size, ids.length, "no id twice");
    for (const o of rules.OUTFITS) assert.ok(shelves.includes(o.group), o.id + ": " + o.group);
    for (const s of shelves)
      assert.ok(rules.OUTFITS.filter((o) => o.group === s).length >= 1, "an empty shelf: " + s);
  }
});

test("every outfit offers plain or its own print, and only prints that exist", () => {
  const known = Catalog.ids(Catalog.PATTERNS);
  for (const rules of [Wardrobe, DANI, Hero.GIRL])
    for (const o of rules.OUTFITS) {
      const list = plain(rules.patternsOf({ wear: o.id }));
      assert.ok(list.length >= 1, o.id);
      for (const p of list) assert.ok(known.includes(p), o.id + ": " + p);
    }
});

test("shoes: the choice is kept, repaints the shoe, and sandals say so", () => {
  for (const rules of [Wardrobe, Hero.GIRL]) {
    const wear = rules.OUTFITS[2].id;
    for (const s of Catalog.SHOES) {
      const w = rules.sanitize({ wear, tone: rules.OUTFITS[2].palette[0].id, shoes: s.id });
      const spec = rules.specFor(w);
      assert.match(spec.shoes, HEX);
      assert.equal(w.shoes, s.id === "auto" ? undefined : s.id, "only a real choice is stored");
      assert.equal(Boolean(spec.sandals), Boolean(s.open), s.id);
      if (s.hex) assert.equal(spec.shoes, s.hex);
    }
    assert.equal(rules.sanitize({ wear, shoes: "rockets" }).shoes, undefined);
  }
  assert.equal(Wardrobe.isDefault({ wear: "classic", tone: "royal", shoes: "blue" }), false);
});

test("shoes stay on when the outfit changes", () => {
  const w = Wardrobe.sanitize({ wear: "tee", tone: "sky", shoes: "sandals" });
  assert.equal(Wardrobe.choose(w, "raglan").shoes, "sandals");
});

test("one pair of glasses at a time", () => {
  const one = Wardrobe.toggleExtra(Wardrobe.sanitize({ wear: "tee" }), "glasses");
  const two = Wardrobe.toggleExtra(one, "glasses_big");
  assert.deepEqual(plain(two.extras), ["glasses_big"]);
  const both = Wardrobe.sanitize({ wear: "tee", extras: ["glasses", "glasses_big", "watch"] });
  assert.equal(both.extras.filter((x) => x.startsWith("glasses")).length, 1);
});

test("a hijab wears no hat and no second scarf; open hair may", () => {
  const wardrobe = { wear: "casual", hat: "bucket", extras: ["scarf", "watch"] };
  const covered = Looks.clean({ hero: { gender: "girl", style: "hijab_print" }, wardrobe });
  assert.equal(covered.wardrobe.hat, undefined);
  assert.deepEqual(plain(covered.wardrobe.extras), ["watch"]);
  const open = Looks.clean({ hero: { gender: "girl", style: "bun" }, wardrobe });
  assert.equal(open.wardrobe.hat, "bucket");
  assert.ok(open.wardrobe.extras.includes("scarf"));
});

test("a save with a hat and a scarf over a hijab opens without them", () => {
  const raw = Object.assign(plain(Save.defaultState()), {
    hero: { gender: "girl", style: "hijab", scarf: "rose" },
    wardrobe: { wear: "casual", hat: "cap", extras: ["scarf", "watch"] },
  });
  const { wardrobe } = Save.sanitize(raw);
  assert.equal(wardrobe.hat, undefined);
  assert.deepEqual(plain(wardrobe.extras), ["watch"]);
});

test("Surprise me, 400 times a hero: clean, modest, no hat (a helmet may) or scarf over a hijab", () => {
  let n = 7;
  const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const shoes = new Set();
  for (const gender of ["boy", "girl", "dani"])
    for (let i = 0; i < 400; i += 1) {
      const look = Looks.random(gender, random);
      const rules = Hero.wardrobeFor(gender);
      assert.deepEqual(plain(Looks.clean(look)), plain(look));
      if (look.wardrobe.wear === "own") continue; // Dani's own vest
      const modest = gender === "girl" ? Hero.isModest : rules.isModest;
      assert.equal(modest(rules.specFor(look.wardrobe)), true, look.wardrobe.wear);
      if (look.wardrobe.shoes) shoes.add(look.wardrobe.shoes);
      if (gender !== "girl" || !Hero.isCovered(look.hero)) continue;
      assert.ok(!look.wardrobe.hat || Catalog.isHelmet(look.wardrobe.hat), look.wardrobe.hat);
      assert.ok(!(look.wardrobe.extras || []).includes("scarf"));
    }
  assert.ok(shoes.size >= 7, "shoes seen: " + shoes.size);
});
