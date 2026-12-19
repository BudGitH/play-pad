// Kampung Quest — humanoid body kit, part 1: proportions. A spec with `body: "human"` is built from
// smooth organic parts (humanoid-parts.js) on the SAME rig joints as the toy figures, so every pose
// in poses.js / prayer-poses.js / ride-poses.js and the animator work unchanged. Three proportion
// sets: "chibi" (the owner's Dani / Iqbal sheet: head about a third of the height), "kid" and
// "adult" (natural proportions, for the neighbours). Lengths are in figure units like F.dims.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  const COMMON = { footH: 0.03, neckH: 0.004, headR: 0.105, headH: 0.19, hand: 0.06 };

  /** The three proportion sets; every key of F.dims is covered, plus `limb` (limb thickness) and `hand`. */
  const SETS = {
    chibi: {
      scale: 1.1,
      limb: 1.15,
      thigh: 0.125,
      shin: 0.155,
      legW: 0.1,
      legD: 0.065,
      legX: 0.06,
      hipBlockH: 0.03,
      torsoH: 0.19,
      torsoWB: 0.24,
      torsoWT: 0.19,
      torsoD: 0.17,
      headScale: 1.8,
      shoulderX: 0.128,
      shoulderY: 0.17,
      upperArm: 0.095,
      forearm: 0.085,
    },
    kid: {
      scale: 1.08,
      limb: 1.1,
      thigh: 0.13,
      shin: 0.14,
      legW: 0.09,
      legD: 0.065,
      legX: 0.055,
      hipBlockH: 0.045,
      torsoH: 0.22,
      torsoWB: 0.19,
      torsoWT: 0.16,
      torsoD: 0.13,
      headScale: 1.12,
      shoulderX: 0.105,
      shoulderY: 0.2,
      upperArm: 0.1,
      forearm: 0.09,
    },
    adult: {
      scale: 0.98,
      limb: 1.3,
      thigh: 0.22,
      shin: 0.23,
      legW: 0.11,
      legD: 0.08,
      legX: 0.068,
      hipBlockH: 0.05,
      torsoH: 0.28,
      torsoWB: 0.25,
      torsoWT: 0.22,
      torsoD: 0.15,
      headScale: 0.92,
      shoulderX: 0.14,
      shoulderY: 0.25,
      upperArm: 0.17,
      forearm: 0.15,
    },
  };

  /**
   * Part dimensions of a humanoid spec (the same keys as F.dims, so the poses read them unchanged).
   * @param {object} spec cast spec with body "human"; `proportion` is "chibi" | "kid" | "adult"
   *   (default: "kid" when spec.kid, else "adult"); spec.scale overrides the set's scale.
   */
  F.humanDims = function (spec) {
    const name = spec.proportion || (spec.kid ? "kid" : "adult");
    const d = Object.assign({ human: true, proportion: name }, COMMON, SETS[name] || SETS.adult);
    if (spec.scale) d.scale = spec.scale;
    d.hipH = d.thigh + d.shin;
    return d;
  };

  /** True for a spec that uses the humanoid body kit. */
  F.isHuman = function (spec) {
    return Boolean(spec && spec.body === "human");
  };
})((window.KQ = window.KQ || {}));
