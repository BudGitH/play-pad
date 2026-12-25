/* ============================================================================
 * FILE: lift-ride.js
 * PURPOSE: The ride inside the lift (G.LiftRide): the child presses the storeys on a big panel (lift-pad.js), they light
 *          up, the red display counts, the lift stops, speaks and opens its doors at each. One step of the home trips.
 * BUSINESS CONTEXT: PLAY-037 L3-L5 ("the kids will enjoy that because it's what they see on a day-to-day basis").
 * DEPENDENCIES: js/sim/lift.js (the rules), home.js, home-trip.js (block), lift-pad.js, voice.js, audio.js, camera.js.
 * HOW TO TEST: tests/kampung-quest-lift.spec.mjs, tests/kampung-quest/lift.test.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const Lift = KQ.Sim.Lift;
  const S = () => G.S;
  /** The ride that is on (js/sim/lift.js), or null. */
  let L = null;

  /** Is the screen higher than wide (a phone held upright)? */
  const upright = () => window.innerHeight > window.innerWidth;
  let framed = false;

  /** Look over the hero's shoulder at the doors, the display above them and the panel at the right. */
  function shot() {
    const h = G.Home.home();
    const { x, z } = h.origin;
    h.doors.back.visible = false; // one looks through the rear wall
    const tall = upright(); // the panel covers the lower part of a phone held upright
    framed = tall;
    G.Camera.setShift(tall ? window.innerHeight * 0.16 : 0, 0);
    G.Camera.shot({
      target: { x: x - 0.12, y: 0, z: z - 0.6 },
      yaw: 0.04,
      pitch: 0.1,
      dist: tall ? 2.3 : 1.6,
      minDist: 1.5,
      lift: 0.9,
      rate: 7,
      open: true,
    });
  }

  /** The lift's voice (every gate of the voices applies). */
  const say = (text) => G.Voice.hint(text);

  /** Bring the displays, the panel and the big buttons up to date. */
  function show() {
    G.Home.home().showFloor(L.at, L.dir * (L.phase === "move" ? 1 : 0), L.calls);
    G.LiftPad.update(L);
    shot();
  }

  /** What is heard when something happens. */
  const HEARD = {
    up: () => say("Going up."),
    down: () => say("Going down."),
    pass: () => G.Audio.play("step"),
    arrive() {
      G.Audio.play("ding");
      say(Lift.word(L.at) + " storey.");
    },
    closing: () => say("Doors closing."),
  };

  const BELL = "Ring! That bell is for when a lift is stuck.";

  /** What the buttons of the panel do. */
  const PRESS = {
    floor(n) {
      G.Audio.play("tap");
      Lift.press(L, n);
    },
    open: () => Lift.openDoors(L),
    close: () => Lift.closeDoors(L),
    leave: () => Lift.leave(L),
    bell() {
      G.Audio.play("ring");
      G.UI.toast(BELL, "hint", 3200);
      say(BELL);
    },
  };

  /** A button of the panel was pressed: `what` = a key of PRESS. */
  function press(what, n) {
    if (!L) return;
    PRESS[what](n);
    show();
  }

  /** Down at the ground one steps out into the street: the trip opens the doors there (home-trip.js). */
  const atStreet = () => L.goal === 1 && L.at === 1 && L.phase === "opening";

  /** One frame of the ride; true when it is over. */
  function run(dt) {
    const event = Lift.step(L, dt);
    if (event && HEARD[event]) HEARD[event]();
    if (event || framed !== upright()) show();
    const doors = G.Home.home().doors;
    if (atStreet()) return true;
    if (doors.open !== L.doors) doors.set(L.doors);
    return L.over;
  }

  /** The ride as a step of a trip: from storey `from`, by itself to `goal` when nothing is pressed. */
  function step(from, goal) {
    return {
      start() {
        L = Lift.create({ floors: G.Home.home().street.floors, at: from, goal });
        S().root.classList.add("kq-in-lift");
        G.LiftPad.show(L, press);
        show();
      },
      run,
      end() {
        Lift.finish(L);
        G.HomeTrip.block(false);
        G.Home.home().showFloor(goal, 0);
        G.Home.home().doors.set(goal === 1 ? 0 : 1);
        G.Home.home().doors.back.visible = true;
        G.LiftPad.hide();
        G.Camera.setShift(0, 0);
        S().root.classList.remove("kq-in-lift");
        L = null;
      },
    };
  }

  /** What a test can see. */
  const debug = () =>
    L && {
      at: L.at,
      calls: L.calls.slice(),
      phase: L.phase,
      doors: L.doors,
      goal: L.goal,
      dir: L.dir,
    };

  G.LiftRide = { step, shot, press, debug };
})((window.KQ = window.KQ || {}));
