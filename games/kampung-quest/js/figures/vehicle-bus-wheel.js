/* ============================================================================
 * FILE: vehicle-bus-wheel.js
 * PURPOSE: Kampung Quest — the bus's wheels (F.BusWheel), built like a real 22.5-inch city-bus wheel at the
 *          bus's own scale (about 1.0 m across): a black tyre moulded as a lathe (bulging sidewalls, rounded
 *          shoulders, a ribbed tread with two grooves), a silver steel rim whose face is recessed round a raised
 *          hub cap, ten lug nuts on a bolt circle, and, on the rear axle, a second (dual) tyre behind each outer
 *            F.BusWheel.single(r, s)        one wheel, its show face toward side s (+1 left, -1 right), centred x 0
 *            F.BusWheel.axle(r, track, gap) the rear axle: dual wheels at +-track, the inner tyre `gap` inboard,
 *                                           and the axle tube between them, as ONE mesh (one draw call)
 *          The wheel is centred on its axle (the origin) and spins about x.
 * BUSINESS CONTEXT: owner's hotfix, "Buses look like crap. The wheels are not correct" (flat car alloys on a
 *   bus, half hidden behind the arch walls).
 * DEPENDENCIES: KQ.Figures.VehicleParts (latheX, drum, paint, tag), KQ.Figures.Geo.merge; THREE.
 * HOW TO TEST: npx playwright test tests/kampung-quest-walkable.spec.mjs tests/kampung-quest-bus.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const P = () => F.VehicleParts;
  const PI = Math.PI;
  const TYRE = "#17181b";
  const RIM = "#d4d8dd";
  const DISC = "#9fa5ad";
  const DARK = "#2a2c31";
  /** Tyre width (m) and the radius it is drawn for (the shape below is in fractions of both). */
  const WIDTH = 0.28;
  const REF_R = 0.5;
  /**
   * Half a tyre's outline from the bead to the tread's middle, as [fraction of the radius, fraction of the half
   * width]: the bead, a bulging sidewall, a rounded shoulder, then a rib, two grooves and the centre rib.
   */
  const TYRE_HALF = [
    [0.6, -0.85],
    [0.64, -0.97],
    [0.74, -1.02],
    [0.86, -0.99],
    [0.95, -0.9],
    [0.985, -0.75],
    [1.0, -0.62],
    [1.0, -0.52],
    [0.972, -0.47],
    [0.972, -0.32],
    [1.0, -0.27],
    [1.0, -0.1],
  ];
  /**
   * The rim's face seen from outside, from the outer edge to the middle, as [radius, depth] for a 0.5 m tyre:
   * a flange, a step down to the recessed disc, a bolt plateau, a raised hub cap. Depth is out from the axle.
   */
  const RIM_LIP = [
    [0.3, 0.128],
    [0.292, 0.137],
    [0.275, 0.118],
    [0.255, 0.088],
  ];
  const RIM_DISC = [
    [0.255, 0.088],
    [0.2, 0.074],
    [0.15, 0.078],
    [0.118, 0.072],
  ];
  const HUB_CAP = [
    [0.118, 0.072],
    [0.114, 0.098],
    [0.088, 0.106],
    [0, 0.106],
  ];

  /** The inner dual tyre is only seen edge-on through the gap: a plainer outline. */
  const TYRE_PLAIN = [
    [0.6, -0.85],
    [0.76, -1.02],
    [0.96, -0.9],
    [1.0, -0.6],
    [1.0, -0.1],
  ];

  /** The tyre: a half outline mirrored into a closed lathe about x, centred on x. */
  function tyre(r, x, half) {
    const h = WIDTH / 2;
    const prof = half || TYRE_HALF;
    const pairs = [];
    prof.forEach((p) => pairs.push(p[0] * r, p[1] * h));
    for (let i = prof.length - 1; i >= 0; i -= 1) pairs.push(prof[i][0] * r, -prof[i][1] * h);
    return P().latheX(pairs, 36, TYRE, 4).translate(x, 0, 0);
  }

  /** A lathe for the face toward side s: outer-to-middle for +x (normals out), middle-to-outer for -x. */
  function face(points, k, s, hex, cls) {
    const list = points.map((p) => [p[0] * k, s * p[1] * k]);
    if (s < 0) list.reverse();
    const pairs = [];
    list.forEach((p) => pairs.push(p[0], p[1]));
    return P().latheX(pairs, 26, hex, cls);
  }

  /** Ten (fewer on the low tier) lug nuts on a bolt circle, standing out of the disc toward side s. */
  function lugNuts(k, s) {
    const out = [];
    const n = Math.max(5, Math.round(10 * P().detail()));
    for (let i = 0; i < n; i += 1) {
      const a = (i * 2 * PI) / n;
      const at = [s * 0.086 * k, 0.15 * k * Math.sin(a), 0.15 * k * Math.cos(a)];
      out.push(P().tag(P().drum("x", 0.017 * k, 0.03 * k, at, "#565a62", 6), 3));
    }
    return out;
  }

  /** The tyre's inner barrel, buried behind the rim's face but closing the gap between the beads. */
  function barrel(k, x) {
    return P().tag(P().drum("x", 0.25 * k, WIDTH * 0.36, [x, 0, 0], DARK, 14), 1);
  }

  /** The parts of one wheel centred on x, the show face toward side s. */
  function parts(r, s, x) {
    const k = r / REF_R;
    const g = [
      tyre(r, 0),
      barrel(k, 0),
      face(RIM_LIP, k, s, RIM, 1),
      face(RIM_DISC, k, s, DISC, 1),
      face(HUB_CAP, k, s, "#e4e7ea", 3),
    ].concat(lugNuts(k, s));
    return g.map((m) => m.translate(x, 0, 0));
  }

  /** One wheel with its show face toward side s (+1 left, -1 right), centred on x 0. */
  function single(r, s) {
    return F.Geo.merge(parts(r, s || 1, 0));
  }

  /** The rear axle: a dual wheel on each side (outer rim and tyre, an inner tyre `gap` inboard) and the tube. */
  function axle(r, track, gap) {
    const k = r / REF_R;
    const g = [];
    [-1, 1].forEach(function (s) {
      g.push(...parts(r, s, s * track));
      g.push(tyre(r, s * (track - gap), TYRE_PLAIN), barrel(k, s * (track - gap)));
    });
    g.push(P().tag(P().drum("x", 0.07 * k, track * 2 - gap, [0, 0, 0], DARK, 8), 1));
    g.push(P().tag(P().drum("x", 0.17 * k, 0.34 * k, [0, 0, 0], "#3a3d44", 10), 1));
    return F.Geo.merge(g);
  }

  F.BusWheel = { single, axle, WIDTH };
})((window.KQ = window.KQ || {}));
