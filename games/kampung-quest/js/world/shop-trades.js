/* ============================================================================
 * FILE: shop-trades.js
 * PURPOSE: What each shop sells and how it is laid out (KQ.WorldParts.ShopTrades): the furniture along the two side
 *          walls, behind and on the counter, in the middle and out on the five-foot way, and the finishes of its room. A plain table, so a new shop is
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
    shelf_cloth_b: [1, 0.36],
    drawers: [1, 0.39],
    dress_forms: [1.12, 0.45],
    table_books: [1, 0.62],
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
    bench_lamps: [1.2, 0.75],
    mats_stack: [1.2, 0.54],
    plants_steps: [1.28, 0.95],
    bicycle: [1.7, 0.6],
    sofa: [1.4, 0.74],
    salon_place: [1.1, 1.43],
    easel: [1.1, 0.7],
    case_gold: [1.7, 0.56],
    rugs_wall: [2, 0.5, 0],
    frames_wall: [1.8, 0.05, 0.85],
    kites_wall: [1.9, 0.05, 0.95],
    tyres_wall: [1.8, 0.1, 0.8],
    inn_keys: [1.6, 0.18, 1.1],
    wall_batik: [1.8, 0.06, 1.05],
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

  /**
   * The rooms' finishes (shop-finish.js `room`), pictures from shop-art.js. `paper|figure|ground|colour|colour`,
   * `floor|figure|colour|colour|ground`; `border` = the colour of the plain tiles round it. `lamp` hangs over the shop, `wood` is also the colour of its shelves.
   */
  const LOOKS = {
    cloth: { wood: 0x7a4a2c, dado: 0x7a3a28, wallArt: "paper|sprig|#f0dcb8|#b5473a|#8a6a3a", floor: "floor|star|#8a2f3a|#d9a441|#f0e2c4", border: 0x8a2f3a, ceil: 0xd9bd90, lamp: "lamp_rattan" }, // prettier-ignore
    scent: { wood: 0x5a3420, dado: 0x4f3566, wallArt: "paper|trellis|#e8dcea|#b99ac4|#7a568e", floor: "floor|flower|#5a3a6e|#d9a441|#efe4ee", border: 0x5a3a6e, ceil: 0xcbb0a0, lamp: "lamp_brass" }, // prettier-ignore
    bakery: { wood: 0xa8743f, dado: 0xffffff, dadoArt: "wtile|#f6f0e2", wall: 0xf0c98a, floor: "floor|diamond|#b5602c|#7a3b20|#f3e6c8", border: 0x7a3b20, ceil: 0xe6d2ae, lamp: "lamp_enamel", shade: 0xb5472f }, // prettier-ignore
    shoes: { wood: 0x8a5a34, dado: 0x2f5f56, wallArt: "paper|stripe|#dfe8d8|#c4d6c0|#6a9a84", floor: "floor|flower|#2f6a60|#d9a441|#ece6d2", border: 0x2f6a60, ceil: 0xe0cda8, lamp: "lamp_globe" }, // prettier-ignore
    books: { wood: 0x6a4024, dado: 0x3a4a3a, wallArt: "paper|stripe|#e8d8b0|#d6c08c|#9a7a44", floor: "boards", floorTint: 0x9a6238, tile: 0.55, ceil: 0xa87a4a, lamp: "lamp_globe" }, // prettier-ignore
    kopi: { wood: 0x6a4024, dado: 0xffffff, dadoArt: "wtile|#e4efe6", wall: 0xc4dccc, floor: "floor|diamond|#2f6a60|#24343a|#efe9da", border: 0x24343a, ceil: 0xece2cc, lamp: "lamp_enamel", fan: true }, // prettier-ignore
    warm: { wood: 0x7a4a2c, dado: 0xffffff, dadoArt: "wtile|#f3e2c0", wall: 0xf2d08a, floor: "floor|star|#b5602c|#2f6f80|#f3e6c8", border: 0x2f6f80, ceil: 0xecdcb8, lamp: "lamp_enamel", shade: 0x2f6f80, fan: true }, // prettier-ignore
    carpets: { wood: 0x5f3a22, dado: 0x5a2a22, wall: 0xe0b888, floor: "boards", floorTint: 0x8a5a34, tile: 0.55, ceil: 0xb58a5a, lamp: "lamp_brass" }, // prettier-ignore
    blue: { wood: 0x7a4a2c, dado: 0x2f4f6e, wallArt: "paper|trellis|#e4ecf0|#b4c8d6|#4f7898", floor: "floor|star|#2f5a80|#d9a441|#eef0ea", border: 0x2f4f6e, ceil: 0xe6dcc4, lamp: "lamp_globe" }, // prettier-ignore
    inn: { wood: 0x6a4024, dado: 0x2f5a60, wallArt: "paper|sprig|#e2ece6|#c06a54|#4f8274", floor: "floor|flower|#2f5a60|#c0683a|#efe9da", border: 0x2f5a60, ceil: 0xd9c49a, lamp: "lamp_rattan", carpet: 1 }, // prettier-ignore
    sweet: { wood: 0xc08a5a, dado: 0xd98aa0, wallArt: "paper|stripe|#fbe9ea|#f3c4cc|#e58aa0", floor: "floor|diamond|#e58aa0|#8fc8c0|#fbf3ea", border: 0x8fc8c0, ceil: 0xfbeee0, lamp: "lamp_globe" }, // prettier-ignore
    studio: { wood: 0x9a6a3c, dado: 0xc9b48c, wall: 0xf2ecdc, floor: "boards", floorTint: 0xb58a58, tile: 0.55, ceil: 0xf0e6d0, lamp: "lamp_enamel", shade: 0x33588a }, // prettier-ignore
    cycle: { wood: 0x6f5238, dado: 0x4a6a74, wall: 0xd6e4dc, floor: "floor|diamond|#7f8a8c|#4a6a74|#dcdcd2", border: 0x4a6a74, ceil: 0xe4dcc8, lamp: "lamp_enamel" }, // prettier-ignore
    toys: { wood: 0xb07a40, dado: 0x2f7f8f, wallArt: "paper|sprig|#fbe8b4|#d9603c|#2f7f8f", floor: "floor|star|#d9603c|#2f7f8f|#fbf0d2", border: 0x2f7f8f, ceil: 0xf6e8c8, lamp: "lamp_globe" }, // prettier-ignore
    green: { wood: 0x8a6238, dado: 0x4f7a48, wall: 0xe4ecca, floor: "floor|flower|#4f7a48|#c0683a|#f0ead4", border: 0x4f7a48, ceil: 0xeae2c4, lamp: "lamp_rattan" }, // prettier-ignore
    clinic: { wood: 0x9a7a54, dado: 0xffffff, dadoArt: "wtile|#e6f0ee", wall: 0xdcece8, floor: "floor|diamond|#7fb0aa|#2f7080|#f0f2ea", border: 0x2f7080, ceil: 0xf2eee0, lamp: "lamp_globe" }, // prettier-ignore
    barber: { wood: 0x5a4030, dado: 0x2f4058, wall: 0xdde4ec, floor: "floor|plain|#f4f0ea", floorTint: 0xe8e4d8, border: 0x2f3a48, ceil: 0xe8e2d4, lamp: "lamp_globe" }, // prettier-ignore
    gold: { wood: 0x5a3420, dado: 0x6a2430, wallArt: "paper|trellis|#f4e2ba|#d9b05a|#a8482f", floor: "floor|star|#6a2430|#d9a441|#f3e8cc", border: 0x6a2430, ceil: 0xd9bd90, lamp: "lamp_brass", carpet: 0 }, // prettier-ignore
  };

  const twice = (name) => [name, name];
  const CLOTH = ["shelf_cloth", "shelf_cloth_b"];

  /**
   * The shops of Singapore by the words on their board. look: the finishes above; left / right: along the side walls, from
   * the door in; back: behind the counter; top: on top of the shelves; table: heaped with goods, in the middle; front: on
   * the five-foot way; mid: [piece, across, deep, turn]; hang: lanterns from the ceiling; cafe: the kitchen's trade
   * (cook.js) with tables.
   */
  const SHOPS = {
    "BATIK & KAIN": { look: "cloth", left: CLOTH, right: ["dress_forms", "shelf_cloth"], back: CLOTH, top: ["top_cloth", "top_baskets"], counter: "counter_shop", table: "table_cloth", front: "rack_clothes" }, // prettier-ignore
    "MINYAK ATTAR": { look: "scent", left: twice("shelf_bottles"), right: ["drawers", "shelf_bottles"], back: ["shelf_bottles", "drawers"], top: ["top_pots", "top_boxes"], counter: "case_attar", table: "table_scent" }, // prettier-ignore
    "NASI PADANG": { look: "warm", cafe: "s_lauk", left: [], right: [], wall: "frames_wall", back: ["shelf_tins", "shelf_jars"], top: ["top_pots", "top_baskets"] }, // prettier-ignore
    "KEDAI KASUT": { look: "shoes", left: twice("shelf_shoes"), right: twice("shelf_shoes"), back: ["shelf_shoes", "shelf_boxes"], top: ["top_boxes"], counter: "counter_shop", table: "table_shoes" }, // prettier-ignore
    "TEH TARIK": { look: "kopi", cafe: "s_teh", left: [], right: [], wall: "frames_wall", back: ["shelf_tins"], top: ["top_pots", "top_boxes"] }, // prettier-ignore
    PERMAIDANI: { look: "carpets", left: ["rugs_wall"], right: ["mats_stack", "shelf_cloth"], back: ["rugs_wall"], counter: "counter_shop", hang: true, front: "mats_stack", carpet: 2 }, // prettier-ignore
    "ROTI & KEK": { look: "bakery", left: twice("shelf_bread"), right: ["shelf_bread", "shelf_jars"], back: ["shelf_bread"], top: ["top_baskets", "top_pots"], counter: "case_cakes", table: "table_bread" }, // prettier-ignore
    "SONGKOK & BAJU": { look: "blue", left: ["shelf_hats", "shelf_cloth_b"], right: ["dress_forms", "shelf_hats"], back: ["shelf_hats", "shelf_cloth"], top: ["top_boxes", "top_cloth"], counter: "counter_shop", table: "table_cloth", front: "rack_clothes" }, // prettier-ignore
    "GELAM INN": { look: "inn", left: ["sofa"], right: ["sofa", "plants_steps"], wall: "frames_wall", back: ["inn_keys"], counter: "counter_shop", front: "plants_steps" }, // prettier-ignore
    "BUKU LAMA": { look: "books", left: twice("shelf_books"), right: twice("shelf_books"), back: ["shelf_books"], top: ["top_boxes"], counter: "counter_shop", table: "table_books", ladder: true, front: "table_books" }, // prettier-ignore
    "AIS KRIM": { look: "sweet", left: [], right: [], cafe: "s_ice", counter: "case_ice", wall: "frames_wall", back: ["shelf_tins"], top: ["top_pots"] }, // prettier-ignore
    "STUDIO CAT": { look: "studio", left: ["frames_wall"], right: ["frames_wall"], back: ["frames_wall"], mid: [["easel", -1, 4.75, 0.5], ["easel", 1.25, 3.3, -0.6]], counter: "counter_shop", carpet: 1 }, // prettier-ignore
    BASIKAL: { look: "cycle", left: ["bicycle", "shelf_boxes"], right: ["bicycle", "shelf_boxes"], back: ["tyres_wall"], top: ["top_boxes"], counter: "counter_shop", front: "bicycle" }, // prettier-ignore
    PERMAINAN: { look: "toys", left: twice("shelf_toys"), right: twice("shelf_toys"), back: ["kites_wall"], top: ["top_boxes"], counter: "counter_shop", table: "table_toys" }, // prettier-ignore
    "KEDAI GAMBAR": { look: "studio", left: ["frames_wall"], right: ["frames_wall"], back: ["frames_wall"], mid: [["easel", 1.3, 3.4, -0.7]], counter: "counter_shop", carpet: 0 }, // prettier-ignore
    "KEDAI PANTAI": { look: "blue", left: ["shelf_hats", "shelf_toys"], right: ["shelf_cloth_b", "shelf_shoes"], back: ["kites_wall"], top: ["top_baskets", "top_cloth"], counter: "counter_shop", table: "table_toys", front: "rack_clothes" }, // prettier-ignore
    "KEDAI RUNCIT": { look: "warm", left: ["shelf_tins", "shelf_jars"], right: ["shelf_boxes", "shelf_bottles"], back: ["shelf_tins", "shelf_bread"], top: ["top_boxes", "top_baskets"], counter: "counter_shop" }, // prettier-ignore
    TANAMAN: { look: "green", left: twice("plants_steps"), right: ["plants_steps", "shelf_pots"], back: ["shelf_pots"], top: ["top_pots", "top_baskets"], counter: "counter_shop", front: "plants_steps" }, // prettier-ignore
    "KEDAI KOPI": { look: "kopi", cafe: "s_kopi", left: [], right: [], wall: "frames_wall", back: ["shelf_tins"], top: ["top_boxes", "top_pots"] }, // prettier-ignore
    FARMASI: { look: "clinic", left: ["drawers", "shelf_boxes"], right: twice("shelf_boxes"), back: ["shelf_boxes", "drawers"], top: ["top_boxes"], counter: "counter_shop", table: "table_gifts" }, // prettier-ignore
    "RUMAH TEH": { look: "warm", cafe: "s_kuih", left: [], right: [], wall: "frames_wall", back: ["shelf_tins", "shelf_jars"], top: ["top_baskets", "top_pots"] }, // prettier-ignore
    "GUNTING & GAYA": { look: "barber", left: twice("salon_place"), right: ["sofa", "shelf_bottles"], back: ["shelf_bottles", "shelf_boxes"], top: ["top_boxes"], counter: "counter_shop", salon: true }, // prettier-ignore
    "KEDAI EMAS": { look: "gold", left: ["case_gold"], right: ["case_gold"], wall: "frames_wall", back: ["wall_batik"], counter: "case_gold" }, // prettier-ignore
    "BUKU & PENA": { look: "books", left: twice("shelf_books"), right: ["shelf_boxes", "shelf_toys"], back: ["shelf_books"], top: ["top_boxes"], counter: "counter_shop", table: "table_books" }, // prettier-ignore
  };

  /** A souq shop: lime plaster, dark beams, worn tiles with a carpet. */
  const SOUQ_LOOK = { wood: 0x5a3a24, wall: 0xe6cfa0, floor: "floor|star|#8a2f3a|#2f5a60|#eadcb8", border: 0x8a2f3a, ceil: 0x9a6a3e, beams: 3, tile: 0.4 }; // prettier-ignore

  /** The souq shops of the Hijaz quarter: what lies on the bench at the front, what stands along the back wall. */
  const SOUQ = {
    DATES: { front: twice("bins_dates"), back: ["shelf_jars", "shelf_boxes"] },
    SPICES: { front: twice("sacks_spice"), back: ["drawers", "shelf_jars"] },
    "ATTAR & OUD": { front: ["case_attar"], back: ["shelf_bottles", "drawers"] },
    "PRAYER MATS": { front: twice("mats_stack"), back: ["rugs_wall"] },
    CARPETS: { front: twice("mats_stack"), back: ["rugs_wall"] },
    "COFFEE BEANS": { front: ["bins_nuts", "sacks_spice"], back: twice("shelf_tins") },
    LANTERNS: { front: twice("bench_lamps"), back: twice("shelf_pots"), hang: true },
    HONEY: { front: ["bins_nuts", "bins_dates"], back: twice("shelf_jars") },
    "ROSE WATER": { front: ["case_attar"], back: twice("shelf_bottles") },
    FRUIT: { front: twice("bins_nuts"), back: ["shelf_jars", "shelf_boxes"] },
    BOOKS: { front: ["counter_shop"], back: twice("shelf_books") },
    SANDALS: { front: ["counter_shop"], back: twice("shelf_shoes") },
    FABRICS: { front: twice("mats_stack"), back: CLOTH },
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
    FABRICS: ["shelf_cloth", "shelf_cloth_b", "shelf_cloth"],
  };

  P.ShopTrades = { SIZE, COUNTER, LOOKS, SHOPS, SOUQ_LOOK, SOUQ, WINDOWS };
})((window.KQ = window.KQ || {}));
