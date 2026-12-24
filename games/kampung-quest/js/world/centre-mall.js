/* Kampung Quest — the mall (KQ.WorldParts.CentreMall, "PLAZA KAMPUNG"): an enterable ground floor of walk-in shop
   units round a central atrium with a fountain, a cafe and a kuih shop, a kiosk, and a second storey drawn as
   a lit, glazed gallery round the atrium under a skylight. Doors on the south, west and east. Generic names. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const WALL = 0xf0e8da;
  const ROOF_Y = 4.8; // the first-floor slab
  const ATRIUM = { x0: 121, x1: 135, z0: -27, z1: -17 };

  /** The five walk-in units along the north wall: name, subtitle, sign colour, floor colour, stock colour. */
  const UNITS = [
    {
      text: "MAINAN",
      sub: "Toys & games",
      bg: "#e8432f",
      floor: 0xf6d6c2,
      stock: [0xe8432f, 0xf2c230, 0x3f86c8, 0x2fa05a],
    },
    {
      text: "FESYEN",
      sub: "Baju & fashion",
      bg: "#7b3f9e",
      floor: 0xe9d9f0,
      stock: [0xd9669a, 0x7b3f9e, 0xf2f2ee, 0x2a63b0],
    },
    {
      text: "BUKU",
      sub: "Books & stationery",
      bg: "#2a63b0",
      floor: 0xd6e4f6,
      stock: [0xc0392b, 0x2f7d4f, 0xf2c230, 0x1f4f8f],
    },
    {
      text: "FARMASI",
      sub: "Pharmacy · Kedai ubat",
      bg: "#1a8c7a",
      floor: 0xd2efe8,
      stock: [0xf2f2ee, 0x1a8c7a, 0xf2c230, 0xffffff],
    },
    {
      text: "GADGET",
      sub: "Phones & gadgets",
      bg: "#2f3b4a",
      floor: 0xe0e4ea,
      stock: [0x2f3b4a, 0x5ab0e8, 0xf2f2ee, 0x1c1f24],
    },
  ];

  /** Floor, outer walls (door gaps south / west / east), the facade and the signage. */
  function shell(B, ctx, M) {
    const { x0, x1, z0, z1, h } = M;
    B.aabb("marble", x0, 0, z0, x1, 0.14, z1, 0xf3efe6);
    B.aabb("tiles", ATRIUM.x0, 0.14, ATRIUM.z0, ATRIUM.x1, 0.16, ATRIUM.z1, 0xe2d5bd);
    K().wall(B, ctx, { axis: "x", at: z0, a: x0, b: x1, t: 0.4, h, color: WALL });
    K().wall(B, ctx, { axis: "z", at: x0, a: z0, b: z1, t: 0.4, h, color: WALL, gap: [-24, -20] });
    K().wall(B, ctx, { axis: "z", at: x1, a: z0, b: z1, t: 0.4, h, color: WALL, gap: [-24, -20] });
    facade(B, ctx, M);
    roofs(B, ctx, M);
  }
  /** The upper front: 11 finned bays with lit glazing behind the fins. */
  function upper(B, ctx, M) {
    const n = 11;
    const w = (M.x1 - M.x0) / n;
    for (let i = 0; i < n; i++) {
      const x = M.x0 + w * (i + 0.5);
      P.Env.put(B, "mall_upper", x, M.h - 4.45, M.z1 + 0.1, 0, { s: [w / 3, 1, 1] });
      B.plane("windowLit", x, M.h - 2.65, M.z1 + 0.13, w - 0.3, 2.5, 0, ctx.win.uv(i % 8));
    }
  }

  /** The south facade: modelled shop windows below, finned glazing above, the big sign and the entrance canopy. */
  function facade(B, ctx, M) {
    const { x0, x1, z1, h, door } = M;
    [
      [x0, door.x0],
      [door.x1, x1],
    ].forEach(([a, b]) => {
      const n = Math.round((b - a) / 2.75);
      const w = (b - a) / n;
      for (let i = 0; i < n; i++)
        P.Env.put(B, "mall_shop", a + w * (i + 0.5), 0, z1 + 0.1, 0, {
          s: [w / 3, 1, 1],
          c: { fascia: [0x2f3b4a, 0x7b3f9e, 0x1a8c7a, 0xb5533c][(i + (a > 125 ? 2 : 0)) % 4] },
        });
      K().col(ctx, a, b, z1 - 0.2, z1 + 0.35, "lib-glass");
    });
    upper(B, ctx, M);
    const cx = (door.x0 + door.x1) / 2;
    K().sign(B, ctx, {
      x: cx,
      y: h + 0.75,
      z: z1 + 0.3,
      w: 9,
      h: 1.4,
      text: "PLAZA KAMPUNG",
      sub: "Shopping · Makan · Santai",
      bg: "#d9822b",
      bg2: "#b8651d",
    });
    B.box("metal", cx, h + 0.75, z1 + 0.22, 9.2, 1.55, 0.1, 0x8a6a45);
    P.Env.put(B, "mall_canopy", cx, 0, z1 + 0.1, 0);
    [-5.7, 5.7].forEach((o) =>
      K().col(ctx, cx + o - 0.2, cx + o + 0.2, z1 + 2.65, z1 + 3.05, "column"),
    );
    ctx.pools.push({ x: cx, z: z1 + 1.8, s: 1.1, y: 4.3, warm: true });
  }
  /** The first-floor slab (with the atrium hole), the roof with a skylight, a balcony rail and the gallery. */
  function roofs(B, ctx, M) {
    const { x0, x1, z0, z1, h } = M;
    const A = ATRIUM;
    [
      [x0, z0, x1, A.z0],
      [x0, A.z1, x1, z1],
      [x0, A.z0, A.x0, A.z1],
      [A.x1, A.z0, x1, A.z1],
    ].forEach(([a, b, c, d]) => B.aabb("concrete", a, ROOF_Y - 0.3, b, c, ROOF_Y, d, 0xe8e2d6));
    [
      [x0, z0, x1, A.z0 - 2],
      [x0, A.z1 + 2, x1, z1],
      [x0, A.z0 - 2, A.x0 - 2, A.z1 + 2],
      [A.x1 + 2, A.z0 - 2, x1, A.z1 + 2],
    ].forEach(([a, b, c, d]) =>
      B.aabb("roof", a - 0.3, h, b - 0.3, c + 0.3, h + 0.3, d + 0.3, 0xffffff),
    );
    B.plane("glass", (A.x0 + A.x1) / 2, h + 0.2, (A.z0 + A.z1) / 2, 18, 16, [-Math.PI / 2, 0, 0]);
    [
      [A.x0 - 2, A.z0 - 2, A.x1 + 2, A.z0 - 1.8],
      [A.x0 - 2, A.z1 + 1.8, A.x1 + 2, A.z1 + 2],
    ].forEach(([a, b, c, d]) => B.aabb("metal", a, h, b, c, h + 0.5, d, 0x8a9096));
    gallery(B, ctx, A);
    for (let x = A.x0 + 2; x < A.x1; x += 4)
      K().lampStrip(B, ctx, x, ROOF_Y - 0.4, A.z0 - 0.8, 0.2, 2.4, 0.9);
  }
  /** Lit shop windows on the gallery's two long back walls. */
  function galleryWindows(B, ctx, A, back) {
    for (let x = A.x0 + 1; x < A.x1 - 1; x += 3.4) {
      const k = Math.floor(x) % 6;
      B.plane("windowLit", x + 1.4, ROOF_Y + 2.0, A.z0 - back, 2.8, 2.6, 0, ctx.win.uv(1 + k));
      B.plane(
        "windowLit",
        x + 1.4,
        ROOF_Y + 2.0,
        A.z1 + back,
        2.8,
        2.6,
        Math.PI,
        ctx.win.uv(2 + k),
      );
    }
  }

  /** The glazed gallery on the atrium's four sides (first floor): rails, lit shop windows, signs. */
  function gallery(B, ctx, A) {
    const rail = (x0, z0, x1, z1) =>
      B.aabb("railing", x0, ROOF_Y, z0, x1, ROOF_Y + 1.0, z1, 0xffffff);
    rail(A.x0, A.z0, A.x1, A.z0 + 0.1);
    rail(A.x0, A.z1 - 0.1, A.x1, A.z1);
    rail(A.x0, A.z0, A.x0 + 0.1, A.z1);
    rail(A.x1 - 0.1, A.z0, A.x1, A.z1);
    const back = 2.2;
    galleryWindows(B, ctx, A, back);
    K().sign(B, ctx, {
      x: 128,
      y: ROOF_Y + 3.8,
      z: A.z0 - back + 0.05,
      w: 6,
      h: 0.8,
      text: "LEVEL 2",
      sub: "Makan · Fesyen · Hiburan",
      bg: "#2f3b4a",
    });
    B.aabb("plaster", A.x0 - 2, ROOF_Y, A.z0 - back - 0.2, A.x1 + 2, 8.9, A.z0 - back, 0xe8dfcb);
    B.aabb("plaster", A.x0 - 2, ROOF_Y, A.z1 + back, A.x1 + 2, 8.9, A.z1 + back + 0.2, 0xe8dfcb);
  }

  /** One walk-in unit on the north row: floor, party walls, sign, counter, shelves and stock. */
  function unit(B, ctx, M, u, i) {
    const w = (M.x1 - M.x0) / UNITS.length;
    const x0 = M.x0 + i * w;
    const x1 = x0 + w;
    const zb = M.z0;
    const zf = zb + 6;
    B.aabb("tiles", x0, 0.14, zb, x1, 0.17, zf, u.floor);
    if (i > 0)
      K().wall(B, ctx, { axis: "z", at: x0, a: zb, b: zf, t: 0.18, h: 4.5, color: 0xf6f1e6 });
    B.aabb("paint", x0, 3.6, zf - 0.1, x1, 4.55, zf + 0.1, 0xf6f1e6);
    K().sign(B, ctx, {
      x: (x0 + x1) / 2,
      y: 4.05,
      z: zf + 0.12,
      w: w - 0.6,
      h: 0.8,
      text: u.text,
      sub: u.sub,
      bg: u.bg,
    });
    B.aabb("wood", x0 + 1, 0.17, zb + 0.5, x1 - 1, 1.0, zb + 1.3, 0x9a6a3e);
    K().col(ctx, x0 + 0.9, x1 - 0.9, zb + 0.4, zb + 1.4, "till");
    stock(B, ctx, x0, x1, zb, u);
    K().lampStrip(B, ctx, (x0 + x1) / 2, 4.4, zb + 2.6, w - 1.4, 0.18, 0.9);
  }
  /** Shelves on both side walls and a table of colourful goods in the middle of a unit. */
  function stock(B, ctx, x0, x1, zb, u) {
    [x0 + 0.35, x1 - 0.35].forEach((x) => {
      B.aabb("metal", x - 0.25, 0.17, zb + 1.8, x + 0.25, 2.0, zb + 5.0, 0xdfe3e6);
      u.stock.forEach((c, k) =>
        B.aabb("paint", x - 0.22, 0.4 + k * 0.4, zb + 1.9, x + 0.22, 0.7 + k * 0.4, zb + 4.9, c),
      );
      K().col(ctx, x - 0.3, x + 0.3, zb + 1.7, zb + 5.1, "shelf");
    });
    const cx = (x0 + x1) / 2;
    B.aabb("wood", cx - 0.9, 0.17, zb + 3.0, cx + 0.9, 0.8, zb + 3.9, 0xb98a55);
    u.stock.forEach((c, k) =>
      B.box("plastic", cx - 0.6 + k * 0.4, 0.95, zb + 3.45, 0.28, 0.28, 0.28, c),
    );
    K().col(ctx, cx - 1.0, cx + 1.0, zb + 2.9, zb + 4.0, "shelf");
  }

  const FOOD_UNITS = [
    { x0: 112, x1: 121, text: "KOPITIAM", sub: "Kopi · Teh · Roti", bg: "#8a5a3a", id: "cafe" },
    {
      x0: 135,
      x1: 144,
      text: "KUIH & MANIS",
      sub: "Kuih-muih · Sweets",
      bg: "#d9669a",
      id: "kuih",
    },
  ];

  /** The counter of one food unit: wood front, glass top, three trays, collider and the buy spot. */
  function foodCounter(B, ctx, u, i, zf) {
    const cxm = i ? u.x0 + 2.4 : u.x1 - 2.4;
    B.aabb("wood", cxm - 1.6, 0.17, zf - 1.9, cxm + 1.6, 1.05, zf - 1.1, 0x8a5a3a);
    B.aabb("paint", cxm - 1.6, 1.05, zf - 1.95, cxm + 1.6, 1.12, zf - 1.05, 0xf2f2ee);
    [-1.0, 0, 1.0].forEach((o, k) =>
      B.box("plastic", cxm + o, 1.26, zf - 1.5, 0.5, 0.28, 0.4, [0xf2a33a, 0xd9392b, 0x7fbf3f][k]),
    );
    K().col(ctx, cxm - 1.7, cxm + 1.7, zf - 2.0, zf - 1.0, "till");
    ctx.mallCounters.push({
      id: "counter_mall_" + u.id,
      poi: "stall_mall_" + u.id,
      x: cxm,
      z: zf - 2.6,
    });
  }

  /** The two south units beside the door: a kopitiam cafe (west) and a kuih shop (east), each with a counter to buy at. */
  function foodUnits(B, ctx, M) {
    const zf = M.z1 - 0.2;
    FOOD_UNITS.forEach((u0, i) => {
      const u = Object.assign({}, u0, { x0: i ? u0.x0 : M.x0, x1: i ? M.x1 : u0.x1 });
      const zb = zf - 6.2;
      B.aabb("tiles", u.x0, 0.14, zb, u.x1, 0.17, zf, i ? 0xf8dce8 : 0xefe0cc);
      const sg = { x: (u.x0 + u.x1) / 2, y: 4.1, z: zb + 0.05, w: 6, h: 0.8, rot: Math.PI };
      K().sign(B, ctx, Object.assign(sg, { text: u.text, sub: u.sub, bg: u.bg }));
      foodCounter(B, ctx, u, i, zf);
      [1.7, 4.2].forEach(function (dz) {
        const t = { x: i ? u.x1 - 2.6 : u.x0 + 2.6, z: zb + dz };
        ctx.tables.push(t);
        if (P.HawkerDress) P.HawkerDress.stoolFrame(B, t); // a stem and a foot under each seat
      });
    });
  }

  /** The fountain, benches, planters and the island kiosk in the atrium. */
  function atrium(B, ctx, M) {
    const cx = (ATRIUM.x0 + ATRIUM.x1) / 2;
    const cz = (ATRIUM.z0 + ATRIUM.z1) / 2;
    B.cyl("marble", cx, 0.25, cz, 2.7, 0.5, 28, 0xf1ece0);
    B.cyl("marble", cx, 1.0, cz, 0.4, 2.0, 12, 0xf1ece0);
    K().col(ctx, cx - 2.8, cx + 2.8, cz - 2.8, cz + 2.8, "fountain");
    [
      [cx - 5.2, cz, Math.PI / 2],
      [cx + 5.2, cz, Math.PI / 2],
      [cx - 3.2, cz + 4.4, 0],
      [cx + 3.2, cz + 4.4, 0],
    ].forEach(([x, z, r]) => K().bench(B, ctx, x, z, r));
    K().planter(B, ctx, ATRIUM.x0 + 0.4, cz - 1.0, ATRIUM.x0 + 1.4, cz + 1.0);
    K().planter(B, ctx, ATRIUM.x1 - 1.4, cz - 1.0, ATRIUM.x1 - 0.4, cz + 1.0);
    kiosk(B, ctx, M.x0 + 4.5, -23);
    K().lampStrip(B, ctx, cx, ROOF_Y - 0.3, cz, 0.3, 10, 1.3);
  }
  /** An island kiosk (a till to buy at) with a striped canopy. */
  function kiosk(B, ctx, x, z) {
    B.aabb("wood", x - 1.4, 0.14, z - 0.7, x + 1.4, 1.1, z + 0.7, 0x9a6a3e);
    B.aabb("paint", x - 1.4, 1.1, z - 0.7, x + 1.4, 1.16, z + 0.7, 0xf2f2ee);
    [-1.2, 1.2].forEach((o) => B.cyl("metal", x + o, 1.6, z - 0.6, 0.05, 3.0, 8, 0x8a9096));
    B.aabb("paint", x - 1.7, 2.9, z - 1.0, x + 1.7, 3.05, z + 1.0, 0xe23b3b);
    K().col(ctx, x - 1.5, x + 1.5, z - 0.8, z + 0.8, "till");
    ctx.mallKiosk = { x, z: z + 1.6 };
  }

  /** Build the whole mall. */
  function build(B, ctx) {
    const M = ctx.L.centre.mall;
    ctx.mallCounters = [];
    shell(B, ctx, M);
    UNITS.forEach((u, i) => unit(B, ctx, M, u, i));
    foodUnits(B, ctx, M);
    atrium(B, ctx, M);
  }

  P.CentreMall = { build, ATRIUM };
})((window.KQ = window.KQ || {}));
