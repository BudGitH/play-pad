/* ============================================================================
 * FILE: economy.js
 * PURPOSE: Coins (never negative), the hawker MENU (halal Singapore dishes by
 *          stall), the mini-mart SHOP, service prices and outfit options.
 * BUSINESS CONTEXT: AC-10, business rule 1 (every food halal, no alcohol/pork),
 *   edge case "coins exactly 0 -> 'You need 2 more coins - try helping Pakcik
 *   Rahman!'". Prices are small whole numbers so a child can always afford a
 *   snack after one mission.
 * DEPENDENCIES: none. Optional `needs` object (KQ.Sim.Needs) for buy({needs}).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/needs-economy.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  const MAX_COINS = 99999;
  const START_COINS = 10;

  /** Build one hawker menu entry; every dish is halal by construction (child-friendly rule). */
  function dish(id, name, nameMs, stall, price, hunger, energy) {
    return { id, name, nameMs, stall, price, hunger, energy: energy || 0, halal: true };
  }

  /** Hawker centre menu: every dish halal, grouped by stall poi id. */
  const MENU = [
    dish("roti_prata", "Roti prata", "Roti prata", "stall_prata", 2, 20),
    dish("murtabak", "Chicken murtabak", "Murtabak ayam", "stall_prata", 4, 35),
    dish("nasi_lemak", "Nasi lemak", "Nasi lemak", "stall_nasi_lemak", 3, 35),
    dish("nasi_goreng", "Nasi goreng", "Nasi goreng", "stall_nasi_lemak", 3, 35),
    dish("mee_soto", "Mee soto", "Mee soto", "stall_mee_soto", 3, 30),
    dish("mee_rebus", "Mee rebus", "Mee rebus", "stall_mee_soto", 3, 30),
    dish("satay_ayam", "Chicken satay", "Satay ayam", "stall_satay", 4, 25),
    dish("teh_tarik", "Teh tarik", "Teh tarik", "stall_drinks", 2, 8, 4),
    dish("choc_malt_ais", "Iced chocolate malt", "Air coklat", "stall_drinks", 2, 8, 6),
    dish("kuih_lapis", "Kuih lapis", "Kuih lapis", "stall_drinks", 2, 10),
    // The town centre (PLAY-018): the Pasar Ramadan bazaar stalls and the mall's food counters.
    dish("bz_murtabak", "Beef murtabak", "Murtabak daging", "stall_bazaar_murtabak", 4, 35),
    dish("bz_kuih_raya", "Kuih raya", "Kuih raya", "stall_bazaar_kuih", 2, 12),
    dish("bz_kuih_tart", "Pineapple tart", "Tart nanas", "stall_bazaar_kuih", 2, 12),
    dish("bz_air_tebu", "Sugarcane juice", "Air tebu", "stall_bazaar_tebu", 2, 8, 6),
    dish("bz_ayam_percik", "Ayam percik", "Ayam percik", "stall_bazaar_percik", 4, 35),
    dish("bz_goreng_pisang", "Fried banana", "Goreng pisang", "stall_bazaar_pisang", 2, 18),
    dish("bz_ais_kacang", "Ais kacang", "Ais kacang", "stall_bazaar_kacang", 3, 12, 6),
    dish("mall_roti_kaya", "Roti kaya toast", "Roti kaya", "stall_mall_cafe", 3, 25),
    dish("mall_teh_o", "Teh O ais", "Teh O ais", "stall_mall_cafe", 2, 8, 5),
    dish("mall_kuih_talam", "Kuih talam", "Kuih talam", "stall_mall_kuih", 2, 12),
    dish("mall_cendol", "Cendol", "Cendol", "stall_mall_kuih", 3, 15, 5),
    // Gelam Bay's two street stalls (PLAY-033).
    dish("gl_satay_ayam", "Chicken satay", "Satay ayam", "stall_gelam_satay", 4, 25),
    dish("gl_satay_daging", "Beef satay", "Satay daging", "stall_gelam_satay", 4, 28),
    dish("gl_katira", "Air katira", "Air katira", "stall_gelam_teh", 2, 10, 7),
    dish("gl_bandung", "Rose milk", "Air bandung", "stall_gelam_teh", 2, 8, 6),
    // Pasir Ris: the hawker centre by the town park, and the food court of Downtown East (PLAY-036).
    dish(
      "ps_ikan_bakar",
      "Grilled fish with rice",
      "Ikan bakar dan nasi",
      "stall_pasir_ikan",
      4,
      35,
    ),
    dish("ps_otak", "Otak-otak", "Otak-otak", "stall_pasir_ikan", 2, 14),
    dish("ps_mee_rebus", "Mee rebus", "Mee rebus", "stall_pasir_mee", 3, 30),
    dish("ps_laksa", "Laksa", "Laksa", "stall_pasir_mee", 3, 32),
    dish("ps_lekor", "Keropok lekor", "Keropok lekor", "stall_pasir_lekor", 2, 16),
    dish("ps_epok", "Epok-epok", "Epok-epok", "stall_pasir_lekor", 2, 14),
    dish("ps_kelapa", "Fresh coconut", "Air kelapa", "stall_pasir_kelapa", 2, 8, 8),
    dish("ps_coconut_shake", "Coconut shake", "Kelapa shake", "stall_pasir_kelapa", 3, 14, 7),
    dish("de_burger", "Chicken burger", "Burger ayam", "stall_east_burger", 4, 34),
    dish("de_fries", "Potato wedges", "Kentang goreng", "stall_east_burger", 2, 18),
    dish("de_mango", "Mango juice", "Jus mangga", "stall_east_jus", 2, 8, 7),
    dish("de_melon", "Watermelon juice", "Jus tembikai", "stall_east_jus", 2, 8, 7),
    // The Hijaz quarter's two carts (PLAY-033): oven bread with beans, and Arabic coffee or mint tea with dates.
    dish("hz_tamees", "Tamees and beans", "Roti tamees dan ful", "stall_hijaz_tamees", 3, 32),
    dish("hz_mabshoor", "Cheese bread", "Roti keju", "stall_hijaz_tamees", 3, 26),
    dish("hz_qahwa", "Arabic coffee and dates", "Qahwa dan kurma", "stall_hijaz_qahwa", 2, 12, 7),
    dish("hz_mint_tea", "Mint tea", "Teh pudina", "stall_hijaz_qahwa", 2, 6, 6),
  ];

  /** Build one mini-mart shelf item; halal by construction, hunger / energy only for food. */
  function goods(id, name, nameMs, price, extra) {
    return Object.assign(
      { id, name, nameMs, price, hunger: 0, energy: 0, halal: true },
      extra || {},
    );
  }

  /** Mini-mart shelf. Eatable items carry hunger/energy; the rest are errand goods. */
  const SHOP = [
    goods("bottled_water", "Bottled water", "Air mineral", 1, { energy: 5 }),
    goods("biscuits", "Marie biscuits", "Biskut Marie", 2, { hunger: 12 }),
    goods("groceries", "Bag of groceries", "Barang dapur", 4),
    goods("get_well_card", "Get-well card", "Kad cepat sembuh", 1),
    goods("notebook", "Little notebook", "Buku nota", 2),
    goods("cat_treats", "Cat treats", "Makanan kucing", 2),
  ];

  /** The Makkah and Madinah souq: a box of dates (PLAY-019), carried for a mission or enjoyed. */
  const SOUQ = [goods("dates", "Box of dates", "Kurma", 3)];

  /** Service prices (0 = free). The barber changes the hair piece only. */
  const SERVICES = { barber: { price: 2 }, clinic: { price: 0 }, library: { price: 0 } };

  /** Outfit vocabulary shared with KQ.Figures (hair piece + hat). */
  const OUTFIT_OPTIONS = {
    hair: ["classic", "crew", "curly", "side_part", "buzz"],
    hat: ["none", "songkok", "cap"],
  };

  /** Whole, non-negative coins capped at MAX_COINS, so junk input can never make a negative or huge purse. */
  function cleanCoins(value, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(MAX_COINS, Math.max(0, Math.floor(n)));
  }

  /** Look an item up in the menu and the shop by id (non-string ids find nothing). */
  function findItem(id) {
    const wanted = typeof id === "string" ? id : "";
    const shops = KQ.Sim.Goods; // the furnished shops (shop-goods.js)
    return (
      MENU.concat(SHOP, SOUQ).find((item) => item.id === wanted) ||
      (shops ? shops.find(wanted) : null)
    );
  }

  /** The gentle "you need N more coins" hint: points at an errand to earn them, never scolds. */
  function shortMessage(missing) {
    const noun = missing === 1 ? "coin" : "coins";
    return "You need " + missing + " more " + noun + " \u2014 try helping Pakcik Rahman!";
  }

  /** Try to buy an item: refuses (never throws) for an unknown item, a full tummy or too few coins, else pays and eats. */
  function buy(E, id, options) {
    const item = findItem(id);
    if (!item) return { ok: false, hint: "Hmm, we don't have that today.", coins: E.coins };
    const needs = options && options.needs;
    if (needs && item.hunger > 0 && !needs.canEat()) {
      return { ok: false, item, hint: "You're too full right now. Maybe later!", coins: E.coins };
    }
    if (E.coins < item.price) {
      const shortBy = item.price - E.coins;
      return { ok: false, item, shortBy, hint: shortMessage(shortBy), coins: E.coins };
    }
    E.coins -= item.price;
    if (needs && (item.hunger > 0 || item.energy > 0)) needs.eat(item);
    return {
      ok: true,
      item,
      hint: "Terima kasih! That's " + item.price + " coin(s).",
      coins: E.coins,
    };
  }

  /**
   * Create a wallet.
   * @param {{coins?:number}} [start] starting coins (default 10; clamped to 0..99999)
   */
  function create(start) {
    const E = { coins: cleanCoins(start && start.coins, START_COINS) };
    return {
      get coins() {
        return E.coins;
      },
      add(amount) {
        E.coins = cleanCoins(E.coins + (Number.isFinite(amount) ? Math.floor(amount) : 0), E.coins);
        return E.coins;
      },
      /** Spend coins; returns false (and changes nothing) if not affordable. */
      spend(amount) {
        if (!Number.isFinite(amount) || amount < 0 || amount > E.coins) return false;
        E.coins -= Math.floor(amount);
        return true;
      },
      canAfford: (amount) => Number.isFinite(amount) && amount >= 0 && amount <= E.coins,
      buy: (id, options) => buy(E, id, options),
      setCoins(value) {
        E.coins = cleanCoins(value, E.coins);
      },
      snapshot: () => ({ coins: E.coins }),
      restore(raw) {
        E.coins = cleanCoins(raw && raw.coins, START_COINS);
      },
    };
  }

  KQ.Sim.Economy = {
    create,
    findItem,
    shortMessage,
    cleanCoins,
    START_COINS,
    MAX_COINS,
  };
  KQ.Sim.MENU = MENU;
  KQ.Sim.SHOP = SHOP;
  KQ.Sim.SOUQ = SOUQ;
  KQ.Sim.SERVICES = SERVICES;
  KQ.Sim.OUTFIT_OPTIONS = OUTFIT_OPTIONS;
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
