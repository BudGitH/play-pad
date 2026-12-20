/* Kampung Quest — the greener parts of the town centre (KQ.WorldParts.CentrePark): the park connector (a 4 m
   path of a walking lane and a red cycling lane, with lamps, benches, trees and a fitness corner, from the
   kampung park's east edge to the plaza), the town plaza (paving, a ring garden with a tree, benches, planters,
   water jets), the shophouse row on the south side with a lane through it, and the two town bus stops. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const PASTEL = [0xf6d9c6, 0xd5ecd9, 0xf8e7a8, 0xd2e4f8, 0xf3cde0];

  /** The path: each leg is a pair of lanes laid as rotated boxes; lamps, benches and trees alongside. */
  function connector(B, ctx, pts) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const len = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(-(bz - az), bx - ax);
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      B.box("paving", mx - nx * 0.8, 0.05, mz - nz * 0.8, len + 0.6, 0.1, 2.4, 0xf2eee8, yaw);
      B.box("rubber", mx + nx * 1.2, 0.055, mz + nz * 1.2, len + 0.6, 0.11, 1.6, 0xb94b3a, yaw);
      B.box("marking", mx + nx * 0.4, 0.12, mz + nz * 0.4, len, 0.01, 0.08, 0xf6f6f2, yaw);
      along(B, ctx, ax, az, bx, bz, nx, nz, len, i);
    }
    const [sx, sz] = pts[0];
    K().sign(B, ctx, {
      x: sx + 1.5,
      y: 1.6,
      z: sz - 3.4,
      w: 1.8,
      h: 0.9,
      rot: -Math.PI / 2 + 1.1,
      posts: true,
      text: "PARK CONNECTOR",
      sub: "Jalan Taman · Town Centre",
      bg: "#2f7d4f",
    });
  }
  /** Lamps every 14 m, a bench every 24 m and trees either side along one leg. */
  function along(B, ctx, ax, az, bx, bz, nx, nz, len, leg) {
    for (let d = 3; d < len; d += 7) {
      const x = ax + ((bx - ax) * d) / len;
      const z = az + ((bz - az) * d) / len;
      const side = (Math.floor(d / 7) + leg) % 2 ? 1 : -1;
      if (Math.floor(d / 7) % 2 === 0) {
        ctx.lamps.push(
          P.Roads.lamp(
            B,
            x - nx * 2.6 * side,
            z - nz * 2.6 * side,
            Math.atan2(nx * side, nz * side),
          ),
        );
        K().col(
          ctx,
          x - nx * 2.6 * side - 0.2,
          x - nx * 2.6 * side + 0.2,
          z - nz * 2.6 * side - 0.2,
          z - nz * 2.6 * side + 0.2,
          "lamp",
        );
      } else K().tree(x + nx * 4.5 * side, z + nz * 4.5 * side, 0.9 + (d % 3) * 0.1, "rain");
      if (d > 20 && Math.floor(d / 7) % 4 === 3)
        K().bench(B, ctx, x - nx * 2.4, z - nz * 2.4, Math.atan2(nz, nx) + Math.PI / 2);
    }
  }

  /** The plaza: paving, a round garden bed with a tree and a ring bench, planters and trees round the edge. */
  function plaza(B, ctx, Z) {
    B.aabb("paving", Z.x0, 0, Z.z0, Z.x1, 0.12, Z.z1, 0xf2eee8);
    for (let x = Z.x0 + 2; x < Z.x1; x += 4)
      B.aabb("tiles", x, 0.12, Z.z0, x + 0.12, 0.125, Z.z1, 0xd8d0c2);
    const cx = 126;
    const cz = 44;
    B.cyl("concrete", cx, 0.3, cz, 4.0, 0.6, 28, 0xd9d4c8);
    B.cyl("soil", cx, 0.62, cz, 3.6, 0.04, 28, 0xffffff);
    K().col(ctx, cx - 4.1, cx + 4.1, cz - 4.1, cz + 4.1, "planter");
    K().tree(cx, cz, 1.35, "rain");
    [
      [cx - 6, cz],
      [cx + 6, cz],
      [cx, cz - 6],
      [cx, cz + 6],
    ].forEach(([x, z], i) => K().bench(B, ctx, x, z, i < 2 ? Math.PI / 2 : 0));
    [Z.z1 - 2.5].forEach((z) => {
      for (let x = Z.x0 + 4; x < Z.x1 - 3; x += 9) K().planter(B, ctx, x, z, x + 4, z + 1.4);
    });
    [
      [110, 30],
      [140, 30],
      [110, 58],
      [140, 58],
      [118, 62],
      [134, 62],
    ].forEach(([x, z]) => K().tree(x, z, 1.05, "rain"));
    K().lampStrip(B, ctx, cx, 0.2, cz + 8, 0.3, 0.3, 1.4);
    ctx.lamps.push(
      P.Roads.lamp(B, Z.x0 + 3, Z.z0 + 3, 0.6),
      P.Roads.lamp(B, Z.x1 - 3, Z.z1 - 3, -2.5),
    );
    K().col(ctx, Z.x0 + 2.8, Z.x0 + 3.2, Z.z0 + 2.8, Z.z0 + 3.2, "lamp");
    K().col(ctx, Z.x1 - 3.2, Z.x1 - 2.8, Z.z1 - 3.2, Z.z1 - 2.8, "lamp");
  }

  /** One shophouse unit: arcade columns, tiled front, sign, two storeys of windows, a roof, party walls. */
  function house(B, ctx, S, x0, x1, i) {
    const col = PASTEL[i % PASTEL.length];
    const z0 = S.z0;
    B.aabb("tiles", x0, 0, z0, x1, 0.14, S.z1, 0xf0e6d4);
    K().wall(B, ctx, { axis: "z", at: x0, a: z0 + 2.4, b: S.z1, t: 0.3, h: S.h, color: col });
    K().wall(B, ctx, { axis: "x", at: S.z1, a: x0, b: x1, t: 0.4, h: S.h, color: col });
    B.aabb("plaster", x0, 3.6, z0, x1, S.h, z0 + 2.4, col);
    K().wall(B, ctx, { axis: "x", at: z0 + 2.4, a: x0, b: x1, t: 0.3, h: 3.6, color: col });
    B.plane("glass", (x0 + x1) / 2, 1.9, z0 + 2.22, x1 - x0 - 1.4, 2.6, Math.PI);
    B.aabb("paint", x0 - 0.2, S.h, z0 - 0.5, x1 + 0.2, S.h + 0.7, S.z1 + 0.2, 0x8a5a3a);
    B.aabb("roof", x0 + 0.5, S.h + 0.7, z0, x1 - 0.5, S.h + 1.6, S.z1, 0xffffff);
    for (let f = 0; f < 2; f++)
      for (let x = x0 + 1.4; x < x1 - 1; x += 3)
        B.plane(
          f ? "windowLit" : "window",
          x,
          5.2 + f * 2.2,
          z0 - 0.02,
          1.4,
          1.5,
          Math.PI,
          ctx.win.uv((i * 2 + f + Math.floor(x)) % 8),
        );
    B.box("concrete", x0 + 0.3, 1.8, z0 + 0.25, 0.5, 3.6, 0.5, 0xe9e2d4);
    B.box("concrete", x1 - 0.3, 1.8, z0 + 0.25, 0.5, 3.6, 0.5, 0xe9e2d4);
    K().col(ctx, x0 + 0.05, x0 + 0.55, z0, z0 + 0.5, "arcade-col");
    K().col(ctx, x1 - 0.55, x1 - 0.05, z0, z0 + 0.5, "arcade-col");
  }
  /** The row of shophouses, a lane through it, and the shop signs. */
  function shophouses(B, ctx, S) {
    const NAMES = ["KEDAI KOPI", "FARMASI", "GUNTING & GAYA", "KEDAI EMAS"];
    const units = [
      [S.x0, 114],
      [114, S.alley.x0],
      [S.alley.x1, 137],
      [137, S.x1],
    ];
    units.forEach(([a, b], i) => {
      house(B, ctx, S, a, b, i);
      K().sign(B, ctx, {
        x: (a + b) / 2,
        y: 3.2,
        z: S.z0 + 2.45,
        w: b - a - 0.8,
        h: 0.7,
        rot: Math.PI,
        text: NAMES[i],
        sub: "Town Centre",
        bg: ["#8a5a3a", "#1a8c7a", "#2a63b0", "#b8860b"][i],
      });
    });
    B.aabb("paving", S.alley.x0, 0, S.z0, S.alley.x1, 0.12, S.z1, 0xece6da);
    K().sign(B, ctx, {
      x: (S.alley.x0 + S.alley.x1) / 2,
      y: 3.4,
      z: S.z0 + 0.1,
      w: 6,
      h: 0.6,
      rot: Math.PI,
      posts: true, // a gateway board over the alley mouth: a post at each end
      text: "LORONG TENGAH",
      sub: "To the plaza & bazaar",
      bg: "#1f5fa8",
    });
  }

  /** A bus stop shelter on the road's north side (mirror of Props.busStop, whose back is at z1). */
  function busStopN(B, ctx, bs) {
    const mx = (bs.x0 + bs.x1) / 2;
    B.aabb("paving", bs.x0 - 2, 0, bs.z0 - 0.6, bs.x1 + 2, 0.12, bs.z1 + 0.4, 0xe9e4dc);
    [bs.x0 + 0.3, bs.x1 - 0.3].forEach((x) =>
      B.box("paint", x, 1.45, bs.z0 + 0.3, 0.16, 2.9, 0.16, 0x3d4a55),
    );
    B.box(
      "paint",
      mx,
      2.98,
      (bs.z0 + bs.z1) / 2,
      bs.x1 - bs.x0 + 0.6,
      0.12,
      bs.z1 - bs.z0 + 0.6,
      0x3d4a55,
      [0.06, 0, 0],
    );
    B.plane("glass", mx, 1.5, bs.z0 + 0.2, bs.x1 - bs.x0 - 0.8, 2.2, 0);
    B.aabb("wood", bs.x0 + 1, 0.42, bs.z0 + 0.5, bs.x1 - 1, 0.5, bs.z0 + 1.0, 0xa0714a);
    B.aabb("metal", bs.x0 + 1, 0.12, bs.z0 + 0.7, bs.x0 + 1.1, 0.42, bs.z0 + 0.8, 0x9aa0a6); // the bench legs (as Props.busStop)
    B.aabb("metal", bs.x1 - 1.1, 0.12, bs.z0 + 0.7, bs.x1 - 1, 0.42, bs.z0 + 0.8, 0x9aa0a6);
    B.box("lamp", mx, 2.88, (bs.z0 + bs.z1) / 2, 3, 0.04, 0.12, 0xffffff);
    ctx.pools.push({ x: mx, z: (bs.z0 + bs.z1) / 2, s: 0.7, y: 2.7 });
    K().col(ctx, bs.x0, bs.x1, bs.z0 + 0.5, bs.z0 + 1.05, "bus-bench-n");
    const px = bs.x1 + 1;
    B.cyl("paint", px, 1.4, bs.z1 - 0.1, 0.05, 2.8, 8, 0x3d4a55);
    K().sign(B, ctx, {
      x: px,
      y: 2.45,
      z: bs.z1 - 0.18,
      w: 1.6,
      h: 0.9,
      rot: Math.PI,
      text: "BUS STOP",
      sub: "21 · Town Centre",
      bg: "#3d4a55",
    });
    K().col(ctx, px - 0.12, px + 0.12, bs.z1 - 0.25, bs.z1 + 0.05, "bus-pole");
  }

  /** Both town bus stops. */
  function busStops(B, ctx, list) {
    list.forEach((bs) => {
      if (bs.side === "S") P.Props.busStop(B, bs, ctx);
      else busStopN(B, ctx, bs);
    });
  }

  /** Build the connector, plaza, shophouses and bus stops. */
  function build(B, ctx) {
    const C = ctx.L.centre;
    connector(B, ctx, C.connector);
    plaza(B, ctx, C.plaza);
    shophouses(B, ctx, C.shophouses);
    busStops(B, ctx, C.busStops);
  }

  P.CentrePark = { build };
})((window.KQ = window.KQ || {}));
