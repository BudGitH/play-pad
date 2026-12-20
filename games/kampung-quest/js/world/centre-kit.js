/* Kampung Quest — small building helpers shared by the town centre files (KQ.WorldParts.CentreKit):
   a lit sign, a collider, a bench, a planter, a lamp strip with its light pool, a wall with a doorway, and the
   list of extra trees. Everything goes into the shared Batch, so there are no extra draw calls. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const TREES = [];

  /** Add a collider box. */
  const col = (ctx, x0, x1, z0, z1, kind) => P.collide(ctx.colliders, x0, x1, z0, z1, kind);

  /** A lit signboard plane (atlas sign) of w x h metres centred at (x, y, z), facing `rot` (0 = +Z, PI = -Z). */
  function sign(B, ctx, o) {
    const uv = ctx.atlas2.sign({
      ppm: 72,
      w: o.w,
      h: o.h,
      text: o.text,
      sub: o.sub,
      bg: o.bg || "#2a63b0",
      bg2: o.bg2 || o.bg || "#1d4a88",
      fg: o.fg,
    });
    B.plane("csign", o.x, o.y, o.z, o.w, o.h, o.rot || 0, uv);
    if (o.posts) signPosts(B, o);
  }

  /** Two thin posts from the ground to a free-standing sign's lower edge, just behind its two ends. */
  function signPosts(B, o) {
    const rot = o.rot || 0;
    const top = o.y - o.h / 2 + 0.05;
    [-1, 1].forEach((s) => {
      const x = o.x + s * (o.w / 2 - 0.1) * Math.cos(rot) - 0.05 * Math.sin(rot);
      const z = o.z - s * (o.w / 2 - 0.1) * Math.sin(rot) - 0.05 * Math.cos(rot);
      B.box("metal", x, top / 2, z, 0.07, top, 0.07, 0x5a6168, rot);
    });
  }

  /** An emissive strip with a soft light pool (and a night halo) at ground (x, z), `y` up. */
  function lampStrip(B, ctx, x, y, z, sx, sz, s) {
    B.box("lamp", x, y, z, sx, 0.05, sz, 0xffffff);
    ctx.pools.push({ x, z, s: s || 0.7, y: y - 0.2, warm: true });
  }

  /** A wooden park bench (0.5 m high seat, solid for walkers). */
  function bench(B, ctx, x, z, rot) {
    const along = Math.abs(Math.sin(rot || 0)) < 0.5;
    const hx = along ? 0.9 : 0.25;
    const hz = along ? 0.25 : 0.9;
    B.box("wood", x, 0.46, z, hx * 2, 0.08, hz * 2, 0xa0714a);
    B.box(
      "concrete",
      x - (along ? 0.7 : 0),
      0.22,
      z - (along ? 0 : 0.7),
      0.16,
      0.44,
      0.16,
      0xbab6ae,
    );
    B.box(
      "concrete",
      x + (along ? 0.7 : 0),
      0.22,
      z + (along ? 0 : 0.7),
      0.16,
      0.44,
      0.16,
      0xbab6ae,
    );
    col(ctx, x - hx - 0.05, x + hx + 0.05, z - hz - 0.05, z + hz + 0.05, "bench");
  }

  /** A raised planter with a hedge top. */
  function planter(B, ctx, x0, z0, x1, z1) {
    B.aabb("concrete", x0, 0, z0, x1, 0.55, z1, 0xd2cec4);
    B.aabb("hedge", x0 + 0.1, 0.5, z0 + 0.1, x1 - 0.1, 0.95, z1 - 0.1, 0xffffff);
    col(ctx, x0, x1, z0, z1, "planter");
  }

  /** A wall along x (z fixed) or along z (x fixed) from a to b, thick t, height h, with a gap [g0, g1] left open. */
  function wall(B, ctx, o) {
    const segs = o.gap
      ? [
          [o.a, o.gap[0]],
          [o.gap[1], o.b],
        ]
      : [[o.a, o.b]];
    segs.forEach(([s0, s1]) => {
      if (s1 - s0 < 0.05) return;
      if (o.axis === "x") {
        B.aabb(o.mat || "plaster", s0, 0, o.at - o.t / 2, s1, o.h, o.at + o.t / 2, o.color);
        col(ctx, s0, s1, o.at - o.t / 2 - 0.1, o.at + o.t / 2 + 0.1, o.kind || "shop-wall");
      } else {
        B.aabb(o.mat || "plaster", o.at - o.t / 2, 0, s0, o.at + o.t / 2, o.h, s1, o.color);
        col(ctx, o.at - o.t / 2 - 0.1, o.at + o.t / 2 + 0.1, s0, s1, o.kind || "shop-wall");
      }
    });
  }

  /** Plant a tree (the instanced trees are built once from this list: Town.treeList). */
  function tree(x, z, s, kind) {
    TREES.push({ x, z, s: s || 1, kind: kind || "rain" });
  }

  P.CentreKit = { col, sign, lampStrip, bench, planter, wall, tree, TREES };
})((window.KQ = window.KQ || {}));
