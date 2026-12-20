/* Kampung Quest — the town centre's roads (KQ.WorldParts.CentreRoads): Jalan Pasar (the second N-S road, x = 150),
   its pavements, markings, zebra crossings and lamps, plus the zebra crossings over the E-W road east of the
   kampung and the street lamps along the E-W road's new stretch. The E-W road itself is roads.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});

  /** Asphalt, pavements, kerbs and lane lines of Jalan Pasar. */
  function carriageway(B, L) {
    const cx = L.centre.ns.x;
    const r = L.road.half;
    const w = L.road.walk;
    const k = L.road.kerb;
    const e = P.Roads.reach(L);
    B.aabb("asphalt", cx - r, -0.2, e.z0, cx + r, 0.012, e.z1, 0x707070);
    [-1, 1].forEach((s) => {
      const a = cx + (s < 0 ? -w : r);
      const b = cx + (s < 0 ? -r : w);
      B.aabb("paving", a, 0, e.z0, b, k, -w);
      B.aabb("paving", a, 0, w, b, k, e.z1);
      const k0 = cx + (s < 0 ? -r - 0.2 : r);
      B.aabb("concrete", k0, 0, e.z0, k0 + 0.2, k + 0.015, -w);
      B.aabb("concrete", k0, 0, w, k0 + 0.2, k + 0.015, e.z1);
      const yl = cx + s * (r - 0.25);
      B.aabb("marking", yl - 0.05, 0.015, e.z0, yl + 0.05, 0.025, -r, 0xe8b818);
      B.aabb("marking", yl - 0.05, 0.015, r, yl + 0.05, 0.025, e.z1, 0xe8b818);
    });
    for (let t = e.z0; t < e.z1; t += 6) {
      if (Math.abs(t) < r + 4 || L.centre.crossings.some((c) => c.cx && Math.abs(c.at - t) < 9))
        continue;
      B.box("marking", cx, 0.02, t + 1.5, 0.12, 0.01, 3, 0xf2f2ee);
    }
  }

  /** A zebra crossing over Jalan Pasar at z = c.at: stripes, two Belisha beacons. */
  function zebraNS(B, L, c) {
    const r = L.road.half;
    for (let s = -r + 0.35; s < r - 0.3; s += 1.0)
      B.box("marking", c.cx + s + 0.25, 0.022, c.at, 0.5, 0.01, 3.2, 0xf6f6f2);
    [-1, 1].forEach((side) => P.Roads.beacon(B, c.cx + side * (r + 0.9), c.at - 2.2));
  }

  /** Street lamps along Jalan Pasar's pavements (heads over the road) and along the E-W road east of the kampung. */
  function lamps(B, L, ctx) {
    const cx = L.centre.ns.x;
    const e = L.road.walk - 0.35;
    const b = L.bounds;
    const add = (x, z, ry) => {
      ctx.lamps.push(P.Roads.lamp(B, x, z, ry));
      P.collide(ctx.colliders, x - 0.2, x + 0.2, z - 0.2, z + 0.2, "lamp");
    };
    for (let t = b.z0 + 6; t <= b.z1 - 4; t += 16) {
      if (Math.abs(t) < 12 || L.centre.crossings.some((c) => c.cx && Math.abs(c.at - t) < 3))
        continue;
      [-1, 1].forEach((s) => add(cx + s * e, t + 8, s < 0 ? Math.PI / 2 : -Math.PI / 2));
    }
  }

  /** Everything road-shaped in the town centre. */
  function build(B, ctx) {
    const L = ctx.L;
    carriageway(B, L);
    L.centre.crossings.forEach((c) => {
      if (c.cx) zebraNS(B, L, c);
      else P.Roads.crossing(B, L, c);
    });
    lamps(B, L, ctx);
  }

  P.CentreRoads = { build };
})((window.KQ = window.KQ || {}));
