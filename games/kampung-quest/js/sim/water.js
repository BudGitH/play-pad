/* ============================================================================
 * FILE: water.js
 * PURPOSE: Where wudu may be taken. Wudu needs water, so it can only start at a water point (a
 *          mosque's ablution taps, the sink of a home bathroom, the Haram / Nabawi ablution
 *          rows). Pure rules: the game layer gives the list of water points of the world the
 *          hero is in; this file picks the nearest usable one and says whether the hero is at it.
 * BUSINESS CONTEXT: hotfix "wudu has to be at a water area". Men's and women's taps are separate:
 *   a point carries a `side` ("men", "women" or "any"); a boy never gets the women's taps, a girl
 *   never gets the men's, and a bathroom sink (side "any") is for everyone.
 * DEPENDENCIES: none (no THREE, no DOM).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/water.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** Metres from a water point that count as "at the tap". */
  const RANGE = 2.4;
  /** The kind hint shown when wudu is wanted away from water. */
  const HINT = "Find water for wudu";
  /** Interactable ids that are water points: the ablution taps and a home's bathroom sink. */
  const ID_PREFIXES = ["wudu_tap_", "home_wudu"];

  /** Is an interactable id a water point? */
  function isWaterId(id) {
    const s = String(id || "");
    return ID_PREFIXES.some((p) => s.indexOf(p) === 0);
  }

  /** Can a person of this side ("men" | "women") use this point? */
  function usable(point, side) {
    return Boolean(point) && (!point.side || point.side === "any" || point.side === side);
  }

  /**
   * The nearest usable water point to (x, z), or null when the list has none.
   * @returns {{point: object, dist: number}|null}
   */
  function nearest(points, x, z, side) {
    let best = null;
    (points || []).forEach(function (p) {
      if (!usable(p, side)) return;
      const d = Math.hypot(p.x - x, p.z - z);
      if (!best || d < best.dist) best = { point: p, dist: d };
    });
    return best;
  }

  /**
   * Is the hero at water? `ok` when the nearest usable point is within `range` metres (that point
   * is `point`); otherwise `ok` is false, `point` is null, `target` is the nearest usable point to
   * walk to (or null) and `hint` is the short line to say.
   */
  function check(points, x, z, side, range) {
    const hit = nearest(points, x, z, side);
    if (hit && hit.dist <= (range || RANGE)) return { ok: true, point: hit.point, dist: hit.dist };
    return {
      ok: false,
      point: null,
      target: hit ? hit.point : null,
      dist: hit ? hit.dist : Infinity,
      hint: HINT,
    };
  }

  KQ.Sim.Water = { RANGE, HINT, isWaterId, usable, nearest, check };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
