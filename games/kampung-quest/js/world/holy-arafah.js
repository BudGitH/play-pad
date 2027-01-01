/* ============================================================================
 * FILE: holy-arafah.js
 * PURPOSE: Muzdalifah and Arafah (KQ.WorldParts.HolyArafah), south along the Hajj road.
 *          Muzdalifah: open gravel ground on both sides, pebble heaps (one instanced mesh), sleeping
 *          mats, floodlights and a small mosque. Arafah: a plain with Jabal Rahmah (a rocky hill with
 *          a stair and a white marker), misting poles in rows, shade trees, rows of white tents, a
 *          Namirah-style mosque with two minarets, and a bus bay at the road's end.
 * BUSINESS CONTEXT: PLAY-018 M1. Dua at Arafah is a crowd spot (crowd-holy-spots.js).
 * DEPENDENCIES: holy-kit.js, holy-mina.js (tents), geo.js (rng).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  const ROAD_X = 315;

  /** Pale sandy-beige ground for Muzdalifah (both sides of the road) and the packed plain of Arafah (the warm dirt photo read orange). */
  function ground(c) {
    const B = c.B;
    [
      [204, 184, 299, 312, 0xe4dac0],
      [331, 184, 408, 312, 0xe4dac0],
      [192, 315, 299, 448, 0xe8dfc8],
      [331, 315, 408, 448, 0xe8dfc8],
    ].forEach((f) => B.aabb("limestone", f[0], 0.02, f[1], f[2], 0.07, f[3], f[4]));
  }

  /** Pebble heaps (the pilgrims gather pebbles here): small grey boulders as ONE instanced mesh. */
  function pebbles() {
    const r = P.rng(515);
    const out = [];
    for (let i = 0; i < 160; i += 1) {
      const west = i % 2 === 0;
      const x = west ? 208 + r() * 86 : 335 + r() * 70;
      const z = 188 + r() * 120;
      out.push({ x, z, s: 0.12 + r() * 0.22, ry: r() * 6 });
    }
    return out;
  }

  /** Sleeping mats in rows (flat coloured slabs) and floodlights on tall poles. */
  function muzdalifah(c) {
    const B = c.B;
    const cols = [0xdfe8f0, 0xe8e0c8, 0xc9dccf, 0xf1ece0];
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 10; j += 1) {
        const west = i < 3;
        const x = (west ? 222 : 346) + (i % 3) * 22;
        const z = 198 + j * 10;
        B.aabb("paint", x, 0.07, z, x + 1.1, 0.1, z + 2.1, cols[(i + j) % 4]);
      }
    }
    for (let x = 216; x < 300; x += 28)
      for (let z = 200; z < 310; z += 36) K().lamp(B, c, x, z, 12);
    for (let x = 344; x < 408; x += 28)
      for (let z = 200; z < 310; z += 36) K().lamp(B, c, x, z, 12);
    mashar(c, 260, 192);
  }

  /** The small mosque of Muzdalifah: a white hall with a green band, a dome, one minaret. */
  function mashar(c, x, z) {
    const B = c.B;
    B.aabb("whitePlaster", x - 12, 0, z - 8, x + 12, 7, z + 8, 0xf6f1e4);
    B.aabb("paint", x - 12.2, 5.2, z - 8.2, x + 12.2, 5.8, z + 8.2, 0x1f7a4d);
    K().dome(B, { key: "gold", x, y: 7, z, r: 4.5, k: 1, color: 0xe2bd62, bulge: 1.1 });
    K().minarets(B, [{ x: x + 15, z: z + 6, h: 26 }], c);
    K().solid(c.colliders, x - 12, z - 8, x + 12, z + 8, "mosque-wall");
  }

  /** Jabal Rahmah: the hill record, a stair up its south face and the white marker on top. */
  function jabal(c, hills) {
    const a = KQ.HOLY.hajj.arafah;
    hills.push({ x: a.x, z: a.z, w: 15, h: 13, seed: 2 });
    for (let i = 0; i < 14; i += 1) {
      c.B.aabb(
        "marble",
        a.x - 1.4,
        i * 0.55,
        a.z - 12.9 + i * 0.9,
        a.x + 1.4,
        i * 0.55 + 0.55,
        a.z - 12 + i * 0.9,
        0xe8e2d2,
      );
    }
    c.B.box("marble", a.x, 12.5, a.z, 1.6, 5, 1.6, 0xf6f2e6);
    c.B.box("marble", a.x, 15.3, a.z, 1.0, 0.6, 1.0, 0xe2bd62);
    K().solid(c.colliders, a.x - 7, a.z - 7, a.x + 7, a.z + 7, "rock");
    K().solid(c.colliders, a.x - 1.4, a.z - 12.9, a.x + 1.4, a.z - 7, "rock"); // the stair is to look at, not to climb
    c.B.aabb("tiles", a.x - 4, 0.02, a.z - 20, a.x + 4, 0.08, a.z - 12.5, 0xcfc6ae);
  }

  /** Misting poles: a pole with a nozzle ring, in rows across the plain (clear of the hill and the road). */
  function mist(c) {
    const a = KQ.HOLY.hajj.arafah;
    for (let x = 200; x < 408; x += 18) {
      for (let z = 322; z < 442; z += 20) {
        const nearRoad = Math.abs(x - ROAD_X) < 14;
        if (nearRoad || Math.hypot(x - a.x, z - a.z) < 30) continue;
        c.B.cyl("metal", x, 2, z, 0.06, 4, 6, 0xb8c0c6);
        c.B.cyl("metal", x, 4, z, 0.5, 0.1, 10, 0xaab4ba);
      }
    }
  }

  /** Shade trees (planted like palms; kept off the hill and the road). */
  function trees() {
    const r = P.rng(616);
    const a = KQ.HOLY.hajj.arafah;
    const out = [];
    for (let i = 0; i < 60; i += 1) {
      const x = 196 + r() * 208;
      const z = 320 + r() * 122;
      const ok = Math.abs(x - ROAD_X) > 14 && Math.hypot(x - a.x, z - a.z) > 34;
      if (ok) out.push({ x, z, s: 0.7 + r() * 0.35 });
    }
    return out;
  }

  /** The Namirah-style mosque: a long white hall with a wide forecourt, two minarets and a shallow dome. */
  function namirah(c) {
    const B = c.B;
    const x = 372;
    const z = 348;
    B.aabb("whitePlaster", x - 22, 0, z - 14, x + 22, 9, z + 14, 0xf6f1e4);
    B.aabb("paint", x - 22.2, 7, z - 14.2, x + 22.2, 7.6, z + 14.2, 0x1f7a4d);
    K().dome(B, { key: "gold", x, y: 9, z, r: 6, k: 0.9, color: 0xe2bd62, bulge: 1.05 });
    K().minarets(
      B,
      [
        { x: x - 26, z: z - 12, h: 34 },
        { x: x + 26, z: z - 12, h: 34 },
      ],
      c,
    );
    K().solid(c.colliders, x - 22, z - 14, x + 22, z + 14, "mosque-wall");
    B.aabb("marble", x - 30, 0.02, z - 30, x + 30, 0.1, z - 14.5, 0xe9e3d2);
  }

  /** Rows of white tents on the east side of the road (one block of the same tent as Mina's). */
  function tents(c) {
    const out = [];
    [346, 368, 390].forEach((x0) => {
      [375, 405].forEach((z0) => {
        for (let i = 0; i < 3; i += 1) {
          for (let j = 0; j < 4; j += 1) {
            out.push({ x: x0 + 2.5 + i * 5, y: 0, z: z0 + 2.5 + j * 5, ry: 0, color: 0xf6f2e6 });
          }
        }
        K().solid(c.colliders, x0, z0, x0 + 15, z0 + 20, "tent");
      });
    });
    return out;
  }

  /** The road's end: a turning bay with a shuttle stop. */
  function bay(c) {
    c.B.aabb("asphalt", ROAD_X - 12, 0, 432, ROAD_X + 12, 0.04, 448, 0xffffff);
    P.HolyMina.busStop(c, ROAD_X + 12.5, 436);
  }

  /** Build Muzdalifah and Arafah. Returns { hills, palms, pebbles, tents }. */
  function build(c, hills) {
    ground(c);
    muzdalifah(c);
    jabal(c, hills);
    mist(c);
    namirah(c);
    bay(c);
    return { palms: trees(), pebbles: pebbles(), tents: tents(c) };
  }

  /** Add the pebble heaps as one instanced mesh of small boulders. */
  function pebbleMesh(group, mats, list) {
    P.HolyRocks.boulders(group, mats, list);
  }

  P.HolyArafah = { build, pebbleMesh };
})((window.KQ = window.KQ || {}));
