/* ============================================================================
 * FILE: home-plan.js
 * PURPOSE: The floor plan shared by both homes (KQ.WorldParts.HomePlan), in local coordinates (x east,
 *          z south, origin at the lift car's doorstep): the lift car, a common corridor along z 0..1.9,
 *          and the flat north of it (bedroom, foyer + kitchen, living / dining room). A style (HDB
 *          kampung flat, Makkah apartment) supplies the colours and the furniture on top of it.
 * BUSINESS CONTEXT: PLAY-016 H1-H3 (lift, corridor, flat door, furnished rooms with colliders).
 * DEPENDENCIES: home-kit.js, home-lift.js, home-place.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Kit = () => P.HomeKit;
  const CORR = { x0: -6.5, x1: 22, z0: 0, z1: 1.9 };
  /** The lift: its door is in the face of the corridor's wall; `wall` = half the gap in that wall, room for the doors to slide into. */
  const LIFT_Z = 0.1;
  const CAR = { x0: -0.85, x1: 0.85, z0: -1.77, z1: 0, wall: 1.13 };
  const FLAT = { x0: 2.6, x1: 13.4, z0: -10.2, z1: 0 };
  /** The flat's front door (a gap in the corridor-side wall) and the bedroom door. */
  const DOOR = { x0: 8.1, x1: 9.1 };
  const BED_DOOR = [5.4, 6.4];
  /** Where things stand (local): hero spots, interactable positions, the bed. */
  const SPOTS = {
    carIn: { x: 0.36, z: -0.86, heading: 0 },
    carDoor: { x: 0, z: -0.25, heading: 0 },
    lobby: { x: 0, z: 1.0, heading: Math.PI },
    liftCall: { x: 0, z: 1.0 },
    button: { x: 1.08, z: 0.68 },
    flatDoorOut: { x: 8.6, z: 1.0 },
    flatIn: { x: 8.6, z: -1.3, heading: Math.PI },
    leave: { x: 8.6, z: -1.7 },
    bedStand: { x: 4.0, z: -0.8 },
    wardrobe: { x: 6.1, z: -1.9 },
    bed: { x0: 2.7, z: -1.9 },
    desk: { x: 6.37, z: -1.22 },
  };

  /** The landing: the wall's thin skin round the lift's opening (its doors run behind it) and the lift itself. */
  function landing(K, S) {
    const D = P.HomeLift.DIM;
    const skin = (x0, x1, y0) =>
      K.aabb("paint", x0, y0, LIFT_Z - D.skin, x1, K.H, LIFT_Z, S.corrWall);
    skin(-CAR.wall, -D.open, 0);
    skin(D.open, CAR.wall, 0);
    skin(-D.open, D.open, D.h);
    P.HomeLift.fixed((name, x, y, z) => K.env(name, x, y, z + LIFT_Z, 0), { back: false });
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
    Kit().wall(K, Object.assign({}, base, { from: -6.5, to: -CAR.wall }));
    Kit().wall(
      K,
      Object.assign({}, base, { from: CAR.wall, to: 22, gaps, wins: [[3.1, 4.5, 0.95, 2.1]] }),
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
  function bedroomWindow(K) {
    K.aabb("paint", 3.05, 0.92, -0.12, 4.55, 0.97, 0.14, 0xf7f4ee);
    K.aabb("paint", 3.05, 2.1, -0.12, 4.55, 2.15, 0.14, 0xf7f4ee);
    K.env("win_grille", 3.8, 0.97, 0, 0, { s: [0.87, 0.83, 1] });
  }

  /** Build the whole shared plan: car, corridor, flat. */
  function build(K, S) {
    landing(K, S);
    carSolids(K);
    corridor(K, S);
    shell(K, S);
    rooms(K, S);
    bedroomWindow(K);
    if (P.HomeBath) P.HomeBath.build(K, S);
  }

  /** World-space copy of a local spot (adds the home's origin). */
  function world(K, s, y) {
    return { x: s.x + K.ox, z: s.z + K.oz, y: y || 0, heading: s.heading || 0 };
  }

  P.HomePlan = { build, world, SPOTS, CORR, CAR, LIFT_Z, FLAT, DOOR, BED_DOOR };
})((window.KQ = window.KQ || {}));
