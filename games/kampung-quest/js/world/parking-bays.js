/* ============================================================================
 * FILE: parking-bays.js
 * PURPOSE: The kerbside parking bays of the two N-S roads (KQ.WorldParts.Bays): lay-bys cut into the pavement, with
 *          the kerb running round them and white bay lines, and the pavement and kerb between them.
 * BUSINESS CONTEXT: PLAY-032: the cars are real-sized (a BYD Seal is 4.7 m long and 1.9 m wide), so a car parked on
 *   the 3.5 m half road would stand in the way of the traffic. In its bay both traffic lanes stay free.
 * HOW IT FITS: LAYOUT.road.bay gives the size, LAYOUT.road.bays (and centre.ns.bays) the places along z;
 *   roads.js and centre-roads.js lay their N-S pavements with pavement(); game/traffic-routes.js parks cars there.
 * DEPENDENCIES: the shared Batch.
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicles-ground.spec.mjs tests/kampung-quest-vehicle-life.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const KERB_W = 0.2;

  /** The stretches of [z0, z1] that are not beside a bay, and the bays that lie in it. */
  function split(z0, z1, bays, half) {
    const inside = bays.filter((z) => z - half > z0 && z + half < z1).sort((a, b) => a - b);
    const plain = [];
    let at = z0;
    inside.forEach(function (z) {
      plain.push([at, z - half]);
      at = z + half;
    });
    plain.push([at, z1]);
    return { inside, plain };
  }

  /**
   * One side of an N-S road from z0 to z1: the pavement slab and its kerb, with the bays cut out of both.
   * @param {object} B the Batch @param {object} L LAYOUT
   * @param {{cx:number, side:number, z0:number, z1:number, bays:number[]}} o the road's middle, which side of it
   *   (-1 / 1), the stretch and the middles of the bays
   */
  function pavement(B, L, o) {
    const { half: r, walk: w, kerb: k, bay } = L.road;
    const { inside, plain } = split(o.z0, o.z1, o.bays, bay.half);
    /** A box between two distances from the road's middle, on this side. */
    const strip = function (mat, a, b, y0, y1, z0, z1, tint) {
      const [x0, x1] = o.side > 0 ? [o.cx + a, o.cx + b] : [o.cx - b, o.cx - a];
      B.aabb(mat, x0, y0, z0, x1, y1, z1, tint);
    };
    const deep = r + bay.depth;
    strip("paving", deep, w, 0, k, o.z0, o.z1);
    plain.forEach(function ([z0, z1]) {
      strip("paving", r, deep, 0, k, z0, z1);
      strip("concrete", r, r + KERB_W, 0, k + 0.015, z0, z1);
      strip("marking", r - 0.3, r - 0.2, 0.015, 0.025, z0, z1, 0xe8b818);
    });
    inside.forEach(function (z) {
      const [z0, z1] = [z - bay.half, z + bay.half];
      strip("asphalt", r, deep, -0.2, 0.012, z0, z1, 0x707070);
      strip("concrete", deep, deep + KERB_W, 0, k + 0.015, z0 - KERB_W, z1 + KERB_W);
      strip("concrete", r, deep, 0, k + 0.015, z0 - KERB_W, z0);
      strip("concrete", r, deep, 0, k + 0.015, z1, z1 + KERB_W);
      // the lot's white corners on the road side, as at a parallel lot
      strip("marking", bay.line, deep, 0.015, 0.025, z0, z0 + 0.1, 0xf2f2ee);
      strip("marking", bay.line, deep, 0.015, 0.025, z1 - 0.1, z1, 0xf2f2ee);
      strip("marking", bay.line, bay.line + 0.1, 0.015, 0.025, z0, z0 + 0.9, 0xf2f2ee);
      strip("marking", bay.line, bay.line + 0.1, 0.015, 0.025, z1 - 0.9, z1, 0xf2f2ee);
    });
  }

  P.Bays = { pavement };
})((window.KQ = window.KQ || {}));
