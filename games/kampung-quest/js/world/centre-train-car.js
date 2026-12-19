/* Kampung Quest — one MRT carriage, hollow and furnished (KQ.WorldParts.CentreTrainCar.build): floor, roof, side walls
   with windows and door gaps, bench seats, poles, overhead rails with straps, ceiling lights and a few simple
   commuters. Local frame: x along the train, z across (+z = the platform side), y up from the rails. The doors on the
   platform side of the middle car are separate sliding leaves (centre-train.js); every other door is a closed panel. */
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

  /** The end wall of an end car (closed, with a windscreen and the head or tail lamps). */
  function end(B, x, e) {
    const xe = x + e * (HALF - 0.1);
    B.aabb("plastic", xe - 0.05, FLOOR, -WALL, xe + 0.05, TOP, WALL, 0xf2f3f4);
    B.aabb("dark", xe - 0.055 + e * 0.02, 1.6, -1.0, xe + 0.055 + e * 0.02, 2.8, 1.0, 0x20303c);
    B.aabb("lamp", xe + e * 0.06, 0.9, -0.9, xe + e * 0.1, 1.2, -0.5, e > 0 ? 0xffffff : 0xffe0a0);
    B.aabb("lamp", xe + e * 0.06, 0.9, 0.5, xe + e * 0.1, 1.2, 0.9, e > 0 ? 0xffffff : 0xffe0a0);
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

  /** Build one car at x (e = -1 / +1 for an end car's outer end, 0 for a middle one; `mid` = the boarding car). */
  function build(B, x, e, mid, k) {
    B.aabb("dark", x - HALF + 0.2, 0.15, -1.2, x + HALF - 0.2, 0.5, 1.2, 0x2a2c2e);
    B.aabb("dark", x - HALF + 0.1, 0.5, -WALL, x + HALF - 0.1, FLOOR, WALL, 0x6d6f73);
    B.aabb(
      "plastic",
      x - HALF + 0.1,
      TOP,
      -WALL - 0.05,
      x + HALF - 0.1,
      TOP + 0.15,
      WALL + 0.05,
      0xf2f3f4,
    );
    B.aabb("metal", x - HALF + 0.4, TOP + 0.15, -1.0, x + HALF - 0.4, TOP + 0.4, 1.0, 0x8a9096);
    side(B, x, -1, true);
    side(B, x, 1, !mid);
    if (e) end(B, x, e);
    seats(B, x);
    grips(B, x);
    people(B, x, k);
  }

  P.CentreTrainCar = { build, DOORS, GAP, CAR, FLOOR, WALL };
})((window.KQ = window.KQ || {}));
