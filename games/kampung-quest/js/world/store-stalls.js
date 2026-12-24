/* ============================================================================
 * FILE: store-stalls.js
 * PURPOSE: Fits out the hawker stalls and the tailor's stalls (KQ.WorldParts.StoreStalls). Each of the five
 *          halal hawker stalls gets a kitchen of modelled cooking stations (cook.js) on its front and back counters,
 *          a hood, a wall of pans and jars, and a counter the crowd is served at; the Butik / Makkah / Madinah tailor gets a sewing machine table, fabric bolts, a
 *          mannequin in a baju and a measuring tape. Registers each store in KQ.Stores.
 * BUSINESS CONTEXT: "stores must be populated with actual furniture and people depending on the stalls".
 * DEPENDENCIES: store-kit.js, store-reg.js, cook.js, hawker.js (stall boxes), tailor.js (shell).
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

  /**
   * What each stall sells (cook.js TRADES) and what stands along its back wall behind the cook: [station, place].
   * `uniform` is the colour of the stall-holder's top and cap.
   */
  const LINES = {
    stall_prata: { trade: "prata", back: [["cook_soup", -0.9], ["cook_prep", 0.75]], uniform: "#e8742c" }, // prettier-ignore
    stall_nasi_lemak: { trade: "lemak", back: [["cook_fry", -0.9], ["cook_prep", 0.85]], uniform: "#2f8f5b" }, // prettier-ignore
    stall_mee_soto: { trade: "soto", back: [["cook_steamer", -1.1], ["cook_prep", 0.45]], uniform: "#d8362b" }, // prettier-ignore
    stall_drinks: { trade: "drinks", back: [["cook_steamer", -1.1], ["cook_prep", 0.3]], uniform: "#2a7fc4" }, // prettier-ignore
    stall_satay: { trade: "satay", back: [["cook_rice", -0.95], ["cook_prep", 0.7]], uniform: "#7a4fc2" }, // prettier-ignore
  };

  /** Behind the cook: the steel back counter and its cooking line, an extractor hood, the kitchen wall, a gas bottle. */
  function kitchen(B, ctx, xc, z0, line, store) {
    const back = z0 + 0.55;
    backCounter(B, xc - 2.4, xc + 2.4, z0);
    line.back.forEach(([name, u]) =>
      P.Cook.station(B, ctx, name, xc + u, 0.96, back, PI, { store }),
    );
    P.Env.put(B, "cook_hood", xc - 1.0, 2.12, z0 + 0.6, PI, { s: [0.8, 0.78, 0.9] });
    P.Env.put(B, "cook_rack", xc, 1.02, z0 + 0.2, 0);
    P.Env.put(B, "cook_gas", xc - 2.0, 0.14, z0 + 1.15, 0);
  }

  /**
   * Fit out every hawker stall and register it; called by hawker.js after the stall boxes.
   * @param {Array} list the layout's stalls, `x0` the first stall's left edge, `w` one stall's width, `z0` the back wall.
   */
  function hawker(B, ctx, list, x0, w, z0) {
    list.forEach((stl, i) => {
      const line = LINES[stl.id];
      if (!line) return;
      const sx0 = x0 + i * w;
      const xc = sx0 + w / 2;
      const z1 = z0 + 3.6;
      KQ.Stores.add({
        id: stl.id,
        type: "stall",
        region: "kampung",
        name: stl.text,
        rect: { x0: sx0, x1: sx0 + w, z0, z1 },
        door: { x: xc, z: z1 + 0.9 },
        hours: KQ.Stores.HOURS.long,
        shutter: { x0: sx0 + 0.2, x1: sx0 + w - 0.2, z: z1 + 0.04, y1: 2.75 },
      })
        .piece("cooker", sx0 + 0.3, sx0 + w - 0.3, z0 + 0.2, z0 + 1.0)
        .piece("counter", sx0 + 0.15, sx0 + w - 0.15, z0 + 2.9, z0 + 3.55)
        .piece("stock", sx0 + 0.3, sx0 + w - 0.3, z0 + 0.2, z0 + 3.55);
      kitchen(B, ctx, xc, z0, line, stl.id);
      P.Cook.counter(B, ctx, {
        id: stl.id,
        region: "kampung",
        trade: line.trade,
        x: xc,
        z: z1,
        s: 1,
        top: 1.0,
        depth: 0.75,
        floor: 0.14,
        store: stl.id,
        uniform: line.uniform,
        duo: true, // one cooks, one serves
        line: "side", // the queue runs along the counter: the tables are close
      });
    });
  }

  /** The tailor's sewing table (machine, spools, cloth), a stool, a mannequin in a baju kurung and a measuring tape. */
  function tailorDress(B, ctx, s, region) {
    const T = K();
    const stall = { x: s.x, z: s.z, face: s.face };
    const L = (...a) => T.localBox(B, stall, ...a);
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
    tailorDressMoreMore(B, ctx, s, region);
  }

  /** tailorDressMore, second half. */
  function tailorDressMoreMore(B, ctx, s, region) {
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
