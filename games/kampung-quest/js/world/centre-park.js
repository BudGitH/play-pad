/* Kampung Quest — the greener parts of the town centre (KQ.WorldParts.CentrePark): the park connector (a 4 m
   path of a walking lane and a red cycling lane, with lamps, benches, trees and a fitness corner, from the
   kampung park's east edge to the plaza), the town plaza (paving, a ring garden with a tree, benches, planters,
   water jets), the shophouse row on the south side with a lane through it, and the two town bus stops. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;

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

  /** The six houses of the row: x of the centre, model, scale across, wall / trim / shutter / tile colours, the sign. */
  const HOUSES = [
    [108.5, "shophouse_a", 5, 0xf6d9c6, 0x2f7f86, "KEDAI KOPI", "Kopi · Teh · Roti", "#7a4a2a"],
    [113.5, "shophouse_a", 5, 0xd5ecd9, 0xb5533c, "FARMASI", "Ubat · Vitamin", "#1a8c7a"],
    [119, "shophouse_c", 6, 0xf8e7a8, 0x2f6f8f, "RUMAH TEH", "Teh tarik & kuih", "#8a3f2a"],
    [132.5, "shophouse_a", 5, 0xd2e4f8, 0x8a4b5c, "GUNTING & GAYA", "Kedai gunting", "#2a63b0"],
    [137.3, "shophouse_b", 4.6, 0xf3cde0, 0x2f7f86, "KEDAI EMAS", "Emas & perak", "#a8780b"],
    [141.8, "shophouse_b", 4.4, 0xcfe9ea, 0xc8743a, "BUKU & PENA", "Books & stationery", "#7b3f9e"],
  ];
  const WIDE = { shophouse_a: 5, shophouse_b: 4.6, shophouse_c: 6 };

  /**
   * One modelled shophouse whose arcade front stands on (x, z) facing `rot` (0 = +Z), 10 m deep: the house, its name
   * board on the arcade's fascia, the colliders of its columns, and the furnished shop inside (shop-room.js).
   */
  function house(B, ctx, o) {
    const k = o.w / WIDE[o.model];
    const inside = P.ShopRoom.room(B, ctx, o);
    P.Env.put(B, o.model, o.x, 0, o.z, o.rot, {
      s: [k, 1, 1],
      c: Object.assign({ wall: o.wall, shutter: o.shutter }, inside),
    });
    const fx = Math.sin(o.rot);
    const fz = Math.cos(o.rot);
    const box = (a0, a1, d0, d1, kind) => {
      const p = [a0, a1].flatMap((a) =>
        [d0, d1].map((d) => [o.x + fz * a - fx * d, o.z - fx * a - fz * d]),
      );
      const xs = p.map((q) => q[0]);
      const zs = p.map((q) => q[1]);
      K().col(ctx, Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), kind);
    };
    const h = o.w / 2;
    [-1, 1].forEach((s) =>
      box(s * (h - 0.21) - 0.24, s * (h - 0.21) + 0.24, -0.05, 0.45, "arcade-col"),
    );
    const y = { shophouse_a: 3.24, shophouse_b: 3.16, shophouse_c: 3.38 }[o.model];
    P.Env.board(B, {
      x: o.x + fx * 0.02,
      y,
      z: o.z + fz * 0.02,
      w: o.w - 1.3,
      h: 0.44,
      rot: o.rot,
      text: o.text,
      sub: o.sub,
      bg: o.bg,
    });
  }

  /** The row of shophouses on the road's south side, and the lane through it. */
  function shophouses(B, ctx, S) {
    HOUSES.forEach(([x, model, w, wall, shutter, text, sub, bg]) =>
      house(B, ctx, { x, z: S.z0, rot: Math.PI, model, w, wall, shutter, text, sub, bg }),
    );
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

  /** The town's bus stops, on both sides of the road. */
  function busStops(B, ctx, list) {
    list.forEach((bs) => P.Props.busStop(B, bs, ctx));
  }

  /** Build the connector, plaza, shophouses and bus stops. */
  function build(B, ctx) {
    const C = ctx.L.centre;
    connector(B, ctx, C.connector);
    plaza(B, ctx, C.plaza);
    shophouses(B, ctx, C.shophouses);
    busStops(B, ctx, C.busStops);
  }

  P.CentrePark = { build, house };
})((window.KQ = window.KQ || {}));
