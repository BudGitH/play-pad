/* ============================================================================
 * FILE: home-plan.js
 * PURPOSE: The floor plan shared by both homes (KQ.WorldParts.HomePlan), in local coordinates (x east,
 *          z south, origin at the lift car's doorstep): the lift car, a common corridor along z 0..1.9,
 *          and the flat north of it (bedroom, foyer + kitchen, living / dining room). A style (HDB
 *          kampung flat, Makkah apartment) supplies the colours and the furniture on top of it.
 * BUSINESS CONTEXT: PLAY-016 H1-H3 (lift, corridor, flat door, furnished rooms with colliders).
 * DEPENDENCIES: home-kit.js, home-furn.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Kit = () => P.HomeKit;
  const CORR = { x0: -6.5, x1: 22, z0: 0, z1: 1.9 };
  const CAR = { x0: -1.25, x1: 1.25, z0: -2.6, z1: 0, h: 2.5 };
  const FLAT = { x0: 2.6, x1: 13.4, z0: -10.2, z1: 0 };
  /** The flat's front door (a gap in the corridor-side wall) and the bedroom door. */
  const DOOR = { x0: 8.1, x1: 9.1 };
  const BED_DOOR = [5.4, 6.4];
  /** Where things stand (local): hero spots, interactable positions, the bed. */
  const SPOTS = {
    carIn: { x: 0, z: -0.95, heading: 0 },
    carDoor: { x: 0, z: -0.25, heading: 0 },
    lobby: { x: 0, z: 1.0, heading: Math.PI },
    liftCall: { x: 0, z: 1.0 },
    flatDoorOut: { x: 8.6, z: 1.0 },
    flatIn: { x: 8.6, z: -1.3, heading: Math.PI },
    leave: { x: 8.6, z: -1.7 },
    bedStand: { x: 4.0, z: -0.8 },
    wardrobe: { x: 6.1, z: -1.9 },
    bed: { x0: 2.7, z: -1.9 },
  };

  /** The lift car: walls, floor, ceiling lamp, handrail and a mirror on the back wall. */
  function car(K, S) {
    const c = CAR;
    K.aabb("tiles", c.x0, -0.2, c.z0, c.x1, 0, c.z1, S.carFloor);
    K.aabb("plaster", c.x0, c.h, c.z0, c.x1, c.h + 0.15, c.z1, 0xf1ece0);
    K.aabb("plastic", c.x0 - 0.12, 0, c.z0 - 0.12, c.x0, c.h + 0.15, c.z1, S.carWall);
    K.aabb("plastic", c.x1, 0, c.z0 - 0.12, c.x1 + 0.12, c.h + 0.15, c.z1, S.carWall);
    K.aabb("plastic", c.x0 - 0.12, 0, c.z0 - 0.12, c.x1 + 0.12, c.h + 0.15, c.z0, S.carWall);
    K.aabb("chrome", c.x0 + 0.4, 0.5, c.z0 + 0.01, c.x1 - 0.4, 2.1, c.z0 + 0.04, 0xcfd6dc);
    K.aabb("lamp", -0.5, c.h - 0.03, -1.8, 0.5, c.h, -0.9, 0xffffff);
    K.aabb("plastic", c.x1 - 0.04, 0.9, -0.82, c.x1, 1.6, -0.18, 0x2b2f35); // the panel's backing
    [c.x0 + 0.03, c.x1 - 0.03].forEach((x) =>
      K.box("plastic", x, 0.95, -1.3, 0.06, 0.06, 1.6, 0xe6e9ec),
    );
    K.aabb("plastic", c.x0 - 0.1, 0, -0.12, -1.1, c.h + 0.15, 0.05, S.carWall); // door jambs
    K.aabb("plastic", 1.1, 0, -0.12, c.x1 + 0.1, c.h + 0.15, 0.05, S.carWall);
    K.aabb("plastic", -1.1, 2.15, -0.12, 1.1, c.h + 0.15, 0.05, S.carWall);
  }

  /** Colliders of the car: three walls (the open front is the lift door, blocked by home.js while shut). */
  function carSolids(K) {
    const c = CAR;
    K.solid(c.x0 - 0.12, c.x0, c.z0 - 0.12, c.z1, "shop-wall");
    K.solid(c.x1, c.x1 + 0.12, c.z0 - 0.12, c.z1, "shop-wall");
    K.solid(c.x0 - 0.12, c.x1 + 0.12, c.z0 - 0.12, c.z0, "shop-wall");
  }

  /** Corridor floor, ceiling and the walls along it (the corridor side of every flat). */
  function corridor(K, S) {
    const c = CORR;
    K.aabb(S.corrFloor[0], c.x0, -0.2, c.z0, c.x1, 0, c.z1 + 0.25, S.corrFloor[1]);
    K.aabb("plaster", c.x0, K.H, c.z0, c.x1, K.H + 0.2, c.z1 + 0.25, 0xf0ebe0);
    const gaps = [[DOOR.x0, DOOR.x1]];
    const base = { axis: "x", at: 0, from: -6.5, color: S.corrWall, key: "paint" };
    Kit().wall(K, Object.assign({}, base, { from: -6.5, to: -1.25 }));
    Kit().wall(
      K,
      Object.assign({}, base, { from: 1.25, to: 22, gaps, wins: [[3.1, 4.5, 0.95, 2.1]] }),
    );
    Kit().wall(K, { axis: "z", at: -6.5, from: 0, to: 1.9, color: S.corrWall });
    Kit().wall(K, { axis: "z", at: 22, from: 0, to: 1.9, color: S.corrWall });
  }

  /** The flat's outer shell: east, west and north walls, with the living-room windows. */
  function shell(K, S) {
    const f = FLAT;
    const w = (a) => Kit().wall(K, Object.assign({ color: S.wall, key: "paint" }, a));
    w({ axis: "z", at: f.x0, from: f.z0 - 0.1, to: f.z1 });
    w({ axis: "z", at: f.x1, from: f.z0 - 0.1, to: f.z1 });
    w({ axis: "x", at: f.z0, from: f.x0, to: f.x1, wins: S.livingWins });
    K.aabb(S.floor[0], f.x0, -0.2, f.z0, f.x1, 0, 0, S.floor[1]);
    K.aabb("plaster", f.x0, K.H, f.z0, f.x1, K.H + 0.2, 0, 0xf6f0e4);
  }

  /** Inner walls: the bedroom (door gap on its north side), and the half-height kitchen bar. */
  function rooms(K, S) {
    const w = (a) => Kit().wall(K, Object.assign({ color: S.wallBed, key: "paint" }, a));
    w({ axis: "x", at: -3.6, from: FLAT.x0, to: 7.5, gaps: [BED_DOOR] });
    w({ axis: "z", at: 7.5, from: -3.6, to: 0 });
    K.aabb("wood", 10.2, 0, -3.7, FLAT.x1, 1.0, -3.5, S.bar);
    K.aabb("marble", 10.15, 1.0, -3.75, FLAT.x1, 1.05, -3.4, 0xf2ece0);
    K.solid(10.1, FLAT.x1, -3.75, -3.4, "prop");
  }

  /** A south-wall window (into the corridor) for the bedroom: a hole in the wall pieces drawn separately. */
  function bedroomWindow(K, S) {
    K.aabb("paint", 3.05, 0.92, -0.12, 4.55, 0.97, 0.14, 0xf7f4ee);
    K.aabb("paint", 3.05, 2.1, -0.12, 4.55, 2.15, 0.14, 0xf7f4ee);
    K.plane("glass", 3.8, 1.55, -0.02, 1.4, 1.1, Math.PI, 0xffffff);
    if (S.grille) K.plane("railing", 3.8, 1.55, 0.1, 1.4, 1.1, 0, 0xf4f1ea);
  }

  /** Build the whole shared plan: car, corridor, flat. */
  function build(K, S) {
    car(K, S);
    carSolids(K);
    corridor(K, S);
    shell(K, S);
    rooms(K, S);
    bedroomWindow(K, S);
    if (P.HomeBath) P.HomeBath.build(K, S);
  }

  /** World-space copy of a local spot (adds the home's origin). */
  function world(K, s, y) {
    return { x: s.x + K.ox, z: s.z + K.oz, y: y || 0, heading: s.heading || 0 };
  }

  P.HomePlan = { build, world, SPOTS, CORR, CAR, FLAT, DOOR, BED_DOOR };
})((window.KQ = window.KQ || {}));
