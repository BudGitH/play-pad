/* Kampung Quest — Ta'if (KQ.WorldParts.HolyTaif), PLAY-036: the ground, the buildings, their colliders, lamps and plain
   boards of the cool hill town. The models are Blender-made (taif_set.py, hijaz_set.py; env-kit.js); this file places
   them. The plan is layout-taif.js, the walk graph taif-nav.js, the cable car holy-cable.js. Generic, unbranded names,
   no sacred text. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  const L = P.TAIF;
  const PI = Math.PI;
  const E = PI / 2;
  const FLOOR = 0.12;
  const put = (...a) => P.Env.put(...a);

  /** A solid box of the town (min/max corners, a kind). */
  const solid = (c, x0, z0, x1, z1, kind) => K().solid(c.colliders, x0, z0, x1, z1, kind);
  /** A solid square of half-width `h` round (x, z). */
  const block = (c, x, z, h, kind) => solid(c, x - h, z - h, x + h, z + h, kind);
  /** A plain board with words. */
  const board = (c, o) => P.Env.board(c.B, Object.assign({ w: 3.2, h: 0.5, rot: 0, bg: "#5a3a22", fg: "#fbe9c0" }, o)); // prettier-ignore

  /** Is the model packed into the game? (taif_set.py's models come in env-data-taif.js.) */
  const has = (name) => Boolean(KQ.EnvData && KQ.EnvData.taif && KQ.EnvData.taif.t[name]);

  /** Place a Ta'if model; `o` = { rot, y, s, c, stand: [w, h, d, colour] } (the box drawn when the model is missing). */
  function tf(c, name, x, z, o) {
    const q = o || {};
    const y = q.y === undefined ? FLOOR - 0.02 : q.y;
    if (has(name)) return put(c.B, name, x, y, z, q.rot || 0, { s: q.s, c: q.c });
    if (!q.stand) return null;
    const [w, h, d, col] = q.stand;
    const side = Math.abs(Math.sin(q.rot || 0)) > 0.5;
    const [a, b] = side ? [d / 2, w / 2] : [w / 2, d / 2];
    return c.B.aabb("paint", x - a, y, z - b, x + a, y + h, z + b, col);
  }

  /* ---------------------------------------------------------------- ground ---------------------------------------------------------------- */

  /** Lawns: [x0, z0, x1, z1]; the town is greener than the valley. */
  const LAWNS = [
    [1064, -86, 1122, -42],
    [1188, -84, 1236, -38],
    [1186, 12, 1234, 46],
    [1030, 8, 1052, 30],
    [1064, 84, 1122, 90],
    [1142, -86, 1186, -70],
    [1136, -86, 1142, -40],
    [1236, -86, 1240, 86],
    [1186, 48, 1240, 56],
    [1074, 84, 1122, 90],
    [1142, 82, 1240, 90],
    [1055, -86, 1064, -42],
    [1186, -38, 1234, -36],
    [1054, -40, 1063, -9],
    [1054, 9, 1063, 80],
  ];
  /** Paving: [material, x0, z0, x1, z1, colour]. */
  const PAVED = [
    ["limestone", 1030, -26, 1052, 8, 0xe9dcc0],
    ["limestone", 1052, -12, 1064, -7, 0xe9dcc0],
    ["limestone", 1064, -42, 1122, -7, 0xe9dcc0],
    ["limestone", 1067, 14, 1121, 40, 0xf0e4c8],
    ["limestone", 1064, 48, 1122, 82, 0xead9bc],
    ["limestone", 1142, -38, 1186, -7, 0xe9dcc0],
    ["limestone", 1186, -36, 1234, -7, 0xd9c8a6],
    ["terrazzo", 1151, -69, 1177, -47, 0xe9e0cc],
    ["limestone", 1161, -47, 1167, -38, 0xf6eedc],
    ["marble", 1167, 12, 1184, 42, 0xf1ece0],
    ["limestone", 1142, 48, 1174, 80, 0xe9dcc0],
  ];

  /** The earth of the hill town, its lawns, paving and two streets. */
  function ground(c) {
    const B = c.B;
    const b = L.BOUNDS;
    B.aabb("sand", L.edge, -0.4, -140, b.x1 + 60, 0, 140, 0xaaa290);
    LAWNS.forEach(([x0, z0, x1, z1]) => B.aabb("grass", x0, 0, z0, x1, 0.06, z1, 0x93ae8c));
    PAVED.forEach((p) => B.aabb(p[0], p[1], 0, p[2], p[3], FLOOR, p[4], p[5]));
    P.HolyGround.road(c, L.road);
    P.HolyGround.road(c, L.cross);
    B.aabb("asphalt", 1127.5, 0, -3.5, 1134.5, 0.046, 3.5, 0xffffff);
    P.HolyGround.zebra(c, L.road, 1093);
    P.HolyGround.zebra(c, L.road, 1164);
  }

  /** The mountain edge: the cliff below the ledge, the valley floor far down and its rocks. */
  function cliff(c) {
    const B = c.B;
    B.aabb("sand", L.edge - 1.4, -9, -140, L.edge, -0.02, 140, 0x9a7e66);
    B.aabb("sand", L.edge - 4, -20, -140, L.edge - 1.4, -8, 140, 0x86705c);
    B.aabb("sand", 860, -21, -200, L.edge - 4, -20, 200, 0xb3a184);
    for (let i = 0; i < 26; i += 1) {
      const x = 1018 - ((i * 37) % 120);
      const z = -130 + ((i * 53) % 260);
      const name = ["tf_rock_a", "tf_rock_b", "tf_rock_c"][i % 3];
      tf(c, name, x, z, { y: -20.2, s: 2.4, rot: i, stand: [2, 1.6, 2, 0x8a7a68] });
      tf(c, i % 2 ? "tf_juniper_a" : "tf_juniper_b", x + 6, z + 5, { y: -20.1, s: 1.5, stand: [1.4, 3, 1.4, 0x4f6f4a] }); // prettier-ignore
    }
    solid(c, L.edge - 2, -92, L.edge + 1.4, 92, "edge");
  }

  /* ---------------------------------------------------------------- the west: viewpoint ---------------------------------------------------------------- */

  /** The viewpoint: a stone parapet on the edge, telescopes to look through, benches. */
  function viewpoint(c) {
    const x = L.edge + 2;
    for (let z = -2; z <= 29; z += 3) {
      if (z < 8) continue;
      tf(c, "tf_view_rail", x, z + 0.5, { rot: E, stand: [3, 1, 0.4, 0xbfa888] });
    }
    solid(c, x - 0.3, 8, x + 0.3, 31, "rail");
    [13, 19, 25].forEach((z) => {
      tf(c, "tf_telescope", x + 1.1, z, { rot: -E, stand: [0.4, 1.4, 0.7, 0xb08a3a] });
      block(c, x + 1.1, z, 0.35, "prop");
    });
    [11, 27].forEach((z) => bench(c, 1043, z, -E));
    board(c, { x: 1046, y: 1.5, z: 8.4, w: 3, text: "VIEWPOINT", sub: "About 1,879 metres above the sea", rot: PI }); // prettier-ignore
    [-0.08, 3.08].forEach((dx) => c.B.cyl("metal", 1044.5 + dx, 0.75, 8.4, 0.06, 1.5, 8, 0x5a5048));
    solid(c, 1044.3, 8.25, 1047.7, 8.55, "post");
  }

  /** A stone bench (facing `rot`). */
  function bench(c, x, z, rot) {
    put(c.B, "merkaz_bench", x, FLOOR, z, rot);
    const side = Math.abs(Math.sin(rot)) > 0.5;
    const [w, d] = side ? [0.42, 1.1] : [1.1, 0.42];
    solid(c, x - w, z - d, x + w, z + d, "bench");
  }

  /* ---------------------------------------------------------------- roses ---------------------------------------------------------------- */

  /** The rose terraces: stone walls with bushes on top, a way up the middle. */
  function terraces(c) {
    const T = L.terraces;
    T.rows.forEach((z) => {
      for (let x = T.x0 + 3; x < T.x1; x += 6) {
        if (Math.abs(x - 1093) < 4) continue;
        tf(c, "tf_terrace", x, z, { stand: [6, 0.9, 2.4, 0xb59a78] });
        solid(c, x - 3, z - 1.2, x + 3, z + 1.2, "wall");
        [-2.2, -0.75, 0.75, 2.2].forEach(
          (d) =>
          tf(c, "tf_rose_bush", x + d, z, { y: 0.85, s: 1.35, rot: (x + d) % 3, stand: [1, 0.8, 1, 0xd9567a] }), // prettier-ignore
        );
      }
      tf(c, "tf_rose_basket", 1089.6, z + 1.9, { stand: [0.6, 0.4, 0.6, 0xc9738a] });
      block(c, 1089.6, z + 1.9, 0.35, "prop");
    });
    board(c, { x: 1093, y: 2.3, z: -44, w: 3.4, text: "ROSE TERRACES", sub: "Kebun mawar", bg: "#8a2f4a" }); // prettier-ignore
    [1091.2, 1094.8].forEach((x) => c.B.cyl("wood", x, 1.2, -44, 0.08, 2.4, 8, 0x8a6a44));
    [1091.2, 1094.8].forEach((x) => block(c, x, -44, 0.15, "post"));
  }

  /** The rose-water house: an open workshop with its stills, shelf and petal table. */
  function roseHouse(c) {
    const R = L.roseHouse;
    wallRun(c, R.x0, R.z0, R.x1, R.z0 + 0.4, 3.6);
    wallRun(c, R.x0, R.z0, R.x0 + 0.4, R.z1 - 6, 3.6);
    wallRun(c, R.x1 - 0.4, R.z0, R.x1, R.z1 - 6, 3.6);
    c.B.aabb("wood", R.x0 - 0.4, 3.6, R.z0 - 0.3, R.x1 + 0.4, 3.85, R.z1, 0x8a6a44);
    [R.x0 + 0.3, 1074, 1090, R.x1 - 0.3].forEach((x) => {
      c.B.cyl("wood", x, 1.85, R.z1 - 0.3, 0.14, 3.6, 10, 0x6b4429);
      block(c, x, R.z1 - 0.3, 0.2, "post");
    });
    stills(c, R);
    board(c, { x: 1082, y: 4.2, z: R.z1 + 0.02, w: 5.4, h: 0.7, text: "ROSE WATER HOUSE", sub: "Rumah air mawar", bg: "#8a2f4a" }); // prettier-ignore
    [1074, 1090].forEach((x) => c.lamps.push({ x, y: 3.3, z: -26 }));
  }

  /** A painted wall with its collider. */
  function wallRun(c, x0, z0, x1, z1, h) {
    c.B.aabb("whitePlaster", x0, 0, z0, x1, h, z1, 0xf4ecdb);
    solid(c, x0, z0, x1, z1, "shop-wall");
  }

  /** What stands in the rose-water house. */
  function stills(c, R) {
    [1072, 1078, 1084].forEach((x) => {
      tf(c, "tf_still", x, R.z0 + 3.4, { stand: [2, 1.8, 1.6, 0xb8703a] });
      solid(c, x - 1.3, R.z0 + 2.4, x + 1.3, R.z0 + 4.4, "stalls");
    });
    tf(c, "tf_bottle_shelf", 1092, R.z0 + 0.9, { stand: [2.4, 2.2, 0.5, 0x8a5a34] });
    solid(c, 1090.6, R.z0 + 0.4, 1093.4, R.z0 + 1.3, "shelf");
    tf(c, "tf_petal_table", 1091, -24, { stand: [2, 0.8, 1, 0xd9567a] });
    solid(c, 1089.8, -24.7, 1092.2, -23.3, "stalls");
    [[1069, -30], [1069, -26], [1095, -30]].forEach(([x, z]) => {
      tf(c, "tf_rose_basket", x, z, { stand: [0.6, 0.4, 0.6, 0xc9738a] });
      block(c, x, z, 0.35, "prop");
    }); // prettier-ignore
  }

  /** The flower market: carts of roses in two rows. */
  function flowerMarket(c) {
    [[1108, -30], [1117, -30], [1108, -20], [1117, -20]].forEach(([x, z], i) => {
      tf(c, "tf_flower_cart", x, z, { rot: 0, stand: [2, 1.4, 1, [0xd9567a, 0xe88aa0][i % 2]] });
      solid(c, x - 1.2, z - 0.7, x + 1.2, z + 0.7, "stalls");
    }); // prettier-ignore
    board(c, { x: 1112.5, y: 2.7, z: -36, w: 3.6, text: "FLOWER MARKET", sub: "Pasar bunga", bg: "#8a2f4a" }); // prettier-ignore
    [1110.9, 1114.1].forEach((x) => c.B.cyl("wood", x, 1.45, -36.05, 0.09, 2.9, 8, 0x8a6a44));
    [1110.9, 1114.1].forEach((x) => block(c, x, -36.05, 0.15, "post"));
  }

  /* ---------------------------------------------------------------- the old souq ---------------------------------------------------------------- */

  /** The souq's shops, in turn: [sign, board colour]. */
  const SHOPS = [
    ["HONEY", 0x8a5a14],
    ["ROSE WATER", 0x8a2f4a],
    ["DATES", 0x5a3a1a],
    ["FRUIT", 0x2f5a3a],
    ["SPICES", 0x8a3a1f],
    ["ATTAR & OUD", 0x5a2f6a],
    ["POTTERY", 0x7a4a2a],
    ["SWEETS", 0x9a3f5a],
  ];
  /** Where a house model's shops stand across its front (hijaz_set.py). */
  const SHOP_AT = { a: [-1.58, 1.58], b: [], c: [-1.95] };
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");

  /** One old house with its open shops; `h` = { kind, x, z, rot }, `n` picks colours and trades. */
  function house(c, h, n, shop) {
    const wood = [0x6b4429, 0x4f7a6a, 0x7a5233][n % 3];
    const col = { wall: [0xf4ecdb, 0xf0e2c6, 0xeed9b8][n % 3], wood, wood2: 0x3f2718, sign: SHOPS[shop % 8][1], awning: SHOPS[(shop + 3) % 8][1] }; // prettier-ignore
    put(c.B, "hijazi_" + h.kind, h.x, 0, h.z, h.rot, { c: col });
    SHOP_AT[h.kind].forEach((u, i) => {
      const [text, tone] = SHOPS[(shop + i) % SHOPS.length];
      P.ShopRoom.niche(c, { x: h.x, z: h.z, rot: h.rot, u, text, color: hex(tone), busy: true });
      const x = h.x + u * Math.cos(h.rot) + 0.215 * Math.sin(h.rot);
      const z = h.z - u * Math.sin(h.rot) + 0.215 * Math.cos(h.rot);
      board(c, { x, y: 3.27, z, w: 2.7, h: 0.4, rot: h.rot, text, bg: hex(tone) });
    });
    return SHOP_AT[h.kind].length;
  }

  /** The houses of a souq row as { kind, x, z, rot, w }. */
  function rowOf(z, rot) {
    let t = L.souq.x0;
    return L.souq.kinds.split("").map((kind) => {
      const w = P.HIJAZ.WIDTH[kind];
      t += w;
      return { kind, w, rot, x: t - w / 2, z };
    });
  }

  /** The old souq: two rows of houses facing each other, the arch, the honey and fruit stalls. */
  function souq(c) {
    const S = L.souq;
    let n = 0;
    let shop = 0;
    [[S.north, 0, S.north - 9], [S.south, PI, S.south + 9]].forEach(([z, rot, back]) => {
      const row = rowOf(z, rot);
      row.forEach((h) => (shop += house(c, h, (n += 1), shop)));
      const end = row[row.length - 1];
      solid(c, S.x0, z, end.x + end.w / 2, back, "house");
    }); // prettier-ignore
    arch(c, 1065.4);
    stall(c, "tf_honey_stall", 1085, S.z, 0xe0a030);
    stall(c, "tf_fruit_stall", 1103, S.z, 0x6fae4a);
    [1070, 1086, 1102, 1118].forEach((x, i) => lamp(c, x, i % 2 ? 24 : 30.8));
  }

  /** The souq gate at the west end of the lane. */
  function arch(c, x) {
    const z = L.souq.z;
    tf(c, "tf_souq_arch", x, z, { rot: E, stand: [0.1, 0.1, 0.1, 0xbfa888] });
    [-1.75, 1.75].forEach((d) =>
      solid(c, x - 1.55, z + d - 0.25, x + 1.55, z + d + 0.25, "shop-wall"),
    );
    board(c, { x: x - 0.55, y: 4.4, z, w: 3.6, h: 0.7, rot: -E, text: "SOUQ AL-TAIF", sub: "Pasar lama" }); // prettier-ignore
  }

  /** A stall standing in the lane. */
  function stall(c, name, x, z, color) {
    tf(c, name, x, z, { stand: [2.2, 1.5, 1.1, color] });
    solid(c, x - 1.3, z - 0.75, x + 1.3, z + 0.75, "stalls");
  }

  /** A heritage lamp post. */
  function lamp(c, x, z) {
    put(c.B, "lamp_heritage", x, FLOOR - 0.02, z, 0, { s: 0.95 });
    block(c, x, z, 0.15, "post");
    c.lamps.push({ x, y: 3.9, z });
  }

  /* ---------------------------------------------------------------- the miqat stop ---------------------------------------------------------------- */

  /** The miqat stop: a curved sandstone wall and a white pavilion on steps. */
  function miqat(c) {
    const m = L.miqat;
    for (let i = -5; i <= 5; i += 2) {
      tf(c, "tf_miqat_wall", m.x + i * 4, m.wallZ, { rot: PI, stand: [4, 3, 0.8, 0xd9b98a] });
    }
    solid(c, m.x - 22, m.wallZ - 0.6, m.x + 22, m.wallZ + 0.6, "wall");
    tf(c, "tf_miqat_pavilion", m.x, m.z, { rot: PI, stand: [6, 3.5, 6, 0xf6f1e6] });
    solid(c, m.x - 4.6, m.z - 4.6, m.x + 4.6, m.z + 4.6, "house");
    board(c, { x: m.x, y: 2.6, z: 50, w: 5, h: 0.8, rot: PI, text: "QARN AL-MANAZIL", sub: "A miqat for pilgrims", bg: "#1f5f4a" }); // prettier-ignore
    [-2.7, 2.7].forEach((d) => {
      c.B.cyl("wood", m.x + d, 1.5, 50, 0.1, 3, 8, 0x8a6a44);
      block(c, m.x + d, 50, 0.16, "post");
    });
    [[-18, 62], [18, 62]].forEach(([dx, z]) => bench(c, m.x + dx, z, 0)); // prettier-ignore
    [-12, 12].forEach((dx) => lamp(c, m.x + dx, 56));
  }

  /* ---------------------------------------------------------------- the palace ---------------------------------------------------------------- */

  /** The palace's ground-floor walls in its own axes [x0, z0, x1, z1]; the doorway (3 m) is in the middle. */
  const PALACE_WALLS = [[-13, -11, 13, -10.6], [-13, -11, -12.6, 10.6], [12.6, -11, 13, 10.6], [-13, 10.2, -3.6, 10.6], [3.6, 10.2, 13, 10.6], [-4, 10.6, -1.5, 11], [1.5, 10.6, 4, 11]]; // prettier-ignore

  /** Shubra palace: the white house one walks into (its ground floor is a museum), its fence and gate. */
  function palace(c) {
    const p = L.palace;
    if (has("tf_palace")) put(c.B, "tf_palace", p.x, FLOOR - 0.02, p.z, 0);
    else palaceStand(c, p);
    PALACE_WALLS.forEach(([x0, z0, x1, z1]) =>
      solid(c, p.x + x0, p.z + z0, p.x + x1, p.z + z1, "house"),
    );
    [-1.45, 1.45].forEach((dx) => tf(c, "tf_palace_door", p.x + dx, p.z + 10.5, { rot: E }));
    cases(c);
    fence(c, p);
    board(c, { x: p.x, y: 4.2, z: p.z + 11.3, w: 4.4, h: 0.55, text: "SHUBRA PALACE", sub: "Now a museum", bg: "#3f2718" }); // prettier-ignore
  }

  /** The palace's walls and upper floors, drawn plainly while the model is missing. */
  function palaceStand(c, p) {
    PALACE_WALLS.forEach(([x0, z0, x1, z1]) =>
      c.B.aabb("whitePlaster", p.x + x0, 0, p.z + z0, p.x + x1, 4.6, p.z + z1, 0xfbf6ea),
    );
    c.B.aabb("whitePlaster", p.x - 13, 4.6, p.z - 11, p.x + 13, 17, p.z + 11, 0xfbf6ea);
  }

  /** What the label over each showcase says. */
  const LABELS = { coffee: "THE COFFEE CORNER", dress: "A FESTIVE DRESS", loom: "THE WEAVING LOOM", saddle: "A CAMEL SADDLE", house: "THE OLD HOUSE" }; // prettier-ignore

  /** The showcases of the museum, each with its label on the wall and a lamp over it. */
  function cases(c) {
    const p = L.palace;
    L.cases.forEach(([name, x, z, key]) => {
      const rot = x < p.x - 1 ? E : x > p.x + 1 ? -E : 0;
      // only the coffee set fits inside a glass case; the others stand on the floor
      const inCase = name === "tf_show_coffee";
      if (inCase) tf(c, "tf_showcase", x, z, { rot, y: FLOOR - 0.02, stand: [1.4, 1.5, 0.7, 0x8a6a44] }); // prettier-ignore
      tf(c, name, x, z, { rot, y: FLOOR - 0.02 + (inCase ? 0.78 : 0), stand: [2, 1.4, 0.9, 0x8a6a44] }); // prettier-ignore
      const side = Math.abs(Math.sin(rot)) > 0.5;
      const [w, d] = side ? [0.6, 1] : [1, 0.6];
      solid(c, x - w, z - d, x + w, z + d, "shelf");
      const at = side ? { x: p.x - Math.sign(rot) * 12.55, z } : { x, z: p.z - 10.55 };
      board(c, { ...at, y: 2.5, w: 3, h: 0.5, rot, text: LABELS[key], bg: "#3f2718" });
      c.lamps.push({ x, y: 3.4, z });
    });
    hall(c, p);
  }

  /** The museum's rugs, benches and tall glass cases between the showcases. */
  function hall(c, p) {
    [
      [-6.5, -6],
      [6.5, -6],
      [-6.5, 4],
      [6.5, 4],
      [0, -1],
    ].forEach(([dx, dz]) => {
      c.B.aabb("paint", p.x + dx - 2.4, FLOOR, p.z + dz - 1.6, p.x + dx + 2.4, FLOOR + 0.012, p.z + dz + 1.6, 0x9a3a30); // prettier-ignore
      c.B.aabb("paint", p.x + dx - 2, FLOOR, p.z + dz - 1.2, p.x + dx + 2, FLOOR + 0.016, p.z + dz + 1.2, 0xd9a85a); // prettier-ignore
    });
    [-7, 7].forEach((dx) => {
      tf(c, "tf_showcase", p.x + dx, p.z - 9.6, { y: FLOOR - 0.02, stand: [1.4, 1.5, 0.7, 0x8a6a44] }); // prettier-ignore
      solid(c, p.x + dx - 0.75, p.z - 10, p.x + dx + 0.75, p.z - 9.2, "shelf");
      bench(c, p.x + dx, p.z + 8, PI);
    });
  }

  /** The palace fence along the street, open at the gate. */
  function fence(c, p) {
    [-9, -6, 6, 9].forEach((dx) => tf(c, "tf_palace_fence", p.x + dx, p.fenceZ, { stand: [3, 1.6, 0.25, 0xf4efe4] })); // prettier-ignore
    solid(c, p.x - 10.5, p.fenceZ - 0.2, p.x - 4.5, p.fenceZ + 0.2, "fence");
    solid(c, p.x + 4.5, p.fenceZ - 0.2, p.x + 10.5, p.fenceZ + 0.2, "fence");
  }

  /** The palace garden: a fountain, beds of roses, junipers and benches. */
  function palaceGarden(c) {
    const x = 1211;
    const z = -59;
    tf(c, "tf_fountain", x, z, { stand: [3, 0.8, 3, 0xd9d0c0] });
    block(c, x, z, 1.7, "fountain");
    [[-12, -10], [12, -10], [-12, 10], [12, 10]].forEach(([dx, dz]) => {
      [-2, -0.7, 0.7, 2].forEach((k) => tf(c, "tf_rose_bush", x + dx + k, z + dz, { y: 0.04, s: 1.3, stand: [1, 0.8, 1, 0xd9567a] })); // prettier-ignore
      solid(c, x + dx - 2.6, z + dz - 0.6, x + dx + 2.6, z + dz + 0.6, "hedge");
    }); // prettier-ignore
    bench(c, x, z - 8, 0);
    bench(c, x - 8, z, E);
    bench(c, x + 8, z, -E);
    [-16, 16].forEach((dx) => juniper(c, x + dx, z, dx > 0 ? "tf_juniper_a" : "tf_juniper_b"));
    for (let k = x - 18; k <= x + 18; k += 6) juniper(c, k, -80, "tf_juniper_a");
    [-18, -10, 10, 18].forEach((dx) => {
      tf(c, "tf_flower_cart", x + dx, -42, { stand: [2, 1.4, 1, 0xd9567a] });
      solid(c, x + dx - 1.4, -42.7, x + dx + 1, -41.3, "stalls");
    });
  }

  /* ---------------------------------------------------------------- mansion and fruit market ---------------------------------------------------------------- */

  /** The arched mansion of cream stone, and the fruit market beside it. */
  function mansion(c) {
    const m = L.mansion;
    if (has("tf_mansion")) put(c.B, "tf_mansion", m.x, FLOOR - 0.02, m.z, 0);
    else c.B.aabb("whitePlaster", m.x - 10, 0, m.z - 7, m.x + 10, 11, m.z + 7, 0xead9b4);
    solid(c, m.x - 10.3, m.z - 7.3, m.x + 10.3, m.z + 8, "house");
    board(c, {
      x: m.x,
      y: 1.6,
      z: m.z + 8.6,
      w: 3,
      h: 0.5,
      text: "OLD MANSION",
      sub: "Rumah lama",
    });
    [-1.35, 1.35].forEach((d) =>
      c.B.cyl("wood", m.x + d, 0.75, m.z + 8.56, 0.06, 1.5, 8, 0x8a6a44),
    );
    solid(c, m.x - 1.55, m.z + 8.4, m.x + 1.55, m.z + 8.75, "post");
  }

  /** The fruit market: stalls in two rows. */
  function fruitMarket(c) {
    [1193, 1203, 1213, 1223].forEach((x, i) => {
      stall(c, i % 2 ? "tf_honey_stall" : "tf_fruit_stall", x, -26, i % 2 ? 0xe0a030 : 0x6fae4a);
      stall(
        c,
        i % 2 ? "tf_fruit_stall" : "tf_honey_stall",
        x + 4,
        -14,
        i % 2 ? 0x6fae4a : 0xe0a030,
      );
    });
    board(c, { x: 1210, y: 2.9, z: -33, w: 3.6, text: "FRUIT MARKET", sub: "Pasar buah", bg: "#2f5a3a" }); // prettier-ignore
    [1208.4, 1211.6].forEach((x) => {
      c.B.cyl("wood", x, 1.55, -33.05, 0.09, 3.1, 8, 0x8a6a44);
      block(c, x, -33.05, 0.15, "post");
    });
  }

  /* ---------------------------------------------------------------- the mosque ---------------------------------------------------------------- */

  /** The mosque, turned so that its qibla wall is the west one, the prayer court east of it and the wudu rows. */
  function mosque(c) {
    const m = L.mosque;
    put(c.B, "quarter_mosque", m.x, FLOOR - 0.02, m.z, E);
    /** A box in the model's own axes (turned a quarter: local +z is east). */
    const wall = (x0, z0, x1, z1) =>
      solid(c, m.x + z0, m.z - x1, m.x + z1, m.z - x0, "mosque-wall");
    wall(-9, -15, 9, -3.6);
    [-2, 2].forEach((d) => wall(d - 0.5, -0.8, d + 0.5, 0.05));
    [-5.65, 5.65].forEach((d) => wall(d - 0.35, -3.6, d + 0.35, 0.05));
    wall(-9.7, -3.9, -6.3, -0.5);
    board(c, { x: m.x + 0.02, y: 5.06, z: m.z, w: 3.4, h: 0.5, rot: E, text: "MASJID AL-HADA", bg: "#1f5f4a" }); // prettier-ignore
    court(c);
  }

  /** The carpeted prayer court (its rows face west) and the wudu place. */
  function court(c) {
    const a = L.court;
    c.B.aabb("greenCarpet", a.x0 + 2, FLOOR, a.z0, a.x1, FLOOR + 0.02, a.z1, 0xffffff);
    P.HolyWudu.build(c, "taif");
    [13, 43].forEach((z) => lamp(c, 1185, z));
  }

  /* ---------------------------------------------------------------- garden, homes, yards ---------------------------------------------------------------- */

  /** The garden with its playground and a clipped hedge, the way in from the north. */
  function garden(c) {
    const g = L.garden;
    c.B.aabb("rubber", 1196, 0, 18, 1224, FLOOR - 0.01, 42, 0xc98a4a);
    c.plays.push(P.Playground.build(c.B, c, "taif"));
    const run = (x0, z0, x1, z1) => {
      c.B.aabb("hedge", x0, 0, z0, x1, 0.75, z1, 0xffffff);
      solid(c, x0, z0, x1, z1, "hedge");
    };
    run(g.x0, g.z0, 1207, g.z0 + 0.6);
    run(1213, g.z0, g.x1, g.z0 + 0.6);
    run(g.x0, g.z1 - 0.6, g.x1, g.z1);
    run(g.x1 - 0.6, g.z0, g.x1, g.z1);
    [[1191, 40], [1229, 40], [1229, 16]].forEach(([x, z]) => juniper(c, x, z, "tf_juniper_a")); // prettier-ignore
    bench(c, 1192, 27, E);
  }

  /** The homes south of the street, fronts to the north. */
  function homes(c) {
    let t = L.homes.from;
    L.homes.kinds.split("").forEach((kind, i) => {
      const w = P.HIJAZ.WIDTH[kind];
      const x = t + w / 2;
      t += w + 3;
      const col = { wall: [0xf0e2c6, 0xf4ecdb, 0xeed9b8][i], wood: [0x4f7a6a, 0x6b4429, 0x557a8c][i], wood2: 0x3f2718, sign: 0x5a3a1a, awning: 0x2f7f6a }; // prettier-ignore
      put(c.B, "hijazi_" + kind, x, 0, L.homes.at, PI, { c: col });
      solid(c, x - w / 2, L.homes.at, x + w / 2, L.homes.at + 9, "house");
      lamp(c, x + w / 2 + 1.5, L.homes.at - 4);
    });
  }

  /** The horse and camel yards: fences with a gate to the north, straw and a trough. */
  function yards(c) {
    [
      [L.horses, "HORSE YARD", "Kandang kuda"],
      [L.camels, "CAMEL YARD", "Kandang unta"],
    ].forEach(([y, text, sub]) => {
      const mid = (y.x0 + y.x1) / 2;
      P.Stables.fence(c.B, c.colliders, y, { side: "n", from: mid - 2.5, to: mid + 2.5 });
      c.B.aabb("dirt", y.x0, 0, y.z0, y.x1, 0.03, y.z1, 0xffffff);
      c.B.aabb("paint", y.x0 + 1, 0, y.z1 - 3, y.x0 + 3.4, 0.55, y.z1 - 1, 0xd9b45a);
      solid(c, y.x0 + 1, y.z1 - 3, y.x0 + 3.4, y.z1 - 1, "prop");
      board(c, { x: y.x0 + 5, y: 1.9, z: y.z0 - 0.4, w: 3, text, sub, rot: PI });
      [-1.3, 1.3].forEach((d) => c.B.cyl("wood", y.x0 + 5 + d, 0.95, y.z0 - 0.35, 0.06, 1.9, 8, 0x8a6a44)); // prettier-ignore
      solid(c, y.x0 + 3.5, y.z0 - 0.5, y.x0 + 6.5, y.z0 - 0.2, "post");
    });
  }

  /* ---------------------------------------------------------------- trees, rocks, ridges ---------------------------------------------------------------- */

  /** A juniper with its collider. */
  function juniper(c, x, z, name) {
    tf(c, name || "tf_juniper_a", x, z, { y: 0, rot: x, stand: [1.2, 3.2, 1.2, 0x4f6f4a] });
    block(c, x, z, 0.6, "tree");
  }

  /** Junipers and boulders round the town, outside its walkways. */
  const TREES = [[1059, -30], [1059, -60], [1059, -84], [1059, 40], [1059, 70], [1100, -86], [1124.3, -30], [1124.3, -62], [1137.7, -30], [1137.7, -76], [1124.3, 32], [1137.7, 44], [1124.3, 70], [1137.7, 76], [1145, -82], [1183, -82], [1060, 86], [1125, 86], [1160, 86], [1200, 86], [1236, 70], [1236, -20], [1236, 8], [1048, 33], [1048, -34], [1036, -40], [1034, 44], [1046, 62], [1040, -62]]; // prettier-ignore
  const ROCKS = [[1036, -54, 1.6], [1044, -76, 2.4], [1032, 60, 2], [1046, 82, 2.6], [1036, 36, 1.2], [1238, -52, 1.8], [1238, 40, 2.2], [1120, -88, 1.6], [1190, -88, 2], [1090, 88, 1.4], [1220, 88, 2], [1053, -54, 1], [1053, 22, 0.9]]; // prettier-ignore

  /** Trees, rocks and the ring of far ridges. */
  function wild(c) {
    TREES.forEach(([x, z], i) => juniper(c, x, z, i % 2 ? "tf_juniper_b" : "tf_juniper_a"));
    ROCKS.forEach(([x, z, s], i) => {
      tf(c, ["tf_rock_a", "tf_rock_b", "tf_rock_c"][i % 3], x, z, { y: -0.05, s, rot: i, stand: [1.4, 1, 1.4, 0x8a7a68] }); // prettier-ignore
      block(c, x, z, 0.8 * s, "rock");
    });
    for (let x = 1060; x <= 1240; x += 62) {
      tf(c, "tf_ridge", x, -128, { y: -1 });
      tf(c, "tf_ridge", x, 128, { y: -1, rot: PI });
    }
    [-90, -30, 30, 90].forEach((z) => tf(c, "tf_ridge", 1275, z, { y: -1, rot: -E }));
  }

  /** The far hills, for holy-rocks.js. */
  function hills() {
    const out = [];
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * PI * 2;
      const x = 1130 + Math.cos(a) * 230;
      const z = Math.sin(a) * 215;
      out.push({ x, z, w: 110 + (i % 3) * 25, h: 30 + (i % 4) * 9, seed: 1 + (i % 3) });
    }
    return out;
  }

  /**
   * The rose-water house as a place to visit: where one stands to look, and where the rose water is made: all in
   * the right half, because the way round the things is found within 11 m (home-route.js).
   */
  function roseVisit() {
    const F = { at: (a, d) => ({ x: a, z: d }) };
    const spot = P.ShopSpots.spot;
    P.ShopSpots.add({
      id: "taif_rosehouse",
      sign: "ROSE HOUSE",
      region: "haramain",
      spots: {
        front: spot(F, 1093.5, -29.4, 1095, -30, 0.4),
        back: spot(F, 1086, -31.8, 1084, -34.6, 1.2),
        table: spot(F, 1091, -22, 1091, -24, 0.9),
        till: spot(F, 1089.6, -31.8, 1092, -37, 1.1),
      },
      make: spot(F, 1089, -24, 1091, -24, 0.9),
      middle: { x: 1089.5, z: -27 },
      at: { x: 1087, z: -21.9 },
    });
  }

  /** Build Ta'if into the context. */
  function build(c) {
    [ground, cliff, viewpoint, terraces, roseHouse, flowerMarket, souq, miqat].forEach((f) => f(c));
    [palace, palaceGarden, mansion, fruitMarket, mosque, garden, homes, yards, wild].forEach((f) =>
      f(c),
    );
    P.TaifDress.build(c);
    roseVisit();
    return { hills: hills() };
  }

  P.HolyTaif = { build, BOUNDS: L.BOUNDS, ROADS: [L.road, L.cross] };
})((window.KQ = window.KQ || {}));
