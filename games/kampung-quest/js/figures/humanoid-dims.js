// Kampung Quest — humanoid body kit, part 1: proportions. A spec with `body: "human"` is built from
// smooth organic parts (humanoid-parts.js) on the SAME rig joints as the toy figures, so every pose
// in poses.js / prayer-poses.js / ride-poses.js and the animator work unchanged. Three proportion
// sets: "chibi" (the owner's Dani / Iqbal sheet: head about a third of the height), "kid" and
// "adult" (natural proportions, for the neighbours). Lengths are in figure units like F.dims.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  const COMMON = { footH: 0.03, neckH: 0.004, headR: 0.105, headH: 0.19, hand: 0.06 };

  /**
   * Real statures (PLAY-018 AC15). The world is in real metres, so each set's `scale` is the factor that
   * takes its rest-pose height (adult 1.10 m, kid 0.83 m, chibi 0.94 m before scaling) to a real person:
   * a man 1.70 m, a woman 1.58 m (WOMAN_K), a 10-year-old 1.34 m, Dani / Iqbal about 1.35 m.
   */
  const WOMAN_K = 0.93;

  /** The three proportion sets; every key of F.dims is covered, plus `limb` (limb thickness) and `hand`. */
  const SETS = {
    chibi: {
      scale: 1.57,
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
      scale: 1.62,
      limb: 1.0,
      thigh: 0.17,
      shin: 0.18,
      legW: 0.095,
      legD: 0.07,
      legX: 0.058,
      hipBlockH: 0.04,
      torsoH: 0.206,
      torsoWB: 0.18,
      torsoWT: 0.17,
      torsoD: 0.14,
      headScale: 0.895,
      shoulderX: 0.118,
      shoulderY: 0.185,
      upperArm: 0.12,
      forearm: 0.105,
      footExtra: 0.06,
      neckH: 0.02,
    },
    adult: {
      scale: 1.545,
      limb: 1.06,
      thigh: 0.25,
      shin: 0.26,
      legW: 0.115,
      legD: 0.085,
      legX: 0.074,
      hipBlockH: 0.05,
      torsoH: 0.286,
      torsoWB: 0.262,
      torsoWT: 0.24,
      torsoD: 0.172,
      headScale: 0.95,
      shoulderX: 0.153,
      shoulderY: 0.25,
      upperArm: 0.155,
      forearm: 0.135,
      footExtra: 0.07,
      neckH: 0.03,
    },
  };

  /**
   * Part dimensions of a humanoid spec (the same keys as F.dims, so the poses read them unchanged).
   * @param {object} spec cast spec with body "human"; `proportion` is "chibi" | "kid" | "adult"
   *   (default: "kid" when spec.kid, else "adult"); spec.scale is a multiplier on the set's real-height
   *   scale (an elder 0.94, little Adik 0.85); a grown woman is WOMAN_K of a man's height.
   */
  F.humanDims = function (spec) {
    const name = spec.proportion || (spec.kid ? "kid" : "adult");
    const d = Object.assign({ human: true, proportion: name }, COMMON, SETS[name] || SETS.adult);
    if (name === "adult" && F.isFemaleSpec && F.isFemaleSpec(spec)) d.scale *= WOMAN_K;
    // the Blender-modelled hero body (hero-body.js) brings its own measurements and height
    if (spec.heroBody && F.heroBodyDims) F.heroBodyDims(d);
    else if (spec.scale) d.scale *= spec.scale;
    // a neighbour with the heroes' shoulders, limbs and head (hero-body.js, PLAY-022)
    if (spec.heroLook && F.heroHeadRadius) d.heroShape = d.heroLimbs = true;
    // the skull brings its own neck stump, so the set's neck read as a stalk under the jaw (PLAY-023)
    if (d.heroShape) d.neckH *= 0.65;
    d.hipH = d.thigh + d.shin;
    return d;
  };

  /** A grown woman's height as a share of a man's (the crowd outfits use it too). */
  F.WOMAN_K = WOMAN_K;

  /** True for a spec that uses the humanoid body kit. */
  F.isHuman = function (spec) {
    return Boolean(spec && spec.body === "human");
  };
})((window.KQ = window.KQ || {}));
