/* ============================================================================
 * FILE: home-makkah.js
 * PURPOSE: The Makkah home (KQ.WorldParts.HomeMakkah): a flat on the 6th floor of a mid-rise
 *          apartment block. Marble-floored, enclosed corridor (mashrabiya windows, dark wooden doors
 *          with brass numbers, a bench and plants) and the flat: a majlis living room (floor
 *          cushions round the walls, a patterned rug, a Qur'an on a rehal stand, a dallah and cups on a
 *          tray, arched mashrabiya windows), a kitchen corner, and the hero's bedroom.
 * BUSINESS CONTEXT: PLAY-016 H2, H3 (Makkah home). Modest, no pictures of people, no lettering other
 *   than the unit numbers and the "Rumah / Home" plate.
 * DEPENDENCIES: home-plan.js, home-furn.js, home-kit.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Plan = () => P.HomePlan;
  const Furn = () => P.HomeFurn;
  const PI = Math.PI;
  const TEAL = 0x2f7f7a;

  /** Palette of the Makkah home. */
  const STYLE = {
    carFloor: 0xe2d8c0,
    carWall: 0xd8c9a0,
    corrFloor: ["marble", 0xeee4cf],
    corrWall: 0xf1e6cf,
    wall: 0xf4ead6,
    wallBed: 0xf0e4cc,
    floor: ["marble", 0xf2e9d6],
    bar: 0x6b4a2f,
    bathWall: 0xe6efe9,
    bathFloor: 0xd9d4c4,
    grille: false,
    livingWins: [
      [5.2, 8.6, 0.9, 2.3],
      [10.8, 12.4, 0.9, 2.3],
    ],
  };

  /** A dark wooden flat door with a brass number plate on the corridor wall at x. */
  function door(K, G, x, unit) {
    K.box("wood", x, 1.05, 0.07, 1.0, 2.1, 0.06, 0x4a2f1c);
    K.box("gold", x, 1.05, 0.11, 0.8, 1.9, 0.01, 0x5a3a22);
    K.box("gold", x + 0.38, 1.0, 0.12, 0.05, 0.05, 0.04, 0xd9b04a);
    P.HomeKit.plateAt(
      G,
      K,
      { text: unit, w: 160, h: 64, px: 38, edge: "#b8913a", bg: "#f8f1dc" },
      x,
      2.34,
      0.12,
      0.4,
      0.16,
      0,
    );
  }

  /** The enclosed corridor's south wall (mashrabiya windows), a bench, plants and the doors. */
  function corridorDress(K, G) {
    const c = Plan().CORR;
    const wins = [-3, 5, 13, 19].map((x) => [x - 0.9, x + 0.9, 0.7, 2.3]);
    P.HomeKit.wall(K, { axis: "x", at: c.z1, from: c.x0, to: c.x1, color: STYLE.corrWall, wins });
    wins.forEach((w) => {
      const x = (w[0] + w[1]) / 2;
      K.plane("lattice", x, 1.5, c.z1 - 0.1, 1.8, 1.6, PI, 0xffffff);
      K.plane("glass", x, 1.5, c.z1 - 0.02, 1.8, 1.6, PI, 0xffffff);
    });
    [
      [-4.2, "6-12"],
      [15.6, "6-14"],
      [19.8, "6-16"],
    ].forEach((d) => door(K, G, d[0], d[1]));
    Furn().cabinet(K, 12.4, 1.3, 13.8, 1.75, 0.45, 0x6b4a2f);
    K.solid(12.4, 13.8, 1.3, 1.75, "prop");
    Furn().plant(K, 21.2, 0.5, 1.2);
    Furn().plant(K, -5.9, 1.5, 1.0);
    homeDoor(K, G);
    [-3, 4, 11, 18].forEach((x) =>
      K.aabb("lamp", x - 0.4, K.H - 0.03, 0.7, x + 0.4, K.H, 1.1, 0xfff1d0),
    );
  }

  /** The hero's door: open dark door, brass number and the "Rumah / Home" plate. */
  function homeDoor(K, G) {
    K.aabb("wood", 8.05, 0, -0.12, 8.1, 2.15, 0.12, 0x3a2414);
    K.aabb("wood", 9.1, 0, -0.12, 9.15, 2.15, 0.12, 0x3a2414);
    K.aabb("wood", 8.1, 2.1, -0.12, 9.1, 2.15, 0.12, 0x3a2414);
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

  /** The Qur'an on a rehal (folding wooden stand) on a low table, a dallah and cups on a tray. */
  function treasures(K) {
    Furn().table(K, 4.4, -5.6, 0.8, 0.6, 0.38, { top: 0x6b4a2f, leg: 0x4a2f1c });
    K.box("wood", 4.4, 0.62, -5.6, 0.5, 0.02, 0.3, 0x8a5a34, 0);
    K.box("wood", 4.4 - 0.1, 0.54, -5.6, 0.04, 0.3, 0.3, 0x8a5a34);
    K.box("paint", 4.4, 0.7, -5.6, 0.42, 0.04, 0.3, 0x1f6b4a);
    K.box("gold", 4.4, 0.725, -5.6, 0.36, 0.005, 0.24, 0xd9b04a);
    Furn().table(K, 5.4, -8.4, 0.9, 0.9, 0.35, { top: 0x6b4a2f, leg: 0x4a2f1c });
    K.cyl("gold", 5.4, 0.37, -8.4, 0.34, 0.03, 16, 0xd9b04a);
    K.cyl("gold", 5.25, 0.52, -8.4, 0.09, 0.26, 12, 0xd9b04a);
    K.box("gold", 5.34, 0.55, -8.4, 0.18, 0.04, 0.04, 0xd9b04a);
    [0, 1, 2].forEach((i) =>
      K.cyl("plastic", 5.55 + i * 0.1, 0.4, -8.28 + (i % 2) * 0.1, 0.035, 0.06, 8, 0xf6f0e0),
    );
  }

  const BURGUNDY = 0x6e1f2c;
  const CREAM = 0xf0e2c0;

  /** One puffy upholstered cushion (rounded, a slight bulge), with a cream and a gold sadu stripe; a plain one is a bolster. */
  function padded(K, x0, z0, x1, z1, y1, stripe) {
    const S = P.HomeSoft;
    if (!stripe) {
      const r = Math.min((y1 - 0.02) / 2, (z1 - z0) / 2);
      S.bolster(K, "paint", [(x0 + x1) / 2, 0.02 + r, (z0 + z1) / 2], x1 - x0, r, 0x7d2736, "x");
      return;
    }
    const r = Math.min(0.1, (y1 - 0.02) / 2 - 0.005);
    S.rbox(K, "paint", [x0, 0.02, z0, x1, y1, z1], r, BURGUNDY, { floor: 0.2 });
    const xm = (x0 + x1) / 2;
    const zm = (z0 + z1) / 2;
    const along = x1 - x0 < z1 - z0; // a block longer in z: the stripe runs along z
    const band = (w, c, key, up) => {
      const b = along
        ? [xm - w, y1 - 0.004, z0 + 0.06, xm + w, y1 + up, z1 - 0.06]
        : [x0 + 0.06, y1 - 0.004, zm - w, x1 - 0.06, y1 + up, zm + w];
      S.rbox(K, key, b, 0.004, c, { tint: 0.02 });
    };
    band(0.035, CREAM, "paint", 0.008);
    band(0.012, 0xd9b04a, "gold", 0.012);
    S.shade(K, x0, z0, x1, z1);
  }

  /** Majlis: burgundy floor seats with cream-and-gold sadu stripes, backrests and armrest bolsters, a big rug. */
  function majlis(K) {
    Furn().rug(K, 8.0, -6.6, 3.8, 4.6, 0xffffff, "carpet");
    for (let i = 0; i < 6; i += 1) {
      const z = -9.2 + i * 0.9;
      padded(K, 2.75, z - 0.42, 3.05, z + 0.42, 0.62, true); // the backrest against the wall
      padded(K, 3.1, z - 0.42, 3.95, z + 0.42, 0.22, true); // the seat
    }
    for (let i = 0; i < 2; i += 1) {
      const z = -7.0 + i * 1.0; // the north-east corner is the bathroom
      padded(K, 12.95, z - 0.47, 13.25, z + 0.47, 0.62, true);
      padded(K, 12.1, z - 0.47, 12.9, z + 0.47, 0.22, true);
    }
    [-9.78, -4.3].forEach((z) => padded(K, 2.9, z - 0.18, 3.8, z + 0.18, 0.42, false)); // armrest bolsters
    K.solid(2.7, 3.9, -9.7, -3.8, "prop");
    K.solid(12.1, 13.3, -7.5, -5.5, "prop");
    Furn().plant(K, 3.2, -3.95, 1.3);
  }

  /** Arched, lattice-screened windows on the living room's north wall. */
  function windows(K) {
    [
      [6.9, 3.4],
      [11.6, 1.6],
    ].forEach((w) => {
      K.plane("glass", w[0], 1.6, -10.2, w[1], 1.4, 0, 0xffffff);
      K.plane("lattice", w[0], 1.6, -10.12, w[1], 1.4, 0, 0xffffff);
      K.aabb(
        "gold",
        w[0] - w[1] / 2 - 0.05,
        0.88,
        -10.3,
        w[0] + w[1] / 2 + 0.05,
        0.93,
        -10.1,
        0xd9b04a,
      );
      K.aabb(
        "gold",
        w[0] - w[1] / 2 - 0.05,
        2.3,
        -10.3,
        w[0] + w[1] / 2 + 0.05,
        2.35,
        -10.1,
        0xd9b04a,
      );
    });
  }

  /** Kitchen corner, as in the kampung flat but in a cooler white. */
  function kitchen(K) {
    Furn().kitchen(K, 10.2, 12.5, -0.72, { base: 0xf1ece0, top: 0xf4efe4, wall: 0xf7f2e8 });
    Furn().fridge(K, 12.6, 13.3, -1.45, -0.75, 0xe2e6ea);
    Furn().cabinet(K, 9.35, -0.5, 10.1, -0.12, 0.95, 0x4a2f1c);
    K.solid(9.35, 10.1, -0.5, -0.12, "prop");
  }

  /** The hero's bedroom: bed, wardrobe, desk, rug, prayer mat, a night light. */
  function bedroom(K) {
    const F = Furn();
    F.bed(K, 2.8, -1.9, { frame: 0x6b4a2f, sheet: 0xf4f1e8, pillow: 0xffffff });
    F.wardrobe(K, 7.4, -2.9, -0.9, { body: 0x8a6a4a, door: 0xb48a58 });
    F.desk(K, 5.0, 6.3, -0.72, { top: 0xb48a58, leg: 0x4a2f1c, seat: TEAL, chairDz: -0.5 });
    F.rug(K, 4.3, -2.9, 1.9, 0.8, 0xffffff, "carpet");
    K.aabb("paint", 4.9, 0.025, -3.3, 5.3, 0.045, -2.5, 0x1f6b4a);
    Furn().cabinet(K, 2.75, -0.9, 3.2, -0.45, 0.45, 0x6b4a2f);
    K.aabb("lamp", 2.85, 0.45, -0.78, 3.05, 0.65, -0.58, 0xffe6a8);
    K.solid(2.75, 3.2, -0.9, -0.45, "prop");
    K.plane("lattice", 4.2, 1.6, -3.49, 1.0, 0.7, 0, 0xffffff);
  }

  /** Build the Makkah home's dress. */
  function dress(K, G) {
    corridorDress(K, G);
    majlis(K);
    treasures(K);
    windows(K);
    kitchen(K);
    bedroom(K);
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
    cushion: [-8.3, -7.4, -5.6, -4.7].map((z) => ({
      x: 3.55,
      z,
      y: 0.22,
      heading: PI / 2,
      pose: "sit_cross",
    })),
    kitchen: { x: 11.35, z: -1.4, heading: 0 },
    extras: ["coffee", "dates"],
  };

  P.HomeMakkah = { STYLE, dress, MEAL };
})((window.KQ = window.KQ || {}));
