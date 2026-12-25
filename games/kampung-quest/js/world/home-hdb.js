/* ============================================================================
 * FILE: home-hdb.js
 * PURPOSE: The kampung home (KQ.WorldParts.HomeHdb): a family's HDB flat on the 7th storey. The open common corridor
 *          (neighbours' gates, louvre windows, shoe racks, plants, laundry poles, the riser, the view of the estate) and
 *          the living and dining room of the flat; the rooms shared with Makkah are in home-place.js.
 * BUSINESS CONTEXT: PLAY-016 H1, H3; PLAY-037 H1, H2 (reference pages: features/kampung-quest-home-makeover/reference).
 * DEPENDENCIES: home-plan.js (the plan), home-place.js (models "corr" and "home"), home-kit.js (plates).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Plan = () => P.HomePlan;
  const PI = Math.PI;

  /** Palette of the HDB home. */
  const STYLE = {
    corrFloor: ["terrazzo", 0xe6d8c0],
    corrWall: 0xc8eed8,
    wall: 0xfaf1de,
    wallBed: 0xd3e6f5,
    floor: ["tiles", 0xeadfc8],
    bar: 0x9a6b3f,
    livingWins: [
      [5.2, 8.6, 0.9, 2.2],
      [10.8, 12.4, 0.9, 2.2],
    ],
    bathWall: 0xcfe9ec,
    bathFloor: 0xb9d3d8,
  };

  /** The neighbours: x of the door, unit, the gate's kind and colour, x of their louvre window. */
  const NEIGHBOURS = [
    { x: -4.4, unit: "07-310", gate: "gate_vert", color: 0xe9ebe8, door: 0x8a5a34, win: -2.7 },
    { x: 15.6, unit: "07-314", gate: "gate_oval", color: 0xaeb4ba, door: 0x6e4426, win: 13.6 },
    { x: 19.7, unit: "07-316", gate: "gate_star", color: 0x5f9e96, door: 0x9a6436, win: 17.7 },
  ];
  const FACE_Z = 0.1; // the corridor wall's face

  /** A neighbour: flat door behind a metal gate, unit number, window, shoes under it. */
  function neighbour(K, G, n) {
    P.HomePlace.rows(K, [
      ["flat_door", n.x, 0, FACE_Z, "SOUTH", { c: { door: n.door } }],
      [n.gate, n.x, 0, FACE_Z + 0.065, "SOUTH", { c: { gate: n.color } }],
      ["louvre_win", n.win, 0.98, FACE_Z, "SOUTH"],
    ]);
    const plate = { text: n.unit, w: 160, h: 64, px: 38, edge: "#8a6a3a" };
    P.HomeKit.plateAt(G, K, plate, n.x, 2.3, 0.12, 0.42, 0.17, 0);
  }

  /** Shoes, plants, a bicycle, laundry and lamps along the corridor. The way between them stays 1.2 m wide. */
  function corridorThings(K) {
    const c = Plan().CORR;
    const rack = { solid: [-0.4, 0.4, -0.14, 0.14] };
    P.HomePlace.rows(K, [
      ["shoe_rack", -2.9, 0, 0.25, "SOUTH", rack],
      ["shoe_rack", 6.0, 0, 0.25, "SOUTH", rack],
      ["shoe_rack", 17.4, 0, 0.25, "SOUTH", rack],
      ["plant_stand", 13.6, 0, 0.35, "SOUTH", { solid: true, plant: true }],
      ["pot_big_a", 21.5, 0, 1.45, "SOUTH", { solid: true, plant: true }],
      ["pot_big_b", 11.3, 0, 0.33, "SOUTH", { solid: true, plant: true }],
      ["pot_big_c", -5.95, 0, 0.42, "SOUTH", { solid: true, plant: true }],
      ["pot_big_b", 12.1, 0, 0.33, "EAST", { solid: true, plant: true, s: 0.8 }],
      ["watering_can", 10.65, 0, 0.28, "SOUTH"],
      ["kid_bike", 21.0, 0, 0.42, "SOUTH", { solid: true }],
      ["riser_doors", 2.0, 0, FACE_Z, "SOUTH", { s: [0.8, 1, 1] }],
      ["meter_box", 10.1, 1.45, FACE_Z, "SOUTH"],
      ...[3.6, 7.6, 14.6, 18.6].map((x) => ["parapet_box", x, 1.02, c.z1 + 0.21, "SOUTH"]),
      ...[-3.0, 5.4, 12.4, 20.0].map((x) => ["pole_laundry", x, 1.12, c.z1 + 0.1, "SOUTH"]),
      ...[-4, 3, 10.4, 17.5].map((x) => ["batten_light", x, K.H, 0.95, "SOUTH"]),
    ]);
  }

  /** Parapet, railing and the view: a low wall along the open side, the estate's other blocks and trees in the distance. */
  function view(K) {
    const c = Plan().CORR;
    K.aabb("plaster", c.x0 + 0.1, 0, c.z1, c.x1 - 0.1, 1.0, c.z1 + 0.14, 0xf8f4ea);
    K.aabb("paint", c.x0 + 0.1, 0.82, c.z1 - 0.01, c.x1 - 0.1, 0.9, c.z1 + 0.15, 0x3f8f8a);
    K.aabb("metal", c.x0 + 0.1, 1.0, c.z1 + 0.04, c.x1 - 0.1, 1.05, c.z1 + 0.1, 0xb9c0c6);
    K.solid(c.x0, c.x1, c.z1 - 0.1, c.z1 + 0.2, "fence");
    [
      [-14, 8],
      [10, 9],
      [34, 7],
      [-34, 6],
    ].forEach((b, i) => {
      const colors = [0xf3e3c8, 0xd9ecd8, 0xf5d8c4, 0xdce6f4];
      K.box("skyline", b[0], 15, 38 + i * 3, 22, 30, 10, colors[i]);
      K.box("skyline", b[0] + b[1] * 3, 20, 62 + i * 4, 24, 40, 10, colors[(i + 2) % 4]);
    });
    K.box("skyline", 6, 12, -46, 26, 34, 10, 0xf5d8c4); // what the living room's window looks at
    K.box("skyline", 30, 14, -58, 24, 38, 10, 0xdce6f4);
  }

  /** The stairwell's door at the west end with its sign. */
  function stairs(K, G) {
    K.box("metal", -6.36, 1.05, 0.95, 0.06, 2.1, 0.9, 0x7a8a82);
    const sign = { text: "STAIRS", sub: "Tangga", w: 192, h: 96, px: 40, edge: "#2f7f55" };
    P.HomeKit.plateAt(G, K, sign, -6.32, 2.35, 0.95, 0.5, 0.25, PI / 2);
  }

  /** The hero's own door: frame, the gate folded back on the wall, the open door inside, the nameplate. */
  function homeDoor(K, G) {
    K.aabb("wood", 8.1, 0, -0.12, 8.15, 2.15, 0.12, 0x5a3a22);
    K.aabb("wood", 9.05, 0, -0.12, 9.1, 2.15, 0.12, 0x5a3a22);
    K.aabb("wood", 8.15, 2.1, -0.12, 9.05, 2.15, 0.12, 0x5a3a22);
    P.HomePlace.rows(K, [
      ["gate_star", 7.6, 0, FACE_Z + 0.01, "SOUTH", { c: { gate: 0xf4c64a } }],
      ["flat_door", 9.02, 0, -0.6, "WEST", { c: { door: 0x2f7f7a } }],
    ]);
    const sign = { text: "07-312", sub: "Rumah / Home", w: 256, h: 128, px: 50, edge: "#d6336c" };
    P.HomeKit.plateAt(G, K, Object.assign(sign, { bg: "#fff1f4" }), 8.6, 2.38, 0.13, 0.78, 0.39, 0);
  }

  /** The living room round the television. */
  function living(K) {
    P.HomePlace.rows(K, [
      ["tv_unit", 2.7, 0, -6.9, "EAST", { solid: true }],
      ["sofa3", 7.4, 0, -6.9, "WEST", { solid: true }],
      ["rug_batik", 5.05, 0, -6.9, "EAST", { s: [1.35, 1, 1.35] }],
      ["coffee_table", 4.75, 0.013, -6.9, "EAST", { solid: true }],
      ["fish_tank", 2.7, 0, -8.55, "EAST", { solid: true }],
      ["armchair_rattan", 4.55, 0, -10.0, "SOUTH", { solid: true }],
      ["stand_fan", 3.0, 0, -5.55, "EAST", { solid: true }],
      ["keep_shelf", 2.7, 0.95, -4.52, "EAST"],
      ["toy_box", 2.75, 0, -4.4, "EAST", { solid: true }],
      ["rug_round", 4.15, 0, -4.6, "SOUTH", { s: [0.9, 1, 0.9] }],
      ["prayer_corner", 4.75, 0, -3.7, "NORTH", { solid: true }],
      ["wall_clock", 2.7, 1.7, -6.9, "EAST"],
      ["plant_snake", 7.2, 0, -3.95, "SOUTH", { solid: [-0.15, 0.15, -0.15, 0.15], plant: true }],
      ["ac_unit", 3.9, 2.32, -10.1, "SOUTH"],
    ]);
  }

  /** The north window: grilles, curtain, the sewing table in its light, the rack of washing. */
  function windowSide(K) {
    P.HomePlace.rows(K, [
      ...[6.05, 7.75].map((x) => ["win_grille", x, 0.9, -10.2, "SOUTH", { s: [1.06, 0.963, 1] }]),
      ["win_grille", 11.6, 0.9, -10.2, "SOUTH", { s: [1, 0.963, 1] }],
      ["curtain_living", 6.78, 0, -10.1, "SOUTH", { s: [0.95, 1, 1] }],
      ["sewing_table", 6.9, 0, -9.88, "SOUTH", { solid: true }],
      ["dining_chair", 6.9, 0, -9.05, "NORTH", { solid: true }],
      ["plant_hang", 9.75, 2.7, -8.0, "SOUTH"],
    ]);
  }

  /** Dining: table and five chairs, sideboard, the family's pictures, plates in the glass cabinet by the door. */
  function dining(K) {
    const chair = (x, z, front) => ["dining_chair", x, 0, z, front, { solid: true }];
    P.HomePlace.rows(K, [
      ["dining_table", 11.2, 0, -6.6, "SOUTH", { solid: true }],
      ...[10.5, 11.2, 11.9].map((x) => chair(x, -5.65, "NORTH")),
      ...[10.7, 11.7].map((x) => chair(x, -7.55, "SOUTH")),
      ["sideboard", 13.3, 0, -7.32, "WEST", { solid: true }],
      ["frames_home", 11.9, 1.15, -8.1, "SOUTH"],
      ["show_cabinet", 7.6, 0, -2.6, "EAST", { solid: true }],
      ["mk_wallhang", 13.3, 1.2, -4.7, "WEST"],
      ["plant_snake", 13.05, 0, -4.05, "SOUTH", { solid: [-0.15, 0.15, -0.15, 0.15], plant: true }],
    ]);
  }

  /** Shoes inside the door and the wooden frame of the bedroom's door. */
  function doorDecor(K) {
    P.HomeFurn.cabinet(K, 7.6, -0.55, 8.0, -0.12, 0.5, 0x9a6436);
    K.solid(7.6, 8.0, -0.55, -0.12, "prop");
    P.HomePlace.rows(K, [["plant_hang", 7.85, 2.7, -1.2, "SOUTH", { s: 0.8 }]]);
    const f = P.HomePlan.BED_DOOR;
    [f[0], f[1] - 0.05].forEach((x) =>
      K.aabb("wood", x, 0, -3.72, x + 0.05, 2.15, -3.48, 0x5a3a22),
    );
    K.aabb("wood", f[0] + 0.05, 2.1, -3.72, f[1] - 0.05, 2.15, -3.48, 0x5a3a22);
  }

  /** Build the HDB home's dress. `G` collects the dynamic signs. Returns nothing; the plan has the spots. */
  function dress(K, G) {
    NEIGHBOURS.forEach((n) => neighbour(K, G, n));
    corridorThings(K);
    stairs(K, G);
    homeDoor(K, G);
    view(K);
    living(K);
    windowSide(K);
    dining(K);
    doorDecor(K);
    P.HomePlace.kitchen(K, { tile: 0xd7e6df, front: 0x8fc7b5 });
    P.HomePlace.bath(K);
    P.HomePlace.living(K, "hdb");
    P.HomePlace.bedroom(K, {
      wood: 0xc99a66,
      bed: { sheet: 0xf6f3ec, pillow: 0xf2a7c3, cover: 0x4a86c5, cover2: 0xf6d66a },
      drapes: [0x4a86c5, 0xf2c440],
    });
  }

  /**
   * Where the family eats and rests (local coordinates, see world/home.js `mealOf`): five dining chairs round
   * the table (the three on the south side face north, the two on the north side face south), the sofa's
   * three seats (it faces the TV on the west wall), the cook's spot at the kitchen counter.
   */
  const CHAIR = 0.46;
  /** From a chair's centre back to its slats, and forward to its edge (model "dining_chair"). */
  const CHAIR_FIT = { back: 0.155, front: 0.21 };
  const MEAL = {
    table: { x: 11.2, z: -6.6, top: 0.75 },
    seats: [
      { x: 10.7, z: -7.55, y: CHAIR, heading: 0 },
      { x: 11.7, z: -7.55, y: CHAIR, heading: 0 },
      { x: 11.9, z: -5.65, y: CHAIR, heading: PI },
      { x: 11.2, z: -5.65, y: CHAIR, heading: PI },
      { x: 10.5, z: -5.65, y: CHAIR, heading: PI },
    ].map((s) => Object.assign(s, CHAIR_FIT)),
    // model "sofa3": three seats 0.62 apart, tops at 0.44, 0.42 from the front edge to the back cushions
    sofa: [-7.52, -6.9, -6.28].map((z) => ({
      x: 6.79,
      z,
      y: 0.44,
      heading: -PI / 2,
      back: 0.18,
      flat: 0.17,
      front: 0.22,
    })),
    cushion: [],
    kitchen: { x: 10.9, z: -1.4, heading: 0 },
    extras: ["cup"],
  };

  P.HomeHdb = { STYLE, dress, MEAL };
})((window.KQ = window.KQ || {}));
