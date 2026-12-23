/* ============================================================================
 * FILE: bus-park.js
 * PURPOSE: The bus park beside the E-W road, between the kampung and the town centre (KQ.WorldParts.BusPark): an
 *          asphalt lot behind the pavement with a painted bus lot, a lowered kerb to drive out over, a boarding
 *          pavement on the door side and a sign. One articulated bus stands here for the hero to drive.
 * BUSINESS CONTEXT: PLAY-032 ("the character should be able to drive into the vehicles itself"): an 11 m bus needs a
 *   place of its own where it is in nobody's way, and an easy way out on to the road.
 * HOW IT FITS: LAYOUT.centre.busPark is the plan; centre.js calls build(); roads.js keeps its lamps out of the lot;
 *   game/vehicle-spots.js parks the bus at `busPark.bus`.
 * DEPENDENCIES: the shared Batch, the sign atlas.
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicles-ground.spec.mjs tests/kampung-quest-vehicle-models.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const WHITE = 0xf2f2ee;

  /** The painted lot: a white outline round the parked bus. */
  function lot(B, bus, y) {
    const [hx, hz] = [6, 1.6];
    const line = (x0, z0, x1, z1) => B.aabb("marking", x0, y, z0, x1, y + 0.01, z1, WHITE);
    line(bus.x - hx, bus.z - hz, bus.x + hx, bus.z - hz + 0.1);
    line(bus.x - hx, bus.z + hz - 0.1, bus.x + hx, bus.z + hz);
    line(bus.x + hx - 0.1, bus.z - hz, bus.x + hx, bus.z + hz);
  }

  /** The sign on its post. */
  function sign(B, ctx, x, z) {
    B.cyl("paint", x, 1.4, z, 0.05, 2.8, 8, 0x3d4a55);
    const uv = ctx.atlas.sign({
      w: 1.6,
      h: 0.9,
      text: "BUS PARK",
      sub: "Tempat letak bas",
      bg: "#1f6f43",
    });
    B.plane("sign", x, 2.45, z - 0.06, 1.0, 0.56, Math.PI, uv);
    B.plane("sign", x, 2.45, z + 0.06, 1.0, 0.56, 0, uv);
    P.collide(ctx.colliders, x - 0.12, x + 0.12, z - 0.12, z + 0.12, "bus-pole");
  }

  /** Lay the bus park out. */
  function build(B, ctx) {
    const { half, walk, kerb } = ctx.L.road;
    const p = ctx.L.centre.busPark;
    B.aabb("asphalt", p.x0, 0, walk, p.x1, kerb, p.z1, 0xa8a8a8);
    B.aabb("asphalt", p.out[0], 0, half, p.out[1], kerb + 0.02, walk, 0xa8a8a8); // the way out, over the pavement
    B.aabb("paving", p.x0, 0, p.z1, p.x1, kerb, p.back, 0xe9e4dc);
    lot(B, p.bus, kerb + 0.003);
    sign(B, ctx, p.x0 + 0.6, p.back - 0.4);
  }

  P.BusPark = { build };
})((window.KQ = window.KQ || {}));
