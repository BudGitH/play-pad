/* ============================================================================
 * FILE: gait-dani.js
 * PURPOSE: Dani's own run and his seat on a bicycle: the two moves where short legs with real ankles need more
 *          than the shared humanoid stride. The run is keyed like an animator's sheet (strike, mid-stance,
 *          toe-off, heel kick, high knee) with bent, pumping arms and a forward lean.
 * BUSINESS CONTEXT: features/kampung-quest-dani-default/requirements.md (AC-2, AC-6).
 * HOW IT WORKS: each joint has a small table of [phase, angle]; a closed spline runs through it. The body's
 *   height is not guessed: it is what puts the standing sole on the ground, and an arc between toe-off and
 *   the next strike. Angles are figure x-rotations: a negative hip is forward, a positive ankle points the toes.
 * DEPENDENCIES: dani-body-data.js (sole outline). Called by poses.js (run) and crowd-poses.js (pedal). Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const TAU = Math.PI * 2;
  /** Share of the cycle one foot is on the ground; the rest of each half cycle is flight. */
  const STANCE = 0.34;
  /** How high he flies between two steps (figure units). */
  const FLIGHT = 0.03;
  /** The hips tip forward a little with the lean (rad). */
  const HIPS_TIP = 0.06;
  // one leg, phase 0 = the foot strikes the ground in front of him
  const HIP = [
    [0, -0.62],
    [0.15, -0.12],
    [0.34, 0.5],
    [0.48, 0.32],
    [0.66, -0.45],
    [0.82, -0.98],
  ];
  const KNEE = [
    [0, 0.3],
    [0.15, 0.48],
    [0.34, 0.24],
    [0.48, 1.3],
    [0.64, 1.75],
    [0.82, 1.2],
  ];
  const ANKLE = [
    [0, 0.2],
    [0.15, -0.4],
    [0.34, 0.12],
    [0.48, 0.45],
    [0.66, 0.2],
    [0.82, 0.02],
  ];

  /** The value of a closed table at phase q (0..1), eased through its keys (monotone cubic, no overshoot). */
  function curve(keys, q) {
    const n = keys.length;
    const at = (i) => {
      const k = keys[((i % n) + n) % n];
      return [k[0] + Math.floor(i / n), k[1]];
    };
    let i = n - 1;
    while (i > 0 && keys[i][0] > q) i -= 1;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const slope = (p, r) => (r[1] - p[1]) / (r[0] - p[0]);
    const tangent = (p, r, s) => {
      const [l, m] = [slope(p, r), slope(r, s)];
      return l * m <= 0 ? 0 : (2 * l * m) / (l + m);
    };
    const h = c[0] - b[0];
    const t = (q - b[0]) / h;
    const [m0, m1] = [tangent(a, b, c) * h, tangent(b, c, d) * h];
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * b[1] +
      (t3 - 2 * t2 + t) * m0 +
      (3 * t2 - 2 * t3) * c[1] +
      (t3 - t2) * m1
    );
  }

  /** Share of the full stride he takes in a robe or a tunic, so the knees stay inside the cloth. */
  const ROBE_STRIDE = 0.62;

  /** One leg's three joints at its own phase. */
  function legAt(q, d) {
    const f = q - Math.floor(q);
    const k = d.longSkirt ? ROBE_STRIDE : 1;
    return { hip: curve(HIP, f) * k, knee: curve(KNEE, f) * k, ankle: curve(ANKLE, f) * k };
  }

  /** How far the lowest point of a leg's sole is below the hip joint (figure units, positive). */
  function reachDown(d, leg) {
    const D = F.DaniBodyData;
    const foot = D.joints.footL;
    const k = 1 / d.scale;
    const a = HIPS_TIP + leg.hip;
    const b = a + leg.knee;
    const c = b + leg.ankle;
    const ankleDrop = (D.joints.kneeL[1] - foot[1]) * k;
    const top = d.thigh * Math.cos(a) + ankleDrop * Math.cos(b);
    return D.sole.reduce(function (low, p) {
      const up = (p[1] + D.ground - foot[1]) * k;
      const fwd = (p[0] - foot[2]) * k;
      return Math.max(low, top - up * Math.cos(c) + fwd * Math.sin(c));
    }, 0);
  }

  /** The hips' height over the ground through half a cycle: on the standing leg, then an arc to the next one. */
  function hipHeight(d, p) {
    const q = (p * 2 - Math.floor(p * 2)) / 2;
    if (q <= STANCE) return reachDown(d, legAt(q, d));
    const t = (q - STANCE) / (0.5 - STANCE);
    const from = reachDown(d, legAt(STANCE, d));
    return from + (reachDown(d, legAt(0, d)) - from) * t + FLIGHT * 4 * t * (1 - t);
  }

  /**
   * Dani's run at phase p (0 = the left foot strikes).
   * @returns {object} joint targets, plus footL / footR ankle angles and rootY from the sole's contact
   */
  F.daniRun = function (p, d) {
    const L = legAt(p, d);
    const R = legAt(p + 0.5, d);
    const swing = Math.cos(p * TAU + 0.25); // the left leg is in front at 0, so the right arm is
    const elbow = (forward) => -1.55 - 0.28 * forward;
    return {
      rootY: hipHeight(d, p) - d.hipH,
      hips: [HIPS_TIP, -0.12 * swing, 0],
      legL: [L.hip, 0, 0.02],
      legR: [R.hip, 0, -0.02],
      kneeL: [L.knee, 0, 0],
      kneeR: [R.knee, 0, 0],
      footL: [L.ankle, 0, 0],
      footR: [R.ankle, 0, 0],
      armL: [0.28 + 0.75 * swing, 0, 0.2],
      armR: [0.28 - 0.75 * swing, 0, -0.2],
      foreL: [elbow(-swing), -0.25, 0],
      foreR: [elbow(swing), 0.25, 0],
      torso: [0.17, 0.24 * swing, 0],
      head: [-0.16, -0.12 * swing, 0],
    };
  };

  /** Dani on a bicycle, before ride-fit.js puts his hands on the grips and his feet on the pedals. */
  F.daniPedal = function (p) {
    const s = Math.sin(p * TAU);
    const c = Math.cos(p * TAU);
    return {
      rootY: 0,
      hips: [0.14, 0, 0.03 * c],
      torso: [0.46, 0.05 * c, -0.03 * c],
      head: [-0.5, -0.04 * c, 0],
      legL: [-1.0 + 0.4 * s, 0, 0],
      legR: [-1.0 - 0.4 * s, 0, 0],
      kneeL: [1.0 - 0.45 * c, 0, 0],
      kneeR: [1.0 + 0.45 * c, 0, 0],
      footL: [0.1, 0, 0],
      footR: [0.1, 0, 0],
      armL: [-1.0, 0, 0.14],
      armR: [-1.0, 0, -0.14],
      foreL: [-0.25, -0.1, 0],
      foreR: [-0.25, 0.1, 0],
    };
  };
})((window.KQ = window.KQ || {}));
