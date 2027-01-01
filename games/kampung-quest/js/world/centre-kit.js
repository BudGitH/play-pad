/* Kampung Quest — small building helpers shared by the town centre files (KQ.WorldParts.CentreKit):
   a lit sign, a collider, a bench, a planter, a lamp strip with its light pool, a wall with a doorway, and the
   list of extra trees. Everything goes into the shared Batch, so there are no extra draw calls. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const TREES = [];
  /** A sign whose lower edge is this high is walked under (between its posts). */
  const HEAD = 1.7;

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
    if (o.posts) signPosts(B, ctx, o);
  }

  /** Two thin posts from the ground to a free-standing sign's lower edge, just behind its two ends. */
  function signPosts(B, ctx, o) {
    const rot = o.rot || 0;
    const top = o.y - o.h / 2 + 0.05;
    [-1, 1].forEach((s) => {
      const x = o.x + s * (o.w / 2 - 0.1) * Math.cos(rot) - 0.05 * Math.sin(rot);
      const z = o.z - s * (o.w / 2 - 0.1) * Math.sin(rot) - 0.05 * Math.cos(rot);
      B.box("metal", x, top / 2, z, 0.07, top, 0.07, 0x5a6168, rot);
      if (top >= HEAD) col(ctx, x - 0.05, x + 0.05, z - 0.05, z + 0.05, "post");
    });
    if (top >= HEAD) return;
    // a low board cannot be walked under: solid from post to post
    const hx = (Math.abs(Math.cos(rot)) * o.w) / 2 + 0.05;
    const hz = (Math.abs(Math.sin(rot)) * o.w) / 2 + 0.05;
    col(ctx, o.x - hx, o.x + hx, o.z - hz, o.z + hz, "sign");
  }

  /** An emissive strip with a soft light pool (and a night halo) at ground (x, z), `y` up. */
  function lampStrip(B, ctx, x, y, z, sx, sz, s) {
    B.box("lamp", x, y, z, sx, 0.05, sz, 0xffffff);
    ctx.pools.push({ x, z, s: s || 0.7, y: y - 0.2, warm: true });
  }

  /** A slatted park bench (0.5 m high seat, solid for walkers). */
  function bench(B, ctx, x, z, rot) {
    const along = Math.abs(Math.sin(rot || 0)) < 0.5;
    const hx = along ? 0.95 : 0.3;
    const hz = along ? 0.3 : 0.95;
    P.Env.put(B, "bench_park", x, 0, z, rot || 0);
    col(ctx, x - hx, x + hx, z - hz, z + hz, "bench");
  }

  /** A stone planter of shrubs, ferns and flowers filling the rectangle; `flower` is the bloom colour. */
  function planter(B, ctx, x0, z0, x1, z1, flower) {
    const long = x1 - x0 >= z1 - z0;
    const [a, b] = long ? [x1 - x0, z1 - z0] : [z1 - z0, x1 - x0];
    P.Env.put(B, "planter_long", (x0 + x1) / 2, 0, (z0 + z1) / 2, long ? 0 : Math.PI / 2, {
      s: [a / 4.12, Math.min(1, 0.6 + b / 3), b / 1.5],
      c: { flower: flower || 0xe24f7a },
    });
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
