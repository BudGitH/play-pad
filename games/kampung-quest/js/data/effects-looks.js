/* ============================================================================
 * FILE: effects-looks.js
 * PURPOSE: The owner's control desk of the extra effects (KQ.EFFECTS_LOOKS): are they on, on which picture qualities, and
 *          how strong is every effect at each place and time of day. The look is the same for every player.
 * BUSINESS CONTEXT: PLAY-047. The effects are drawn from these numbers only, so the look can be changed here without
 *          touching any drawing code. The rows are the ones the owner chose on seven real game frames (2026-12-31).
 * TO TURN THEM ON FOR EVERYONE: `enabled: true`. Players on High then see them; phones and tablets start on Low.
 * TO CHANGE THE LOOK: change a number in one of the `rows` (one place and part of the day) or in `base` (wherever no row
 *          has its own number). "Evening" is two rows: dusk, and night after it.
 * TO TRY IT ON ONE DEVICE: open the game with ?fx=1&q=high&autoq=0 (on, whatever `enabled` says; autoq=0 keeps them on
 *          even when the device is slow). ?fx=0 is off.
 * TO ADD: a place = one line in `places` (its boxes are names in KQ.WorldParts.LAYOUT) and its rows; a
 *          new row starts from `base`, not from the street's row. A slider = one line in
 *          `controls`, a value in `base`, and new drawing code (js/game/effects-passes.js, effects-shaders.js).
 * DEPENDENCIES: none. Read by js/sim/effects-mood.js and js/game/effects.js.
 * HOW TO TEST: npm run test:kq (every value within its range, every row at a real place and time, every box known).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.EFFECTS_LOOKS = {
    /** The main switch, for everybody. Off until the owner has tried them on a real laptop and iPad. */
    enabled: false,
    /** The picture qualities that show them. */
    qualities: ["high"],
    /** The most screen pixels per CSS pixel while they are on: every effect is paid per pixel. */
    sharpness: 1.5,

    /** The sliders: lowest value, highest value, and `off`: the value that leaves the picture as it is without effects. */
    controls: {
      ao: { min: 0, max: 150, off: 0 }, // contact shading: how dark
      reach: { min: 0, max: 100, off: 50 }, // contact shading: how far it looks, 0.3 m (0), 0.7 m (50), 1.5 m (100)
      haze: { min: 0, max: 100, off: 0 }, // haze and sunbeams
      bloom: { min: 0, max: 200, off: 0 }, // glow around bright things
      start: { min: 0, max: 100, off: 55 }, // glow: how bright a thing must be to glow
      exp: { min: 60, max: 150, off: 100 }, // brightness
      con: { min: 0, max: 100, off: 0 }, // contrast
      warm: { min: -100, max: 100, off: 0 }, // warmth: below 0 is cooler
      sat: { min: 50, max: 150, off: 100 }, // strength of the colours
      edge: { min: 0, max: 100, off: 0 }, // darker edges of the picture
    },

    /** Everywhere, unless a row says otherwise. */
    base: { ao: 100, reach: 50, haze: 0, bloom: 60, start: 55, exp: 100, con: 20, warm: 8, sat: 100, edge: 15 }, // prettier-ignore
    /** "place.part of the day": what differs from `base`. A place without a row for a part has the one of the street. */
    rows: {
      "street.dawn": { haze: 42, warm: 12 },
      "street.day": { bloom: 40, start: 65, warm: 4 },
      "street.dusk": { haze: 55, bloom: 80, warm: 14 },
      "street.night": { haze: 60, bloom: 130, start: 35, warm: 0, con: 10 },
      "bay.dawn": { haze: 18, bloom: 50 },
      "bay.dusk": { haze: 18, bloom: 50 },
      "hawker.night": { start: 70, warm: 4 },
      "haramain.dusk": { haze: 45, bloom: 90, warm: 10, exp: 108 },
      "haramain.night": { haze: 45, bloom: 90, warm: 10, exp: 108 },
      "home.always": { bloom: 40, start: 65, warm: 4 },
    },

    /** `boxes`: where a place is; its look fades in over `margin` metres. `always`: one look at every hour. */
    margin: 12,
    places: {
      street: {},
      bay: { boxes: ["gelam.zone"] },
      hawker: { boxes: ["hawker", "pasir.hawker"] },
      haramain: {},
      home: { always: true },
    },
    /** The day in order: [part, sunrise or sunset, minutes after it]. Between two marks the looks blend. */
    marks: [
      ["night", "rise", -60],
      ["dawn", "rise", 0],
      ["dawn", "rise", 90],
      ["day", "rise", 180],
      ["day", "set", -150],
      ["dusk", "set", -60],
      ["dusk", "set", 15],
      ["night", "set", 75],
    ],
  };
})((globalThis.KQ = globalThis.KQ || {}));
