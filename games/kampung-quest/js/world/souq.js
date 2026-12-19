/* ============================================================================
 * FILE: souq.js
 * PURPOSE: The souq kiosks of Makkah and Madinah and Makkah's hair salon (KQ.WorldParts.Souq): open-front
 *          striped kiosks that each sell one thing, drawn with its stock: attar bottles, dates in bins, prayer
 *          mats, Qur'ans and books, Zamzam bottles, thobes and abayas, a plain gold-and-silver case, prayer
 *          caps and tasbih. Every kiosk has a counter, a back wall with stock, a shopkeeper and a customer
 *          or two (registered in KQ.Stores). No real brands, logos or Arabic text.
 * BUSINESS CONTEXT: "Makkah souq / shops ... Madinah similar"; "stores must be populated with actual furniture".
 * DEPENDENCIES: store-kit.js, store-reg.js, holy-kit.js (HolyKit.solid for colliders).
 * HOW TO TEST: tests/kampung-quest-stores.spec.mjs (the haramain leg), shots in the PR description.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.StoreKit;
  const PI = Math.PI;
  const HW = 3.0;
  const DEPTH = 2.8;

  /** The back-wall stock: tiers of goods on the inner face of the back wall. */
  function back(B, s, o) {
    K().tiers(
      B,
      Object.assign(
        {
          axis: "x",
          a0: s.x - HW + 0.3,
          a1: s.x + HW - 0.3,
          c: s.z - s.face * (DEPTH - 0.2),
          dir: s.face,
          depth: 0.3,
          n: 4,
          y0: 0.8,
          gap: 0.4,
        },
        o,
      ),
    );
  }
  const L = (B, s, ...a) => K().localBox(B, s, ...a);
  const wallCounter = (B, s) => {
    L(B, s, "wood", -HW + 0.2, HW - 0.2, 0.25, 0.95, 0.1, 1.0, 0xe8dcc4);
    L(B, s, "paint", -HW + 0.15, HW - 0.15, 0.2, 1.0, 1.0, 1.05, 0xf3e6c8);
  };

  /** Attar: tiers of coloured glass bottles and a lit case of perfume oils. */
  function attar(B, s) {
    wallCounter(B, s);
    back(B, s, {
      kind: "bottles",
      seed: 201,
      colors: [0xd9a441, 0x2f9e5b, 0x8e4ac8, 0x2a7fc4, 0xe8749a],
      r: 0.035,
      h: 0.26,
      depth: 0.22,
      gap: 0.37,
    });
    for (let i = 0; i < 9; i += 1) {
      const p = K().localAt(s, -2.2 + i * 0.5, 0.6);
      B.cyl("glass", p.x, 1.2, p.z, 0.05, 0.28, 8, [0xd9a441, 0x2f9e5b, 0x8e4ac8][i % 3]);
      B.cyl("gold", p.x, 1.37, p.z, 0.03, 0.06, 6, 0xd9b04a);
    }
    const b = K().localAt(s, 2.3, 0.6);
    B.cyl("dark", b.x, 1.12, b.z, 0.12, 0.14, 10, 0x2a2a2a);
    B.cyl("gold", b.x, 1.22, b.z, 0.1, 0.06, 10, 0xd9b04a);
    return ["attar", "shelf"];
  }

  /** Dates: open wooden bins of dates on the counter and boxed dates behind. */
  function dates(B, s) {
    wallCounter(B, s);
    back(B, s, {
      kind: "boxes",
      seed: 211,
      colors: [0x5a3a1a, 0xd9b04a, 0xf4f1e8, 0x7a4a2a, 0x2f6b4a],
      depth: 0.25,
      gap: 0.4,
    });
    const tones = [0x3a2210, 0x4a2c14, 0x5a3a1a, 0x6b4423, 0x3a2210, 0x4a2c14];
    tones.forEach((c, i) => {
      const u = -2.3 + i * 0.9;
      L(B, s, "wood", u - 0.38, u + 0.38, 0.32, 0.9, 1.05, 1.22, 0xb98a55);
      L(B, s, "paint", u - 0.33, u + 0.33, 0.37, 0.85, 1.2, 1.27, c);
      L(B, s, "metal", u + 0.1, u + 0.3, 0.1, 0.22, 1.27, 1.3, 0xc9ced3);
    });
    return ["bins", "shelf"];
  }

  /** Prayer mats: rugs hung on the back wall and folded stacks on the counter, caps on a rack. */
  function mats(B, s) {
    wallCounter(B, s);
    [0x7a1f2b, 0x1f5f46, 0x20406e, 0x8a3b1c, 0x3b2a55, 0x1b6b6b].forEach((c, i) => {
      const u = -2.5 + i * 1.0;
      L(B, s, "paint", u - 0.4, u + 0.4, DEPTH - 0.28, DEPTH - 0.2, 0.9, 2.5, c);
      L(B, s, "paint", u - 0.3, u + 0.3, DEPTH - 0.3, DEPTH - 0.28, 1.0, 2.0, 0xd9b04a);
      L(B, s, "paint", u - 0.22, u + 0.22, DEPTH - 0.32, DEPTH - 0.3, 1.06, 1.9, c);
    });
    [0x7a1f2b, 0x1f5f46, 0x20406e, 0x8a3b1c].forEach((c, i) => {
      for (let n = 0; n < 5; n += 1)
        L(
          B,
          s,
          "paint",
          -2.4 + i * 0.7,
          -1.9 + i * 0.7,
          0.35,
          0.85,
          1.05 + n * 0.07,
          1.12 + n * 0.07,
          n % 2 ? c : 0xd9b04a,
        );
    });
    for (let i = 0; i < 6; i += 1) {
      const p = K().localAt(s, 0.7 + i * 0.28, 0.55);
      B.geo("storePlastic", K().sphere(), P.compose(p.x, 1.1, p.z, 0, 0.24, 0.14, 0.24), 0xf6f3ec);
    }
    return ["mats", "shelf"];
  }

  /** Qur'ans and books: spine rows on the back wall and stands with books on the counter. */
  function books(B, s) {
    wallCounter(B, s);
    back(B, s, { kind: "books", seed: 221, depth: 0.28, gap: 0.4, n: 4, y0: 0.75 });
    for (let i = 0; i < 6; i += 1) {
      const p = K().localAt(s, -2.3 + i * 0.7, 0.6);
      B.geo(
        "paint",
        P.cached("unitBook", () => new THREE.BoxGeometry(1, 1, 1)),
        P.compose(p.x, 1.2, p.z, 0, 0.3, 0.38, 0.06),
        K().SPINES[i % K().SPINES.length],
      );
      B.box("wood", p.x, 1.08, p.z, 0.34, 0.04, 0.2, 0x8a5a2b);
    }
    for (let n = 0; n < 4; n += 1)
      L(
        B,
        s,
        "paint",
        1.5,
        2.2,
        0.4,
        0.8,
        1.05 + n * 0.08,
        1.13 + n * 0.08,
        n % 2 ? 0x1f5f46 : 0x7a1f2b,
      );
    return ["books", "shelf"];
  }

  /** Zamzam: white five-litre bottles with blue caps in rows, a cooler and a stack of cups. */
  function zamzam(B, s) {
    wallCounter(B, s);
    back(B, s, {
      kind: "bottles",
      seed: 231,
      colors: [0xf4f1e8, 0xdff0ff],
      r: 0.09,
      h: 0.34,
      depth: 0.3,
      gap: 0.42,
      n: 3,
    });
    for (let i = 0; i < 8; i += 1) {
      const p = K().localAt(s, -2.4 + i * 0.32, 0.5);
      B.cyl("storePlastic", p.x, 1.25, p.z, 0.1, 0.4, 8, 0xdff0ff);
      B.cyl("paint", p.x, 1.48, p.z, 0.05, 0.06, 8, 0x2a7fc4);
    }
    const c = K().localAt(s, 1.9, 0.6);
    B.aabb("storePlastic", c.x - 0.25, 1.05, c.z - 0.2, c.x + 0.25, 1.75, c.z + 0.2, 0xf4f1e8);
    B.cyl("storePlastic", c.x, 1.9, c.z, 0.12, 0.3, 10, 0x6fb7e8);
    K().bowls(B, c.x + 0.4, 1.05, c.z, 6, 0.045);
    return ["bottles", "cooler"];
  }

  /** Thobes and abayas: a rail of long garments, folded stacks, scarves. */
  function clothes(B, s) {
    wallCounter(B, s);
    const rail = K().localAt(s, 0, DEPTH - 0.7);
    B.box("metal", rail.x, 2.25, rail.z, 5.4, 0.03, 0.03, 0x8e959b);
    [-2.8, 2.8].forEach((u) => B.cyl("metal", rail.x + u, 1.15, rail.z, 0.025, 2.3, 6, 0x8e959b));
    const cols = [
      0xf6f3ec, 0x1c1c22, 0xe6dccb, 0x20406e, 0xf6f3ec, 0x3a3f44, 0xd8c8a8, 0x1c1c22, 0xf6f3ec,
    ];
    cols.forEach((c, i) => K().garment(B, rail.x - 2.4 + i * 0.6, 2.2, rail.z, 0.46, 1.5, c, true));
    [0xf6f3ec, 0x20406e, 0x1c1c22, 0xb48a2c].forEach((c, i) => {
      for (let n = 0; n < 4; n += 1)
        L(
          B,
          s,
          "storePlastic",
          -2.5 + i * 0.7,
          -1.95 + i * 0.7,
          0.35,
          0.85,
          1.05 + n * 0.08,
          1.13 + n * 0.08,
          c,
        );
    });
    return ["rail", "folded"];
  }

  /** Gold and silver (plain, no marks): a glass case of bangles and chains and a lit back shelf. */
  function gold(B, s) {
    wallCounter(B, s);
    const g = K().localAt(s, 0, 0.6);
    K().glassCase(B, g.x - 2.5, g.x + 2.5, g.z - 0.3, g.z + 0.3, 1.0, 0x6b4a2e);
    for (let i = 0; i < 14; i += 1) {
      const p = K().localAt(s, -2.3 + i * 0.35, 0.6);
      const gem = i % 3 === 0;
      B.cyl(gem ? "gold" : "metal", p.x, 1.1, p.z, 0.08, 0.03, 10, gem ? 0xe2bd62 : 0xe0e3e6);
      B.cyl("gold", p.x, 1.14, p.z, 0.05, 0.02, 10, 0xe2bd62);
    }
    L(B, s, "paint", -2.7, 2.7, DEPTH - 0.28, DEPTH - 0.2, 0.9, 2.5, 0x5a1d2b);
    for (let n = 0; n < 3; n += 1) {
      L(
        B,
        s,
        "lamp",
        -2.5,
        2.5,
        DEPTH - 0.45,
        DEPTH - 0.28,
        1.0 + n * 0.5,
        1.03 + n * 0.5,
        0xfff4d6,
      );
      for (let i = 0; i < 7; i += 1) {
        const p = K().localAt(s, -2.2 + i * 0.7, DEPTH - 0.4);
        B.geo(
          "gold",
          K().sphere(),
          P.compose(p.x, 1.1 + n * 0.5, p.z, 0, 0.16, 0.1, 0.16),
          0xe2bd62,
        );
      }
    }
    return ["case", "shelf"];
  }

  /** Prayer caps and tasbih: caps on stands, strings of beads hung from a bar, small boxes. */
  function caps(B, s) {
    wallCounter(B, s);
    for (let i = 0; i < 8; i += 1) {
      const p = K().localAt(s, -2.4 + i * 0.68, 0.6);
      B.cyl("wood", p.x, 1.15, p.z, 0.015, 0.2, 6, 0x8a5a2b);
      B.geo(
        "storePlastic",
        K().sphere(),
        P.compose(p.x, 1.3, p.z, 0, 0.2, 0.12, 0.2),
        i % 2 ? 0xf6f3ec : 0x2f6b4a,
      );
    }
    const bar = K().localAt(s, 0, DEPTH - 0.4);
    B.box("wood", bar.x, 2.2, bar.z, 5.2, 0.04, 0.04, 0x8a5a2b);
    for (let i = 0; i < 12; i += 1) {
      const x = bar.x - 2.3 + i * 0.42;
      for (let k = 0; k < 6; k += 1)
        B.geo(
          "storePlastic",
          K().sphere(),
          P.compose(x, 2.1 - k * 0.12, bar.z, 0, 0.07, 0.07, 0.07),
          [0x1f5f46, 0x7a1f2b, 0x20406e, 0x3a2210][i % 4],
        );
    }
    back(B, s, {
      kind: "boxes",
      seed: 241,
      colors: [0xf6f3ec, 0x2f6b4a, 0xd9b04a],
      depth: 0.2,
      gap: 0.4,
      n: 2,
      y0: 0.7,
    });
    return ["caps", "beads"];
  }

  const TYPES = {
    attar: {
      fit: attar,
      title: "ATTAR",
      sub: "Perfume oils - oud",
      bg: "#6b3a8e",
      band: 0x6b3a8e,
      stripe: 0xd9b04a,
      pose: ["serve", "cashier"],
    },
    dates: {
      fit: dates,
      title: "KURMA",
      sub: "Dates - Ajwa - Sukkari",
      bg: "#7a4a1a",
      band: 0x7a4a1a,
      stripe: 0xd9b04a,
      pose: ["serve", "stack"],
    },
    mats: {
      fit: mats,
      title: "SAJADAH",
      sub: "Prayer mats - kopiah",
      bg: "#1f5f46",
      band: 0x1f5f46,
      stripe: 0xd9b04a,
      pose: ["cashier", "serve"],
    },
    books: {
      fit: books,
      title: "BUKU",
      sub: "Qur'an - books",
      bg: "#20406e",
      band: 0x20406e,
      stripe: 0xf6f3ec,
      pose: ["cashier", "stack"],
    },
    zamzam: {
      fit: zamzam,
      title: "ZAMZAM",
      sub: "Water bottles",
      bg: "#2a7fc4",
      band: 0x2a7fc4,
      stripe: 0xf6f3ec,
      pose: ["serve", "stack"],
    },
    clothes: {
      fit: clothes,
      title: "THOBE",
      sub: "Thobes - abayas - scarves",
      bg: "#3a3f44",
      band: 0x3a3f44,
      stripe: 0xf6f3ec,
      pose: ["serve", "stack"],
    },
    gold: {
      fit: gold,
      title: "EMAS",
      sub: "Gold and silver",
      bg: "#8a2330",
      band: 0x8a2330,
      stripe: 0xe2bd62,
      pose: ["cashier", "serve"],
    },
    caps: {
      fit: caps,
      title: "KOPIAH",
      sub: "Caps - tasbih",
      bg: "#2f6b4a",
      band: 0x2f6b4a,
      stripe: 0xf6f3ec,
      pose: ["serve", "stack"],
    },
  };

  /** Colliders for a kiosk: the back wall, both side walls and the counter (the inside stays open for the keeper). */
  function solids(c, s) {
    const K2 = P.HolyKit;
    const box = (u0, u1, v0, v1, kind) => {
      const za = s.z - s.face * v0;
      const zb = s.z - s.face * v1;
      K2.solid(c.colliders, s.x + u0, Math.min(za, zb), s.x + u1, Math.max(za, zb), kind);
    };
    box(-HW, HW, DEPTH - 0.2, DEPTH + 0.1, "shop-wall");
    box(-HW, -HW + 0.2, 0, DEPTH, "shop-wall");
    box(HW - 0.2, HW, 0, DEPTH, "shop-wall");
    box(-HW + 0.2, HW - 0.2, 0.2, 1.0, "counter");
  }

  /**
   * Build one souq kiosk.
   * @param c the holy build context ({ B, colliders, atlas }); o = { id, type, city, x, z, face }.
   */
  function kiosk(c, o) {
    const t = TYPES[o.type];
    const s = {
      x: o.x,
      z: o.z,
      face: o.face,
      hw: HW,
      depth: DEPTH,
      wall: 3.2,
      title: t.title,
      sub: t.sub,
      bg: t.bg,
      colors: { wall: 0xf3e6c8, band: t.band, stripe: t.stripe },
    };
    K().kiosk(c.B, c, s);
    const parts = t.fit(c.B, s);
    solids(c, s);
    register(c, o, s, t, parts);
  }

  /** Add the kiosk to the store register: pieces, the shopkeeper and the customers. */
  function register(c, o, s, t, parts) {
    const T = K();
    const st = KQ.Stores.add({
      id: o.id,
      type: "souq",
      sub: o.type,
      region: o.city,
      name: t.title,
      rect: {
        x0: s.x - HW,
        x1: s.x + HW,
        z0: Math.min(s.z, s.z - s.face * DEPTH),
        z1: Math.max(s.z, s.z - s.face * DEPTH),
      },
      door: { x: s.x, z: s.z + s.face * 1.3 },
      hours: KQ.Stores.HOURS.long,
      shutter: { x0: s.x - HW, x1: s.x + HW, z: s.z, y1: 2.7 },
    });
    const bx = (u0, u1, v0, v1) => [s.x + u0, s.x + u1, s.z - s.face * v0, s.z - s.face * v1];
    st.piece("counter", ...bx(-HW + 0.2, HW - 0.2, 0.25, 0.95))
      .piece(parts[0], ...bx(-HW + 0.3, HW - 0.3, 0.3, DEPTH))
      .piece(parts[1], ...bx(-HW + 0.3, HW - 0.3, DEPTH - 0.6, DEPTH - 0.2));
    const heading = s.face > 0 ? 0 : PI;
    const k = T.localAt(s, 0.3, 1.6);
    st.worker({ x: k.x, z: k.z, heading, lift: 0.7, role: "vendor", poses: t.pose, every: 11 });
    const pz = (v) => s.z - s.face * v;
    T.platform(
      c.B,
      s.x - 1.6,
      s.x + 1.8,
      Math.min(pz(1.0), pz(2.3)),
      Math.max(pz(1.0), pz(2.3)),
      0.05,
      0.7,
    );
    const g1 = T.localAt(s, -1.4, -1.2);
    const g2 = T.localAt(s, 1.3, -1.3);
    st.guest({ x: g1.x, z: g1.z, heading: heading + PI, poses: ["browse", "wait"], p: 0.8 });
    st.guest({ x: g2.x, z: g2.z, heading: heading + PI, poses: ["browse", "phone"], p: 0.5 });
  }

  /** The salon kiosk frame at a spot. */
  function salonFrame(at) {
    return {
      x: at.x,
      z: at.z - 1.5,
      face: 1,
      hw: 3.0,
      depth: 3.0,
      wall: 3.2,
      title: "HAIR SALON",
      sub: "Tahallul - cukur",
      bg: "#1f7a4d",
      colors: { wall: 0xf6f1e4, band: 0x1f7a4d, stripe: 0xf6f3ec },
    };
  }

  /** Makkah's hair salon (tahallul): the kiosk shell with two barber chairs facing the back-wall mirror. */
  function salon(c, at) {
    const T = K();
    const s = salonFrame(at);
    T.kiosk(c.B, c, s);
    L(c.B, s, "chrome", -2.6, 2.6, 2.7, 2.74, 1.0, 2.4, 0xffffff);
    L(c.B, s, "wood", -2.7, 2.7, 2.4, 2.7, 0.1, 1.0, 0xf1f1ee);
    L(c.B, s, "paint", -2.7, 2.7, 0.2, 0.55, 0.1, 0.65, 0xf3e6c8);
    T.bottleRow(c.B, "x", s.x - 2.4, s.x - 0.6, 1.0, s.z - 2.55, { seed: 301, h: 0.22, r: 0.04 });
    salonStaff(c, at);
  }

  /** The salon: register, chairs, barbers and customers. */
  function salonStaff(c, at) {
    const T = K();
    const s = salonFrame(at);
    const st = KQ.Stores.add({
      id: "salon_makkah",
      type: "salon",
      region: "makkah",
      name: "Hair salon",
      rect: { x0: s.x - 3, x1: s.x + 3, z0: s.z - 3, z1: s.z },
      door: { x: s.x, z: s.z + 1.3 },
      hours: KQ.Stores.HOURS.day,
      shutter: { x0: s.x - 3, x1: s.x + 3, z: s.z, y1: 2.7 },
    });
    [-1.4, 1.4].forEach((u, i) => {
      const p = T.localAt(s, u, 2.0);
      T.barberChair(c.B, p.x, p.z, "+z");
      st.piece("chair", p.x - 0.4, p.x + 0.4, p.z - 0.4, p.z + 0.4);
      const b = T.localAt(s, u, 1.0);
      st.worker({ x: b.x, z: b.z, heading: PI, role: "barber", poses: ["cut"] });
      st.guest({ x: p.x, z: p.z, heading: PI, poses: ["sit"], sit: true, y: 0.72, p: i ? 0.7 : 1 });
    });
    st.piece("mirror", s.x - 2.6, s.x + 2.6, s.z - 2.8, s.z - 2.7).piece(
      "counter",
      s.x - 2.7,
      s.x + 2.7,
      s.z - 2.75,
      s.z - 2.4,
    );
    salonSolids(c, s);
    return st;
  }

  /** Salon walls, the counter pieces either side of a doorway, and the chairs. */
  function salonSolids(c, s) {
    const K2 = P.HolyKit;
    K2.solid(c.colliders, s.x - 3.0, s.z - 3.0, s.x + 3.0, s.z - 2.8, "shop-wall");
    K2.solid(c.colliders, s.x - 3.0, s.z - 3.0, s.x - 2.8, s.z, "shop-wall");
    K2.solid(c.colliders, s.x + 2.8, s.z - 3.0, s.x + 3.0, s.z, "shop-wall");
    K2.solid(c.colliders, s.x - 2.8, s.z - 0.55, s.x - 0.5, s.z - 0.2, "counter");
    K2.solid(c.colliders, s.x + 0.5, s.z - 0.55, s.x + 2.8, s.z - 0.2, "counter");
    [-1.4, 1.4].forEach((u) =>
      K2.solid(c.colliders, s.x + u - 0.4, s.z - 2.4, s.x + u + 0.4, s.z - 1.6, "chair"),
    );
  }

  P.Souq = { kiosk, salon, TYPES, HW, DEPTH };
})((window.KQ = window.KQ || {}));
