/* Kampung Quest — the MRT train on its line (KQ.WorldParts.CentreTrain): three furnished cars (centre-train-car.js) on
   the viaduct that shuttle between the stations, dwelling at each platform with every platform-side door open. The
   platform screen doors of all stations are ONE InstancedMesh that opens with the train, the platforms' ceiling fans
   another; what the displays say is centre-train-screens.js. The position is a pure function of a small state machine
   stepped by world.update(dt), so `?still` tests drive it with __kq.step. The hero ride (game/mrt.js) takes the state
   machine over with hold(), setX() and setDoors(), then hands it back with release(). The station escalators' moving
   steps (escalator.js) ride on the same update (`train.escalators`), because this object is the world's one per-frame
   mesh owner for the line. No operator's logo, no car numbers. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Car = () => P.CentreTrainCar;
  const DWELL = 16;
  const TRAVEL = 14;
  /** Half the length of the train. */
  const TRAIN_HALF = (P.CentreTrainCar.CAR * P.CentreTrainCar.TRAIN.length) / 2;
  const RAIL = 0.05; // the cars sit this far above the deck
  /** Door centres in the train frame. */
  const DOORS = P.CentreTrainCar.ALL_DOORS;
  /** Half the height of a platform screen door. */
  const DOOR_MID = 0.725;
  /** Beyond this many metres from the train's side its plain version is drawn; doors, fans and boards of a platform too. */
  const NEAR = 62;

  /** The platform screen doors of every station (world frame): `set(S)` opens those the train stands at. */
  function screenDoors(kit, root, M, stations) {
    const C = Car();
    const n = DOORS.length * 2;
    const mesh = C.many(
      root,
      kit.mats.plastic,
      "ew_psd_door",
      n * stations.length,
      "mrtTrainScreenDoors",
    );
    const y = P.CentreMrt.platY(M) + DOOR_MID;
    const z = P.CentreMrt.psdZ(M);
    let shown = "";
    return {
      mesh,
      set(S) {
        const now = S.doors ? S.doors + "@" + S.x : "shut";
        if (now === shown) return;
        shown = now;
        stations.forEach(function (st, si) {
          const k = Math.abs(S.x - st.x) < 0.5 ? S.doors : 0;
          DOORS.forEach((d, i) =>
            [-1, 1].forEach((half, j) =>
              C.put(mesh, si * n + i * 2 + j, st.x + d + half * (C.GAP / 2 + C.SLIDE * k), y, z),
            ),
          );
        });
        mesh.instanceMatrix.needsUpdate = true;
      },
    };
  }

  /** The big ceiling fans of the platforms, turning slowly. spots: [{ x, y, z }] (the middle of the blades). */
  function fans(kit, root, spots) {
    const mesh = Car().many(root, kit.mats.metal, "ew_fan_blades", spots.length, "mrtTrainFans");
    let turn = 0;
    const m = new THREE.Matrix4();
    const spin = function (dt) {
      turn = (turn + dt * 2.4) % (Math.PI * 2);
      spots.forEach((s, i) =>
        mesh.setMatrixAt(i, m.makeRotationY(turn + i).setPosition(s.x, s.y, s.z)),
      );
      mesh.instanceMatrix.needsUpdate = true;
    };
    spin(0);
    return { mesh, spin };
  }

  /** What the displays say now (see centre-train-screens.js): the next stop, the last one, each platform's wait. */
  function displays(S, st) {
    const near = S.moving || S.held ? S.next : S.i;
    const at = S.held ? S.doors > 0 && Math.abs(S.x - st[S.next].x) < 0.5 : !S.moving;
    const dir = S.dir;
    return {
      at,
      dir,
      stop: { name: st[near].name, code: st[near].code },
      last: st[dir > 0 ? st.length - 1 : 0].name,
      boards: st.map((_, i) => ({ line: waitAt(S, st, i, at, near) })),
    };
  }

  /** The line on station `i`'s board. */
  function waitAt(S, st, i, at, near) {
    if (i === near) return at ? "At platform" : "Arriving";
    const n = st.length;
    const from = near;
    const ahead = S.dir > 0 ? i > from : i < from;
    const end = S.dir > 0 ? n - 1 : 0;
    const legs = ahead ? Math.abs(i - from) : Math.abs(end - from) + Math.abs(end - i);
    return legs * 2 + " min";
  }

  /** x of the train centre for a state: dwelling at a station or between the two. */
  function xOf(t, from, to) {
    const k = Math.min(1, Math.max(0, t));
    return from + (to - from) * (k * k * (3 - 2 * k));
  }

  /** Put the model at the train's x, slide every door leaf open (doors = 1) or shut (0), bring the displays up to date. */
  function placeModel(o) {
    o.car.position.x = o.S.x;
    if (o.doors !== o.S.doors) o.cars.setDoors((o.doors = o.S.doors));
    o.psd.set(o.S);
    o.screens.show(displays(o.S, o.st));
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
        S.next = S.i + S.dir;
        S.t = 0;
      }
      return;
    }
    const to = S.next;
    S.x = xOf(S.t / TRAVEL, st[S.i].x, st[to].x);
    S.doors = 0;
    if (S.t >= TRAVEL) dwellAt(S, st, to);
  }

  /** The train stands in station index `i`, the doors just starting to open. */
  function dwellAt(S, st, i) {
    S.i = S.next = i;
    S.x = st[i].x;
    S.moving = false;
    S.t = 0;
    S.doors = 0.01;
  }

  /** Park the train dwelling in station `id` with the doors open, going on the way it went (`place` redraws it). */
  function stopAtStation(S, st, id, place) {
    const i = st.findIndex((s) => s.id === id);
    if (i < 0) return;
    dwellAt(S, st, i);
    if (i === 0) S.dir = 1;
    if (i === st.length - 1) S.dir = -1;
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
    return { i, next: i, moving: false, t: 0, x: st[i].x, dir: -1, held: false, doors: 1 };
  }

  /** How hard the train pulls and how fast it runs, measured from where it was last frame; seen by the straps when `near`. */
  function motion(o, dt, near) {
    const F = o.felt;
    if (dt <= 0) return;
    let v = (o.S.x - F.x) / dt;
    if (Math.abs(v) > 90) F.v = F.pull = v = 0; // it was put somewhere else: nobody felt that
    const pull = (v - F.v) / dt;
    F.pull += (pull - F.pull) * Math.min(1, dt * 8);
    Object.assign(F, { x: o.S.x, v });
    if (near) o.cars.straps.swing(dt, F.pull, v);
  }

  /** The parts worth drawing from `at` (the hero): the furnished train or its plain version, a platform's moving things. */
  function level(o, at, dt) {
    if (!at) return;
    const d = Math.max(0, Math.abs(at.x - o.S.x) - TRAIN_HALF);
    const near = Math.hypot(d, at.z - o.car.position.z) < NEAR;
    o.cars.near.visible = o.screens.train.visible = near;
    o.cars.far.visible = !near;
    const off = (v, lo, hi) => Math.max(0, lo - v, v - hi);
    const by = o.st.some(
      ({ box: b }) => Math.hypot(off(at.x, b.x0, b.x1), off(at.z, b.z0, b.z1)) < NEAR,
    );
    o.psd.mesh.visible = o.fans.mesh.visible = o.screens.platform.visible = by;
    if (by) o.fans.spin(dt);
    motion(o, dt, near);
  }

  /**
   * The shuttle. Stations come from the layout (west to east). The train starts dwelling at the east one.
   * @returns {object} see api()
   */
  function create(kit, M) {
    const car = new THREE.Group();
    car.name = "mrtTrain";
    const root = new THREE.Group();
    root.name = "mrtLine";
    root.add(car);
    const cars = Car().build(kit, car);
    const st = M.stations.map((s) => ({
      id: s.id,
      x: s.gate.x,
      name: P.CentreMrt.title(s),
      code: s.code,
      box: s.platform,
    }));
    const psd = screenDoors(kit, root, M, st);
    const hung = P.CentreMrt.hung(M);
    const screens = P.CentreTrainScreens.create(hung.boards);
    car.add(screens.train);
    root.add(screens.platform);
    const S = startState(st);
    const o = { root, car, cars, st, psd, screens, fans: fans(kit, root, hung.fans), S };
    o.esc = P.Escalator.create(kit, M);
    root.add(o.esc.mesh);
    o.felt = { x: S.x, v: 0, pull: 0 };
    car.position.set(S.x, M.deckY + RAIL, M.trackZ);
    o.place = () => placeModel(o);
    o.place();
    return api(o);
  }

  /** The ride takes the train over (toward station `id`, for the displays) or gives it back. */
  function hold(S, st, on, id) {
    S.held = Boolean(on);
    const to = st.findIndex((s) => s.id === id);
    if (to < 0) return;
    if (st[to].x !== S.x) S.dir = st[to].x > S.x ? 1 : -1;
    S.next = to;
  }

  /** The object `create` hands out: the group, the per-frame update and the hooks the ride and the tests use. */
  function api(o) {
    const { S, st, esc, place } = o;
    const stopAt = (id) => stopAtStation(S, st, id, place);
    return {
      group: o.root,
      car: o.car,
      cars: o.cars,
      screens: o.screens,
      stations: st,
      escalators: esc,
      stopAt,
      update(dt, at) {
        esc.update(dt, at);
        if (!S.held) {
          advance(S, st, dt);
          place();
        }
        level(o, at, dt);
      },
      hold: (on, id) => hold(S, st, on, id),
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

  P.CentreTrain = { create, DOORS, RAIL };
})((window.KQ = window.KQ || {}));
