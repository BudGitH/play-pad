/* ============================================================================
 * FILE: home-hdb.js
 * PURPOSE: The kampung home (KQ.WorldParts.HomeHdb): an HDB flat on the 7th floor of Block 118. The
 *          open-air common corridor (parapet and railing with a view of the neighbouring blocks, shoe
 *          racks, neighbours' wooden doors with metal gates and unit numbers, potted plants, the
 *          stairwell door) and the flat itself (sofa, TV console, dining table, kitchen, laundry pole
 *          outside the window, window grilles, ceiling fan, family photo, a rolled prayer mat, and the
 *          hero's bedroom with bed, wardrobe, desk and a window).
 * BUSINESS CONTEXT: PLAY-016 H1, H3 (Kampung home).
 * DEPENDENCIES: home-plan.js (the plan), home-furn.js, home-kit.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Plan = () => P.HomePlan;
  const Furn = () => P.HomeFurn;
  const PI = Math.PI;

  /** Palette of the HDB home. */
  const STYLE = {
    carFloor: 0xbdb5a6,
    carWall: 0xc9ccd0,
    corrFloor: ["terrazzo", 0xe6d8c0],
    corrWall: 0xc8eed8,
    wall: 0xf7efe0,
    wallBed: 0xdbe8f4,
    floor: ["tiles", 0xeadfc8],
    bar: 0x9a6b3f,
    grille: true,
    livingWins: [
      [5.2, 8.6, 0.9, 2.2],
      [10.8, 12.4, 0.9, 2.2],
    ],
    bathWall: 0xdcecee,
    bathFloor: 0xcfdadb,
  };

  /** A wooden flat door with a metal gate leaf and a unit-number plate, on the corridor wall at x. */
  function neighbourDoor(K, G, x, unit) {
    K.box("wood", x, 1.05, 0.13, 0.95, 2.1, 0.06, 0x8a5a34);
    K.box("metal", x, 1.05, 0.17, 0.99, 2.14, 0.02, 0x7d868e);
    K.plane("railing", x, 1.05, 0.19, 0.95, 2.05, 0, 0xcfd5da);
    K.aabb("paint", x - 0.55, 0, 0.1, x + 0.55, 0.06, 0.2, 0xb9b09c);
    P.HomeKit.plateAt(
      G,
      K,
      { text: unit, w: 160, h: 64, px: 38, edge: "#8a6a3a" },
      x,
      2.32,
      0.2,
      0.42,
      0.17,
      0,
    );
  }

  /** Low shoe rack on the corridor wall with a few pairs of shoes. */
  function shoeRack(K, x) {
    K.box("metal", x, 0.25, 0.23, 0.7, 0.5, 0.26, 0x9aa3ab);
    [0x2a2a2a, 0x3f6fb0, 0xd9663a].forEach((c, k) =>
      K.box("paint", x - 0.22 + k * 0.22, 0.53, 0.23, 0.13, 0.05, 0.22, c),
    );
    K.solid(x - 0.35, x + 0.35, 0, 0.37, "prop");
  }

  /** Parapet, railing and the view: a low wall along the open side, other blocks in the distance. */
  function view(K) {
    const c = Plan().CORR;
    K.aabb("plaster", c.x0 + 0.1, 0, c.z1, c.x1 - 0.1, 1.0, c.z1 + 0.14, 0xf8f4ea);
    K.aabb("paint", c.x0 + 0.1, 0.82, c.z1, c.x1 - 0.1, 0.9, c.z1 + 0.16, 0x22a892);
    K.plane("railing", (c.x0 + c.x1) / 2, 1.2, c.z1 + 0.07, c.x1 - c.x0, 0.4, 0, 0x8d949a);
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
  }

  /** Everything on the corridor: doors, racks, plants, the stairwell door, the home door and its sign. */
  function corridorDress(K, G) {
    [
      [-4.2, "07-310"],
      [15.6, "07-314"],
      [19.8, "07-316"],
    ].forEach((d) => neighbourDoor(K, G, d[0], d[1]));
    [-3.0, 7.0, 17.9].forEach((x) => shoeRack(K, x));
    Furn().plant(K, 21.3, 0.5, 1.2);
    Furn().plant(K, -5.9, 1.5, 1.0);
    K.box("metal", -6.36, 1.05, 0.95, 0.06, 2.1, 0.9, 0x7a8a82);
    P.HomeKit.plateAt(
      G,
      K,
      { text: "STAIRS", sub: "Tangga", w: 192, h: 96, px: 40, edge: "#2f7f55" },
      -6.32,
      2.35,
      0.95,
      0.5,
      0.25,
      PI / 2,
    );
    homeDoor(K, G);
    view(K);
  }

  /** The hero's own door: gate swung open against the wall, the open wooden door inside, the nameplate. */
  function homeDoor(K, G) {
    K.aabb("wood", 8.1, 0, -0.12, 8.15, 2.15, 0.12, 0x5a3a22);
    K.aabb("wood", 9.05, 0, -0.12, 9.1, 2.15, 0.12, 0x5a3a22);
    K.aabb("wood", 8.15, 2.1, -0.12, 9.05, 2.15, 0.12, 0x5a3a22);
    K.box("wood", 8.95, 1.05, -0.62, 0.05, 2.1, 0.9, 0x8a5a34);
    K.plane("railing", 7.55, 1.05, 0.16, 0.9, 2.05, 0, 0xcfd5da);
    P.HomeKit.plateAt(
      G,
      K,
      {
        text: "07-312",
        sub: "Rumah / Home",
        w: 256,
        h: 128,
        px: 50,
        edge: "#d6336c",
        bg: "#fff1f4",
      },
      8.6,
      2.38,
      0.13,
      0.78,
      0.39,
      0,
    );
  }

  /** A window with a painted steel grille and the laundry pole poking out of it (north wall of the living room). */
  function laundry(K, x) {
    K.plane("glass", x, 1.55, -10.2, 3.2, 1.3, 0, 0xffffff);
    K.plane("railing", x, 1.55, -10.1, 3.2, 1.3, 0, 0xf4f1ea);
    [-0.5, 0.0, 0.5].forEach((o, i) => {
      K.box("wood", x + o, 2.0, -11.2, 0.035, 0.035, 2.2, 0xc9b37a);
      K.aabb("metal", x + o - 0.03, 1.97, -10.36, x + o + 0.03, 2.5, -10.3, 0x8a9096); // the pole's holder on the wall
      K.box(
        "paint",
        x + o,
        1.64,
        -10.9 - i * 0.2,
        0.015,
        0.7,
        0.4,
        [0xd94f4f, 0x3f7fd0, 0xf2d24b][i],
      );
    });
  }

  /** The living and dining room: TV, sofa, tables, dining set, sideboard, photo, fan and plants. */
  function living(K) {
    const F = Furn();
    F.tv(K, 2.7, -6.9, { console: 0x6b4a2f });
    F.sofa(K, 7.4, -6.9, 2.3, { body: 0x8a5a44, arm: 0x7a4a36, seat: 0xa66e54 });
    F.rug(K, 5.3, -6.9, 3.2, 2.2, 0xc65a4a, "paint");
    F.table(K, 4.7, -6.9, 1.0, 0.55, 0.4, { top: 0xb88a5a, leg: 0x6b4a2f });
    F.table(K, 11.2, -6.6, 1.5, 0.9, 0.75, { top: 0xc79a62, leg: 0x6b4a2f });
    [10.5, 11.2, 11.9].forEach((x) => F.chair(K, x, -5.65, 0x6b4a2f, 0xd9b27a, 1));
    [10.7, 11.7].forEach((x) => F.chair(K, x, -7.55, 0x6b4a2f, 0xd9b27a, -1));
    Furn().cabinet(K, 12.8, -7.6, 13.3, -6.3, 0.8, 0x8a5a34);
    K.solid(12.8, 13.3, -7.6, -6.3, "prop");
    F.frame(K, 13.28, 1.55, -6.95, 0.6, 0.45, -PI / 2, 0xe8c7a0);
    K.box("paint", 2.9, 0.35, -5.4, 0.14, 0.7, 0.14, 0x2f7f55); // the rolled prayer mat
    K.box("gold", 2.9, 0.5, -5.4, 0.15, 0.03, 0.15, 0xd9b04a);
    F.fan(K, 7.5, -6.8, K.H);
    F.plant(K, 3.1, -9.6, 1.2);
    laundry(K, 6.9);
    K.plane("glass", 11.6, 1.55, -10.2, 1.6, 1.3, 0, 0xffffff); // the bathroom's window
    K.plane("railing", 11.6, 1.55, -10.1, 1.6, 1.3, 0, 0xf4f1ea);
  }

  /** A wall clock face (drawn on a canvas). */
  function drawClock(c) {
    c.fillStyle = "#fffaf0";
    c.beginPath();
    c.arc(64, 64, 58, 0, PI * 2);
    c.fill();
    c.strokeStyle = "#3b2f25";
    c.lineWidth = 8;
    c.stroke();
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(64, 64);
    c.lineTo(64, 28);
    c.moveTo(64, 64);
    c.lineTo(88, 74);
    c.stroke();
  }

  /** The clock and the calendar on the living room's north wall, curtains at its windows. */
  function wallDecor(K, G) {
    const Kit = P.HomeKit;
    const clock = Kit.signMesh(Kit.signCanvas(128, 128, drawClock), 0.42, 0.42);
    clock.position.set(9.6 + K.ox, 2.05, -10.08 + K.oz);
    G.add(clock);
    const cal = {
      text: "DEC",
      sub: "2026",
      w: 128,
      h: 160,
      px: 40,
      edge: "#c0392b",
      bg: "#ffffff",
    };
    Kit.plateAt(G, K, cal, 4.0, 1.7, -10.09, 0.34, 0.42, 0);
    [3.25, 8.5].forEach((x, i) =>
      K.box("paint", x, 1.35, -10.06, 0.22, 1.9, 0.08 + (i % 2) * 0.01, 0xe8b4a0),
    );
  }

  /** A shoe rack inside the front door and the wooden frame of the bedroom door. */
  function doorDecor(K) {
    Furn().cabinet(K, 7.6, -0.55, 8.0, -0.12, 0.5, 0x6b4a2f);
    K.solid(7.6, 8.0, -0.55, -0.12, "prop");
    [0x2a2a2a, 0xd9663a].forEach((c, k) =>
      K.box("paint", 7.8, 0.53, -0.4 + k * 0.2, 0.2, 0.05, 0.12, c),
    );
    const f = P.HomePlan.BED_DOOR;
    [f[0], f[1] - 0.05].forEach((x) =>
      K.aabb("wood", x, 0, -3.72, x + 0.05, 2.15, -3.48, 0x5a3a22),
    );
    K.aabb("wood", f[0] + 0.05, 2.1, -3.72, f[1] - 0.05, 2.15, -3.48, 0x5a3a22);
  }

  /** Kitchen corner (south-east of the flat), shoe cabinet by the door. */
  function kitchen(K) {
    const F = Furn();
    F.kitchen(K, 10.2, 12.5, -0.1, { base: 0xe8e2d4, top: 0xf2ece0, wall: 0xf7f1e4, dir: -1 });
    F.fridge(K, 12.6, 13.3, -1.45, -0.75, 0xd8dde2);
    Furn().cabinet(K, 9.35, -0.5, 10.1, -0.12, 0.95, 0x7a5236);
    K.solid(9.35, 10.1, -0.5, -0.12, "prop");
    [10.9, 11.9].forEach((x) => F.stool(K, x, -3.0, 0x6b4a2f, 0xc79a62));
  }

  /** The hero's bedroom: bed, wardrobe, desk, rug, prayer mat, bedside lamp, a poster. */
  function bedroom(K) {
    const F = Furn();
    F.bed(K, 2.8, -1.9, {
      frame: 0x8a5a34,
      sheet: 0xf2f0ea,
      pillow: 0xf2a7c3,
      cover: 0x4a86c5,
      cover2: 0xf6d66a,
    });
    F.wardrobe(K, 7.4, -2.9, -0.9, { body: 0xb88a5a, door: 0xd2a26a });
    F.desk(K, 5.6, 6.9, -0.72, { top: 0xc79a62, leg: 0x6b4a2f, seat: 0x4a7ab8, chairDz: -0.5 });
    F.rug(K, 4.3, -2.9, 1.9, 0.8, 0x4a86c5, "paint");
    K.aabb("paint", 4.9, 0.025, -3.3, 5.3, 0.045, -2.5, 0x2f7f55); // prayer mat
    Furn().cabinet(K, 2.75, -0.9, 3.2, -0.45, 0.45, 0x8a5a34);
    K.aabb("lamp", 2.85, 0.45, -0.78, 3.05, 0.65, -0.58, 0xffe6a8);
    K.solid(2.75, 3.2, -0.9, -0.45, "prop");
    F.frame(K, 4.2, 1.7, -3.49, 1.0, 0.7, 0, 0xf2c14e);
  }

  /** Build the HDB home's dress. `G` collects the dynamic signs. Returns nothing; the plan has the spots. */
  function dress(K, G) {
    corridorDress(K, G);
    living(K);
    wallDecor(K, G);
    doorDecor(K);
    kitchen(K);
    bedroom(K);
  }

  /**
   * Where the family eats and rests (local coordinates, see world/home.js `mealOf`): five dining chairs round
   * the table (the three on the south side face north, the two on the north side face south), the sofa's
   * three seats (it faces the TV on the west wall), the cook's spot at the kitchen counter.
   */
  const CHAIR = 0.46;
  /** From a chair's centre back to the slats (home-furn.js chair: rear rail 0.17 behind, 0.012 thick). */
  const CHAIR_BACK = 0.155;
  /** The sofa's seat cushion top, and from a seat's centre back to the back cushion's face (home-furn.js sofa). */
  const SOFA_TOP = 0.44;
  const SOFA_BACK = 0.18;
  const MEAL = {
    table: { x: 11.2, z: -6.6, top: 0.75 },
    seats: [
      { x: 10.7, z: -7.55, y: CHAIR, heading: 0 },
      { x: 11.7, z: -7.55, y: CHAIR, heading: 0 },
      { x: 11.9, z: -5.65, y: CHAIR, heading: PI },
      { x: 11.2, z: -5.65, y: CHAIR, heading: PI },
      { x: 10.5, z: -5.65, y: CHAIR, heading: PI },
    ].map((s) => Object.assign(s, { back: CHAIR_BACK, front: 0.21 })),
    sofa: [-7.65, -6.9, -6.15].map((z) => ({
      x: 6.8,
      z,
      y: SOFA_TOP,
      heading: -PI / 2,
      back: SOFA_BACK,
      flat: 0.165,
      front: 0.2, // the cushion is 0.5 deep but its front edge is rounded (0.095); the shins must clear the base, which is flush with it
    })),
    cushion: [],
    kitchen: { x: 11.35, z: -1.4, heading: 0 },
    extras: ["cup"],
  };

  P.HomeHdb = { STYLE, dress, MEAL };
})((window.KQ = window.KQ || {}));
