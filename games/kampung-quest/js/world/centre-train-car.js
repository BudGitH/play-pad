/* Kampung Quest — the cars of the MRT train (KQ.WorldParts.CentreTrainCar), after the Alstom Movia R151 of today's
   East-West Line (features/kampung-quest-mrt/reference/r151.png; models: models/r151_set.py). Three cars of 11.5 m, the
   cab at both ends, each a shell with its furnished inside; a plain far version stands in beyond a short distance. The
   sliding doors of both sides are two InstancedMeshes (the leaves are mirrored), the hand straps one: each strap is a
   little pendulum that leans against the train's pull and sways while it runs. Train frame: x along the track, z
   across (+z = the platform side), y up from the rails. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const CAR = 11.5;
  const CARS = 3;
  const WALL = 1.45;
  const FLOOR = 0.6;
  /** Door centres in the car frame and the half-width of the opening. */
  const DOORS = [-3.4, 3.4];
  const GAP = 0.75;
  /** Where the sliding door leaves hang: just outside the wall (z), their middle's height, how far one slides. */
  const LEAF_Z = 1.525;
  const LEAF_Y = FLOOR + 0.95;
  const SLIDE = 0.75;
  /** The straps of a car: x along the rail, the two rails' z and height. */
  const STRAPS = [-4.2, -2.9, -1.6, 0, 1.6, 2.9, 4.2];
  const RAIL = { z: 0.62, y: 2.66 };
  /** The bar of a strap's grip hangs this far under the rail. */
  const GRIP = 0.45;
  const SET = "r151";
  /** The cars: where each stands and which way it is turned (the cab of the west car looks west). */
  const TRAIN = [
    { x: -CAR, turn: Math.PI, end: true },
    { x: 0, turn: 0, end: false },
    { x: CAR, turn: 0, end: true },
  ];
  /** Door centres of the whole train. */
  const ALL_DOORS = TRAIN.flatMap((c) => DOORS.map((d) => c.x + d));

  /** The two versions of the train's body: { near, far } groups. */
  function bodies(kit) {
    const make = function (name, parts) {
      const B = new P.Batch(P.Materials.UV_SCALES);
      TRAIN.forEach((c) =>
        parts(c).forEach((n) =>
          P.Env.put(B, n, c.x, 0, 0, c.turn, { whole: true, lit: /_in_/.test(n) }),
        ),
      );
      const g = new THREE.Group();
      g.name = name;
      B.build(kit.mats, g);
      return g;
    };
    return {
      near: make("mrtTrainNear", (c) =>
        c.end ? ["r151_end", "r151_in_end"] : ["r151_mid", "r151_in_mid"],
      ),
      far: make("mrtTrainFar", (c) => [c.end ? "r151_far_end" : "r151_far"]),
    };
  }

  /** An InstancedMesh of model `name`, `n` times, filled in when the models are there; never culled by its own box. */
  function many(group, mat, name, n, label) {
    const m = new THREE.InstancedMesh(new THREE.BufferGeometry(), mat, n);
    m.name = label;
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = true;
    group.add(m);
    P.Stream.whenSet(SET, group, () => (m.geometry = P.Env.geometry(name)));
    return m;
  }

  /** Write instance `k` as a move to (x, y, z), turned half round when `back`. */
  function put(mesh, k, x, y, z, back) {
    const a = mesh.instanceMatrix.array;
    a.fill(0, k * 16, k * 16 + 16);
    a[k * 16] = a[k * 16 + 10] = back ? -1 : 1;
    a[k * 16 + 5] = a[k * 16 + 15] = 1;
    a[k * 16 + 12] = x;
    a[k * 16 + 13] = y;
    a[k * 16 + 14] = z;
  }

  /** The door leaves of both sides; `set(k)` slides those of the platform side open (1) or shut (0). */
  function doors(group, mat) {
    const n = ALL_DOORS.length * 2;
    const left = many(group, mat, "r151_door", n, "mrtTrainDoors");
    const right = many(group, mat, "r151_door_r", n, "mrtTrainDoorsR");
    return function (k) {
      const x = GAP / 2 + SLIDE * k;
      ALL_DOORS.forEach(function (d, i) {
        put(left, i, d - x, LEAF_Y, LEAF_Z);
        put(right, i, d + x, LEAF_Y, LEAF_Z);
        put(left, i + n / 2, d + GAP / 2, LEAF_Y, -LEAF_Z, true); // the far side stays shut
        put(right, i + n / 2, d - GAP / 2, LEAF_Y, -LEAF_Z, true);
      });
      left.instanceMatrix.needsUpdate = right.instanceMatrix.needsUpdate = true;
    };
  }

  /** Every strap of the train: { x, z } on its rail. */
  const strapSpots = () =>
    TRAIN.flatMap((c) =>
      [-1, 1].flatMap((s) => STRAPS.map((x) => ({ x: c.x + x, z: s * RAIL.z }))),
    );

  /**
   * The hand straps. `swing(dt, pull, speed)`: pull = the train's acceleration along x (m/s2), speed in m/s. Every
   * strap has its own length of swing, so they never move as one. `held` = the straps somebody holds on to: how much
   * longer each is pulled (its band gives), by its number.
   */
  function straps(group, mat) {
    const list = strapSpots();
    const mesh = many(group, mat, "r151_strap", list.length, "mrtTrainStraps");
    const S = { lean: 0, rate: 0, time: 0, mesh, list, held: new Map() };
    const m = new THREE.Matrix4();
    const e = new THREE.Euler();
    const pull = new THREE.Vector3();
    S.place = function (shake) {
      list.forEach(function (s, i) {
        const own = S.held.has(i) ? 0 : 1;
        const beat = S.time * (5.2 + (i % 5) * 0.23) + i * 1.7;
        e.set(
          own * shake * 0.09 * Math.sin(beat),
          0,
          own * (S.lean + shake * 0.05 * Math.sin(beat * 0.8)),
        );
        mesh.setMatrixAt(
          i,
          m
            .makeRotationFromEuler(e)
            .scale(pull.set(1, S.held.get(i) || 1, 1))
            .setPosition(s.x, RAIL.y, s.z),
        );
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    S.swing = function (dt, pull, speed) {
      const h = Math.min(dt, 0.05);
      const rest = Math.max(-0.42, Math.min(0.42, (-pull / 9.8) * 0.6));
      S.time += h;
      S.rate += ((rest - S.lean) * 34 - S.rate * 2.6) * h; // a pendulum of 0.3 m, damped
      S.lean += S.rate * h;
      S.place(Math.min(1, Math.abs(speed) / 6));
    };
    S.place(0);
    return S;
  }

  /** Everything of the train that moves with it: { near, far, setDoors, straps } (the groups hang in `group`). */
  function build(kit, group) {
    const { near, far } = bodies(kit);
    group.add(near, far);
    return {
      near,
      far,
      setDoors: doors(near, kit.mats.plastic),
      straps: straps(near, kit.mats.shop),
    };
  }

  P.CentreTrainCar = {
    build,
    many,
    RAIL,
    GRIP,
    put,
    DOORS,
    ALL_DOORS,
    TRAIN,
    GAP,
    CAR,
    CARS,
    FLOOR,
    WALL,
    LEAF_Z,
    SLIDE,
    SET,
  };
})((window.KQ = window.KQ || {}));
