/* Kampung Quest — Pasir Ris (KQ.WorldParts.Pasir), PLAY-036: the forecourt and the back garden of block 483, the town
   plaza round the station's covered way, the town park with its fishing pond, Atlantis Park, the running track, the
   neighbourhood mosque and the trees between the flats. `build` lays out the whole district: the streets are in
   pasir-roads.js, the ground in pasir-shore.js, the mall in pasir-mall.js, Downtown East in pasir-east.js, the big park
   in pasir-park.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const put = (...a) => P.Env.put(...a);
  const PI = Math.PI;
  const PAVE = 0.1;
  const board = (B, o) => P.Env.board(B, Object.assign({ rot: 0 }, o));

  /** A flat patch of ground: rectangle R, `y` high. */
  const patch = (B, key, R, y, tint) => B.aabb(key, R.x0, 0, R.z0, R.x1, y, R.z1, tint);

  /** Benches: [x, z, rot]. */
  const benches = (B, ctx, list) => list.forEach(([x, z, r]) => K().bench(B, ctx, x, z, r));

  /** Block 483: the paving before its shops, its board, the playground behind it (block-play.js), seats. */
  function forecourt(B, ctx) {
    const { block: b, walk: W } = ctx.L.pasir;
    patch(B, "paving", { x0: b.x0 - 1, x1: b.x1 + 1, z0: b.z1 + 1, z1: b.z1 + 4.2 }, PAVE, 0xf0e2c6); // prettier-ignore
    patch(B, "paving", { x0: W.x1, x1: 833, z0: b.z0 - 4.2, z1: b.z0 - 1 }, PAVE, 0xf0e2c6);
    P.BlockPlay.build(B, ctx);
    benches(B, ctx, [[812, b.z0 - 2.4, PI], [821.8, -93, PI / 2], [821.8, -89, PI / 2], [828, b.z0 - 2.4, PI], [830, b.z1 + 1.5, 0]]); // prettier-ignore
    put(B, "b483_zone", 836.5, 0, -98.3, 0);
    K().col(ctx, 834.9, 838.1, -98.45, -98.15, "sign");
    board(B, { x: 836.5, y: 0.8, z: -98.22, w: 2.3, h: 0.36, text: "PASIR RIS ZONE 4", bg: "#8a4f2c", fg: "#f6e2b0" }); // prettier-ignore
    board(B, { x: 825.5, y: 2.45, z: b.z1 - 0.18, w: 2.2, h: 0.62, text: "Pasir Ris", sub: "Drive 4", bg: "#1f2a4d", fg: "#e8c46a" }); // prettier-ignore
    [814, 830].forEach((x) => {
      put(B, "bed_ixora", x, 0, b.z1 + 5.2, 0);
      K().col(ctx, x - 1.5, x + 1.5, b.z1 + 4.7, b.z1 + 5.7, "planter");
    });
    K().tree(840, -72, 1, "rain");
    K().tree(834.5, -90, 0.9, "street");
  }

  /** The bands of the plaza's paving and its flower beds. */
  function plazaGround(B, ctx, Z) {
    patch(B, "paving", Z, PAVE, 0xe9e2d6);
    for (let z = Z.z0 + 2, i = 0; z < -8; z += 3.4, i += 1)
      B.aabb("tiles", Z.x0, PAVE, z, Z.x1, PAVE + 0.004, z + 1.1, i % 2 ? 0xb98a66 : 0xc6c2bc);
    [
      [568, -34, 574, -32],
      [584, -34, 592, -32],
      [566, -11, 570, -9.4],
      [545, -34, 551, -32.4],
    ].forEach(([x0, z0, x1, z1], i) => K().planter(B, ctx, x0, z0, x1, z1, i % 2 ? 0xf2c230 : 0xe8789a)); // prettier-ignore
  }

  /** The stalls of the weekend market: [model, x, z, rot]. */
  const MARKET = [
    ["pr_market_stall", 569, -25, PI / 2],
    ["pr_market_stall_b", 569, -20.5, PI / 2],
    ["pr_market_stall", 577, -29, 0],
    ["pr_market_stall_b", 581, -29, 0],
    ["pr_market_stall", 585, -29, 0],
    ["pr_market_stall_b", 590.4, -23, -PI / 2],
    ["pr_market_stall", 590.4, -18.5, -PI / 2],
  ];

  /** The town plaza: bands of grey and brown paving, trees in beds, seats, the market. */
  function plaza(B, ctx) {
    plazaGround(B, ctx, ctx.L.pasir.plaza);
    MARKET.forEach(([name, x, z, rot]) => {
      const [w, d] = Math.abs(Math.sin(rot)) > 0.5 ? [0.75, 1.25] : [1.25, 0.75];
      put(B, name, x, PAVE, z, rot);
      K().col(ctx, x - w, x + w, z - d, z + d, "stalls");
    });
    [
      [579.5, -21],
      [549.5, -20],
      [592, -11.5],
    ].forEach(([x, z]) => {
      put(B, "garden_tree", x, 0, z, x, { s: 0.72, c: { rod: 0xe8789a } });
      K().col(ctx, x - 1.55, x + 1.55, z - 1.55, z + 1.55, "planter");
      ctx.pools.push({ x, z, s: 1.3, y: 6.4, warm: true });
    });
    benches(B, ctx, [[546, -14, PI / 2], [546, -26, PI / 2], [583, -14, PI], [576, -14, PI], [566, -14.5, -PI / 2]]); // prettier-ignore
    [
      [553, -8.4], [553, -28], [566.4, -29.4], [574, -12], [587, -12], [595.4, -28],
    ].forEach(([x, z]) => P.Gelam.lampPost(B, ctx, x, z)); // prettier-ignore
  }

  /** An oval of water in a stone rim, solid for walkers: middle x, z, half axes a, b. */
  function pondAt(B, ctx, o) {
    const oval = (k) => {
      const s = new THREE.Shape();
      s.absellipse(0, 0, o.a * k, o.b * k, 0, PI * 2);
      return new THREE.ShapeGeometry(s, 28);
    };
    const lay = (key, k, y, tint) =>
      B.geo(key, oval(k), P.compose(o.x, y, o.z, [-PI / 2, 0, 0], 1, 1, 1), tint);
    lay("concrete", 1.06, 0.03, 0xcfc6b4);
    lay("dark", 1, 0.045, 0x4f9fb8);
    const n = 16;
    for (let i = 0; i < n; i += 1) {
      const z0 = o.z - o.b + (2 * o.b * i) / n;
      const u = (z0 + o.b / n - o.z) / o.b;
      const w = o.a * Math.sqrt(1 - u * u);
      K().col(ctx, o.x - w, o.x + w, z0, z0 + (2 * o.b) / n, "water");
    }
  }

  /** The town park: the fishing pond with its deck, benches round it, shade. */
  function townPark(B, ctx) {
    const R = ctx.L.pasir.pond;
    const [x, z] = [(R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2];
    pondAt(B, ctx, { x, z, a: 9.6, b: 10.5 });
    patch(B, "paving", { x0: R.x0 - 2, x1: R.x0 + 1.6, z0: R.z0, z1: -6 }, 0.06, 0xe0b89c);
    patch(B, "paving", { x0: R.x0 + 1.6, x1: R.x1, z0: R.z1, z1: R.z1 + 2.4 }, 0.06, 0xe0b89c);
    benches(B, ctx, [[614.6, -30, PI / 2], [614.6, -20, PI / 2], [621, -7.6, PI], [632, -7.6, PI], [638.6, -24, -PI / 2]]); // prettier-ignore
    [
      [616, -38, 1.1], [638.6, -37, 1], [639.4, -13, 0.95],
    ].forEach(([tx, tz, s]) => K().tree(tx, tz, s, "rain")); // prettier-ignore
    [
      [613.4, -14],
      [613.4, -35],
    ].forEach(([lx, lz]) => P.Gelam.lampPost(B, ctx, lx, lz));
    board(B, { x: 616.6, y: 1.35, z: -9.6, w: 2.8, h: 0.6, text: "PASIR RIS TOWN PARK", bg: "#2f6b3f", fg: "#fff6dc" }); // prettier-ignore
    [-1.25, 1.25].forEach((d) => B.aabb("wood", 616.6 + d - 0.06, 0, -9.7, 616.6 + d + 0.06, 1.75, -9.61, 0x8a5a34)); // prettier-ignore
    B.aabb("wood", 615.15, 1, -9.68, 618.05, 1.7, -9.63, 0x8a5a34);
    K().col(ctx, 615, 618.2, -9.85, -9.5, "sign");
  }

  /** The running track of the sports centre round its grass, with goals. */
  function sports(B, ctx) {
    const R = ctx.L.pasir.sports;
    const inner = { x0: R.x0 + 4, x1: R.x1 - 4, z0: R.z0 + 4, z1: R.z1 - 4 };
    patch(B, "rubber", R, 0.03, 0xb9573f);
    [1.3, 2.6].forEach((d) => {
      const [a, b, c, e] = [R.x0 + d, R.x1 - d, R.z0 + d, R.z1 - d];
      [[a, c, b, c], [a, e, b, e], [a, c, a, e], [b, c, b, e]].forEach(([x0, z0, x1, z1]) => B.aabb("marking", x0 - 0.03, 0.03, z0 - 0.03, x1 + 0.03, 0.038, z1 + 0.03, 0xf6f3ec)); // prettier-ignore
    });
    patch(B, "tiles", inner, 0.045, 0x6fae5c);
    const zm = (R.z0 + R.z1) / 2;
    [inner.x0 + 0.6, inner.x1 - 0.6].forEach((x) => {
      [-1.5, 1.5].forEach((d) => B.cyl("metal", x, 1, zm + d, 0.05, 2, 8, 0xf6f6f2));
      B.box("metal", x, 2, zm, 0.1, 0.1, 3.1, 0xf6f6f2);
      [-1.5, 1.5].forEach((d) => K().col(ctx, x - 0.08, x + 0.08, zm + d - 0.08, zm + d + 0.08, "pillar")); // prettier-ignore
    });
  }

  /** Atlantis Park between the flats: a paved round with a fountain tree, beds and seats. */
  function atlantis(B, ctx) {
    const R = ctx.L.pasir.atlantis;
    const [x, z] = [(R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2];
    patch(B, "paving", { x0: x - 5, x1: x + 5, z0: z - 5, z1: z + 5 }, 0.06, 0xd9e4ea);
    patch(B, "paving", { x0: x - 1.2, x1: x + 1.2, z0: R.z0, z1: z - 5 }, 0.06, 0xe0b89c);
    patch(B, "paving", { x0: x - 1.2, x1: x + 1.2, z0: z + 5, z1: R.z1 }, 0.06, 0xe0b89c);
    put(B, "garden_tree", x, 0, z, 0.4, { s: 0.9, c: { rod: 0x3f9fb8 } });
    K().col(ctx, x - 1.95, x + 1.95, z - 1.95, z + 1.95, "planter");
    benches(B, ctx, [
      [x - 4, z, PI / 2],
      [x + 4, z, -PI / 2],
    ]);
    K().tree(R.x0 + 1.5, R.z0 + 4, 0.95, "rain");
    K().tree(R.x1 - 1.5, R.z1 - 4, 0.95, "rain");
  }

  /** The neighbourhood mosque: its hall and minaret are solid, its porch is open. */
  function mosque(B, ctx) {
    const { x, z } = ctx.L.pasir.mosque;
    const wall = (x0, z0, x1, z1) => K().col(ctx, x + x0, x + x1, z + z0, z + z1, "mosque-wall");
    B.aabb("limestone", x - 11, 0, z - 16, x + 11, 0.1, -6, 0xf6eedc);
    put(B, "quarter_mosque", x, 0.1, z, 0);
    P.MosqueYard.openDoor(B, { x, y: 0.3, z: z - 3.5, w: 1.9, h: 2.6, rot: 0 });
    P.Env.board(B, { x, y: 5.18, z: z + 0.02, w: 3.4, h: 0.5, rot: 0, text: "MASJID PASIR RIS", bg: "#1f5f4a", fg: "#fbe9c0" }); // prettier-ignore
    wall(-9, -15, 9, -3.6);
    P.PorchWudu.build(B, ctx, P.PorchWudu.pasir(ctx.L.pasir));
    [-2, 2].forEach((d) => wall(d - 0.5, -0.8, d + 0.5, 0.05));
    [-5.65, 5.65].forEach((d) => wall(d - 0.35, -3.6, d + 0.35, 0.05));
    [-0.97, 0.97].forEach((d) => wall(d - 0.05, -3.6, d + 0.05, -2.6)); // the open leaves of the door
    wall(-9.7, -3.9, -6.3, -0.5);
    [-8.6, 8.6].forEach((d) => {
      K().planter(B, ctx, x + d - 1.9, -9.6, x + d + 1.9, -8.4, 0xffffff);
      K().tree(x + d * 1.35, -21, 0.95, "rain");
    });
    [-4.4, 4.4].forEach((d) => K().bench(B, ctx, x + d, -9, 0));
  }

  /** Trees along the streets and between the flats: [x, z, scale]. */
  const TREES = [
    [495, -50, 1], [508, -60, 1.1], [528, -60, 0.95], [552, -66, 1.05], [575, -64, 1], [590, -58, 1.1], [500, -86, 1],
    [556, -88, 0.95], [580, -88, 1.1], [592, -76, 1], [664, -70, 1], [680, -70, 1.05], [712, -84, 1.1], [700, -76, 1],
    [712, -48, 0.95], [668, -26, 1.05], [672, -14, 1], [700, -30, 0.9], [741, -44, 1], [752, -40, 0.95], [779, -50, 1.05],
    [781, -14, 1], [765, -14, 0.95], [796, -32, 1], [796, -56, 0.95], [802, -12, 1], [840, -36, 1], [838, -14, 0.9],
    [866, -66, 1.05], [884, -66, 1], [868, -100, 1], [884, -108, 1.05], [862, -36, 0.95], [888, -36, 1],
    [500, 18, 1], [530, 20, 1.1], [560, 21, 1], [596, 19, 1.05], [626, 21, 0.95], [672, 20, 1.1], [702, 18, 1],
    [736, 21, 1.05], [768, 19, 0.95], [800, 21, 1.1], [842, 20, 1], [872, 19, 1.05],
  ]; // prettier-ignore

  /** Lay the whole district out. */
  function build(B, ctx) {
    ctx.seatSpots = ctx.seatSpots || [];
    P.PasirRoads.build(B, ctx);
    forecourt(B, ctx);
    plaza(B, ctx);
    P.PasirMall.build(B, ctx);
    townPark(B, ctx);
    sports(B, ctx);
    atlantis(B, ctx);
    mosque(B, ctx);
    TREES.forEach(([x, z, s]) => K().tree(x, z, s, "rain"));
    P.PasirFood.hawker(B, ctx);
    P.PasirEast.build(B, ctx);
    P.PasirPark.build(B, ctx);
  }

  P.Pasir = { build, pondAt };
})((window.KQ = window.KQ || {}));
