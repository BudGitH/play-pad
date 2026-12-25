/* Kampung Quest — the ground of Pasir Ris (KQ.WorldParts.PasirShore), PLAY-036: the grass, the canal through it, the
   beach along the north with its sand running down into the sea, the coconut palms and the fishing jetty. The sea itself is the bay's plane of water (gelam-bay.js). The plan is layout-pasir.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const DEEP = 2; // how far down the sand goes where it ends, under the water
  const PI = Math.PI;
  const WEST = 474; // the quay on the bay
  const [EAST, SOUTH] = [1240, 480]; // the land goes on behind the hedges

  /** A flat or sloping piece of sand from corners [x, y, z] in turn (seen from above, counter-clockwise). */
  function sand(B, a, b, c, d) {
    const g = new THREE.BufferGeometry();
    const at = [a, b, c, a, c, d].flat();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    B.geo("sand", g, P.compose(0, 0, 0, 0, 1, 1, 1), 0xf6e6c4);
    g.dispose();
  }

  /** The level beach, and the slope that takes it under water; both leave the canal's mouth free. */
  function beach(B, L) {
    const { shore: S, edge: E, slope: w, canal: C } = L.pasir;
    const top = 0.012;
    [
      [WEST, C.x0],
      [C.x1, EAST],
    ].forEach(([x0, x1]) => {
      sand(B, [x0, top, S.north], [x1, top, S.north], [x1, top, E.north], [x0, top, E.north]);
      sand(B, [x0, top, E.north], [x1, top, E.north], [x1, -DEEP, E.north - w], [x0, -DEEP, E.north - w]);
    }); // prettier-ignore
  }

  /** The canal: its two walls down into the water, a rail along each bank between the bridges, a wall for walkers. */
  function canal(B, ctx, L) {
    const { canal: C, edge: E, shore: S } = L.pasir;
    const w = L.road.walk;
    [
      [C.x0, -1],
      [C.x1, 1],
    ].forEach(([x, s]) => {
      B.aabb("concrete", Math.min(x, x + s * 0.6), -2, E.north - 6, Math.max(x, x + s * 0.6), 0.06, SOUTH, 0xc4beb2); // prettier-ignore
      [
        [E.north - 6, C.foot - 1.7],
        [C.foot + 1.7, -106 - w],
        [-106 + w, -w],
        [w, L.pasir.zone.z1],
      ].forEach(([a, b]) => {
        K().col(ctx, x - 0.6, x + 0.6, a, b, "rail");
        rail(B, ctx, { axis: "z", at: x + s * 0.35, a: Math.max(a, S.north - 4), b });
      });
    });
  }

  /** A low steel railing that also stops walkers. o: { axis (of its run), at, a, b, tint }. */
  function rail(B, ctx, { axis, at, a, b, tint }) {
    const c = tint || 0x8fa3a0;
    const n = Math.max(1, Math.round((b - a) / 3));
    const box = (a0, a1, y0, y1, w) =>
      axis === "x"
        ? B.aabb("metal", a0, y0, at - w, a1, y1, at + w, c)
        : B.aabb("metal", at - w, y0, a0, at + w, y1, a1, c);
    for (let i = 0; i <= n; i += 1) {
      const t = a + ((b - a) * i) / n;
      box(t - 0.03, t + 0.03, 0, 1, 0.03);
    }
    [0.55, 0.98].forEach((y) => box(a, b, y, y + 0.05, 0.025));
    if (axis === "x") K().col(ctx, a, b, at - 0.1, at + 0.1, "rail");
    else K().col(ctx, at - 0.1, at + 0.1, a, b, "rail");
  }

  /** Coconut palms on the sand: [x, z, turn, scale]. */
  const PALMS = [
    [488, -254, 0.2, 1], [503, -256, 1.9, 0.9], [521, -253.5, 3.6, 1.05], [540, -256, 5.1, 0.92], [566, -254, 0.9, 1],
    [588, -256, 2.7, 1.08], [612, -254, 4.2, 0.95], [634, -256, 0.4, 1], [668, -254, 2.1, 0.9], [682, -256, 3.3, 1.05],
    [704, -254, 1.2, 1], [722, -256, 4.6, 0.92], [741, -254, 2.4, 1.06], [762, -256, 0.7, 0.95], [788, -254, 3.9, 1],
    [812, -256, 5.4, 0.9], [838, -254, 1.6, 1.05], [864, -256, 0.3, 1],
  ]; // prettier-ignore

  /** Palms, their trunks solid. */
  function palms(B, ctx) {
    PALMS.forEach(([x, z, rot, s]) => {
      P.Env.put(B, "pr_palm", x, 0, z, rot, { s });
      K().col(ctx, x - 0.25, x + 0.25, z - 0.25, z + 0.25, "plant");
    });
  }

  const JETTY = { top: 0.9, half: 1.5, n: 5 }; // spans of 4 m

  /** The way up onto the jetty from the sand. */
  function jettySteps(B, J) {
    const steps = 5;
    for (let i = 0; i < steps; i += 1) {
      const [b, y] = [J.z + 1.75 - i * 0.35, (JETTY.top * (i + 1)) / (steps + 1)];
      B.aabb("wood", J.x - 1.1, 0, b - 0.36, J.x + 1.1, y, b, 0xb98a55);
      B.floors.push({ minX: J.x - 1.1, maxX: J.x + 1.1, minZ: b - 0.35, maxZ: b, y });
    }
  }

  /** The fishing jetty: spans out over the water to the north, with a railing one leans on. */
  function jetty(B, ctx, L) {
    const J = L.pasir.jetty;
    const { top, half, n } = JETTY;
    const end = J.z - n * 4;
    for (let i = 0; i < n; i += 1) P.Env.put(B, "pr_jetty", J.x, 0, J.z - 2 - i * 4, PI / 2);
    for (let z = J.z - 5; z > end; z -= 2)
      [-1.32, 1.32].forEach((d) => B.cyl("wood", J.x + d, -1.2, z, 0.14, 2.4, 8, 0x6a4a2e)); // the piles go on under water
    jettySteps(B, J);
    B.floors.push({ minX: J.x - half, maxX: J.x + half, minZ: end, maxZ: J.z, y: top });
    [-1, 1].forEach((s) => {
      const x = J.x + s * (half - 0.06);
      for (let i = 0; i <= n * 2; i += 1)
        B.aabb("wood", x - 0.05, top, J.z - i * 2 - 0.05, x + 0.05, top + 1, J.z - i * 2 + 0.05, 0xa87a4a); // prettier-ignore
      [0.5, 0.95].forEach((y) =>
        B.aabb("wood", x - 0.04, top + y, end, x + 0.04, top + y + 0.09, J.z, 0xb98a55),
      );
      K().col(ctx, x - 0.15, x + 0.15, end, J.z, "rail");
      K().col(ctx, J.x + s * 1.2 - 0.1, J.x + s * 1.2 + 0.1, J.z, J.z + 1.8, "rail");
    });
    [0.5, 0.95].forEach((y) =>
      B.aabb("wood", J.x - half, top + y, end, J.x + half, top + y + 0.09, end + 0.1, 0xb98a55),
    );
    K().col(ctx, J.x - half, J.x + half, end - 0.1, end + 0.25, "rail");
  }

  /** Where the sand meets the water nobody walks on: open at the jetty. */
  function waterline(ctx, L) {
    const { edge: E, zone: Z, jetty: J } = L.pasir;
    const z = E.north - 0.6;
    K().col(ctx, Z.x0, J.x - 1.4, z - 1, z, "edge");
    K().col(ctx, J.x + 1.4, Z.x1, z - 1, z, "edge");
  }

  /** Lay the ground and dress the beach. */
  function build(B, ctx) {
    const L = ctx.L;
    const { shore: S, canal: C } = L.pasir;
    B.aabb("grass", WEST, -2, S.north, C.x0, 0, SOUTH);
    B.aabb("grass", C.x1, -2, S.north, EAST, 0, SOUTH);
    beach(B, L);
    canal(B, ctx, L);
    palms(B, ctx);
    jetty(B, ctx, L);
    waterline(ctx, L);
  }

  P.PasirShore = { build, rail };
})((window.KQ = window.KQ || {}));
