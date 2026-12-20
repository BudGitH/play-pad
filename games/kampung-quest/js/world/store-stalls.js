/* ============================================================================
 * FILE: store-stalls.js
 * PURPOSE: Fits out the hawker stalls and the tailor's stalls (KQ.WorldParts.StoreStalls). Each of the five
 *          halal hawker stalls gets its cooking line on the back counter (griddle and dough, rice cooker and
 *          roast chicken, soup pots and a wok, drinks jugs and ice, satay grill and skewers) with stacked
 *          bowls and trays; the Butik / Makkah / Madinah tailor gets a sewing machine table, fabric bolts, a
 *          mannequin in a baju and a measuring tape. Registers each store in KQ.Stores.
 * BUSINESS CONTEXT: "stores must be populated with actual furniture and people depending on the stalls".
 * DEPENDENCIES: store-kit.js, store-reg.js, hawker.js (stall boxes), tailor.js (shell).
 * HOW TO TEST: tests/kampung-quest-stores.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.StoreKit;
  const PI = Math.PI;
  const STAINLESS = 0xc8ccd0;

  /** The steel back counter every stall has (cabinet and a worktop), where the cooking happens. */
  function backCounter(B, x0, x1, z0) {
    B.aabb("metal", x0 + 0.25, 0.14, z0 + 0.25, x1 - 0.25, 0.92, z0 + 0.85, STAINLESS);
    B.aabb("metal", x0 + 0.22, 0.92, z0 + 0.22, x1 - 0.22, 0.96, z0 + 0.88, 0xe6e9ec);
  }

  /** Prata: a round griddle, trays of dough balls, a gas bottle, a stack of plates. */
  function prata(B, x, z) {
    B.cyl("dark", x - 0.8, 1.0, z, 0.5, 0.05, 20, 0x2a2a2a);
    B.cyl("beacon", x - 0.8, 0.975, z, 0.3, 0.03, 12, 0xff6a2a);
    for (let t = 0; t < 3; t += 1)
      B.aabb(
        "storePlastic",
        x + 0.35,
        0.96 + t * 0.09,
        z - 0.18,
        x + 1.0,
        1.04 + t * 0.09,
        z + 0.18,
        0xf4f1e8,
      );
    for (let i = 0; i < 6; i += 1)
      B.geo(
        "paint",
        K().sphere(),
        P.compose(
          x + 0.5 + (i % 3) * 0.2,
          1.3,
          z - 0.07 + Math.floor(i / 3) * 0.14,
          0,
          0.14,
          0.1,
          0.14,
        ),
        0xf3dfb0,
      );
    B.cyl("storePlastic", x - 1.75, 0.45, z - 0.1, 0.17, 0.6, 10, 0x2a7fc4);
    K().bowls(B, x + 1.4, 0.96, z, 6, 0.13);
  }

  /** Nasi lemak: a rice cooker, tubs of sambal and sides, roast chicken hung up, plates. */
  function nasi(B, x, z, x0) {
    B.cyl("storePlastic", x - 1.3, 1.18, z, 0.3, 0.44, 14, 0xf4f1e8);
    B.cyl("paint", x - 1.3, 1.42, z, 0.31, 0.06, 14, 0xe23b3b);
    [0xc8402e, 0x4f9d4f, 0xf2b13c, 0xf4f1e8, 0x8a5a2b].forEach((c, i) =>
      B.cyl("storePlastic", x - 0.55 + i * 0.3, 1.0, z - 0.05, 0.12, 0.1, 10, c),
    );
    K().hangingBirds(B, x0 + 0.4, x0 + 1.3, 1.9, z + 0.4, 3, 2.9); // 2.9 = the stall's soffit
    K().bowls(B, x + 1.5, 0.96, z, 5, 0.14);
    B.aabb("metal", x + 0.7, 0.96, z - 0.2, x + 1.2, 1.0, z + 0.2, 0xe6e9ec);
  }

  /** Mee soto: a soup pot and a wok on burners, noodle baskets, stacked bowls, condiment bottles. */
  function soto(B, x, z) {
    K().burner(B, x + 1.0, 0.96, z, { r: 0.28, h: 0.32 });
    K().burner(B, x - 1.0, 0.96, z, { r: 0.24, h: 0.14, color: 0x4a4a4a });
    B.cyl("metal", x - 1.0, 1.55, z + 0.3, 0.012, 0.5, 6, 0x6f757a);
    B.cyl("storePlastic", x - 0.15, 1.1, z, 0.16, 0.28, 10, 0xe9d9a8);
    K().bowls(B, x + 0.4, 0.96, z + 0.1, 7, 0.12, 0xf4f1e8);
    K().bottleRow(B, "x", x - 0.5, x + 0.1, 0.96, z - 0.1, {
      seed: 14,
      colors: [0xc8402e, 0x3a2a1a, 0x4f9d4f],
      h: 0.22,
      r: 0.04,
    });
  }

  /** Drinks and kuih: big jugs, an ice tub, stacked cups, a tray of coloured kuih in the glass case. */
  function drinks(B, x, z, z0) {
    [0xd9822b, 0x7a4a2a, 0xe8749a, 0x4f9d4f].forEach((c, i) => {
      B.cyl("storePlastic", x - 1.3 + i * 0.3, 1.14, z, 0.11, 0.38, 10, c);
      B.cyl("metal", x - 1.3 + i * 0.3, 1.36, z, 0.12, 0.05, 10, 0xe0e3e6);
    });
    B.cyl("storePlastic", x + 0.25, 1.12, z + 0.1, 0.24, 0.34, 12, 0xf4f1e8);
    B.cyl("glass", x + 0.25, 1.3, z + 0.1, 0.2, 0.04, 12, 0xcfe9ff);
    for (let n = 0; n < 3; n += 1) K().bowls(B, x - 0.1 + n * 0.17, 0.96, z - 0.3, 4, 0.06);
    const k = [0xf2b13c, 0x2f9e5b, 0xe8749a, 0x8e4ac8, 0xf4f1e8, 0xd9822b];
    for (let i = 0; i < 12; i += 1)
      B.box(
        "paint",
        x - 1.35 + (i % 6) * 0.22,
        1.02 + Math.floor(i / 6) * 0.1,
        z0 + 3.2 - Math.floor(i / 6) * 0.15,
        0.16,
        0.07,
        0.12,
        k[i % 6],
      );
  }

  /** Satay: a tray of raw skewers, charcoal, ketupat hanging up, sauce bowls. */
  function satay(B, x, z, x0) {
    B.aabb("storePlastic", x + 1.0, 0.96, z - 0.2, x + 1.5, 1.01, z + 0.2, 0xf4f1e8);
    for (let i = 0; i < 6; i += 1)
      B.box("paint", x + 1.05 + i * 0.07, 1.04, z, 0.04, 0.05, 0.34, 0xe8a0a0);
    B.cyl("dark", x - 1.3, 0.98, z + 0.1, 0.14, 0.06, 10, 0x1a1a1a);
    for (let i = 0; i < 4; i += 1) {
      B.box("leaf", x0 + 0.45 + i * 0.28, 2.2, z + 0.5, 0.14, 0.14, 0.06, 0x4f9d4f, [0, 0, PI / 4]);
      B.box("metal", x0 + 0.45 + i * 0.28, 2.36, z + 0.5, 0.01, 0.18, 0.01, 0xd8d0b8); // the string it hangs by
    }
    B.box("metal", x0 + 0.9, 2.45, z + 0.5, 1.2, 0.02, 0.02, 0x8e959b);
    [0.3, 1.5].forEach((o) => B.box("metal", x0 + o, 2.68, z + 0.5, 0.02, 0.46, 0.02, 0x8e959b)); // hung from the soffit
    [0, 1].forEach((i) =>
      B.cyl("storePlastic", x - 0.9 + i * 0.3, 1.0, z - 0.05, 0.1, 0.08, 10, 0x8a5a2b),
    );
  }

  const BY_ID = {
    stall_prata: { fit: (B, x, z) => prata(B, x - 0.3, z), x: -0.3, pose: ["flip"], role: "cook" },
    stall_nasi_lemak: {
      fit: (B, x, z, x0) => nasi(B, x, z, x0),
      x: 0.1,
      pose: ["serve", "stack"],
      role: "cook",
      prop: "tray",
    },
    stall_mee_soto: {
      fit: (B, x, z) => soto(B, x, z),
      x: 0,
      pose: ["wok", "stir"],
      role: "cook",
      prop: "pan",
    },
    stall_drinks: {
      fit: (B, x, z, x0, z0) => drinks(B, x, z, z0),
      x: -0.8,
      pose: ["pour", "serve"],
      role: "drinks",
    },
    stall_satay: { fit: (B, x, z, x0) => satay(B, x, z, x0), x: 0.3, pose: ["fan"], role: "cook" },
  };

  /**
   * Dress every hawker stall behind its counter and register it; called by hawker.js after the stall boxes.
   * @param {Array} list the layout's stalls, `x0` the first stall's left edge, `w` one stall's width, `z0` the back wall.
   */
  function hawker(B, list, x0, w, z0) {
    list.forEach((stl, i) => {
      const sx0 = x0 + i * w;
      const xc = sx0 + w / 2;
      const spec = BY_ID[stl.id];
      if (!spec) return;
      backCounter(B, sx0, sx0 + w, z0);
      K().platform(B, sx0 + 0.2, sx0 + w - 0.2, z0 + 0.9, z0 + 2.8, 0.14, 0.6);
      spec.fit(B, xc, z0 + 0.55, sx0, z0);
      B.aabb("metal", sx0 + 0.3, 1.5, z0 + 0.22, sx0 + w - 0.3, 1.54, z0 + 0.5, 0xe6e9ec);
      const st = KQ.Stores.add({
        id: stl.id,
        type: "stall",
        region: "kampung",
        name: stl.text,
        rect: { x0: sx0, x1: sx0 + w, z0, z1: z0 + 3.6 },
        door: { x: xc, z: z0 + 3.6 + 0.9 },
        hours: KQ.Stores.HOURS.long,
        shutter: { x0: sx0 + 0.2, x1: sx0 + w - 0.2, z: z0 + 3.6 + 0.04, y1: 2.75 },
      });
      st.piece("cooker", sx0 + 0.3, sx0 + w - 0.3, z0 + 0.2, z0 + 1.0)
        .piece("counter", sx0 + 0.15, sx0 + w - 0.15, z0 + 2.9, z0 + 3.55)
        .piece("stock", sx0 + 0.3, sx0 + w - 0.3, z0 + 0.2, z0 + 3.55);
      st.worker({
        x: xc + spec.x,
        z: z0 + 2.15,
        heading: 0,
        lift: 0.46,
        role: spec.role,
        poses: spec.pose,
        prop: spec.prop,
        every: 9,
      });
    });
  }

  /** The tailor's sewing table (machine, spools, cloth), a stool, a mannequin in a baju kurung and a measuring tape. */
  function tailorDress(B, ctx, s, region) {
    const T = K();
    const stall = { x: s.x, z: s.z, face: s.face };
    const L = (...a) => T.localBox(B, stall, ...a);
    T.platform(
      B,
      s.x + (s.face > 0 ? -1.55 : -1.15),
      s.x + (s.face > 0 ? 1.15 : 1.55),
      Math.min(s.z - s.face * 0.98, s.z - s.face * 2.15),
      Math.max(s.z - s.face * 0.98, s.z - s.face * 2.15),
      0.05,
      0.5,
    );
    L("wood", 1.3, 2.7, 1.0, 1.6, 0.1, 0.78, 0x9a6a3e);
    L("paint", 1.25, 2.75, 0.95, 1.65, 0.78, 0.82, 0xf3e6c8);
    L("dark", 1.5, 2.0, 1.15, 1.45, 0.82, 1.1, 0x2a2e33);
    L("chrome", 1.85, 1.95, 1.2, 1.3, 1.1, 1.22, 0xffffff);
    [0xe23b3b, 0x2a7fc4, 0xf2b13c].forEach((c, i) =>
      L("storePlastic", 2.25 + i * 0.12, 2.33 + i * 0.12, 1.2, 1.3, 0.82, 0.92, c),
    );
    L("storePlastic", 1.35, 1.8, 1.45, 1.58, 0.82, 0.86, 0x2f8f5b);
    const sq = T.localAt(stall, 2.0, 1.95);
    T.seat(B, sq.x, sq.z, 0.5, 0.4, 0x1f7a7a);
    [0xd8403a, 0x2f8f5b, 0x1d4fc6, 0xe8a21a, 0x7a4fc2, 0xf4f1e8].forEach((c, i) => {
      const p = T.localAt(stall, -2.78 + (i % 2) * 0.22, 1.2 + Math.floor(i / 2) * 0.42);
      [0.1, 0.565, 1.115].forEach((y) => T.bolt(B, p.x, y, p.z, 0.09, 0.4, c));
    });
    L("wood", -2.9, -2.84, 1.05, 2.1, 0.1, 1.75, 0xb98a55);
    [0.55, 1.1, 1.65].forEach((y) =>
      L("wood", -2.9, -2.45, 1.05, 2.1, y - 0.015, y + 0.015, 0x9a6a3e),
    );
    const mq = T.localAt(stall, -1.9, 1.75);
    T.mannequin(B, mq.x, mq.z, 0x14958a, 0xe8d2b4);
    tailorDressMore(B, ctx, s, region);
  }

  /** tailorDress, second half. */
  function tailorDressMore(B, ctx, s, region) {
    const T = K();
    const stall = { x: s.x, z: s.z, face: s.face };
    const L = (...a) => T.localBox(B, stall, ...a);
    const sq = T.localAt(stall, 2.0, 1.95);
    for (let i = 0; i < 12; i += 1)
      L(
        "paint",
        -2.4 + i * 0.14,
        -2.28 + i * 0.14,
        0.22,
        0.26,
        1.06,
        1.065,
        i % 2 ? 0xf2d230 : 0x111111,
      );
    const fx = T.localAt(stall, -0.3, 1.5);
    const sx = T.localAt(stall, 2.0, 1.45);
    const id = region === "kampung" ? "tailor" : "tailor_" + region;
    tailorDressMoreMore(B, ctx, s, region);
  }

  /** tailorDressMore, second half. */
  function tailorDressMoreMore(B, ctx, s, region) {
    const T = K();
    const stall = { x: s.x, z: s.z, face: s.face };
    const sq = T.localAt(stall, 2.0, 1.95);
    const fx = T.localAt(stall, -0.3, 1.5);
    const id = region === "kampung" ? "tailor" : "tailor_" + region;
    const st = KQ.Stores.add({
      id,
      type: "tailor",
      region,
      name: "Tailor",
      rect: {
        x0: s.x - 3.1,
        x1: s.x + 3.1,
        z0: Math.min(s.z, s.z - s.face * 3.0),
        z1: Math.max(s.z, s.z - s.face * 3.0),
      },
      door: { x: s.x, z: s.z + s.face * 1.3 },
      hours: KQ.Stores.HOURS.day,
      shutter: stallShutter(s, 3.1),
    });
    tailorDressMoreMoreMore(B, ctx, s, region, st);
  }

  /** tailorDressMoreMore, second half. */
  function tailorDressMoreMoreMore(B, ctx, s, region, st) {
    const T = K();
    const stall = { x: s.x, z: s.z, face: s.face };
    const sq = T.localAt(stall, 2.0, 1.95);
    const fx = T.localAt(stall, -0.3, 1.5);
    const heading = s.face > 0 ? 0 : PI;
    const bounds = (u0, u1, v0, v1) => [s.x + u0, s.x + u1, s.z - s.face * v0, s.z - s.face * v1];
    st.piece("sewing", ...bounds(1.25, 2.75, 0.95, 1.65))
      .piece("bolts", ...bounds(-2.9, -2.45, 1.05, 2.1))
      .piece("mannequin", ...bounds(-2.1, -1.7, 1.55, 1.95))
      .piece("counter", ...bounds(-2.6, 2.6, 0.25, 0.95));
    st.worker({
      x: fx.x,
      z: fx.z,
      heading,
      lift: 0.5,
      role: "tailor",
      poses: ["serve", "cashier", "stack"],
      every: 10,
    });
    st.worker({ x: sq.x, z: sq.z, heading, role: "tailor", poses: ["sew"], sit: true, y: 0.5 });
    const g1 = T.localAt(stall, -1.7, -1.1);
    const g2 = T.localAt(stall, 1.6, -1.1);
    st.guest({ x: g1.x, z: g1.z, heading: heading + PI, poses: ["browse"], p: 0.7 });
    st.guest({ x: g2.x, z: g2.z, heading: heading + PI, poses: ["browse", "wait"], p: 0.5 });
  }

  /** The shutter that closes a stall's front (a canopy-high roller). */
  function stallShutter(s, hw) {
    return { x0: s.x - hw, x1: s.x + hw, z: s.z, y1: 2.65 };
  }

  P.StoreStalls = { hawker, tailorDress, stallShutter };
})((window.KQ = window.KQ || {}));
