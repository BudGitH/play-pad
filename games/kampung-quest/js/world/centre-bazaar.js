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

  /** Trays of food and a pot on the counter. */
  function foodGoods(B, cx, z, s, k) {
    const cols = [0xf2a33a, 0xc9762b, 0xe9d3a0, 0x7fbf3f];
    for (let j = 0; j < 4; j++)
      B.box("plastic", cx - 1.2 + j * 0.8, 1.15, z, 0.55, 0.2, 0.45, cols[(j + k) % 4]);
    B.cyl("metal", cx, 1.2, z - s * 0.2, 0.28, 0.3, 14, 0x9aa0a6);
  }

  /** A rail of hanging clothes. */
  function clothesGoods(B, cx, front, s, k) {
    B.box("metal", cx, 1.9, front - s * 1.8, W - 0.5, 0.05, 0.05, 0x6d7277);
    for (let j = 0; j < 6; j++) {
      B.box(
        "plastic",
        cx - 1.3 + j * 0.52,
        1.35,
        front - s * 1.8,
        0.4,
        1.0,
        0.06,
        COLS[(j + k) % 6],
      );
    }
  }

  /** A bunch of balloons. */
  function toyGoods(B, cx, front, s, k) {
    const ball = P.cached("balloon", () => new THREE.SphereGeometry(0.28, 12, 8));
    for (let j = 0; j < 5; j++) {
      const m = P.compose(cx - 1.2 + j * 0.6, 2.0 + (j % 2) * 0.25, front - s * 1.6, 0, 1, 1.2, 1);
      B.geo("plastic", ball, m, COLS[(k + j) % 6]);
    }
  }

  /** The stalls whose pot or grill steams (a rising puff above the counter). */
  const FOOD_STEAM = ["murtabak", "percik", "pisang"];

  /** The goods of one stall on its counter / back wall, by type. */
  function goods(B, type, cx, front, s, k) {
    const z = front - s * 0.45;
    if (type === "food" || type === "dates") foodGoods(B, cx, z, s, k);
    else if (type === "clothes") clothesGoods(B, cx, front, s, k);
    else if (type === "toys") toyGoods(B, cx, front, s, k);
    else
      [-0.9, 0, 0.9].forEach((o, j) =>
        B.cyl("plastic", cx + o, 1.3, z, 0.22, 0.5, 12, [0xf27d2e, 0xe23b3b, 0xf2c230][j]),
      );
  }

  /** One stall: posts, back panel, counter, canopy, valance, sign, goods, lamp, and the colliders. */
  function stall(B, ctx, o) {
    const { cx, s, front, back, type, k } = o;
    const zc = front - s * 1.0;
    stallFrame(B, o, zc);
    K().sign(B, ctx, {
      x: cx,
      y: 2.1,
      z: front + s * 0.5,
      w: 2.6,
      h: 0.5,
      rot: s > 0 ? 0 : Math.PI,
      text: o.text,
      sub: o.sub,
      bg: o.bg,
    });
    goods(B, type, cx, front, s, k);
    B.box("lamp", cx, 2.55, front + s * 0.6, 1.6, 0.05, 0.1, 0xffffff);
    if (k % 2 === 0) ctx.pools.push({ x: cx, z: front + s * 1.4, s: 0.9, y: 2.5, warm: true });
    stallColliders(ctx, o, zc);
  }

  /** The stall's counter, back panel, posts, canopy and valance. */
  function stallFrame(B, o, zc) {
    const { cx, s, front, back, k, col } = o;
    B.aabb("wood", cx - W / 2 + 0.1, 0.12, zc - 0.45, cx + W / 2 - 0.1, 1.0, zc + 0.45, 0xb98a55);
    B.aabb(
      "paint",
      cx - W / 2 + 0.1,
      1.0,
      zc - 0.5,
      cx + W / 2 - 0.1,
      1.06,
      zc + 0.5,
      COLS[(k + 2) % 6],
    );
    B.aabb("paint", cx - W / 2, 0.12, back - s * 0.1, cx + W / 2, 2.9, back + s * 0.1, 0xf2ede2);
    [-1, 1].forEach((d) =>
      B.cyl("metal", cx + d * (W / 2 - 0.05), 1.4, front + s * 0.55, 0.05, 2.8, 8, 0x8a9096),
    );
    B.box(
      "paint",
      cx,
      2.75,
      (front + back) / 2 + s * 0.4,
      W + 0.1,
      0.1,
      Math.abs(front - back) + 1.0,
      col,
      [0.12 * s, 0, 0],
    );
    B.box("paint", cx, 2.45, front + s * 0.9, W + 0.1, 0.32, 0.06, 0xf6f3ec);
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
        const type = food ? "food" : TYPES[(i * 3 + (r.s > 0 ? 0 : 2)) % TYPES.length];
        const look = food ? { text: food.text, sub: food.sub, bg: "#c43b2f" } : dress(type, i);
        stall(B, ctx, {
          cx,
          s: r.s,
          front: r.front,
          back: r.back,
          type,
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

  /** The arch at one end of the street: two posts and a lit sign. */
  function arch(B, ctx, x, Z, label) {
    const zc = (Z.laneZ0 + Z.laneZ1) / 2;
    [Z.laneZ0 + 0.4, Z.laneZ1 - 0.4].forEach((z) => {
      B.box("paint", x, 2.4, z, 0.5, 4.8, 0.5, 0xc43b2f);
      K().col(ctx, x - 0.3, x + 0.3, z - 0.3, z + 0.3, "column");
    });
    B.aabb("paint", x - 0.3, 4.6, Z.laneZ0 + 0.1, x + 0.3, 5.0, Z.laneZ1 - 0.1, 0xc43b2f);
    const rot = label.rot;
    K().sign(B, ctx, {
      x: x + (rot ? -0.32 : 0.32),
      y: 5.6,
      z: zc,
      w: 9,
      h: 1.3,
      rot: rot ? -Math.PI / 2 : Math.PI / 2,
      text: "PASAR RAMADAN",
      sub: label.sub,
      bg: "#1f6f4a",
      bg2: "#14503a",
    });
    K().lampStrip(B, ctx, x, 4.5, zc, 0.2, 5, 1.2);
  }

  /** Strings of fairy lights down the street, the tables in the middle and the paved floor. */
  function street(B, ctx, Z) {
    const zc = (Z.laneZ0 + Z.laneZ1) / 2;
    B.aabb("paving", Z.x0 - 0.5, 0, Z.z0, Z.x1 + 0.5, 0.12, Z.z1, 0xece6da);
    for (const dz of [-3, 3]) {
      B.box("lamp", (Z.x0 + Z.x1) / 2, 3.6, zc + dz, Z.x1 - Z.x0 - 4, 0.05, 0.05, 0xffffff);
      for (let x = Z.x0 + 8; x < Z.x1 - 6; x += 12)
        ctx.pools.push({ x, z: zc + dz, s: 1.0, y: 3.5, warm: true });
      for (let x = Z.x0 + 3; x < Z.x1 - 3; x += 8)
        B.box("metal", x, 1.8, zc + dz, 0.05, 3.6, 0.05, 0x8a9096);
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
    arch(B, ctx, Z.arch[0], Z, { rot: false, sub: "Selamat berbuka · Welcome" });
    arch(B, ctx, Z.arch[1], Z, { rot: true, sub: "Terima kasih · See you again" });
  }

  P.CentreBazaar = { build, FOOD, W };
})((window.KQ = window.KQ || {}));
