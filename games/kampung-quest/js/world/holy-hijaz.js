/* Kampung Quest — the Hijaz quarter of Makkah (KQ.WorldParts.HolyHijaz), PLAY-033: rows of old merchants' houses with
   carved timber bays, the covered souq and its gate, the fountain square with the great house and the quarter's mosque,
   the workshop where the Kaaba's cloth is embroidered, a garden with a playground, and the coffee-pot roundabout. Every
   building is a Blender model (hijaz_set.py, env-kit.js); this file only places them, with their paving, colliders,
   lamps and boards. The plan is layout-hijaz.js, the railway station holy-rail.js. Generic, unbranded names. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  const L = P.HIJAZ;
  const PI = Math.PI;
  const FLOOR = 0.12;
  const put = (...a) => P.Env.put(...a);
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");

  /** House walls, and the timber's two tones: most are brown, a few painted green or blue as in the old towns. */
  const WALLS = [0xf4ecdb, 0xf0e2c6, 0xf6f1e6, 0xeed9b8, 0xf3e4d2, 0xe9dcc4];
  const TIMBER = [
    [0x6b4429, 0x4a2e1c],
    [0x7a5233, 0x54361f],
    [0x5b3a26, 0x3f2718],
    [0x4f7a6a, 0x35564b],
    [0x8a5f3a, 0x5f3f25],
    [0x557a8c, 0x3a5866],
  ];
  const SHOPS = [
    ["DATES", 0x5a3a1a, 0xa8762c],
    ["SPICES", 0x8a3a1f, 0xb5482f],
    ["ATTAR & OUD", 0x5a2f6a, 0x7a3f6a],
    ["PRAYER MATS", 0x1f5a4a, 0x2f7f6a],
    ["CARPETS", 0x7a2a2a, 0xa83a3a],
    ["COFFEE BEANS", 0x4a2f1f, 0x7a5233],
    ["LANTERNS", 0x2a4a6a, 0x2f5f9a],
    ["HONEY", 0x8a5a14, 0xd9a22b],
    ["BOOKS", 0x34507a, 0x2f5f9a],
    ["SANDALS", 0x6a3f24, 0xb5482f],
    ["FABRICS", 0x8a2f4a, 0xb54a6a],
    ["POTTERY", 0x7a4a2a, 0x3f7f78],
    ["SWEETS", 0x9a3f5a, 0xd97a8a],
    ["BREAD", 0x7a5a24, 0xc9973a],
    ["TOYS", 0x2f6f9a, 0xe0a030],
    ["KUFIS & CAPS", 0x2f5a3a, 0x3f8f5a],
  ];
  /** Where a model's shops stand, across its front (the board hangs on the sign panel). */
  const SHOP_AT = { a: [-1.58, 1.58], b: [], c: [-1.95] };
  /** Where the folded shutters of those shops stand out of the front (u), and how far they reach (m). */
  const LEAVES_AT = { a: [-3.08, 0, 3.08], b: [], c: [-3.45, -0.45] };
  const LEAF_OUT = 0.7;
  const GOODS = ["spice_sacks", "pottery_row", "rug_stack"];

  /** Local (across, out of the front) of a house to world x, z. */
  function at(h, u, v) {
    return {
      x: h.x + u * Math.cos(h.rot) + v * Math.sin(h.rot),
      z: h.z - u * Math.sin(h.rot) + v * Math.cos(h.rot),
    };
  }

  /** The houses of one row: { kind, x, z, rot, w }, their fronts on the row's line. */
  function housesOf(row) {
    let t = row.from;
    const rot = row.axis === "x" ? (row.face > 0 ? 0 : PI) : (row.face * PI) / 2;
    return row.kinds.split("").map((kind) => {
      const w = L.WIDTH[kind];
      const mid = t + w / 2;
      t += w;
      return row.axis === "x"
        ? { kind, w, rot, x: mid, z: row.at }
        : { kind, w, rot, x: row.at, z: mid };
    });
  }

  /** The trade of the quarter's n-th shop: every trade comes round before one comes back, and neighbours differ. */
  const tradeOf = (n) => SHOPS[(n * 7) % SHOPS.length];

  /**
   * One house with its furnished shops and their boards. `n` picks its colours, `shop` (how many shops came before)
   * its trades; `busy`: do people shop here?
   */
  function house(c, h, n, shop, busy) {
    const wood = TIMBER[(n * 5 + 1) % TIMBER.length];
    const first = tradeOf(shop);
    const col = {
      wall: WALLS[(n * 7) % WALLS.length],
      wood: wood[0],
      wood2: wood[1],
      sign: first[1],
      awning: first[2],
    };
    put(c.B, "hijazi_" + h.kind, h.x, 0, h.z, h.rot, { c: col });
    SHOP_AT[h.kind].forEach((u, i) => {
      const s = tradeOf(shop + i);
      P.ShopRoom.niche(c, {
        x: h.x,
        z: h.z,
        rot: h.rot,
        u,
        text: s[0],
        color: hex(first[1]),
        busy,
      });
      const p = at(h, u, 0.215);
      P.Env.board(c.B, { x: p.x, y: 3.27, z: p.z, w: 2.7, h: 0.4, rot: h.rot, text: s[0], bg: hex(first[1]), fg: "#fbe9c0" }); // prettier-ignore
    });
  }

  /** The folded shutters beside the shops of a house are solid. */
  function shutters(c, h) {
    LEAVES_AT[h.kind].forEach(function (u) {
      const [a, b] = [at(h, u - 0.2, 0), at(h, u + 0.2, LEAF_OUT)];
      K().solid(c.colliders, a.x, a.z, b.x, b.z, "shop-wall");
    });
  }

  /** Every row of houses, one collider a row, wares under the window of the houses without a shop. */
  function houses(c) {
    let n = 0;
    let shop = 0;
    L.rows.forEach((row) => {
      const list = housesOf(row);
      list.forEach((h) => {
        house(c, h, n, shop, row.shops);
        shutters(c, h);
        if (row.shops) shop += SHOP_AT[h.kind].length; // the ones to visit: all sixteen trades among them
        if (h.kind === "b") wares(c, h, n);
        n += 1;
      });
      const len = list.reduce((s, h) => s + h.w, 0);
      const back = row.at - row.face * L.DEPTH;
      if (row.axis === "x") K().solid(c.colliders, row.from, row.at, row.from + len, back, "house");
      else K().solid(c.colliders, row.at, row.from, back, row.from + len, "house");
    });
    return n;
  }

  /** Sacks, jars or carpets standing under the front window of a house. */
  function wares(c, h, n) {
    const p = at(h, 1.55, 0.55);
    if (L.benches.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 2.4)) return;
    put(c.B, GOODS[n % 3], p.x, FLOOR, p.z, h.rot, { s: 0.75 });
    const side = Math.abs(Math.sin(h.rot)) > 0.5;
    const [w, d] = side ? [0.42, 0.96] : [0.96, 0.42];
    K().solid(c.colliders, p.x - w, p.z - d, p.x + w, p.z + d, "stalls");
  }

  /** Bays standing on the blank side walls that look onto the souq and the lane. */
  function sideBays(c) {
    const xe = L.souq.x0 + 4.4;
    const bay = (x, z, rot, n) =>
      put(c.B, "rawshan", x, 4.7, z, rot, { c: { wood: TIMBER[n][0], wood2: TIMBER[n][1] } });
    bay(xe, L.souq.z0, 0, 1);
    bay(xe, L.souq.z1, PI, 0);
    bay(-28, L.lane.z0, 0, 3);
    bay(-28, L.lane.z1, PI, 4);
  }

  /* ---------------------------------------------------------------- ground ---------------------------------------------------------------- */

  /** A flat ring lying on the ground. */
  function ring(B, key, o) {
    const g = new THREE.RingGeometry(o.r0, o.r1, 48);
    g.rotateX(-PI / 2);
    B.geo(key, g, P.compose(o.x, o.y, o.z, 0, 1, 1, 1), o.color);
    g.dispose();
  }

  /** Paved streets, lanes and passages: [material, x0, z0, x1, z1, colour]. */
  const PAVED = [
    ["limestone", -122, 196, -60, 216, 0xe9dcc0],
    ["limestone", -65, 160.5, -59, 196, 0xe9dcc0],
    ["limestone", -59, 162.2, -21.4, 164.2, 0xe9dcc0], // the foot of the north street's houses
    ["limestone", 21.6, 162.2, 60, 164.2, 0xe9dcc0],
    ["limestone", -65, 216, -59, 250, 0xe9dcc0],
    ["limestone", -60, 201, -23, 211, 0xe2d3b4],
    ["limestone", -59, 229, -23, 239, 0xe2d3b4],
    ["limestone", -23, 232, -9.6, 250, 0xe9dcc0],
    ["limestone", 9.6, 232, 23, 250, 0xe9dcc0],
    ["limestone", -21.4, 160.5, -9.2, 181, 0xe9dcc0],
    ["limestone", 9.2, 160.5, 21.6, 181, 0xe9dcc0],
    ["limestone", -9.2, 160.5, 9.2, 166, 0xe9dcc0],
    ["limestone", -23, 181, 23, 232, 0xf6eedc],
    ["limestone", 23, 199.6, 59.2, 212.4, 0xd9c8a6],
    ["limestone", -31.6, 95.6, -28.4, 143.5, 0xece1c9], // the two passages from the old city
    ["limestone", 32.4, 95.6, 35.6, 143.5, 0xece1c9],
    ["limestone", 90.5, 140, 94, 173.6, 0xece1c9],
    ["limestone", 101.2, 186, 104, 226, 0xece1c9],
    ["limestone", 44, 226.4, 116, 240, 0xece1c9], // the station's forecourt
  ];

  /** Paving, and the pattern of the square: rings and a star of dark stone round the fountain. */
  function ground(c) {
    const B = c.B;
    PAVED.forEach((p) => B.aabb(p[0], p[1], 0, p[2], p[3], FLOOR, p[4], p[5]));
    const f = L.fountain;
    const y = FLOOR + 0.008;
    [
      [4.6, 5.1, 0x5f8f86],
      [8.6, 9.0, 0xb5946a],
      [13.4, 14.1, 0x5f8f86],
    ].forEach((r) => ring(B, "tiles", { x: f.x, z: f.z, y, r0: r[0], r1: r[1], color: r[2] }));
    for (let k = 0; k < 8; k += 1) {
      const a = (k * PI) / 4 + PI / 8;
      B.decal(
        "tiles",
        f.x + Math.sin(a) * 11.2,
        y,
        f.z + Math.cos(a) * 11.2,
        0.5,
        4.2,
        a,
        0xb5946a,
      );
    }
    for (let x = L.souq.x0 + 1.6; x < 58; x += 3.2)
      B.decal("tiles", x, y, L.axis, 0.35, 8.6, 0, 0xb5946a);
    P.HolyGround.road(c, L.road);
  }

  /** The roundabout: asphalt round an island with grass, flowers and the great coffee pot, a footway round it all. */
  function circle(c) {
    const B = c.B;
    const o = L.circle;
    const at0 = { x: o.x, z: o.z };
    ring(
      B,
      "asphalt",
      Object.assign({ y: 0.046, r0: o.island - 0.2, r1: o.r, color: 0xffffff }, at0),
    );
    ring(B, "limestone", Object.assign({ y: 0.05, r0: o.r, r1: o.walk, color: 0xece1c9 }, at0));
    ring(
      B,
      "marking",
      Object.assign({ y: 0.056, r0: o.island + 0.5, r1: o.island + 0.68, color: 0xe9e6da }, at0),
    );
    ring(B, "asphalt", Object.assign({ y: 0.047, r0: o.r - 0.2, r1: o.r, color: 0xffffff }, at0));
    B.box("asphalt", o.x, 0.026, o.z - o.r - 0.6, 14, 0.044, 3.4, 0xffffff); // the mouth of the street
    B.cyl("concrete", o.x, 0.11, o.z, o.island, 0.22, 40, 0xd8cfba);
    B.cyl("grass", o.x, 0.13, o.z, o.island - 0.35, 0.24, 40, 0xffffff);
    for (let k = 0; k < 18; k += 1) {
      const a = (k / 18) * PI * 2;
      const x = o.x + Math.sin(a) * 9.2;
      const z = o.z + Math.cos(a) * 9.2;
      put(B, "planter_long", x, 0.1, z, a, { s: [1.3, 0.8, 1] });
    }
    put(B, "dallah", o.x, 0.24, o.z, 0);
    const k = o.island;
    [[1, 0.42], [0.42, 1], [0.75, 0.75], [0.88, 0.58], [0.58, 0.88]].forEach(([a, b]) => K().solid(c.colliders, o.x - k * a, o.z - k * b, o.x + k * a, o.z + k * b, "fountain")); // prettier-ignore
  }

  /* ---------------------------------------------------------------- the souq and the square ---------------------------------------------------------------- */

  const CLOTHS = [[0xc65a3a, 0xe8c26a], [0x3f8f88, 0xf0dcae], [0xb5432f, 0xd9a22b], [0x3f6f9a, 0xe8c26a], [0x9a3f5a, 0xf0dcae]]; // prettier-ignore

  /** The souq's timber roof on its posts, and the gate at its east end. */
  function souq(c) {
    const s = L.souq;
    const post = (x, z) => K().solid(c.colliders, x - 0.2, z - 0.2, x + 0.2, z + 0.2, "post");
    for (let i = 0; i < s.bays; i += 1) {
      const x = s.x0 + s.bay * (i + 0.5);
      const [cloth, cloth2] = CLOTHS[i % CLOTHS.length];
      put(c.B, "souq_roof", x, FLOOR, L.axis, 0, { c: { cloth, cloth2 } });
      [-2.2, 2.2].forEach((dz) => c.lamps.push({ x, y: 4.6, z: L.axis + dz }));
    }
    for (let i = 0; i <= s.bays; i += 1)
      [-4.45, 4.45].forEach((dz) => post(s.x0 + s.bay * i, L.axis + dz));
    put(c.B, "bab_gate", L.gate.x, 0, L.axis, PI / 2);
    [-1, 1].forEach((k) => {
      const rot = (k * PI) / 2;
      const x = L.gate.x + k * 0.995;
      P.Env.board(c.B, { x, y: 7.8, z: L.axis, w: 3.7, h: 0.8, rot, text: "SOUQ AL-HIJAZ", sub: "Old market", bg: "#2f6f68", fg: "#fbe9c0" }); // prettier-ignore
      K().solid(
        c.colliders,
        L.gate.x - 1.8,
        L.axis + k * 3.05,
        L.gate.x + 1.8,
        L.axis + k * 7.1,
        "shop-wall",
      );
    });
  }

  /** Behind the bread cart: the clay oven with its fire, and the chicken turning on its spit. */
  function bakery(c, o, s, rot) {
    const z = o.z - s * 3.45;
    P.Cook.station(c.B, c, "cook_tannour", o.x - s * 0.85, FLOOR - 0.02, z, rot, { store: o.id });
    P.Cook.station(c.B, c, "cook_spit", o.x + s * 1.1, FLOOR - 0.02, z, rot, { store: o.id });
  }

  /** The two food carts; the interactables and the crowd read `list`. */
  function carts(c) {
    return L.carts.map((o) => {
      const rot = o.face > 0 ? 0 : PI;
      const s = o.face;
      put(c.B, "stall_tent", o.x, FLOOR - 0.02, o.z, rot, { c: { a: o.tint } });
      P.Cook.tent(c.B, c, { ...o, region: "haramain", s, floor: FLOOR - 0.02, uniform: o.bg });
      P.Env.board(c.B, { x: o.x, y: 2.95, z: o.z + s * 0.68, w: 2.9, h: 0.52, rot, text: o.text, sub: o.sub, bg: o.bg }); // prettier-ignore
      if (o.trade === "t_bread") bakery(c, o, s, rot);
      const zc = o.z - s;
      const back = o.z - s * 4.3;
      K().solid(c.colliders, o.x - 1.75, zc - 0.55, o.x + 1.75, zc + 0.55, "stalls");
      K().solid(c.colliders, o.x - 1.75, back - 0.15, o.x + 1.75, back + 0.15, "stalls");
      [-1.72, 1.72].forEach((dx) =>
        K().solid(c.colliders, o.x + dx - 0.06, back, o.x + dx + 0.06, zc, "stalls"),
      );
      return o;
    });
  }

  /** The quarter's mosque: its hall, the porch's piers and the minaret are solid, the porch itself is open. */
  function mosque(c) {
    const { x, z } = L.mosque;
    const wall = (x0, z0, x1, z1) =>
      K().solid(c.colliders, x + x0, z + z0, x + x1, z + z1, "mosque-wall");
    put(c.B, "quarter_mosque", x, FLOOR - 0.02, z, 0);
    P.Env.board(c.B, { x, y: 5.06, z: z + 0.02, w: 3.4, h: 0.5, rot: 0, text: "MASJID AL-NUR", bg: "#1f5f4a", fg: "#fbe9c0" }); // prettier-ignore
    wall(-9, -15, 9, -3.6);
    [-2, 2].forEach((d) => wall(d - 0.5, -0.8, d + 0.5, 0.05));
    [-5.65, 5.65].forEach((d) => wall(d - 0.35, -3.6, d + 0.35, 0.05));
    wall(-9.7, -3.9, -6.3, -0.5);
  }

  /** The great house of the square, with its stair. */
  function bayt(c) {
    const { x, z } = L.bayt;
    put(c.B, "bayt_kabir", x, FLOOR - 0.02, z, PI, { c: { wall: 0xf3e6cc } });
    K().solid(c.colliders, x - 9.6, z, x + 9.6, z + 14, "house");
    K().solid(c.colliders, x - 3.4, z - 2.75, x + 3.4, z, "house");
    P.Env.board(c.B, { x, y: 4.95, z: z - 0.2, w: 3.6, h: 0.56, rot: PI, text: "BAYT AL-HIJAZ", sub: "The great house", bg: "#5a3a22", fg: "#fbe9c0" }); // prettier-ignore
  }

  /** Trees, high benches and lamps of the square, the lanes and the forecourt. */
  function furniture(c) {
    const B = c.B;
    const tree = (x, z, rot) => {
      put(B, "neem_tree", x, FLOOR - 0.02, z, rot);
      K().solid(c.colliders, x - 1.3, z - 1.3, x + 1.3, z + 1.3, "tree");
    };
    tree(-15.5, 191, 0.4);
    tree(15.5, 191, 2.1);
    tree(-76, 206, 1.2);
    const bench = (x, z, rot) => {
      put(B, "merkaz_bench", x, FLOOR, z, rot);
      const side = Math.abs(Math.sin(rot)) > 0.5;
      const [w, d] = side ? [0.42, 1.1] : [1.1, 0.42];
      K().solid(c.colliders, x - w, z - d, x + w, z + d, "bench");
    };
    L.benches.forEach((b) => bench(...b));
    const lamp = (x, z, rot) => {
      put(B, "lamp_heritage", x, FLOOR - 0.02, z, rot || 0, { s: 0.95 });
      K().solid(c.colliders, x - 0.15, z - 0.15, x + 0.15, z + 0.15, "post");
      c.lamps.push({ x, y: 3.9, z });
    };
    [-21, 21].forEach((x) => [184, 229].forEach((z) => lamp(x, z)));
    [-9, 9].forEach((x) => [199, 213].forEach((z) => lamp(x, z)));
    [-54, -44, -34].forEach((x, i) => lamp(x, i % 2 ? 201.9 : 210.1));
    [-54, -40, -28].forEach((x, i) => lamp(x, i % 2 ? 229.9 : 238.1));
    [-116, -100, -76].forEach((x) => lamp(x, 199.4));
    [66, 94].forEach((x) => K().lamp(B, c, x, 187.4, 8));
    [62, 98].forEach((x) => K().lamp(B, c, x, 226.6, 8));
    for (let x = -100; x <= 60; x += 32) K().lamp(B, c, x, 161, 7);
  }

  /* ---------------------------------------------------------------- the west: workshop and garden ---------------------------------------------------------------- */

  /** The open workshop: three frames with the black cloth, finished hangings on the wall. */
  function workshop(c) {
    const { x, z } = L.workshop;
    const wall = (x0, z0, x1, z1) =>
      K().solid(c.colliders, x + x0, z + z0, x + x1, z + z1, "shop-wall");
    c.B.aabb("terrazzo", x - 11.7, 0, z - 11.7, x + 11.7, FLOOR, z, 0xe6dcc6);
    put(c.B, "cloth_hall", x, FLOOR - 0.02, z, 0);
    [-8, 0, 8].forEach((dx) => {
      put(c.B, "cloth_loom", x + dx, FLOOR, z - 5.4, 0);
      wall(dx - 1.85, -6.2, dx + 1.85, -4.0);
      c.lamps.push({ x: x + dx, y: 3.2, z: z - 5 });
    });
    P.Env.board(c.B, { x, y: 5.0, z: z + 0.02, w: 5.6, h: 0.62, rot: 0, text: "KISWAH WORKSHOP", sub: "Where the cloth of the Kaaba is embroidered", bg: "#1c1c20", fg: "#e9c469" }); // prettier-ignore
    wall(-12, -12, 12, -11.7);
    [-12, 11.7].forEach((d) => wall(d, -12, d + 0.3, 0));
    for (let i = 0; i <= 5; i += 1) wall(-12 + i * 4.8 - 0.45, -0.4, -12 + i * 4.8 + 0.45, 0);
    [-4, 4].forEach((d) => wall(d - 0.36, -6.36, d + 0.36, -5.64));
  }

  /** The garden: lawns, a path, a playground under shade sails, palms (returned) and a clipped hedge round it. */
  function garden(c) {
    const B = c.B;
    const g = L.garden;
    const mid = L.workshop.x;
    B.aabb("grass", g.x0, 0, g.z0, mid - 2, FLOOR, g.z1, 0xffffff);
    B.aabb("grass", mid + 2, 0, g.z0, g.x1, FLOOR, g.z1, 0xffffff);
    B.aabb("limestone", mid - 2, 0, g.z0, mid + 2, FLOOR, g.z1, 0xece1c9);
    B.aabb("rubber", -113, 0, 219, -97, FLOOR + 0.02, 245, 0xc98a4a);
    B.aabb("rubber", -111, 0, 233.6, -99, FLOOR + 0.025, 244, 0x4f8f8a);
    const y = FLOOR + 0.02;
    const box = (x0, z0, x1, z1) => K().solid(c.colliders, x0, z0, x1, z1, "playground");
    c.plays.push(P.Playground.build(B, c, "hijaz")); // the slide tower, swings and the rest (playground.js)
    put(B, "shade_sail", -105, y, 226, 0, { c: { sail: 0xe9d9b0 } });
    put(B, "shade_sail", -105, y, 239.4, PI / 2, { c: { sail: 0x5fa8a0 } });
    [220, 232, 233.4, 245.4].forEach((z) =>
      [-111.4, -98.6].forEach((x) => box(x - 0.15, z - 0.15, x + 0.15, z + 0.15)),
    );
    hedge(c, g, mid);
    return [[-94, 222], [-94, 232], [-94, 243], [-82, 220], [-82, 232], [-82, 244], [-70, 220], [-70, 244]].map(([x, z], i) => ({ x, z, s: 0.95 + (i % 3) * 0.08 })); // prettier-ignore
  }

  /** The hedge round the garden, with the way in at the north. */
  function hedge(c, g, mid) {
    const run = (x0, z0, x1, z1) => {
      c.B.aabb("hedge", x0, 0, z0, x1, 0.75, z1, 0xffffff);
      K().solid(c.colliders, x0, z0, x1, z1, "hedge");
    };
    run(g.x0, g.z0, mid - 2.4, g.z0 + 0.6);
    run(mid + 2.4, g.z0, g.x1, g.z0 + 0.6);
    run(g.x0, g.z1 - 0.6, g.x1, g.z1);
    run(g.x0, g.z0, g.x0 + 0.6, g.z1);
  }

  /** Date palms of the streets and the square. */
  function palmSpots() {
    const out = [];
    const add = (x, z, s) => out.push({ x, z, s: s || 1 });
    [-19.4, -11.6, 11.6, 19.4].forEach((x) => [166, 174].forEach((z) => add(x, z, 0.95)));
    [-20.5, 20.5].forEach((x) => add(x, 206, 1.1));
    [-17, 17].forEach((x) => add(x, 238, 1));
    [48, 60, 100, 112].forEach((x) => add(x, 232, 1.05));
    [-117, -110].forEach((x) => [166, 176, 186].forEach((z) => add(x, z, 1)));
    [-54, -46, -38, -30].forEach((x) => add(x, 181, 1.05)); // the yard between two rows of houses
    [30, 40, 50].forEach((x) => add(x, 182, 1));
    return out;
  }

  /** Low city blocks beyond the edges, so the town does not end in open sand. */
  function backdrop(c, free) {
    const cfg = { seed: 733, cell: [30, 28], density: 0.95, origin: [0, 0], hBase: 34, hFall: 0.05, hMax: 29, solid: false, pads: false }; // prettier-ignore
    const fill = (seed, x0, z0, x1, z1) =>
      P.HolyCity.fill(c, Object.assign({}, cfg, { seed }), free, { x0, z0, x1, z1 });
    return (
      fill(733, -214, 142, -126, 330) +
      fill(734, -124, 256, 24, 338) +
      P.HolyCity.fill(c, Object.assign({}, cfg, { seed: 735, cell: [20, 26], solid: true }), free, { x0: 105, z0: 140, x1: 125, z1: 180 }) // prettier-ignore
    );
  }

  /** Build the quarter. Returns { palms, houses, blocks }. */
  function build(c, free) {
    ground(c);
    circle(c);
    const n = houses(c);
    sideBays(c);
    souq(c);
    carts(c);
    mosque(c);
    bayt(c);
    workshop(c);
    const green = garden(c);
    furniture(c);
    const blocks = backdrop(c, free);
    P.HolyHijaz.stats = { houses: n, blocks };
    return { palms: palmSpots().concat(green) };
  }

  P.HolyHijaz = { build, housesOf };
})((window.KQ = window.KQ || {}));
