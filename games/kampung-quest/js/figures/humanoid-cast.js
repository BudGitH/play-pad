// Kampung Quest — the two humanoid heroes, Dani and Iqbal (owner-supplied reference sheet): chibi
// proportions, warm light-tan skin, a sleeveless vest with a contrasting collar and armhole trim and
// two thin side stripes, white shorts with two dark-blue side stripes, dark-blue flip-flops.
// DELIBERATE OWNER-AGREED DEVIATIONS from the sheet: real short black hair (a short crop for Dani,
// a close buzz with a tiny fringe for Iqbal) instead of a bald head with one curl, and no letters on
// the vests (a small sun / star badge instead).
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  const SKIN = "#efbd96";
  const NAVY = "#1d3f8f";
  const BASE = {
    body: "human",
    proportion: "chibi",
    skin: SKIN,
    legs: "#f7f6f2",
    stripe: NAVY,
    shorts: true,
    sleeves: "bare",
    footwear: "flipflop",
    sole: NAVY,
    expression: "happy",
    detail: 0.9,
  };

  /** Dani: a yellow vest with blue trim, a sun badge, a short black crop. */
  F.DANI = Object.assign({}, BASE, {
    id: "dani",
    name: "Dani",
    torso: "#f7d633",
    print: {
      style: "vest",
      trim: "#2c58b8",
      stripe: "#2c58b8",
      badge: { kind: "sun", disc: "#2c58b8", mark: "#f6d84a" },
    },
    head: { type: "human_crop", colour: "#1c1410" },
  });

  /** Iqbal: a sky-blue vest with darker blue trim, a red neckerchief, a star badge, a close buzz. */
  F.IQBAL = Object.assign({}, BASE, {
    id: "iqbal",
    name: "Iqbal",
    torso: "#5fb2ec",
    print: {
      style: "vest",
      trim: "#2a64b4",
      stripe: "#2a64b4",
      badge: { kind: "star", disc: "#2a64b4", mark: "#f6d84a" },
    },
    scarf: "#d8323a",
    head: { type: "human_side", colour: "#1c1410" },
  });

  /** The humanoid hero specs by hero choice id (KQ.Sim.Hero genders "dani" and "iqbal"). */
  F.HUMAN_HEROES = { dani: F.DANI, iqbal: F.IQBAL };
})((window.KQ = window.KQ || {}));
