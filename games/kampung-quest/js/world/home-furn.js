/* ============================================================================
 * FILE: home-furn.js
 * PURPOSE: The soft and simple pieces of the hero's home that are built in code (KQ.WorldParts.HomeFurn): the bedding (mattress,
 *          pillows, the made-up duvet that is hidden while he sleeps) and a cabinet. All other furniture is modelled
 *          in Blender (env-data-home.js) and placed by home-place.js.
 * BUSINESS CONTEXT: PLAY-016 H3, PLAY-037 H2 (furnished rooms, both cities).
 * DEPENDENCIES: home-soft.js; the builder K of home-kit.js is handed in.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const F = (P.HomeFurn = {});
  const S = P.HomeSoft;

  /** The mattress, draped duvet with its folded-back roll, and two plump pillows. */
  function bedding(K, x0, z, o) {
    const w = 1.15;
    const len = 2.0;
    const z0 = z - w / 2;
    const z1 = z + w / 2;
    S.rbox(
      K,
      "paint",
      [x0 + 0.03, 0.38, z0 + 0.02, x0 + len - 0.02, 0.57, z1 - 0.02],
      0.08,
      o.sheet,
      { floor: 0.2 },
    );
    const M = Object.assign({}, K, { B: madeBatch(K) }); // the made-up bed: hidden while the hero sleeps
    S.cover(
      M,
      "paint",
      [x0 + 0.62, 0.6, z0 - 0.03, x0 + len + 0.02, 0, z1 + 0.03],
      0.17,
      o.cover || 0x3f7fb5,
    );
    S.bolster(M, "paint", [x0 + 0.66, 0.665, z], w + 0.02, 0.055, o.cover2 || 0xf3c85a, "z");
    S.pillowAt(K, "paint", [x0 + 0.24, 0.62, z], [0.42, 0.1, 0.46], o.pillow);
    S.pillowAt(K, "paint", [x0 + 0.1, 0.8, z + 0.4], [0.16, 0.42, 0.34], o.pillow);
  }

  /** The batch for what is hidden while sleeping (the made-up duvet and its roll); built by the world's home.js. */
  function madeBatch(K) {
    K.made = K.made || new P.Batch(P.Materials.UV_SCALES, null);
    return K.made;
  }

  F.bedding = bedding;

  /** A rounded low cabinet / sideboard (x0..x1, z0..z1, height h) on short feet, with a seam and two pulls. */
  F.cabinet = function (K, x0, z0, x1, z1, h, color) {
    S.rbox(K, "wood", [x0, 0.06, z0, x1, h, z1], 0.03, color);
    const alongZ = z1 - z0 > x1 - x0;
    const hy = h * 0.6;
    [-0.12, 0.12].forEach((d) => {
      const at = alongZ ? [x1 + 0.01, hy, (z0 + z1) / 2 + d] : [(x0 + x1) / 2 + d, hy, z1 + 0.01];
      S.bolster(K, "chrome", at, 0.1, 0.01, 0xdddddd, alongZ ? "z" : "x");
    });
    [x0 + 0.05, x1 - 0.05].forEach((xa) =>
      [z0 + 0.05, z1 - 0.05].forEach((za) => S.leg(K, "wood", xa, za, 0, 0.08, 0.02, 0.026, color)),
    );
    S.shade(K, x0, z0, x1, z1);
  };
})((window.KQ = window.KQ || {}));
