// PLAY-031, helmets: the firefighter and the astronaut come with one, all four can go on anything, over a
// hijab too, and none of it is ever forced on the player.
// Pure rules: js/sim/wardrobe-catalog.js, wardrobe.js, hero.js, looks.js.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim, plain } from "./load-sim.mjs";

const { Wardrobe, Hero, Looks, Catalog, Save } = loadSim().Sim;
const HEX = /^#[0-9a-f]{6}$/;
const SUITS = { firefighter: "helm_fire", astronaut: "helm_space" };
const BRAIDS = { gender: "girl", style: "braids", scarf: "rose" };
const HIJAB = { gender: "girl", style: "hijab", scarf: "rose" };
const RULES = [Wardrobe, Hero.wardrobeFor("dani"), Hero.GIRL];

/** The head piece of a choice, for whichever hero these rules belong to. */
const headOf = (rules, w, hero) =>
  rules === Hero.GIRL ? Hero.headFor(hero || BRAIDS, w) : rules.headFor(w);

test("four helmets, each on the Head tab of every hero", () => {
  assert.deepEqual(plain(Catalog.HELMETS), ["helm_fire", "helm_dragon", "helm_space", "helm_cat"]);
  for (const id of Catalog.HELMETS) {
    assert.ok(Catalog.ids(Catalog.HATS).includes(id), id);
    assert.ok(Catalog.GIRL_HATS.includes(id), id + " for the girl");
  }
  for (const id of ["cap", "sunhat", "none", "auto", "", undefined])
    assert.equal(Catalog.isHelmet(id), false, String(id));
});

test("only the firefighter and the astronaut come with a helmet, in the colours of the suit", () => {
  for (const rules of RULES)
    for (const o of rules.OUTFITS) {
      assert.equal(o.helmet, SUITS[o.id], o.id);
      if (!o.helmet) continue;
      for (const c of o.palette) {
        const head = headOf(rules, { wear: o.id, tone: c.id });
        assert.equal(head.type, SUITS[o.id]);
        assert.equal(head.colour, c.hex, o.id + "/" + c.id);
        assert.equal(head.accent, c.alt, o.id + "/" + c.id);
      }
    }
});

test("a suit's helmet comes off with No hat, and gives way to any other hat", () => {
  for (const rules of RULES)
    for (const wear of Object.keys(SUITS)) {
      assert.equal(rules.helmetOf({ wear, hat: "none" }), null);
      assert.equal(rules.helmetOf({ wear, hat: "cap" }), null);
      assert.doesNotMatch(headOf(rules, { wear, hat: "none" }).type, /^helm_/);
      assert.equal(headOf(rules, { wear, hat: "cap" }).type, "cap");
      assert.equal(headOf(rules, { wear, hat: "helm_dragon" }).type, "helm_dragon");
    }
});

test("on other clothes a helmet keeps its own two colours", () => {
  for (const rules of RULES)
    for (const id of Catalog.HELMETS) {
      const head = headOf(rules, { wear: "hoodie", hat: id });
      const again = headOf(rules, { wear: "raya", hat: id });
      assert.match(head.colour, HEX);
      assert.match(head.accent, HEX);
      assert.notEqual(head.colour, head.accent);
      assert.deepEqual([again.colour, again.accent], [head.colour, head.accent], id);
    }
});

test("on a suit the dragon takes the suit's colours and the cat stays a pink cat", () => {
  for (const rules of RULES)
    for (const o of rules.OUTFITS.filter((x) => x.helmet))
      for (const c of o.palette) {
        const w = { wear: o.id, tone: c.id };
        assert.equal(headOf(rules, { ...w, hat: "helm_dragon" }).colour, c.hex);
        const cat = headOf(rules, { ...w, hat: "helm_cat" });
        assert.equal(cat.colour, Catalog.helmetSpec("helm_cat", {}, {}).colour);
      }
});

test("over a hijab a helmet stays and the hijab is still worn under it", () => {
  for (const id of Catalog.HELMETS) {
    const look = Looks.clean({ hero: HIJAB, wardrobe: { wear: "hoodie", hat: id } });
    assert.equal(look.wardrobe.hat, id);
    const head = Hero.headFor(HIJAB, look.wardrobe);
    assert.equal(head.type, id);
    assert.equal(head.hood.type, "hijab");
    assert.equal(head.hood.colour, Hero.SCARVES.find((s) => s.id === "rose").hex);
  }
  assert.equal(
    Looks.clean({ hero: HIJAB, wardrobe: { wear: "hoodie", hat: "cap" } }).wardrobe.hat,
    undefined,
  );
});

test("under a helmet the girl's own hair and its colour are kept", () => {
  const head = Hero.headFor(BRAIDS, { wear: "astronaut", hairTone: "brown" });
  assert.equal(head.style, "braids");
  assert.equal(head.hair, Catalog.byId(Catalog.HAIR_TONES, "brown").hex);
  assert.equal(head.hood, undefined);
});

test("a helmet is saved and opens again for every hero; an unknown one does not", () => {
  for (const gender of ["boy", "girl", "dani"]) {
    const open = (hat) =>
      Save.sanitize(
        Object.assign(plain(Save.defaultState()), {
          hero: { gender, style: "hijab", scarf: "rose" },
          wardrobe: { wear: "hoodie", hat },
        }),
      ).wardrobe.hat;
    for (const id of Catalog.HELMETS) assert.equal(open(id), id, gender);
    assert.equal(open("helm_unknown"), undefined, gender);
  }
});
