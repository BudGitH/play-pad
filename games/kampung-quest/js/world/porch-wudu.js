/* ============================================================================
 * FILE: porch-wudu.js
 * PURPOSE: A place to take wudu and to pray on the porch of the two mosques whose hall is a closed building, Masjid Gelam
 *          and Masjid Pasir Ris: a tap with a washing trough on each side of the door (men, women) and free floor between.
 * BUSINESS CONTEXT: features/kampung-quest-flock/requirements.md (AC-F10): every mosque in Singapore is a place to pray at.
 * HOW IT WORKS: a porch is { x, z: the middle of its wall, turn: the way out (0 = +Z, PI / 2 = +X), y: its floor, off: from
 *   the door to a tap }. `build` draws it, `list` gives the actions; both read the same numbers.
 * DEPENDENCIES: collide (parts.js). Used by gelam.js, pasir.js and world.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const SPOUT = 0.92; // m over the floor
  const DEEP = 0.5;
  const HALF = 0.42;
  const STAND = 0.98;

  const gelam = (G) => ({
    id: "gelam",
    x: G.mosque.x1 + 0.16,
    z: G.mosque.z,
    turn: Math.PI / 2,
    y: 0.55,
    off: 1.9,
    pray: 2.35,
  });
  const pasir = (L) => ({
    id: "pasir",
    x: L.mosque.x,
    z: L.mosque.z - 3.6,
    turn: 0,
    y: 0.3,
    off: 3.8,
    pray: 1.95,
  });

  /** A point of the porch: `along` the wall, `out` from it. */
  const at = (q, along, out) =>
    q.turn ? { x: q.x + out, z: q.z + along } : { x: q.x + along, z: q.z + out };

  /** A box on the porch from (a0, o0) to (a1, o1), y0..y1 over its floor. */
  function slab(B, q, key, a, o, y, colour) {
    const [p, r] = [at(q, a[0], o[0]), at(q, a[1], o[1])];
    const lo = [Math.min(p.x, r.x), q.y + y[0], Math.min(p.z, r.z)];
    B.aabb(key, ...lo, Math.max(p.x, r.x), q.y + y[1], Math.max(p.z, r.z), colour);
  }

  /** One tap with its tiled back wall, its trough and a cross handle; solid. */
  function basin(B, ctx, q, a, colour) {
    const side = [a - HALF, a + HALF];
    slab(B, q, "wallTile", side, [0, 0.05], [0, 1.45], 0xffffff);
    slab(B, q, "paint", side, [0, 0.07], [1.45, 1.53], colour);
    slab(B, q, "wallTile", side, [0.05, DEEP], [0, 0.3], 0xf2f6f6);
    slab(B, q, "dark", [side[0] + 0.05, side[1] - 0.05], [0.1, DEEP - 0.06], [0.3, 0.32], 0x6a7a80);
    slab(B, q, "plastic", side, [DEEP - 0.06, DEEP], [0.3, 0.44], 0xeef2f4);
    side.forEach((x) =>
      slab(
        B,
        q,
        "plastic",
        x < a ? [x, x + 0.05] : [x - 0.05, x],
        [0.05, DEEP],
        [0.3, 0.44],
        0xeef2f4,
      ),
    );
    slab(B, q, "metal", [a - 0.05, a + 0.05], [0.05, 0.08], [SPOUT + 0.02, SPOUT + 0.12], 0xd5dbe0);
    slab(
      B,
      q,
      "metal",
      [a - 0.022, a + 0.022],
      [0.08, 0.3],
      [SPOUT + 0.05, SPOUT + 0.095],
      0xd5dbe0,
    );
    slab(B, q, "metal", [a - 0.022, a + 0.022], [0.255, 0.3], [SPOUT, SPOUT + 0.05], 0xd5dbe0);
    slab(B, q, "metal", [a - 0.06, a + 0.06], [0.15, 0.18], [SPOUT + 0.12, SPOUT + 0.14], 0xd5dbe0);
    const [p, r] = [at(q, side[0], 0), at(q, side[1], DEEP)];
    P.collide(
      ctx.colliders,
      Math.min(p.x, r.x),
      Math.max(p.x, r.x),
      Math.min(p.z, r.z),
      Math.max(p.z, r.z),
      "prop",
    );
  }

  /** Both taps of a porch. Men to the left as one comes in at the kampung's own side: green; women: purple. */
  function build(B, ctx, q) {
    basin(B, ctx, q, -q.off, 0x1f6f4a);
    basin(B, ctx, q, q.off, 0x7a3f74);
  }

  /** The actions of one porch: its two taps and its prayer spot. */
  function spots(q) {
    const poi = "masjid_" + q.id;
    const tap = (id, a, side) => {
      const s = at(q, a, 0.278);
      const water = { side, heading: q.turn + Math.PI, spout: { x: s.x, y: q.y + SPOUT, z: s.z } };
      return Object.assign({ id, poi, water }, at(q, a, STAND));
    };
    return [
      tap("wudu_tap_" + q.id, -q.off, "men"),
      tap("wudu_tap_w_" + q.id, q.off, "women"),
      Object.assign({ id: "prayer_spot_" + q.id, poi }, at(q, 0, q.pray)),
    ];
  }

  P.PorchWudu = {
    gelam,
    pasir,
    build,
    list: (L) => [gelam(L.gelam), pasir(L.pasir)].flatMap(spots),
  };
})((window.KQ = window.KQ || {}));
