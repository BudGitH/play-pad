/* ============================================================================
 * FILE: home-seq.js
 * PURPOSE: A tiny scripted-scene runner for the home trip (G.HomeSeq): a list of timed steps, each with
 *          optional start / tick(k 0..1) / end callbacks, run from the game loop by dt (a step with
 *          `run(dt)` lasts until that returns true: the ride in the lift); plus the step
 *          builders the trips use (walk the hero, turn, open / close lift doors, wait, fade, count floors).
 * BUSINESS CONTEXT: PLAY-016 H1 / H4 (lift doors animate, the hero walks in, a floor counter counts).
 *   The hero is held (Player.lock) for the whole scene, so the Action control offers nothing mid-trip.
 * DEPENDENCIES: player.js, audio.js, util.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  let run = null;

  /** Start the next step of the running scene, or finish it. */
  function advance() {
    run.i += 1;
    if (run.i >= run.steps.length) {
      const done = run.done;
      run = null;
      if (done) done();
      return;
    }
    run.cur = run.steps[run.i];
    run.t = 0;
    if (run.cur.start) run.cur.start();
  }

  /** Run a list of steps; `done()` is called after the last one. */
  function play(steps, done, name) {
    run = { steps, done, i: -1, t: 0, cur: null, name: name || "scene" };
    advance();
  }

  /** Advance the running scene by dt seconds (once per frame, from the loop). */
  function update(dt) {
    if (!run) return;
    const c = run.cur;
    if (c.run) {
      if (!c.run(dt)) return;
      if (run.hurry) return skip();
      if (c.end) c.end();
      if (run) advance();
      return;
    }
    run.t += dt;
    const k = c.dur > 0 ? Math.min(1, run.t / c.dur) : 1;
    if (c.tick) c.tick(k);
    if (k < 1) return;
    if (c.end) c.end();
    if (run) advance();
  }

  /** A step that Skip may not jump over (`must`) has still to end: the rest is skipped as soon as it has. */
  function mustWait() {
    const it = run;
    if (!it.cur.must || it.cur.run(0)) return false;
    it.hurry = true;
    return true;
  }

  /** Finish the running scene at once (every remaining step is run to its end). */
  function skip() {
    let guard = 0;
    while (run && guard < 200) {
      guard += 1;
      if (mustWait()) return;
      if (run.cur.tick) run.cur.tick(1);
      if (run.cur.end) run.cur.end();
      advance();
    }
  }

  /** A pause of `dur` seconds. */
  const wait = (dur) => ({ dur });

  /** Walk the hero in a straight line to spot {x, z} (facing the way it goes) in `dur` seconds, or by speed. */
  function walk(to, dur) {
    let from = null;
    let len = 0;
    let dir = 0;
    const P = () => S().player;
    return {
      get dur() {
        return dur || Math.max(0.05, len / 1.9);
      },
      start() {
        from = { x: P().pos.x, z: P().pos.z };
        len = Math.hypot(to.x - from.x, to.z - from.z);
        dir = len > 0.05 ? Math.atan2(to.x - from.x, to.z - from.z) : P().heading;
        P().heading = dir;
        G.Player.lock(P(), null, len > 0.05 ? "walk" : "idle");
      },
      tick(k) {
        P().pos.x = U.lerp(from.x, to.x, k);
        P().pos.z = U.lerp(from.z, to.z, k);
        G.Player.sync(P());
      },
      end() {
        P().pos.x = to.x;
        P().pos.z = to.z;
        G.Player.lock(P(), null, "idle");
        G.Player.sync(P());
      },
    };
  }

  /** Turn the hero on the spot to `heading` over `dur` seconds. */
  function turn(heading, dur) {
    let from = 0;
    return {
      dur: dur || 0.35,
      start() {
        from = S().player.heading;
        G.Player.lock(S().player, null, "idle");
      },
      tick(k) {
        S().player.heading = lerpAngle(from, heading, k);
        G.Player.sync(S().player);
      },
    };
  }

  /** Interpolate between two angles along the short way. */
  function lerpAngle(a, b, k) {
    const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
    return a + d * k;
  }

  /** Slide a lift's doors open (to 1) or shut (to 0) over `dur`; `ding` plays the soft chime as they begin to open. */
  function doors(get, to, dur, ding, onEnd) {
    let from = 0;
    return {
      dur: dur || 0.8,
      start() {
        from = get().open;
        if (ding) G.Audio.play("ding");
      },
      tick(k) {
        get().set(U.lerp(from, to, k));
      },
      end: onEnd,
    };
  }

  /** Fade the screen to black (out) or back (in); the CSS transition does the blending. */
  function fade(out, dur) {
    return {
      dur: dur || 0.45,
      start() {
        S().root.classList.toggle("kq-fading", out);
      },
    };
  }

  /** Is a scene running (for hooks / guards)? */
  const busy = () => Boolean(run);
  const name = () => (run ? run.name + ":" + run.i : null);

  G.HomeSeq = { play, update, skip, wait, walk, turn, doors, fade, busy, name, lerpAngle };
})((window.KQ = window.KQ || {}));
