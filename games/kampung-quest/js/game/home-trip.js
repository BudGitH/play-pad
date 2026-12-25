/* ============================================================================
 * FILE: home-trip.js
 * PURPOSE: The three home trips as scripted scenes (G.HomeTrip): UP (call the lobby lift, doors open,
 *          walk in, doors close, the car rises with a floor counter and a ding, doors open on the
 *          corridor), DOWN (the same in reverse, out to the street lobby) and LEAVE (out of the flat
 *          door to the corridor). One tap each; the hero is held and the camera frames the lift.
 * BUSINESS CONTEXT: PLAY-016 H1, H2, H4, H7 (a realistic way in and out, at most 2 taps a step).
 * DEPENDENCIES: home.js, home-seq.js, camera.js, audio.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const Q = () => G.HomeSeq;
  const PI = Math.PI;
  /** Seconds the car takes per floor. */
  const PER_FLOOR = 0.36;

  /** Add or remove the closed-door barrier of the interior lift on the live colliders. */
  function block(on) {
    const h = G.Home.home();
    const list = S().world.colliders;
    const i = list.indexOf(h.liftBlock);
    if (on && i === -1) list.push(h.liftBlock);
    if (!on && i !== -1) list.splice(i, 1);
  }

  /** Frame the lift car from behind the hero (a close shot that follows him). */
  function carShot() {
    G.Camera.shot({
      target: S().player.pos,
      yaw: PI / 4,
      pitch: 0.7,
      dist: 3.8,
      lift: 0.7,
      rate: 6,
    });
  }

  /** The doors step of the street lift. */
  const street = (to, ding) => Q().doors(() => G.Home.home().street.doors, to, 0.8, ding);
  /** The doors step of the interior lift (the barrier follows them). */
  function inner(to, ding) {
    const s = Q().doors(() => G.Home.home().doors, to, 0.9, ding);
    const begin = s.start;
    s.start = function () {
      if (to > 0) block(false);
      begin();
    };
    s.end = () => block(to === 0);
    return s;
  }

  /** The floor counter step: the display counts from `a` to `b` (up or down). */
  function counter(a, b) {
    const dir = b > a ? 1 : -1;
    let last = 0;
    return {
      dur: Math.abs(b - a) * PER_FLOOR + 0.2,
      start() {
        last = a;
        G.Home.home().showFloor(a, dir);
      },
      tick(k) {
        const n = a + dir * Math.min(Math.abs(b - a), Math.floor(k * (Math.abs(b - a) + 0.2)));
        if (n === last) return;
        last = n;
        G.Home.home().showFloor(n, dir);
      },
      end() {
        G.Home.home().showFloor(b, 0);
      },
    };
  }

  /** Cut to the inside of the lift car (doors shut, floor 1). */
  function intoCar() {
    return {
      dur: 0.05,
      start() {
        const h = G.Home.home().build();
        G.Home.enter(h.spots.carIn);
        h.doors.set(0);
        block(true);
        h.showFloor(1, 0);
        carShot();
      },
    };
  }

  /** Cut to the street lobby: doors open, hero in the cavity, facing out. */
  function intoStreet() {
    return {
      dur: 0.05,
      start() {
        const st = G.Home.home().street;
        G.Home.leave();
        st.doors.set(1);
        G.Home.place(Object.assign({}, st.cavity, { heading: st.out.heading }));
      },
    };
  }

  /** The steps from the lobby doorstep to standing in the street lift, doors closed. */
  function boardStreet(st) {
    return [
      Q().walk(st.stand),
      Q().turn(st.stand.heading, 0.25),
      street(1, true),
      Q().walk(st.cavity),
      Q().turn(st.out.heading, 0.35),
      street(0, false),
    ];
  }

  /** Up from the lift with this action id: one comes down again where one went up. */
  function upFrom(id) {
    const h = G.Home.home();
    h.street = h.streets[id] || h.street;
    up();
  }

  /** Up: lobby -> corridor. `done` runs when the hero is free again. */
  function up(done) {
    const h = G.Home.home();
    h.build();
    const top = h.topFloor;
    G.Player.lock(S().player, null, "idle");
    const c = h.spots;
    const steps = boardStreet(h.street).concat([
      Q().fade(true, 0.4),
      intoCar(),
      Q().fade(false, 0.4),
      counter(1, top),
      inner(1, true),
      Q().walk({ x: c.carDoor.x, z: c.lobby.z }),
      Q().turn(PI / 2, 0.4),
      inner(0, false),
    ]);
    Q().play(steps, () => finish(PI / 2, done), "up");
  }

  /** Hand the hero back: free, camera behind, hint. */
  function finish(heading, done) {
    const P = S().player;
    G.Player.release(P);
    G.Home.state.car = false;
    G.Camera.clearShot();
    G.Home.dollCam();
    G.Camera.snapBehind(heading === undefined ? P.heading : heading);
    if (done) done();
  }

  /** Down: corridor lift doorstep -> street lobby. */
  function down(done) {
    const h = G.Home.home();
    const c = h.spots;
    G.Player.lock(S().player, null, "idle");
    const steps = [
      Q().walk(c.liftCall),
      Q().turn(PI, 0.3),
      inner(1, true),
      Q().walk(c.carIn),
      Q().turn(0, 0.35),
      { dur: 0.05, start: carShot },
      inner(0, false),
      counter(h.topFloor, 1),
      Q().fade(true, 0.4),
      intoStreet(),
      Q().fade(false, 0.4),
      Q().walk(h.street.out),
      street(0, false),
    ];
    Q().play(steps, () => finish(h.street.out.heading, done), "down");
  }

  /** Leave: out of the flat door into the corridor, facing the lift. */
  function leaveFlat(done) {
    const c = G.Home.home().spots;
    G.Player.lock(S().player, null, "idle");
    const steps = [
      Q().walk({ x: c.flatIn.x, z: c.flatIn.z + 0.8 }),
      Q().walk(c.flatDoorOut),
      Q().turn(-PI / 2, 0.4),
    ];
    Q().play(steps, () => finish(-PI / 2, done), "leave");
  }

  G.HomeTrip = { up, upFrom, down, leaveFlat, block };
})((window.KQ = window.KQ || {}));
