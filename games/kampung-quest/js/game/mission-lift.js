/* ============================================================================
 * FILE: mission-lift.js
 * PURPOSE: The "lift" step: a neighbour waits at the kerb, gets in when the hero stops a car beside them, sits in the
 *          front seat for the ride and gets out at the place.
 * BUSINESS CONTEXT: PLAY-035: a taxi ride with a neighbour, the friendly way. It cannot go wrong: they wait as long as it
 *   takes, and stay in the car if the hero steps out.
 * HOW IT FITS: the neighbour's routine is held with `escort` (like a walk home) and their figure is drawn on the seat
 *   while `hidden` keeps them out of everyone's way.
 * DEPENDENCIES: npc-manager.js, vehicle-rig.js (seats), vehicles.js, KQ.Figures (pose, seatDrop), greetings.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  /** The hero's car counts as "stopped beside them" within this distance (m) and below this speed (m/s). */
  const BESIDE = 9;
  const SLOW = 1.2;
  /** A neighbour nearer to the hero than this is not moved to the kerb: that would be seen. */
  const SEEN = 14;
  /** How deep the cushion gives for a tall one (m). */
  const SINK = 0.12;
  const L = { A: null, car: null, fit: 1 };

  /** Hold the neighbour's day while they wait. */
  function hold(A, from) {
    L.A = A;
    A.escort = true;
    A.routineKey = "escort";
    A.talking = false;
    const h = S().player.pos;
    if (!A.hidden && U.dist(A.x, A.z, h.x, h.z) < SEEN) return;
    stand(A, from[0], from[1]);
  }

  /** Stand them on free ground at (x, z). */
  function stand(A, x, z) {
    const spot = G.Collide.freeSpot(S().world.colliders, x, z, 0.35);
    A.hidden = false;
    A.show = 1;
    A.x = spot.x;
    A.z = spot.z;
    A.path = [];
    A.goal = { kind: "wander", x: spot.x, z: spot.z, heading: A.heading };
  }

  /** The front passenger seat of a car (or the first that is not the driver's). */
  function seatOf(car) {
    const seats = G.Rig.seatsOf(car);
    return seats.find((s) => s.kind === "front") || seats.find((s) => s.kind !== "driver");
  }

  /** They get in: a thank-you, the door, and they sit. */
  function board(A, car) {
    L.car = car;
    A.hidden = true;
    A.path = [];
    L.fit = fitFor(A, car);
    G.Audio.play("sit");
    G.Party.pop("All aboard!");
    G.UI.toast(A.name + ": Bismillah, let's go!", "good", 2800);
  }

  /** From the soles' height to the top of the hat as they sit, at full size (m). Read from the figure: hats differ. */
  function sittingTop(A) {
    KQ.Figures.pose(A.rig, "sit", 0, 1);
    return Math.max(...A.rig.drawnPoints().head.map((q) => q[1]));
  }

  /** How much smaller they are drawn so that the hat stays under the roof (as Occupants does for the crowd). */
  function fitFor(A, car) {
    const s = seatOf(car);
    const roof = car.mesh.spec && car.mesh.spec.roof;
    if (!s || !roof) return 1;
    const tall = sittingTop(A) - KQ.Figures.seatDrop(A.rig);
    return Math.min(1, (roof - 0.06 - s.y + SINK) / tall);
  }

  /** Draw them on their seat. */
  function sit(A, car) {
    const s = seatOf(car);
    if (!s) return;
    const at = G.Rig.toWorld(
      car,
      s.x,
      s.y - KQ.Figures.seatDrop(A.rig) * L.fit - (L.fit < 1 ? SINK : 0),
      s.z,
    );
    A.group.visible = true;
    A.group.matrixWorldAutoUpdate = true;
    A.group.scale.setScalar(L.fit);
    A.group.position.set(at.x, at.y, at.z);
    A.group.rotation.y = car.sim.heading + (s.heading || 0);
    A.x = at.x;
    A.z = at.z;
  }

  /** They get out beside the car, and their day goes on. */
  function alight(A) {
    if (L.car) {
      const s = seatOf(L.car) || { x: 1 };
      const at = G.Rig.toWorld(L.car, Math.sign(s.x || 1) * 1.9, 0, 0);
      stand(A, at.x, at.z);
      A.group.scale.setScalar(1);
    }
    L.car = null;
  }

  /** Somebody else drives this car away: the passenger gets out first and waits where they stand. */
  function letOut(car) {
    if (L.A && L.car === car) alight(L.A);
  }

  /** Let the neighbour go. */
  function end() {
    const A = L.A;
    if (!A) return;
    alight(A);
    A.escort = false;
    A.routineKey = "";
    L.A = null;
    G.Npcs.invalidate(S().npcs);
  }

  /** The car the hero drives, when it is one, or null. */
  function heroCar() {
    return G.Vehicles.kind() === "car" ? G.Vehicles.current() : null;
  }

  /** At the place, slow enough: the ride is over. */
  function arrive(o, car) {
    if (U.dist(car.sim.x, car.sim.z, o.at[0], o.at[1]) > o.r || Math.abs(car.sim.speed) > SLOW)
      return;
    const A = L.A;
    alight(A);
    G.Npcs.wave(A, 4);
    G.Greetings.say(A.id, "Terima kasih! What a ride!", 0.4, 3.4);
    end();
    G.MissionFlow.notify({ type: "lift", target: o.target });
  }

  /** Per frame, with the tracker's progress (or null). */
  function update(p) {
    const o = p ? p.options.find((x) => x.type === "lift") : null;
    if (!o) return end();
    const A = S().npcs.byId[o.who];
    if (!A) return;
    if (L.A !== A) hold(A, o.from);
    A.idleT = 1; // they wait, never wander off
    if (L.car) sit(A, L.car);
    if (p.paused) return;
    const car = heroCar();
    if (!car) return;
    if (L.car === car) return arrive(o, car);
    const beside = U.dist(A.x, A.z, car.sim.x, car.sim.z) < BESIDE;
    if (!L.car && beside && Math.abs(car.sim.speed) < SLOW) board(A, car);
  }

  /** Where to go: the car, then the neighbour, then the place. */
  function target(o) {
    const car = heroCar();
    if (L.car && L.car !== car) return { x: L.car.sim.x, z: L.car.sim.z };
    if (L.car) return { x: o.at[0], z: o.at[1] };
    if (!car) return G.MissionCourse.target({ type: "mount", ride: ["car"] });
    return L.A ? { x: L.A.x, z: L.A.z } : null;
  }

  /** Test hook: clear air between the hat and the roof (m), or null while nobody is aboard. */
  function under() {
    if (!L.car) return null;
    const { group, rig } = L.A;
    const top = Math.max(...rig.drawnPoints().head.map((q) => q[1])) * group.scale.y;
    return L.car.y + L.car.mesh.spec.roof - (group.position.y + top);
  }

  G.MissionLift = {
    update,
    target,
    letOut,
    debug: () => ({ who: L.A && L.A.id, aboard: Boolean(L.car), fit: L.fit, under: under() }),
  };
})((window.KQ = window.KQ || {}));
