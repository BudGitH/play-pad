/* ============================================================================
 * FILE: lift.js
 * PURPOSE: A lift as pure rules (KQ.Sim.Lift): the buttons pressed and still lit, which storey comes next, the doors,
 *          and when the ride is over. Like a real one it serves the storeys on its way in order, then turns round.
 * BUSINESS CONTEXT: PLAY-037 L2-L5 (the child presses the buttons; with nothing pressed the lift goes home by itself).
 * DEPENDENCIES: none (no THREE, no DOM).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/lift.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  /** Seconds: from storey to storey, a door's way, how long the doors stay open, a breath before it moves off, waiting for a button. */
  const TIME = { floor: 0.8, doors: 0.9, dwell: 2.4, start: 0.9, idle: 5 };
  const WORDS =
    "First Second Third Fourth Fifth Sixth Seventh Eighth Ninth Tenth Eleventh Twelfth Thirteenth Fourteenth Fifteenth Sixteenth".split(" "); // prettier-ignore

  /** A lift standing shut at storey `at`: `floors` storeys, on its way to `goal` when nobody presses anything. */
  function create(o) {
    return {
      floors: o.floors,
      at: o.at,
      goal: o.goal,
      calls: [], // pressed and not yet served
      dir: 0,
      phase: "shut", // shut, move, opening, open, closing
      t: 0,
      doors: 0, // 0 shut .. 1 open
      over: false,
    };
  }

  /** Go to a phase. */
  function to(L, phase) {
    L.phase = phase;
    L.t = 0;
  }

  /** On the way down the ground storey ends the ride (the doors there open to the street), so it is served last. */
  const groundLast = (L) => L.goal === 1 && L.calls.some((f) => f !== 1);

  /** The storey to go to next: the nearest one on the way, else the nearest one behind; null = nothing pressed. */
  function next(L) {
    const calls = groundLast(L) ? L.calls.filter((f) => f !== 1) : L.calls;
    const near = (list) =>
      list.reduce((a, f) => (a === null || Math.abs(f - L.at) < Math.abs(a - L.at) ? f : a), null);
    const ahead = calls.filter((f) => (f - L.at) * L.dir > 0);
    return near(ahead.length ? ahead : calls);
  }

  /** Press a storey's button. Returns whether it lit up. */
  function press(L, floor) {
    if (!Number.isInteger(floor) || floor < 1 || floor > L.floors || L.calls.includes(floor))
      return false;
    if (floor === L.at && L.phase !== "move") {
      openDoors(L);
      return false;
    }
    L.calls.push(floor);
    if (L.phase === "shut") L.t = Math.min(L.t, TIME.start);
    return true;
  }

  /** The "doors open" button: they open or stay open, but never between two storeys. */
  function openDoors(L) {
    if (L.phase === "open") L.t = 0;
    else if (L.phase === "shut" || L.phase === "closing") to(L, "opening");
  }

  /** The "doors close" button. */
  function closeDoors(L) {
    if (L.phase === "open") to(L, "closing");
  }

  /** May one step out here now? */
  const canLeave = (L) => L.at === L.goal && L.phase === "open";

  /** Step out (only where it may be). */
  function leave(L) {
    if (canLeave(L)) L.over = true;
    return L.over;
  }

  /** Standing shut: move off to what is pressed; with nothing pressed for a while, go to the goal. */
  function shut(L) {
    const target = next(L);
    if (target === null) {
      if (L.t >= TIME.idle && !press(L, L.goal)) openDoors(L);
      return null;
    }
    if (L.t < TIME.start) return null;
    L.dir = Math.sign(target - L.at);
    to(L, "move");
    return L.dir > 0 ? "up" : "down";
  }

  /** Between two storeys: the next one is reached; stop if it is pressed. */
  function move(L) {
    if (L.t < TIME.floor) return null;
    L.at += L.dir;
    L.t = 0;
    if (!L.calls.includes(L.at)) return "pass";
    if (L.at === 1 && groundLast(L)) {
      to(L, "shut"); // turn round for the one that was passed
      return "pass";
    }
    L.calls = L.calls.filter((f) => f !== L.at);
    if (!L.calls.length) L.dir = 0;
    to(L, "opening");
    return "arrive";
  }

  const PHASE = {
    shut,
    move,
    opening(L) {
      L.doors = Math.min(1, L.doors + L.dt / TIME.doors);
      if (L.doors < 1) return null;
      to(L, "open");
      if (L.at === L.goal && !L.calls.length) L.over = true;
      return "opened";
    },
    open(L) {
      if (L.t < TIME.dwell) return null;
      to(L, "closing");
      return "closing";
    },
    closing(L) {
      L.doors = Math.max(0, L.doors - L.dt / TIME.doors);
      if (L.doors > 0) return null;
      to(L, "shut");
      return "shut";
    },
  };

  /** Advance by dt seconds. Returns what happened: "up", "down", "pass", "arrive", "opened", "closing", "shut" or null. */
  function step(L, dt) {
    if (L.over) return null;
    L.dt = Math.min(dt, TIME.floor);
    L.t += L.dt;
    return PHASE[L.phase](L);
  }

  /** Straight to the end of the ride (Skip). */
  function finish(L) {
    Object.assign(L, { at: L.goal, calls: [], dir: 0, doors: 1, over: true });
    to(L, "open");
  }

  /** "Seventh" for 7. */
  const word = (n) => WORDS[n - 1] || "Storey " + n;

  KQ.Sim.Lift = { create, step, press, openDoors, closeDoors, canLeave, leave, finish, word, TIME };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
