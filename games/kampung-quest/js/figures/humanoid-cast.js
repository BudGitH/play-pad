// Kampung Quest — Dani, the humanoid hero (owner-supplied reference sheet): chibi proportions, warm
// light-tan skin and a sleeveless yellow vest with blue trim. This spec gives the rig its joints, its
// proportions and its painted atlas; the body on screen is the skinned model (dani-body.js).
// DELIBERATE OWNER-AGREED DEVIATIONS from the sheet: real short black hair instead of a bald head with
// one curl, and no letters on the vest.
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

  /** The humanoid hero specs by hero choice id (KQ.Sim.Hero.HUMANOIDS). */
  F.HUMAN_HEROES = { dani: F.DANI };
})((window.KQ = window.KQ || {}));
