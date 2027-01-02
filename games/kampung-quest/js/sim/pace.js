/* ============================================================================
 * FILE: pace.js
 * PURPOSE: How many pictures a second the game draws, and whether one is due now (KQ.Sim.Pace). No THREE, no DOM.
 * BUSINESS CONTEXT: features/kampung-quest-cool-phone/requirements.md (PLAY-050): a phone that draws the town at every
 *   refresh of its screen (60, 90 or 120 times a second) gets hot. Heat follows the work per second.
 * HOW IT WORKS: `rate` picks the pictures per second for the moment. `due` is asked at every refresh of the screen and
 *   says yes for an even share of them: every second one at 60 Hz, every third at 90, every fourth at 120.
 * DEPENDENCIES: none. HOW TO TEST: npm run test:kq (tests/kampung-quest/pace.test.mjs).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** Pictures a second. cool: play on a phone or tablet; smooth: the same, when the player wants it smoother; still: nobody
   * has touched it for a while; covered: a menu hides the whole town, or the game is paused. */
  const RATES = { cool: 30, smooth: 60, still: 15, covered: 5 };
  /** Seconds without a touch until the game counts as left alone (the screen lock lets go then as well, wake.js). */
  const STILL_AFTER = 60;
  /** A refresh may come this much (ms) before its time: the clock of the screen is not exact. */
  const EARLY = 5;

  /** A new count: when the last picture was drawn and when the next is due (ms). */
  const create = () => ({ last: -Infinity, next: -Infinity });

  /**
   * Pictures a second for this moment.
   * @param {{covered: boolean, touch: boolean, cool: boolean, busy: boolean, quiet: number}} now covered = the town cannot
   *   be seen or stands still, touch = a phone or tablet, cool = the player's setting, busy = the hero is on the move or in
   *   a scene, quiet = seconds since the last touch
   * @returns {number} Infinity = every refresh of the screen (a computer plays as it always did)
   */
  function rate(now) {
    if (now.covered) return RATES.covered;
    if (!now.touch) return Infinity;
    if (!now.cool) return RATES.smooth;
    return !now.busy && now.quiet >= STILL_AFTER ? RATES.still : RATES.cool;
  }

  /** Is a picture due at `ts` (ms) for `fps` pictures a second? Counts it as drawn when it is. */
  function due(st, ts, fps) {
    const gap = 1000 / fps;
    // a faster pace than a moment ago does not wait for the slow one's turn
    const next = Math.min(st.next, st.last + gap);
    if (ts < next - EARLY) return false;
    // from turn to turn, not from picture to picture, or small delays add up; too late for that: start again from here
    st.next = ts - next > gap ? ts + gap : next + gap;
    st.last = ts;
    return true;
  }

  /** Is a device too slow when its pictures take `dt` seconds each on average? Under 40 a second, or under 25 of 30. */
  const slow = (dt, fps) => dt > (fps <= RATES.cool ? 1 / 25 : 1 / 40);

  /** Is this the pace of play, by which a device can be judged? */
  const playing = (fps) => fps >= RATES.cool;

  KQ.Sim.Pace = { create, rate, due, slow, playing, RATES, STILL_AFTER };
})((globalThis.KQ = globalThis.KQ || {}));
