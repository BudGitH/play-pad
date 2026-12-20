/* ============================================================================
 * FILE: home-furn.js
 * PURPOSE: Furniture for the hero's home (KQ.WorldParts.HomeFurn): soft, rounded pieces (rounded boxes, tapered legs, puffy cushions; see home-soft.js) that merge
 *          into the home's Batch (bed, sofa, table, chairs, cabinets, TV, wardrobe, rugs, cushions ...).
 *          Every solid piece also adds a low collider so the hero walks round it (kind "prop", which
 *          never blocks the camera).
 * BUSINESS CONTEXT: PLAY-016 H3 (furnished living room, kitchen corner and bedroom, both cities).
 * DEPENDENCIES: home-kit.js (the builder K).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const F = (P.HomeFurn = {});
  const S = P.HomeSoft;

  /** The mattress, draped duvet with its folded-back roll, and two plump pillows. */
  function bedding(K, x0, z, o) {
    const w = 1.15;
    const len = 2.0;
    const z0 = z - w / 2;
    const z1 = z + w / 2;
    S.rbox(
      K,
      "paint",
      [x0 + 0.03, 0.38, z0 + 0.02, x0 + len - 0.02, 0.57, z1 - 0.02],
      0.08,
      o.sheet,
      { floor: 0.2 },
    );
    const M = Object.assign({}, K, { B: madeBatch(K) }); // the made-up bed: hidden while the hero sleeps
    S.cover(
      M,
      "paint",
      [x0 + 0.62, 0.6, z0 - 0.03, x0 + len + 0.02, 0, z1 + 0.03],
      0.17,
      o.cover || 0x3f7fb5,
    );
    S.bolster(M, "paint", [x0 + 0.66, 0.665, z], w + 0.02, 0.055, o.cover2 || 0xf3c85a, "z");
    S.pillowAt(K, "paint", [x0 + 0.24, 0.62, z], [0.42, 0.1, 0.46], o.pillow);
    S.pillowAt(K, "paint", [x0 + 0.1, 0.8, z + 0.4], [0.16, 0.42, 0.34], o.pillow);
  }

  /** The batch for what is hidden while sleeping (the made-up duvet and its roll); built by the world's home.js. */
  function madeBatch(K) {
    K.made = K.made || new P.Batch(P.Materials.UV_SCALES, null);
    return K.made;
  }

  /** A bed (single, head at the west wall x0): padded headboard, rounded mattress, plump pillows, a draped duvet. */
  F.bed = function (K, x0, z, o) {
    const w = 1.15;
    const len = 2.0;
    const z0 = z - w / 2;
    const z1 = z + w / 2;
    [
      [x0 + 0.08, z0 + 0.08],
      [x0 + 0.08, z1 - 0.08],
      [x0 + len - 0.08, z0 + 0.08],
      [x0 + len - 0.08, z1 - 0.08],
    ].forEach((p) => S.leg(K, "wood", p[0], p[1], 0, 0.16, 0.025, 0.04, o.frame));
    S.rbox(K, "wood", [x0, 0.13, z0, x0 + len, 0.4, z1], 0.035, o.frame);
    S.rbox(
      K,
      "paint",
      [x0 - 0.1, 0.25, z0 - 0.03, x0 + 0.04, 1.02, z1 + 0.03],
      0.06,
      o.head || 0xb89f86,
      { tint: 0.1 },
    );
    bedding(K, x0, z, o);
    S.shade(K, x0 - 0.1, z0, x0 + len, z1);
    K.solid(x0 - 0.06, x0 + len, z0, z1, "bed");
  };

  /** A wardrobe against the east wall (door faces west): rounded body, two inset doors, slim handles. */
  F.wardrobe = function (K, xWall, z0, z1, o) {
    const x0 = xWall - 0.6;
    const mid = (z0 + z1) / 2;
    S.rbox(K, "wood", [x0, 0.06, z0, xWall, 2.1, z1], 0.025, o.body);
    S.rbox(K, "paint", [x0 - 0.02, 0.12, z0 + 0.04, x0 + 0.02, 2.04, mid - 0.008], 0.014, o.door, {
      tint: 0.04,
    });
    S.rbox(K, "paint", [x0 - 0.02, 0.12, mid + 0.008, x0 + 0.02, 2.04, z1 - 0.04], 0.014, o.door, {
      tint: 0.04,
    });
    [-0.09, 0.09].forEach((d) =>
      S.bolster(K, "chrome", [x0 - 0.04, 1.05, mid + d], 0.28, 0.011, 0xdddddd, "y"),
    );
    [z0 + 0.06, z1 - 0.06].forEach((zz) =>
      [x0 + 0.08, xWall - 0.08].forEach((xx) =>
        S.leg(K, "wood", xx, zz, 0, 0.08, 0.025, 0.03, o.body),
      ),
    );
    S.shade(K, x0 - 0.05, z0, xWall, z1);
    K.solid(x0 - 0.05, xWall, z0, z1, "wardrobe");
  };

  /** A desk with a small chair (desk along the south wall z0): rounded top, apron, tapered legs, a monitor. */
  F.desk = function (K, x0, x1, z0, o) {
    const xm = (x0 + x1) / 2;
    S.rbox(K, "wood", [x0, 0.71, z0, x1, 0.745, z0 + 0.6], 0.016, o.top);
    S.rbox(K, "wood", [x0 + 0.05, 0.62, z0 + 0.04, x1 - 0.05, 0.71, z0 + 0.56], 0.012, o.leg);
    [x0 + 0.07, x1 - 0.07].forEach((x) =>
      [z0 + 0.07, z0 + 0.53].forEach((z) => S.leg(K, "wood", x, z, 0, 0.71, 0.018, 0.03, o.leg)),
    );
    S.rbox(K, "plastic", [xm - 0.22, 0.745, z0 + 0.1, xm + 0.22, 1.06, z0 + 0.14], 0.012, 0x2a2e36);
    S.rbox(
      K,
      "plastic",
      [xm - 0.12, 0.745, z0 + 0.25, xm + 0.12, 0.765, z0 + 0.4],
      0.008,
      0x3a3f48,
    );
    F.chair(K, xm, z0 + (o.chairDz || 1.0), o.leg, o.seat, o.chairDz < 0 ? -1 : 1);
    S.shade(K, x0, z0, x1, z0 + 0.6);
    K.solid(x0, x1, z0, z0 + 0.6, "prop");
  };

  /** A chair centred at (x, z): cushioned seat pad, tapered legs, a curved top rail and slats. */
  F.chair = function (K, x, z, wood, seat, back) {
    const b = back || 1;
    const zb = z + b * 0.17;
    S.rbox(K, "wood", [x - 0.2, 0.33, z - 0.2, x + 0.2, 0.37, z + 0.2], 0.012, wood);
    S.rbox(K, "paint", [x - 0.21, 0.36, z - 0.21, x + 0.21, 0.46, z + 0.21], 0.035, seat, {
      floor: 0.3,
    });
    [-0.17, 0.17].forEach((dx) =>
      [-0.17, 0.17].forEach((dz) => {
        const rear = dz * b > 0;
        S.leg(K, "wood", x + dx, z + dz, 0, rear ? 0.92 : 0.36, 0.016, rear ? 0.02 : 0.026, wood);
      }),
    );
    S.rbox(K, "wood", [x - 0.2, 0.8, zb - 0.02, x + 0.2, 0.93, zb + 0.02], 0.02, wood);
    [-0.1, 0, 0.1].forEach((dx) => S.leg(K, "wood", x + dx, zb, 0.5, 0.8, 0.012, 0.012, wood));
    S.shade(K, x - 0.2, z - 0.2, x + 0.2, z + 0.2);
    K.solid(x - 0.2, x + 0.2, z - 0.2, z + 0.2, "prop");
  };

  /** The seat cushions (seams between), the tilted back cushions and a scatter pillow for each seat. */
  function sofaSeats(K, x1, z0, n, span, o) {
    for (let i = 0; i < n; i += 1) {
      const za = z0 + 0.22 + i * span;
      const zm = za + span / 2;
      S.rbox(
        K,
        "paint",
        [x1 - 0.8, 0.26, za + 0.01, x1 - 0.3, 0.44, za + span - 0.01],
        0.095,
        o.seat,
        { floor: 0.3 },
      );
      S.rbox(
        K,
        "paint",
        [x1 - 0.42, 0.42, za + 0.02, x1 - 0.12, 0.88, za + span - 0.02],
        0.12,
        o.seat,
        { rot: [0, 0, 0.14], floor: 0.3 },
      );
      // a small scatter pillow against the arm side of the seat, so the person who sits there has the middle
      S.pillowAt(
        K,
        "paint",
        [x1 - 0.42, 0.66, zm + span * 0.36],
        [0.14, 0.3, 0.2],
        o.arm,
        [0, 0, 0.3],
      );
    }
  }

  /** A sofa facing west (back at the east edge x1), `len` long along z: seams, tilted back cushions, rolled arms. */
  F.sofa = function (K, x1, zc, len, o) {
    const z0 = zc - len / 2;
    const z1 = zc + len / 2;
    const n = Math.max(1, Math.round((len - 0.4) / 0.75));
    const span = (len - 0.44) / n;
    S.rbox(K, "paint", [x1 - 0.85, 0.1, z0, x1, 0.36, z1], 0.12, o.body);
    S.rbox(K, "paint", [x1 - 0.32, 0.3, z0, x1, 0.92, z1], 0.15, o.body);
    sofaSeats(K, x1, z0, n, span, o);
    [z0 + 0.11, z1 - 0.11].forEach((za) => {
      S.rbox(K, "paint", [x1 - 0.85, 0.2, za - 0.11, x1 - 0.2, 0.5, za + 0.11], 0.1, o.arm);
      S.bolster(K, "paint", [x1 - 0.52, 0.55, za], 0.66, 0.125, o.arm, "x");
    });
    [z0 + 0.1, z1 - 0.1].forEach((za) =>
      [x1 - 0.78, x1 - 0.08].forEach((xa) =>
        S.leg(K, "wood", xa, za, 0, 0.12, 0.02, 0.03, 0x4a2f1c),
      ),
    );
    S.shade(K, x1 - 0.85, z0, x1, z1);
    K.solid(x1 - 0.85, x1, z0, z1, "prop");
  };

  /** A padded stool centred at (x, z): a rounded seat pad on four tapered legs with a ring brace. */
  F.stool = function (K, x, z, wood, seat) {
    S.rbox(K, "paint", [x - 0.2, 0.4, z - 0.2, x + 0.2, 0.5, z + 0.2], 0.05, seat, { floor: 0.3 });
    S.rbox(K, "wood", [x - 0.18, 0.36, z - 0.18, x + 0.18, 0.4, z + 0.18], 0.012, wood);
    [-0.14, 0.14].forEach((dx) =>
      [-0.14, 0.14].forEach((dz) => S.leg(K, "wood", x + dx, z + dz, 0, 0.38, 0.016, 0.026, wood)),
    );
    S.shade(K, x - 0.2, z - 0.2, x + 0.2, z + 0.2);
  };

  /** A low table (coffee table, or a dining table when `h` is 0.75), centred at (x, z): 3 cm top, apron, tapered legs. */
  F.table = function (K, x, z, w, d, h, o) {
    const xa = x - w / 2;
    const za = z - d / 2;
    S.rbox(K, "wood", [xa, h - 0.035, za, x + w / 2, h, z + d / 2], 0.016, o.top);
    S.rbox(
      K,
      "wood",
      [xa + 0.06, h - 0.1, za + 0.06, x + w / 2 - 0.06, h - 0.035, z + d / 2 - 0.06],
      0.01,
      o.leg,
    );
    [-1, 1].forEach((sx) =>
      [-1, 1].forEach((sz) =>
        S.leg(
          K,
          "wood",
          x + sx * (w / 2 - 0.08),
          z + sz * (d / 2 - 0.08),
          0,
          h - 0.035,
          0.02,
          0.032,
          o.leg,
        ),
      ),
    );
    S.shade(K, xa, za, x + w / 2, z + d / 2);
    K.solid(xa, x + w / 2, za, z + d / 2, "prop");
  };

  /** A rounded low cabinet / sideboard (x0..x1, z0..z1, height h) on short feet, with a seam and two pulls. */
  F.cabinet = function (K, x0, z0, x1, z1, h, color) {
    S.rbox(K, "wood", [x0, 0.06, z0, x1, h, z1], 0.03, color);
    const alongZ = z1 - z0 > x1 - x0;
    const hy = h * 0.6;
    [-0.12, 0.12].forEach((d) => {
      const at = alongZ ? [x1 + 0.01, hy, (z0 + z1) / 2 + d] : [(x0 + x1) / 2 + d, hy, z1 + 0.01];
      S.bolster(K, "chrome", at, 0.1, 0.01, 0xdddddd, alongZ ? "z" : "x");
    });
    [x0 + 0.05, x1 - 0.05].forEach((xa) =>
      [z0 + 0.05, z1 - 0.05].forEach((za) => S.leg(K, "wood", xa, za, 0, 0.08, 0.02, 0.026, color)),
    );
    S.shade(K, x0, z0, x1, z1);
  };

  /** A TV on a rounded console against the west wall (x0): the screen faces east. */
  F.tv = function (K, x0, zc, o) {
    S.rbox(K, "wood", [x0, 0.07, zc - 0.9, x0 + 0.45, 0.5, zc + 0.9], 0.03, o.console);
    [zc - 0.82, zc + 0.82].forEach((z) =>
      [x0 + 0.06, x0 + 0.39].forEach((x) =>
        S.leg(K, "wood", x, z, 0, 0.09, 0.02, 0.028, o.console),
      ),
    );
    S.rbox(K, "dark", [x0 + 0.1, 0.5, zc - 0.55, x0 + 0.16, 1.25, zc + 0.55], 0.02, 0x15171c);
    K.aabb("lamp", x0 + 0.16, 0.56, zc - 0.5, x0 + 0.17, 1.2, zc + 0.5, 0x6fa8d8);
    S.shade(K, x0, zc - 0.9, x0 + 0.45, zc + 0.9);
    K.solid(x0, x0 + 0.45, zc - 0.9, zc + 0.9, "prop");
  };

  /**
   * Kitchen run along a wall: base cabinets with door fronts and pulls, a worktop, a hob, a sink, wall cabinets.
   * `zw` is the wall's face (the cabinets' back, the tile splash and the wall cabinets sit against it) and the run
   * stands out from it by 0.67 m toward `o.dir` (+1 = toward +z, -1 = toward -z; default +1), so the doors face the room.
   */
  F.kitchen = function (K, x0, x1, zw, o) {
    const dir = o.dir || 1;
    /** A z range [a, b] metres out from the wall, in world order. */
    const Z = (a, b) => (dir > 0 ? [zw + a, zw + b] : [zw - b, zw - a]);
    const zOut = (d) => zw + dir * d;
    const n = Math.max(1, Math.round((x1 - x0) / 0.55));
    const dw = (x1 - x0) / n;
    const box = (key, ya, yb, a, b, xa, xb, r, col, opt) => {
      const [za, zb] = Z(a, b);
      S.rbox(K, key, [xa, ya, za, xb, yb, zb], r, col, opt);
    };
    /** A sharp slab between two heights, x0..x1 along the run and `a`..`b` metres out from the wall. */
    const slab = (key, xa, xb, ya, yb, a, b, col) => {
      const [za, zb] = Z(a, b);
      K.aabb(key, xa, ya, za, xb, yb, zb, col);
    };
    box("paint", 0.08, 0.86, 0, 0.6, x0, x1, 0.015, o.base);
    for (let i = 0; i < n; i += 1) {
      const a = x0 + i * dw;
      box("paint", 0.12, 0.84, 0.58, 0.64, a + 0.012, a + dw - 0.012, 0.012, o.base, {
        tint: 0.03,
      });
      S.bolster(K, "chrome", [a + dw / 2, 0.7, zOut(0.66)], 0.14, 0.009, 0xdddddd, "x");
    }
    box("marble", 0.86, 0.9, 0, 0.67, x0 - 0.02, x1 + 0.02, 0.014, o.top);
    slab("wallTile", x0, x1, 0.9, 1.5, 0, 0.05, 0xf4f0e6);
    box("paint", 1.5, 2.1, 0, 0.34, x0, x1, 0.02, o.wall);
    slab("dark", x0 + 0.3, x0 + 0.85, 0.9, 0.94, 0.15, 0.5, 0x23262b);
    [0.45, 0.7].forEach((a) =>
      K.cyl("metal", x0 + a * 0.9 + 0.1, 0.95, zOut(0.33), 0.07, 0.03, 10, 0x555a62),
    );
    slab("metal", x1 - 0.85, x1 - 0.2, 0.9, 0.95, 0.12, 0.52, 0xb8c0c8);
    S.bolster(K, "chrome", [x1 - 0.5, 1.05, zOut(0.14)], 0.22, 0.012, 0xdddddd, "y");
    const [zs0, zs1] = Z(0, 0.66);
    S.shade(K, x0, zs0, x1, zs1);
    K.solid(x0, x1, zs0, zs1, "prop");
  };

  /** A tall fridge against a wall corner: rounded body, a seam and a long pull. */
  F.fridge = function (K, x0, x1, z0, z1, color) {
    S.rbox(K, "paint", [x0, 0.03, z0, x1, 1.75, z1], 0.035, color, { tint: 0.03 });
    K.aabb("dark", x0 - 0.01, 1.03, z0 + 0.03, x0, 1.04, z1 - 0.03, 0x8a9096);
    S.bolster(K, "chrome", [x0 - 0.03, 1.35, z1 - 0.08], 0.4, 0.012, 0xdddddd, "y");
    S.bolster(K, "chrome", [x0 - 0.03, 0.7, z1 - 0.08], 0.4, 0.012, 0xdddddd, "y");
    S.shade(K, x0, z0, x1, z1);
    K.solid(x0, x1, z0, z1, "prop");
  };

  /** A flat rug (carpet material keeps its own pattern) centred at (x, z). */
  F.rug = function (K, x, z, w, d, color, key) {
    K.aabb(
      key || "carpet",
      x - w / 2,
      0.005,
      z - d / 2,
      x + w / 2,
      0.02,
      z + d / 2,
      color || 0xffffff,
    );
  };

  /** A puffy floor cushion or pouf centred at (x, z): a rounded block with a slight bulge. */
  F.cushion = function (K, x, z, w, d, color) {
    S.rbox(K, "paint", [x - w / 2, 0.02, z - d / 2, x + w / 2, 0.22, z + d / 2], 0.09, color, {
      floor: 0.2,
    });
    S.shade(K, x - w / 2, z - d / 2, x + w / 2, z + d / 2);
  };

  /** A small framed picture or poster on a wall; `rot` is the wall's facing yaw. */
  F.frame = function (K, x, y, z, w, h, rot, color) {
    K.plane("paint", x, y, z, w + 0.1, h + 0.1, rot, 0x6b4a2f);
    K.plane("paint", x, y, z + Math.cos(rot) * 0.01, w, h, rot, color);
  };

  /** A potted plant (pot + leaf ball) at (x, z). */
  F.plant = function (K, x, z, s) {
    if (K.plants) K.plants.push({ x: x + K.ox, z: z + K.oz });
    K.cyl("plastic", x, 0.18 * s, z, 0.16 * s, 0.36 * s, 10, 0xb0603a);
    K.aabb(
      "hedge",
      x - 0.2 * s,
      0.36 * s,
      z - 0.2 * s,
      x + 0.2 * s,
      0.9 * s,
      z + 0.2 * s,
      0x6fb06a,
    );
    K.solid(x - 0.18 * s, x + 0.18 * s, z - 0.18 * s, z + 0.18 * s, "prop");
  };

  /** A ceiling fan: motor, rod and three blades (static). */
  F.fan = function (K, x, z, h) {
    K.cyl("metal", x, h - 0.2, z, 0.05, 0.4, 8, 0xb8bcc2);
    K.cyl("metal", x, h - 0.4, z, 0.14, 0.12, 12, 0x9aa0a6);
    [0, 1, 2].forEach((i) => {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      K.box(
        "wood",
        x + Math.sin(a) * 0.5,
        h - 0.42,
        z + Math.cos(a) * 0.5,
        0.18,
        0.015,
        0.9,
        0xd8c6a0,
        a,
      );
    });
  };
})((window.KQ = window.KQ || {}));
