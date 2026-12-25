/* ============================================================================
 * FILE: goods-art.js
 * PURPOSE: The pictures of what the bazaar, the cafes and the furnished shops sell (small inline SVG drawings, 40 x 40,
 *          added to G.Pictures): dishes and drinks by name, keepsakes by their `art` in their own `tint`.
 * BUSINESS CONTEXT: PLAY-033. Pictures first (a child who cannot read picks by the picture); no image files.
 * DEPENDENCIES: pictures.js (learn), KQ.Sim.Goods. All markup here is our own constants.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});

  /** A glass of a drink with a straw. */
  const glass = (drink, top) =>
    `<path d="M13 10h14l-2 21H15z" fill="${drink}"/><path d="M13 10h14l-.5 5h-13z" fill="${top}"/><path d="M22 13 26 4" stroke="#e2503a" stroke-width="2"/>`;
  /** Two scoops in a cup. */
  const scoops = (a, b) =>
    `<circle cx="16" cy="15" r="6" fill="${a}"/><circle cx="24" cy="15" r="6" fill="${b}"/><path d="M11 18h18l-3 13H14z" fill="#f0a8c0"/><path d="M12 23h16" stroke="#fff" stroke-width="1.6"/>`;
  /** A mound of shaved ice in a bowl. */
  const ice = (syrup, bits) =>
    `<path d="M10 21q10-22 20 0z" fill="#eaf6fb"/><path d="M14 16q6-13 12 0-6 4-12 0z" fill="${syrup}"/><circle cx="14" cy="19" r="2" fill="${bits}"/><circle cx="25" cy="19" r="2" fill="${bits}"/><path d="M8 21h24q-2 11-12 11T8 21z" fill="#8fc7d9"/>`;
  /** Two slices of toast. */
  const toast = (spread) =>
    `<rect x="8" y="13" width="15" height="15" rx="3" fill="#c98d47"/><rect x="10.5" y="15.5" width="10" height="10" rx="2" fill="${spread}"/><rect x="19" y="10" width="13" height="14" rx="3" fill="#d79c54"/>`;
  /** Pieces cut from a tray in two layers. */
  const squares = (low, high) =>
    [[9, 12], [21, 10], [15, 22]].map(([x, y]) => `<rect x="${x}" y="${y}" width="11" height="5" fill="${high}"/><rect x="${x}" y="${y + 5}" width="11" height="5" fill="${low}"/>`).join(""); // prettier-ignore
  /** Three round golden pieces. */
  const rounds = (hex, dot) =>
    [[14, 15], [26, 16], [20, 26]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6.5" ry="5" fill="${hex}"/><circle cx="${x}" cy="${y - 1}" r="2.2" fill="${dot}"/>`).join(""); // prettier-ignore

  const FOOD = {
    tebu: glass("#cdd77a", "#eef2c4"),
    tea: glass("#a9581f", "#c97a3a"),
    katira: glass("#f0e2bd", "#fffaf0"),
    bandung: glass("#f28fb1", "#fbd3df"),
    lime: glass("#d5e58a", "#f0f6d2"),
    mint: glass("#b98a3a", "#7fa04a"),
    flower: glass("#d9a24a", "#f0c0d0"),
    choc: glass("#6b4226", "#c9a27a"),
    ais: ice("#e2546a", "#4a9a5a"),
    cendol: ice("#8a5a2c", "#5fae4a"),
    corn: scoops("#f6d368", "#fbe9a8"),
    chocolate: scoops("#7a4a2c", "#f3e3c8"),
    kaya: toast("#7aa04a"),
    egg: toast("#f6c945"),
    kelapa: glass("#f4f6ee", "#dfe9d2"),
    mango: glass("#f4b13a", "#fbd98a"),
    melon: glass("#ee5a5a", "#f8a9a0"),
    pisang: rounds("#d9983f", "#e8b45e"),
    bun: rounds("#d39a4e", "#f7f1df"),
    tart: rounds("#e6b95c", "#d98a24"),
    dates: rounds("#6b3a20", "#8a5230"),
    baklava: squares("#d49a45", "#8fae4a"),
    basbousa: squares("#e0a94e", "#f3dfae"),
    pandan: squares("#8cc05a", "#c4e49a"),
    serimuka: squares("#f3ead0", "#6fae4a"),
    fish: '<ellipse cx="20" cy="27" rx="15" ry="4" fill="#5fa04a"/><path d="M6 21q9-10 20-3l7-6v15l-7-6q-11 9-20 0z" fill="#c8682f"/><circle cx="11" cy="20" r="1.3" fill="#2b1a10"/><path d="M16 17l3 7M21 16l2 7" stroke="#7a3514" stroke-width="1.6"/>',
    otak: '<rect x="6" y="11" width="28" height="7" rx="3" fill="#6fae4a"/><rect x="9" y="12.6" width="22" height="3.8" rx="1.6" fill="#e07a3c"/><rect x="6" y="22" width="28" height="7" rx="3" fill="#5c9a3c"/><rect x="9" y="23.6" width="22" height="3.8" rx="1.6" fill="#d86c30"/>',
    burger:
      '<path d="M8 18q0-9 12-9t12 9z" fill="#d9924a"/><path d="M7 19h26l-3 4H10z" fill="#7cb35a"/><rect x="8" y="22" width="24" height="4" rx="2" fill="#7a4526"/><path d="M8 26h24v2q0 4-4 4H12q-4 0-4-4z" fill="#e0a35c"/><path d="M15 13l1.6 1M21 12l1.6 1M26 15l1.4 1" stroke="#fbeecb" stroke-width="1.6" stroke-linecap="round"/>',
    wedges:
      '<path d="M11 18h18l-3 15H14z" fill="#d8443a"/><path d="M12 18l2-9 4 1-1 8zM18 18l2-11 4 1-1 10zM24 18l3-8 3 2-2 6z" fill="#f2c14a"/>',
    chicken:
      '<path d="M10 22q0-11 12-10 8 1 6 8t-10 8q-8 0-8-6z" fill="#b5522a"/><path d="M27 14l6-5" stroke="#efe3cc" stroke-width="4" stroke-linecap="round"/><ellipse cx="13" cy="29" rx="6" ry="2.4" fill="#7cb35a"/>',
    bread:
      '<circle cx="18" cy="20" r="11" fill="#d9a35a"/><circle cx="18" cy="20" r="8" fill="#e6b872"/><circle cx="14" cy="17" r="1.6" fill="#b87d38"/><circle cx="21" cy="22" r="1.6" fill="#b87d38"/><circle cx="29" cy="27" r="5" fill="#f1efe6"/><circle cx="29" cy="27" r="3.6" fill="#8a4f2a"/>',
    qahwa:
      '<path d="M12 14h16l-3 13H15z" fill="#f4efe2"/><ellipse cx="20" cy="14" rx="8" ry="2.6" fill="#b8863c"/><path d="M17 9q2-2 0-5M23 9q2-2 0-5" stroke="#c9b48a" stroke-width="1.6" fill="none"/>',
  };

  const DISHES = {
    bz_murtabak: "murtabak",
    bz_kuih_raya: "tart",
    bz_kuih_tart: "tart",
    bz_air_tebu: "tebu",
    bz_ayam_percik: "chicken",
    bz_goreng_pisang: "pisang",
    bz_ais_kacang: "ais",
    mall_roti_kaya: "kaya",
    mall_teh_o: "tea",
    mall_kuih_talam: "serimuka",
    mall_cendol: "cendol",
    gl_satay_ayam: "satay",
    gl_satay_daging: "satay",
    gl_katira: "katira",
    gl_bandung: "bandung",
    ps_ikan_bakar: "fish",
    ps_otak: "otak",
    ps_mee_rebus: "mee",
    ps_laksa: "mee",
    ps_lekor: "pisang",
    ps_epok: "murtabak",
    ps_kelapa: "kelapa",
    ps_coconut_shake: "kelapa",
    de_burger: "burger",
    de_fries: "wedges",
    de_mango: "mango",
    de_melon: "melon",
    hz_tamees: "bread",
    hz_mabshoor: "bread",
    sh_fruit: "tart",
    hz_qahwa: "qahwa",
    hz_mint_tea: "mint",
    dates: "dates",
    sh_nasi_padang: "rice",
    sh_air_limau: "lime",
    sh_teh_tarik: "drink",
    sh_roti_bakar: "kaya",
    sh_roti_kelapa: "bun",
    sh_kek_pandan: "pandan",
    sh_ais_krim_jagung: "corn",
    sh_ais_krim_coklat: "chocolate",
    sh_coklat_panas: "choc",
    sh_roti_telur: "egg",
    sh_teh_bunga: "flower",
    sh_seri_muka: "serimuka",
    sh_dates: "dates",
    sh_baklava: "baklava",
    sh_basbousa: "basbousa",
    sh_bread: "bread",
  };

  /** A keepsake's drawing in its own colour `c`. */
  const KEEP = {
    cloth: (c) =>
      `<path d="M9 9h22v20l-4-2-4 2-3-2-4 2-3-2-4 2z" fill="${c}"/><path d="M9 14h22M9 23h22" stroke="#fbe9c0" stroke-width="1.6"/><path d="M20 15l3.5 3.5L20 22l-3.5-3.5z" fill="#fbe9c0"/>`,
    bottle: (c) =>
      `<rect x="17" y="6" width="6" height="5" rx="1" fill="#d9b23a"/><path d="M15 12h10l4 6v11a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V18z" fill="${c}"/><path d="M14 20h4v8h-4z" fill="#fff" opacity=".45"/>`,
    shoes: (c) =>
      `<rect x="9" y="9" width="9" height="23" rx="4.5" fill="${c}"/><rect x="22" y="9" width="9" height="23" rx="4.5" fill="${c}"/><path d="M10 15h7l-3.5 6zM23 15h7l-3.5 6z" fill="#fbe9c0"/>`,
    rug: (c) =>
      `<rect x="11" y="7" width="18" height="26" fill="${c}"/><rect x="13.5" y="9.5" width="13" height="21" fill="none" stroke="#fbe9c0" stroke-width="1.6"/><path d="M20 14l4 6-4 6-4-6z" fill="#fbe9c0"/>`,
    cap: (c) =>
      `<path d="M9 26l2-13q9-4 18 0l2 13q-11 5-22 0z" fill="${c}" stroke="#8a8578" stroke-width="1"/><path d="M11 13q9 4 18 0" stroke="#8a8578" stroke-width="1.2" fill="none"/>`,
    card: (c) =>
      `<rect x="7" y="11" width="26" height="18" rx="2" fill="#fffaf0"/><rect x="9" y="13" width="14" height="14" fill="${c}"/><path d="M9 27l5-6 4 4 5-3v5z" fill="#4a9a5a"/><path d="M25 18h6M25 21h6M25 24h4" stroke="#8a8578" stroke-width="1.2"/>`,
    book: (c) =>
      `<rect x="10" y="8" width="20" height="24" rx="2" fill="${c}"/><rect x="13" y="8" width="2" height="24" fill="#fff" opacity=".35"/><circle cx="22" cy="18" r="4" fill="#fbe9c0"/><path d="M18 26h8" stroke="#fbe9c0" stroke-width="2"/>`,
    paints: (c) =>
      `<rect x="7" y="12" width="26" height="16" rx="3" fill="${c}"/><circle cx="13" cy="20" r="3" fill="#e2503a"/><circle cx="20" cy="20" r="3" fill="#3f74e8"/><circle cx="27" cy="20" r="3" fill="#4a9a5a"/>`,
    bell: (c) =>
      `<path d="M9 25a11 11 0 0 1 22 0z" fill="${c}"/><rect x="7" y="25" width="26" height="3" rx="1.5" fill="#8a8578"/><circle cx="20" cy="12" r="2" fill="#8a8578"/>`,
    kite: (c) =>
      `<path d="M20 5q14 8 0 14Q6 13 20 5z" fill="${c}"/><path d="M20 19v8" stroke="#8a5a34" stroke-width="1.6"/><path d="M12 31q8-9 16 0-8-3-16 0z" fill="#f6c945"/><circle cx="20" cy="12" r="2.6" fill="#f6c945"/>`,
    frame: (c) =>
      `<rect x="7" y="9" width="26" height="22" fill="${c}"/><rect x="10" y="12" width="20" height="16" fill="#bfe3f2"/><path d="M10 28v-5h20v5z" fill="#3f8fb0"/><path d="M19 22v-7l5 7z" fill="#fff"/><path d="M15 23h12l-2 3h-8z" fill="#a5322f"/>`,
    plant: (c) =>
      `<path d="M20 22q-9-2-9-11 9 1 9 11zM20 22q9-2 9-11-9 1-9 11zM20 22q-2-8 0-15 2 7 0 15z" fill="#4a9a5a"/><path d="M13 22h14l-2 10H15z" fill="${c}"/>`,
    tin: (c) =>
      `<rect x="8" y="12" width="24" height="18" rx="3" fill="${c}"/><path d="M20 15v12M14 21h12" stroke="#fff" stroke-width="4"/><path d="M16 12V9h8v3" stroke="#8a8578" stroke-width="2" fill="none"/>`,
    bucket: (c) =>
      `<path d="M9 15h16l-2.4 16H11.4z" fill="${c}"/><path d="M8 15a9 8 0 0 1 18 0" fill="none" stroke="#8a8578" stroke-width="1.8"/><path d="M30 6v13" stroke="#e2503a" stroke-width="2.4"/><path d="M26.5 19h7v7q-3.5 5-7 0z" fill="#e2503a"/>`,
    comb: (c) =>
      `<rect x="8" y="10" width="24" height="7" rx="3" fill="${c}"/><path d="M11 17v12M15 17v12M19 17v12M23 17v12M27 17v12" stroke="${c}" stroke-width="2.4"/>`,
    star: (c) =>
      `<path d="M20 6l4 9 10 1-7.5 6.5 2.3 9.5L20 27l-8.8 5 2.3-9.5L6 16l10-1z" fill="${c}"/><circle cx="20" cy="20" r="3" fill="#e2546a"/>`,
    pens: (c) =>
      `<rect x="10" y="10" width="5" height="20" rx="1.5" fill="${c}"/><rect x="17.5" y="8" width="5" height="22" rx="1.5" fill="#e2503a"/><rect x="25" y="10" width="5" height="20" rx="1.5" fill="#f6c945"/><path d="M10 14h5M17.5 12h5M25 14h5" stroke="#fff" stroke-width="1.5"/>`,
    jar: (c) =>
      `<rect x="13" y="7" width="14" height="5" rx="1.5" fill="#8a5a34"/><path d="M12 13h16l1 4v12a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V17z" fill="${c}"/><rect x="14" y="19" width="12" height="7" fill="#fffaf0"/>`,
    beads: (c) =>
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 13) * 6.283 + 1.57;
        return `<circle cx="${(20 + 10 * Math.cos(a)).toFixed(1)}" cy="${(17 + 9 * Math.sin(a)).toFixed(1)}" r="2.2" fill="${c}"/>`;
      }).join("") + '<path d="M20 27v6" stroke="#d9b23a" stroke-width="3"/>',
    dallah: (c) =>
      `<path d="M15 32q-4-9 2-15l1-5h5l1 5q6 6 2 15z" fill="${c}"/><path d="M24 17l8-5-5 9z" fill="${c}"/><path d="M15 17q-7 3-3 11" stroke="${c}" stroke-width="2.6" fill="none"/><path d="M18 12l2.5-6 2.5 6z" fill="${c}"/>`,
    lantern: (c) =>
      `<circle cx="20" cy="6" r="2" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M14 13l6-6 6 6z" fill="${c}"/><path d="M13 13h14l2 9-4 8H15l-4-8z" fill="${c}"/><path d="M16 15h3v12h-3zM21 15h3v12h-3z" fill="#fff0b0"/><rect x="14" y="30" width="12" height="3" fill="${c}"/>`,
    pot: (c) =>
      `<path d="M16 8h8v4q8 5 6 12-2 8-10 8t-10-8q-2-7 6-12z" fill="${c}"/><path d="M11 20h18" stroke="#fbe9c0" stroke-width="2"/><path d="M12 24h16" stroke="#8a4a2a" stroke-width="1.5"/>`,
    camel: (c) =>
      `<path d="M8 12h4l1 7q3-6 6-1 3-6 6 0 6 1 5 8v6h-3v-6h-9v6h-3v-6q-5-1-6-8z" fill="${c}"/><circle cx="10" cy="14" r="1" fill="#2a1a10"/>`,
  };

  const items = Object.assign({}, DISHES);
  KQ.Sim.Goods.LIST.filter((g) => g.keep).forEach((g) => {
    FOOD[g.id] = KEEP[g.art](g.tint);
    items[g.id] = g.id;
  });
  G.Pictures.learn(FOOD, items);
})((window.KQ = window.KQ || {}));
