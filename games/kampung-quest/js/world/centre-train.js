/* Kampung Quest — the MRT train (KQ.WorldParts.CentreTrain): three furnished cars (centre-train-car.js) on the viaduct
   that shuttle between the two stations, dwelling at each platform with every platform-side door open. One merged mesh
   set, ONE InstancedMesh for the 12 sliding door leaves of the train and ONE for the platform screen doors' leaves of
   both stations (they open with the train when it stands at their platform). The position is a pure function of a
   small state machine stepped by world.update(dt), so `?still` tests drive it with __kq.step. The hero ride
   (game/mrt.js) takes the state machine over with hold(), setX() and setDoors(), then hands it back with release().
   The station escalators' moving steps (escalator.js) ride on the same update (`train.escalators`), because this
   object is the world's one per-frame mesh owner for the line. Generic livery, no real brand. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Car = () => P.CentreTrainCar;
  const CAR = 11.5;
  const CARS = 3;
  const DWELL = 16;
  const TRAVEL = 14;
  const RAIL = 0.05; // the cars sit this far above the deck
  const OPEN = 0.75; // how far a door leaf slides (its own width: it clears the opening)
  /** Door centres in the train frame (every car has two on each side). */
  const DOORS = [-14.9, -8.1, -3.4, 3.4, 8.1, 14.9];
  const TRAIN_DOORS = DOORS;

  /** Build the train mesh (centred at x = 0), parent group at (0, deck + RAIL, trackZ). */
  function mesh(kit) {
    const B = new P.Batch(P.Materials.UV_SCALES);
    const total = CAR * CARS;
    for (let i = 0; i < CARS; i++)
      Car().build(B, -total / 2 + CAR * (i + 0.5), i === 0 ? -1 : i === CARS - 1 ? 1 : 0, i);
    const g = new THREE.Group();
    g.name = "mrtTrain";
    B.build(kit.mats, g);
    g.traverse((o) => (o.castShadow = o.receiveShadow = o.isMesh));
    return g;
  }

  /** A train door leaf (0.75 x 1.9 m, origin at its centre): white skin, red band, tinted window. */
  function trainLeafGeo() {
    return P.Escalator.boxGeometry([
      [[-0.375, -0.95, -0.035, 0.375, 0.95, 0.035], 0xdfe3e8],
      [[-0.375, -0.4, -0.04, 0.375, -0.15, 0.04], 0xc0392b],
      [[-0.3, 0.0, -0.042, 0.3, 0.8, 0.042], 0x20303c],
    ]);
  }

  /** A platform screen door leaf (0.75 x 1.45 m, origin at its centre): solid lower part, yellow foot, tinted glass, rail. */
  function psdLeafGeo() {
    return P.Escalator.boxGeometry([
      [[-0.375, -0.725, -0.04, 0.375, 0.075, 0.04], 0xe9ecef],
      [[-0.375, -0.725, -0.045, 0.375, -0.625, 0.045], 0xf2c230],
      [[-0.33, 0.1, -0.045, 0.33, 0.66, 0.045], 0x44606f],
      [[-0.375, 0.665, -0.05, 0.375, 0.725, 0.05], 0x2f3338],
    ]);
  }

  /** An InstancedMesh of `n` leaves that is never frustum-culled (its leaves are spread along the line). */
  function leafMesh(geo, mat, n, name) {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.name = name;
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = true;
    return m;
  }

  /** Door leaf homes: per door centre `d`, the two leaves {x (home), dir} (left slides -x, right slides +x). */
  function homes(centres) {
    const out = [];
    centres.forEach((d) =>
      [-1, 1].forEach((half) => out.push({ x: d + half * (Car().GAP / 2), dir: half })),
    );
    return out;
  }

  /** Write one leaf's translation (the leaf meshes carry no rotation or scale). */
  function putLeaf(mesh, k, x, y, z) {
    const a = mesh.instanceMatrix.array;
    a.fill(0, k * 16, k * 16 + 16);
    a[k * 16] = a[k * 16 + 5] = a[k * 16 + 10] = a[k * 16 + 15] = 1;
    a[k * 16 + 12] = x;
    a[k * 16 + 13] = y;
    a[k * 16 + 14] = z;
  }

  /** The train's 12 leaves (in the car group's frame) and every station's screen-door leaves (world frame). */
  function leaves(kit, group, root, M, stations) {
    const train = homes(TRAIN_DOORS);
    const tm = leafMesh(trainLeafGeo(), kit.mats.plastic, train.length, "mrtTrainDoors");
    group.add(tm);
    const mid = homes(TRAIN_DOORS);
    const psdGeo = psdLeafGeo();
    const pm = leafMesh(psdGeo, kit.mats.plastic, mid.length * stations.length, "mrtScreenDoors");
    root.add(pm);
    const y = P.CentreMrt.platY(M) + 0.725;
    return { tm, pm, train, psd: mid, psdY: y, psdZ: P.CentreMrt.psdZ(M) };
  }

  /** Slide the leaves for door opening `k` (train) and `psdK[i]` (station i's screen doors), then flag the buffers. */
  function placeLeaves(L, S, stations) {
    const z = Car().LEAF_Z;
    const y = Car().FLOOR + 0.95;
    L.train.forEach((l, i) => putLeaf(L.tm, i, l.x + l.dir * OPEN * S.doors, y, z));
    stations.forEach((st, si) => {
      const k = Math.abs(S.x - st.x) < 0.5 ? S.doors : 0;
      L.psd.forEach((l, i) =>
        putLeaf(L.pm, si * L.psd.length + i, st.x + l.x + l.dir * OPEN * k, L.psdY, L.psdZ),
      );
    });
    L.tm.instanceMatrix.needsUpdate = true;
    L.pm.instanceMatrix.needsUpdate = true;
  }

  /** x of the train centre for a state: dwelling at a station or between the two. */
  function xOf(t, from, to) {
    const k = Math.min(1, Math.max(0, t));
    return from + (to - from) * (k * k * (3 - 2 * k));
  }

  /** Put the model at the train's x and slide every door leaf open (doors = 1) or shut (0). */
  function placeModel(group, L, S, stations) {
    group.position.x = S.x;
    placeLeaves(L, S, stations);
  }

  /** One tick of the shuttle: dwell with the doors open, close them, run to the next station. */
  function advance(S, st, dt) {
    S.t += dt;
    if (!S.moving) {
      S.doors = Math.min(1, S.doors + dt * 0.8);
      if (S.t >= DWELL - 1.2) S.doors = Math.max(0, S.doors - dt * 1.6);
      if (S.t >= DWELL) {
        if (S.i + S.dir < 0 || S.i + S.dir >= st.length) S.dir = -S.dir;
        S.moving = true;
        S.t = 0;
      }
      return;
    }
    const to = S.i + S.dir;
    S.x = xOf(S.t / TRAVEL, st[S.i].x, st[to].x);
    S.doors = 0;
    if (S.t >= TRAVEL) dwellAt(S, st, to);
  }

  /** The train stands in station index `i`, the doors just starting to open. */
  function dwellAt(S, st, i) {
    S.i = i;
    S.x = st[i].x;
    S.moving = false;
    S.t = 0;
    S.doors = 0.01;
  }

  /** Park the train dwelling in station `id` with the doors open (`place` redraws it). */
  function stopAtStation(S, st, id, place) {
    const i = st.findIndex((s) => s.id === id);
    if (i < 0) return;
    dwellAt(S, st, i);
    S.dir = i === 0 ? 1 : -1;
    S.doors = 1;
    place();
  }

  /** The numbers the hooks and tests read. */
  function snapshot(S, st) {
    return {
      at: S.moving || S.held ? null : st[S.i].id,
      moving: S.moving,
      held: S.held,
      x: Number(S.x.toFixed(2)),
      dir: S.dir,
      doors: Number(S.doors.toFixed(2)),
      t: Number(S.t.toFixed(2)),
    };
  }

  /** The train starts dwelling at the east station with its doors open. */
  function startState(st) {
    const i = st.length - 1;
    return { i, moving: false, t: 0, x: st[i].x, dir: -1, held: false, doors: 1 };
  }

  /**
   * The shuttle. Stations come from the layout (west to east). The train starts dwelling at the east one.
   * @returns {object} `{ group, update, stopAt, hold, setX, setDoors, release, state }`
   */
  function create(kit, M) {
    const car = mesh(kit);
    const root = new THREE.Group();
    root.name = "mrtLine";
    root.add(car);
    const st = M.stations.map((s) => ({ id: s.id, x: s.gate.x }));
    const L = leaves(kit, car, root, M, st);
    const esc = P.Escalator.create(kit, M);
    root.add(esc.mesh);
    const S = startState(st);
    car.position.set(S.x, M.deckY + RAIL, M.trackZ);
    const place = () => placeModel(car, L, S, st);
    place();
    return api({ root, car, st, esc, S, place });
  }

  /** The object `create` hands out: the group, the per-frame update and the hooks the ride and the tests use. */
  function api(o) {
    const { S, st, esc, place } = o;
    const stopAt = (id) => stopAtStation(S, st, id, place);
    return {
      group: o.root,
      car: o.car,
      stations: st,
      escalators: esc,
      stopAt,
      update(dt, at) {
        esc.update(dt, at);
        if (S.held) return;
        advance(S, st, dt);
        place();
      },
      hold: (on) => void (S.held = Boolean(on)),
      setX(x) {
        S.x = x;
        place();
      },
      setDoors(k) {
        S.doors = Math.max(0, Math.min(1, k));
        place();
      },
      release(id) {
        S.held = false;
        stopAt(id);
      },
      state: () => snapshot(S, st),
    };
  }

  P.CentreTrain = { create, CAR, CARS, DWELL, TRAVEL, DOORS, RAIL };
})((window.KQ = window.KQ || {}));
