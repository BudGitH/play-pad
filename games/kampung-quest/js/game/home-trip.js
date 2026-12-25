/* ============================================================================
 * FILE: home-trip.js
 * PURPOSE: The three home trips as scripted scenes (G.HomeTrip): UP (press the call button in the lobby, the
 *          lift comes down, doors open, walk in, ride: lift-ride.js, step out on the corridor), DOWN (the same
 *          in reverse, out to the street lobby) and LEAVE (out of the flat door to the corridor). One tap each;
 *          the hero is held; "Skip" is there all the way.
 * BUSINESS CONTEXT: PLAY-016 H1, H2, H4, H7; PLAY-037 L1-L5.
 * DEPENDENCIES: home.js, home-seq.js, lift-ride.js, ride-ui.js, camera.js, audio.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const P = KQ.WorldParts;
  const Q = () => G.HomeSeq;
  const PI = Math.PI;
  /** The lift outside: seconds a storey while it comes to fetch the hero, and at most so many storeys away. */
  const FETCH = 0.42;
  const AWAY = 4;
  /** How far the camera stands from the lift doors (as in Camera.shot). */
  const LOBBY = 2.9;

  /** Add or remove the closed-door barrier of the interior lift on the live colliders. */
  function block(on) {
    const h = G.Home.home();
    const list = S().world.colliders;
    const i = list.indexOf(h.liftBlock);
    if (on && i === -1) list.push(h.liftBlock);
    if (!on && i !== -1) list.splice(i, 1);
  }

  /** The doors step of the street lift. */
  const street = (to, ding) => Q().doors(() => G.Home.home().street.doors, to, 0.9, ding);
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

  /** Press the call button: it lights up, and the display shows the lift coming from `from` to `to`. `lift()` = whose display. */
  function call(lift, from, to, way) {
    const dir = Math.sign(to - from);
    return {
      dur: 0.3 + Math.abs(to - from) * FETCH,
      start() {
        G.Audio.play("tap");
        lift().light(way);
        lift().show(from, dir);
      },
      tick(k) {
        const n = from + dir * Math.floor(k * Math.abs(to - from) + 1e-6);
        lift().show(n, n === to ? 0 : dir);
      },
      end: () => lift().light(0),
    };
  }

  /** Cut to the inside of the lift car (doors shut, storey 1). */
  function intoCar() {
    return {
      dur: 0.05,
      start() {
        const h = G.Home.home().build();
        G.Home.enter(h.spots.carIn);
        Object.assign(h.doors, { name: h.street.name, floors: h.street.floors });
        h.doors.set(0);
        block(true);
        h.showFloor(1, 0);
        G.LiftRide.shot();
      },
    };
  }

  /** Cut to the street lobby: hero in the car, facing out, the doors about to open. */
  function intoStreet() {
    return {
      dur: 0.05,
      start() {
        const st = G.Home.home().street;
        G.Home.leave();
        st.doors.set(0);
        st.doors.show(1, 0);
        G.Home.place(Object.assign({}, st.cavity, { heading: st.out.heading }));
      },
    };
  }

  /** Wait until the models of the home are there; Skip waits for them too. Without them (no network) back into the street. */
  const models = () => ({
    must: true,
    run() {
      const h = G.Home.home();
      if (h.ready() && !h.whole()) turnBack(h.street);
      return h.whole();
    },
  });

  /** The home could not be fetched: the doors open again and the hero steps out where he got in. */
  function turnBack(st) {
    const steps = [
      Q().fade(false, 0.4),
      street(1, true),
      Q().walk(st.out),
      Q().turn(st.out.heading, 0.2),
      street(0, false),
    ];
    Q().play(steps, () => finish(st.out.heading), "back");
    G.UI.toast("The lift is resting. Try again in a little while.", "hint", 4200);
  }

  /** Seen from the lobby, a little from the side: the doors, the hero before them and in the lift, and the doors shut on him. `side` = how far from the side (rad). */
  const lobbyShot = (st, cut, side = 0.4) => ({
    dur: 0.01,
    start() {
      const { x, z, heading } = st.stand;
      const at = { x, y: S().player.pos.y, z };
      const { yaw } = G.CamScene.plan([at, st.out], heading + side, LOBBY * G.Camera.FIG, 0.8);
      G.Camera.shot({
        target: S().player.pos,
        yaw,
        pitch: 0.12,
        dist: LOBBY,
        lift: 0.75,
        rate: 3,
        open: true,
        near: 2.6,
        cut: Boolean(cut),
      });
    },
  });

  /** Out of the lift: the hero turns to where the camera has room behind him (the wall is at his back), and it comes round. */
  function comeRound(way) {
    return {
      dur: 0.9,
      start() {
        const { colliders, group: occluders } = S().world;
        const hero = S().player;
        const at = { colliders, occluders, groundY: hero.pos.y };
        way.heading = G.Camera.openHeading(hero.heading, hero.pos, at);
        const turn = Q().turn(way.heading, 0.9);
        turn.start();
        this.tick = turn.tick;
        const shot = {
          target: hero.pos,
          yaw: way.heading,
          pitch: 0.2,
          dist: 2.7,
          rate: 4,
          near: 2.6,
        };
        G.Camera.shot(shot);
      },
    };
  }

  /** The steps from the lobby doorstep to standing in the street lift, doors closed. */
  function boardStreet(st) {
    return [
      lobbyShot(st),
      Q().walk(st.call),
      Q().turn(st.call.heading, 0.2),
      call(() => st.doors, 1 + Math.min(AWAY, st.floors - 1), 1, 1),
      street(1, true),
      lobbyShot(st, false, 0), // round to the front: else the door leaf hides him inside
      Q().walk(st.stand),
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

  /** The Skip button of a trip. */
  const skippable = (on) => G.RideUI.skip(on, "Skip the lift ride", () => G.HomeSeq.skip(), "Skip");

  /** Up: lobby -> corridor. `done` runs when the hero is free again. */
  function up(done) {
    const h = G.Home.home();
    h.fetch();
    G.Player.lock(S().player, null, "idle");
    skippable(true);
    const c = P.HomePlan.SPOTS;
    const at = (s) => ({ x: s.x + h.origin.x, z: s.z + h.origin.z });
    const steps = boardStreet(h.street).concat([
      Q().fade(true, 0.4),
      models(),
      intoCar(),
      Q().fade(false, 0.4),
      G.LiftRide.step(1, h.topFloor),
      Q().walk(at({ x: c.carDoor.x, z: c.lobby.z })),
      Q().turn(PI / 2, 0.4),
      inner(0, false),
    ]);
    Q().play(steps, () => finish(PI / 2, done), "up");
  }

  /** Hand the hero back: free, camera behind, hint. */
  function finish(heading, done) {
    const hero = S().player;
    skippable(false);
    G.Player.release(hero);
    G.Camera.clearShot();
    G.Home.dollCam();
    G.Camera.snapBehind(heading === undefined ? hero.heading : heading);
    if (done) done();
  }

  /** Down: corridor lift doorstep -> street lobby. */
  function down(done) {
    const h = G.Home.home();
    const c = h.spots;
    const way = { heading: h.street.out.heading };
    G.Player.lock(S().player, null, "idle");
    skippable(true);
    const steps = [
      Q().walk(c.button),
      Q().turn(PI, 0.3),
      call(() => h.doors, h.topFloor - Math.min(AWAY, h.topFloor - 1), h.topFloor, -1),
      inner(1, true),
      Q().walk(c.liftCall),
      Q().walk(c.carIn),
      Q().turn(0, 0.35),
      { dur: 0.05, start: G.LiftRide.shot },
      inner(0, false),
      G.LiftRide.step(h.topFloor, 1),
      Q().fade(true, 0.4),
      intoStreet(),
      lobbyShot(h.street, true),
      Q().fade(false, 0.4),
      street(1, true),
      Q().walk(h.street.out),
      street(0, false),
      comeRound(way),
    ];
    Q().play(steps, () => finish(way.heading, done), "down");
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
