/* Kampung Quest — the Pasar Ramadan bazaar street (KQ.WorldParts.CentreBazaar): two facing rows of 17 canopied stalls
   (food, dates, clothes, toys, drinks) on a paved street with a lit arch at each end, strings of lights, and a row of
   round tables down the middle. Six food stalls have a counter to buy at (Eat); the rest are dressing. Every food is
   halal; names are generic. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const W = 3.5;
  const COLS = [0xe23b3b, 0x2a63b0, 0x2f7d4f, 0xd9822b, 0x7b3f9e, 0x1a8c7a];
  const TYPES = ["food", "dates", "clothes", "toys", "drinks"];
  const NAMES = {
    food: ["Kuih Muih", "Nasi Ayam", "Roti John", "Popiah", "Cendol"],
    dates: ["Kurma", "Kacang", "Manisan", "Buah Kering"],
    clothes: ["Baju Raya", "Tudung", "Songkok", "Sarong"],
    toys: ["Mainan", "Belon", "Hadiah"],
    drinks: ["Air Sirap", "Teh Ais", "Jus Segar"],
  };
  /** The six stalls with a counter: id, row (N / S), index along the row, board text. */
  const FOOD = [
    { id: "murtabak", row: "N", i: 2, text: "MURTABAK", sub: "Ayam · daging" },
    { id: "kuih", row: "N", i: 7, text: "KUIH RAYA", sub: "Kuih-muih manis" },
    { id: "tebu", row: "N", i: 12, text: "AIR TEBU", sub: "Sugarcane juice" },
    { id: "percik", row: "S", i: 3, text: "AYAM PERCIK", sub: "Grilled chicken" },
    { id: "pisang", row: "S", i: 8, text: "GORENG PISANG", sub: "Fried banana" },
    { id: "kacang", row: "S", i: 13, text: "AIS KACANG", sub: "Shaved ice" },
  ];

  /** The stalls whose pot or grill steams (a rising puff above the counter). */
  const FOOD_STEAM = ["murtabak", "percik", "pisang"];
  /** The modelled goods on a counter, by stall type (a named food stall has its own). */
  const GOODS = {
    food: ["goods_kuih", "goods_grill"],
    dates: ["goods_dates"],
    clothes: ["goods_cloth"],
    toys: ["goods_toys"],
    drinks: ["goods_drinks"],
    murtabak: ["goods_grill"],
    kuih: ["goods_kuih"],
    tebu: ["goods_drinks"],
    percik: ["goods_grill"],
    pisang: ["goods_kuih"],
    kacang: ["goods_drinks"],
  };

  /** One stall: the modelled tent and its goods, the banner over its front bar, a light pool and the colliders. */
  function stall(B, ctx, o) {
    const { cx, s, front, k } = o;
    const rot = s > 0 ? 0 : Math.PI;
    P.Env.put(B, "stall_tent", cx, 0.1, front, rot, {
      c: { a: o.col, skirt: COLS[(k + 2) % 6], drape: k % 3 ? 0xf0e2c4 : 0xf6d9b0 },
    });
    const set = GOODS[o.goods];
    P.Env.put(B, set[k % set.length], cx, 0.1, front, rot);
    P.Env.board(B, {
      x: cx,
      y: 2.93,
      z: front + s * 0.68,
      w: 2.9,
      h: 0.52,
      rot,
      text: o.text,
      sub: o.sub,
      bg: o.bg,
    });
    if (k % 2 === 0) ctx.pools.push({ x: cx, z: front + s * 1.4, s: 0.9, y: 2.5, warm: true });
    stallColliders(ctx, o, front - s * 1.0);
  }

  /** The solid bits of a stall: one side post line, the counter and the back panel. */
  function stallColliders(ctx, o, zc) {
    const { cx, front, back } = o;
    K().col(
      ctx,
      cx - W / 2,
      cx - W / 2 + 0.1,
      Math.min(back, front) - 0.1,
      Math.max(back, front) + 0.1,
      "stalls",
    );
    K().col(ctx, cx - W / 2, cx + W / 2, zc - 0.55, zc + 0.55, "stalls");
    K().col(ctx, cx - W / 2, cx + W / 2, back - 0.15, back + 0.15, "stalls");
  }

  /** The text and colour of the nth ordinary stall of a type. */
  const dress = (type, n) => ({
    text: NAMES[type][n % NAMES[type].length].toUpperCase(),
    sub: "Pasar Ramadan",
    bg: ["#d9822b", "#2f7d4f", "#7b3f9e", "#2a63b0"][n % 4],
  });

  /** Both rows of stalls. */
  function rows(B, ctx, Z) {
    const x0 = Z.x0 + 2;
    const n = Math.floor((Z.x1 - 2 - x0) / W);
    [
      { row: "N", s: 1, front: Z.laneZ0, back: Z.z0 },
      { row: "S", s: -1, front: Z.laneZ1, back: Z.z1 },
    ].forEach((r) => {
      for (let i = 0; i < n; i++) {
        const cx = x0 + W * (i + 0.5);
        const food = FOOD.find((f) => f.row === r.row && f.i === i);
        const type = food ? "food" : TYPES[(i * 3 + (r.s > 0 ? 1 : 2)) % TYPES.length];
        const look = food ? { text: food.text, sub: food.sub, bg: "#c43b2f" } : dress(type, i);
        stall(B, ctx, {
          cx,
          s: r.s,
          front: r.front,
          back: r.back,
          goods: food ? food.id : type,
          k: i + (r.s > 0 ? 0 : 7),
          col: COLS[(i + (r.s > 0 ? 0 : 3)) % 6],
          ...look,
        });
        if (food && FOOD_STEAM.indexOf(food.id) >= 0)
          (ctx.steam = ctx.steam || []).push({ x: cx, y: 1.45, z: r.front + r.s * 0.55 });
        if (food)
          ctx.bazaarStalls.push({
            id: "bazaar_" + food.id,
            x: cx,
            z: r.front + r.s * 1.0 + 0,
            facing: r.s > 0 ? Math.PI : 0,
            text: food.text,
          });
      }
    });
  }

  /** The modelled gateway at one end of the street, its name on both faces. */
  function arch(B, ctx, x, Z, sub) {
    const zc = (Z.laneZ0 + Z.laneZ1) / 2;
    P.Env.put(B, "bazaar_gate", x, 0.1, zc, Math.PI / 2);
    [zc - 5.4, zc + 5.4].forEach((z) => K().col(ctx, x - 0.5, x + 0.5, z - 0.5, z + 0.5, "column"));
    [-1, 1].forEach((s) =>
      P.Env.board(B, {
        x: x + s * 0.34,
        y: 5.55,
        z: zc,
        w: 6.4,
        h: 0.9,
        rot: (s * Math.PI) / 2,
        text: "PASAR RAMADAN",
        sub: s < 0 ? sub[0] : sub[1],
        bg: "#14503a",
        fg: "#ffe7a0",
      }),
    );
    ctx.pools.push({ x, z: zc, s: 1.2, y: 4.4, warm: true });
  }

  /** Festoons of bulbs and lanterns down the street on their posts, the tables in the middle and the paved floor. */
  function street(B, ctx, Z) {
    const zc = (Z.laneZ0 + Z.laneZ1) / 2;
    B.aabb("paving", Z.x0 - 0.5, 0, Z.z0, Z.x1 + 0.5, 0.12, Z.z1, 0xece6da);
    for (const dz of [-3, 3]) {
      for (let x = Z.x0 + 3; x < Z.x1 - 3; x += 8) {
        B.cyl("metal", x, 2.1, zc + dz, 0.035, 4.2, 8, 0x8a9096);
        if (x + 8 < Z.x1 - 3) P.Env.put(B, "lantern_line", x + 4, 4.18, zc + dz, 0);
      }
      for (let x = Z.x0 + 8; x < Z.x1 - 6; x += 12)
        ctx.pools.push({ x, z: zc + dz, s: 1.0, y: 3.5, warm: true });
    }
    for (let x = Z.x0 + 10; x < Z.x1 - 6; x += 9) {
      const t = { x, z: zc };
      ctx.tables.push(t);
      if (P.HawkerDress) P.HawkerDress.stoolFrame(B, t); // a stem and a foot under each seat: no floating discs
    }
  }

  /** Build the bazaar street. */
  function build(B, ctx) {
    const Z = ctx.L.centre.bazaar;
    ctx.bazaarStalls = [];
    street(B, ctx, Z);
    rows(B, ctx, Z);
    arch(B, ctx, Z.arch[0], Z, ["Selamat datang · Welcome", "Selamat berbuka"]);
    arch(B, ctx, Z.arch[1], Z, ["Selamat berbuka", "Terima kasih · See you again"]);
  }

  P.CentreBazaar = { build, FOOD, W };
})((window.KQ = window.KQ || {}));
