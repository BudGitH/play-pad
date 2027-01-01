/* ============================================================================
 * FILE: holy-hajj.js
 * PURPOSE: The shape of Makkah's play area (KQ.WorldParts.HolyHajj): the playable ground (where the hero may
 *          walk, and the invisible edge walls just outside it), the Hajj zones along the road east of the
 *          Haram (Jamarat, Mina, Muzdalifah, Arafah: the rectangles lots, desert dressing, no-drive zones
 *          and the walk graph all agree on), the pilgrims' promenade beside the road, and the hills that
 *          dress the outer edge so it never reads as a box. The sites themselves: holy-mina.js (Mina,
 *          Jamarat), holy-arafah.js (Muzdalifah, Arafah, Namirah-style mosque).
 * BUSINESS CONTEXT: PLAY-018 M1/M2/W2 (features/kampung-quest-world). True order Haram -> Jamarat / Mina ->
 *   Muzdalifah -> Arafah along ONE road: east along the street z = -106, then south (+z) at x = 315.
 * DEPENDENCIES: KQ.HOLY (holy-sites.js), layout-hijaz.js (the Hijaz quarter's plan), holy-kit.js, geo.js (rng).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;

  /** Makkah's play area (x0, z0, x1, z1): the old city, the east strip, the south leg, the Hijaz quarter (PLAY-033). */
  const AREAS = [
    { x0: -310, z0: -225, x1: 125, z1: 135 },
    { x0: 125, z0: -225, x1: 410, z1: 150 },
    { x0: 190, z0: 150, x1: 410, z1: 450 },
    ...P.HIJAZ.areas,
  ];
  /** The box round all of it (the radar, the map and the desert dressing use this). */
  const BOX = { x0: -310, z0: -225, x1: 410, z1: 450 };

  /** Is (x, z) on Makkah's walkable ground? */
  function playable(x, z) {
    return AREAS.some((a) => x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1);
  }

  /** Walkable area in square metres (the rectangles do not overlap). */
  function area() {
    return AREAS.reduce((s, a) => s + (a.x1 - a.x0) * (a.z1 - a.z0), 0);
  }

  /** Invisible edge walls, 3 m thick, just outside the outline of the play area. */
  function edgeWalls() {
    const w = (minX, maxX, minZ, maxZ) => ({ minX, maxX, minZ, maxZ, kind: "edge" });
    return [
      w(-313, -310, -228, 138), // west
      w(-313, -122, 135, 138), // south edge of the old city, west of the Hijaz quarter
      w(125, 190, 150, 153), // south edge of the east strip, west of the leg
      w(410, 413, -228, 453), // east
      w(190, 413, 450, 453), // south end of the leg
      w(187, 190, 150, 453), // west side of the south leg
      w(-313, 413, -228, -225), // north edge: the old city and the east strip
    ].concat(quarterWalls(w));
  }

  /** The Hijaz quarter's edges: its west, south and east sides, and round the railway station. */
  function quarterWalls(w) {
    const [t, r] = P.HIJAZ.areas;
    return [
      w(t.x0 - 3, t.x0, t.z0, t.z1 + 3),
      w(t.x0 - 3, r.x0, t.z1, t.z1 + 3),
      w(r.x0 - 3, r.x0, r.z0, r.z1 + 3),
      w(r.x0 - 3, r.x1 + 3, r.z1, r.z1 + 3),
      w(r.x1, r.x1 + 3, r.z0, r.z1 + 3),
      w(r.x1, t.x1 + 3, t.z1, t.z1 + 3),
      w(t.x1, t.x1 + 3, 150, t.z1 + 3),
    ];
  }

  /** The zones along the road: [name, x0, z0, x1, z1]. Nothing else may be built or driven over them. */
  const ZONES = [
    ["Jamarat", 148, -178, 224, -122],
    ["Mina north", 226, -93, 298, 70],
    ["Mina south", 226, -201, 298, -119],
    ["Muzdalifah west", 204, 184, 299, 312],
    ["Muzdalifah east", 331, 184, 408, 312],
    ["Arafah west", 192, 315, 299, 448],
    ["Arafah east", 331, 315, 408, 448],
  ];

  /** The no-drive rectangles of the zones (cars stay on the road; the zones are for people). */
  const noDrive = () =>
    ZONES.map((z) => ({ kind: "rect", name: z[0], x0: z[1], z0: z[2], x1: z[3], z1: z[4] }));

  /** Is (x, z) within `m` metres of a Hajj zone? */
  function inZone(x, z, m) {
    const g = m || 0;
    return ZONES.some((z0) => x > z0[1] - g && x < z0[3] + g && z > z0[2] - g && z < z0[4] + g);
  }

  /** Limestone pilgrim walkways beside the road (a footway wider than the city's) and lamps along them. */
  function promenade(c) {
    const r = KQ.HOLY.hajj.road;
    const h = 6 + 3.5;
    const strip = (x0, z0, x1, z1) => c.B.aabb("limestone", x0, 0, z0, x1, 0.12, z1, 0xece1c9);
    strip(r.x0, r.z - h - 5.5, r.x1 + h + 5.5, r.z - h); // outside of the turn
    strip(r.x0, r.z + h, r.x1 - h, r.z + h + 5.5); // inside of the turn
    strip(r.x1 - h - 5.5, r.z + h, r.x1 - h, r.south);
    strip(r.x1 + h, r.z - h, r.x1 + h + 5.5, r.south);
    for (let x = r.x0 + 10; x < r.x1 - 20; x += 32) {
      K().lamp(c.B, c, x, r.z + h + 6.4, 8);
      K().lamp(c.B, c, x + 16, r.z - h - 6.4, 8);
    }
    for (let z = r.z + 40; z < r.south - 10; z += 32) {
      K().lamp(c.B, c, r.x1 - h - 6.4, z, 8);
      K().lamp(c.B, c, r.x1 + h + 6.4, z + 16, 8);
    }
  }

  /** Behind the open railway line in the north-west (holy-rail.js): [x, z, width, height]. */
  const FAR_HILLS = [
    [-545, -672, 60, 30],
    [-450, -690, 80, 52],
    [-352, -676, 56, 34],
    [-262, -694, 84, 58],
    [-168, -674, 56, 30],
    [-84, -690, 80, 46],
  ];

  /** One hill record outside the L. */
  const hill = (x, z, w, h, seed) => ({ x, z, w, h, seed });

  /** Hills along the east and north edges and round the south leg (centres 55 to 75 m outside the walls). */
  function edgeHills() {
    const r = P.rng(91);
    const out = [];
    const jit = (v, k) => v + (r() - 0.5) * k;
    const add = (x, z, w0, h0) =>
      out.push(hill(x, z, w0 + r() * 30, h0 + r() * 26, 1 + (out.length % 3)));
    r(); // (the draws of the hill that stood where the Hijaz quarter is now: the others keep their shapes)
    for (let x = 140; x < 420; x += 58) add(jit(x, 14), -285 - r() * 20, 70, 36); // north of the strip
    // east of strip and leg; beside Madinah (x from 520) they are narrower: a foot would lie across its west road
    const beside = (z) => z > -110 && z < 80;
    for (let z = -230; z < 500; z += 62) add(jit(468, 12), z, beside(z) ? 40 : 66, 40);
    for (let x = 400; x > 180; x -= 60) add(jit(x, 14), 515 + r() * 20, 76, 40); // beyond Arafah
    for (let z = 352; z < 480; z += 60) add(jit(126, 12), z, 66, 38); // west of the leg
    out.push(hill(173, 277, 46, 48, 2), hill(158, 205, 34, 26, 1)); // the railway's tunnel, and north of it
    for (let x = -300; x < 120; x += 62) add(jit(x, 14), 412 + r() * 26, 84, 40); // south of the Hijaz quarter
    add(-288, 205, 74, 40); // and west of it
    add(-292, 300, 80, 44);
    FAR_HILLS.forEach((q) => add(...q));
    return out;
  }

  /** The old west hill ring minus the hills that now sit on the east ground; plus the east and south dressing. */
  function hillRing() {
    const r = P.rng(77);
    const out = [];
    for (let i = 0; i < 22; i += 1) {
      const a = (i / 22) * Math.PI * 2;
      const cx = -90 + Math.cos(a) * 340 + r() * 20;
      const cz = -50 + Math.sin(a) * 250 + r() * 20;
      const w = 70 + r() * 60;
      const h = 38 + r() * 40;
      const seed = 1 + (i % 3);
      const town = cz > 100 && cx > -240; // the Hijaz quarter's ground
      if ((cx < 60 || cz < -260) && !town) out.push(hill(cx, cz, w, h, seed));
    }
    return out.concat(edgeHills());
  }

  /** Is (x, z) outside the play area and clear of the zones (the city backdrop may stand there)? */
  const backdropOk = (x, z) => !playable(x, z);

  P.HolyHajj = {
    AREAS,
    BOX,
    ZONES,
    playable,
    area,
    edgeWalls,
    noDrive,
    inZone,
    promenade,
    hillRing,
    backdropOk,
  };
})((window.KQ = window.KQ || {}));
