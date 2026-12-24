/* ============================================================================
 * FILE: escalator-ride.js
 * PURPOSE: The hero on the MRT stations' moving escalators (G.EscalatorRide). A walker who steps onto a lane is
 *          CARRIED along it at the treads' speed (up on the up lane, down on the down lane) with no input, and
 *          stands on its surface the whole way: the ramp height comes from the same numbers that place the treads
 *          (WorldParts.Escalator). At the top the platform (5.65 m) is walkable too. Colliders are 2D, so the
 *          world's colliders carry a level tag ("low" concourse / "high" platform) and `Escalator.setLevel` parks
 *          the other floor's colliders while the hero is on one floor. `rideStep` builds the scripted ride that
 *          game/mrt.js plays (the hero stands still on the lane and is carried).
 * BUSINESS CONTEXT: quality pass, AC4 (moving escalator, a carried hero).
 * DEPENDENCIES: world/escalator.js, collide.js, player.js (called from Player.update / vertical).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const W = () => KQ.WorldParts;
  const E = () => W().Escalator;
  /** Hero base height above which the hero is on the platform floor, and how far from a lane's centre still counts. */
  const HIGH_Y = 2.8;
  const SIDE = 0.5;
  const COS30 = Math.cos(Math.PI / 6);
  let lanes = null;
  let level = "low";
  let lastWorld = null;
  let onLane = null;

  /** Every lane of every station (world numbers), built once. */
  function allLanes() {
    if (!lanes) {
      const M = W().LAYOUT.centre.mrt;
      lanes = [];
      M.stations.forEach((st) => lanes.push(...E().lanes(st, M)));
    }
    return lanes;
  }

  /** The lane under (x, z) whose surface is near height y; `carry` = only the moving part, else the plates too. */
  function laneAt(x, z, y, carry) {
    return (
      allLanes().find((l) => {
        const X = x - l.cx;
        const lo = carry ? E().XB : E().XA;
        const hi = carry ? l.g.xt : l.g.xe;
        if (Math.abs(z - l.z) > SIDE || X < lo || X > hi) return false;
        return Math.abs(y - E().surfaceY(l.g, X)) < 1.2;
      }) || null
    );
  }

  /** Is (x, z) on a station's platform deck? */
  function onPlatform(x, z) {
    const M = W().LAYOUT.centre.mrt;
    return M.stations.some(
      (st) =>
        x >= st.platform.x0 &&
        x <= st.platform.x1 &&
        z >= W().CentreMrt.edgeZ(M) &&
        z <= st.platform.z1,
    );
  }

  /** Switch the colliders to the floor the hero is on (concourse or platform); a new world starts on the concourse. */
  function updateLevel(P) {
    const w = S().world;
    if (w !== lastWorld) {
      lastWorld = w;
      level = "low";
    }
    const lv = P.base > HIGH_Y ? "high" : "low";
    if (lv === level) return;
    level = lv;
    E().setLevel(w.colliders, lv);
  }

  /**
   * Carry the hero one frame (called by Player.update after the hero's own move): on a lane she is moved along
   * it at the treads' speed (the incline's horizontal share is cos 30), then pushed out of the lane walls.
   */
  function carry(P, dt, colliders) {
    const l = laneAt(P.pos.x, P.pos.z, P.base, true);
    onLane = l ? l.id : null;
    if (l) {
      const X = P.pos.x - l.cx;
      const share = X > E().XI0 && X < l.g.xi1 ? COS30 : 1;
      P.pos.x += l.dir * E().SPEED * share * dt;
      G.Collide.settle(colliders, P.pos, G.Player.RADIUS);
    }
    updateLevel(P);
  }

  /** The ground height under the hero when it is not the plain terrain: a lane, or the platform floor. Else null. */
  function ground(P) {
    const l = laneAt(P.pos.x, P.pos.z, P.base, false);
    if (l) return E().surfaceY(l.g, P.pos.x - l.cx);
    return P.base > HIGH_Y && onPlatform(P.pos.x, P.pos.z)
      ? W().CentreMrt.platY(W().LAYOUT.centre.mrt)
      : null;
  }

  /** A station's lane ("up" or "down"). */
  function laneOf(stationId, which) {
    return allLanes().find((l) => l.id === stationId + ":" + which) || null;
  }

  /** A HomeSeq step: the hero stands on the lane and is carried from one end to the other (no walking). */
  function rideStep(lane) {
    const up = lane.dir > 0;
    const total = lane.g.total;
    return {
      get dur() {
        return total / E().SPEED;
      },
      start() {
        G.Player.lock(S().player, null, "idle");
      },
      tick(k) {
        const p = E().pointAt(lane.g, up ? k * total : (1 - k) * total);
        const P = S().player;
        P.pos.set(lane.cx + p.x, p.y, lane.z);
        P.heading = up ? Math.PI / 2 : -Math.PI / 2;
        P.base = p.y;
        G.Player.sync(P);
      },
    };
  }

  /** What the hooks and tests read. */
  function debug() {
    return { onLane, level, lanes: allLanes().map((l) => l.id) };
  }

  G.EscalatorRide = {
    updateLevel,
    carry,
    ground,
    rideStep,
    laneOf,
    debug,
    level: () => level,
  };
})((window.KQ = window.KQ || {}));
