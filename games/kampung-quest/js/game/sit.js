/* ============================================================================
 * FILE: sit.js
 * PURPOSE: The hero sits and stands up like a person: walk to the back of the stool, turn to face the table,
 *          lower onto the seat (position and heading ease over about half a second while the sit pose fades
 *          in), a soft "fwump" when the seat takes the weight, then on the way out rise and step off. Used by
 *          the eating card, the bench, Rest and the salon chair, for every hero body (Lego boy / girl, Dani,
 *          Iqbal): the seat height comes from the rig itself (KQ.Figures.seatDrop).
 * BUSINESS CONTEXT: "Improve the interactions of sitting, ..." (features/kampung-quest-homes/notes-interactions.md).
 *   A seat is never a snap: no teleporting onto a stool, no floating above it, no pop when getting up.
 * DEPENDENCIES: player.js (lock / release / the hook in Player.update), seats.js, collide.js, audio.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const WALK = 2.2;
  const SIT_TIME = 0.6;
  const UP_TIME = 0.5;
  const MAX_WALK = 9;
  const STUCK_AFTER = 1.4;
  const BACK_OFF = 0.7;
  const T = {
    mode: "idle",
    t: 0,
    from: null,
    to: null,
    seat: null,
    ticket: 0,
    then: null,
    stuck: 0,
    best: 0,
  };

  const smooth = (x) => x * x * (3 - 2 * x);
  const S = () => G.S;

  /** Where a person stands to step onto a seat: behind it, facing the way the seat faces. */
  function approach(seat) {
    if (seat.approach) return seat.approach; // a sofa or a cushion is entered from the front
    return {
      x: seat.x - Math.sin(seat.heading) * BACK_OFF,
      z: seat.z - Math.cos(seat.heading) * BACK_OFF,
    };
  }

  /** The spot (figure origin) that puts the rig's thighs on a seat: the seat height less the rig's seat drop. */
  function spotFor(P, seat) {
    const floor = seat.pose === "sit_cross"; // cross-legged on the floor: the pose itself lowers the hips
    const drop = floor ? 0 : KQ.Figures.seatDrop(P.rig);
    return { x: seat.x, y: seat.y - drop, z: seat.z, heading: seat.heading };
  }

  /** Is a sit-down or stand-up running for the hero (and not displaced by another flow)? */
  function busy() {
    if (T.mode === "idle") return false;
    if (S().player.lockId !== T.ticket) {
      reset();
      return false;
    }
    return true;
  }

  /** Forget everything (another flow took the hero, or the hero is up). */
  function reset() {
    if (T.seat && S() && S().npcs && T.mode !== "idle") G.Seats.release(S().npcs.seats, "hero");
    Object.assign(T, {
      mode: "idle",
      t: 0,
      from: null,
      to: null,
      seat: null,
      then: null,
      stuck: 0,
      best: 0,
    });
  }

  /** Begin the lowering phase from where the hero is now to a spot. */
  function lower(P, spot) {
    T.mode = "sit";
    T.t = 0;
    T.from = { x: P.pos.x, y: P.pos.y, z: P.pos.z, heading: P.heading };
    T.to = spot;
    P.forcedPose = (T.seat && T.seat.pose) || "sit";
    T.puffed = false;
  }

  /** One frame of the walk to the back of the seat: slide along walls, give up gracefully if stuck. */
  function walkStep(P, dt) {
    const a = T.approach;
    const d = U.dist(P.pos.x, P.pos.z, a.x, a.z);
    const move = Math.min(d, WALK * dt);
    if (d > 0.05) {
      const bx = P.pos.x;
      const bz = P.pos.z;
      P.pos.x += ((a.x - P.pos.x) / d) * move;
      P.pos.z += ((a.z - P.pos.z) / d) * move;
      G.Collide.settle(S().world.colliders, P.pos, G.Player.RADIUS);
      P.heading = U.dampAngle(P.heading, Math.atan2(P.pos.x - bx, P.pos.z - bz), 10, dt);
    }
    P.speed = move / Math.max(dt, 1e-3);
    progress(P, a, dt);
    P.base = S().world.heightAt(P.pos.x, P.pos.z);
    P.pos.y = P.base;
    if (d < 0.12 || T.stuck > STUCK_AFTER) lower(P, T.spot);
  }

  /** Count the time without getting any closer to the approach point (a table in the way). */
  function progress(P, a, dt) {
    const d = U.dist(P.pos.x, P.pos.z, a.x, a.z);
    if (d < T.best - 0.03) {
      T.best = d;
      T.stuck = 0;
    } else T.stuck += dt;
  }

  /** One frame of lowering onto the seat. */
  function sitStep(P, dt) {
    T.t = Math.min(1, T.t + dt / SIT_TIME);
    const e = smooth(T.t);
    const slide = smooth(Math.min(1, T.t * 1.5));
    P.pos.x = T.from.x + (T.to.x - T.from.x) * slide;
    P.pos.z = T.from.z + (T.to.z - T.from.z) * slide;
    P.pos.y = T.from.y + (T.to.y - T.from.y) * e;
    P.base = P.pos.y;
    P.heading = U.dampAngle(P.heading, T.to.heading, 12, dt);
    P.speed = 0;
    if (!T.puffed && T.t > 0.82) {
      T.puffed = true;
      if (G.Audio) G.Audio.play("sit");
    }
    if (T.t >= 1) done(P);
  }

  /** Seated: hold the spot; run the follow-up (the eating card, the rest fade). */
  function done(P) {
    T.mode = "seated";
    P.pos.set(T.to.x, T.to.y, T.to.z);
    P.heading = T.to.heading;
    const then = T.then;
    T.then = null;
    if (then) then();
  }

  /** One frame of standing up and stepping off. */
  function upStep(P, dt) {
    T.t = Math.min(1, T.t + dt / UP_TIME);
    const e = smooth(T.t);
    P.pos.x = T.from.x + (T.to.x - T.from.x) * smooth(Math.min(1, T.t * 1.3));
    P.pos.z = T.from.z + (T.to.z - T.from.z) * smooth(Math.min(1, T.t * 1.3));
    P.pos.y = T.from.y + (T.to.y - T.from.y) * e;
    P.base = P.pos.y;
    if (T.t >= 1) {
      const then = T.then;
      const ticket = T.ticket;
      reset();
      G.Player.release(P, ticket);
      if (then) then();
    }
  }

  /**
   * Called from Player.update while the hero is held: runs whichever phase is active. Returns true when it
   * moved the hero this frame.
   */
  function step(P, dt) {
    if (!busy()) return false;
    if (T.mode === "walk") walkStep(P, dt);
    else if (T.mode === "sit") sitStep(P, dt);
    else if (T.mode === "up") upStep(P, dt);
    return true;
  }

  /** The nearest free seat within `maxDist` that is on the walk (not behind a wall), or null. */
  function findSeat(maxDist) {
    const P = S().player;
    return G.Seats.claim(S().npcs.seats, P.pos.x, P.pos.z, maxDist || MAX_WALK, "hero");
  }

  /**
   * Walk to a seat, turn and sit on it. `then` runs when the hero is seated. The hero stays held (locked) until
   * `up` is called. Returns false when the hero cannot be held right now.
   */
  function go(seat, then) {
    const P = S().player;
    if (!seat || P.locked) {
      if (seat) G.Seats.release(S().npcs.seats, "hero");
      return false;
    }
    const spot = spotFor(P, seat);
    T.ticket = G.Player.lock(P, null, "walk");
    Object.assign(T, {
      seat,
      then,
      spot,
      approach: approach(seat),
      stuck: 0,
      best: Infinity,
      mode: "walk",
    });
    T.origin = { x: P.pos.x, z: P.pos.z };
    if (U.dist(P.pos.x, P.pos.z, T.approach.x, T.approach.z) < 0.2) lower(P, spot);
    return true;
  }

  /**
   * Lower the (free) hero onto a spot right where they are ({ x, y, z, heading } with y already the figure
   * origin): used for the floor, a salon chair or a seat the caller already knows.
   */
  function down(spot, pose, then) {
    const P = S().player;
    if (P.locked) return false;
    T.ticket = G.Player.lock(P, null, pose || "sit");
    Object.assign(T, { seat: null, then, spot, origin: { x: P.pos.x, z: P.pos.z } });
    lower(P, spot);
    P.forcedPose = pose || "sit";
    return true;
  }

  /** Where to stand on the way up: behind the seat, or where the hero came from. */
  function standSpot(P) {
    const a = T.seat ? T.approach : T.origin || { x: P.pos.x, z: P.pos.z };
    const free = G.Collide.freeSpot(S().world.colliders, a.x, a.z, G.Player.RADIUS);
    const x = free ? free.x : a.x;
    const z = free ? free.z : a.z;
    return { x, y: S().world.heightAt(x, z), z };
  }

  /** Stand up and step off to the side; `then` runs when the hero is free again. */
  function up(then) {
    const P = S().player;
    if (!busy() || (T.mode !== "seated" && T.mode !== "sit")) {
      reset();
      G.Player.release(P);
      if (then) then();
      return false;
    }
    T.mode = "up";
    T.t = 0;
    T.from = { x: P.pos.x, y: P.pos.y, z: P.pos.z };
    T.to = standSpot(P);
    T.then = then;
    P.forcedPose = "idle";
    return true;
  }

  /** True while the hero is on a seat or easing on / off it: the wall push-out must not shove them off the stool. */
  function holding() {
    const on = T.mode === "seated" || T.mode === "sit" || T.mode === "up";
    return on && S().player.locked && S().player.lockId === T.ticket;
  }

  /** Drop any sit in progress without animating (a fade to black hides the move; another flow took over). */
  function cancel() {
    reset();
  }

  /** The state for tests and probes. */
  function debug() {
    return {
      mode: T.mode,
      t: T.t,
      seat: T.seat ? { x: T.seat.x, y: T.seat.y, z: T.seat.z } : null,
    };
  }

  G.Sit = {
    go,
    down,
    up,
    step,
    findSeat,
    spotFor,
    debug,
    seated: () => T.mode === "seated",
    busy,
    holding,
    cancel,
  };
})((window.KQ = window.KQ || {}));
