/* ============================================================================
 * FILE: home-makkah.js
 * PURPOSE: The Makkah home (KQ.WorldParts.HomeMakkah): a flat on the 6th floor of a mid-rise
 *          apartment block. Marble-floored, enclosed corridor (mashrabiya windows, dark wooden doors
 *          with brass numbers, a bench and plants) and the flat: a majlis living room (floor
 *          cushions round the walls, a patterned rug, a dallah and cups on a tray, incense, carved
 *          mashrabiya screens), a kitchen corner, and the hero's bedroom.
 * BUSINESS CONTEXT: PLAY-016 H2, H3 (Makkah home). Modest, no pictures of people, no lettering other
 *   than the unit numbers and the "Rumah / Home" plate.
 * DEPENDENCIES: home-plan.js, home-place.js (models "corr" and "home"), home-kit.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Plan = () => P.HomePlan;
  const PI = Math.PI;
  const FACE_Z = 0.1; // the corridor wall's face
  const WEST_X = 3.05; // the middle of the seats along the west wall (they are 0.7 deep)

  /** Palette of the Makkah home. */
  const STYLE = {
    corrFloor: ["marble", 0xeee4cf],
    corrWall: 0xf1e6cf,
    wall: 0xf4ead6,
    wallBed: 0xf0e4cc,
    floor: ["marble", 0xf2e9d6],
    bar: 0x6b4a2f,
    bathWall: 0xe6efe9,
    bathFloor: 0xd9d4c4,
    livingWins: [
      [5.2, 8.6, 0.9, 2.3],
      [10.8, 12.4, 0.9, 2.3],
    ],
  };

  /** A dark wooden flat door with a brass number plate on the corridor wall at x. */
  function door(K, G, x, unit) {
    K.box("wood", x, 1.05, 0.13, 1.0, 2.1, 0.06, 0x4a2f1c);
    K.box("gold", x, 1.05, 0.17, 0.8, 1.9, 0.01, 0x5a3a22);
    K.box("gold", x + 0.38, 1.0, 0.18, 0.05, 0.05, 0.04, 0xd9b04a);
    P.HomeKit.plateAt(
      G,
      K,
      { text: unit, w: 160, h: 64, px: 38, edge: "#b8913a", bg: "#f8f1dc" },
      x,
      2.34,
      0.2,
      0.4,
      0.16,
      0,
    );
  }

  /** The enclosed corridor: carved screens before its windows, the neighbours' doors, a chest, plants, lanterns. */
  function corridorDress(K, G) {
    const c = Plan().CORR;
    const at = [-3, 5, 13, 19];
    const wins = at.map((x) => [x - 0.8, x + 0.8, 0.85, 2.25]);
    P.HomeKit.wall(K, { axis: "x", at: c.z1, from: c.x0, to: c.x1, color: STYLE.corrWall, wins });
    at.forEach((x) => K.plane("glass", x, 1.55, c.z1 + 0.02, 1.6, 1.4, PI, 0xffffff));
    [
      [-4.2, "6-12"],
      [15.6, "6-14"],
      [19.8, "6-16"],
    ].forEach((d) => door(K, G, d[0], d[1]));
    P.HomePlace.rows(K, [
      ...at.map((x) => ["mk_lattice", x, 0.85, c.z1 - 0.06, "NORTH"]),
      ["mk_chest", 11.6, 0, 0.38, "SOUTH", { solid: true }],
      ["pot_big_a", 21.4, 0, 0.55, "SOUTH", { solid: true, plant: true }],
      ["pot_big_b", -5.9, 0, 0.45, "SOUTH", { solid: true, plant: true }],
      ["shoe_rack", 6.0, 0, 0.25, "SOUTH", { solid: [-0.4, 0.4, -0.14, 0.14] }],
      ["mk_wallhang", 17.7, 1.1, FACE_Z, "SOUTH"],
      ["mk_wallhang", 13.6, 1.1, FACE_Z, "SOUTH"],
      ...[-3, 4, 11, 18].map((x) => ["mk_lantern", x, K.H, 0.95, "SOUTH"]),
    ]);
    homeDoor(K, G);
  }

  /** The hero's door: open dark door, brass number and the "Rumah / Home" plate. */
  function homeDoor(K, G) {
    K.aabb("wood", 8.1, 0, -0.12, 8.15, 2.15, 0.12, 0x3a2414);
    K.aabb("wood", 9.05, 0, -0.12, 9.1, 2.15, 0.12, 0x3a2414);
    K.aabb("wood", 8.15, 2.1, -0.12, 9.05, 2.15, 0.12, 0x3a2414);
    K.box("wood", 8.95, 1.05, -0.62, 0.05, 2.1, 0.9, 0x4a2f1c);
    P.HomeKit.plateAt(
      G,
      K,
      { text: "6-13", sub: "Rumah / Home", w: 256, h: 128, px: 50, edge: "#b8913a", bg: "#fff6e0" },
      8.6,
      2.38,
      0.13,
      0.78,
      0.39,
      0,
    );
  }

  /** The majlis: floor seats along the west wall and beside the dining corner, the coffee tray, incense, the big rug. */
  function majlis(K) {
    const seat = (z, front, x) => ["mk_majlis_run", x, 0, z, front, { solid: true }];
    P.HomePlace.rows(K, [
      ["mk_majlis_corner", WEST_X, 0, -9.7, "EAST", { solid: true }],
      ...[-8.65, -7.25, -5.85, -4.45].map((z) => seat(z, "EAST", WEST_X)),
      seat(-6.5, "WEST", 12.93),
      ["mk_tray", 4.6, 0, -8.4, "SOUTH", { solid: true }],
      ["rug_batik", 8.0, 0, -6.6, "SOUTH", { s: [1.85, 1, 1.95] }],
      ["rug_round", 5.55, 0, -5.1, "SOUTH", { s: [0.8, 1, 0.8] }],
      ["mk_incense", 4.05, 0, -9.85, "SOUTH", { solid: true }],
      ["mk_wallhang", 2.7, 1.15, -6.55, "EAST", { s: 1.3 }],
      ["wall_clock", 2.7, 1.55, -4.6, "EAST"],
      ["mk_wallhang", 2.7, 1.25, -8.9, "EAST"],
      ["mk_wallhang", 13.3, 1.15, -6.5, "WEST"],
      ["mk_wallhang", 11.9, 1.15, -8.1, "SOUTH"],
    ]);
  }

  /** The rest of the living room: carved screens and curtains at the windows, shelves, fan, prayer corner, plants. */
  function living(K) {
    P.HomePlace.rows(K, [
      ...[6.05, 7.75].map((x) => ["mk_lattice", x, 0.9, -10.2, "SOUTH", { s: [1.06, 1, 1] }]),
      ["mk_lattice", 11.6, 0.9, -10.2, "SOUTH", { s: [1, 1, 1] }],
      ["mk_curtain", 6.9, 0, -10.1, "SOUTH", { s: [1.7, 1.08, 1] }],
      ["show_cabinet", 7.6, 0, -2.6, "EAST", { solid: true }],
      ["sideboard", 13.3, 0, -4.7, "WEST", { solid: true }],
      ["prayer_corner", 4.75, 0, -3.7, "NORTH", { solid: true }],
      ["keep_shelf", 6.95, 1.0, -3.7, "NORTH", { s: [0.62, 0.9, 1] }],
      ["fish_tank", 9.2, 0, -10.08, "SOUTH", { solid: true }],
      ["mk_chest", 3.83, 0, -3.89, "NORTH", { solid: true, s: 0.75 }],
      ["plant_snake", 7.42, 0, -4.0, "SOUTH", { solid: [-0.15, 0.15, -0.15, 0.15], plant: true }],
      ["ac_unit", 3.9, 2.32, -10.1, "SOUTH"],
      ["toy_box", 6.9, 0, -3.75, "NORTH", { s: 0.9 }],
    ]);
    K.plane("glass", 6.9, 1.6, -10.22, 3.4, 1.4, 0, 0xffffff);
    K.plane("glass", 11.6, 1.6, -10.22, 1.6, 1.4, 0, 0xffffff);
  }

  /** Build the Makkah home's dress. */
  function dress(K, G) {
    corridorDress(K, G);
    majlis(K);
    living(K);
    P.HomePlace.kitchen(K, { tile: 0xe3dcc8, front: 0xb48a58 });
    P.HomePlace.bath(K);
    P.HomePlace.living(K, "makkah");
    P.HomePlace.bedroom(K, {
      wood: 0xa9784c,
      bed: { sheet: 0xf4f1e8, pillow: 0xffffff, cover: 0x2f7f7a, cover2: 0xe0a33a },
      drapes: [0x2f7f7a, 0xe0a33a],
    });
  }

  /**
   * Where the family eats and rests (local coordinates): four places round the sufra laid on the rug, sitting
   * cross-legged (the floor of the rug is 0.02 m), the raised majlis cushions along the west wall for resting
   * and reading, the cook's spot at the kitchen counter.
   */
  const RUG = 0.02;
  const MEAL = {
    table: { x: 8.0, z: -6.6, top: 0.03 },
    seats: [
      { x: 6.75, z: -6.6, y: RUG, heading: PI / 2, pose: "sit_cross" },
      { x: 9.25, z: -6.6, y: RUG, heading: -PI / 2, pose: "sit_cross" },
      { x: 8.0, z: -7.55, y: RUG, heading: 0, pose: "sit_cross" },
      { x: 8.0, z: -5.65, y: RUG, heading: PI, pose: "sit_cross" },
    ],
    sofa: [],
    cushion: [-8.65, -7.25, -5.85, -4.45].map((z) => ({
      x: 3.12,
      z,
      y: 0.24,
      heading: PI / 2,
      pose: "sit_cross",
    })),
    kitchen: { x: 10.9, z: -1.4, heading: 0 },
    extras: ["coffee", "dates"],
  };

  P.HomeMakkah = { STYLE, dress, MEAL };
})((window.KQ = window.KQ || {}));
