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
    spout: { x: 13.08, y: 1.0, z: -8.95 },
  };
  const CERAMIC = 0xf6f8f8;

  /** The walls: the south wall, the west wall with the doorway, a wood door frame, a floor of tiles. */
  function shell(K, S) {
    const r = ROOM;
    const tile = { color: S.bathWall || 0xdcecee, key: "wallTile" };
    const wall = (a) => P.HomeKit.wall(K, Object.assign({}, tile, a));
    wall({ axis: "x", at: r.z1, from: r.x0, to: r.x1 });
    wall({ axis: "z", at: r.x0, from: r.z0, to: r.z1, gaps: [r.door] });
    K.aabb("wetTiles", r.x0, 0, r.z0, r.x1, 0.012, r.z1, S.bathFloor || 0xcfd8d8);
    const f = r.door;
    [f[0] - 0.05, f[1] + 0.05].forEach((z) =>
      K.aabb("wood", r.x0 - 0.12, 0, z - 0.05, r.x0 + 0.12, 2.15, z + 0.05, 0x5a3a22),
    );
    K.aabb("wood", r.x0 - 0.12, 2.1, f[0], r.x0 + 0.12, 2.17, f[1], 0x5a3a22);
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
    S.rbox(K, "paint", [12.98, 0.0, z - 0.34, 13.38, 0.78, z + 0.34], 0.02, 0xf2ece0);
    S.rbox(K, "marble", [12.94, 0.78, z - 0.38, 13.38, 0.88, z + 0.38], 0.03, CERAMIC);
    K.aabb("dark", 12.99, 0.885, z - 0.22, 13.3, 0.9, z + 0.22, 0xaeb7bb); // the bowl's dip
    K.cyl("chrome", 13.24, 0.97, z, 0.018, 0.18, 8, 0xdddddd);
    K.box("chrome", 13.16, 1.05, z, 0.18, 0.025, 0.025, 0xdddddd);
    K.box("chrome", 13.08, 1.0, z, 0.02, 0.1, 0.02, 0xdddddd); // the spout's tip
    K.box("chrome", 13.24, 1.07, z, 0.02, 0.025, 0.1, 0xdddddd);
    K.plane("glass", 13.38, 1.55, z, 0.7, 0.8, -PI / 2, 0xffffff); // a mirror
    K.aabb("chrome", 13.36, 1.12, z + 0.38, 13.4, 1.2, z + 0.42, 0xdddddd);
    K.aabb("paint", 12.8, 1.35, -8.5, 13.3, 1.37, -8.46, 0xf2ece0); // towel on a rail by the door side
    K.aabb("paint", 13.3, 1.0, z - 0.7, 13.36, 1.6, z - 0.5, 0x4a86c5);
    K.solid(12.9, 13.4, z - 0.4, z + 0.4, "prop");
  }

  /** The floor drain, a bucket with a scoop (timba and gayung), a hand shower and a shelf of soap. */
  function washing(K) {
    K.cyl("chrome", 11.7, 0.015, -9.4, 0.1, 0.01, 12, 0xcfd6dc);
    K.cyl("plastic", 11.35, 0.17, -9.85, 0.17, 0.34, 14, 0x3f7fd0);
    K.aabb("plastic", 11.5, 0.3, -9.95, 11.7, 0.34, -9.78, 0xf2d24b);
    K.cyl("chrome", 10.95, 1.3, -10.12, 0.012, 0.9, 6, 0xdddddd);
    K.cyl("chrome", 10.95, 1.8, -10.05, 0.05, 0.03, 10, 0xdddddd);
    K.aabb("wallTile", 10.6, 1.0, -10.12, 11.1, 1.04, -9.95, 0xf4f0e6);
    K.solid(11.15, 11.55, -10.05, -9.65, "prop");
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
