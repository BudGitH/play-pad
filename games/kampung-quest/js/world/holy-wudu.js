/* ============================================================================
 * FILE: holy-wudu.js
 * PURPOSE: The ablution rows of the Haramain (KQ.WorldParts.HolyWudu): a men's and a women's row of
 *          taps over a marble wash counter, a floor drain grate and low stools, in the outer
 *          courtyard of Masjid al-Haram (south-west, outside the mataf) and of Masjid an-Nabawi (north
 *          of the portico). One data table feeds both the geometry and the water points the game
 *          reads (the `wudu_tap_N` men's and `wudu_tap_wN` women's interactables).
 * BUSINESS CONTEXT: hotfix "wudu has to be at a water area": every wudu starts at one of these taps.
 * DEPENDENCIES: holy-kit.js (solid), geo.js (batch keys), KQ.HOLY.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  /** Counter depth, the stand-off of the hero from the counter's edge, and the spout height. */
  const DEPTH = 0.9;
  const STAND = 0.8;
  const SPOUT_Y = 1.06;
  /**
   * Divider posts stand on the counter's lip (0.35 m off its edge), not out on the walking lane in
   * front of the taps: the walk graph runs there, and the posts must clear its nodes and edges by
   * >= 0.6 m (tests/kampung-quest-haramain-world.spec.mjs, "nobody stands in a wall").
   */
  const POST_OFFSET = 0.35;

  /**
   * The rows of a city. `edgeZ` is the counter's edge on the standing side, `dir` +1 when people
   * stand on the +z side of it (they face -z) and -1 for the -z side; taps are evenly spaced.
   * Madinah's women's row ends at x 599: the walk lane that runs north-south at x 600 (graph
   * nodes 105-106) must clear its counter by >= 0.6 m.
   */
  const ROWS = {
    makkah: [
      { side: "men", x0: -42, x1: -29, n: 4, edgeZ: 35.4, dir: 1 },
      { side: "women", x0: -42, x1: -29, n: 4, edgeZ: -35.4, dir: -1 },
    ],
    madinah: [
      { side: "men", x0: 571, x1: 585, n: 4, edgeZ: -35.2, dir: 1 },
      { side: "women", x0: 590, x1: 599, n: 4, edgeZ: -35.2, dir: 1 },
    ],
    taif: [
      { side: "men", x0: 1172, x1: 1184, n: 4, edgeZ: 15, dir: 1 },
      { side: "women", x0: 1172, x1: 1184, n: 4, edgeZ: 40, dir: -1 },
    ],
  };

  /** The standing spot, facing and spout of every tap of a row, in world coordinates. */
  function spotsOf(r) {
    const step = (r.x1 - r.x0) / r.n;
    const out = [];
    for (let i = 0; i < r.n; i += 1) {
      const x = r.x0 + step * (i + 0.5);
      out.push({
        x,
        z: r.edgeZ + r.dir * STAND,
        side: r.side,
        heading: r.dir > 0 ? Math.PI : 0,
        spout: { x, y: SPOUT_Y, z: r.edgeZ + r.dir * 0.12 },
      });
    }
    return out;
  }

  /** The water points of a city: men's taps first (ids wudu_tap_1..), then the women's (wudu_tap_w1..). */
  function points(city) {
    const out = [];
    ROWS[city].forEach(function (r) {
      spotsOf(r).forEach((s, i) =>
        out.push(Object.assign({ id: "wudu_tap_" + (r.side === "women" ? "w" : "") + (i + 1) }, s)),
      );
    });
    return out;
  }

  /** One row: counter, taps with spouts, drain grate, stools, and the solid pieces. */
  function row(c, r) {
    const B = c.B;
    const lo = Math.min(r.edgeZ, r.edgeZ - r.dir * DEPTH);
    const hi = Math.max(r.edgeZ, r.edgeZ - r.dir * DEPTH);
    B.aabb("wetTiles", r.x0, 0.1, lo, r.x1, 0.58, hi, 0xffffff);
    B.aabb("marble", r.x0 - 0.1, 0.58, lo - 0.05, r.x1 + 0.1, 0.64, hi + 0.05, 0xf0f0ea);
    K().solid(c.colliders, r.x0 - 0.1, lo - 0.05, r.x1 + 0.1, hi + 0.05, "counter");
    const gz = r.edgeZ + r.dir * 0.05;
    B.aabb(
      "dark",
      r.x0,
      0.1,
      Math.min(gz, gz + r.dir * 0.17),
      r.x1,
      0.13,
      Math.max(gz, gz + r.dir * 0.17),
      0x5d6466,
    );
    spotsOf(r).forEach(function (s, i) {
      B.cyl("chrome", s.x, 0.9, r.edgeZ - r.dir * 0.28, 0.035, 0.5, 8, 0xdfe3e8);
      B.box("chrome", s.x, SPOUT_Y + 0.07, r.edgeZ - r.dir * 0.08, 0.04, 0.04, 0.4, 0xdfe3e8);
      B.box("chrome", s.x, SPOUT_Y + 0.1, r.edgeZ - r.dir * 0.28, 0.12, 0.02, 0.02, 0xdfe3e8);
      if (i < r.n - 1) {
        const x = s.x + (r.x1 - r.x0) / r.n / 2;
        const z = r.edgeZ + r.dir * POST_OFFSET;
        B.cyl("paint", x, 0.405, z, 0.17, 0.05, 12, r.side === "women" ? 0x9a5a94 : 0x3d8f87);
        B.cyl("metal", x, 0.24, z, 0.12, 0.28, 8, 0xb9bec2); // the stool's foot rests on the floor (0.1)
        K().solid(c.colliders, x - 0.2, z - 0.2, x + 0.2, z + 0.2, "prop");
      }
    });
  }

  /** Build both rows of a city into the context (batch + colliders). */
  function build(c, city) {
    ROWS[city].forEach((r) => row(c, r));
  }

  P.HolyWudu = { build, points, ROWS, STAND };
})((window.KQ = window.KQ || {}));
