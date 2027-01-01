/* Kampung Quest — the mosque, part 3 (KQ.WorldParts.MosqueYard): compound fence with the
   main (east) and women's-side (south) gates, the minaret, the open-sided wudu shelter with a
   row of taps, a low seat ledge and a drain trough, and the women's wudu room. Returns the
   tap spots. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const S = () => P.MosqueShell;
  const TAPS = 8;

  /** A fence segment: low wall + railing + capped pillars; adds a collider. */
  function fence(B, ctx, x0, z0, x1, z1) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.5) return;
    const rot = Math.atan2(z0 - z1, x1 - x0);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    B.box("plaster", cx, 0.35, cz, len, 0.7, 0.28, S().WALL, rot);
    B.box("paint", cx, 0.72, cz, len, 0.06, 0.34, S().TEAL, rot);
    B.plane("railing", cx, 1.15, cz, len, 0.8, rot, null, 0x2c5f5a);
    const n = Math.max(1, Math.round(len / 4));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      B.box("plaster", x0 + (x1 - x0) * t, 0.8, z0 + (z1 - z0) * t, 0.5, 1.6, 0.5, S().WALL);
    }
    ctx.colliders.push({
      minX: Math.min(x0, x1) - 0.25,
      maxX: Math.max(x0, x1) + 0.25,
      minZ: Math.min(z0, z1) - 0.25,
      maxZ: Math.max(z0, z1) + 0.25,
      kind: "fence",
    });
  }

  /** Gate posts with small domes and a name board. */
  function gatePosts(B, ctx, a, b, label) {
    [a, b].forEach(([x, z]) => {
      B.box("plaster", x, 1.5, z, 0.9, 3.0, 0.9, S().WALL);
      B.box("paint", x, 3.05, z, 1.0, 0.12, 1.0, S().TEAL);
      P.Mosque.dome(B, x, z, 3.1, 0.42);
      P.collide(ctx.colliders, x - 0.5, x + 0.5, z - 0.5, z + 0.5, "gate");
    });
    if (!label) return;
    const rot = a[0] === b[0] ? Math.PI / 2 : 0;
    B.box(
      "plaster",
      (a[0] + b[0]) / 2,
      3.4,
      (a[1] + b[1]) / 2,
      rot ? 0.4 : Math.abs(b[0] - a[0]),
      0.7,
      rot ? Math.abs(b[1] - a[1]) : 0.4,
      S().WALL,
    );
    const uv = ctx.atlas.sign({
      w: 5,
      h: 0.7,
      text: label,
      sub: "Assalamualaikum · Welcome",
      bg: "#1f7a74",
      bg2: "#17615c",
    });
    B.plane(
      "sign",
      (a[0] + b[0]) / 2 + (rot ? 0.22 : 0),
      3.4,
      (a[1] + b[1]) / 2 + (rot ? 0 : 0.22),
      4.6,
      0.64,
      rot,
      uv,
    );
  }

  /** Compound fence around the mosque with the two gate gaps. */
  function compound(B, m, ctx) {
    const g = m.gate;
    const w = m.womenDoor;
    fence(B, ctx, m.x0, m.z0, m.x1, m.z0);
    fence(B, ctx, m.x0, m.z0, m.x0, m.z1);
    fence(B, ctx, m.x1, m.z0, m.x1, g.z0 - 0.5);
    fence(B, ctx, m.x1, g.z1 + 0.5, m.x1, m.z1);
    fence(B, ctx, m.x0, m.z1, w.x0 - 0.5, m.z1);
    fence(B, ctx, w.x1 + 0.5, m.z1, m.x1, m.z1);
    gatePosts(B, ctx, [m.x1, g.z0 - 0.5], [m.x1, g.z1 + 0.5], "MASJID KAMPUNG DAMAI");
    gatePosts(B, ctx, [w.x0 - 0.5, m.z1], [w.x1 + 0.5, m.z1], null);
  }

  /** Garden bollard lamps around the courtyard. */
  function courtLamps(B, ctx) {
    [
      [-24, -40],
      [-16, -40],
      [-24, -22],
      [-16, -26],
      [-22, -14],
    ].forEach(([x, z]) => {
      B.cyl("paint", x, 1.1, z, 0.07, 2.2, 8, 0x2c5f5a);
      B.geo(
        "lamp",
        P.cached("globe", () => new THREE.SphereGeometry(0.22, 14, 10)),
        P.compose(x, 2.35, z, 0, 1, 1, 1),
      );
      ctx.pools.push({ x, z, s: 0.65, y: 2.3, warm: true });
      P.collide(ctx.colliders, x - 0.15, x + 0.15, z - 0.15, z + 0.15, "bollard");
    });
  }

  /** Octagonal minaret with a balcony, a lantern and a small dome. */
  function minaret(B, m, ctx) {
    const { x, z } = m.minaret;
    B.box("plaster", x, 1.5, z, 3.2, 3.0, 3.2, S().WALL);
    B.box("paint", x, 3.05, z, 3.4, 0.14, 3.4, S().TEAL);
    B.cyl("plaster", x, 9.6, z, 1.15, 13.2, 8, S().WALL);
    [6, 10].forEach((y) => B.cyl("paint", x, y, z, 1.2, 0.18, 8, S().TEAL));
    B.cyl("plaster", x, 16.3, z, 1.75, 0.3, 16, 0xefe9dc);
    B.geo(
      "railing",
      P.cached("balc", () => new THREE.CylinderGeometry(1.7, 1.7, 0.9, 24, 1, true)),
      P.compose(x, 16.9, z, 0, 1, 1, 1),
      0x2c5f5a,
    );
    B.cyl("plaster", x, 18.0, z, 0.95, 3.2, 8, S().WALL);
    B.cyl("lamp", x, 18.2, z, 0.97, 0.5, 8, 0xffffff);
    B.cyl("paint", x, 19.65, z, 1.15, 0.16, 16, S().TEAL);
    P.Mosque.dome(B, x, z, 19.7, 1.0);
    for (let k = 0; k < 8; k++) {
      const a = Math.PI / 8 + (k * Math.PI) / 4;
      const r = 1.15 * Math.cos(Math.PI / 8) + 0.01;
      [8.2, 12.4].forEach((y) =>
        B.box("dark", x + Math.sin(a) * r, y, z + Math.cos(a) * r, 0.32, 1.0, 0.04, 0x2b3a40, a),
      );
      B.box("paint", x + Math.sin(a) * r, 15.2, z + Math.cos(a) * r, 0.86, 0.5, 0.03, S().TEAL, a);
    }
    P.collide(ctx.colliders, x - 1.7, x + 1.7, z - 1.7, z + 1.7, "minaret");
  }

  /** Where the hero stands at a tap (m in front of its wall) and how high / far the spout reaches. */
  const STAND = 1.15;
  const SPOUT_Z = 0.52;
  const SPOUT_Y = 1.06;
  /** Floor level of the men's wudu shelter and of the women's room (their raised tiled floors). */
  const MEN_FLOOR = 0.14;
  const WOMEN_FLOOR = 0.13;
  /** The cool pale floor tiles of a wudu place (the dark "wet" tile read as mud under the roof). */
  const FLOOR_TILE = 0xf6ecd9;

  /** A low plastic-topped stool (0.3 m) standing on the floor at height y0, with a small collider so nobody walks through it. */
  function stool(B, ctx, x, z, color, y0) {
    B.cyl("plastic", x, y0 + 0.14, z, 0.12, 0.28, 8, 0xd5dbe0);
    B.cyl("paint", x, y0 + 0.305, z, 0.17, 0.05, 12, color);
    P.collide(ctx.colliders, x - 0.2, x + 0.2, z - 0.2, z + 0.2, "prop");
  }

  /** The tap spots of a row of `n` taps along x on a wall at `z0` (walls face +z): stand spot, facing and spout. */
  function tapSpots(n, xa, xb, z0, side) {
    const step = (xb - xa) / n;
    const out = [];
    for (let i = 0; i < n; i++) {
      const x = xa + step * (i + 0.5);
      const spout = { x, y: SPOUT_Y, z: z0 + SPOUT_Z };
      out.push({ x, z: z0 + STAND, tapZ: z0 + 0.42, side, heading: Math.PI, spout });
    }
    return out;
  }

  /**
   * A tiled wash trough against a wall: a tiled plinth topped by a steel rim round a dark channel (the taps run
   * into it), from the wall face `zw` out `d` metres, on a floor at height `fy`, from x0 to x1.
   */
  function trough(B, x0, x1, zw, d, fy) {
    B.aabb("wallTile", x0, fy, zw, x1, fy + 0.3, zw + d, 0xf2f6f6);
    B.aabb("plastic", x0, fy + 0.3, zw, x1, fy + 0.46, zw + 0.06, 0xeef2f4); // back rim
    B.aabb("plastic", x0, fy + 0.3, zw + d - 0.06, x1, fy + 0.46, zw + d, 0xeef2f4); // front rim
    B.aabb("plastic", x0, fy + 0.3, zw + 0.06, x0 + 0.06, fy + 0.46, zw + d - 0.06, 0xeef2f4);
    B.aabb("plastic", x1 - 0.06, fy + 0.3, zw + 0.06, x1, fy + 0.46, zw + d - 0.06, 0xeef2f4);
    B.aabb("dark", x0 + 0.06, fy + 0.3, zw + 0.06, x1 - 0.06, fy + 0.32, zw + d - 0.06, 0x6a7a80);
  }

  /** Mounted chrome taps on the wall face `zw`: a wall plate, a pipe out over the trough, a spout turned down, a cross handle. */
  function drawTaps(B, spots, zw) {
    const pipe = P.cached("tapPipe", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 10));
    const steel = 0xc4ccd3;
    spots.forEach((t) => {
      const x = t.x;
      const zs = t.spout.z;
      const y = t.spout.y + 0.07;
      B.box("plastic", x, y, zw + 0.01, 0.16, 0.16, 0.02, 0xe8ecef); // wall plate
      const m = P.compose(x, y, (zw + zs) / 2, [Math.PI / 2, 0, 0], 0.06, zs - zw, 0.06);
      B.geo("plastic", pipe, m, steel);
      B.cyl("plastic", x, t.spout.y + 0.035, zs, 0.032, 0.07, 10, steel); // the spout, tip at the water point
      B.cyl("plastic", x, y + 0.05, zw + 0.07, 0.014, 0.06, 8, steel); // handle stem
      B.box("plastic", x, y + 0.085, zw + 0.07, 0.12, 0.025, 0.025, 0x2f8f87); // cross handle
    });
  }

  /** Overhead tube lamps over the standing places of a wudu row, each with a light pool. */
  function tubeLamps(B, ctx, xa, xb, z, y) {
    for (let x = xa + 1.5; x < xb; x += 3) {
      B.box("lamp", x, y, z, 1.2, 0.05, 0.12, 0xffffff);
      ctx.pools.push({ x, z, s: 1.1, y: y - 0.1 });
    }
  }

  /**
   * Men's wudu shelter (TEMPAT WUDUK): tiled back wall with a row of taps over a tiled wash trough, a drain
   * grate along the floor in front of it, low stools between the standing places, a roof on pillars. Returns
   * the tap spots (side "men").
   */
  function wudu(B, m, ctx) {
    const w = m.wudu;
    const fy = MEN_FLOOR;
    B.aabb("terrazzo", w.x0, 0, w.z0, w.x1, fy, w.z1 + 0.6, FLOOR_TILE);
    B.aabb("wallTile", w.x0, fy, w.z0, w.x1, 2.6, w.z0 + 0.25, 0xffffff);
    tubeLamps(B, ctx, w.x0, w.x1, w.z0 + 1.2, 2.95);
    B.aabb("tilework", w.x0, 1.4, w.z0 + 0.25, w.x1, 1.7, w.z0 + 0.27, 0xffffff);
    trough(B, w.x0 + 0.2, w.x1 - 0.2, w.z0 + 0.25, 0.45, fy);
    B.aabb("dark", w.x0 + 0.2, fy, w.z0 + 0.74, w.x1 - 0.2, fy + 0.03, w.z0 + 1.0, 0x8a969a); // drain grate
    B.aabb("terrazzo", w.x0 - 0.3, 3.0, w.z0 - 0.3, w.x1 + 0.3, 3.25, w.z1 + 0.8, 0xe9e4d8); // casts no shadow: the floor below stays bright
    for (let x = w.x0; x <= w.x1 + 0.01; x += (w.x1 - w.x0) / 4) {
      B.box("plaster", x, fy + 1.43, w.z1 + 0.4, 0.3, 2.86, 0.3, S().WALL);
      P.collide(ctx.colliders, x - 0.15, x + 0.15, w.z1 + 0.25, w.z1 + 0.55, "column");
    }
    P.collide(ctx.colliders, w.x0, w.x1, w.z0 - 0.3, w.z0 + 0.72, "wudu-wall");
    const spots = tapSpots(TAPS, w.x0, w.x1, w.z0, "men");
    drawTaps(B, spots, w.z0 + 0.25);
    spots.forEach((t, i) => i < TAPS - 1 && stool(B, ctx, t.x + 0.75, w.z0 + 1.45, 0x3d8f87, fy));
    const sign = ctx.atlas.sign({
      w: 4,
      h: 0.6,
      text: "TEMPAT WUDUK",
      sub: "Ablution · Lelaki (men)",
      bg: "#1f7a74",
    });
    B.aabb("plaster", w.x0 - 0.3, 2.5, w.z1 + 0.7, w.x1 + 0.3, 3.0, w.z1 + 0.8, S().WALL); // apron under the roof edge: the sign's board
    B.plane("sign", (w.x0 + w.x1) / 2, 2.75, w.z1 + 0.82, 3.4, 0.5, 0, sign);
    return spots;
  }

  /** The women's room shell: tiled floor, four walls with the south doorway, a lintel, the roof and a lamp; its colliders. */
  function womenShell(B, ctx, r) {
    const T = 0.2;
    const { x0, z0, x1, z1, door } = r;
    B.aabb("terrazzo", x0, 0, z0, x1, WOMEN_FLOOR, z1, FLOOR_TILE);
    B.aabb("wallTile", x0 + 0.1, 0.1, z0, x1 - 0.1, 2.0, z0 + 0.16, 0xffffff); // tiled north wall inside
    B.aabb("plaster", x0 - T, 0.1, z0 - T, x1 + T, 3.0, z0, S().WALL); // north
    B.aabb("plaster", x0 - T, 0.1, z0, x0, 3.0, z1, S().WALL); // west
    B.aabb("plaster", x1, 0.1, z0, x1 + T, 3.0, z1, S().WALL); // east
    B.aabb("plaster", x0 - T, 0.1, z1, door[0], 3.0, z1 + T, S().WALL); // south, left of the door
    B.aabb("plaster", door[1], 0.1, z1, x1 + T, 3.0, z1 + T, S().WALL); // south, right of the door
    B.aabb("plaster", door[0], 2.2, z1, door[1], 3.0, z1 + T, S().WALL); // lintel
    const o = T + 0.05;
    B.aabb("paint", x0 - o, 2.9, z0 - o, x1 + o, 3.15, z1 + o, S().TEAL); // roof slab
    B.box("lamp", (x0 + x1) / 2, 2.875, (z0 + z1) / 2, 1.4, 0.05, 0.14, 0xffffff);
    ctx.pools.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, s: 1.2, y: 2.8 });
    const wall = (ax0, az0, ax1, az1) => P.collide(ctx.colliders, ax0, ax1, az0, az1, "wudu-women");
    wall(x0 - T, z0 - T, x1 + T, z0 + 0.56); // north wall and the wash trough
    wall(x0 - T, z0, x0, z1 + T);
    wall(x1, z0, x1 + T, z1 + T);
    wall(x0 - T, z1, door[0], z1 + T);
    wall(door[1], z1, x1 + T, z1 + T);
  }

  /**
   * The women's ablution room (WUDUK WANITA) beside the women's side: a walled, roofed room with a
   * doorway on its south side, three taps on the north wall over a tiled ledge, a drain grate, low
   * stools and a screen so nothing can be seen from outside. Returns the tap spots (side "women").
   */
  function womenWudu(B, m, ctx) {
    const x0 = m.hall.x0 + 1;
    const z0 = m.hall.z1 + 1.2;
    const r = { x0, z0, x1: x0 + 5, z1: z0 + 3, door: [x0 + 3.6, x0 + 4.6] };
    womenShell(B, ctx, r);
    const fy = WOMEN_FLOOR;
    trough(B, x0 + 0.3, r.x1 - 0.3, z0 + 0.16, 0.36, fy);
    B.aabb("dark", x0 + 0.3, fy, z0 + 0.6, r.x1 - 0.3, fy + 0.03, z0 + 0.8, 0x8a969a); // drain grate
    const spots = tapSpots(3, x0 + 0.3, r.x1 - 0.3, z0 - 0.1, "women").map((t) =>
      Object.assign(t, { z: z0 + 1.05, spout: { x: t.x, y: SPOUT_Y, z: z0 + 0.42 } }),
    );
    drawTaps(B, spots, z0 + 0.16);
    spots.slice(0, 2).forEach((t) => stool(B, ctx, t.x + 0.73, z0 + 1.4, 0x9a5a94, fy));
    const sign = ctx.atlas.sign({
      w: 2.4,
      h: 0.5,
      text: "WUDUK WANITA",
      sub: "Women's ablution",
      bg: "#7a3f74",
    });
    B.plane("sign", x0 + 1.8, 2.35, r.z1 + 0.22, 2.2, 0.46, 0, sign);
    return spots;
  }

  /**
   * The open door of a mosque whose hall is one closed model: the leaves stand open and the light of the hall falls
   * out, day and night. `at` = { x, y, z: the middle of the sill, w, h, rot: 0 faces +Z, PI / 2 faces +X }.
   */
  function openDoor(B, at) {
    const across = (d, out) => (at.rot ? [at.x + out, at.z + d] : [at.x + d, at.z + out]); // along the wall, away from it
    const slab = (key, d0, d1, out0, out1, y0, y1, colour) => {
      const [ax, az] = across(d0, out0);
      const [bx, bz] = across(d1, out1);
      const lo = [Math.min(ax, bx), at.y + y0, Math.min(az, bz)];
      B.aabb(key, ...lo, Math.max(ax, bx), at.y + y1, Math.max(az, bz), colour);
    };
    const w = at.w / 2;
    const [px, pz] = across(0, 0.03);
    const view = P.EnvArt.rect("mosque_hall_view");
    B.plane("artLit", px, at.y + at.h / 2, pz, at.w, at.h, at.rot || 0, view);
    [-w, w].forEach(function (d) {
      const o = d < 0 ? -0.07 : 0.07;
      slab("wood", d, d + o, 0, w * 0.95, 0, at.h, 0x7a4a26);
      slab(
        "gold",
        d,
        d + o * 1.2,
        w * 0.95 - 0.12,
        w * 0.95 - 0.04,
        at.h * 0.42,
        at.h * 0.5,
        0xd9b25c,
      );
    });
  }

  P.MosqueYard = { openDoor, compound, minaret, wudu, womenWudu, courtLamps, TAPS };
})((window.KQ = window.KQ || {}));
