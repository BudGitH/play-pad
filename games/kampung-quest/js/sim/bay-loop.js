/* ============================================================================
 * FILE: bay-loop.js
 * PURPOSE: The course of the Gelam Bay boat ride (KQ.Sim.BayLoop.at): where the boat is and which way it points at
 *          0..1 of the loop. It backs away from the jetty, swings its bow round, sails out past the skyline and
 *          comes back in to the same berth.
 * BUSINESS CONTEXT: PLAY-033. Pure numbers, so a unit test can prove the boat stays on the water, clear of the
 *   road bridge, the quay and the moored boats, and ends exactly where it began.
 * DEPENDENCIES: none (no THREE, no DOM).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/bay-loop.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const RAD = Math.PI / 180;

  /** [x, z, heading in degrees (0 = south, 90 = east, unwound)] along the course; the first and the last are the berth. */
  const COURSE = [
    [353, 12.1, -90],
    [361, 12, -90],
    [371, 12.7, -80],
    [378, 18, -42],
    [380, 27, 5],
    [384, 40, 25],
    [394, 52, 55],
    [412, 59, 82],
    [430, 57, 112],
    [442, 47, 150],
    [444, 34, 185],
    [437, 22, 225],
    [424, 15, 252],
    [406, 12.6, 268],
    [384, 12.1, 270],
    [365, 12.1, 270],
    [353, 12.1, 270],
  ];

  /** Metres along the course at each point (straight-line lengths are close enough for an even pace). */
  const LENGTHS = COURSE.reduce((out, p, i) => {
    out.push(i ? out[i - 1] + Math.hypot(p[0] - COURSE[i - 1][0], p[1] - COURSE[i - 1][1]) : 0);
    return out;
  }, []);
  const TOTAL = LENGTHS[LENGTHS.length - 1];

  /** Catmull-Rom between b and c (a before, d after) at t 0..1. */
  function curve(a, b, c, d, t) {
    const u = t * t;
    return (
      0.5 *
      (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * u + (3 * b - a - 3 * c + d) * u * t)
    );
  }

  /** Slow away from the jetty and slow in to it: 0..1 of the time to 0..1 of the way. */
  function ease(k) {
    const E = 0.12; // the share of the time spent speeding up, and slowing down
    const v = 1 / (1 - E);
    if (k < E) return (v * k * k) / (2 * E);
    if (k > 1 - E) return 1 - (v * (1 - k) * (1 - k)) / (2 * E);
    return v * (k - E / 2);
  }

  /** The boat at 0..1 of the loop: { x, z, heading } (heading in radians: 0 = south, PI/2 = east). */
  function at(k) {
    const d = ease(Math.max(0, Math.min(1, k))) * TOTAL;
    let i = 1;
    while (i < COURSE.length - 1 && LENGTHS[i] < d) i += 1;
    const t = (d - LENGTHS[i - 1]) / (LENGTHS[i] - LENGTHS[i - 1]);
    const p = [i - 2, i - 1, i, i + 1].map(
      (n) => COURSE[Math.max(0, Math.min(COURSE.length - 1, n))],
    );
    const v = [0, 1, 2].map((c) => curve(p[0][c], p[1][c], p[2][c], p[3][c], t));
    return { x: v[0], z: v[1], heading: v[2] * RAD };
  }

  KQ.Sim.BayLoop = { at, COURSE, length: TOTAL };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
