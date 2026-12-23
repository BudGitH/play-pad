/* ============================================================================
 * FILE: dani-trims.js
 * PURPOSE: Second colours on Dani's plain clothes: the shiny bands on a firefighter's sleeves and legs, the rings of a
 *          space suit, the check of a kain pelikat. A piece is cut into slices and the slices are coloured.
 * BUSINESS CONTEXT: features/kampung-quest-wardrobe-variety/requirements.md (AC-1, AC-5): his torso has a printed
 *   picture, his sleeves, trousers and skirts are plain vertex colours, so a band there is a slice of the same cloth:
 *   it cannot float or clip, and the outfit stays one draw.
 * HOW IT WORKS: F.daniTrim(piece, look) takes a piece { cloth, hex, part } and returns the pieces it becomes. The slices
 *   share the cloth's points and normals, so no edge shows.
 * DEPENDENCIES: dani-cloth.js (clip). Classic script. Used by dani-wear.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const C = F.Cloth;

  /** Along what a part is measured: a sleeve by its distance from the middle, the rest by height (m, T-pose). */
  const ALONG = {
    sleeve: (q) => Math.abs(q.p[0]),
    leg: (q) => q.p[1],
    wrap: (q) => q.p[1],
  };

  /** Bands by print style and part: [from, to, colour of the print spec]. None at the knee (0.2 to 0.3 m), where cloth stretches. */
  const BANDS = {
    fire: {
      sleeve: [[0.245, 0.272, "accent"]],
      leg: [[0.13, 0.162, "accent"]],
    },
    space: {
      sleeve: [
        [0.2, 0.216, "accent"],
        [0.308, 0.34, "accent"],
      ],
      leg: [
        [0.05, 0.085, "accent"],
        [0.315, 0.333, "accent"],
      ],
    },
    pelikat: {
      wrap: [0.13, 0.33, 0.42].map((y) => [y, y + 0.012, "check"]),
    },
  };

  /** Lines down a sarong: this many planes through its middle (two lines each), half as wide as this (m). */
  const LINES = { n: 3, half: 0.007, z: 0.03 };

  /** The planes as fields: how far (m) a point is from each. */
  const PLANES = Array.from({ length: LINES.n }, function (_, i) {
    const a = ((i + 0.5) / LINES.n) * Math.PI;
    return (q) => q.p[0] * Math.cos(a) - (q.p[2] - LINES.z) * Math.sin(a);
  });

  /**
   * Colour the slice of a cloth where from <= field <= to. It is cut edge by edge: one cut at "distance from the
   * middle" would miss a slice that is thinner than a triangle.
   */
  function slice(pieces, field, from, to, hex) {
    const out = [];
    const add = (p, cloth, more) =>
      cloth.t.length && out.push(Object.assign({}, p, { cloth }, more));
    pieces.forEach(function (p) {
      if (p.done) return out.push(p);
      const above = C.clip(p.cloth, (q) => field(q) - from);
      add(
        p,
        C.clip(p.cloth, (q) => from - field(q)),
      );
      add(
        p,
        C.clip(above, (q) => to - field(q)),
        { hex, done: true },
      );
      return add(
        p,
        C.clip(above, (q) => field(q) - to),
      );
    });
    return out;
  }

  /**
   * A piece in the colours of its look.
   * @param {object} piece { cloth, hex, part }
   * @param {object} look the outfit spec (its `print`)
   * @returns {object[]} the piece, or its slices
   */
  F.daniTrim = function (piece, look) {
    const print = look.print || {};
    const bands = (BANDS[print.style] || {})[piece.part];
    if (!bands) return [piece];
    const at = ALONG[piece.part];
    let out = [piece];
    bands.forEach(([from, to, key]) => (out = slice(out, at, from, to, print[key])));
    if (piece.part === "wrap")
      PLANES.forEach((f) => (out = slice(out, f, -LINES.half, LINES.half, print.check)));
    return out;
  };
})((window.KQ = window.KQ || {}));
