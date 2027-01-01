/* Kampung Quest — the edge of the world (KQ.WorldParts.Edge, PLAY-018). The invisible box is gone: round the whole
   playable land runs a low wall with a clipped hedge and a belt of trees, up to the bay with the quay's own railing (gelam-bay.js); Pasir Ris
   beyond it is closed by the sea (pasir-shore.js) and by a hedge in the south and the west. Where a road leaves town there is a road barrier (red and white bar, cones, a "Road
   works" board) instead of a wall. The solid edge itself is made in world-build.js
   boundary(), on the inner face of the wall; the barriers bring their own boxes. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const OUT = 0.9; // the wall's thickness, the solid edge is its inner face (WALL_IN in world-build.js)
  const ROAD = 5.5; // half-width left open at a road

  /** Where the wall and hedge stop on the north and south sides: at the quay (the bay has its own railing). */
  const wallEnd = (L) => L.gelam.quay;

  /** The roads that leave town: {axis along the wall ("x" or "z"), at, side}. */
  function exits(L) {
    const b = L.bounds;
    const cx = L.centre.ns.x;
    return [
      { side: "W", x: b.x0, z: 0 },
      { side: "N", x: 0, z: b.z0 },
      { side: "S", x: 0, z: b.z1 },
      { side: "N", x: cx, z: b.z0 },
      { side: "S", x: cx, z: b.z1 },
      { side: "E", x: L.road.x1 - 2, z: 0 },
    ];
  }

  /** A run of wall + hedge from a to b along an edge, with road gaps cut out. */
  function run(B, o) {
    const gaps = o.gaps.filter((g) => g > o.a && g < o.b).sort((p, q) => p - q);
    let from = o.a;
    gaps.concat([o.b + ROAD]).forEach((g) => {
      const to = Math.min(o.b, g - ROAD);
      if (to > from) segment(B, o, from, to);
      from = g + ROAD;
    });
  }
  /** One unbroken stretch of the edge. */
  function segment(B, o, f, t) {
    const lo = o.at - OUT / 2;
    const hi = o.at + OUT / 2;
    const box = (key, y0, y1, c) =>
      o.axis === "x" ? B.aabb(key, f, y0, lo, t, y1, hi, c) : B.aabb(key, lo, y0, f, hi, y1, t, c);
    box("concrete", 0, 0.8, 0xd8d4cc);
    box("hedge", 0.8, 2.6, 0xffffff);
  }

  /** The red and white stripes of the bar. */
  function barStripes(B, g) {
    const { alongX, bx, bz } = g;
    for (let i = 0; i < 8; i++) {
      const o = -3.4 + i * 0.97;
      const col = i % 2 ? 0xf6f3ec : 0xc43b2f;
      if (alongX) B.box("paint", bx + o, 1.0, bz, 0.97, 0.3, 0.2, col);
      else B.box("paint", bx, 1.0, bz + o, 0.2, 0.3, 0.97, col);
    }
  }

  /** The two end posts with a cone each. */
  function barCones(B, g) {
    const { alongX, bx, bz, inward } = g;
    [-3.8, 3.8].forEach((o) => {
      const x = alongX ? bx + o : bx;
      const z = alongX ? bz : bz + o;
      B.box("metal", x, 0.6, z, 0.12, 1.2, 0.12, 0x6d7277);
      const cx = alongX ? x + Math.sign(o) * 0.9 : x - inward * 0.9;
      const cz = alongX ? z - inward * 0.9 : z + Math.sign(o) * 0.9;
      cone(B, cx, cz);
    });
  }

  /** The road barrier: a red and white striped bar across the carriageway, cones and a sign, at a road's end. */
  function roadBarrier(B, ctx, e) {
    const alongX = e.side === "N" || e.side === "S";
    const inward = e.side === "E" || e.side === "S" ? -1 : 1;
    const bx = alongX ? e.x : e.x + inward * 1.2;
    const bz = alongX ? e.z + inward * 1.2 : e.z;
    barStripes(B, { alongX, bx, bz });
    barCones(B, { alongX, bx, bz, inward });
    // solid where it is drawn: the world's edge collider stands further out
    const [hx, hz] = alongX ? [3.9, 0.12] : [0.12, 3.9];
    K().col(ctx, bx - hx, bx + hx, bz - hz, bz + hz, "rail");
    const sx = alongX ? bx : bx - inward * 0.3;
    const sz = alongX ? bz - inward * 0.3 : bz;
    const yaw = alongX ? (inward > 0 ? 0 : Math.PI) : inward > 0 ? Math.PI / 2 : -Math.PI / 2;
    K().sign(B, ctx, {
      x: sx,
      y: 2.3,
      z: sz,
      w: 3.4,
      h: 1.0,
      rot: yaw + Math.PI,
      text: "ROAD WORKS",
      sub: "Jalan ditutup · Road closed",
      bg: "#e8892f",
      bg2: "#d9701a",
      fg: "#1c1c1c",
    });
    B.box("metal", sx, 1.6, sz, 0.1, 3.2, 0.1, 0x6d7277);
  }
  /** A traffic cone. */
  function cone(B, x, z) {
    B.geo(
      "plastic",
      P.cached("cone", () => new THREE.ConeGeometry(0.2, 0.6, 10)),
      P.compose(x, 0.3, z, 0, 1, 1, 1),
      0xf2762e,
    );
    B.box("plastic", x, 0.05, z, 0.45, 0.1, 0.45, 0xf2762e);
  }

  /** Trees in a belt just inside the edge (only east of the kampung, where the world was bare). */
  function belt(L) {
    const b = L.bounds;
    const r = P.rng(777);
    for (let x = L.kampung.x1 + 6; x < wallEnd(L) - 6; x += 12 + r() * 5) {
      if (Math.abs(x - L.centre.ns.x) < ROAD + 3) continue;
      [b.z0 + 4.5, b.z1 - 4.5].forEach((z) =>
        K().tree(x, z + (r() - 0.5) * 3, 1.0 + r() * 0.3, "rain"),
      );
    }
  }

  /** The hedges of Pasir Ris: its south side and, beyond the road works, its east side. */
  function acrossTheBay(B, L) {
    const { zone: Z, shore: S } = L.pasir;
    const w = L.road.walk + 0.9;
    segment(B, { axis: "x", at: Z.z1 - 0.45 }, Z.x0, Z.x1);
    segment(B, { axis: "z", at: Z.x1 - 0.45 }, S.north, -w);
    segment(B, { axis: "z", at: Z.x1 - 0.45 }, w, Z.z1);
  }

  /** Dress the whole edge. */
  function build(B, ctx) {
    const L = ctx.L;
    const b = L.bounds;
    const at = (v, s) => v + s * (OUT / 2);
    const ex = exits(L);
    const g = (side, key) => ex.filter((e) => e.side === side).map((e) => e[key]);
    run(B, { axis: "x", at: at(b.z0, 1), a: b.x0, b: wallEnd(L), gaps: g("N", "x") });
    run(B, { axis: "x", at: at(b.z1, -1), a: b.x0, b: wallEnd(L), gaps: g("S", "x") });
    run(B, { axis: "z", at: at(b.x0, 1), a: b.z0, b: b.z1, gaps: g("W", "z") });
    ex.forEach((e) => roadBarrier(B, ctx, e));
    acrossTheBay(B, L);
    belt(L);
  }

  P.Edge = { build };
})((window.KQ = window.KQ || {}));
