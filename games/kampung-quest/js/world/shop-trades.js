/* ============================================================================
 * FILE: shop-trades.js
 * PURPOSE: What each shop sells and how it is laid out (KQ.WorldParts.ShopTrades): the furniture along the two side
 *          walls, behind and on the counter, in the middle and out on the five-foot way. A plain table, so a new shop is
 *          one row. The pieces are Blender models (env-data-shops.js); world/shop-room.js puts them up.
 * BUSINESS CONTEXT: PLAY-033 ("the shops should be fully furnished"). Generic trades, no brands; all food halal.
 * DEPENDENCIES: none (data). HOW TO TEST: tests/kampung-quest-shops.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});

  /** The ground a piece takes: [width along the wall, depth from the wall], and how high it hangs if it does. */
  const SIZE = {
    shelf_cloth: [1, 0.36],
    shelf_books: [1, 0.36],
    shelf_shoes: [1, 0.36],
    shelf_jars: [1, 0.36],
    shelf_tins: [1, 0.36],
    shelf_bottles: [1, 0.36],
    shelf_boxes: [1, 0.36],
    shelf_bread: [1, 0.36],
    shelf_pots: [1, 0.36],
    shelf_hats: [1, 0.36],
    shelf_toys: [1, 0.36],
    rack_clothes: [1.2, 0.54],
    bins_dates: [1.2, 0.78],
    bins_nuts: [1.2, 0.78],
    bins_beads: [1.2, 0.78],
    sacks_spice: [1.2, 0.76],
    mats_stack: [1.2, 0.54],
    plants_steps: [1.2, 0.8],
    bicycle: [1.7, 0.6],
    sofa: [1.4, 0.74],
    salon_place: [1.15, 1.3],
    easel: [1.1, 0.7],
    case_gold: [1.7, 0.56],
    rugs_wall: [2, 0.5, 0],
    frames_wall: [1.8, 0.05, 0.85],
    kites_wall: [1.9, 0.05, 0.95],
    tyres_wall: [1.8, 0.1, 0.8],
    inn_keys: [1.6, 0.18, 1.1],
  };

  /** The counters: depth, height of the top, where the till stands along it. */
  const COUNTER = {
    counter_shop: { depth: 0.6, top: 0.95, till: 0.42 },
    case_gold: { depth: 0.55, top: 1.02, till: 0.5 },
    case_attar: { depth: 0.55, top: 1.02, till: 0.5 },
    case_cakes: { depth: 0.55, top: 1.02, till: 0.5 },
    case_ice: { depth: 0.7, top: 0.9, till: 0.35 },
    counter_plain: { depth: 0.7, top: 1.0, till: 0.98 },
  };

  const twice = (name) => [name, name];

  /**
   * The shops of Singapore by the words on their board. left / right: along the side walls, from the door in; back:
   * behind the counter; front: on the five-foot way; mid: [piece, across, deep, turn]; hang: lanterns from the ceiling;
   * cafe: the kitchen's trade (cook.js) with tables; room / floor: the wall and floor colours.
   */
  const SHOPS = {
    "BATIK & KAIN": { left: twice("shelf_cloth"), right: ["rack_clothes", "shelf_cloth"], back: ["shelf_cloth"], counter: "counter_shop", front: "rack_clothes", room: 0xf6e4c8 }, // prettier-ignore
    "MINYAK ATTAR": { left: twice("shelf_bottles"), right: ["shelf_bottles", "shelf_jars"], back: ["shelf_bottles"], counter: "case_attar", room: 0xeadcf2, floor: 0x8a6fa8 }, // prettier-ignore
    "NASI PADANG": { cafe: "s_lauk", left: [], right: [], wall: "frames_wall", back: ["shelf_tins", "shelf_jars"], room: 0xf8e2b8 }, // prettier-ignore
    "KEDAI KASUT": { left: twice("shelf_shoes"), right: twice("shelf_shoes"), back: ["shelf_shoes", "shelf_boxes"], counter: "counter_shop", room: 0xdcefe2, floor: 0x5f8f86 }, // prettier-ignore
    "TEH TARIK": { cafe: "s_teh", left: [], right: [], wall: "frames_wall", back: ["shelf_tins"], room: 0xfbe9c4 }, // prettier-ignore
    PERMAIDANI: { left: ["rugs_wall"], right: ["mats_stack", "shelf_cloth"], back: ["rugs_wall"], counter: "counter_shop", hang: true, front: "mats_stack", room: 0xf4d8c4 }, // prettier-ignore
    "ROTI & KEK": { left: twice("shelf_bread"), right: ["shelf_bread", "shelf_jars"], back: ["shelf_bread"], counter: "case_cakes", room: 0xfbecd2 }, // prettier-ignore
    "SONGKOK & BAJU": { left: twice("shelf_hats"), right: ["rack_clothes", "shelf_cloth"], back: ["shelf_hats", "shelf_cloth"], counter: "counter_shop", front: "rack_clothes", room: 0xe2ecf6, floor: 0x5f86a8 }, // prettier-ignore
    "GELAM INN": { left: ["sofa"], right: ["sofa", "plants_steps"], wall: "frames_wall", back: ["inn_keys"], counter: "counter_shop", front: "plants_steps", room: 0xdfeaf0, floor: 0x3f5f7a }, // prettier-ignore
    "BUKU LAMA": { left: twice("shelf_books"), right: twice("shelf_books"), back: ["shelf_books"], counter: "counter_shop", front: "bins_beads", room: 0xf1e3c6, floor: 0x9a6a44 }, // prettier-ignore
    "AIS KRIM": { left: [], right: [], cafe: "s_ice", counter: "case_ice", wall: "kites_wall", back: ["shelf_tins"], room: 0xfde2ea, floor: 0xf0a8c0 }, // prettier-ignore
    "STUDIO CAT": { left: ["frames_wall"], right: ["frames_wall"], back: ["frames_wall"], mid: [["easel", -1, 4.75, 0.5], ["easel", 1.25, 3.3, -0.6]], counter: "counter_shop", room: 0xf4f1e8, floor: 0xc9b08a }, // prettier-ignore
    BASIKAL: { left: ["bicycle", "shelf_boxes"], right: ["bicycle", "shelf_boxes"], back: ["tyres_wall"], counter: "counter_shop", front: "bicycle", room: 0xd8efe8, floor: 0x8a9096 }, // prettier-ignore
    PERMAINAN: { left: twice("shelf_toys"), right: twice("shelf_toys"), back: ["kites_wall"], counter: "counter_shop", room: 0xfdecc0, floor: 0x5fa8c0 }, // prettier-ignore
    "KEDAI GAMBAR": { left: ["frames_wall"], right: ["frames_wall"], back: ["frames_wall"], mid: [["easel", 1.3, 3.4, -0.7]], counter: "counter_shop", room: 0xf0dfe8, floor: 0x9a6a44 }, // prettier-ignore
    TANAMAN: { left: twice("plants_steps"), right: ["plants_steps", "shelf_pots"], back: ["shelf_pots"], counter: "counter_shop", front: "plants_steps", room: 0xe6f2d6 }, // prettier-ignore
    "KEDAI KOPI": { cafe: "s_kopi", left: [], right: [], wall: "frames_wall", back: ["shelf_tins"], room: 0xdff0ea, floor: 0x5f8f86 }, // prettier-ignore
    FARMASI: { left: twice("shelf_boxes"), right: twice("shelf_boxes"), back: ["shelf_boxes"], counter: "counter_shop", room: 0xeef6f4, floor: 0xb8d8d4 }, // prettier-ignore
    "RUMAH TEH": { cafe: "s_kuih", left: [], right: [], wall: "frames_wall", back: ["shelf_tins", "shelf_jars"], room: 0xfbe9c4 }, // prettier-ignore
    "GUNTING & GAYA": { left: twice("salon_place"), right: ["sofa", "shelf_bottles"], back: ["shelf_bottles"], counter: "counter_shop", salon: true, room: 0xe4ecf8, floor: 0x44505c }, // prettier-ignore
    "KEDAI EMAS": { left: ["case_gold"], right: ["case_gold"], back: ["frames_wall"], counter: "case_gold", room: 0xf8ead0, floor: 0x7a2f3a }, // prettier-ignore
    "BUKU & PENA": { left: twice("shelf_books"), right: ["shelf_boxes", "shelf_toys"], back: ["shelf_books"], counter: "counter_shop", room: 0xf0e4f4, floor: 0x8a6fa8 }, // prettier-ignore
  };

  /** The souq shops of the Hijaz quarter: what lies on the bench at the front, what stands along the back wall. */
  const SOUQ = {
    DATES: { front: twice("bins_dates"), back: ["shelf_jars", "shelf_boxes"] },
    SPICES: { front: twice("sacks_spice"), back: twice("shelf_jars") },
    "ATTAR & OUD": { front: ["case_attar"], back: twice("shelf_bottles") },
    "PRAYER MATS": { front: twice("mats_stack"), back: ["rugs_wall"] },
    CARPETS: { front: twice("mats_stack"), back: ["rugs_wall"] },
    "COFFEE BEANS": { front: ["bins_nuts", "sacks_spice"], back: twice("shelf_tins") },
    LANTERNS: { front: twice("bins_beads"), back: twice("shelf_pots"), hang: true },
    HONEY: { front: ["bins_nuts", "bins_dates"], back: twice("shelf_jars") },
    BOOKS: { front: ["counter_shop"], back: twice("shelf_books") },
    SANDALS: { front: ["counter_shop"], back: twice("shelf_shoes") },
    FABRICS: { front: twice("mats_stack"), back: twice("shelf_cloth") },
    POTTERY: { front: ["counter_shop"], back: twice("shelf_pots") },
    SWEETS: { front: ["case_cakes"], back: ["shelf_jars", "shelf_bread"] },
    BREAD: { front: ["case_cakes"], back: twice("shelf_bread") },
    TOYS: { front: ["counter_shop"], back: twice("shelf_toys") },
    "KUFIS & CAPS": { front: twice("bins_beads"), back: twice("shelf_hats") },
  };

  /** The hotel streets' shop windows: three units behind the glass. */
  const WINDOWS = {
    PERFUMES: ["shelf_bottles", "shelf_bottles", "shelf_bottles"],
    "DATES & NUTS": ["shelf_jars", "shelf_boxes", "shelf_jars"],
    "PRAYER GOODS": ["shelf_hats", "shelf_cloth", "shelf_hats"],
    "JUICE BAR": ["shelf_tins", "shelf_jars", "shelf_tins"],
    GIFTS: ["shelf_pots", "shelf_toys", "shelf_pots"],
    BAKERY: ["shelf_bread", "shelf_jars", "shelf_bread"],
    BOOKS: ["shelf_books", "shelf_books", "shelf_books"],
    FABRICS: ["shelf_cloth", "shelf_cloth", "shelf_cloth"],
  };

  P.ShopTrades = { SIZE, COUNTER, SHOPS, SOUQ, WINDOWS };
})((window.KQ = window.KQ || {}));
