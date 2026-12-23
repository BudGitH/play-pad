/* Kampung Quest — street furniture and play (KQ.WorldParts.Props): playground on soft rubber
   flooring, covered linkways, bus stop shelter and recycling bins. (Parked cars, bicycles and
   scooters are the drivable vehicles in game/vehicles.js, not static decor.) */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const col = (c, x0, x1, z0, z1, kind) => c.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, kind });

  /** Playground: colour-zoned rubber floor, tower + slide, swings, spring riders, see-saw. */
  function playground(B, pg, ctx) {
    B.aabb("concrete", pg.x0 - 0.3, 0, pg.z0 - 0.3, pg.x1 + 0.3, 0.16, pg.z1 + 0.3, 0xd6d2c8);
    B.aabb("rubber", pg.x0, 0, pg.z0, pg.x1, 0.17, pg.z1, 0x5aa04a);
    B.aabb("rubber", pg.x0 + 1, 0, pg.z0 + 1, pg.x0 + 8, 0.175, pg.z0 + 8, 0x3f86c8);
    B.aabb("rubber", pg.x1 - 7, 0, pg.z1 - 6, pg.x1 - 1, 0.175, pg.z1 - 1, 0xe8892f);
    tower(B, pg.x0 + 4.5, pg.z0 + 4.5, ctx);
    swings(B, pg.x1 - 4, pg.z1 - 3.5, ctx);
    [
      [pg.x1 - 4, pg.z0 + 3, 0xe8432f],
      [pg.x1 - 2, pg.z0 + 4.5, 0xf2c230],
    ].forEach(([x, z, c]) => {
      B.geo(
        "metal",
        P.cached("spring", () => new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8)),
        P.compose(x, 0.42, z, 0, 1, 1, 1),
        0x8a8f94,
      );
      B.geo(
        "plastic",
        P.cached("rider", () => new THREE.SphereGeometry(0.35, 16, 10)),
        P.compose(x, 0.85, z, 0, 1.4, 0.8, 0.8),
        c,
      );
      B.box("plastic", x + 0.42, 1.05, z, 0.24, 0.3, 0.22, c);
    });
    B.box("plastic", pg.x0 + 4, 0.55, pg.z1 - 3, 3.4, 0.1, 0.32, 0xe8432f, [0, 0, 0.12]);
    B.box("metal", pg.x0 + 4, 0.3, pg.z1 - 3, 0.3, 0.45, 0.3, 0x8a8f94);
    col(ctx.colliders, pg.x0 + 2.2, pg.x0 + 5.8, pg.z1 - 3.4, pg.z1 - 2.6, "seesaw");
  }
  /** Playground tower: four posts, a platform and a pyramid roof, with its collider. */
  function tower(B, x, z, ctx) {
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([dx, dz]) => B.cyl("metal", x + dx, 1.5, z + dz, 0.08, 3.0, 10, 0xf2c230));
    B.box("plastic", x, 1.4, z, 2.2, 0.12, 2.2, 0x3f86c8);
    B.geo(
      "plastic",
      P.cached("roofcone", () => new THREE.ConeGeometry(1.7, 1.0, 4)),
      P.compose(x, 3.4, z, Math.PI / 4, 1, 1, 1),
      0xe8432f,
    );
    B.box("plastic", x + 2.3, 0.78, z, 3.0, 0.08, 0.8, 0x2fa05a, [0, 0, -0.45]);
    [-0.42, 0.42].forEach((dz) =>
      B.box("plastic", x + 2.3, 0.95, z + dz, 3.0, 0.22, 0.06, 0x23824a, [0, 0, -0.45]),
    );
    for (let i = 0; i < 5; i++)
      B.box("metal", x, 0.3 + i * 0.27, z - 1.25, 0.8, 0.05, 0.05, 0xf2c230);
    [-0.4, 0.4].forEach((dx) => {
      B.box("metal", x + dx, 0.79, z - 1.25, 0.05, 1.24, 0.05, 0xf2c230); // the ladder's side rails, ground to platform
      B.box("metal", x + dx, 1.4, z - 1.17, 0.05, 0.05, 0.14, 0xf2c230); // and the bridge to the platform edge
    });
    col(ctx.colliders, x - 1.2, x + 3.6, z - 1.3, z + 1.2, "tower");
  }
  /** A swing set: two A-frames, a beam, two seats on chains, with its collider. */
  function swings(B, x, z, ctx) {
    [-1.6, 1.6].forEach((dx) => {
      // A-frame legs: feet 0.9 m apart on the ground, meeting at the beam (leaning 0.383 rad each way)
      B.box("metal", x + dx, 1.285, z - 0.45, 0.08, 2.4, 0.08, 0xe8432f, [0.383, 0, 0]);
      B.box("metal", x + dx, 1.285, z + 0.45, 0.08, 2.4, 0.08, 0xe8432f, [-0.383, 0, 0]);
    });
    B.box("metal", x, 2.4, z, 3.4, 0.1, 0.1, 0xe8432f);
    [-0.7, 0.7].forEach((dx) => {
      [-0.2, 0.2].forEach((ox) => B.box("metal", x + dx + ox, 1.6, z, 0.02, 1.6, 0.02, 0x9aa0a6));
      B.box("plastic", x + dx, 0.78, z, 0.5, 0.05, 0.22, 0x2b2b2b);
    });
    col(ctx.colliders, x - 1.8, x + 1.8, z - 0.9, z + 0.9, "swings");
  }

  /** Covered linkway: modelled bays of about 4 m, each with a pair of posts (colliders) and a vaulted roof. */
  function linkway(B, lw, ctx) {
    const alongZ = lw.z1 - lw.z0 > lw.x1 - lw.x0;
    const [len, wide] = alongZ ? [lw.z1 - lw.z0, lw.x1 - lw.x0] : [lw.x1 - lw.x0, lw.z1 - lw.z0];
    B.aabb("paving", lw.x0, 0, lw.z0, lw.x1, 0.12, lw.z1, 0xf0ece6);
    const n = Math.max(1, Math.round(len / 4));
    const kx = (wide + 0.3) / 6.2;
    const post = 2.72 * kx;
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * len) / n;
      const x = alongZ ? (lw.x0 + lw.x1) / 2 : lw.x0 + t;
      const z = alongZ ? lw.z0 + t : (lw.z0 + lw.z1) / 2;
      P.Env.put(B, "linkway_bay", x, 0, z, alongZ ? Math.PI / 2 : 0, { s: [len / n / 4, 1, kx] });
      [-post, post].forEach((o) => {
        const px = alongZ ? x + o : x;
        const pz = alongZ ? z : z + o;
        col(ctx.colliders, px - 0.16, px + 0.16, pz - 0.16, pz + 0.16, "linkway-post");
      });
      if (i % 2 === 0) ctx.pools.push({ x, z, s: 0.55, y: 2.7 });
    }
  }

  /**
   * Bus stop: the modelled shelter with its bench, the information panel and the pole with its flag. The back stands
   * at z1 on the road's south side (`side` "S", the default) and at z0 on its north side.
   */
  function busStop(B, bs, ctx) {
    const s = bs.side === "N" ? -1 : 1;
    const mx = (bs.x0 + bs.x1) / 2;
    const back = s > 0 ? bs.z1 : bs.z0;
    const rot = s > 0 ? Math.PI : 0;
    B.aabb("paving", bs.x0 - 2, 0, bs.z0 - 0.5, bs.x1 + 2, 0.12, bs.z1 + 0.5, 0xe9e4dc);
    P.Env.put(B, "bus_shelter", mx, 0, back - s * 1.15, rot);
    const near = back - s * 1.0;
    const far = back - s * 0.5;
    const [b0, b1] = [Math.min(near, far), Math.max(near, far)];
    B.aabb("wood", bs.x0 + 1, 0.42, b0, bs.x1 - 1, 0.5, b1, 0xa0714a);
    [bs.x0 + 1.4, mx, bs.x1 - 1.4].forEach((x) =>
      B.aabb("metal", x - 0.05, 0.12, b0 + 0.06, x + 0.05, 0.42, b1 - 0.06, 0x9aa0a6),
    );
    ctx.pools.push({ x: mx, z: (bs.z0 + bs.z1) / 2, s: 0.7, y: 2.7 });
    col(
      ctx.colliders,
      bs.x0,
      bs.x1,
      Math.min(back, near) - 0.02,
      Math.max(back, near) + 0.02,
      s > 0 ? "bus-bench" : "bus-bench-n",
    );
    const px = s > 0 ? bs.x0 - 1 : bs.x1 + 1;
    const pz = s > 0 ? bs.z0 + 0.1 : bs.z1 - 0.1;
    P.Env.put(B, "bus_pole", px, 0.12, pz, (-s * Math.PI) / 2);
    col(ctx.colliders, px - 0.12, px + 0.12, pz - 0.12, pz + 0.12, "bus-pole");
  }

  /** Recycling point: three blue bins with lids and labels. */
  function recycling(B, r, ctx) {
    B.aabb("concrete", r.x - 2.4, 0, r.z - 1.1, r.x + 2.4, 0.13, r.z + 0.9, 0xd8d4cc);
    const uv = ctx.atlas.sign({
      w: 1.1,
      h: 0.5,
      text: "RECYCLE",
      sub: "Kitar semula",
      bg: "#1f5fa8",
    });
    [-1.4, 0, 1.4].forEach((dx) => {
      B.aabb("plastic", r.x + dx - 0.6, 0.13, r.z - 0.9, r.x + dx + 0.6, 1.35, r.z + 0.1, 0x2a6fc4);
      B.aabb(
        "plastic",
        r.x + dx - 0.63,
        1.35,
        r.z - 0.93,
        r.x + dx + 0.63,
        1.45,
        r.z + 0.13,
        0x1d4f92,
      );
      B.aabb("dark", r.x + dx - 0.3, 1.0, r.z + 0.1, r.x + dx + 0.3, 1.12, r.z + 0.12, 0x10161c);
      B.plane("decal", r.x + dx, 0.7, r.z + 0.115, 1.0, 0.45, 0, uv);
    });
    col(ctx.colliders, r.x - 2.1, r.x + 2.1, r.z - 1.0, r.z + 0.2, "bins");
    return { x: r.x, z: r.z + 1.0, facing: Math.PI };
  }

  P.Props = { playground, linkway, busStop, recycling };
})((window.KQ = window.KQ || {}));
