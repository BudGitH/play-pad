/* ============================================================================
 * FILE: store-kit.js
 * PURPOSE: Shop-fitting helpers (KQ.WorldParts.StoreKit): rows of stocked shelves (product boxes, bottles,
 *          cans, book spines, rolls of cloth), counters, chairs, benches, mannequins, hanging stock, a
 *          striped open-front kiosk shell. Everything is merged into the world's static Batch with the
 *          existing material keys and vertex colours (no new materials, no extra draw calls).
 * BUSINESS CONTEXT: "stores must be populated with actual furniture"; products are plain coloured boxes and
 *   bottles: no real brands or logos.
 * DEPENDENCIES: geo.js (Batch, compose, cached).
 * HOW TO TEST: tests/kampung-quest-stores.spec.mjs; the shots in the PR description.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  /** Bright toy-shop product colours (never a real pack design). */
  const PRODUCT = [0xe23b3b, 0xf2b13c, 0x2f9e5b, 0x2a7fc4, 0x8e4ac8, 0xf06292, 0xf4f1e8, 0x3bb5b0];
  const SPINES = [0x1f5f46, 0x7a1f2b, 0x20406e, 0xb48a2c, 0x3b2a55, 0x1b6b6b, 0x8a3b1c];

  /** A repeatable 0..1 number from two integers (so every build looks the same). */
  function h01(a, b) {
    let x =
      Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x27d4eb2f, 0xc2b2ae35);
    x ^= x >>> 15;
    x = Math.imul(x, 0x2c1b3c6d);
    x ^= x >>> 12;
    return ((x >>> 0) % 10000) / 10000;
  }
  const pick = (list, r) => list[Math.floor(r * list.length) % list.length];
  const sphere = () => P.cached("storeSph", () => new THREE.SphereGeometry(0.5, 8, 6));

  /** A point along a row: axis "x" varies x at fixed z = c; axis "z" varies z at fixed x = c. */
  const at = (axis, a, c) => (axis === "x" ? [a, c] : [c, a]);

  /**
   * One row of product boxes standing on y, from a0 to a1 along `axis` at the fixed coordinate c.
   * o = { depth, hMin, hMax, seed, colors, wMin, wMax }.
   */
  function boxRow(B, axis, a0, a1, y, c, o) {
    const cols = o.colors || PRODUCT;
    let a = a0;
    for (let i = 0; a < a1 - 0.05; i += 1) {
      const w = (o.wMin || 0.1) + h01(o.seed, i) * ((o.wMax || 0.2) - (o.wMin || 0.1));
      const hh = o.hMin + h01(o.seed + 7, i) * (o.hMax - o.hMin);
      const [x, z] = at(axis, a + w / 2, c);
      const sx = axis === "x" ? w * 0.9 : o.depth;
      const sz = axis === "x" ? o.depth : w * 0.9;
      B.box("paint", x, y + hh / 2, z, sx, hh, sz, pick(cols, h01(o.seed + 3, i)));
      a += w;
    }
  }

  /** One row of bottles / cans (a cylinder with a narrower neck and a pale cap). */
  function bottleRow(B, axis, a0, a1, y, c, o) {
    const cols = o.colors || PRODUCT;
    const r = o.r || 0.045;
    const hh = o.h || 0.24;
    for (let a = a0 + r, i = 0; a < a1 - r; a += r * 2.3, i += 1) {
      const [x, z] = at(axis, a, c);
      const col = pick(cols, h01(o.seed, i));
      B.cyl("storePlastic", x, y + hh * 0.4, z, r, hh * 0.8, 7, col);
      if (!o.can) {
        B.cyl("storePlastic", x, y + hh * 0.9, z, r * 0.45, hh * 0.2, 6, col);
        B.cyl("paint", x, y + hh + 0.005, z, r * 0.55, 0.02, 6, 0xf4f1e8);
      }
    }
  }

  /** A plank (ledge) along a row. */
  function plank(B, axis, a0, a1, y, c, depth, color) {
    const [x0, z0] = at(axis, a0, c - depth / 2);
    const [x1, z1] = at(axis, a1, c + depth / 2);
    B.aabb(
      "metal",
      Math.min(x0, x1),
      y - 0.02,
      Math.min(z0, z1),
      Math.max(x0, x1),
      y + 0.02,
      Math.max(z0, z1),
      color || 0xc9ced3,
    );
  }

  /**
   * Stocked tiers on one face of a shelf: `n` ledges from y0 up by `gap`, each with a row of product.
   * o = { axis, a0, a1, c (face coordinate), dir (+1 / -1: which way the goods stick out), depth, kind,
   *   seed, y0, gap, n, colors }. kind: "boxes" | "bottles" | "cans" | "books".
   */
  function tiers(B, o) {
    const gap = o.gap || 0.42;
    for (let k = 0; k < (o.n || 4); k += 1) {
      const y = (o.y0 || 0.3) + k * gap;
      const mid = o.c + o.dir * (o.depth / 2);
      plank(B, o.axis, o.a0, o.a1, y, mid, o.depth);
      const sd = o.seed + k * 31;
      if (o.kind === "bottles" || o.kind === "cans")
        bottleRow(B, o.axis, o.a0 + 0.04, o.a1 - 0.04, y + 0.02, mid, {
          seed: sd,
          colors: o.colors,
          can: o.kind === "cans",
          r: o.r,
          h: Math.min(gap - 0.08, o.h || 0.26),
        });
      else if (o.kind === "books")
        boxRow(B, o.axis, o.a0 + 0.04, o.a1 - 0.04, y + 0.02, mid, {
          seed: sd,
          colors: SPINES,
          depth: o.depth * 0.8,
          hMin: gap * 0.55,
          hMax: gap - 0.06,
          wMin: 0.03,
          wMax: 0.07,
        });
      else
        boxRow(B, o.axis, o.a0 + 0.04, o.a1 - 0.04, y + 0.02, mid, {
          seed: sd,
          colors: o.colors,
          depth: o.depth * 0.85,
          hMin: gap * 0.4,
          hMax: gap - 0.07,
        });
    }
  }

  /** A solid cabinet with a coloured top (counter, display case body). */
  function counter(B, x0, x1, z0, z1, h, body, top) {
    B.aabb("wood", x0, 0.1, z0, x1, h, z1, body);
    B.aabb("paint", x0 - 0.04, h, z0 - 0.04, x1 + 0.04, h + 0.05, z1 + 0.04, top || 0xf3e6c8);
  }

  /** A glass-topped display case: body, glass box over it, a lit tray inside. */
  function glassCase(B, x0, x1, z0, z1, h, body) {
    B.aabb("wood", x0, 0.1, z0, x1, h, z1, body || 0xf0e6d0);
    B.aabb("glass", x0 + 0.02, h, z0 + 0.02, x1 - 0.02, h + 0.38, z1 - 0.02, 0xffffff);
    B.aabb("lamp", x0 + 0.05, h + 0.005, z0 + 0.05, x1 - 0.05, h + 0.02, z1 - 0.05, 0xfff4d6);
  }

  /** A chair or stool: seat top at y, with legs; `back` adds a backrest on the side `back` ("+x" ...). */
  function seat(B, x, z, y, w, color, back) {
    B.aabb("storePlastic", x - w / 2, y - 0.05, z - w / 2, x + w / 2, y, z + w / 2, color);
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach((s) =>
      B.box(
        "metal",
        x + s[0] * (w / 2 - 0.04),
        (y - 0.05) / 2,
        z + s[1] * (w / 2 - 0.04),
        0.04,
        y - 0.05,
        0.04,
        0x8e959b,
      ),
    );
    if (!back) return;
    const h = w / 2;
    const t = 0.04;
    const r = {
      "+x": [h - t, h, -h, h],
      "-x": [-h, -h + t, -h, h],
      "+z": [-h, h, h - t, h],
      "-z": [-h, h, -h, -h + t],
    }[back];
    B.aabb("storePlastic", x + r[0], y, z + r[2], x + r[1], y + 0.45, z + r[3], color);
  }

  /** A barber's chair at (x, z): chrome pedestal, red seat, arms, a tall back on the `back` side ("+z" or "-z") and a footrest. */
  function barberChair(B, x, z, back) {
    const d = back === "+z" ? 1 : -1;
    B.cyl("chrome", x, 0.25, z, 0.25, 0.32, 16, 0xffffff);
    B.aabb("storePlastic", x - 0.35, 0.46, z - 0.3, x + 0.35, 0.72, z + 0.3, 0xb3242b);
    B.aabb("storePlastic", x - 0.35, 0.72, z + d * 0.2, x + 0.35, 1.45, z + d * 0.3, 0xb3242b);
    [-1, 1].forEach((sx) =>
      B.aabb(
        "chrome",
        x + sx * 0.36 - 0.03,
        0.74,
        z - 0.25,
        x + sx * 0.36 + 0.03,
        0.8,
        z + 0.2,
        0xffffff,
      ),
    );
    B.aabb("metal", x - 0.3, 0.15, z - d * 0.5, x + 0.3, 0.2, z - d * 0.35, 0x9aa0a6);
  }

  /**
   * A raised rubber-mat floor behind a counter (top at y 0.3, registered as walkable floor): the crowd's toy
   * people are about 1.1 m tall, so a shopkeeper stands on it to show above the counter.
   */
  function platform(B, x0, x1, z0, z1, y0, top) {
    B.aabb("dark", x0, y0 || 0.1, z0, x1, top || 0.3, z1, 0x3a3f44);
  }

  /** A hanging garment: a flat body in `color` on a hanger (axis-aligned, facing +z). */
  function garment(B, x, y, z, w, h, color, long) {
    B.box("storePlastic", x, y - h / 2, z, w, h, 0.08, color);
    B.box("metal", x, y + 0.02, z, w * 0.5, 0.025, 0.025, 0x8e959b);
    if (long) B.box("storePlastic", x, y - h - 0.04, z, w * 1.12, 0.08, 0.1, color);
  }

  /** A mannequin in a dress: stand, torso, skirt, a plain head. */
  function mannequin(B, x, z, dress, skin) {
    B.cyl("metal", x, 0.03, z, 0.22, 0.05, 10, 0x3a3f44);
    B.cyl("metal", x, 0.5, z, 0.018, 1.0, 6, 0x8e959b);
    B.geo(
      "storePlastic",
      P.cached("storeCone", () => new THREE.CylinderGeometry(0.16, 0.26, 0.85, 10)),
      P.compose(x, 0.78, z, 0, 1, 1, 1),
      dress,
    );
    B.cyl("storePlastic", x, 1.34, z, 0.14, 0.4, 10, dress);
    B.geo("storePlastic", sphere(), P.compose(x, 1.68, z, 0, 0.2, 0.24, 0.2), skin || 0xe8d2b4);
    B.cyl("storePlastic", x, 1.57, z, 0.045, 0.1, 6, skin || 0xe8d2b4);
  }

  /** A rolled fabric bolt standing up: a cylinder with a coloured band. */
  function bolt(B, x, y, z, r, h, color) {
    B.cyl("storePlastic", x, y + h / 2, z, r, h, 10, color);
    B.cyl("paint", x, y + h * 0.5, z, r + 0.004, h * 0.18, 10, 0xf4f1e8);
  }

  /** A stack of n white bowls (or plates) whose top is at y + n * step. */
  function bowls(B, x, y, z, n, r, color) {
    for (let i = 0; i < n; i += 1)
      B.cyl("storePlastic", x, y + 0.03 + i * 0.045, z, r - i * 0.004, 0.05, 10, color || 0xf4f1e8);
  }

  /** A gas ring / burner with a flame glow and a pot or wok on it. */
  function burner(B, x, y, z, o) {
    B.aabb("metal", x - 0.3, y, z - 0.25, x + 0.3, y + 0.22, z + 0.25, 0x9aa0a6);
    B.aabb("beacon", x - 0.18, y + 0.225, z - 0.15, x + 0.18, y + 0.235, z + 0.15, 0xff7a2a);
    B.cyl("metal", x, y + 0.32, z, o.r || 0.22, o.h || 0.2, 14, o.color || 0xbfc3c7);
    B.cyl("dark", x, y + 0.425, z, (o.r || 0.22) - 0.03, 0.01, 14, 0x3a3a3a);
  }

  /** Roast / fried chickens hanging in a row from a rail (brown ellipsoids). */
  function hangingBirds(B, x0, x1, y, z, n, ceiling) {
    B.box("metal", (x0 + x1) / 2, y + 0.3, z, x1 - x0, 0.03, 0.03, 0x8e959b);
    if (ceiling !== undefined)
      [x0, x1].forEach(
        (
          x, // the rail itself hangs from the ceiling on two rods
        ) => B.box("metal", x, (y + 0.3 + ceiling) / 2, z, 0.02, ceiling - y - 0.3, 0.02, 0x8e959b),
      );
    for (let i = 0; i < n; i += 1) {
      const x = x0 + ((i + 0.5) / n) * (x1 - x0);
      B.box("metal", x, y + 0.15, z, 0.01, 0.3, 0.01, 0x8e959b);
      B.geo(
        "storePlastic",
        sphere(),
        P.compose(x, y - 0.05, z, 0, 0.2, 0.3, 0.18),
        i % 2 ? 0xb5651d : 0xc9772a,
      );
    }
  }

  /** A box in a stall's own frame: u across, v from the front line backwards, y up (s = { x, z, face }). */
  function localBox(B, s, key, u0, u1, v0, v1, y0, y1, col) {
    const za = s.z - s.face * v0;
    const zb = s.z - s.face * v1;
    B.aabb(key, s.x + u0, y0, Math.min(za, zb), s.x + u1, y1, Math.max(za, zb), col);
  }

  /** The world (x, z) of a stall-local point. */
  const localAt = (s, u, v) => ({ x: s.x + u, z: s.z - s.face * v });

  /**
   * The striped open-front kiosk (souq / salon): floor, back and side walls, striped canopy, signboard.
   * s = { x, z, face, hw (half width), depth, wall (height), colors { wall, band, stripe }, title, sub, bg }.
   * Local coordinates: u across, v from the front line backwards (away from the street).
   */
  function kiosk(B, ctx, s) {
    const L = (key, u0, u1, v0, v1, y0, y1, col) =>
      localBox(B, s, key, u0, u1, v0, v1, y0, y1, col);
    const c = s.colors;
    L("tiles", -s.hw - 0.4, s.hw + 0.4, -1.0, s.depth + 0.2, 0, 0.1, 0xf4ede0);
    L("plaster", -s.hw, s.hw, s.depth - 0.2, s.depth, 0.1, s.wall, c.wall);
    L("plaster", -s.hw, -s.hw + 0.2, 0, s.depth, 0.1, s.wall, c.wall);
    L("plaster", s.hw - 0.2, s.hw, 0, s.depth, 0.1, s.wall, c.wall);
    L("paint", -s.hw - 0.3, s.hw + 0.3, -0.9, s.depth + 0.2, s.wall, s.wall + 0.18, c.band);
    const n = 6;
    const w = (2 * s.hw + 0.6) / n;
    for (let i = 0; i < n; i += 1) {
      const u0 = -s.hw - 0.3 + i * w;
      L("paint", u0, u0 + w, -0.9, -0.7, s.wall - 0.55, s.wall, i % 2 ? 0xf6f3ec : c.stripe);
    }
    B.box("lamp", s.x, s.wall - 0.12, s.z - s.face * 1.2, 2.8, 0.05, 0.14, 0xffffff);
    if (!ctx.atlas) return;
    const uv = ctx.atlas.sign({
      w: s.hw * 2 * 0.6,
      h: 0.7,
      text: s.title,
      sub: s.sub,
      bg: s.bg,
      bg2: s.bg,
    });
    ctx.atlas.texture.needsUpdate = true;
    B.plane(
      "sign",
      s.x,
      s.wall + 0.62,
      s.z + s.face * 0.92,
      s.hw * 2 - 0.4,
      0.8,
      s.face > 0 ? 0 : Math.PI,
      uv,
    );
  }

  P.StoreKit = {
    PRODUCT,
    SPINES,
    h01,
    pick,
    boxRow,
    bottleRow,
    plank,
    tiers,
    counter,
    glassCase,
    seat,
    barberChair,
    platform,
    garment,
    mannequin,
    bolt,
    bowls,
    burner,
    hangingBirds,
    kiosk,
    localBox,
    localAt,
    sphere,
  };
})((window.KQ = window.KQ || {}));
