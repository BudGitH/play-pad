/* Kampung Quest — Gelam Bay's heritage quarter (KQ.WorldParts.Gelam), PLAY-033: Masjid Gelam and its yard, the palm-lined
   walking street between two rows of shophouses, Lorong Warna with its painted walls, the yellow heritage house, a small
   garden, two food stalls and the shop fronts. Every building is a Blender model (env-kit.js); this file only places
   them, with their colliders, lamps and boards. The waterfront is gelam-bay.js, the plan layout-gelam.js.
   Generic, unbranded names; all food halal. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const PI = Math.PI;
  const FLOOR = 0.12;
  const put = (...a) => P.Env.put(...a);

  /** Model, width, wall colour, shutter colour, board text, its second line, board colour. */
  const NORTH = [
    ["shophouse_a", 5, 0xf3d9b8, 0x2f7f86, "BATIK & KAIN", "Kain batik · Textiles", "#7a3226"],
    ["shophouse_b", 4.6, 0xbfe0d8, 0xb5533c, "MINYAK ATTAR", "Perfume oils", "#6a3f7a"],
    ["shophouse_c", 6, 0xf6e3b0, 0x2f6f8f, "NASI PADANG", "Masakan kampung", "#8a3f2a"],
    ["shophouse_a", 5, 0xf2c4b4, 0x3a7a5a, "KEDAI KASUT", "Sandals & shoes", "#2f6f5a"],
    ["shophouse_b", 4.6, 0xd4dcf2, 0x7a4a8a, "TEH TARIK", "Pulled tea", "#a8620b"],
  ];
  const SOUTH = [
    ["shophouse_b", 4.6, 0xf6d2dc, 0x2f7f86, "PERMAIDANI", "Rugs & lanterns", "#7a2f4a"],
    ["shophouse_a", 5, 0xdcebc4, 0xb5653a, "ROTI & KEK", "Bakery", "#8a5a2a"],
    ["shophouse_a", 5, 0xf7e8cf, 0x2a63a0, "SONGKOK & BAJU", "Hats & baju Melayu", "#1f5fa8"],
    ["shophouse_c", 6, 0xcfe6ee, 0xa84a3a, "GELAM INN", "Rumah tetamu", "#2f3b6a"],
    ["shophouse_b", 4.6, 0xf3dba0, 0x4a7a4a, "BUKU LAMA", "Old books & maps", "#5a4a2a"],
  ];
  const LANE = [
    ["shophouse_b", 4.4, 0x7fcfc4, 0xf0a03a, "AIS KRIM", "Ice cream", "#d9669a"],
    ["shophouse_b", 4.4, 0xf79a7a, 0x2f5f8a, "STUDIO CAT", "Art studio", "#2f3b4a"],
    ["shophouse_b", 4.4, 0xf6d35a, 0x8a3f6a, "BASIKAL", "Bicycle shop", "#1a8c7a"],
    ["shophouse_b", 4.4, 0xa9b8f0, 0xe2683a, "PERMAINAN", "Toys & kites", "#e8432f"],
    ["shophouse_b", 4.4, 0xf2a8c4, 0x2f8f83, "KEDAI GAMBAR", "Photos & frames", "#4a4f8a"],
    ["shophouse_b", 4.4, 0xb8dc8a, 0x9a4a3a, "TANAMAN", "Plants & pots", "#3f7f3a"],
  ];
  const MURALS = ["mural_boat", "mural_kites", "mural_batik", "mural_house"];

  /** A row of houses filling x0..x1 along the front line z, facing `rot`; widths are stretched to fit. */
  function row(B, ctx, list, x0, x1, z, rot) {
    const total = list.reduce((n, h) => n + h[1], 0);
    const k = (x1 - x0) / total;
    let x = x0;
    list.forEach(([model, w0, wall, shutter, text, sub, bg]) => {
      const w = w0 * k;
      P.CentrePark.house(B, ctx, { x: x + w / 2, z, rot, model, w, wall, shutter, text, sub, bg });
      x += w;
    });
  }

  /** Painted walls: pictures w x h m on a back wall at z, facing `rot`, spread between x0 and x1. */
  function murals(B, x0, x1, z, rot, from) {
    const n = Math.max(1, Math.floor((x1 - x0) / 9));
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i += 1) {
      const x = x0 + w * (i + 0.5);
      B.plane("art", x, 2.15, z, 6.4, 3.4, rot, P.EnvArt.rect(MURALS[(i + from) % MURALS.length]));
    }
  }

  /** Painted end walls: the gables of the rows that face the cross lane, the mosque and the promenade. */
  function gables(B, G) {
    const S = G.street;
    let i = 0;
    G.blocks.forEach(([x0, x1]) =>
      [S.z0 - 5, S.z1 + 5].forEach((z) =>
        [
          [x0 - 0.03, -PI / 2],
          [x1 + 0.03, PI / 2],
        ].forEach(([x, rot]) => {
          i += 1;
          B.plane(
            "art",
            x,
            2.3,
            z + 0.9 * Math.sign(z - 30),
            6.4,
            3.4,
            rot,
            P.EnvArt.rect(MURALS[(i * 3) % 4]),
          );
        }),
      ),
    );
  }

  /** Paved ground of the quarter: [x0, z0, x1, z1, material, colour]. */
  function ground(B, G) {
    const S = G.street;
    [
      [222, 10, S.x0, 50, "terrazzo", 0xe9dfca], // the mosque's yard
      [250, 6, 257, 24, "paving", 0xf0e2c6],
      [S.x0, S.z0, S.x1, S.z1, "paving", 0xe9cfae],
      [G.alley.x0, 6, G.alley.x1, S.z0, "paving", 0xf0e2c6],
      [G.alley.x0, S.z1, G.alley.x1, 68, "paving", 0xf0e2c6],
      [G.lane.x0, G.lane.z0, G.alley.x0, G.lane.z1, "paving", 0xd9d2c8],
      [G.lane.x0 - 4, 36, G.lane.x0, G.lane.z1, "paving", 0xf0e2c6],
      [287, -13.6, 297, -6, "paving", 0xf0e2c6], // up to the heritage house's porch
    ].forEach(([x0, z0, x1, z1, key, c]) => B.aabb(key, x0, 0, z0, x1, FLOOR, z1, c));
    for (let x = S.x0 + 4; x < S.x1; x += 8)
      B.aabb("tiles", x, FLOOR, S.z0, x + 0.4, FLOOR + 0.004, S.z1, 0xb5835a);
  }

  /** Masjid Gelam: the building, its colliders, planters by the porch, lamps and a welcome board. */
  function mosque(B, ctx, G) {
    const m = G.mosque;
    put(B, "masjid_gelam", m.x, 0.1, m.z, PI / 2);
    P.MosqueYard.openDoor(B, { x: m.x1 + 0.12, y: 0.58, z: m.z, w: 2.6, h: 3.4, rot: PI / 2 });
    K().col(ctx, m.x0, m.x1 + 0.4, m.z0, m.z1, "mosque-wall");
    P.PorchWudu.build(B, ctx, P.PorchWudu.gelam(G));
    // the porch is stepped up on to, and the two open leaves of the door stand on it
    B.floors.push({ minX: m.x1 + 0.4, maxX: m.porch.x - 0.7, minZ: m.z - 3.4, maxZ: m.z + 3.4, y: 0.55 }); // prettier-ignore
    [-1.27, 1.27].forEach((o) =>
      K().col(ctx, m.x1 + 0.4, m.x1 + 1.4, m.z + o - 0.07, m.z + o + 0.07, "rail"),
    );
    [-2.7, 2.7].forEach((o) =>
      [m.x1 + 0.7, m.x1 + 3.2].forEach((x) =>
        K().col(ctx, x - 0.3, x + 0.3, m.z + o - 0.3, m.z + o + 0.3, "column"),
      ),
    );
    [m.z - 9, m.z + 9].forEach((z, i) => {
      K().planter(B, ctx, 248.6, z - 3, 250, z + 3, i ? 0xf2c230 : 0xffffff);
    });
    P.Env.board(B, {
      x: 250.4,
      y: 1.5,
      z: 22.6,
      w: 2.4,
      h: 0.9,
      rot: PI / 2,
      text: "MASJID GELAM",
      sub: "Open day and night",
      bg: "#1f6f4a",
      fg: "#ffffff",
    });
    [21.5, 23.7].forEach((z) => B.box("metal", 250.34, 0.98, z, 0.07, 1.75, 0.07, 0x5a6168));
    K().col(ctx, 250.2, 250.5, 21.4, 23.8, "column");
  }

  /** Palms, lamps, cafe tables and planters down the middle of the walking street. */
  function street(B, ctx, G) {
    const S = G.street;
    for (let i = 0, x = S.x0 + 9; x < S.x1 - 3; i += 1, x += 5.2) {
      if (x > G.alley.x0 - 1 && x < G.alley.x1 + 1) continue;
      [S.z0 + 3.1, S.z1 - 3.1].forEach((z, s) => {
        const kind = (i + s) % 3;
        if (kind === 0) palm(B, ctx, x, z, i + s);
        else if (kind === 1) lampPost(B, ctx, x, z);
        else cafe(B, ctx, x, z, i);
      });
    }
    for (let x = S.x0 + 16; x < S.x1 - 8; x += 16) {
      if (Math.abs(x - 291) < 8) continue;
      festoon(B, ctx, x, S.z0 + 0.1, S.z1 - 0.1);
    }
    put(B, "street_gate", S.x1 - 0.6, 0.1, (S.z0 + S.z1) / 2, PI / 2);
    [-3.7, 3.7].forEach((o) =>
      K().col(ctx, S.x1 - 1.2, S.x1, 30 + o - 0.8, 30 + o + 0.8, "column"),
    );
  }

  /** A string of lanterns from house to house across the street. */
  function festoon(B, ctx, x, z0, z1) {
    const half = (z1 - z0) / 2;
    put(B, "lantern_line", x, 5.6, (z0 + z1) / 2, PI / 2, { s: [half / 4, 1, 1] });
    ctx.pools.push({ x, z: (z0 + z1) / 2, s: 1.1, y: 4.8, warm: true });
  }

  /** A royal palm in a stone ring. */
  function palm(B, ctx, x, z, k) {
    put(B, "palm_royal", x, 0.1, z, k * 1.9, { s: 0.92 + (k % 3) * 0.08 });
    B.cyl("concrete", x, 0.15, z, 0.55, 0.3, 16, 0xcfc6b4);
    B.cyl("soil", x, 0.3, z, 0.47, 0.02, 16, 0xffffff);
    K().col(ctx, x - 0.4, x + 0.4, z - 0.4, z + 0.4, "tree");
  }

  /** A cast-iron street lantern with its light. */
  function lampPost(B, ctx, x, z) {
    put(B, "lamp_heritage", x, FLOOR, z, 0);
    ctx.lamps.push(new THREE.Vector3(x, 3.9, z));
    K().col(ctx, x - 0.2, x + 0.2, z - 0.2, z + 0.2, "lamp");
  }

  /** A cafe table under an umbrella with its stools. */
  function cafe(B, ctx, x, z, k) {
    put(B, "umbrella_table", x, FLOOR, z, k * 0.7, {
      c: { a: [0x2f8f83, 0xc8453a, 0xd99a2b, 0x4a5fa8][k % 4] },
    });
    K().col(ctx, x - 1.05, x + 1.05, z - 1.05, z + 1.05, "cafe");
    for (let i = 0; i < 4; i += 1) {
      const a = k * 0.7 + (i * PI) / 2;
      (ctx.seatSpots = ctx.seatSpots || []).push({
        x: x + Math.sin(a) * 0.85,
        z: z + Math.cos(a) * 0.85,
        y: FLOOR + 0.46,
        heading: a + PI,
        front: 0.2,
        group: "cafe:" + Math.round(x) + ":" + Math.round(z),
        table: { x, z, top: FLOOR + 0.745, r: 0.47 },
      });
    }
  }

  /** The heritage house in its garden, its porch toward the road. */
  function heritage(B, ctx, G) {
    const h = G.heritage;
    put(B, "heritage_house", h.x, 0.06, h.z, 0);
    K().col(ctx, h.x - 9.4, h.x + 9.4, h.z - 6.2, h.z + 6.2, "shop-wall");
    B.floors.push({ minX: h.x - 3.4, maxX: h.x + 3.4, minZ: h.z + 6.2, maxZ: h.z + 9.7, y: 0.26 }); // the porch
    [-3.2, 3.2].forEach((o) =>
      [7.3, 9].forEach((d) =>
        K().col(ctx, h.x + o - 0.4, h.x + o + 0.4, h.z + d - 0.4, h.z + d + 0.4, "column"),
      ),
    );
    [-1, 1].forEach((s) => {
      palm(B, ctx, h.x + s * 7.5, h.z + 11, s + 2);
      K().planter(B, ctx, h.x + s * 9 - 2.4, -9.4, h.x + s * 9 + 2.4, -8.2, 0xf2c230);
      K().bench(B, ctx, h.x + s * 4.2, h.z + 13.5, 0);
    });
    P.Env.board(B, {
      x: h.x + 7,
      y: 1.25,
      z: -7.3,
      w: 2.6,
      h: 0.8,
      text: "RUMAH GELAM",
      sub: "Heritage house · Muzium kecil",
      bg: "#8a5a12",
    });
    [-1.1, 1.1].forEach((o) => B.box("metal", h.x + 7 + o, 0.45, -7.36, 0.07, 0.9, 0.07, 0x5a6168));
    K().col(ctx, h.x + 5.7, h.x + 8.3, -7.5, -7.2, "column");
  }

  /** The garden south of the street: a leaf pavilion, garden trees, benches and trees. */
  function garden(B, ctx, G) {
    const g = G.garden;
    const cx = (g.x0 + g.x1) / 2;
    const cz = (g.z0 + g.z1) / 2;
    B.aabb("paving", G.alley.x1, 0, cz - 1.4, G.promenade.x0, 0.1, cz + 1.4, 0xf0e2c6);
    [
      [cx - 7, cz - 6, 0xb0598f, 0.72],
      [cx + 6, cz - 6.4, 0x7a4fa8, 0.86],
      [cx, cz + 6, 0xc86a4a, 0.78],
    ].forEach(([x, z, rod, s]) => {
      put(B, "garden_tree", x, 0, z, x, { s, c: { rod } });
      K().col(ctx, x - 2.1 * s, x + 2.1 * s, z - 2.1 * s, z + 2.1 * s, "planter");
      ctx.pools.push({ x, z, s: 1.4, y: 9 * s, warm: true });
    });
    [cx - 10, cx + 10].forEach((x) => K().bench(B, ctx, x, cz + 3, 0));
    [cx - 11, cx + 11].forEach((x, i) => K().tree(x, cz + 7, 0.9 + i * 0.1, "street"));
  }

  /** The two street stalls that sell food: { id, x, z, side (1 = faces south), trade (cook.js), board, second line, colour }. */
  const STALLS = [
    {
      id: "gelam_satay",
      x: 291,
      z: 20.5,
      trade: "t_satay",
      text: "SATAY",
      sub: "Ayam · daging",
    },
    {
      id: "gelam_teh",
      x: 291,
      z: 42,
      s: -1,
      trade: "drinks_cold",
      text: "AIR KATIRA",
      sub: "Cold milk drink",
    },
  ];

  /** The stalls at the crossing of the street and the cross lane, each with a counter to buy at. */
  function stalls(B, ctx) {
    ctx.gelamStalls = STALLS.map((o, i) => {
      const s = o.s || 1;
      const rot = s > 0 ? 0 : PI;
      put(B, "stall_tent", o.x, 0.1, o.z, rot, { c: { a: i ? 0x2a63b0 : 0xe23b3b } });
      const uniform = i ? "#1f5fa8" : "#c43b2f";
      P.Cook.tent(B, ctx, { ...o, region: "kampung", s, floor: 0.1, uniform });
      const board = { x: o.x, y: 2.93, z: o.z + s * 0.68, w: 2.9, h: 0.52, rot };
      P.Env.board(
        B,
        Object.assign(board, { text: o.text, sub: o.sub, bg: i ? "#1f5fa8" : "#c43b2f" }),
      );
      const zc = o.z - s * 1.0;
      K().col(ctx, o.x - 1.75, o.x + 1.75, zc - 0.55, zc + 0.55, "stalls");
      const back = o.z - s * 4.3;
      K().col(ctx, o.x - 1.75, o.x + 1.75, back - 0.15, back + 0.15, "stalls");
      [-1.72, 1.72].forEach((dx) =>
        K().col(
          ctx,
          o.x + dx - 0.06,
          o.x + dx + 0.06,
          Math.min(back, zc),
          Math.max(back, zc),
          "stalls",
        ),
      );
      ctx.pools.push({ x: o.x, z: o.z + s * 1.4, s: 0.9, y: 2.5, warm: true });
      return { id: o.id, x: o.x, z: o.z + s, facing: s > 0 ? PI : 0, text: o.text };
    });
  }

  /** Build the quarter into the shared batch. */
  function build(B, ctx) {
    const G = ctx.L.gelam;
    ground(B, G);
    mosque(B, ctx, G);
    G.blocks.forEach(([x0, x1], i) => {
      row(B, ctx, i ? NORTH.slice().reverse() : NORTH, x0, x1, G.street.z0, 0);
      row(B, ctx, i ? SOUTH.slice().reverse() : SOUTH, x0, x1, G.street.z1, PI);
      murals(B, x0, x1, G.street.z0 - 10.03, PI, i);
    });
    gables(B, G);
    [262, 271, 280, 301, 320].forEach((x, i) => K().tree(x, 10.6, 0.8 + (i % 3) * 0.08, "street"));
    row(B, ctx, LANE, G.lane.x0 + 6, G.alley.x0, G.lane.z1, PI);
    murals(B, G.blocks[0][0], G.blocks[0][1], G.street.z1 + 10.03, 0, 1);
    street(B, ctx, G);
    stalls(B, ctx);
    heritage(B, ctx, G);
    garden(B, ctx, G);
    [262, 270, 278].forEach((x) => festoon(B, ctx, x, G.lane.z0, G.lane.z1));
  }

  P.Gelam = { build, palm, lampPost };
})((window.KQ = window.KQ || {}));
