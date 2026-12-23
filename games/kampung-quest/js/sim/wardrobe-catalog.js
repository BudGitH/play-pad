/* ============================================================================
 * FILE: wardrobe-catalog.js
 * PURPOSE: The wardrobe's catalogues as pure data: the colour-swatch helpers, the cloth patterns,
 *          the boys' haircuts, the natural hair colours, the head pieces and the small extras
 *          (glasses, bags, a watch, a scarf), the shoes and the shelves of the outfit list. The outfits themselves live in wardrobe.js
 *          (boys) and hero.js (girl); the figure layer turns these ids into geometry and prints.
 * BUSINESS CONTEXT: owner request "add variety when changing clothes, hairstyles etc.": every
 *   option is kid-friendly and modest (hair in natural tones only, no brand or club on a shirt,
 *   nothing that shows more skin than the outfit it goes with).
 * DEPENDENCIES: none (pure: no THREE, no DOM). Loaded before wardrobe.js.
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/wardrobe.test.mjs, wardrobe-looks.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** One colour choice: id, spoken name, main colour, and a second colour the outfit uses for trim. */
  function sw(id, name, hex, alt) {
    return Object.freeze({ id, name, hex, alt });
  }

  /** Mix a #rrggbb colour towards white (k > 0) or black (k < 0). */
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const to = k >= 0 ? 255 : 0;
    const f = Math.abs(k);
    const ch = (v) => Math.round(v + (to - v) * f);
    const r = ch((n >> 16) & 255);
    const g = ch((n >> 8) & 255);
    const b = ch(n & 255);
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  /** Perceived brightness 0..1 of a #rrggbb colour. */
  function lum(hex) {
    const n = parseInt(hex.slice(1), 16);
    return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }

  /** A light or dark ink that reads on a colour (for a badge on a white or a dark shirt). */
  function ink(hex) {
    return lum(hex) > 0.72 ? "#2d5aa0" : "#f4f1e8";
  }

  /**
   * The colour a cloth pattern is drawn in over a base colour: the outfit's trim colour when it
   * stands apart from the base, else a lighter or darker version of the base.
   */
  function patternInk(base, alt) {
    if (alt && Math.abs(lum(alt) - lum(base)) > 0.16) return alt;
    return shade(base, lum(base) > 0.55 ? -0.3 : 0.38);
  }

  const item = (id, name) => Object.freeze({ id, name });

  /** Cloth patterns (atlas prints, KQ.Figures.PATTERN_PAINT). "solid" paints nothing extra. */
  const PATTERNS = Object.freeze([
    item("solid", "Plain"),
    item("stripes", "Stripes"),
    item("batik", "Batik"),
    item("songket", "Songket trim"),
    item("floral", "Flowers"),
    item("check", "Check"),
    item("polka", "Polka dots"),
    item("stars", "Stars"),
    item("hearts", "Hearts"),
    item("zigzag", "Zigzag"),
    item("argyle", "Diamonds"),
    item("pinstripe", "Thin stripes"),
    item("leaves", "Leaves"),
  ]);

  /** The boys' haircuts (and Dani's): short and kid-friendly. "auto" = the head that goes with the clothes. */
  const HAIRS = Object.freeze([
    item("auto", "With outfit"),
    item("crop", "Crop"),
    item("buzz", "Buzz cut"),
    item("side", "Side part"),
    item("curly", "Curly"),
    item("spiky", "Spiky"),
    item("fringe", "Fringe"),
    item("slick", "Slicked back"),
    item("bald", "Bald"),
  ]);

  /** Natural hair colours only. */
  const HAIR_TONES = Object.freeze([
    sw("black", "Black", "#17110d", "#17110d"),
    sw("dark", "Dark brown", "#2e1c12", "#2e1c12"),
    sw("brown", "Brown", "#6b4423", "#6b4423"),
  ]);

  /** Head pieces: "auto" is the one that goes with the outfit, "none" shows the hair. */
  const HATS = Object.freeze([
    item("auto", "With outfit"),
    item("none", "No hat"),
    item("songkok", "Songkok"),
    item("kopiah", "Kopiah"),
    item("kufi", "Kufi"),
    item("cap", "Cap"),
    item("sunhat", "Sun hat"),
    item("beanie", "Beanie"),
    item("bucket", "Bucket hat"),
    item("helm_fire", "Fire chief"),
    item("helm_dragon", "Fire dragon"),
    item("helm_space", "Space explorer"),
    item("helm_cat", "Space cat"),
  ]);
  /** A helmet goes over anything on the head, a hijab too. */
  const isHelmet = (id) => /^helm_/.test(id || "");
  const HELMETS = Object.freeze(HATS.map((h) => h.id).filter(isHelmet));
  /** The helmets' own colours, used on plain clothes; on a suit they take its colours, but for the cat. */
  const HELMET_COLOURS = Object.freeze({
    helm_fire: { colour: "#c8322c", accent: "#f2d230" },
    helm_dragon: { colour: "#3f9a4e", accent: "#f2a02c" },
    helm_space: { colour: "#eef0f2", accent: "#2f6fd0" },
    helm_cat: { colour: "#ec86b0", accent: "#5e3f9a" },
  });
  /**
   * The head spec of a helmet { type, colour, accent }.
   * @param {string} id the helmet  @param {object} outfit what is worn (`helmet` = it is a suit with one)
   * @param {object} swatch the colour of the clothes { hex, alt }
   */
  function helmetSpec(id, outfit, swatch) {
    // the cat stays a pink cat: in a white suit's colours it was the explorer with ears
    const suit = outfit.helmet && id !== "helm_cat" && { colour: swatch.hex, accent: swatch.alt };
    return Object.assign({ type: id }, HELMET_COLOURS[id], suit);
  }

  /** What a girl can wear over her own hair (a hijab is her headwear already). */
  const GIRL_HATS = Object.freeze(
    ["auto", "none", "cap", "sunhat", "beanie", "bucket"].concat(HELMETS),
  );

  /** Small extras, each one tiny geometry merged into the rig. */
  const EXTRAS = Object.freeze([
    item("glasses", "Glasses"),
    item("backpack", "Backpack"),
    item("watch", "Watch"),
    item("sling", "Sling bag"),
    item("glasses_big", "Big glasses"),
    item("scarf", "Scarf"),
  ]);
  /** Extras that sit in the same place: putting one on takes the other off. */
  const RIVALS = Object.freeze([Object.freeze(["glasses", "glasses_big"])]);

  /** Shoe colours. "auto" = the pair that goes with the outfit; sandals leave the toes free. */
  const SHOES = Object.freeze([
    item("auto", "With outfit"),
    sw("white", "White", "#f4f4ef", "#c9c5ba"),
    sw("black", "Black", "#25262b", "#25262b"),
    sw("brown", "Brown", "#6b4a35", "#6b4a35"),
    sw("red", "Red", "#d0322f", "#d0322f"),
    sw("blue", "Blue", "#2a5cc0", "#2a5cc0"),
    sw("green", "Green", "#2f8a4f", "#2f8a4f"),
    sw("yellow", "Yellow", "#eebc2a", "#eebc2a"),
    sw("pink", "Pink", "#e8709e", "#e8709e"),
    Object.freeze({ id: "sandals", name: "Sandals", hex: "#8a5a34", open: true }),
  ]);

  /** The shelves of the outfit list, in the order they are shown. */
  const GROUPS = Object.freeze([
    item("daily", "Everyday"),
    item("festive", "Festive and mosque"),
    item("sporty", "Sporty"),
    item("dressup", "Dress-up"),
  ]);

  const ids = (list) => list.map((x) => x.id);
  const byId = (list, id) => list.find((x) => x.id === id) || null;

  KQ.Sim.Catalog = {
    sw,
    shade,
    ink,
    lum,
    patternInk,
    PATTERNS,
    HAIRS,
    HAIR_TONES,
    HATS,
    GIRL_HATS,
    HELMETS,
    isHelmet,
    helmetSpec,
    EXTRAS,
    RIVALS,
    SHOES,
    GROUPS,
    ids,
    byId,
  };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
