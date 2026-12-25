/* ============================================================================
 * FILE: home-place.js
 * PURPOSE: Puts the modelled furniture (sets "home" and "corr") into the hero's home (KQ.WorldParts.HomePlace): one row a
 *          piece, with the collider that belongs to it, and the rooms both homes share: kitchen, bathroom, child's bedroom.
 * BUSINESS CONTEXT: PLAY-037 H1, H2, H5 ("make it more like a home rather than ... simple models and block figures").
 * DEPENDENCIES: env-kit.js (put), home-furn.js (the bedding). Local axes of a home: x east, z south. A model's back is on
 *   its own z 0 and its front looks to +z: `rot` SOUTH leaves it, EAST / NORTH / WEST turn the front there.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const FACE = { SOUTH: 0, EAST: Math.PI / 2, NORTH: Math.PI, WEST: -Math.PI / 2 };

  /** The collider of a placed box `b` (its own axes) turned by a quarter turn. */
  function solidOf(K, x, z, rot, b, kind) {
    const c = Math.round(Math.cos(rot));
    const s = Math.round(Math.sin(rot));
    const at = (u, v) => [x + c * u + s * v, z - s * u + c * v];
    const [p, q] = [at(b.x0, b.z0), at(b.x1, b.z1)];
    K.solid(
      Math.min(p[0], q[0]),
      Math.max(p[0], q[0]),
      Math.min(p[1], q[1]),
      Math.max(p[1], q[1]),
      kind,
    );
  }

  /**
   * Place rows of [model, x, y, z, front, options]. Options: those of `P.Env.put`, and `solid`: true (its own footprint),
   * or [x0, x1, z0, z1] in the model's axes; `plant`: remembered as a pot (a test keeps the doors clear of them).
   */
  function rows(K, list) {
    list.forEach(function ([name, x, y, z, front, o]) {
      const opt = o || {};
      const rot = FACE[front] === undefined ? front || 0 : FACE[front];
      const box = K.env(name, x, y, z, rot, opt);
      const s = opt.solid;
      if (s === true) solidOf(K, x, z, rot, box, opt.kind);
      else if (s) solidOf(K, x, z, rot, { x0: s[0], x1: s[1], z0: s[2], z1: s[3] }, opt.kind);
      if (opt.plant) K.plants.push({ x: x + K.ox, z: z + K.oz });
    });
  }

  /** A thin floor of its own colour in a room (4 mm on the slab). */
  const floor = (K, key, x0, z0, x1, z1, color) => K.aabb(key, x0, 0, z0, x1, 0.004, z1, color);

  /** The kitchen in the flat's south-east: worktop with hob and sink, fridge by the door, washing machine, bar with stools. */
  function kitchen(K, o) {
    floor(K, "wallTile", 9.3, -3.5, 13.3, -0.1, o.tile);
    rows(K, [
      ["kitchen_run", 11.75, 0, -0.1, "NORTH", { solid: true, c: { front: o.front } }],
      ["fridge", 9.72, 0, -0.12, "NORTH", { solid: true }],
      ["washer", 13.3, 0, -1.75, "WEST", { solid: true }],
      ["bin_kitchen", 13.28, 0, -2.6, "WEST", { solid: true }],
      ["ceiling_rack", 12.5, K.H, -2.3, "SOUTH"],
      ["bar_dress", 12.2, 1.05, -3.57, "NORTH"],
      ["bar_stool", 10.9, 0, -3.0, "SOUTH", { solid: true }],
      ["bar_stool", 11.9, 0, -3.0, "SOUTH", { solid: true }],
    ]);
  }

  /**
   * What the things of home-things.js need in both living rooms: the plant and the rack are in the way, and two switches
   * on the wall by the bedroom door.
   */
  function living(K, kind) {
    const at = P.HomeThings.spotsOf(kind);
    const [px, , pz] = at.plant.at;
    const [rx, , rz] = at.rack.at;
    const half = 0.55 * (at.rack.scale || 1);
    K.solid(px - 0.2, px + 0.2, pz - 0.2, pz + 0.2, "prop");
    K.plants.push(K.world(px, pz));
    K.solid(rx - half, rx + half, rz - half / 2, rz + half / 2, "prop");
    const [sx] = at.lights.ask;
    K.aabb("plastic", sx - 0.09, 1.2, -3.712, sx + 0.09, 1.32, -3.7, 0xf4f4f0);
    [-0.04, 0.04].forEach((d) =>
      K.aabb("plastic", sx + d - 0.022, 1.225, -3.72, sx + d + 0.022, 1.295, -3.71, 0xffffff),
    );
  }

  /** The bathroom's dressing: shelf with bottles and brushes, towels on the rail, pail and dipper (fixtures: home-bath.js). */
  function bath(K) {
    rows(K, [
      ["bath_dress", 11.4, 0.82, -8.3, "NORTH"],
      ["wash_pail", 11.35, 0.012, -9.85, "SOUTH", { solid: [-0.18, 0.18, -0.17, 0.17] }],
    ]);
  }

  /** The child's bed: the frame, and the bedding that goes flat while he sleeps (home-furn.js). */
  function bed(K, o) {
    rows(K, [["bed_frame", 3.77, 0, -1.9, "SOUTH", { solid: true, kind: "bed" }]]);
    P.HomeFurn.bedding(K, 2.8, -1.9, o);
  }

  /** The child's bedroom, both homes: bed, wardrobe, desk, books, the things he plays with. */
  function bedroom(K, o) {
    floor(K, "wood", 2.7, -3.5, 7.4, -0.1, o.wood);
    bed(K, o.bed);
    P.HomeFurn.cabinet(K, 2.75, -0.9, 3.2, -0.45, 0.45, 0xb98a56);
    K.solid(2.75, 3.2, -0.9, -0.45, "prop");
    const drape = { c: { drape: o.drapes[0], drape2: o.drapes[1] }, s: [0.47, 0.98, 0.7] };
    rows(K, [
      ["night_lamp", 2.98, 0.45, -0.8, "SOUTH"],
      ["wardrobe_kid", 7.4, 0, -1.9, "WEST", { solid: true }],
      ["desk_kid", 6.28, 0, -0.1, "NORTH", { solid: true }],
      ["desk_chair", 6.37, 0, -1.22, "SOUTH", { solid: true }],
      ["toy_box", 3.45, 0, -3.02, "SOUTH", { s: 1.15, solid: true }],
      ["book_shelf", 4.7, 0, -3.5, "SOUTH", { solid: true }],
      ["kite_wall", 3.55, 1.05, -3.5, "SOUTH"],
      ["poster_space", 5.2, 1.35, -0.1, "NORTH"],
      ["poster_animals", 7.4, 1.4, -3.2, "WEST", { s: 0.9 }],
      ["bunting", 2.7, 1.75, -1.9, "EAST"],
      ["rug_star", 5.75, 0.004, -2.35, "SOUTH", { s: 0.95 }],
      ["football", 5.1, 0.004, -0.4, "SOUTH"],
      ["school_bag", 7.12, 0.004, -0.5, "WEST"],
      ["curtain_living", 3.8, 0, -0.1, "NORTH", drape],
    ]);
  }

  P.HomePlace = { rows, floor, living, kitchen, bath, bedroom, FACE };
})((window.KQ = window.KQ || {}));
