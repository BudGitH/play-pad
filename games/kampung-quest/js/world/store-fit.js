/* ============================================================================
 * FILE: store-fit.js
 * PURPOSE: Fits out the kampung shop row (KQ.WorldParts.StoreFit): the mini-mart (stocked aisles, drinks
 *          fridge, till counter, snack rack), the barber (two chairs, mirrors, bottles, waiting bench) and the
 *          klinik (registration desk, waiting chairs, closed consulting door, posters). Each fit-out also
 *          registers its store in KQ.Stores with the furniture pieces and the spots for staff and customers.
 * BUSINESS CONTEXT: "stores must be populated with actual furniture and people depending on the stalls".
 * DEPENDENCIES: store-kit.js, store-reg.js, geo.js; runs after shops.js / services.js have built the shells.
 * HOW TO TEST: tests/kampung-quest-stores.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.StoreKit;
  const PI = Math.PI;

  /** A lit-up poster / banner on a wall (the atlas panel as a plane facing +z, or rotated by `rot`). */
  function poster(B, ctx, x, y, z, o) {
    if (!ctx.atlas) return;
    const uv = ctx.atlas.panel({
      w: o.w * 1.2,
      h: o.h * 1.2,
      text: o.text,
      sub: o.sub,
      bg: o.bg,
      bg2: o.bg2 || o.bg,
    });
    ctx.atlas.texture.needsUpdate = true;
    B.plane("decal", x, y, z, o.w, o.h, o.rot || 0, uv);
  }

  /** Mini-mart: the aisle shelves stocked on every face, plus a ledge of cartons on top. */
  function martShelves(B, st, u, S, ctx) {
    const a0 = u.x0 + 3.1;
    const a1 = u.x1 - 0.7;
    const zA = S.z0 + 0.6 + 0.37;
    const zB = S.z0 + 3.4;
    const T = (o) =>
      K().tiers(B, Object.assign({ axis: "x", a0, a1, depth: 0.2, y0: 0.32, n: 4, gap: 0.4 }, o));
    T({ c: zA, dir: 1, kind: "boxes", seed: 11 });
    T({ c: zB - 0.37, dir: -1, kind: "bottles", seed: 23, r: 0.04, h: 0.3 });
    T({ c: zB + 0.37, dir: 1, kind: "cans", seed: 37 });
    K().boxRow(B, "x", a0, a1, 1.8, S.z0 + 0.6, {
      seed: 5,
      depth: 0.5,
      hMin: 0.25,
      hMax: 0.42,
      wMin: 0.2,
      wMax: 0.4,
      colors: [0xd8b88a, 0xc9a46a, 0xf4f1e8],
    });
    martShelvesMore(B, st, u, S, ctx);
  }

  /** martShelves, second half. */
  function martShelvesMore(B, st, u, S, ctx) {
    const a0 = u.x0 + 3.1;
    const a1 = u.x1 - 0.7;
    const zA = S.z0 + 0.6 + 0.37;
    const zB = S.z0 + 3.4;
    K().boxRow(B, "x", a0, a1, 1.8, zB, {
      seed: 6,
      depth: 0.5,
      hMin: 0.2,
      hMax: 0.35,
      wMin: 0.2,
      wMax: 0.4,
      colors: [0xd8b88a, 0xe23b3b, 0xf4f1e8],
    });
    st.piece("shelf", a0, a1, S.z0 + 0.25, zA + 0.2).piece("shelf", a0, a1, zB - 0.6, zB + 0.6);
    if (ctx.atlas) {
      poster(B, ctx, a0 + 1.2, 2.75, S.z0 + 0.33, {
        w: 2.6,
        h: 0.5,
        text: "SEGAR",
        sub: "Susu - roti - buah",
        bg: "#e23b3b",
      });
      poster(B, ctx, a0 + 4.0, 2.75, S.z0 + 0.33, {
        w: 1.6,
        h: 0.5,
        text: "MINUMAN",
        sub: "Cold drinks",
        bg: "#2a7fc4",
      });
    }
  }

  /** Mini-mart: drinks fridge with cans in rows behind glass doors, a wall shelf behind the till, a snack rack. */
  function martCold(B, st, u, S) {
    const fx = u.x0 + 1.23;
    B.aabb("lamp", fx - 0.01, 0.4, S.z0 + 0.6, fx + 0.01, 1.95, S.z0 + 3.3, 0xdff0ff);
    K().tiers(B, {
      axis: "z",
      a0: S.z0 + 0.7,
      a1: S.z0 + 3.2,
      c: fx,
      dir: 1,
      depth: 0.12,
      kind: "cans",
      seed: 51,
      y0: 0.5,
      n: 4,
      gap: 0.36,
      h: 0.28,
      r: 0.04,
    });
    [0.62, 1.45, 2.28, 3.1].forEach((dz) =>
      B.aabb("metal", fx + 0.1, 0.35, S.z0 + dz - 0.02, fx + 0.14, 2.0, S.z0 + dz + 0.02, 0xdfe3e6),
    );
    martColdMore(B, st, u, S);
  }

  /** martCold, second half. */
  function martColdMore(B, st, u, S) {
    const fx = u.x0 + 1.23;
    B.aabb("metal", fx + 0.1, 1.98, S.z0 + 0.6, fx + 0.16, 2.06, S.z0 + 3.3, 0xdfe3e6);
    st.piece("fridge", u.x0 + 0.3, fx + 0.2, S.z0 + 0.4, S.z0 + 3.5);
    const wx = u.x0 + 0.45;
    B.aabb("wood", u.x0 + 0.16, 0.14, S.z0 + 4.0, wx, 1.95, S.z0 + 6.5, 0xe8dcc4);
    K().tiers(B, {
      axis: "z",
      a0: S.z0 + 4.0,
      a1: S.z0 + 6.5,
      c: wx,
      dir: 1,
      depth: 0.2,
      kind: "boxes",
      seed: 61,
      y0: 0.5,
      n: 4,
      gap: 0.4,
    });
    P.collide(S.colliders, u.x0 + 0.1, wx + 0.22, S.z0 + 3.95, S.z0 + 6.55, "shelf");
    st.piece("wallshelf", u.x0 + 0.16, wx + 0.2, S.z0 + 4.0, S.z0 + 6.5);
  }

  /** Mini-mart: the snack rack island, the till counter's goods, ceiling light strips. */
  function martFront(B, st, u, S, zf) {
    const rx = u.x0 + 5.0;
    const rz = zf - 4.0;
    B.aabb("wood", rx - 0.5, 0.14, rz - 0.18, rx + 0.5, 0.3, rz + 0.18, 0x8a5a3a);
    B.aabb("metal", rx - 0.5, 0.3, rz - 0.02, rx + 0.5, 1.4, rz + 0.02, 0xc9ced3);
    [-1, 1].forEach((d) =>
      K().tiers(B, {
        axis: "x",
        a0: rx - 0.48,
        a1: rx + 0.48,
        c: rz + d * 0.02,
        dir: d,
        depth: 0.16,
        kind: "boxes",
        seed: 70 + d,
        y0: 0.4,
        n: 3,
        gap: 0.33,
      }),
    );
    P.collide(S.colliders, rx - 0.55, rx + 0.55, rz - 0.3, rz + 0.3, "shelf");
    st.piece("rack", rx - 0.55, rx + 0.55, rz - 0.3, rz + 0.3);
    martFrontMore(B, st, u, S, zf);
  }

  /** martFront, second half. */
  function martFrontMore(B, st, u, S, zf) {
    K().boxRow(B, "x", u.x0 + 1.5, u.x0 + 2.1, 1.0, zf - 1.5, {
      seed: 80,
      depth: 0.2,
      hMin: 0.08,
      hMax: 0.16,
      wMin: 0.08,
      wMax: 0.14,
    });
    for (let i = 0; i < 3; i += 1)
      B.aabb(
        "storePlastic",
        u.x0 + 2.9,
        0.14 + i * 0.16,
        zf - 1.8,
        u.x0 + 3.5,
        0.28 + i * 0.16,
        zf - 1.3,
        0xe23b3b,
      );
    B.aabb("metal", u.x0 + 0.2, 1.0, zf - 1.7, u.x0 + 0.38, 1.04, zf - 1.0, 0xc9ced3);
    st.piece("counter", u.x0 + 0.4, u.x0 + 2.4, zf - 1.8, zf - 1.0);
    [
      [u.x0 + 4, S.z0 + 2],
      [u.x0 + 7.3, S.z0 + 2],
      [u.x0 + 4, zf - 2.2],
      [u.x0 + 7.3, zf - 2.2],
    ].forEach((p) => B.box("lamp", p[0], S.h - 0.15, p[1], 1.2, 0.05, 0.14, 0xffffff));
  }

  /** The mini-mart fit-out (the shell, fridge shell, shelf blocks and till counter come from shops.js). */
  function minimart(B, u, S, ctx) {
    const zf = S.z1 - S.arcade;
    const st = KQ.Stores.add({
      id: "minimart",
      type: "minimart",
      region: "kampung",
      name: "Mini mart",
      rect: { x0: u.x0, x1: u.x1, z0: S.z0, z1: zf },
      door: { x: u.x0 + 6.5, z: zf },
      shutter: { x0: u.x0 + 0.15, x1: u.x1 - 0.15, z: zf + 0.02, y1: S.h - 0.5 },
    });
    const sc = { z0: S.z0, z1: zf, h: S.h, colliders: ctx.colliders };
    martShelves(B, st, u, sc, ctx);
    martCold(B, st, u, sc);
    martFront(B, st, u, sc, zf);
    K().platform(B, u.x0 + 0.3, u.x0 + 3.2, zf - 3.2, zf - 1.95);
    st.worker({
      x: u.x0 + 1.6,
      lift: 0.3,
      z: zf - 2.5,
      heading: 0,
      role: "clerk",
      poses: ["cashier", "serve"],
      every: 11,
    });
    st.worker({ x: u.x1 - 1.6, z: S.z0 + 2.0, heading: PI, role: "clerk", poses: ["stack"] });
    st.guest({ x: u.x0 + 5.2, z: S.z0 + 2.0, heading: PI, poses: ["browse", "wait"], p: 0.9 });
    st.guest({ x: u.x0 + 6.5, z: S.z0 + 4.6, heading: PI, poses: ["browse", "phone"], p: 0.6 });
    st.guest({ x: u.x0 + 3.0, z: zf - 0.6, heading: PI, poses: ["order", "wait"], p: 0.7 });
    return st;
  }

  /** Barber: bottles, jars and towels on the back counter, mirror frames with warm lamps, footrests. */
  function barberCounter(B, st, u, z) {
    const y = 0.95;
    K().bottleRow(B, "x", u.x0 + 0.5, u.x0 + 2.4, y, z + 0.2, { seed: 4, h: 0.22, r: 0.04 });
    for (let i = 0; i < 3; i += 1)
      B.cyl("glass", u.x0 + 2.9 + i * 0.3, y + 0.1, z + 0.2, 0.09, 0.2, 10, 0xffffff);
    for (let i = 0; i < 3; i += 1)
      B.aabb(
        "storePlastic",
        u.x1 - 2.2,
        y + i * 0.07,
        z + 0.1,
        u.x1 - 1.7,
        y + 0.07 + i * 0.07,
        z + 0.4,
        0xf4f1e8,
      );
    B.aabb("dark", u.x1 - 1.4, y, z + 0.15, u.x1 - 1.1, y + 0.12, z + 0.35, 0x22262a);
    [[u.x0 + 1.8], [u.x1 - 1.8]].forEach((c) => {
      B.aabb("wood", c[0] - 0.75, 1.0, z, c[0] + 0.75, 2.3, z + 0.03, 0x6b4a2e);
      B.aabb("chrome", c[0] - 0.68, 1.06, z + 0.03, c[0] + 0.68, 2.24, z + 0.05, 0xffffff);
      B.box("lamp", c[0], 2.45, z + 0.12, 1.2, 0.07, 0.08, 0xffe2b8);
      B.aabb("metal", c[0] - 0.3, 0.2, z + 0.9, c[0] + 0.3, 0.26, z + 1.3, 0x9aa0a6);
    });
    st.piece("mirror", u.x0 + 1.0, u.x1 - 1.0, z, z + 0.1).piece(
      "counter",
      u.x0 + 0.3,
      u.x1 - 0.3,
      z,
      z + 0.5,
    );
  }

  /** Put a waiting chair (facing -x, its back to the +x wall) in the seat registry: people sit on the chair itself. */
  function waitingSeat(ctx, x, z, y) {
    (ctx.seatSpots = ctx.seatSpots || []).push({
      x,
      z,
      y,
      heading: -Math.PI / 2,
      group: "waiting",
    });
  }

  /** Barber: the waiting bench with magazines, wall posters, a towel shelf, a stool and a lamp rail. */
  function barberWaiting(B, st, u, S, ctx) {
    const bx = u.x1 - 0.55;
    [-1, 1].forEach((d) => {
      K().seat(B, bx, S.z0 + 6.6 + d * 0.35, 0.45, 0.6, 0x1d4fa8, "+x");
      waitingSeat(ctx, bx, S.z0 + 6.6 + d * 0.35, 0.45); // a real seat in the registry, on the chair itself
    });
    B.aabb("wood", bx - 0.7, 0.14, S.z0 + 4.4, bx - 0.2, 0.5, S.z0 + 4.9, 0x8a5a3a);
    K().boxRow(B, "x", bx - 0.65, bx - 0.25, 0.5, S.z0 + 4.65, {
      seed: 91,
      depth: 0.28,
      hMin: 0.02,
      hMax: 0.03,
      wMin: 0.1,
      wMax: 0.14,
    });
    P.collide(ctx.colliders, bx - 0.8, bx + 0.28, S.z0 + 5.5, S.z0 + 7.7, "waiting");
    P.collide(ctx.colliders, bx - 0.75, bx - 0.15, S.z0 + 4.35, S.z0 + 4.95, "table");
    st.piece("bench", bx - 0.3, bx + 0.28, S.z0 + 5.8, S.z0 + 7.4);
    poster(B, ctx, u.x0 + 0.17, 1.9, S.z0 + 5.5, {
      w: 1.2,
      h: 0.55,
      text: "GUNTING",
      sub: "Cukur - trim",
      bg: "#1d4fa8",
      rot: PI / 2,
    });
    barberWaitingMore(B, st, u, S, ctx);
  }

  /** barberWaiting, second half. */
  function barberWaitingMore(B, st, u, S, ctx) {
    poster(B, ctx, u.x0 + 0.17, 1.9, S.z0 + 7.0, {
      w: 1.2,
      h: 0.55,
      text: "HARGA",
      sub: "Kids $6  Adult $10",
      bg: "#b3242b",
      rot: PI / 2,
    });
    B.aabb("wood", u.x0 + 0.16, 1.5, S.z0 + 3.5, u.x0 + 0.5, 1.56, S.z0 + 4.6, 0x8a5a3a);
    for (let i = 0; i < 4; i += 1)
      B.aabb(
        "storePlastic",
        u.x0 + 0.18,
        1.56,
        S.z0 + 3.55 + i * 0.26,
        u.x0 + 0.46,
        1.7,
        S.z0 + 3.75 + i * 0.26,
        i % 2 ? 0xf4f1e8 : 0x3bb5b0,
      );
  }

  /** The barber fit-out; staff stand behind each chair and customers sit in it. */
  function barber(B, u, S, ctx) {
    const zf = S.z1 - S.arcade;
    const z = S.z0 + 0.3;
    const st = KQ.Stores.add({
      id: "barber",
      type: "barber",
      region: "kampung",
      name: "Barber",
      rect: { x0: u.x0, x1: u.x1, z0: S.z0, z1: zf },
      door: { x: u.x0 + 3, z: zf },
      shutter: { x0: u.x0 + 0.15, x1: u.x1 - 0.15, z: zf + 0.02, y1: S.h - 0.5 },
    });
    barberCounter(B, st, u, z);
    barberWaiting(B, st, u, S, ctx);
    barberMore(B, u, S, ctx, st);
  }

  /** barber, second half. */
  function barberMore(B, u, S, ctx, st) {
    const z = S.z0 + 0.3;
    [u.x0 + 1.8, u.x1 - 1.8].forEach((cx, i) => {
      st.piece("chair", cx - 0.4, cx + 0.4, z + 1.2, z + 2.1);
      st.worker({ x: cx, z: z + 2.5, heading: PI, role: "barber", poses: ["cut"], p: i ? 0.8 : 1 });
      st.guest({
        x: cx,
        z: z + 1.65,
        heading: PI,
        poses: ["sit"],
        sit: true,
        y: 0.72,
        p: i ? 0.8 : 1,
      });
    });
    st.guest({
      x: u.x1 - 0.55,
      z: S.z0 + 6.25,
      heading: -PI / 2,
      poses: ["sitphone", "sit"],
      sit: true,
      y: 0.45,
      p: 0.6,
    });
    st.guest({
      x: u.x1 - 0.55,
      z: S.z0 + 6.95,
      heading: -PI / 2,
      poses: ["sit"],
      sit: true,
      y: 0.45,
      p: 0.4,
    });
    return st;
  }

  /** Klinik: file shelves behind the desk, the closed consulting door, posters, a clock, a water dispenser. */
  function klinikWalls(B, st, u, S, ctx) {
    const zb = S.z0 + 0.31;
    K().tiers(B, {
      axis: "x",
      a0: u.x0 + 1.3,
      a1: u.x0 + 6.3,
      c: zb,
      dir: 1,
      depth: 0.3,
      kind: "boxes",
      seed: 101,
      y0: 0.9,
      n: 3,
      gap: 0.42,
      colors: [0xf4f1e8, 0x3a86c8, 0x2f9e5b, 0xf4f1e8, 0xb48a2c],
    });
    B.aabb("wood", u.x1 - 2.4, 0.14, zb, u.x1 - 1.3, 2.15, zb + 0.1, 0xdfe9ea);
    B.aabb("chrome", u.x1 - 1.45, 1.05, zb + 0.1, u.x1 - 1.38, 1.15, zb + 0.16, 0xffffff);
    st.piece("door", u.x1 - 2.4, u.x1 - 1.3, zb, zb + 0.12).piece(
      "shelf",
      u.x0 + 1.3,
      u.x0 + 6.3,
      zb,
      zb + 0.4,
    );
    B.cyl("dark", u.x0 + 4.2, 2.75, zb + 0.06, 0.28, 0.05, 16, 0x2a2e33);
    B.cyl("paint", u.x0 + 4.2, 2.755, zb + 0.09, 0.25, 0.02, 16, 0xf7f7f7);
    if (!ctx.atlas) return;
    klinikWallsMore(B, st, u, S, ctx);
  }

  /** klinikWalls, second half. */
  function klinikWallsMore(B, st, u, S, ctx) {
    const zb = S.z0 + 0.31;
    poster(B, ctx, u.x1 - 1.85, 2.45, zb + 0.03, {
      w: 1.1,
      h: 0.28,
      text: "BILIK DOKTOR",
      sub: "Consulting room",
      bg: "#1a8c7a",
    });
    poster(B, ctx, u.x0 + 1.5, 2.2, zb + 0.03, {
      w: 1.3,
      h: 0.65,
      text: "JAGA KESIHATAN",
      sub: "Wash hands - drink water",
      bg: "#2a7fc4",
    });
    poster(B, ctx, u.x0 + 3.2, 2.2, zb + 0.03, {
      w: 1.3,
      h: 0.65,
      text: "VAKSIN",
      sub: "Ask the nurse",
      bg: "#2f9e5b",
    });
    poster(B, ctx, (u.x0 + u.x1) / 2, 0.6, S.z0 + 3.2 + 0.5, {
      w: 2.4,
      h: 0.32,
      text: "PENDAFTARAN",
      sub: "Registration",
      bg: "#1a8c7a",
    });
  }

  /** Klinik: waiting chairs along the east wall, a coffee table, the water dispenser, the desk's goods. */
  function klinikWaiting(B, st, u, S, ctx) {
    const dz = S.z0 + 3.2;
    const ex = u.x1 - 0.55;
    [0, 1, 2].forEach((i) => {
      K().seat(B, ex, dz + 1.8 + i * 0.6, 0.48, 0.5, 0x3a86c8, "+x");
      waitingSeat(ctx, ex, dz + 1.8 + i * 0.6, 0.48);
    });
    st.piece("chairs", ex - 0.3, ex + 0.3, dz + 1.5, dz + 3.4);
    const tx = u.x0 + 1.6;
    B.aabb("wood", tx - 0.45, 0.1, dz + 2.5, tx + 0.45, 0.42, dz + 3.0, 0x8a5a3a);
    K().boxRow(B, "x", tx - 0.4, tx + 0.1, 0.42, dz + 2.75, {
      seed: 111,
      depth: 0.22,
      hMin: 0.02,
      hMax: 0.03,
      wMin: 0.1,
      wMax: 0.14,
    });
    P.collide(ctx.colliders, tx - 0.5, tx + 0.5, dz + 2.45, dz + 3.05, "table");
    B.aabb("paint", u.x1 - 0.85, 0.14, S.z0 + 1.7, u.x1 - 0.45, 1.05, S.z0 + 2.1, 0xf4f1e8);
    B.cyl("storePlastic", u.x1 - 0.65, 1.28, S.z0 + 1.9, 0.12, 0.45, 10, 0x6fb7e8);
    P.collide(ctx.colliders, u.x1 - 0.9, u.x1 - 0.4, S.z0 + 0.95, S.z0 + 1.45, "table");
    B.aabb("dark", u.x0 + 3.2, 1.1, dz - 0.3, u.x0 + 3.9, 1.14, dz + 0.1, 0x2a2e33);
    B.aabb("paint", u.x0 + 4.5, 1.1, dz - 0.3, u.x0 + 5.0, 1.2, dz + 0.1, 0xf4f1e8);
    B.aabb("dark", u.x0 + 5.3, 1.1, dz - 0.2, u.x0 + 5.6, 1.26, dz, 0x1a8c7a);
    st.piece("desk", u.x0 + 2, u.x1 - 2, dz - 0.5, dz + 0.5).piece(
      "table",
      tx - 0.45,
      tx + 0.45,
      dz + 2.5,
      dz + 3.0,
    );
  }

  /** The klinik fit-out. */
  function klinik(B, u, S, ctx) {
    const zf = S.z1 - S.arcade;
    const st = KQ.Stores.add({
      id: "clinic",
      type: "klinik",
      region: "kampung",
      name: "Klinik",
      rect: { x0: u.x0, x1: u.x1, z0: S.z0, z1: zf },
      door: { x: u.x1 - 1.3, z: zf },
      hours: [8, 20],
      shutter: { x0: u.x0 + 0.15, x1: u.x1 - 0.15, z: zf + 0.02, y1: S.h - 0.5 },
    });
    const sc = { z0: S.z0, z1: zf, h: S.h };
    klinikWalls(B, st, u, sc, ctx);
    klinikWaiting(B, st, u, sc, ctx);
    K().platform(B, u.x0 + 1.9, u.x1 - 1.9, S.z0 + 0.4, S.z0 + 2.65);
    const dz = S.z0 + 3.2;
    st.worker({
      x: u.x0 + 3.0,
      z: dz - 1.1,
      lift: 0.3,
      heading: 0,
      role: "clinic",
      poses: ["cashier", "serve"],
      every: 13,
      desk: true,
    });
    klinikMore(B, u, S, ctx, st);
  }

  /** klinik, second half. */
  function klinikMore(B, u, S, ctx, st) {
    const dz = S.z0 + 3.2;
    st.guest({
      x: u.x0 + 0.65,
      z: dz + 1.85,
      heading: PI / 2,
      poses: ["sitphone", "sit"],
      sit: true,
      y: 0.48,
      p: 0.8,
    });
    st.guest({
      x: u.x0 + 0.65,
      z: dz + 3.05,
      heading: PI / 2,
      poses: ["sit", "sitphone"],
      sit: true,
      y: 0.48,
      p: 0.5,
    });
    st.guest({
      x: u.x1 - 0.55,
      z: dz + 2.4,
      heading: -PI / 2,
      poses: ["sit"],
      sit: true,
      y: 0.48,
      p: 0.6,
    });
    return st;
  }

  P.StoreFit = { minimart, barber, klinik, poster };
})((window.KQ = window.KQ || {}));
