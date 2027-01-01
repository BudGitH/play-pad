/* ============================================================================
 * FILE: holy-nabawi.js
 * PURPOSE: Masjid Nabawi in Madinah, outside (KQ.WorldParts.HolyNabawi): the cream stone
 *          walls with a north arcade portico, ten minarets, small silver domes, the sliding
 *          roof domes, the Green Dome, the marble courtyard with its umbrellas and lamps.
 *          The inside is in holy-nabawi-inside.js.
 * BUSINESS CONTEXT: AC-H1. Qibla is +z (south) here, so the prayer hall is the southern part.
 *   The Prophet's chamber is only ever a closed green-and-brass screen (inside file): no
 *   depiction of any person.
 * DEPENDENCIES: holy-kit.js, geo.js, KQ.HOLY.madinah anchors.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  const X0 = 565;
  const X1 = 635;
  const Z0 = -30;
  const Z1 = 30;
  const WALL_H = 12;
  const STONE = 0xefe6d0;

  /** A solid wall run faced with modelled panels (7 m each) on its outer side; `rot` turns them outwards. */
  function windowedWall(c, o) {
    K().wall(c.B, c, {
      x0: o.x0,
      z0: o.z0,
      x1: o.x1,
      z1: o.z1,
      y1: WALL_H,
      t: 1.2,
      color: STONE,
      key: "whitePlaster",
      free: true,
    });
    const alongX = o.z0 === o.z1;
    const len = alongX ? o.x1 - o.x0 : o.z1 - o.z0;
    const n = Math.round(len / 7);
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.5) * (len / n);
      const x = alongX ? o.x0 + t : o.x0 + o.side * 0.6;
      const z = alongX ? o.z0 + o.side * 0.6 : o.z0 + t;
      P.Env.put(c.B, "nabawi_wall", x, 0, z, o.rot, { s: [len / n / 7, 1, 1] });
    }
    // one collider, from the inner face to the front of the panels
    const [a, b] = [-0.6 * o.side, o.side];
    if (alongX) K().solid(c.colliders, o.x0 - 1, o.z0 + a, o.x1 + 1, o.z0 + b, "mosque-wall");
    else K().solid(c.colliders, o.x0 + a, o.z0, o.x0 + b, o.z1, "mosque-wall");
  }

  /** The north portico: an arcade of two-coloured arches (the entrances), with piers as colliders. */
  function portico(c) {
    const o = { axis: "x", fixed: Z0, from: X0, to: X1, n: 10, bay: "nabawi_bay", back: true };
    P.HolyHaram.arcade(c, o);
  }

  /** Outer walls: west, east and the qibla (south) wall; the north side is the portico. */
  function walls(c) {
    windowedWall(c, { x0: X0, z0: Z0, x1: X0, z1: Z1, side: -1, rot: -Math.PI / 2 });
    windowedWall(c, { x0: X1, z0: Z0, x1: X1, z1: Z1, side: 1, rot: Math.PI / 2 });
    windowedWall(c, { x0: X0, z0: Z1, x1: X1, z1: Z1, side: 1, rot: 0 });
  }

  /** Roof: a flat cream roof with the big sliding domes on their square beds, and a row of small silver domes. */
  function roof(c) {
    const B = c.B;
    B.aabb("whitePlaster", X0, 9, Z0, X1, 9.7, Z1, 0xece4d0);
    for (let x = X0 + 9; x < X1 - 6; x += 12) {
      for (let z = Z0 + 9; z < Z1 - 6; z += 12) {
        if (x > 603 && z > 9) continue; // the Green Dome stands here
        B.aabb("plaster", x - 3.6, 9.7, z - 3.6, x + 3.6, 10.3, z + 3.6, 0xe6dbc2);
        K().dome(B, { key: "paint", x, y: 10.3, z, r: 3.1, k: 0.8, color: 0xe9dcc0 });
      }
    }
    for (let x = X0 + 4; x <= X1 - 3; x += 8)
      K().dome(B, { key: "metal", x, y: 9.7, z: Z1 - 2.2, r: 1.3, k: 1, color: 0xcfd8dc });
  }

  /** The Green Dome over the Prophet's chamber (south-east of the hall) on a square cream base. */
  function greenDome(c) {
    P.Env.put(c.B, "green_dome", 613, 9.7, 21, 0);
  }

  /** Ten minarets: four at the corners, two on each side, two on the north gates. */
  function towers(c) {
    const list = [
      [562, -33, 68],
      [638, -33, 68],
      [562, 33, 68],
      [638, 33, 68],
      [562, 0, 60],
      [638, 0, 60],
      [552, -94, 60],
      [648, -94, 60],
      [588, 33, 60],
      [612, 33, 60],
    ].map((m) => ({ x: m[0], z: m[1], h: m[2] }));
    K().minarets(c.B, list, c, "nabawi_minaret");
  }

  /** The umbrella courtyard: marble plaza, lamps, and the great folding umbrellas, open for shade. */
  function courtyard(c) {
    const B = c.B;
    B.aabb("marble", 548, 0, -95, 652, 0.1, Z0, 0xd8d0bb);
    B.aabb("marble", 548, 0, Z0, X0 - 1, 0.1, 50, 0xe9e3d2);
    B.aabb("marble", X1 + 1, 0, Z0, 642, 0.1, 50, 0xe9e3d2);
    B.aabb("tiles", 548, 0.1, -95, 652, 0.12, -94.4, 0xb8aa84);
    for (let x = 556; x <= 644; x += 14) {
      [-84, -70, -56, -42].forEach((z) => {
        P.Env.put(B, "nabawi_umbrella", x, 0.08, z, 0);
        K().solid(c.colliders, x - 0.6, z - 0.6, x + 0.6, z + 0.6, "post");
      });
    }
    for (let x = 557.5; x <= 646; x += 22) K().lamp(B, c, x, -90, 7); // off the walk line at x = 600
  }

  /** Build the outside of the Prophet's Mosque. */
  function build(c) {
    walls(c);
    portico(c);
    roof(c);
    greenDome(c);
    towers(c);
    courtyard(c);
  }

  P.HolyNabawi = { build, X0, X1, Z0, Z1 };
})((window.KQ = window.KQ || {}));
