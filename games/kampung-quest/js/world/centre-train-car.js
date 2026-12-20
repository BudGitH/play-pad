/* Kampung Quest — one MRT carriage, hollow and furnished (KQ.WorldParts.CentreTrainCar.build): a white body with a
   red band and a dark window band, a rounded roofline with air-conditioning pods, bogies with real wheels on the rails,
   an under-floor skirt, an inter-car bellows, a cab front on the end cars, and inside: bench seats, poles, overhead
   rails with straps, ceiling lights and a few simple commuters. Local frame: x along the train, z across (+z = the
   platform side), y up from the rails. The platform-side doors of every car are sliding leaves (one InstancedMesh in
   centre-train.js, in line with the platform screen doors); the far-side doors are closed panels. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const CAR = 11.5;
  const HALF = CAR / 2;
  const WALL = 1.45;
  const FLOOR = 0.6;
  const TOP = 3.15;
  /** Door centres in the car frame and the half-width of the opening. */
  const DOORS = [-3.4, 3.4];
  const GAP = 0.75;
  /** Where the sliding door leaves hang: just outside the wall (z) and their size. */
  const LEAF_Z = WALL + 0.075;
  const WHEEL_R = 0.21;

  /** The x ranges of wall between the doors and the car ends: [[a, b], ...]. */
  function spans() {
    const out = [];
    let from = -HALF + 0.1;
    DOORS.forEach((d) => {
      out.push([from, d - GAP]);
      from = d + GAP;
    });
    out.push([from, HALF - 0.1]);
    return out;
  }

  /** One side wall (s = +1 platform side): skirt, stripe, window band with mullions, roof rail, door headers. */
  function side(B, x, s, closedDoors) {
    const z = s * WALL;
    spans().forEach(([a, b]) => {
      B.aabb("plastic", x + a, FLOOR, z - 0.05, x + b, 1.15, z + 0.05, 0xf2f3f4);
      B.aabb("plastic", x + a, 1.15, z - 0.055, x + b, 1.4, z + 0.055, 0xc0392b);
      B.aabb("plastic", x + a, 2.75, z - 0.05, x + b, TOP, z + 0.05, 0xf2f3f4);
      B.plane("glass", x + (a + b) / 2, 2.07, z, b - a, 1.35, s > 0 ? 0 : Math.PI);
      for (let m = a; m <= b + 0.01; m += 1.3)
        B.aabb("dark", x + m - 0.04, 1.4, z - 0.06, x + m + 0.04, 2.75, z + 0.06, 0x20303c);
    });
    DOORS.forEach((d) => {
      B.aabb("plastic", x + d - GAP, 2.5, z - 0.05, x + d + GAP, TOP, z + 0.05, 0xf2f3f4);
      if (closedDoors) {
        B.aabb("plastic", x + d - GAP, FLOOR, z - 0.04, x + d + GAP, 2.5, z + 0.04, 0xe4e6e8);
        B.plane("glass", x + d, 1.9, z + s * 0.05, GAP * 2 - 0.2, 1.1, s > 0 ? 0 : Math.PI);
      }
    });
  }

  /** The end wall of an end car: a red nose below a big windscreen, a destination board, head or tail lamps, a skirt. */
  function end(B, x, e) {
    const xe = x + e * (HALF - 0.1);
    const lamp = e > 0 ? 0xffffff : 0xffe0a0;
    B.aabb("plastic", xe - 0.05, FLOOR, -WALL, xe + 0.05, TOP, WALL, 0xf2f3f4);
    B.aabb(
      "plastic",
      xe - 0.055 + e * 0.02,
      FLOOR,
      -WALL,
      xe + 0.055 + e * 0.02,
      1.35,
      WALL,
      0xc0392b,
    );
    B.aabb(
      "dark",
      xe - 0.055 + e * 0.025,
      1.55,
      -1.05,
      xe + 0.055 + e * 0.025,
      2.75,
      1.05,
      0x20303c,
    );
    B.aabb("lamp", xe + e * 0.03, 2.8, -0.5, xe + e * 0.08, 3.0, 0.5, 0xffb347);
    [-1, 1].forEach((z) =>
      B.aabb(
        "lamp",
        xe + e * 0.06,
        0.8,
        z * 0.95 - 0.14,
        xe + e * 0.1,
        1.05,
        z * 0.95 + 0.14,
        lamp,
      ),
    );
    B.aabb("dark", xe + e * 0.03, 0.5, -WALL, xe + e * 0.12, 0.7, WALL, 0x2a2c2e);
  }

  /** Bench seats along both walls (blue, with priority seats at the ends in orange). */
  function seats(B, x) {
    const runs = [
      [-5.35, -4.25],
      [-2.55, 2.55],
      [4.25, 5.35],
    ];
    [-1, 1].forEach((s) =>
      runs.forEach(([a, b], k) => seatRun(B, x, s, a, b, k === 1 ? 0x2a63b0 : 0xd9822b)),
    );
  }

  /** One bench run on side `s`: the dark frame, the cushion and the back rest. */
  function seatRun(B, x, s, a, b, col) {
    const zl = Math.min(s * 0.9, s * 1.35);
    const zh = Math.max(s * 0.9, s * 1.35);
    B.aabb("dark", x + a, FLOOR, zl, x + b, 0.95, zh, 0x3a3f44);
    B.aabb("plastic", x + a, 0.95, zl, x + b, 1.05, zh, col);
    B.aabb(
      "plastic",
      x + a,
      1.05,
      Math.min(s * 1.3, s * 1.38),
      x + b,
      1.55,
      Math.max(s * 1.3, s * 1.38),
      col,
    );
  }

  /** Vertical poles, overhead rails and hanging straps. */
  function grips(B, x) {
    [
      [-1.6, 0],
      [1.6, 0],
      [-2.55, 0.95],
      [2.55, -0.95],
      [-2.55, -0.95],
      [2.55, 0.95],
    ].forEach(([px, pz]) =>
      B.cyl("chrome", x + px, (FLOOR + TOP) / 2, pz, 0.04, TOP - FLOOR, 8, 0xdfe3e6),
    );
    [-0.62, 0.62].forEach((z) => {
      B.aabb("chrome", x - 5.2, 2.62, z - 0.025, x + 5.2, 2.68, z + 0.025, 0xdfe3e6);
      for (let g = -4.8; g <= 4.81; g += 0.8) {
        B.aabb("plastic", x + g - 0.01, 2.1, z - 0.01, x + g + 0.01, 2.62, z + 0.01, 0x2a2c2e);
        B.aabb("plastic", x + g - 0.08, 1.96, z - 0.02, x + g + 0.08, 2.1, z + 0.02, 0xf2c230);
      }
    });
    for (let l = -4; l <= 4; l += 4)
      B.aabb("lamp", x + l - 1.3, TOP - 0.05, -0.2, x + l + 1.3, TOP, 0.2, 0xfff6dc);
  }

  /** A simple commuter: legs, body, head; seated on a bench or standing (an arm up to a strap). */
  function person(B, x, z, face, col, seated) {
    const y = seated ? FLOOR + 0.45 : FLOOR;
    const skin = [0xe0ac84, 0xb97a56, 0x8d5a3b, 0xf0c9a6][Math.floor(Math.abs(x * 7 + z * 3)) % 4];
    const c = Math.cos(face);
    const s = Math.sin(face);
    const off = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
    const [lx, lz] = off(0, seated ? 0.25 : 0);
    B.aabb(
      "dark",
      lx - 0.17,
      y,
      lz - 0.17,
      lx + 0.17,
      y + (seated ? 0.1 : 0.85),
      lz + 0.17,
      0x2f3540,
    );
    if (seated) B.aabb("dark", lx - 0.17, y, lz - 0.1, lx + 0.17, y + 0.1, lz + 0.35, 0x2f3540);
    B.aabb(
      "paint",
      x - 0.2,
      y + (seated ? 0.1 : 0.85),
      z - 0.14,
      x + 0.2,
      y + (seated ? 0.65 : 1.4),
      z + 0.14,
      col,
    );
    B.geo(
      "plastic",
      P.cached("trainHead", () => new THREE.SphereGeometry(0.13, 10, 8)),
      P.compose(x, y + (seated ? 0.8 : 1.55), z, 0, 1, 1, 1),
      skin,
    );
    if (!seated) B.aabb("paint", x + 0.17, y + 1.2, z - 0.04, x + 0.23, 2.1, z + 0.04, col);
  }

  /** The people of one car: a few seated, two standing (never near the middle car's spot where the hero stands). */
  function people(B, x, k) {
    const cols = [0xd9392b, 0x2f7d4f, 0xe8a02a, 0x7b3f9e, 0x2a63b0, 0xf2f2ee, 0x1a8c7a];
    [
      [-1.6, 1.1, Math.PI],
      [0.2, -1.1, 0],
      [-4.8, -1.1, 0],
      [4.8, 1.1, Math.PI],
      [1.9, 1.1, Math.PI],
    ].forEach(([dx, z, f], i) => {
      if ((i + k) % 3 === 2) return;
      person(B, x + dx, z * 0.98, f, cols[(i * 2 + k) % cols.length], true);
    });
    if (k !== 1) person(B, x - 0.4, 0.2, Math.PI / 2, cols[(k + 3) % cols.length], false);
  }

  /** One wheel on the rail line at (x, z): a short cylinder lying across the car. */
  function wheel(B, x, z) {
    const geo = P.cached("trainWheel", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 12));
    B.geo(
      "metal",
      geo,
      P.compose(x, 0.15 + WHEEL_R, z, [Math.PI / 2, 0, 0], WHEEL_R * 2, 0.1, WHEEL_R * 2),
      0x8a9096,
    );
  }

  /** The two bogies (frame, four wheels each) and the equipment box under the floor. */
  function underframe(B, x) {
    [-3.9, 3.9].forEach((b) => {
      B.aabb("dark", x + b - 1.1, 0.3, -0.95, x + b + 1.1, 0.46, 0.95, 0x2a2c2e);
      [-0.6, 0.6].forEach((a) => [-0.72, 0.72].forEach((z) => wheel(B, x + b + a, z)));
      [-0.6, 0.6].forEach((a) =>
        B.aabb("dark", x + b + a - 0.04, 0.3, -0.72, x + b + a + 0.04, 0.4, 0.72, 0x3a3f44),
      );
    });
    B.aabb("dark", x - 1.9, 0.26, -0.85, x + 1.9, 0.5, 0.85, 0x2f3438);
    [-1, 1].forEach((s) =>
      B.aabb("dark", x - 2.4, 0.4, s * 1.18 - 0.03, x + 2.4, 0.6, s * 1.18 + 0.03, 0x3a3f44),
    );
  }

  /** The roofline: white eaves, two sloped shoulders, a metal spine with two air-conditioning pods. */
  function roof(B, x) {
    B.aabb(
      "plastic",
      x - HALF + 0.1,
      TOP,
      -WALL - 0.05,
      x + HALF - 0.1,
      TOP + 0.12,
      WALL + 0.05,
      0xf2f3f4,
    );
    [-1, 1].forEach((s) => {
      B.box("plastic", x, TOP + 0.22, s * 1.12, CAR - 0.2, 0.08, 0.6, 0xe9ebed, [s * 0.4, 0, 0]);
    });
    B.aabb("plastic", x - HALF + 0.1, TOP + 0.12, -0.9, x + HALF - 0.1, TOP + 0.3, 0.9, 0xe4e6e8);
    [-2.6, 2.6].forEach((p) =>
      B.aabb("metal", x + p - 1.0, TOP + 0.3, -0.6, x + p + 1.0, TOP + 0.55, 0.6, 0x8a9096),
    );
  }

  /** The dark rubber bellows that closes the 0.2 m gap between two cars (built on each car's +x end except the last). */
  function bellows(B, x) {
    B.aabb("dark", x + HALF - 0.14, FLOOR, -1.3, x + HALF + 0.14, TOP, 1.3, 0x2a2c2e);
  }

  /** Build one car at x (e = -1 / +1 for an end car's outer end, 0 for a middle one; k = its index, 0..2). */
  function build(B, x, e, k) {
    B.aabb("dark", x - HALF + 0.1, 0.5, -WALL, x + HALF - 0.1, FLOOR, WALL, 0x6d6f73);
    underframe(B, x);
    roof(B, x);
    side(B, x, -1, true);
    side(B, x, 1, false);
    if (e) end(B, x, e);
    else if (k < 2) bellows(B, x);
    if (e < 0) bellows(B, x);
    seats(B, x);
    grips(B, x);
    people(B, x, k);
  }

  P.CentreTrainCar = { build, DOORS, GAP, CAR, FLOOR, WALL, LEAF_Z };
})((window.KQ = window.KQ || {}));
