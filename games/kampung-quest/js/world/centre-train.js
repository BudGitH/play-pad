/* Kampung Quest — the MRT train (KQ.WorldParts.CentreTrain): three furnished cars (centre-train-car.js) on the viaduct
   that shuttle between the two stations, dwelling at each platform with the middle car's doors open. One merged mesh
   set plus four door leaves. The position is a pure function of a small state machine stepped by world.update(dt),
   so `?still` tests drive it with __kq.step. The hero ride (game/mrt.js) takes the state machine over with hold(),
   setX() and setDoors(), then hands it back with release(). Generic livery, no real brand. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Car = () => P.CentreTrainCar;
  const CAR = 11.5;
  const CARS = 3;
  const DWELL = 16;
  const TRAVEL = 14;
  const RAIL = 0.05; // the cars sit this far above the deck
  /** Door centres in the train frame (every car has two on each side). */
  const DOORS = [-14.9, -8.1, -3.4, 3.4, 8.1, 14.9];

  /** Build the train mesh (centred at x = 0), parent group at (0, deck + RAIL, trackZ). */
  function mesh(kit) {
    const B = new P.Batch(P.Materials.UV_SCALES);
    const total = CAR * CARS;
    for (let i = 0; i < CARS; i++)
      Car().build(
        B,
        -total / 2 + CAR * (i + 0.5),
        i === 0 ? -1 : i === CARS - 1 ? 1 : 0,
        i === 1,
        i,
      );
    const g = new THREE.Group();
    g.name = "mrtTrain";
    B.build(kit.mats, g);
    g.traverse((o) => (o.castShadow = o.receiveShadow = o.isMesh));
    return g;
  }

  /** The four sliding leaves of the middle car's platform-side doors: [{ mesh, home, dir }]. */
  function leaves(kit, group) {
    const geo = new THREE.BoxGeometry(Car().GAP, 1.9, 0.07);
    const mat = kit.mats.plastic.clone();
    mat.color.set(0xdfe3e8);
    const out = [];
    Car().DOORS.forEach((d) =>
      [-1, 1].forEach((half) => {
        const m = new THREE.Mesh(geo, mat);
        const home = d + half * (Car().GAP / 2);
        m.position.set(home, Car().FLOOR + 0.95, Car().WALL);
        m.castShadow = true;
        group.add(m);
        out.push({ mesh: m, home, dir: half });
      }),
    );
    return out;
  }

  /** x of the train centre for a state: dwelling at a station or between the two. */
  function xOf(t, from, to) {
    const k = Math.min(1, Math.max(0, t));
    return from + (to - from) * (k * k * (3 - 2 * k));
  }

  /** Put the model at the train's x and slide the door leaves open (doors = 1) or shut (0). */
  function placeModel(group, door, S) {
    group.position.x = S.x;
    door.forEach((d) => (d.mesh.position.x = d.home + d.dir * (Car().GAP / 2 + 0.05) * S.doors));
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
    const group = mesh(kit);
    const door = leaves(kit, group);
    const st = M.stations.map((s) => ({ id: s.id, x: s.gate.x }));
    const S = startState(st);
    group.position.set(S.x, M.deckY + RAIL, M.trackZ);
    const place = () => placeModel(group, door, S);
    const stopAt = (id) => stopAtStation(S, st, id, place);
    place();
    return {
      group,
      stations: st,
      stopAt,
      update(dt) {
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
