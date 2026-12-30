/* ============================================================================
 * FILE: vehicle-colours.js
 * PURPOSE: Kampung Quest: every colour the vehicles come in (KQ.VehicleColours): [name, body, second colour] per
 *          model; the first of each is the reference sheet's own. `pick(kind, style, n)` gives the nth look of a
 *          vehicle as a spot or a traffic car wants it: {color, color2, paintName}. The second colour is the lorry's
 *          bed, the motorcycle's tank panels and the ID. Buzz's upper half.
 * BUSINESS CONTEXT: PLAY-032 AC-6 ("many variations of the vehicles in terms of colours"). The same sets as
 *   features/kampung-quest-vehicle-models/models/colours.json, which the approval pictures were made from.
 * DEPENDENCIES: none (data). HOW TO TEST: npm run test:kq (tests/kampung-quest/vehicle-looks.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const SETS = {
    seal: [
      ["Sheet blue", 0x6782af],
      ["White", 0xeef0f1],
      ["Black", 0x121316],
      ["Graphite", 0x4a4f57],
      ["Silver", 0xb4bac0],
      ["Red", 0xb0141c],
      ["Jade", 0x1f7a63],
      ["Deep blue", 0x16316e],
      ["Lilac", 0x9a8fc4],
      ["Sand", 0xc9b390],
      ["Orange", 0xe2631a],
      ["Mint", 0x9fd6c1],
      ["Coral", 0xef6f5c],
      ["Lemon", 0xf2d43a],
      ["Pink", 0xee9bbd],
      ["Turquoise", 0x18a5a7],
    ],
    alphard: [
      ["Pearl white", 0xe8e7e4],
      ["Black", 0x111114],
      ["Silver", 0xaeb4ba],
      ["Bronze", 0x6d5648],
      ["Wine", 0x5b1220],
      ["Midnight blue", 0x182747],
      ["Champagne", 0xcbbd9f],
      ["Forest", 0x24443a],
      ["Sky", 0x8fb4d6],
      ["Grey", 0x6c7178],
      ["Red", 0xa81a20],
      ["Rose gold", 0xc98f7f],
      ["Lavender", 0xa79bcb],
      ["Teal", 0x1d7077],
    ],
    buzz: [
      ["Lime and white", 0xc8bc22, 0xeeeeed],
      ["Beige and white", 0xdcc0a0, 0xeeeeed],
      ["Blue and white", 0x1f4f96, 0xeeeeed],
      ["Orange and white", 0xe0662a, 0xeeeeed],
      ["Green and white", 0x3f6b4c, 0xeeeeed],
      ["Red and white", 0xb3242a, 0xeeeeed],
      ["Sky and white", 0x86b9d8, 0xeeeeed],
      ["Pink and white", 0xe89ab4, 0xeeeeed],
      ["Teal and cream", 0x1c8487, 0xf1e6cf],
      ["Lilac and white", 0x9b8dc8, 0xeeeeed],
      ["Silver and black", 0xaeb4ba, 0x17181b],
      ["All white", 0xe9e9e6, 0xe9e9e6],
    ],
    dyna: [
      ["White", 0xe8e8e7, 0xe8e8e7],
      ["Blue cab", 0x1d57a8, 0xdfe2e4],
      ["Red cab", 0xb3201f, 0xe4e1dc],
      ["Yellow cab", 0xeab221, 0x8d9399],
      ["Green", 0x2b7a45, 0x2b7a45],
      ["Silver", 0xa9afb5, 0xa9afb5],
      ["Orange cab", 0xdd6b1f, 0xe6e6e4],
      ["Teal cab", 0x1f8a8c, 0xd9dcdd],
      ["Pink cab", 0xe58aae, 0xeceae8],
      ["Purple cab", 0x6a45a3, 0xd9d6e0],
    ],
    bus: [
      ["SG Bus green", 0xa8fc00],
      ["Red", 0xd0202a],
      ["Purple", 0x6a3fa0],
      ["Blue", 0x1f6fc4],
      ["White", 0xeceeee],
      ["Orange", 0xf08a1c],
      ["Yellow", 0xf4cc1d],
      ["Pink", 0xea6fa3],
    ],
    vstrom: [
      ["Blue and white", 0x0074dc, 0xdadde2],
      ["Yellow and black", 0xf0c400, 0x24262a],
      ["Red and white", 0xc41a1f, 0xe2e3e5],
      ["Black and silver", 0x17181b, 0xa6abb1],
      ["Green and white", 0x1d8a4c, 0xe2e3e5],
      ["Orange and grey", 0xe8661a, 0x5a5f66],
      ["White and red", 0xecedee, 0xb9171d],
      ["Purple and silver", 0x6b3fa6, 0xc9ccd2],
      ["Pink and white", 0xe76aa0, 0xeceae8],
      ["Teal and black", 0x12979b, 0x24262a],
    ],
    mobot: [
      ["MOBOT blue", 0x0d57a4],
      ["Orange", 0xe4631b],
      ["White", 0xeceeee],
      ["Mint", 0x5fc9a6],
      ["Red", 0xb8202a],
      ["Black", 0x17181b],
      ["Yellow", 0xf0c419],
      ["Pink", 0xe88aae],
    ],
    /** Taxis: one plain colour with a roof sign, no operator's name. */
    taxi: [
      ["Taxi teal", 0x1f7a8c],
      ["Taxi yellow", 0xf0c419],
      ["Taxi blue", 0x1f5fb8],
      ["Taxi red", 0xc22a2a],
    ],
  };
  /** Which colour sets a car's body style comes in. */
  const CAR = { mpv: "alphard", taxi: "taxi", buzz: "buzz" };
  /** Which model a kind and body style is (as js/figures/vehicle-build.js). */
  const MODEL = { lorry: "dyna", bus: "bus", moto: "vstrom" };

  const own = (table, key) =>
    Object.prototype.hasOwnProperty.call(table, key) ? table[key] : null;

  /** The colour sets of a kind (a car: of its style). */
  function of(kind, style) {
    if (kind === "car") return SETS[own(CAR, style) || "seal"];
    if (kind === "bike") return own(SETS, style) || [];
    return own(SETS, own(MODEL, kind)) || [];
  }

  /**
   * The nth look of a kind of vehicle, going round its colours.
   * @returns {{color?:number, color2?:number, paintName?:string}} {} for a kind without colour sets (a city bicycle)
   */
  function pick(kind, style, n) {
    const list = of(kind, style);
    if (!list.length) return {};
    const [paintName, color, color2] = list[((n % list.length) + list.length) % list.length];
    return color2 === undefined ? { color, paintName } : { color, color2, paintName };
  }

  KQ.VehicleColours = { SETS, of, pick };
})((window.KQ = window.KQ || {}));
