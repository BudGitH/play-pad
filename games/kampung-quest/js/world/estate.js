/* ============================================================================
 * FILE: estate.js
 * PURPOSE: Estate furniture (KQ.WorldParts.Estate): a fitness corner on rubber flooring by block C, a railed monsoon
 *          drain along the west edge of the town (broken by the road culvert) and the bicycle rack in front of
 *          block A (the parked bicycles are vehicles; the rack's loops are solid, thin enough to stand between
 *          them). Batched with existing materials.
 * BUSINESS CONTEXT: the playability round's Singapore realism pass (features/kampung-quest-playability/requirements.md, AC-P20 and the cross-cutting Singapore dressing in test-plan.md; reference sheet
 *   features/kampung-quest-playability/sg-reference.md).
 * DEPENDENCIES: KQ.WorldParts (the shared batch and materials).
 * HOW TO TEST: npx playwright test tests/kampung-quest-ac.spec.mjs.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const FIT = { x0: 38.6, x1: 45.4, z0: 38.4, z1: 42.6 };
  const DRAIN = {
    x0: -70.4,
    x1: -67.8,
    runs: [
      [-66, -7.5],
      [7.5, 66],
    ],
  };

  /** Fitness corner: a rubber pad with four public machines (green_set.py), each a collider. */
  function fitness(B, ctx) {
    const F = FIT;
    B.aabb("rubber", F.x0, 0, F.z0, F.x1, 0.16, F.z1, 0x3f9ad0);
    B.aabb("rubber", F.x0 + 0.3, 0, F.z0 + 0.3, F.x0 + 2.6, 0.165, F.z1 - 0.3, 0x5fbf6a);
    const z = (F.z0 + F.z1) / 2;
    [
      ["fit_walker", F.x0 + 1.2],
      ["fit_bike", F.x0 + 2.9],
      ["fit_waist", F.x0 + 4.4],
      ["fit_bike", F.x0 + 5.8],
    ].forEach(([name, x]) => {
      const b = P.Env.put(B, name, x, 0.16, z, 0);
      P.collide(ctx.colliders, x + b.x0, x + b.x1, z + b.z0, z + b.z1, "fitness");
    });
  }

  /** Open concrete monsoon drain with low walls, water and a railing each side. */
  function drain(B, ctx) {
    const D = DRAIN;
    DRAIN.runs.forEach(([z0, z1]) => {
      const zm = (z0 + z1) / 2;
      const len = z1 - z0;
      B.aabb("paving", D.x0, 0, z0, D.x0 + 0.25, 0.3, z1, 0xd9d6cf);
      B.aabb("paving", D.x1 - 0.25, 0, z0, D.x1, 0.3, z1, 0xd9d6cf);
      B.decal("dark", (D.x0 + D.x1) / 2, 0.04, zm, D.x1 - D.x0 - 0.5, len, 0, 0x5d8f9a);
      [D.x0 + 0.12, D.x1 - 0.12].forEach((x) =>
        B.plane("railing", x, 0.85, zm, len, 1.1, Math.PI / 2, null, 0x8d949a),
      );
      P.collide(ctx.colliders, D.x0 - 0.1, D.x1 + 0.1, z0, z1, "drain");
    });
  }

  /** Inverted-U loops between the parked bicycles in front of block A. */
  function bikeRack(B, ctx) {
    [-31.6, -30.4, -29.2, -28.0].forEach((x) => {
      [11.0, 11.7].forEach((z) => B.box("metal", x, 0.425, z, 0.05, 0.85, 0.05, 0xb8bec4));
      B.box("metal", x, 0.85, 11.35, 0.05, 0.05, 0.75, 0xb8bec4);
      P.collide(ctx.colliders, x - 0.03, x + 0.03, 10.97, 11.73, "rail");
    });
  }

  /** Build the estate furniture into the batch. */
  function build(B, ctx) {
    fitness(B, ctx);
    drain(B, ctx);
    bikeRack(B, ctx);
  }

  P.Estate = { build, FIT, DRAIN };
})((window.KQ = window.KQ || {}));
