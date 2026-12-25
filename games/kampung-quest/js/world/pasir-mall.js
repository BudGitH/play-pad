/* Kampung Quest — Pasir Ris 8 (KQ.WorldParts.PasirMall), PLAY-036: the mall on the ground floor of the podium, the bus
   hall behind it and the homes on its deck. The podium (pasir_set.py pr_podium) is an open shell: here are its floors,
   its solid parts, six furnished shops along the back, the wavy timber ceiling, the seats, and the lounge and the little
   market behind the glass front. The plan is layout-pasir.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const put = (...a) => P.Env.put(...a);
  const PI = Math.PI;
  const FLOOR = 0.115;
  const DECK = 9;
  /** The two rows of shops along the back: x from and to; the way to the bus hall runs between them. */
  const ROWS = [
    [501.1, 514.9],
    [520.1, 533.7],
  ];
  const DOORS = -23.5; // the line of the shops' doors
  const REAR = -27.4;
  /** The shops from west to east: board, second line, colour. */
  const SHOPS = [
    ["KEDAI PANTAI", "Beach things", "#2f8fb5"],
    ["ROTI & KEK", "Bakery", "#b5602c"],
    ["PERMAINAN", "Toys & kites", "#e8432f"],
    ["BUKU & PENA", "Books & pens", "#7b3f9e"],
    ["KEDAI KASUT", "Shoes", "#2f6a60"],
    ["AIS KRIM", "Ice cream", "#d9669a"],
  ];
  const HOMES = [500, 513, 526]; // the towers' middles on the deck

  /** Floors of the mall and of the bus hall, and the way out to the buses. */
  function floors(B) {
    B.aabb("terrazzo", 501.1, 0, REAR, 533.8, FLOOR, -11, 0xf4eee2);
    B.aabb("terrazzo", 492, 0, -37, 534, FLOOR, REAR, 0xe6e2da);
    B.aabb("tiles", 514.9, FLOOR, REAR, 520.1, FLOOR + 0.004, -11, 0xd9c4a0); // the way through
    B.aabb("tiles", 501.3, FLOOR, -19.9, 533.7, FLOOR + 0.003, -19.1, 0xd9c4a0);
  }

  /** What one cannot walk through: glass, walls, columns. */
  function solids(ctx) {
    const c = (x0, x1, z0, z1, kind) => K().col(ctx, x0, x1, z0, z1, kind);
    c(501, 515, -11.35, -11, "lib-glass");
    c(520, 534, -11.35, -11, "lib-glass");
    c(500.9, 501.2, -27.5, -11.2, "lib-glass");
    c(533.7, 534, -36.8, -11.2, "shop-wall");
    c(492, 492.3, -36.8, -27.5, "shop-wall");
    [492.28, 501, 509, 517, 525, 533.6].forEach((x) => c(x - 0.3, x + 0.3, -27.8, -27.2, "column"));
    [492.28, 500.8, 507.4, 514, 520.6, 527.2, 533.6].forEach((x) =>
      c(x - 0.3, x + 0.3, -37, -36.4, "column"),
    );
    [492.55, 496.55, 500.45].forEach((x) =>
      [-11.55, -19.4].forEach((z) => c(x - 0.5, x + 0.5, z - 0.5, z + 0.5, "column")),
    );
  }

  /** One row of shops: rooms, party walls, the wall behind and the fascia with the boards. */
  function row(B, ctx, [x0, x1], shops) {
    const w = (x1 - x0) / shops.length;
    shops.forEach(([text, sub, bg], i) => {
      const x = x0 + w * (i + 0.5);
      P.ShopRoom.room(B, ctx, { x, z: DOORS + 2.2, rot: 0, w, text, bg, deep: 6.25 });
      K().sign(B, ctx, { x, y: 3.86, z: DOORS + 0.14, w: w - 0.7, h: 0.62, text, sub, bg });
    });
    for (let i = 0; i <= shops.length; i += 1)
      B.aabb("paint", x0 + w * i - 0.11, 0, REAR, x0 + w * i + 0.11, 4.4, DOORS + 0.1, 0xfbf7ee);
    B.aabb("paint", x0, 0, REAR - 0.14, x1, 4.4, REAR, 0xfbf7ee);
    B.aabb("paint", x0, 3.36, DOORS - 0.12, x1, 4.4, DOORS + 0.12, 0xfbf7ee);
    B.aabb("wood", x0, 3.3, DOORS + 0.1, x1, 3.38, DOORS + 0.2, 0xb98c60);
  }

  /** The timber waves under the ceiling of the walk before the shops, and its light. */
  function ceiling(B, ctx) {
    for (let x = 503.4; x < 533; x += 4) put(B, "pr_slat_ceiling", x, 4.38, -19.5, 0);
    for (let x = 505; x < 533; x += 8) ctx.pools.push({ x, z: -19.5, s: 1, y: 4.1, warm: true });
  }

  /** A round seat with its plant; people sit round it. */
  function island(B, ctx, x, z) {
    put(B, "pr_mall_bench", x, FLOOR, z, 0);
    K().col(ctx, x - 1.1, x + 1.1, z - 1.1, z + 1.1, "bench");
    for (let i = 0; i < 4; i += 1) {
      const a = PI / 4 + (i * PI) / 2;
      ctx.seatSpots.push({
        ...{ x: x + Math.sin(a) * 0.98, z: z + Math.cos(a) * 0.98, y: FLOOR + 0.45 },
        ...{ heading: a, kind: "bench", front: 0.2, group: "mall8:" + Math.round(x) },
      });
    }
  }

  /** Behind the glass: tables to sit at on the west side, two market stalls on the east side. */
  function front(B, ctx) {
    [504, 507.6, 511.2].forEach((x) => {
      const t = { x, z: -14.3 };
      ctx.tables.push(t);
      if (P.HawkerDress) P.HawkerDress.stoolFrame(B, t);
    });
    [
      ["pr_market_stall", 524],
      ["pr_market_stall_b", 529.4],
    ].forEach(([name, x]) => stall(B, ctx, name, x, -13.6, FLOOR, PI));
    [507.6, 525.4].forEach((x) => island(B, ctx, x, -18));
  }

  /** A striped market stall one can walk round. */
  function stall(B, ctx, name, x, z, y, rot) {
    put(B, name, x, y || 0, z, rot || 0);
    K().col(ctx, x - 1.25, x + 1.25, z - 0.75, z + 0.75, "stalls");
  }

  /** The bus hall: seats, the berths' numbers, and the apron with its painted lots. */
  function busHall(B, ctx) {
    const L = ctx.L.pasir.busHall;
    [496.5, 504.1, 510.7, 523.9, 530.4].forEach((x, i) => {
      K().bench(B, ctx, x, -34.6, PI);
      K().sign(B, ctx, { x, y: 4.1, z: -36.3, w: 1.6, h: 0.62, text: "B" + (i + 1), sub: ["21", "12", "354", "3", "88"][i], bg: "#c9557c" }); // prettier-ignore
      B.plane("dark", x, 4.1, -36.33, 1.7, 0.72, PI, null, 0x5a4a52);
    });
    B.aabb("asphalt", 492, 0, L.z0, 543, FLOOR, -37, 0xa8a8a8);
    B.aabb("asphalt", L.lane.x0, 0, -37, L.lane.x1, FLOOR, -6, 0xa8a8a8);
    B.aabb("asphalt", L.lane.x0, 0, -6, L.lane.x1, 0.14, -3.5, 0xa8a8a8);
    [499, 513, 527].forEach((x) =>
      [-1, 1].forEach((s) =>
        B.aabb("marking", x - 6, FLOOR, -41.4 + s * 1.7, x + 6, FLOOR + 0.008, -41.3 + s * 1.7, 0xf2f2ee),
      ),
    ); // prettier-ignore
  }

  /** The homes on the deck: three towers. */
  function homes(B) {
    HOMES.forEach((x, i) =>
      put(B, "pr_tower", x, DECK, -27, 0, { c: { wall: [0xeeeadd, 0xe6eef0, 0xf3e6da][i] } }),
    );
  }

  /** Build it all. */
  function build(B, ctx) {
    const M = ctx.L.pasir.mall;
    put(B, "pr_podium", M.x, 0, M.z, 0);
    K().sign(B, ctx, { x: 517.5, y: 5.22, z: -10.95, w: 9.2, h: 1, text: "PASIR RIS 8", sub: "Mall · Bus · MRT", bg: "#1f6a5c" }); // prettier-ignore
    floors(B);
    solids(ctx);
    ROWS.forEach((r, i) => row(B, ctx, r, SHOPS.slice(i * 3, i * 3 + 3)));
    ceiling(B, ctx);
    front(B, ctx);
    busHall(B, ctx);
    homes(B);
  }

  P.PasirMall = { build, stall };
})((window.KQ = window.KQ || {}));
