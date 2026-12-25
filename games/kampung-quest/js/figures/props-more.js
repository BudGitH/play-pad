// Kampung Quest - figures module (file://-safe classic script).
// The dishes of the bazaar, the mall, the cafes and the holy cities for a hero's or a neighbour's meal, added to F.Props
// (props.js): glasses in the colour of the drink, ice in a cup, toast, buns, grilled chicken, flat bread with beans ...
// Every dish is one merged vertex-coloured mesh in real size, origin at its bottom centre.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const { disc, blob, box, dish } = F.Props.make;

  /** A tall glass of a drink: its colour, the colour of its top, and a straw if it is a cold one. */
  const glass = (drink, top, straw) => () => {
    const list = [
      disc(0.037, 0.03, 0.095, drink, [0, 0.05, 0]),
      disc(0.039, 0.039, 0.01, top, [0, 0.099, 0]),
      disc(0.03, 0.03, 0.006, "#e8e4da", [0, 0.003, 0]),
    ];
    if (straw) list.push(box(0.007, 0.1, 0.007, straw, [0.014, 0.12, 0], [0, 0, -0.2]));
    return list;
  };

  /** Two scoops in a paper cup with a wafer. */
  const scoops = (a, b) => () => [
    disc(0.05, 0.036, 0.06, "#f6d8e2", [0, 0.03, 0]),
    blob(0.036, a, [-0.018, 0.074, 0]),
    blob(0.034, b, [0.022, 0.078, 0.008]),
    box(0.03, 0.06, 0.006, "#d9a45a", [0.01, 0.105, -0.022], [0.2, 0, -0.25]),
  ];

  /** A bowl of shaved ice with syrup, corn and jelly. */
  const ice = (syrup, jelly) => () => [
    disc(0.075, 0.045, 0.045, "#dff0f4", [0, 0.022, 0]),
    blob(0.068, "#f7fbfd", [0, 0.05, 0], [1, 0.85, 1]),
    blob(0.05, syrup, [0.012, 0.075, 0.01], [1, 0.75, 1]),
    blob(0.012, jelly, [0.05, 0.06, 0.03]),
    blob(0.012, jelly, [-0.045, 0.062, 0.035]),
    blob(0.011, "#f6c945", [-0.03, 0.082, 0.03]),
    blob(0.011, "#f6c945", [0.03, 0.09, 0.035]),
  ];

  /** Two slices of toast on a plate, spread with `spread`. */
  const toast = (spread) => () =>
    dish(0.12, "#fbf7ee", "#f1efe6").concat([
      box(0.1, 0.014, 0.09, "#c98d47", [-0.02, 0.026, 0.01], [0, 0.25, 0]),
      box(0.086, 0.005, 0.076, spread, [-0.02, 0.035, 0.01], [0, 0.25, 0]),
      box(0.1, 0.014, 0.09, "#d79c54", [0.015, 0.045, -0.01], [0, -0.3, 0]),
    ]);

  /** A row of small golden pieces on a plate (fried banana, baklava, buns): size, colour, what lies on them. */
  const pieces = (hex, size, top) => () => {
    const list = dish(0.12, "#fbf7ee", "#f1efe6");
    [
      [-0.045, 0.03],
      [0.04, 0.035],
      [-0.01, -0.04],
    ].forEach(([x, z], i) => {
      // prettier-ignore
      list.push(blob(size, hex, [x, 0.032, z], [1.25, 0.6, 0.85]));
      if (top)
        list.push(blob(size * 0.45, top, [x + 0.004 * i, 0.032 + size * 0.5, z], [1, 0.4, 1]));
    });
    return list;
  };

  /** Square pieces cut from a tray: two colours, one on the other. */
  const squares = (low, high) => () => {
    const list = dish(0.11, "#fbf7ee", "#f1efe6");
    [
      [-0.035, 0.025, 0.2],
      [0.04, 0.02, -0.25],
      [0.002, -0.04, 0.05],
    ].forEach(([x, z, r]) => {
      // prettier-ignore
      list.push(box(0.05, 0.016, 0.044, low, [x, 0.028, z], [0, r, 0]));
      list.push(box(0.05, 0.012, 0.044, high, [x, 0.042, z], [0, r, 0]));
    });
    return list;
  };

  /** Grilled chicken in a red spice paste, a leaf and rice cakes beside it. */
  function chicken() {
    return dish(0.14, "#f7f4ea", "#eef3f0").concat([
      blob(0.05, "#b5522a", [-0.02, 0.04, 0.01], [1.25, 0.7, 0.9]),
      blob(0.026, "#a84a26", [0.05, 0.036, -0.02], [1.6, 0.75, 0.8]),
      disc(0.009, 0.009, 0.05, "#efe3cc", [0.1, 0.036, -0.035]),
      blob(0.028, "#7cb35a", [-0.08, 0.026, -0.05], [1.4, 0.3, 0.9]),
      box(0.032, 0.026, 0.032, "#f6f1e0", [0.02, 0.032, 0.075], [0, 0.4, 0]),
      box(0.032, 0.026, 0.032, "#f6f1e0", [-0.03, 0.032, 0.08], [0, -0.2, 0]),
    ]);
  }

  /** A big flat bread with a small bowl of beans. */
  function bread() {
    return dish(0.15, "#f7f4ea", "#eef3f0").concat([
      disc(0.105, 0.108, 0.014, "#d9a35a", [-0.015, 0.026, 0.01]),
      disc(0.08, 0.084, 0.01, "#e6b872", [-0.015, 0.036, 0.01]),
      disc(0.036, 0.028, 0.03, "#f1efe6", [0.075, 0.05, -0.05]),
      disc(0.031, 0.031, 0.004, "#8a4f2a", [0.075, 0.066, -0.05]),
    ]);
  }

  /** A burger: bun, leaf, patty, bun. */
  function burger() {
    return dish(0.11, "#fbf7ee", "#f1efe6").concat([
      disc(0.05, 0.046, 0.02, "#e0a35c", [0, 0.032, 0]),
      disc(0.052, 0.052, 0.014, "#7a4526", [0, 0.049, 0]),
      disc(0.058, 0.056, 0.006, "#7cb35a", [0, 0.059, 0]),
      blob(0.05, "#d9924a", [0, 0.064, 0], [1, 0.56, 1]),
    ]);
  }

  const G = {
    g_tebu: glass("#cdd77a", "#eef2c4", "#e2503a"),
    g_tea: glass("#a9581f", "#c97a3a", "#4a9a5a"),
    g_katira: glass("#f0e2bd", "#fbf6e6", "#e2503a"),
    g_rose: glass("#f28fb1", "#fbd3df", "#4aa3c7"),
    g_lime: glass("#d5e58a", "#f0f6d2", "#4a9a5a"),
    g_mint: glass("#a9803a", "#7fa04a"),
    g_coco: glass("#f4f6ee", "#dfe9d2", "#4a9a5a"),
    g_mango: glass("#f4b13a", "#fbd98a", "#e2503a"),
    g_melon: glass("#ee5a5a", "#f8a9a0", "#4a9a5a"),
    burger,
    wedges: pieces("#e9b745", 0.03),
    lekor: pieces("#a9713c", 0.034),
    g_choc: glass("#6b4226", "#c9a27a"),
    g_flower: glass("#d9a24a", "#f0c0d0"),
    ice_kacang: ice("#e2546a", "#4a9a5a"),
    ice_cendol: ice("#8a5a2c", "#5fae4a"),
    scoop_corn: scoops("#f6d368", "#fbe9a8"),
    scoop_choc: scoops("#7a4a2c", "#f3e3c8"),
    toast_kaya: toast("#7aa04a"),
    toast_egg: toast("#f6c945"),
    pisang: pieces("#d9983f", 0.034),
    bun: pieces("#d39a4e", 0.036, "#f7f1df"),
    tart: pieces("#e6b95c", 0.028, "#d98a24"),
    baklava: squares("#d49a45", "#8fae4a"),
    basbousa: squares("#e0a94e", "#f3dfae"),
    pandan: squares("#8cc05a", "#a9d678"),
    serimuka: squares("#f6f1e0", "#6fae4a"),
    chicken,
    bread,
  };

  F.Props.learn(G, {
    bz_murtabak: ["prata", "hand"],
    bz_kuih_raya: ["tart", "hand"],
    bz_kuih_tart: ["tart", "hand"],
    bz_air_tebu: ["g_tebu", "drink"],
    bz_ayam_percik: ["chicken", "hand"],
    bz_goreng_pisang: ["pisang", "hand"],
    bz_ais_kacang: ["ice_kacang", "spoon"],
    mall_roti_kaya: ["toast_kaya", "hand"],
    mall_teh_o: ["g_tea", "drink"],
    mall_kuih_talam: ["serimuka", "hand"],
    mall_cendol: ["ice_cendol", "spoon"],
    gl_satay_ayam: ["satay", "hand"],
    gl_satay_daging: ["satay", "hand"],
    gl_katira: ["g_katira", "drink"],
    gl_bandung: ["g_rose", "drink"],
    ps_ikan_bakar: ["rice", "spoon"],
    ps_otak: ["lekor", "hand"],
    ps_mee_rebus: ["bowl", "spoon"],
    ps_laksa: ["bowl", "spoon"],
    ps_lekor: ["lekor", "hand"],
    ps_epok: ["pisang", "hand"],
    ps_kelapa: ["g_coco", "drink"],
    ps_coconut_shake: ["g_coco", "drink"],
    de_burger: ["burger", "hand"],
    de_fries: ["wedges", "hand"],
    de_mango: ["g_mango", "drink"],
    de_melon: ["g_melon", "drink"],
    hz_tamees: ["bread", "hand"],
    hz_mabshoor: ["bread", "hand"],
    hz_qahwa: ["coffee", "drink"],
    hz_mint_tea: ["g_mint", "drink"],
    sh_nasi_padang: ["rice", "spoon"],
    sh_air_limau: ["g_lime", "drink"],
    sh_teh_tarik: ["cup", "drink"],
    sh_roti_bakar: ["toast_kaya", "hand"],
    sh_roti_kelapa: ["bun", "hand"],
    sh_kek_pandan: ["pandan", "hand"],
    sh_ais_krim_jagung: ["scoop_corn", "spoon"],
    sh_ais_krim_coklat: ["scoop_choc", "spoon"],
    sh_coklat_panas: ["g_choc", "drink"],
    sh_roti_telur: ["toast_egg", "hand"],
    sh_teh_bunga: ["g_flower", "drink"],
    sh_seri_muka: ["serimuka", "hand"],
    sh_dates: ["dates", "hand"],
    sh_baklava: ["baklava", "hand"],
    sh_basbousa: ["basbousa", "hand"],
    sh_bread: ["bread", "hand"],
  });
})((window.KQ = window.KQ || {}));
