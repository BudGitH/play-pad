/* ============================================================================
 * FILE: wardrobe.js
 * PURPOSE: The hero's wardrobe as pure data and rules: the outfits (garment + the colours it comes
 *          in), the saved choice { wear, tone }, its schema check, and the plain overrides the
 *          figure layer paints onto the hero (KQ.Figures.dressHero).
 * BUSINESS CONTEXT: owner feedback "customise the character": a tailor in the kampung and one in
 *   Makkah / Madinah offer outfits and a palette of colours each. The default (the classic jacket in
 *   royal blue) is the hero's own colour family and is never repainted. Every outfit is modest
 *   (long sleeves or sleeves to the elbow, knee-length shorts at the shortest) and child-friendly.
 *   ONE DOCUMENTED EXCEPTION: the classic jacket has bare (tan) arms because it IS the hero's default
 *   look (the colour-family rule keeps it as designed); it is the only outfit without sleeves, and
 *   the wardrobe test asserts that no other outfit is "bare" (features/kampung-quest-realism/requirements.md).
 * DEPENDENCIES: none (pure: no THREE, no DOM). Optional consumer: save.js (cleans the saved choice).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/wardrobe.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  const WHITE = "#f6f5f0";
  const SHOE_DARK = "#2a2420";
  const SHOE_BROWN = "#5a4136";
  const HAIR = "#3a2416";

  const C = KQ.Sim.Catalog;
  const { sw, shade, ink } = C;

  /** The hero's classic jacket and trousers (royal blue is the hero's own look). */
  function classic(c) {
    return {
      torso: c.hex,
      legs: c.hex,
      print: { style: "zip", accent: c.alt, badge: "#f6c945" },
      sleeves: "bare",
      hands: WHITE,
      band: WHITE,
      shoes: "#d7232c",
    };
  }

  /** Baju Melayu: a long-sleeved top and trousers with a contrasting sampin over the hips. */
  function bajuMelayu(c) {
    return {
      torso: c.hex,
      arms: c.hex,
      legs: c.hex,
      sleeves: "long",
      print: { style: "baju_melayu", accent: c.alt },
      skirt: { upper: c.alt },
      hands: null,
      band: null,
      shoes: SHOE_DARK,
    };
  }

  /** T-shirt with a round badge and knee-length shorts over bare shins and white socks. */
  function tee(c) {
    return {
      torso: c.hex,
      arms: c.hex,
      legs: c.alt,
      sleeves: "short",
      print: { style: "tee", accent: ink(c.hex) },
      bareShins: true,
      hands: WHITE,
      band: WHITE,
      shoes: "#d7232c",
    };
  }

  /** Kurta: a long-sleeved tunic to the knee over cream trousers. */
  function kurta(c) {
    return {
      torso: c.hex,
      arms: c.hex,
      legs: "#f2efe6",
      sleeves: "long",
      print: { style: "baju_melayu", accent: c.alt },
      skirt: { top: c.hex, upper: c.hex },
      hands: null,
      band: null,
      shoes: SHOE_BROWN,
    };
  }

  /** Thobe: a long robe to the ankle with a round neck, a placket and a chest pocket. */
  function thobe(c) {
    return {
      torso: c.hex,
      arms: c.hex,
      legs: c.hex,
      sleeves: "long",
      print: { style: "thobe", accent: c.alt },
      skirt: { top: c.hex, upper: c.hex, lower: c.hex },
      hands: null,
      band: null,
      shoes: SHOE_BROWN,
    };
  }

  /** Jubah: a long robe with soft fold lines, in deeper colours. */
  function jubah(c) {
    return {
      torso: c.hex,
      arms: c.hex,
      legs: c.hex,
      sleeves: "long",
      print: { style: "jubah" },
      skirt: { top: c.hex, upper: c.hex, lower: c.hex },
      hands: null,
      band: null,
      shoes: SHOE_DARK,
    };
  }

  /** Raincoat: a zipped coat to the thigh over dark trousers, with boots. */
  function raincoat(c) {
    return {
      torso: c.hex,
      arms: c.hex,
      legs: "#2b3548",
      sleeves: "long",
      print: { style: "zip", accent: c.alt, badge: "#f4f1e8" },
      skirt: { top: c.hex, upper: c.hex },
      hands: WHITE,
      band: null,
      shoes: "#2b3548",
    };
  }

  /** Sports kit: a numbered jersey, knee-length shorts and socks. */
  function sporty(c) {
    return {
      torso: c.hex,
      arms: c.hex,
      legs: c.alt,
      sleeves: "short",
      print: { style: "sports", accent: c.alt },
      bareShins: true,
      hands: WHITE,
      band: WHITE,
      shoes: "#d7232c",
    };
  }

  /** A cap in the outfit's colour (a rain hat, a sports cap). */
  const capIn = (c, band) => ({
    type: "cap",
    colour: c.hex,
    peak: c.alt,
    band,
    hair: HAIR,
  });
  /** Short dark hair: the head for outfits without a hat. */
  const HAIR_ONLY = { type: "hair_short", colour: "#2a1c14" };
  const SONGKOK = { type: "songkok", colour: "#1c1c22", hair: HAIR };

  /** Polo shirt and long shorts to below the knee, over white socks. */
  function polo(c) {
    return {
      torso: c.hex,
      arms: c.hex,
      legs: c.alt,
      sleeves: "short",
      print: { style: "shirt", polo: true, accent: shade(c.hex, -0.18), accent2: "#f2efe6" },
      bareShins: true,
      hands: WHITE,
      band: WHITE,
      shoes: "#f4f4ef",
    };
  }

  /** A football jersey (a plain number, no club, no brand) with knee-length shorts and socks. */
  function football(c) {
    return {
      torso: c.hex,
      arms: c.hex,
      legs: c.alt,
      sleeves: "short",
      print: { style: "sports", accent: ink(c.hex), number: "10" },
      bareShins: true,
      hands: WHITE,
      band: WHITE,
      shoes: "#2a2420",
    };
  }

  /** School uniform: a white short-sleeved shirt with a tie, long navy trousers, black shoes. */
  function school(c) {
    return {
      torso: "#f6f5f0",
      arms: "#f6f5f0",
      legs: "#26335a",
      sleeves: "short",
      print: { style: "school", accent: c.hex },
      hands: WHITE,
      band: WHITE,
      shoes: SHOE_DARK,
    };
  }

  /** Hoodie: a long-sleeved pullover with a kangaroo pocket and drawstrings, over dark trousers. */
  function hoodie(c) {
    return {
      torso: c.hex,
      arms: c.hex,
      legs: "#2b3548",
      sleeves: "long",
      print: { style: "hoodie", accent: shade(c.hex, -0.2) },
      hands: WHITE,
      band: null,
      shoes: "#f4f4ef",
    };
  }

  /** Batik shirt: a long-sleeved shirt (the batik is the cloth pattern) over dark trousers. */
  function batikShirt(c) {
    return {
      torso: c.hex,
      arms: c.hex,
      legs: "#2b3548",
      sleeves: "long",
      print: { style: "shirt", accent: c.alt, accent2: c.alt, collar: c.hex },
      hands: null,
      band: null,
      shoes: SHOE_BROWN,
    };
  }

  const FIRST = [
    {
      id: "classic",
      group: "daily",
      patterns: ["solid", "stripes", "check", "polka", "argyle", "stars"],
      name: "Classic jacket",
      blurb: "Adam's own zip jacket and cap.",
      palette: [
        sw("royal", "Royal blue", "#1d4fc6", "#3f74e8"),
        sw("sky", "Sky blue", "#2f8fe0", "#6cb4f2"),
        sw("teal", "Teal", "#14958a", "#3cc0b4"),
        sw("green", "Leaf green", "#3a9a45", "#66c46f"),
        sw("sunny", "Sunny yellow", "#e8a91c", "#ffd05a"),
        sw("orange", "Orange", "#ee7b2d", "#ffa55e"),
        sw("purple", "Purple", "#7a4fc2", "#a07ee6"),
        sw("pink", "Pink", "#e0558f", "#f58cb5"),
      ],
      dress: classic,
      head: (c) => ({
        type: "cap",
        colour: c.hex,
        peak: shade(c.hex, -0.12),
        badge: "#f6c945",
        hair: HAIR,
      }),
    },
    {
      id: "baju_melayu",
      group: "festive",
      patterns: ["solid", "songket", "batik", "argyle"],
      name: "Baju Melayu",
      blurb: "A festive set with a songkok.",
      palette: [
        sw("teal", "Teal", "#2f7466", "#8a2338"),
        sw("maroon", "Maroon", "#8a2338", "#d9b04a"),
        sw("royal", "Royal blue", "#2a56b8", "#d9b04a"),
        sw("green", "Leaf green", "#3a8a4a", "#e2b13c"),
        sw("purple", "Purple", "#6b4aa8", "#e2b13c"),
        sw("orange", "Orange", "#d9742b", "#6b3a1c"),
        sw("sky", "Sky blue", "#4a9fd6", "#1f4f8a"),
        sw("cream", "Cream", "#efe3c4", "#8a5a2b"),
      ],
      dress: bajuMelayu,
      head: () => SONGKOK,
    },
    {
      id: "tee",
      group: "daily",
      patterns: ["solid", "stripes", "check", "polka", "stars", "hearts", "zigzag", "leaves"],
      name: "T-shirt & shorts",
      blurb: "Cool and comfy for a sunny day.",
      palette: [
        sw("sunny", "Sunny yellow", "#f0c419", "#2d5aa0"),
        sw("red", "Red", "#e45b5b", "#3a6e3a"),
        sw("sky", "Sky blue", "#4aa0d8", "#2b3548"),
        sw("mint", "Mint", "#4bb3a8", "#5a4a7a"),
        sw("orange", "Orange", "#ee7b2d", "#2b3548"),
        sw("pink", "Pink", "#f07aa8", "#3f4c6b"),
        sw("lime", "Lime", "#8ac43c", "#2b3548"),
        sw("white", "White", "#f4f1e8", "#2d5aa0"),
      ],
      dress: tee,
      head: () => HAIR_ONLY,
    },
    {
      id: "kurta",
      group: "festive",
      patterns: ["solid", "songket", "batik", "stripes", "argyle", "pinstripe"],
      name: "Kurta",
      blurb: "A long tunic over cream trousers.",
      palette: [
        sw("maroon", "Maroon", "#8a2338", "#d9b04a"),
        sw("navy", "Navy", "#2c3e6b", "#e2c46a"),
        sw("forest", "Forest green", "#2f6a4a", "#e2c46a"),
        sw("mustard", "Mustard", "#d9a21b", "#7a4a1c"),
        sw("teal", "Teal", "#1f7a7a", "#e8dcc0"),
        sw("sky", "Sky blue", "#5aa5d8", "#ffffff"),
        sw("cream", "Cream", "#efe6d0", "#8a5a2b"),
        sw("charcoal", "Charcoal", "#4a4d55", "#d9d2c0"),
      ],
      dress: kurta,
      head: () => HAIR_ONLY,
    },
    {
      id: "thobe",
      group: "festive",
      patterns: ["solid", "stripes", "pinstripe"],
      name: "Thobe",
      blurb: "A long robe with a kufi cap.",
      palette: [
        sw("white", "White", "#f3f1ea", "#cfc8b6"),
        sw("cream", "Cream", "#efe6d2", "#c9b98f"),
        sw("grey", "Light grey", "#d6d3cc", "#a9a496"),
        sw("sand", "Sand", "#cdb892", "#a8946a"),
        sw("sky", "Sky blue", "#bcd6ea", "#8fb2cf"),
        sw("mint", "Mint", "#c8e0cf", "#98bfa6"),
        sw("navy", "Navy", "#2c3e6b", "#8fa2cf"),
        sw("charcoal", "Charcoal", "#4a4d55", "#9a9ca6"),
      ],
      dress: thobe,
      head: (c) => ({ type: "kopiah", colour: "#fbfaf5", accent: c.alt }),
    },
    {
      id: "jubah",
      group: "festive",
      patterns: ["solid", "songket"],
      name: "Jubah",
      blurb: "A long robe with a songkok.",
      palette: [
        sw("white", "White", "#f3f1ea", "#cfc8b6"),
        sw("navy", "Navy", "#23396b", "#8fa2cf"),
        sw("maroon", "Maroon", "#7a2a3a", "#d9b04a"),
        sw("forest", "Forest green", "#2f6a4a", "#e2c46a"),
        sw("brown", "Brown", "#6b4a2e", "#d9b04a"),
        sw("teal", "Teal", "#1f7a7a", "#e8dcc0"),
        sw("plum", "Plum", "#6a3a7a", "#e8dcc0"),
        sw("black", "Black", "#25262b", "#9a9ca6"),
      ],
      dress: jubah,
      head: () => SONGKOK,
    },
    {
      id: "raincoat",
      group: "daily",
      patterns: ["solid", "polka", "stripes", "stars"],
      name: "Raincoat",
      blurb: "Splash in puddles, stay dry.",
      palette: [
        sw("yellow", "Yellow", "#f2c230", "#d9a41a"),
        sw("orange", "Orange", "#ee7b2d", "#c95f18"),
        sw("red", "Red", "#d8403a", "#b02a26"),
        sw("sky", "Sky blue", "#3fa0e0", "#2a7fba"),
        sw("green", "Green", "#3fa564", "#2b8049"),
        sw("purple", "Purple", "#8a5ac8", "#6b3fa8"),
        sw("pink", "Pink", "#ee6fa0", "#c9507f"),
        sw("teal", "Teal", "#1fa39a", "#16807a"),
      ],
      dress: raincoat,
      head: (c) => capIn(c, undefined),
    },
    {
      id: "sporty",
      group: "sporty",
      patterns: ["solid", "stripes", "zigzag"],
      name: "Sports kit",
      blurb: "A numbered jersey and a cap.",
      palette: [
        sw("red", "Red", "#d8403a", "#f4f1e8"),
        sw("royal", "Royal blue", "#1d4fc6", "#f4f1e8"),
        sw("green", "Green", "#2f9a55", "#f4f1e8"),
        sw("orange", "Orange", "#ee7b2d", "#2b3548"),
        sw("sunny", "Yellow", "#f0c419", "#2b3548"),
        sw("purple", "Purple", "#7a4fc2", "#f4f1e8"),
        sw("teal", "Teal", "#14958a", "#f4f1e8"),
        sw("navy", "Navy", "#23396b", "#f0c419"),
      ],
      dress: sporty,
      head: (c) => capIn(c, "#f4f1e8"),
    },
    {
      id: "polo",
      group: "daily",
      patterns: ["solid", "stripes", "check", "argyle", "pinstripe"],
      name: "Polo & long shorts",
      blurb: "A neat polo and shorts below the knee.",
      palette: [
        sw("navy", "Navy", "#2c3e6b", "#c9c3b0"),
        sw("green", "Green", "#2f8a4f", "#d8d2c0"),
        sw("maroon", "Maroon", "#8a2338", "#cfc7b4"),
        sw("sky", "Sky blue", "#4aa0d8", "#3a4a6b"),
        sw("white", "White", "#f4f1e8", "#3a4a6b"),
        sw("mustard", "Mustard", "#d9a21b", "#4a4d55"),
        sw("teal", "Teal", "#1f7a7a", "#d8d2c0"),
        sw("grey", "Grey", "#8a8d96", "#2b3548"),
      ],
      dress: polo,
      head: () => HAIR_ONLY,
    },
    {
      id: "football",
      group: "sporty",
      patterns: ["stripes", "solid", "check", "zigzag"],
      name: "Football jersey",
      blurb: "A number 10 jersey for the field.",
      palette: [
        sw("red", "Red", "#d8403a", "#f4f1e8"),
        sw("green", "Green", "#2f9a55", "#f4f1e8"),
        sw("yellow", "Yellow", "#f0c419", "#2b3548"),
        sw("sky", "Sky blue", "#4aa0d8", "#f4f1e8"),
        sw("royal", "Royal blue", "#1d4fc6", "#f4f1e8"),
        sw("orange", "Orange", "#ee7b2d", "#2b3548"),
        sw("white", "White", "#f4f1e8", "#d8403a"),
        sw("purple", "Purple", "#7a4fc2", "#f4f1e8"),
      ],
      dress: football,
      head: () => HAIR_ONLY,
    },
    {
      id: "school",
      group: "daily",
      patterns: ["solid"],
      name: "School uniform",
      blurb: "A white shirt, a tie and long trousers.",
      palette: [
        sw("red", "Red tie", "#d8403a", "#26335a"),
        sw("navy", "Navy tie", "#23396b", "#26335a"),
        sw("green", "Green tie", "#2f8a4f", "#26335a"),
        sw("maroon", "Maroon tie", "#8a2338", "#26335a"),
        sw("sky", "Blue tie", "#3f95d6", "#26335a"),
        sw("yellow", "Yellow tie", "#e8b62a", "#26335a"),
      ],
      dress: school,
      head: () => HAIR_ONLY,
    },
    {
      id: "hoodie",
      group: "daily",
      patterns: ["solid", "stripes", "polka", "stars", "zigzag", "argyle"],
      name: "Hoodie",
      blurb: "Cosy and warm for a cool evening.",
      palette: [
        sw("grey", "Grey", "#8a8d96", "#c9ccd6"),
        sw("navy", "Navy", "#2c3e6b", "#c9ccd6"),
        sw("maroon", "Maroon", "#8a2338", "#e2c4c4"),
        sw("green", "Green", "#2f7a4a", "#c8e0cf"),
        sw("orange", "Orange", "#ee7b2d", "#f7d3b0"),
        sw("sky", "Sky blue", "#4aa0d8", "#d4e9f8"),
        sw("purple", "Purple", "#6b4aa8", "#e3d8f6"),
        sw("black", "Black", "#2a2b30", "#9a9ca6"),
      ],
      dress: hoodie,
      head: () => HAIR_ONLY,
    },
    {
      id: "batik",
      group: "festive",
      patterns: ["batik", "solid", "floral", "check", "leaves", "argyle"],
      name: "Batik shirt",
      blurb: "A long-sleeved shirt in batik.",
      palette: [
        sw("brown", "Brown", "#7a4a2e", "#e2b13c"),
        sw("teal", "Teal", "#1f7a7a", "#f2d479"),
        sw("navy", "Navy", "#23396b", "#e8dcc0"),
        sw("maroon", "Maroon", "#8a2338", "#e2b13c"),
        sw("green", "Forest green", "#2f6a4a", "#f2d479"),
        sw("mustard", "Mustard", "#d9a21b", "#5a3a1c"),
        sw("purple", "Purple", "#6b4aa8", "#f2d479"),
        sw("sky", "Sky blue", "#4a9fd6", "#1f4f8a"),
      ],
      dress: batikShirt,
      head: () => HAIR_ONLY,
    },
    {
      id: "raya",
      group: "festive",
      patterns: ["songket", "solid", "batik"],
      name: "Hari Raya set",
      blurb: "A festive baju Melayu with songket trim.",
      palette: [
        sw("emerald", "Emerald", "#1f7a55", "#e2b13c"),
        sw("maroon", "Maroon", "#7a1f35", "#e2b13c"),
        sw("gold", "Gold", "#d9b04a", "#7a4a1c"),
        sw("royal", "Royal blue", "#24449a", "#e2b13c"),
        sw("plum", "Plum", "#6a3a7a", "#e2b13c"),
        sw("peach", "Peach", "#f0956a", "#8a2338"),
        sw("mint", "Mint", "#4bb39a", "#8a5a2b"),
        sw("cream", "Cream", "#f2e6c8", "#a8791c"),
      ],
      dress: bajuMelayu,
      head: () => SONGKOK,
    },
  ];
  /** The whole rail: the first fourteen and the ten of wardrobe-more.js. */
  const OUTFITS = Object.freeze(FIRST.concat(KQ.Sim.WardrobeMore.BOYS));

  /** The hero as shipped: the classic jacket in royal blue. */
  const DEFAULT = Object.freeze({ wear: "classic", tone: "royal" });

  /*
   * The rules below take a `set` ({ OUTFITS, DEFAULT, girl }) so the boy's wardrobe (this file) and
   * the girl's (js/sim/hero.js, through `make`) share one tested implementation.
   * A saved choice is { wear, tone } plus only the look fields that differ from their defaults
   * (pattern, hair, hairTone, hat, shoes, extras), so an old save stays valid and a plain one stays small.
   */
  const HAIR_DEFAULT = "dark";

  /** An outfit by id, or null. */
  function find(set, id) {
    return set.OUTFITS.find((o) => o.id === id) || null;
  }

  /** The cloth patterns an outfit comes in (the first is its own). */
  const patternsOf = (o) => o.patterns || ["solid"];

  /** The outfit a choice names (the set's first outfit for anything unknown). */
  function outfitOf(set, w) {
    return (w && find(set, w.wear)) || set.OUTFITS[0];
  }

  /** The colour a choice names inside its outfit's palette (the first swatch for an unknown tone). */
  function swatchOf(set, w) {
    const o = outfitOf(set, w);
    return o.palette.find((c) => w && c.id === w.tone) || o.palette[0];
  }

  /** Keep only known extras, once each, in catalogue order, and one of each pair of rivals. */
  function cleanExtras(raw) {
    const list = Array.isArray(raw) ? raw : [];
    const known = C.ids(C.EXTRAS).filter((id) => list.indexOf(id) !== -1);
    const second = (id) => C.RIVALS.some((r) => r.indexOf(id) > 0 && known.indexOf(r[0]) !== -1);
    return known.filter((id) => !second(id));
  }

  /** The hats a set allows. */
  const hatsOf = (set) => (set.girl ? C.GIRL_HATS : C.ids(C.HATS));

  /** A pick from a list when the raw value is in it, else the fallback. */
  const pickOf = (list, v, fallback) => (list.indexOf(v) !== -1 ? v : fallback);

  /** The complete look of a choice: every field present and valid (unknown outfit = the default look). */
  function fill(set, raw) {
    const ok = raw !== null && typeof raw === "object" && !Array.isArray(raw);
    const o = ok && typeof raw.wear === "string" ? find(set, raw.wear) : null;
    if (!o) return fill(set, Object.assign({}, set.DEFAULT));
    const c = swatchOf(set, raw);
    const pats = patternsOf(o);
    return {
      wear: o.id,
      tone: c.id,
      pattern: pickOf(pats, raw.pattern, pats[0]),
      hair: set.girl ? "auto" : pickOf(C.ids(C.HAIRS), raw.hair, "auto"),
      hairTone: pickOf(C.ids(C.HAIR_TONES), raw.hairTone, HAIR_DEFAULT),
      hat: pickOf(hatsOf(set), raw.hat, "auto"),
      shoes: pickOf(C.ids(C.SHOES), raw.shoes, "auto"),
      extras: cleanExtras(raw.extras),
    };
  }

  /** The short form that is saved: { wear, tone } and only what differs from the defaults. */
  function compact(set, f) {
    const out = { wear: f.wear, tone: f.tone };
    if (f.pattern !== patternsOf(find(set, f.wear))[0]) out.pattern = f.pattern;
    if (f.hair !== "auto") out.hair = f.hair;
    if (f.hairTone !== HAIR_DEFAULT) out.hairTone = f.hairTone;
    if (f.hat !== "auto") out.hat = f.hat;
    if (f.shoes !== "auto") out.shoes = f.shoes;
    if (f.extras.length) out.extras = f.extras.slice();
    return out;
  }

  /**
   * Clean a saved choice. TRUST_BOUNDARY: the save is untrusted; only known ids survive, anything
   * else falls back to the set's default look (or, for a look field, its default).
   */
  function sanitize(set, raw) {
    return compact(set, fill(set, raw));
  }

  /** Change look fields (the patch is validated like a save). */
  function patch(set, w, change) {
    return sanitize(set, Object.assign(fill(set, w), change));
  }

  /** Is this choice the set's own default clothes (for the boy: nothing needs repainting)? */
  function isDefault(set, w) {
    const f = fill(set, w);
    const d = fill(set, set.DEFAULT);
    const same = ["wear", "tone", "pattern", "shoes"].every((k) => f[k] === d[k]);
    return same && !f.extras.length;
  }

  /** Switch outfit but keep the colour and the look fields when the new outfit comes in them. */
  function choose(set, w, wearId) {
    const o = find(set, wearId) || outfitOf(set, w);
    const f = fill(set, w);
    const keep = o.palette.find((c) => c.id === f.tone);
    return patch(
      set,
      { wear: o.id, tone: (keep || o.palette[0]).id },
      {
        pattern: patternsOf(o).indexOf(f.pattern) !== -1 ? f.pattern : patternsOf(o)[0],
        hair: f.hair,
        hairTone: f.hairTone,
        hat: f.hat,
        shoes: f.shoes,
        extras: f.extras,
      },
    );
  }

  /** Same outfit, another colour (unknown ids keep the current one). */
  function recolour(set, w, toneId) {
    const f = fill(set, w);
    const c = outfitOf(set, w).palette.find((p) => p.id === toneId);
    return patch(set, f, { tone: c ? c.id : f.tone });
  }

  /** Pick a haircut: choosing one shows it, so an "outfit's own hat" steps aside. */
  function pickHair(set, w, hairId) {
    const f = fill(set, w);
    return patch(set, f, {
      hair: hairId,
      hat: hairId !== "auto" && f.hat === "auto" ? "none" : f.hat,
    });
  }

  /** Turn one extra on (its rival comes off) or off. */
  function toggleExtra(set, w, id) {
    const f = fill(set, w);
    const has = f.extras.indexOf(id) !== -1;
    const rivals = C.RIVALS.find((r) => r.indexOf(id) !== -1) || [id];
    const rest = f.extras.filter((x) => rivals.indexOf(x) === -1);
    return patch(set, f, { extras: has ? rest : rest.concat(id) });
  }

  /** "Teal Baju Melayu": what the bag and the screen reader say. */
  function nameOf(set, w) {
    return swatchOf(set, w).name + " " + outfitOf(set, w).name;
  }

  /** The cloth pattern, shoes and extras that go over the outfit's own spec. */
  function lookOverrides(set, w) {
    const f = fill(set, w);
    const sw0 = swatchOf(set, w);
    const out = {};
    if (f.pattern !== "solid") {
      out.pattern = f.pattern;
      out.patternInk = C.patternInk(outfitOf(set, w).dress(sw0).torso, sw0.alt);
    }
    if (f.shoes !== "auto") {
      const pair = C.byId(C.SHOES, f.shoes);
      out.shoes = pair.hex;
      if (pair.open) out.sandals = true;
    }
    if (f.extras.length) {
      out.extras = f.extras.slice();
      out.extraInk = C.patternInk(outfitOf(set, w).dress(sw0).torso, sw0.alt);
    }
    return out;
  }

  /** The hat piece for a hat id in the outfit's colours, with the nape hair in the hair colour. */
  function hatSpec(id, sw0, hairHex) {
    const hat = {
      songkok: { type: "songkok", colour: "#1c1c22", hair: hairHex },
      kopiah: { type: "kopiah", colour: "#fbfaf5", accent: sw0.alt, hair: hairHex },
      kufi: { type: "kufi", colour: "#f1ece0", accent: sw0.hex, hair: hairHex },
      cap: { type: "cap", colour: sw0.hex, peak: sw0.alt, hair: hairHex },
      sunhat: { type: "sunhat", colour: "#e7cf94", accent: sw0.hex, hair: hairHex },
      beanie: { type: "beanie", colour: sw0.hex, accent: C.patternInk(sw0.hex), hair: hairHex },
      bucket: { type: "bucket", colour: sw0.hex, accent: shade(sw0.hex, -0.24), hair: hairHex },
    };
    return hat[id];
  }

  /** The toy head type of a haircut id ("auto" is the barber's short hair). */
  const hairType = (id) => (id === "auto" ? "hair_short" : "hair_" + id);

  /** The helmet of a choice: the one picked, or the one that belongs to the suit; else null. */
  function helmetOf(set, w) {
    const { hat } = fill(set, w);
    if (C.isHelmet(hat)) return hat;
    return (hat === "auto" && outfitOf(set, w).helmet) || null;
  }

  /** The head piece of a choice (the outfit's own, a hat, or the chosen haircut). */
  function headFor(set, w) {
    const f = fill(set, w);
    const o = outfitOf(set, w);
    const sw0 = swatchOf(set, w);
    const hairHex = C.byId(C.HAIR_TONES, f.hairTone).hex;
    let head;
    const helmet = helmetOf(set, w);
    if (helmet) head = Object.assign(C.helmetSpec(helmet, o, sw0), { hair: hairHex });
    else if (f.hat === "auto" || f.hat === "none") {
      head =
        f.hat === "auto" && f.hair === "auto"
          ? o.head(sw0)
          : { type: hairType(f.hair), colour: hairHex };
    } else head = hatSpec(f.hat, sw0, hairHex);
    return head;
  }

  /** The boy's own (unchanged) head test: no hat and no haircut chosen. */
  const headIsOwn = (set, w) => {
    const f = fill(set, w);
    return f.hat === "auto" && f.hair === "auto";
  };

  /** Modest: not bare-armed (but for the hero's own jacket), legs to the knee or covered, a long hem for a girl. */
  function isModest(set, spec) {
    if (!spec || !spec.legs || !spec.shoes) return false;
    if (set.girl) return spec.sleeves === "long" && !spec.bareShins;
    return spec.sleeves !== "bare" || spec.print.style === "zip";
  }

  /**
   * A wardrobe rule set over a list of outfits: the same API for the boy's clothes (KQ.Sim.Wardrobe)
   * and the girl's (KQ.Sim.Hero.GIRL). specFor hands out the plain overrides the figure layer
   * merges over the hero spec; headFor the head piece that goes with the choice.
   */
  function make(outfits, def, girl) {
    const set = { OUTFITS: outfits, DEFAULT: def, girl: Boolean(girl) };
    return {
      OUTFITS: outfits,
      DEFAULT: def,
      girl: set.girl,
      find: (id) => find(set, id),
      outfitOf: (w) => outfitOf(set, w),
      swatchOf: (w) => swatchOf(set, w),
      isDefault: (w) => isDefault(set, w),
      sanitize: (raw) => sanitize(set, raw),
      fill: (raw) => fill(set, raw),
      choose: (w, id) => choose(set, w, id),
      recolour: (w, id) => recolour(set, w, id),
      patch: (w, change) => patch(set, w, change),
      pickHair: (w, id) => pickHair(set, w, id),
      toggleExtra: (w, id) => toggleExtra(set, w, id),
      patternsOf: (w) => patternsOf(outfitOf(set, w)),
      hatsOf: () => hatsOf(set),
      specFor: (w) =>
        Object.assign(outfitOf(set, w).dress(swatchOf(set, w)), lookOverrides(set, w)),
      headFor: (w) => headFor(set, w),
      helmetOf: (w) => helmetOf(set, w),
      headIsOwn: (w) => headIsOwn(set, w),
      isModest: (spec) => isModest(set, spec),
      nameOf: (w) => nameOf(set, w),
    };
  }

  KQ.Sim.Wardrobe = Object.assign(make(OUTFITS, DEFAULT), { make, sw, shade, ink });
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
