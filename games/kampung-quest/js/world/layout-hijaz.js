/* Kampung Quest — the plan of the Hijaz quarter (KQ.WorldParts.HIJAZ), PLAY-033: Makkah's new town, south of the old city
   (x -122..125, z 135..250, and the railway station down to z 276), reached by the street x = 80 and two passages between
   the hotels. Every x and z of the town is here; the buildings (holy-hijaz.js, holy-rail.js), the walk graph
   (hijaz-nav.js) and the map read it.
     north: a street (z = 152) with houses, the quarter mosque with its back to it (the Kaaba is due north of it)
     middle, all on the line z = 206, west to east: the cloth workshop and the garden, the lane of timber balconies, the
       fountain square with the great house on its south side, the covered souq, the gate, the coffee-pot roundabout
     south-east: the high-speed railway station; Madinah's smaller station is the same building turned round
   Units: metres, north = -Z, east = +X. A row of houses = { at: the line of the fronts, from, kinds, face }. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const PI = Math.PI;

  /** House widths along the street (hijaz_set.py), and how deep every house is. */
  const WIDTH = { a: 6.4, b: 5.6, c: 7.6 };
  const DEPTH = 9;

  /** A row along x whose fronts stand at z = `at`; `face` 1 looks south, -1 north. */
  const rowX = (from, at, face, kinds, shops) => ({ axis: "x", from, at, face, kinds, shops });
  /** A row along z whose fronts stand at x = `at`; `face` 1 looks east, -1 west. */
  const rowZ = (from, at, face, kinds, shops) => ({ axis: "z", from, at, face, kinds, shops });

  P.HIJAZ = {
    WIDTH,
    DEPTH,
    /** The two rectangles added to Makkah's play area. */
    areas: [
      { x0: -122, z0: 135, x1: 125, z1: 250 },
      { x0: 42, z0: 250, x1: 118, z1: 275.6 },
    ],
    road: { axis: "x", at: 152, from: -116, to: 73, w: 10 },
    axis: 206, // the line from the workshop to the roundabout
    circle: { x: 80, z: 206, island: 11, r: 18, walk: 21 },
    square: { x0: -23, x1: 23, z0: 181, z1: 232 },
    fountain: { x: 0, z: 206 },
    souq: { x0: 23, bays: 5, bay: 6.4, z0: 199.6, z1: 212.4 },
    gate: { x: 57.2 },
    lane: { x0: -60, x1: -23, z0: 201, z1: 211 },
    alley: { z0: 229, z1: 239 },
    mosque: { x: 0, z: 181 },
    bayt: { x: 0, z: 232 },
    workshop: { x: -88, z: 196 },
    garden: { x0: -116, x1: -66, z0: 216, z1: 248 },
    rows: [
      rowX(33, 199.6, 1, "cac", true), // the souq
      rowX(33, 212.4, -1, "acc", true),
      rowZ(186.8, 23, -1, "aa", true), // the corners of the square
      rowZ(212.4, 23, -1, "ca", true),
      rowZ(187, -23, 1, "ca"),
      rowZ(211, -23, 1, "ac"),
      rowX(-59, 201, 1, "abca", true), // the lane of timber balconies
      rowX(-59, 211, -1, "cbaa", true),
      rowX(-59, 229, 1, "bcab"), // the alley behind it
      rowX(-59, 239, -1, "acabcb"),
      rowX(-59, 164, -1, "bacab"), // the north street
      rowX(21.6, 164, -1, "acbaca"),
      rowZ(140, 94, -1, "cabac"), // the street from the old city, east side
      rowZ(186, 104, -1, "acbaca"), // behind the roundabout
    ],
    /** The high benches of the elders: [x, z, yaw] (a bench faces its yaw). */
    benches: [
      [-15.5, 194.2, 0],
      [15.5, 194.2, 0],
      [-8.4, 189.4, 0],
      [8.4, 189.4, 0],
      [-50, 201.9, 0],
      [-50.4, 210.1, PI],
      [-76, 209, 0],
      [-71, 225, PI / 2],
      [-71, 239, PI / 2],
    ],
    /** Food carts on the square: the front line of the counter, its trade (cook.js) and its dishes' place id. */
    carts: [
      { id: "hijaz_tamees", x: -13.5, z: 222.5, face: -1, trade: "t_bread", text: "TAMEES", sub: "Warm bread & shawarma", bg: "#8a3f1f", tint: 0xb5432f }, // prettier-ignore
      { id: "hijaz_qahwa", x: 13.5, z: 222.5, face: -1, trade: "t_coffee", text: "QAHWA", sub: "Coffee, tea and dates", bg: "#1f5f52", tint: 0x2f7f72 }, // prettier-ignore
    ],
  };

  /**
   * The two railway stations. The hall's front columns stand on z = `front`; `s` = 1 when the platform lies south of it,
   * -1 north. `cols` columns of 12 m from x = `x0`; the train waits with its nose (east end) at `nose` and leaves east,
   * into the tunnel mouth at x = `portal`; the line begins at the buffers, x = `stop`.
   */
  P.RAIL = {
    BAY: 12,
    makkah: { id: "makkah_station", city: "makkah", name: "MAKKAH", to: "MADINAH", x0: 50, cols: 6, front: 246, s: 1, nose: 113, stop: 30, portal: 131 }, // prettier-ignore
    madinah: { id: "madinah_station", city: "madinah", name: "MADINAH", to: "MAKKAH", x0: 652, cols: 4, front: -178, s: -1, nose: 712, stop: 629, portal: 729 }, // prettier-ignore
    /** The open line, far north-west of the city, where the ride through the desert is filmed. */
    desert: { x0: -540, x1: -132, z: -556 },
  };
  [P.RAIL.makkah, P.RAIL.madinah].forEach((r) => {
    r.x1 = r.x0 + (r.cols - 1) * 12;
    r.cx = (r.x0 + r.x1) / 2;
    r.at = (d) => r.front + r.s * d; // d metres in from the front columns
    r.edge = r.at(29.6); // the platform's edge
    r.track = r.at(31.6);
    r.out = r.s > 0 ? PI : 0; // the yaw that looks out of the front door
    r.in = r.s > 0 ? 0 : PI;
  });
})((window.KQ = window.KQ || {}));
