/* ============================================================================
 * FILE: wardrobe-more.js
 * PURPOSE: The second rail of the wardrobe as pure data: ten more outfits for the boys (Adam and Dani) and ten more
 *          for the girl (Aina): smart, sporty, festive and "what I want to be" clothes, each in 6 to 8 colours.
 * BUSINESS CONTEXT: features/kampung-quest-wardrobe-variety/requirements.md (AC-1, AC-2): much more to choose from.
 *   Every outfit is modest (the boys' sleeves at least short and shorts to the knee; the girl's sleeves and hems
 *   long), carries no brand and no real badge, and is made of clothes the figure layer already knows.
 * HOW IT WORKS: an entry is the same shape as the ones in wardrobe.js / hero.js. `print.style` names the recipe in
 *   js/figures/hero-look.js (Adam, Aina) and the print in js/figures/dress-more.js (Dani).
 * DEPENDENCIES: KQ.Sim.Catalog (load it first). Pure: no THREE, no DOM. Consumers: wardrobe.js, hero.js.
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/wardrobe-more.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const C = KQ.Sim.Catalog;
  const { sw, shade, ink } = C;

  const WHITE = "#f6f5f0";
  const NAVY = "#2b3548";
  const DENIM = "#3c5a8a";
  const SHOE_DARK = "#2a2420";
  const SHOE_BROWN = "#5a4136";
  const TRAINER = "#f4f4ef";
  const SILVER = "#dfe3e6";

  const HAIR_ONLY = () => ({ type: "hair_short", colour: "#2a1c14" });
  const SONGKOK = () => ({ type: "songkok", colour: "#1c1c22", hair: "#3a2416" });
  /** The girl's head is her hair or hijab choice, never the outfit's. */
  const NO_HEAD = () => null;

  /** A whole outfit spec: the given parts over long sleeves, bare hands and no glove band. */
  const spec = (parts) => Object.assign({ sleeves: "long", hands: null, band: null }, parts);
  /** A long skirt from the waist to the ankle, under a top that ends at the hips. */
  const longSkirt = (top, hex) => ({ top, upper: hex, lower: hex });

  // ---------- made for both ----------
  /** An open jacket over a white shirt; the girl's goes over a long skirt. */
  function blazer(c, skirted) {
    const low = skirted ? c.alt : NAVY;
    return spec({
      torso: c.hex,
      arms: c.hex,
      legs: low,
      print: { style: "blazer", accent: shade(c.hex, -0.24), inner: WHITE },
      ...(skirted && { skirt: longSkirt(c.hex, low) }),
      shoes: SHOE_DARK,
    });
  }

  /** A doctor's open white coat to the knee over a shirt and trousers in the chosen colour. */
  function doctor(c) {
    return spec({
      torso: WHITE,
      arms: WHITE,
      legs: c.alt,
      print: { style: "labcoat", accent: "#d5d9de", inner: c.hex },
      skirt: { top: WHITE, upper: WHITE },
      shoes: TRAINER,
    });
  }

  /** Firefighter: a suit with silver bands round the chest, the arms and the legs. */
  function firefighter(c) {
    return spec({
      torso: c.hex,
      arms: c.hex,
      legs: c.hex,
      print: { style: "fire", accent: SILVER, accent2: c.alt },
      hands: "#33363d",
      shoes: "#23252b",
    });
  }

  /** Astronaut: a space suit with a ringed collar, coloured bands and a planet badge. */
  function astronaut(c) {
    return spec({
      torso: c.hex,
      arms: c.hex,
      legs: c.hex,
      print: { style: "space", accent: c.alt, accent2: "#f2c230" },
      hands: WHITE,
      shoes: "#cfd3d8",
    });
  }

  /** Dungarees over a striped or plain shirt: short sleeves for the boys, long for the girl. */
  function dungarees(c, sleeves) {
    return spec({
      torso: c.alt,
      arms: c.alt,
      legs: c.hex,
      sleeves,
      print: { style: "dungarees", accent: c.hex },
      shoes: TRAINER,
    });
  }

  /** A cook's (or a baker's) shirt under an apron. */
  function apron(c, girl) {
    const low = girl ? shade(c.hex, -0.4) : NAVY;
    return spec({
      torso: WHITE,
      arms: WHITE,
      legs: low,
      print: { style: "apron", accent: c.alt, apron: c.hex, trim: c.alt, collar: "#e3e1d8" },
      ...(girl && { skirt: longSkirt(WHITE, low) }),
      shoes: SHOE_DARK,
    });
  }

  // ---------- the boys' own ----------
  /** Baseball tee: a white body with coloured sleeves, over joggers. */
  function raglan(c) {
    return spec({
      torso: WHITE,
      arms: c.hex,
      legs: c.alt,
      print: { style: "raglan", accent: c.hex },
      shoes: TRAINER,
    });
  }

  /** Tracksuit: a zip top with long sleeves and long trousers in one colour. */
  function tracksuit(c) {
    return spec({
      torso: c.hex,
      arms: c.hex,
      legs: c.hex,
      print: { style: "zip", accent: c.alt, badge: "#f4f1e8" },
      shoes: TRAINER,
    });
  }

  /** Kain pelikat: a collarless shirt over a checked cotton sarong, as worn to the surau. */
  function pelikat(c) {
    return spec({
      torso: WHITE,
      arms: WHITE,
      legs: c.hex,
      print: { style: "pelikat", accent: "#d9d4c6", check: c.alt },
      skirt: { upper: c.hex, lower: c.hex },
      shoes: SHOE_BROWN,
    });
  }

  /** Explorer: a pocket vest over a pale shirt, with shorts to the knee. */
  function explorer(c) {
    return spec({
      torso: c.hex,
      arms: "#efe6d0",
      legs: c.alt,
      sleeves: "short",
      print: { style: "explorer", accent: shade(c.hex, -0.26), inner: "#efe6d0" },
      bareShins: true,
      shoes: SHOE_BROWN,
    });
  }

  // ---------- the girl's own ----------
  /** A hoodie over a long skirt. */
  function hoodieSkirt(c) {
    return spec({
      torso: c.hex,
      arms: c.hex,
      legs: c.alt,
      print: { style: "hoodie", accent: shade(c.hex, -0.2) },
      skirt: longSkirt(c.hex, c.alt),
      shoes: TRAINER,
    });
  }

  /** A long-sleeved top (its own pattern is stripes) and a plain long skirt. */
  function casual(c) {
    return spec({
      torso: c.hex,
      arms: c.hex,
      legs: c.alt,
      print: { style: "casual", accent: shade(c.hex, -0.16) },
      skirt: longSkirt(c.hex, c.alt),
      shoes: TRAINER,
    });
  }

  /** Kaftan: a loose robe to the ankle with embroidery down the front. */
  function kaftan(c) {
    return spec({
      torso: c.hex,
      arms: c.hex,
      legs: c.hex,
      print: { style: "kaftan", accent: c.alt },
      skirt: { top: c.hex, upper: c.hex, lower: c.hex },
      shoes: "#a8794b",
    });
  }

  /** A football jersey with long sleeves and long trousers. */
  function jersey(c) {
    return spec({
      torso: c.hex,
      arms: c.hex,
      legs: c.alt,
      print: { style: "sports", accent: ink(c.hex), number: "10" },
      shoes: SHOE_DARK,
    });
  }

  // ---------- the colours ----------
  const SUITS = [
    sw("navy", "Navy", "#2c3e6b", "#8a93a8"),
    sw("maroon", "Maroon", "#8a2338", "#4a4d55"),
    sw("forest", "Forest green", "#2f6a4a", "#e2d8c0"),
    sw("sky", "Sky blue", "#5aa5d8", "#2c3e6b"),
    sw("camel", "Camel", "#b98a56", "#5a3a26"),
    sw("grey", "Grey", "#7c8089", "#33363d"),
    sw("plum", "Plum", "#6a3a7a", "#33363d"),
    sw("mustard", "Mustard", "#d9a21b", "#4a3a2a"),
  ];
  const SCRUBS = [
    sw("teal", "Teal", "#1f8f8a", "#1f6f6c"),
    sw("sky", "Sky blue", "#4a9fd6", "#2f6f9e"),
    sw("green", "Green", "#3a9a5a", "#2a7044"),
    sw("purple", "Purple", "#7a5fc0", "#574396"),
    sw("pink", "Pink", "#e0709c", "#a04a6c"),
    sw("navy", "Navy", "#2c3e6b", "#25304e"),
  ];
  const FIRE = [
    sw("red", "Red", "#c8322c", "#f2d230"),
    sw("yellow", "Yellow", "#e6b422", "#c8322c"),
    sw("navy", "Navy", "#27385f", "#f2d230"),
    sw("orange", "Orange", "#e0702a", "#f2e24a"),
    sw("sand", "Sand", "#c2a36c", "#e2572a"),
    sw("green", "Green", "#2f7a4a", "#f2d230"),
  ];
  const SPACE = [
    sw("white", "White", "#eef0f2", "#2f6fd0"),
    sw("orange", "Orange", "#ea7a2c", "#2c3e6b"),
    sw("sky", "Sky blue", "#4f9fdc", "#f4f1e8"),
    sw("silver", "Silver", "#b4bac4", "#c8322c"),
    sw("purple", "Purple", "#7a5fc8", "#f2c230"),
    sw("mint", "Mint", "#5cbf9c", "#2c3e6b"),
    sw("pink", "Pink", "#ec86b0", "#5e3f9a"),
  ];
  const DUNGAREES = [
    sw("denim", "Denim", DENIM, "#f0c419"),
    sw("red", "Red", "#c8403a", "#f4f1e8"),
    sw("green", "Green", "#3a7a4a", "#f2e6c8"),
    sw("mustard", "Mustard", "#cf9a22", "#f4f1e8"),
    sw("brown", "Brown", "#7a5236", "#8fd0c0"),
    sw("teal", "Teal", "#1f7a7a", "#f7c9a8"),
    sw("black", "Black", "#33353c", "#e45b5b"),
    sw("purple", "Purple", "#6b4aa8", "#f6d6e6"),
  ];
  const APRONS = [
    sw("red", "Red", "#c8403a", "#f6f5f0"),
    sw("green", "Green", "#3a8a5a", "#f6f5f0"),
    sw("sky", "Sky blue", "#4a9fd6", "#f6f5f0"),
    sw("sunny", "Sunny yellow", "#e8b62a", "#8a4a1c"),
    sw("pink", "Pink", "#ec7fa8", "#f6f5f0"),
    sw("navy", "Navy", "#2c3e6b", "#f2c94c"),
    sw("mint", "Mint", "#6cc4a8", "#8a2f4a"),
  ];

  /** One entry of the rail: the same fields as an outfit in wardrobe.js, and its shelf (`group`). */
  const outfit = (group, id, name, blurb, patterns, palette, dress, head) =>
    Object.freeze({ id, group, patterns, name, blurb, palette, dress, head: head || NO_HEAD });
  /** A suit that comes with a helmet: worn with it when "With outfit" is chosen on the Head tab. */
  const suited = (helmet, o) => Object.freeze(Object.assign({}, o, { helmet }));
  const boys = (group, id, name, blurb, patterns, palette, dress, head) =>
    outfit(group, id, name, blurb, patterns, palette, dress, head || HAIR_ONLY);

  const BOYS = Object.freeze([
    boys(
      "daily",
      "raglan",
      "Baseball tee",
      "Coloured sleeves and comfy joggers.",
      ["solid", "stars", "pinstripe", "zigzag"],
      [
        sw("red", "Red", "#d8403a", "#4a4d55"),
        sw("royal", "Royal blue", "#2456c4", "#33405e"),
        sw("green", "Green", "#2f9a55", "#3a4452"),
        sw("orange", "Orange", "#ee7b2d", "#2b3548"),
        sw("purple", "Purple", "#7a4fc2", "#3c3a50"),
        sw("sunny", "Sunny yellow", "#eab820", "#3a4a6b"),
        sw("teal", "Teal", "#14958a", "#3a4452"),
        sw("black", "Black", "#33353c", "#8a8d96"),
      ],
      raglan,
    ),
    boys(
      "daily",
      "dungarees",
      "Dungarees",
      "A bib, two straps and room to climb.",
      ["stripes", "solid", "check", "stars"],
      DUNGAREES,
      (c) => dungarees(c, "short"),
    ),
    boys(
      "festive",
      "blazer",
      "Smart blazer",
      "A jacket and a white shirt for a big day.",
      ["solid", "check", "pinstripe"],
      SUITS,
      (c) => blazer(c, false),
    ),
    boys(
      "festive",
      "pelikat",
      "Kain pelikat",
      "A cool shirt and a checked sarong.",
      ["solid", "pinstripe", "batik"],
      [
        sw("royal", "Royal blue", "#2a56b8", "#e8dcc0"),
        sw("green", "Green", "#2f7a4a", "#f2d479"),
        sw("maroon", "Maroon", "#8a2338", "#e8dcc0"),
        sw("purple", "Purple", "#5e3f9a", "#d8c8f0"),
        sw("brown", "Brown", "#7a5236", "#f0dfb8"),
        sw("teal", "Teal", "#1f7a7a", "#f2e6c8"),
        sw("charcoal", "Charcoal", "#4a4d55", "#d6d3cc"),
      ],
      pelikat,
      SONGKOK,
    ),
    boys(
      "sporty",
      "tracksuit",
      "Tracksuit",
      "Zip it up and go for a run.",
      ["solid", "stripes", "zigzag"],
      [
        sw("navy", "Navy", "#23396b", "#f0c419"),
        sw("red", "Red", "#d8403a", "#ffffff"),
        sw("green", "Green", "#2f9a55", "#f4f4f0"),
        sw("orange", "Orange", "#ee7b2d", "#2b3548"),
        sw("teal", "Teal", "#14958a", "#f2f6f4"),
        sw("purple", "Purple", "#7a4fc2", "#f0c419"),
        sw("grey", "Grey", "#8a8d96", "#d8403a"),
        sw("black", "Black", "#2f3138", "#4fc0e0"),
      ],
      tracksuit,
    ),
    boys("dressup", "doctor", "Doctor", "A white coat and a kind word.", ["solid"], SCRUBS, doctor),
    boys(
      "dressup",
      "chef",
      "Chef",
      "An apron and a cook's white cap.",
      ["solid", "pinstripe"],
      APRONS,
      (c) => apron(c, false),
      () => ({ type: "kopiah", colour: "#fbfaf5", accent: "#e3e1d8" }),
    ),
    boys(
      "dressup",
      "explorer",
      "Explorer",
      "A pocket vest for finding bugs and birds.",
      ["solid", "leaves"],
      [
        sw("khaki", "Khaki", "#b39a62", "#7a6440"),
        sw("olive", "Olive", "#6f7a3e", "#c2b083"),
        sw("brown", "Brown", "#80583a", "#c9b48a"),
        sw("orange", "Orange", "#d9742b", "#6a5a42"),
        sw("teal", "Teal", "#2a7f7a", "#c2b083"),
        sw("navy", "Navy", "#33466f", "#c2b083"),
      ],
      explorer,
      (c) => ({ type: "bucket", colour: c.hex, accent: shade(c.hex, -0.26), hair: "#3a2416" }),
    ),
    suited(
      "helm_fire",
      boys(
        "dressup",
        "firefighter",
        "Firefighter",
        "Shiny bands to be seen in the smoke.",
        ["solid"],
        FIRE,
        firefighter,
      ),
    ),
    suited(
      "helm_space",
      boys(
        "dressup",
        "astronaut",
        "Astronaut",
        "A space suit with a planet badge.",
        ["solid", "stars"],
        SPACE,
        astronaut,
      ),
    ),
  ]);

  const GIRLS = Object.freeze([
    outfit(
      "daily",
      "casual",
      "Top & long skirt",
      "A stripy top and a swishy skirt.",
      ["stripes", "solid", "hearts", "stars", "polka", "leaves"],
      [
        sw("coral", "Coral", "#e8705a", "#2c3e6b"),
        sw("sky", "Sky blue", "#5aa5d8", "#33466f"),
        sw("mint", "Mint", "#5cbf9c", "#6a4a3a"),
        sw("pink", "Pink", "#ec86b0", "#6a3a7a"),
        sw("sunny", "Sunny yellow", "#eebc3a", "#3c5a8a"),
        sw("lilac", "Lilac", "#a88cd8", "#3c3a5e"),
        sw("red", "Red", "#d8403a", "#3a3d46"),
        sw("cream", "Cream", "#efe3c4", "#8a5a3a"),
      ],
      casual,
    ),
    outfit(
      "daily",
      "dungarees",
      "Dungarees",
      "A bib, two straps and long sleeves.",
      ["stripes", "solid", "floral", "hearts", "check"],
      DUNGAREES,
      (c) => dungarees(c, "long"),
    ),
    outfit(
      "daily",
      "hoodie",
      "Hoodie & long skirt",
      "Cosy and warm for a cool evening.",
      ["solid", "hearts", "stars", "stripes"],
      [
        sw("lilac", "Lilac", "#9a7fd0", "#3c3a5e"),
        sw("pink", "Pink", "#ec86b0", "#5a4a6e"),
        sw("grey", "Grey", "#8a8d96", "#33405e"),
        sw("teal", "Teal", "#1f8f8a", "#33405e"),
        sw("sky", "Sky blue", "#4f9fdc", "#2c3e6b"),
        sw("maroon", "Maroon", "#8a2f4a", "#3a3d46"),
        sw("mustard", "Mustard", "#d9a21b", "#5a3a26"),
        sw("navy", "Navy", "#33466f", "#8a8d96"),
      ],
      hoodieSkirt,
    ),
    outfit(
      "festive",
      "blazer",
      "Smart blazer",
      "A jacket, a white shirt and a long skirt.",
      ["solid", "check", "pinstripe"],
      SUITS,
      (c) => blazer(c, true),
    ),
    outfit(
      "festive",
      "kaftan",
      "Kaftan",
      "A flowing robe with a pretty neckline.",
      ["argyle", "solid", "floral", "batik", "leaves"],
      [
        sw("teal", "Teal", "#1f7a7a", "#f2d479"),
        sw("rose", "Rose", "#d85a8a", "#fbe3ec"),
        sw("royal", "Royal blue", "#2a56b8", "#f2d479"),
        sw("emerald", "Emerald", "#1f7a55", "#f2e6c8"),
        sw("plum", "Plum", "#6a3a7a", "#f2c94c"),
        sw("coral", "Coral", "#e8705a", "#fff1d0"),
        sw("maroon", "Maroon", "#7a1f35", "#e2b13c"),
        sw("sand", "Sand", "#d8c096", "#8a5a2b"),
      ],
      kaftan,
    ),
    outfit(
      "sporty",
      "jersey",
      "Football jersey",
      "A number 10 with long sleeves.",
      ["solid", "stripes", "zigzag"],
      [
        sw("red", "Red", "#d8403a", "#2b3548"),
        sw("purple", "Purple", "#7a4fc2", "#2b2f45"),
        sw("sky", "Sky blue", "#4aa0d8", "#26335a"),
        sw("green", "Green", "#2f9a55", "#23392c"),
        sw("yellow", "Yellow", "#f0c419", "#2b3548"),
        sw("pink", "Pink", "#e0558f", "#33304a"),
        sw("white", "White", "#f4f1e8", "#c8403a"),
      ],
      jersey,
    ),
    outfit(
      "dressup",
      "doctor",
      "Doctor",
      "A white coat and a kind word.",
      ["solid"],
      SCRUBS,
      doctor,
    ),
    outfit(
      "dressup",
      "baker",
      "Baker",
      "An apron for cakes and kuih.",
      ["solid", "polka", "hearts", "floral"],
      APRONS,
      (c) => apron(c, true),
    ),
    suited(
      "helm_fire",
      outfit(
        "dressup",
        "firefighter",
        "Firefighter",
        "Shiny bands to be seen in the smoke.",
        ["solid"],
        FIRE,
        firefighter,
      ),
    ),
    suited(
      "helm_space",
      outfit(
        "dressup",
        "astronaut",
        "Astronaut",
        "A space suit with a planet badge.",
        ["solid", "stars"],
        SPACE,
        astronaut,
      ),
    ),
  ]);

  KQ.Sim.WardrobeMore = { BOYS, GIRLS };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
