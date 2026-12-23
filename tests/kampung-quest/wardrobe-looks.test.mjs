// Wardrobe variety: the outfits, patterns, haircuts, hats and extras are modest and valid, a saved
// choice is cleaned (old saves stay valid), "Surprise me" is always valid and the three saved looks
// are cleaned like the rest of the save. Pure rules: js/sim/wardrobe*.js, hero.js, looks.js, save.js.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim, plain, memoryStorage } from "./load-sim.mjs";

const KQ = loadSim();
const { Wardrobe, Hero, Looks, Catalog, Save } = KQ.Sim;
const HEX = /^#[0-9a-f]{6}$/;
const SETS = { boy: Wardrobe, girl: Hero.GIRL };
const TOY_HEADS =
  /^(cap|songkok|kopiah|kufi|sunhat|beanie|bucket|helm_\w+|hair_\w+|girl_\w+|hijab\w*)$/;

/** A seeded 0 <= n < 1 generator so a failing look can be replayed. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test("there are many outfits for the boy (and Dani) and for the girl", () => {
  assert.ok(Wardrobe.OUTFITS.length >= 14, "boy outfits: " + Wardrobe.OUTFITS.length);
  assert.ok(Hero.GIRL.OUTFITS.length >= 9, "girl outfits: " + Hero.GIRL.OUTFITS.length);
  const boy = Wardrobe.OUTFITS.map((o) => o.id);
  for (const id of [
    "polo",
    "football",
    "school",
    "hoodie",
    "batik",
    "raya",
    "baju_melayu",
    "kurta",
    "thobe",
    "jubah",
    "raincoat",
  ])
    assert.ok(boy.includes(id), id);
  const girl = Hero.GIRL.OUTFITS.map((o) => o.id);
  for (const id of [
    "kurung",
    "kebaya",
    "abaya",
    "dress",
    "tracksuit",
    "pinafore",
    "raincoat",
    "raya",
  ])
    assert.ok(girl.includes(id), id);
  for (const set of Object.values(SETS))
    for (const o of set.OUTFITS) assert.ok(o.palette.length >= 6 && o.palette.length <= 8, o.id);
});

test("the catalogues: 13 patterns, 8 boys' haircuts, 3 natural hair colours, hats and 6 extras", () => {
  assert.deepEqual(plain(Catalog.ids(Catalog.PATTERNS)), [
    "solid",
    "stripes",
    "batik",
    "songket",
    "floral",
    "check",
    "polka",
    "stars",
    "hearts",
    "zigzag",
    "argyle",
    "pinstripe",
    "leaves",
  ]);
  for (const h of ["crop", "buzz", "side", "curly", "spiky", "fringe", "slick"])
    assert.ok(Catalog.ids(Catalog.HAIRS).includes(h), h);
  assert.equal(Catalog.HAIR_TONES.length, 3);
  for (const c of Catalog.HAIR_TONES)
    assert.ok(Catalog.lum(c.hex) < 0.35, c.id + " is a natural dark tone");
  for (const h of ["songkok", "kopiah", "kufi", "cap", "sunhat", "beanie", "bucket", "none"])
    assert.ok(Catalog.ids(Catalog.HATS).includes(h), h);
  assert.deepEqual(plain(Catalog.ids(Catalog.EXTRAS)), [
    "glasses",
    "backpack",
    "watch",
    "sling",
    "glasses_big",
    "scarf",
  ]);
  for (const s of ["bawal", "instant", "shawl"])
    assert.ok(
      Hero.STYLES.some((x) => x.id === "hijab_" + s && x.covered),
      s,
    );
});

/** Every [kind, set, outfit, colour, pattern] of both wardrobes. */
function combos() {
  const out = [];
  for (const [kind, set] of Object.entries(SETS))
    for (const o of set.OUTFITS)
      for (const c of o.palette)
        set.patternsOf({ wear: o.id }).forEach((p) => out.push([kind, set, o, c, p]));
  return out;
}

/** One combination with every extra it can take, with the small or the big glasses: modest, complete, valid. */
function checkCombo(combo) {
  for (const specs of ["glasses", "glasses_big"])
    checkWith(
      combo,
      plain(Catalog.ids(Catalog.EXTRAS)).filter((x) => !x.startsWith("glasses") || x === specs),
    );
}

function checkWith([kind, set, o, c, pattern], extras) {
  const w = set.sanitize({ wear: o.id, tone: c.id, pattern, extras });
  const spec = set.specFor(w);
  const name = kind + "/" + o.id + "/" + c.id + "/" + pattern;
  assert.equal(set.isModest(spec), true, name);
  if (kind === "girl") assert.equal(Hero.isModest(spec), true, name);
  assert.match(spec.torso, HEX, name);
  assert.deepEqual(plain(spec.extras), extras, name);
  assert.match(spec.extraInk, HEX, name);
  if (pattern === "solid") assert.equal(spec.pattern, undefined, name);
  else assert.match(spec.patternInk, HEX, name);
  assert.ok(set.headIsOwn(w), name);
}

test("every outfit x colour x pattern x extras is modest and gives a complete spec", () => {
  const all = combos();
  assert.ok(all.length > 400, "combinations: " + all.length);
  all.forEach(checkCombo);
});

/** One outfit with every haircut x hat: a known head piece each. */
function checkHeads(o) {
  for (const hair of Catalog.ids(Catalog.HAIRS))
    for (const hat of Catalog.ids(Catalog.HATS)) {
      const w = Wardrobe.sanitize({
        wear: o.id,
        tone: o.palette[0].id,
        hair,
        hat,
        hairTone: "brown",
      });
      const head = Wardrobe.headFor(w);
      assert.match(head.type, TOY_HEADS, o.id + hair + hat);
      assert.match(head.colour, HEX);
    }
}

test("every haircut x hat x hair colour on every outfit gives a known head piece", () => {
  Wardrobe.OUTFITS.forEach(checkHeads);
  const w = Wardrobe.pickHair({ wear: "raya", tone: "gold" }, "curly");
  assert.equal(
    Wardrobe.headFor(w).type,
    "hair_curly",
    "choosing a haircut shows it instead of the outfit's songkok",
  );
  assert.equal(
    Wardrobe.headFor({ wear: "raya", tone: "gold" }).type,
    "songkok",
    "no choice: the outfit's own head",
  );
});

test("a saved choice is cleaned: unknown ids drop, old saves stay valid, defaults are not stored", () => {
  assert.deepEqual(plain(Wardrobe.sanitize({ wear: "thobe", tone: "navy" })), {
    wear: "thobe",
    tone: "navy",
  });
  assert.deepEqual(
    plain(
      Wardrobe.sanitize({
        wear: "tee",
        tone: "sunny",
        pattern: "solid",
        hair: "auto",
        hat: "auto",
        hairTone: "dark",
        extras: [],
      }),
    ),
    { wear: "tee", tone: "sunny" },
  );
});

test("unknown ids in a saved choice drop, and a girl has no songkok", () => {
  const messy = Wardrobe.sanitize({
    wear: "tee",
    tone: "nope",
    pattern: "batik",
    hair: "mohawk",
    hat: 7,
    hairTone: "pink",
    extras: ["watch", "watch", "jetpack", "glasses", 3],
  });
  assert.deepEqual(
    plain(messy),
    { wear: "tee", tone: "sunny", extras: ["glasses", "watch"] },
    "tee has no batik, no mohawk, no pink hair, no jetpack",
  );
  assert.deepEqual(
    plain(Wardrobe.sanitize({ wear: "batik", tone: "teal" })),
    { wear: "batik", tone: "teal" },
    "batik shirt's own pattern is the default",
  );
  assert.deepEqual(plain(Wardrobe.sanitize({ wear: "batik", tone: "teal", pattern: "solid" })), {
    wear: "batik",
    tone: "teal",
    pattern: "solid",
  });
  for (const junk of [null, undefined, 5, "x", [], { wear: 4 }, { wear: "__proto__" }])
    assert.deepEqual(plain(Wardrobe.sanitize(junk)), { wear: "classic", tone: "royal" });
  const girl = Hero.GIRL.sanitize({ wear: "kebaya", tone: "rose", hat: "songkok", hair: "spiky" });
  assert.deepEqual(
    plain(girl),
    { wear: "kebaya", tone: "rose" },
    "a girl has no songkok and no boys' haircut",
  );
  assert.deepEqual(plain(Hero.GIRL.sanitize({ wear: "kebaya", tone: "rose", hat: "sunhat" })), {
    wear: "kebaya",
    tone: "rose",
    hat: "sunhat",
  });
});

test("the default look stays the hero's own; a pattern or an extra repaints it, a haircut does not", () => {
  assert.equal(Wardrobe.isDefault({ wear: "classic", tone: "royal" }), true);
  assert.equal(
    Wardrobe.isDefault({ wear: "classic", tone: "royal", hair: "curly", hat: "none" }),
    true,
  );
  assert.equal(Wardrobe.isDefault({ wear: "classic", tone: "royal", pattern: "stripes" }), false);
  assert.equal(Wardrobe.isDefault({ wear: "classic", tone: "royal", extras: ["watch"] }), false);
});

test("choosing an outfit keeps the colour, the haircut and the extras where they still fit", () => {
  const w = Wardrobe.sanitize({
    wear: "tee",
    tone: "sky",
    pattern: "check",
    hair: "spiky",
    hat: "none",
    extras: ["watch"],
  });
  const next = Wardrobe.choose(w, "hoodie");
  assert.deepEqual(
    plain(next),
    { wear: "hoodie", tone: "sky", hair: "spiky", hat: "none", extras: ["watch"] },
    "hoodie has no check: its own plain print",
  );
  const kept = Wardrobe.choose(w, "polo");
  assert.equal(kept.pattern, "check");
  assert.equal(Wardrobe.toggleExtra(w, "watch").extras, undefined);
  assert.deepEqual(plain(Wardrobe.toggleExtra(w, "glasses").extras), ["glasses", "watch"]);
});

test("the girl: hijab styles cover, hair styles do not, and a hat only goes on uncovered hair", () => {
  const w = Hero.GIRL.sanitize({ wear: "kurung", tone: "teal", hat: "cap", hairTone: "brown" });
  const hair = Hero.headFor({ gender: "girl", style: "ponytail", scarf: "navy" }, w);
  assert.equal(hair.type, "cap");
  assert.equal(hair.hair, Catalog.byId(Catalog.HAIR_TONES, "brown").hex);
  const bun = Hero.headFor(
    { gender: "girl", style: "bun", scarf: "navy" },
    Hero.GIRL.sanitize({ wear: "kurung", tone: "teal", hairTone: "black" }),
  );
  assert.equal(bun.type, "girl_bun");
  assert.equal(bun.colour, Catalog.byId(Catalog.HAIR_TONES, "black").hex);
  for (const id of ["hijab_bawal", "hijab_instant", "hijab_shawl"]) {
    const head = Hero.headFor({ gender: "girl", style: id, scarf: "maroon" }, w);
    assert.equal(head.type, id, "a hijab ignores the hat");
    assert.equal(head.colour, Hero.SCARVES.find((s) => s.id === "maroon").hex);
  }
  assert.equal(Hero.isCovered({ gender: "girl", style: "hijab_shawl", scarf: "rose" }), true);
  assert.equal(Hero.isCovered({ gender: "girl", style: "bob", scarf: "rose" }), false);
});

test("Surprise me always gives a valid, modest, already-clean look (every hero)", () => {
  for (const gender of Hero.GENDERS) {
    const rng = seeded(gender.length * 97);
    for (let i = 0; i < 400; i += 1) {
      const look = Looks.random(gender, rng);
      assert.equal(look.hero.gender, gender);
      const rules = Hero.wardrobeFor(gender);
      assert.deepEqual(
        plain(Looks.clean(look)),
        plain(look),
        "clean is a fixed point: " + JSON.stringify(look),
      );
      const spec = rules.specFor(look.wardrobe);
      // Dani's own vest and shorts are how the character is drawn, not a garment of the tailor's
      if (!spec.ownClothes) assert.equal(rules.isModest(spec), true, JSON.stringify(look));
      if (gender === "girl" && Hero.isCovered(look.hero))
        assert.ok(!look.wardrobe.hat || Catalog.isHelmet(look.wardrobe.hat), "only a helmet");
    }
  }
  const seen = new Set();
  const rng = seeded(7);
  for (let i = 0; i < 40; i += 1) seen.add(JSON.stringify(Looks.random("boy", rng).wardrobe));
  assert.ok(seen.size > 30, "it really varies");
});

test("three saved looks: cleaned, padded to three, junk becomes empty", () => {
  assert.equal(Looks.SLOTS, 3);
  assert.deepEqual(plain(Looks.sanitizePresets(null)), [null, null, null]);
  const good = {
    hero: { gender: "girl", style: "hijab_bawal", scarf: "navy" },
    wardrobe: { wear: "kebaya", tone: "rose", pattern: "floral" },
  };
  const out = Looks.sanitizePresets([
    good,
    "junk",
    { hero: { gender: "alien" }, wardrobe: { wear: "x", hat: "cap" } },
    good,
    good,
  ]);
  assert.equal(out.length, 3);
  assert.deepEqual(plain(out[0]), good);
  assert.equal(out[1], null);
  assert.deepEqual(plain(out[2]), {
    hero: { gender: "boy", style: "hijab", scarf: "rose" },
    wardrobe: { wear: "classic", tone: "royal" },
  });
});

test("the saved looks and the new look fields survive Save, every region slot, and old saves load", () => {
  const state = Save.defaultState();
  state.hero = { gender: "boy", style: "hijab", scarf: "rose" };
  state.wardrobe = { wear: "raya", tone: "gold", hair: "curly", hat: "none", extras: ["glasses"] };
  state.looks = [{ hero: state.hero, wardrobe: state.wardrobe }, null, null];
  const storage = memoryStorage();
  Save.save(storage, state);
  const back = Save.load(storage).state;
  assert.deepEqual(plain(back.wardrobe), plain(state.wardrobe));
  assert.deepEqual(plain(back.looks[0].wardrobe), plain(state.wardrobe));
  assert.deepEqual(plain(back.looks.slice(1)), [null, null]);
  const old = memoryStorage({
    "kampung-quest:v1": JSON.stringify({
      v: 1,
      wardrobe: { wear: "thobe", tone: "sand" },
      hero: { gender: "boy" },
    }),
  });
  const loaded = Save.load(old).state;
  assert.deepEqual(plain(loaded.wardrobe), { wear: "thobe", tone: "sand" });
  assert.deepEqual(plain(loaded.looks), [null, null, null]);
});

test("patch changes some fields of a choice and keeps the rest valid", () => {
  const w = Wardrobe.patch({ wear: "batik", tone: "teal" }, { hat: "none", extras: ["watch"] });
  assert.equal(w.wear, "batik");
  assert.equal(w.hat, "none");
  assert.deepEqual(plain(w.extras), ["watch"]);
});
