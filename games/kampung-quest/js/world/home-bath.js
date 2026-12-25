/* ============================================================================
 * FILE: home-bath.js
 * PURPOSE: The flat's bathroom (KQ.WorldParts.HomeBath), shared by both homes: a small tiled room in
 *          the living room's north-east corner with a doorway on its west side, a toilet with a
 *          bidet hose, a wash basin with a tap on the east wall (the water point for wudu), a mirror,
 *          a towel rail, a floor drain and a bucket with a scoop. Colliders keep the walk clear.
 * BUSINESS CONTEXT: hotfix "wudu has to be at a water area: ... home toilet". The home's `home_wudu`
 *   action stands the hero at SINK, facing the tap.
 * DEPENDENCIES: home-kit.js (walls), home-soft.js (rounded fixtures).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const PI = Math.PI;
  /** The room (local metres, outer faces of the walls) and its west doorway [z0, z1]. */
  const ROOM = { x0: 10.4, x1: 13.4, z0: -10.2, z1: -8.2, door: [-9.75, -8.85] };
  /** Where the hero stands to wash (local), the way they face (+x: the east wall), and the spout. */
  const SINK = {
    x: 12.5,
    z: -8.95,
    heading: PI / 2,
    spout: { x: 13.0, y: 1.0, z: -8.95 },
  };
  const CERAMIC = 0xf6f8f8;

  /** The walls: the south wall, the west wall with the doorway, a wood door frame, a floor of tiles. */
  function shell(K, S) {
    const r = ROOM;
    const tile = { color: S.bathWall || 0xdcecee, key: "wallTile" };
    const wall = (a) => P.HomeKit.wall(K, Object.assign({}, tile, a));
    wall({ axis: "x", at: r.z1, from: r.x0, to: r.x1 });
    wall({ axis: "z", at: r.x0, from: r.z0, to: r.z1, gaps: [r.door] });
    K.aabb("paint", r.x0 - 0.1, 0, r.z1 + 0.1, r.x1 - 0.1, K.H, r.z1 + 0.104, S.wall); // tiles are for inside only
    [
      [r.z0 + 0.1, r.door[0], 0],
      [r.door[1], r.z1 + 0.104, 0],
      [r.door[0], r.door[1], 2.15],
    ].forEach(([a, b, y]) => K.aabb("paint", r.x0 - 0.104, y, a, r.x0 - 0.1, K.H, b, S.wall));
    // the two old walls are plaster: tiles as high as a child reaches
    K.aabb("wallTile", r.x0, 0, r.z0 + 0.1, r.x1, 0.9, r.z0 + 0.112, tile.color);
    K.aabb("wallTile", r.x1 - 0.112, 0, r.z0, r.x1 - 0.1, 1.4, r.z1, tile.color);
    K.aabb("wetTiles", r.x0, 0, r.z0, r.x1, 0.012, r.z1, S.bathFloor || 0xcfd8d8);
    const f = r.door;
    [f[0], f[1] - 0.05].forEach((z) =>
      K.aabb("wood", r.x0 - 0.12, 0, z, r.x0 + 0.12, 2.15, z + 0.05, 0x5a3a22),
    );
    K.aabb("wood", r.x0 - 0.12, 2.1, f[0] + 0.05, r.x0 + 0.12, 2.15, f[1] - 0.05, 0x5a3a22);
  }

  /** A toilet against the north wall (bowl, seat, cistern) with a bidet hose on its west side. */
  function toilet(K) {
    const S = P.HomeSoft;
    S.rbox(K, "marble", [11.95, 0.0, -10.08, 12.45, 0.38, -9.5], 0.05, CERAMIC);
    S.rbox(K, "marble", [11.93, 0.38, -10.0, 12.47, 0.42, -9.46], 0.03, 0xe9eded);
    S.rbox(K, "marble", [11.97, 0.42, -10.1, 12.43, 0.88, -9.88], 0.03, CERAMIC);
    K.box("chrome", 12.3, 0.9, -9.84, 0.05, 0.04, 0.04, 0xdddddd);
    K.cyl("chrome", 11.78, 0.7, -10.08, 0.012, 0.3, 6, 0xdddddd);
    S.bolster(K, "plastic", [11.78, 0.55, -9.98], 0.22, 0.012, 0x9aa3ab, "z");
    K.solid(11.9, 12.5, -10.1, -9.45, "prop");
  }

  /** The basin on the east wall: a rounded bowl on a small cabinet, a chrome tap, a mirror and a towel rail. */
  function basin(K) {
    const S = P.HomeSoft;
    const z = SINK.z;
    S.rbox(K, "paint", [12.9, 0.0, z - 0.34, 13.3, 0.78, z + 0.34], 0.02, 0xf2ece0);
    S.rbox(K, "marble", [12.86, 0.78, z - 0.38, 13.3, 0.88, z + 0.38], 0.03, CERAMIC);
    K.aabb("dark", 12.91, 0.885, z - 0.22, 13.22, 0.9, z + 0.22, 0xaeb7bb); // the bowl's dip
    K.cyl("chrome", 13.16, 0.97, z, 0.018, 0.18, 8, 0xdddddd);
    K.box("chrome", 13.08, 1.05, z, 0.18, 0.025, 0.025, 0xdddddd);
    K.box("chrome", 13.0, 1.0, z, 0.02, 0.1, 0.02, 0xdddddd); // the spout's tip
    K.box("chrome", 13.16, 1.07, z, 0.02, 0.025, 0.1, 0xdddddd);
    K.aabb("wood", 13.28, 1.12, z - 0.38, 13.3, 1.98, z + 0.38, 0x8a5a34);
    K.plane("glass", 13.275, 1.55, z, 0.7, 0.8, -PI / 2, 0xffffff); // a mirror
    K.solid(12.9, 13.4, z - 0.4, z + 0.4, "prop");
  }

  /** The floor drain, a hand shower and a soap shelf (pail, dipper, towels: home-place.js). */
  function washing(K) {
    K.cyl("chrome", 11.7, 0.015, -9.4, 0.1, 0.01, 12, 0xcfd6dc);
    K.cyl("chrome", 10.95, 1.3, -10.085, 0.012, 0.9, 6, 0xdddddd);
    K.cyl("chrome", 10.95, 1.8, -10.05, 0.05, 0.03, 10, 0xdddddd);
    K.aabb("wallTile", 10.6, 1.0, -10.1, 11.1, 1.04, -9.95, 0xf4f0e6);
  }

  /** A ceiling lamp (the window in the north wall belongs to the style's wall). */
  function light(K) {
    K.aabb("lamp", 11.4, K.H - 0.03, -9.4, 12.4, K.H, -9.0, 0xffffff);
  }

  /** Build the bathroom into the home's builder; `S` is the style (optional `bathWall`, `bathFloor`). */
  function build(K, S) {
    shell(K, S || {});
    toilet(K);
    basin(K);
    washing(K);
    light(K);
  }

  P.HomeBath = { ROOM, SINK, build };
})((window.KQ = window.KQ || {}));
