/* ============================================================================
 * FILE: shop-goods.js
 * PURPOSE: What the furnished shops sell (KQ.Sim.Goods): by the words on the shop's board, a snack to eat at the
 *          cafes and bakeries, or a keepsake to take home; and the collection of keepsakes the hero has.
 * BUSINESS CONTEXT: PLAY-033 ("people viewing, buying"): the hero can buy too. One of each keepsake is enough, so a
 *   second one is refused kindly and costs nothing. Every food is halal; nothing here changes a prayer or a mission.
 * DEPENDENCIES: none (economy.js finds these items by id through `find`).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/shop-goods.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** A snack or a drink: eaten at once, like everything on the hawker menu. */
  const food = (id, name, nameMs, price, hunger, energy) => ({ id, name, nameMs, price, hunger, energy: energy || 0, halal: true }); // prettier-ignore
  /** Something to keep: `art` is its picture, `tint` its colour (game/goods-art.js). */
  const keep = (id, name, nameMs, price, art, tint) => ({ id: "ks_" + id, name, nameMs, price, art, tint, hunger: 0, energy: 0, halal: true, keep: true }); // prettier-ignore

  /** The shops of the town centre and Gelam Bay, by the words on their board. */
  const KAMPUNG = {
    "BATIK & KAIN": [keep("batik", "Batik scarf", "Kain batik", 3, "cloth", "#b5432f")],
    "MINYAK ATTAR": [keep("attar", "Little attar bottle", "Minyak attar", 3, "bottle", "#8a6fd0")],
    "NASI PADANG": [
      food("sh_nasi_padang", "Nasi padang", "Nasi padang", 4, 38),
      food("sh_air_limau", "Lime juice", "Air limau", 2, 6, 7),
    ],
    "KEDAI KASUT": [keep("sandals", "Woven sandals", "Sandal anyaman", 4, "shoes", "#a9743f")],
    "TEH TARIK": [
      food("sh_teh_tarik", "Teh tarik", "Teh tarik", 2, 8, 5),
      food("sh_roti_bakar", "Kaya toast", "Roti bakar kaya", 3, 24),
    ],
    PERMAIDANI: [keep("rug", "Tiny rug", "Permaidani kecil", 4, "rug", "#a5322f")],
    "ROTI & KEK": [
      food("sh_roti_kelapa", "Coconut bun", "Roti kelapa", 2, 18),
      food("sh_kek_pandan", "Pandan cake", "Kek pandan", 2, 16),
    ],
    "SONGKOK & BAJU": [keep("songkok", "Little songkok", "Songkok kecil", 3, "cap", "#24242c")],
    "GELAM INN": [keep("postcard", "Gelam Bay postcard", "Poskad", 1, "card", "#4aa3c7")],
    "BUKU LAMA": [keep("storybook", "Old story book", "Buku cerita lama", 2, "book", "#8a4a2a")],
    "AIS KRIM": [
      food("sh_ais_krim_jagung", "Sweetcorn ice cream", "Ais krim jagung", 2, 10, 4),
      food("sh_ais_krim_coklat", "Chocolate ice cream", "Ais krim coklat", 2, 10, 4),
    ],
    "STUDIO CAT": [keep("paints", "Paint box", "Kotak cat air", 3, "paints", "#e8a13a")],
    BASIKAL: [keep("bell", "Bicycle bell", "Loceng basikal", 2, "bell", "#d9b23a")],
    PERMAINAN: [keep("wau", "Small wau kite", "Wau kecil", 3, "kite", "#e2503a")],
    "KEDAI GAMBAR": [keep("picture", "Harbour picture", "Gambar pelabuhan", 3, "frame", "#c98f3a")],
    "KEDAI PANTAI": [
      keep("bucket", "Bucket and spade", "Baldi dan penyodok", 3, "bucket", "#f2b632"),
    ],
    "KEDAI RUNCIT": [
      keep("biscuit_tin", "Tin of little biscuits", "Tin biskut", 2, "jar", "#e8829a"),
    ],
    TANAMAN: [keep("plant", "Pot plant", "Pokok pasu", 2, "plant", "#c4663a")],
    "KEDAI KOPI": [
      food("sh_coklat_panas", "Hot chocolate", "Coklat panas", 2, 8, 6),
      food("sh_roti_telur", "Egg on toast", "Roti telur", 3, 26),
    ],
    FARMASI: [keep("first_aid", "First-aid tin", "Kotak kecemasan", 2, "tin", "#4a9a5a")],
    "RUMAH TEH": [
      food("sh_teh_bunga", "Flower tea", "Teh bunga", 2, 6, 6),
      food("sh_seri_muka", "Kuih seri muka", "Kuih seri muka", 2, 14),
    ],
    "GUNTING & GAYA": [keep("comb", "Wooden comb", "Sikat kayu", 1, "comb", "#b98448")],
    "KEDAI EMAS": [keep("brooch", "Star brooch", "Kerongsang bintang", 5, "star", "#f0c040")],
    "BUKU & PENA": [keep("pens", "Colour pens", "Pen warna", 2, "pens", "#3f74e8")],
  };

  /** The souq shops of the Hijaz lane in Makkah. */
  const HARAMAIN = {
    DATES: [food("sh_dates", "Fresh dates", "Kurma segar", 2, 16, 4)],
    SPICES: [keep("spice", "Jar of spices", "Balang rempah", 2, "jar", "#c4661e")],
    "ATTAR & OUD": [keep("oud", "Oud oil", "Minyak oud", 4, "bottle", "#8a4a2a")],
    "PRAYER MATS": [keep("beads", "Prayer beads", "Tasbih", 2, "beads", "#7a4a2a")],
    CARPETS: [keep("carpet", "Small carpet", "Permaidani kecil", 4, "rug", "#2f5f9a")],
    "COFFEE BEANS": [keep("dallah", "Coffee pot", "Teko dallah", 4, "dallah", "#d2a23a")],
    LANTERNS: [keep("lantern", "Brass lantern", "Lampu fanus", 4, "lantern", "#d9a22b")],
    HONEY: [keep("honey", "Jar of honey", "Madu", 3, "jar", "#e0982a")],
    "ROSE WATER": [keep("rosewater", "Rose water", "Air mawar", 3, "bottle", "#e58fa6")],
    FRUIT: [food("sh_fruit", "Sweet pomegranate", "Delima manis", 2, 14, 4)],
    BOOKS: [keep("colouring", "Colouring book", "Buku mewarna", 2, "book", "#2f8f88")],
    SANDALS: [keep("leather", "Leather sandals", "Sandal kulit", 4, "shoes", "#8a5a34")],
    FABRICS: [keep("shawl", "Soft shawl", "Selendang", 3, "cloth", "#2f7f78")],
    POTTERY: [keep("pot", "Clay water jar", "Tempayan kecil", 3, "pot", "#c07a4a")],
    SWEETS: [
      food("sh_baklava", "Baklava", "Baklava", 2, 14),
      food("sh_basbousa", "Semolina cake", "Basbousa", 2, 14),
    ],
    BREAD: [food("sh_bread", "Warm flat bread", "Roti leper", 1, 14)],
    TOYS: [keep("camel", "Wooden camel", "Unta kayu", 3, "camel", "#c79a5a")],
    "KUFIS & CAPS": [keep("kufi", "White kufi", "Kopiah putih", 2, "cap", "#f2efe6")],
  };

  const SIGNS = { kampung: KAMPUNG, haramain: HARAMAIN };
  const every = (table) => Object.keys(table).reduce((all, k) => all.concat(table[k]), []);
  const LIST = every(KAMPUNG).concat(every(HARAMAIN));

  /** What the shop with these words on its board sells (an empty list for an unknown board). */
  function sells(sign) {
    const own = (table) => (Object.prototype.hasOwnProperty.call(table, sign) ? table[sign] : null);
    return own(KAMPUNG) || own(HARAMAIN) || [];
  }

  /** An item by id, or null. */
  const find = (id) => LIST.find((g) => g.id === id) || null;

  /** Every keepsake of a region ("kampung" or "haramain"), in the order of the shops. */
  const keepsakes = (region) => every(SIGNS[region] || KAMPUNG).filter((g) => g.keep);

  /**
   * The ids of a saved collection that are really keepsakes, each once.
   * TRUST_BOUNDARY: localStorage -> list of ids (untrusted; only known ids pass)
   */
  function sanitize(raw) {
    if (!Array.isArray(raw)) return [];
    return LIST.filter((g) => g.keep && raw.indexOf(g.id) !== -1).map((g) => g.id);
  }

  /** The hero's keepsakes. `add` says false for one the hero has already or that is no keepsake. */
  function create() {
    let have = [];
    return {
      has: (id) => have.indexOf(id) !== -1,
      add(id) {
        const g = find(id);
        if (!g || !g.keep || have.indexOf(id) !== -1) return false;
        have = have.concat(id);
        return true;
      },
      snapshot: () => have.slice(),
      restore(raw) {
        have = sanitize(raw);
      },
    };
  }

  KQ.Sim.Goods = { LIST, sells, find, keepsakes, sanitize, create };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
