/* ============================================================================
 * FILE: flock.js
 * PURPOSE: When the roosters and geese come, wait, come back and go (KQ.Sim.Flock). No THREE, no DOM.
 * BUSINESS CONTEXT: features/kampung-quest-flock/requirements.md (AC-F1..F3, F7..F9, F11, F13): a playful nudge toward
 *   the prayer of the moment. A missed prayer never brings them, and nothing is ever lost.
 * HOW IT WORKS: `step` counts the seconds the player has had the prayer before them (not those of the azan) and walks
 *   through off -> warn -> chase <-> wait -> leave -> off.
 * DEPENDENCIES: none. HOW TO TEST: npm run test:kq (tests/kampung-quest/flock.test.mjs).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** Seconds of play with the prayer due after which they come in any case, and the least they always give. */
  const AFTER = 180;
  const GRACE = 45;
  /** Seconds the first rooster stands and stares; the surprise when the hero comes out again; the longest walk home. */
  const WARN = 7;
  const STARTLE = 1;
  const LEAVE = 24;
  /** One more joins after so many seconds: slowly at first, ever faster toward a full gang; how many there are at first. */
  const JOIN = [4, 1.4];
  const FIRST = 2;

  /** A new watch. */
  const create = () => ({ mode: "off", key: null, had: 0, t: 0, count: 0, join: 0 });

  /** Go over to a mode. */
  function go(st, mode) {
    st.mode = mode;
    st.t = 0;
    return mode;
  }

  /** Is it time for them? `now` as in step. */
  const ripe = (st, now) => st.had >= AFTER || (now.half && st.had >= GRACE);

  /** Nothing is owed any more (prayed, its time over, or another city): they go, or never came. */
  function over(st) {
    st.key = null;
    st.had = 0;
    if (st.mode === "off" || st.mode === "leave") return null;
    return go(st, "leave");
  }

  /** Seconds until the next one joins a gang of `count` that may grow to `most`. */
  const joinAfter = (count, most) =>
    JOIN[0] + (JOIN[1] - JOIN[0]) * Math.min(1, (count - FIRST) / Math.max(1, most - FIRST));

  /** The gang grows while it runs. */
  function grow(st, dt, most) {
    st.join += dt;
    if (st.join < joinAfter(st.count, most) || st.count >= most) return;
    st.join = 0;
    st.count += 1;
  }

  const STEP = {
    off(st, dt, now) {
      if (!now.ready || now.safe || !ripe(st, now)) return null;
      st.count = 1;
      return go(st, "warn");
    },
    warn(st, dt, now) {
      if (now.safe) return go(st, "wait");
      if (st.t < WARN) return null;
      Object.assign(st, { count: Math.max(st.count, FIRST), join: 0 });
      return go(st, "chase");
    },
    chase(st, dt, now) {
      if (now.safe) return go(st, "wait");
      grow(st, dt, now.most);
      return null;
    },
    wait(st, dt, now) {
      if (now.safe) st.t = 0; // the surprise counts from the moment the hero is out
      if (st.t < STARTLE) return null;
      st.count = Math.max(st.count, FIRST);
      return go(st, "chase");
    },
  };

  /**
   * One step of the watch.
   * @param {object} st from create()
   * @param {number} dt seconds
   * @param {{due: string|null, half: boolean, azan: boolean, ready: boolean, safe: string|null, held: boolean, most: number}} now
   *   due = day and name of the prayer whose time is running and that is not prayed (null: none, or not in Singapore);
   *   half = more than half of its time is over; ready = the models are there; safe = the place that shelters the hero;
   *   held = a menu is open or the hero prays: nothing moves on; most = the largest gang
   * @returns {string|null} the mode gone over to, or null
   */
  function step(st, dt, now) {
    st.t += dt;
    if (st.mode === "leave" && st.t > LEAVE) go(st, "off");
    if (!now.due) return over(st);
    if (now.due !== st.key) {
      const had = over(st);
      st.key = now.due;
      if (had) return had;
    }
    if (now.azan || now.held) {
      st.t -= dt;
      return null;
    }
    st.had += dt;
    if (st.mode === "leave") return null; // the last ones are still on their way home
    return STEP[st.mode](st, dt, now);
  }

  KQ.Sim.Flock = { AFTER, GRACE, WARN, STARTLE, LEAVE, FIRST, JOIN, create, step };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
