/* ============================================================================
 * FILE: seats.js
 * PURPOSE: Finds the places a figure can really sit (hawker stools, park benches, the bus
 *          stop bench) from the world colliders, and hands them out to NPCs.
 * BUSINESS CONTEXT: AC-5 (NPCs sit and eat). Heights follow the world builders: table sets
 *   have four stools (top 0.60 m, 1.05 m from the centre), benches have a 0.50 m seat.
 * DEPENDENCIES: world.colliders (kind "table" | "bench" | "bus-bench"), world.heightAt,
 *   KQ.Figures.seatDrop (applied by the caller).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const STOOL_TOP = 0.6;
  const BENCH_TOP = 0.5;
  /** Seat edge in front of a seat's centre: a stool drum is 0.2 m across the top (0.23 hawker), a bench is 0.5 m deep. */
  const STOOL_FRONT = 0.22;
  const BENCH_FRONT = 0.25;
  /** Table top height (a table is drawn 0.86 m up with a 0.035 m thick top, world/trees.js). */
  const TABLE_TOP = 0.895;
  /** A hawker table is a disc this wide (world/trees.js): a seated person's knees must stay out of it. */
  const TABLE_R = 0.62;
  /** A stool's centre is this far from the table's centre (world/trees.js and hawker-dress.js draw it there). */
  const STOOL_R = 1.05;

  /** The middle point of a collider box. */
  function centre(c) {
    return { x: (c.minX + c.maxX) / 2, z: (c.minZ + c.maxZ) / 2 };
  }

  /** Four stool seats around a table, each facing the table. */
  function stools(c) {
    const m = centre(c);
    const out = [];
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const x = m.x + Math.cos(a) * STOOL_R;
      const z = m.z + Math.sin(a) * STOOL_R;
      out.push({
        x,
        z,
        y: STOOL_TOP, // the stool meshes sit at absolute heights (world/trees.js), not on the terrain
        heading: Math.atan2(m.x - x, m.z - z),
        front: STOOL_FRONT,
        table: { x: m.x, z: m.z, top: TABLE_TOP, r: TABLE_R },
      });
    }
    return out;
  }

  /** Two seats side by side on a bench, facing the given heading (`zc` overrides the slab's centre line). */
  function benchSeats(c, heading, top, zc) {
    const m = centre(c);
    return [-0.45, 0.45].map((dx) => ({
      x: m.x + dx,
      z: zc === undefined ? m.z : zc,
      y: top,
      heading,
      front: BENCH_FRONT,
    }));
  }

  /** All seats in the world: [{ x, z, y, heading, taken }]. */
  function build(world) {
    const seats = [];
    world.colliders.forEach(function (c, i) {
      if (c.kind === "table") seats.push(...stools(c));
      else if (c.kind === "bench") seats.push(...benchSeats(c, i % 2 ? 0 : Math.PI, BENCH_TOP));
      else if (c.kind === "bus-bench")
        seats.push(...benchSeats(c, Math.PI, BENCH_TOP, c.maxZ - 0.75)); // the slab is 0.5 m deep, 0.5 to 1.0 m in from the shelter's back
    });
    (world.seatSpots || []).forEach((s) => seats.push(Object.assign({}, s)));
    seats.forEach((s) => (s.taken = null));
    return seats;
  }

  /** Claim the free seat nearest to (x, z) within maxDist for `who`, or null. */
  function claim(seats, x, z, maxDist, who) {
    let best = null;
    seats.forEach(function (s) {
      if (s.taken && s.taken !== who) return;
      const d = U.dist(x, z, s.x, s.z);
      if (d <= maxDist && (!best || d < best.d)) best = { s, d };
    });
    if (!best) return null;
    best.s.taken = who;
    return best.s;
  }

  /** Free every seat held by someone. */
  function release(seats, who) {
    seats.forEach(function (s) {
      if (s.taken === who) s.taken = null;
    });
  }

  G.Seats = { build, claim, release };
})((window.KQ = window.KQ || {}));
