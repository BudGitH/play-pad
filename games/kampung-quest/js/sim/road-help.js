/* ============================================================================
 * FILE: road-help.js
 * PURPOSE: The rule for a vehicle of the hero's that stands in the way of the bus or the traffic: when does the player
 *          get a friendly word, and when does a neighbour come and move it. No THREE, no DOM.
 * BUSINESS CONTEXT: features/kampung-quest-town-life/requirements.md (AC-H1..H4): the road never stays shut for good,
 *   and nobody takes a vehicle from a player who is using it.
 * HOW IT WORKS: `step` counts the seconds in which something really waits behind the vehicle and the player does nothing
 *   about it. Touching the stick at the wheel starts the count again; a gap of a moment does not.
 * DEPENDENCIES: none. HOW TO TEST: npm run test:kq (tests/kampung-quest/road-help.test.mjs).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** Seconds of waiting until the player hears of it, and until a neighbour sets off. */
  const WORD = 10;
  const HELP = 30;
  /** The road may look free for this long (s) without the count starting again (a car behind edges forward). */
  const GRACE = 3;

  /** A new count. */
  const create = () => ({ id: null, t: 0, free: 0, told: false });

  /** Start again, for the vehicle `id` (or for none). */
  function reset(st, id) {
    return Object.assign(st, { id: id || null, t: 0, free: 0, told: false });
  }

  /**
   * One step of the count.
   * @param {object} st from create()
   * @param {number} dt seconds
   * @param {{id: string|null, acting: boolean}} now id = the vehicle something waits behind (null = nothing waits),
   *   acting = the player is moving it, or getting in
   * @returns {"word"|"help"|null} what to do now (each once per count)
   */
  function step(st, dt, now) {
    if (now.acting) {
      reset(st, now.id);
      return null;
    }
    if (!now.id) {
      st.free += dt;
      if (st.free > GRACE) reset(st, null);
      return null;
    }
    if (now.id !== st.id) reset(st, now.id);
    st.free = 0;
    st.t += dt;
    if (st.t >= HELP) {
      reset(st, null);
      return "help";
    }
    if (st.told || st.t < WORD) return null;
    st.told = true;
    return "word";
  }

  /**
   * Which way a parked vehicle leaves along the road: forward when its nose points that way, else it reverses.
   * @param {number} heading the vehicle's, @param {number} way the heading of the road where the waiting one goes
   * @returns {1|-1}
   */
  const gearFor = (heading, way) => (Math.cos(heading - way) >= -0.05 ? 1 : -1);

  KQ.Sim.RoadHelp = { WORD, HELP, GRACE, create, step, gearFor };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
