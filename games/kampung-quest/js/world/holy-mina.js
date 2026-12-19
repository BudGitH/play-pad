/* ============================================================================
 * FILE: holy-mina.js
 * PURPOSE: Mina and the Jamarat (KQ.WorldParts.HolyMina). Mina is a tent city on both sides of the
 *          Hajj road: blocks of white fire-proof tents (ONE instanced mesh, one collider per block)
 *          with aisles between them, gravel ground, lamps and a bus stop. The Jamarat sit on Mina's
 *          Makkah-side end: three long stone walls (pillars) in low basins, under two bridge decks on
 *          columns. Walls and basins only: nothing is depicted.
 * BUSINESS CONTEXT: PLAY-018 M1. Distances are play-scale (features/kampung-quest-world/notes-makkah.md).
 * DEPENDENCIES: holy-kit.js (solid, lamp), geo.js (instanced, compose, rng), holy-hajj.js (zones).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  const PITCH = 5;
  const COLS = 3;
  const ROWS = 6;
  /** Block origins: x0 of each column of blocks, z0 (north end) of each row, per field. */
  const COL_X = [233, 255, 277];
  const NORTH_Z = [-84, -46, -8, 30];
  const SOUTH_Z = [-157, -195];

  /** One tent: a low box with a pyramid roof, merged (position + normal), white. */
  function tentGeo() {
    return P.cached("holyTent", () => {
      const box = new THREE.BoxGeometry(4, 2.2, 4).translate(0, 1.1, 0).toNonIndexed();
      const roof = new THREE.ConeGeometry(3.1, 1.8, 4)
        .rotateY(Math.PI / 4)
        .translate(0, 3.1, 0)
        .toNonIndexed();
      const pos = Array.from(box.attributes.position.array).concat(
        Array.from(roof.attributes.position.array),
      );
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    });
  }

  /** The tents of one block whose north-west corner is (x0, z0): COLS x ROWS on a 5 m pitch. */
  function blockTents(x0, z0, out, solid, colliders) {
    for (let i = 0; i < COLS; i += 1) {
      for (let j = 0; j < ROWS; j += 1) {
        const k = (i * 7 + j * 3 + Math.floor(x0) + Math.floor(z0)) % 5;
        out.push({
          x: x0 + PITCH * (i + 0.5),
          y: 0,
          z: z0 + PITCH * (j + 0.5),
          ry: 0,
          color: [0xf8f5ec, 0xf2eee2, 0xfbf9f2, 0xefeadb, 0xf6f2e6][k],
        });
      }
    }
    if (solid) K().solid(colliders, x0, z0, x0 + PITCH * COLS, z0 + PITCH * ROWS, "tent");
  }

  /** Every Mina tent ({x, y, z, ry, color}) and its block colliders. */
  function tents(c) {
    const out = [];
    COL_X.forEach((x) => {
      NORTH_Z.concat(SOUTH_Z).forEach((z) => blockTents(x, z, out, true, c.colliders));
    });
    return out;
  }

  /** Add the tents as one instanced mesh (cheap: one call, no shadows). */
  function tentMesh(group, mats, list) {
    const im = P.instanced(tentGeo(), mats.plastic, list, { cast: false });
    im.name = "holyMinaTents";
    im.frustumCulled = false;
    group.add(im);
    return im;
  }

  /** Gravel ground under both fields, a lamp at every aisle end, and the bus stop. */
  function ground(c) {
    const B = c.B;
    [
      [226, -93, 298, 70],
      [226, -201, 298, -119],
    ].forEach((f) => B.aabb("dirt", f[0], 0.02, f[1], f[2], 0.07, f[3], 0xe6d6b4));
    [251.5, 273.5, 295].forEach((x) => {
      for (let z = -88; z < 66; z += 38) K().lamp(B, c, x, z, 7);
      for (let z = -125; z > -200; z -= 38) K().lamp(B, c, x, z, 7);
    });
    busStop(c, 252, -96);
    signs(c);
  }

  /** Camp signposts: a green board on a post at the head of every aisle (no lettering, just a coloured band per camp). */
  function signs(c) {
    const bands = [0xd9534f, 0x2f6db5, 0xe6a33a, 0x7a4fa0];
    [251.5, 273.5, 295].forEach((x, i) => {
      [-90, -50, -12, 26].forEach((z, j) => post(c, x, z, bands[(i + j) % 4]));
      [-124, -162].forEach((z, j) => post(c, x, z, bands[(i + j + 1) % 4]));
    });
  }

  /** One signpost: a pole, a white board, a coloured band. */
  function post(c, x, z, band) {
    c.B.cyl("metal", x, 1.7, z, 0.06, 3.4, 6, 0x8e959b);
    c.B.box("whitePlaster", x, 3.1, z, 1.3, 0.8, 0.08, 0xf6f4ee);
    c.B.box("paint", x, 3.4, z + 0.05, 1.3, 0.22, 0.04, band);
  }

  /** A pilgrims' shuttle stop on the north footway: roof, two posts, a bench. */
  function busStop(c, x, z) {
    const B = c.B;
    B.aabb("whitePlaster", x - 3, 0, z - 1, x + 3, 0.12, z + 1.4, 0xf4efe2);
    [-2.6, 2.6].forEach((dx) => B.cyl("metal", x + dx, 1.4, z + 1, 0.07, 2.8, 6, 0x8e959b));
    B.aabb("paint", x - 3.2, 2.8, z - 1.2, x + 3.2, 3, z + 1.6, 0x1f7a4d);
    B.aabb("wood", x - 2.2, 0.35, z + 0.5, x + 2.2, 0.55, z + 1.1, 0x8a6a44);
  }

  /** A squashed cylinder (an oval in plan): centre, height, half-widths along x and z. */
  function oval(B, key, o) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 28);
    B.geo(key, g, P.compose(o.x, o.y, o.z, 0, o.rx, o.h, o.rz), o.color);
  }

  /** Grey pebbles lying in a basin (a handful of small boxes, seeded). */
  function pebblesIn(B, cx, cz) {
    const r = P.rng(Math.floor(cx * 7 + cz));
    for (let i = 0; i < 26; i += 1) {
      const x = cx + (r() - 0.5) * 9;
      const z = cz + (r() - 0.5) * 21;
      if (Math.abs(x - cx) < 1.8) continue;
      B.box("concrete", x, 1.02, z, 0.25 + r() * 0.2, 0.14, 0.25 + r() * 0.2, 0x8f8878);
    }
  }

  /**
   * One Jamarat wall in its basin: a tall oval stone wall (a pillar of the real Jamarat is a long oval
   * wall) rising through both bridge levels, in an oval pebble basin with a stone rim at ground level.
   */
  function wallInBasin(c, cx, cz) {
    const B = c.B;
    oval(B, "sandstone", { x: cx, y: 0.45, z: cz, rx: 7, h: 0.9, rz: 13.8, color: 0xf0e4c8 });
    oval(B, "tiles", { x: cx, y: 0.92, z: cz, rx: 6.2, h: 0.1, rz: 12.9, color: 0xb2a88f });
    oval(B, "concrete", { x: cx, y: 9.5, z: cz, rx: 1.5, h: 19, rz: 9.5, color: 0xdcd2b8 });
    oval(B, "sandstone", { x: cx, y: 19.2, z: cz, rx: 1.9, h: 0.5, rz: 9.9, color: 0xc9bd9f });
    pebblesIn(B, cx, cz);
    K().solid(c.colliders, cx - 7, cz - 13.8, cx + 7, cz + 13.8, "basin");
  }

  /** A bridge deck on columns: slab, parapets and a column at each corner pair. */
  function deck(c, y, x0, z0, x1, z1) {
    const B = c.B;
    B.aabb("concrete", x0, y, z0, x1, y + 1, z1, 0xd8cfb8);
    B.aabb("sandstone", x0, y + 1, z0, x1, y + 2, z0 + 0.5, 0xf0e4c8);
    B.aabb("sandstone", x0, y + 1, z1 - 0.5, x1, y + 2, z1, 0xf0e4c8);
    for (let x = x0 + 3; x < x1; x += 14) {
      [z0 + 1.2, z1 - 1.2].forEach((z) => {
        B.aabb("concrete", x - 0.7, 0, z - 0.7, x + 0.7, y, z + 0.7, 0xcbbd9f);
        K().solid(c.colliders, x - 0.7, z - 0.7, x + 0.7, z + 0.7, "column");
      });
    }
  }

  /** The Jamarat: three walls 18 m apart, a lower bridge deck at 6.5 m, an upper one at 13 m. */
  function jamarat(c) {
    const j = KQ.HOLY.hajj.jamarat;
    [-18, 0, 18].forEach((dx) => wallInBasin(c, j.x + dx, j.z));
    deck(c, 6.5, j.x - 30, j.z - 17, j.x + 30, j.z + 13);
    deck(c, 13, j.x - 26, j.z - 15, j.x + 26, j.z + 11);
    c.B.aabb("tiles", j.x - 30, 0.02, j.z + 13.5, j.x + 30, 0.08, j.z + 22, 0xcfc6ae);
    for (let dx = -27; dx <= 27; dx += 18) K().lamp(c.B, c, j.x + dx, j.z + 22, 8);
  }

  /** Build Mina (ground, bus stop, lamps, tent colliders) and the Jamarat. Returns the tent list. */
  function build(c) {
    ground(c);
    jamarat(c);
    return { tents: tents(c) };
  }

  P.HolyMina = { build, tentMesh, tentGeo, busStop, COL_X, NORTH_Z, SOUTH_Z };
})((window.KQ = window.KQ || {}));
