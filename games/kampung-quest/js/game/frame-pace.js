/* ============================================================================
 * FILE: frame-pace.js
 * PURPOSE: When the game draws a picture (G.Pace): tells sim/pace.js what is going on and the loop whether it is time.
 * BUSINESS CONTEXT: PLAY-050, a phone must not run hot while the game is played. The player's switch is "Keep phone cool"
 *   in the settings (prefs.coolPhone); a computer is only slowed down behind a menu and while paused.
 * DEPENDENCIES: sim/pace.js, settings.js, wake.js (the last touch), ui-core.js (the open sheet), input.js, vehicles.js,
 *   mounts.js, prayer-flow.js, loop.js (scripted scenes).
 * DEBUG: __kq.pace() tells the pace of the moment.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const Rule = KQ.Sim.Pace;
  const S = () => G.S;
  /** `fps`: the pace of the last picture, `steady`: the one before had the same. */
  const st = { turn: Rule.create(), fps: Infinity, steady: true };

  /** Does an open menu hide the whole town? Only the "full" sheets do; round all others the town goes on. */
  function hidden() {
    const sheet = G.UI.current();
    return Boolean(sheet && sheet.opts.variant === "full");
  }

  /** Is something going on that one watches without touching: a walk, a ride, a prayer, a scene? */
  function busy() {
    return (
      G.Input.move().mag > 0 ||
      S().player.locked ||
      G.Loop.scripted() ||
      G.Vehicles.mounted() ||
      G.Mounts.riding() ||
      G.PrayerFlow.screenOpen()
    );
  }

  /** Pictures a second for this moment. */
  function rate() {
    return Rule.rate({
      covered: S().paused || hidden(),
      touch: G.Env.coarse,
      cool: G.Settings.prefs.coolPhone,
      busy: busy(),
      quiet: G.Wake.quiet(),
    });
  }

  /** Is it time for a picture at this refresh of the screen (`ts`, ms)? */
  function due(ts) {
    if (!S().started) return true;
    const fps = rate();
    if (!Rule.due(st.turn, ts, fps)) return false;
    st.steady = fps === st.fps;
    st.fps = fps;
    return true;
  }

  G.Pace = {
    due,
    /** Draw at the next refresh whatever the pace: the canvas was emptied (a new size) or must show a change. */
    now: () => (st.turn = Rule.create()),
    /** Does the time between the last two pictures say anything about the device? */
    telling: () => st.steady && Rule.playing(st.fps),
    /** Is the device too slow for the pace it is asked for, at `dt` seconds a picture? */
    slow: (dt) => Rule.slow(dt, st.fps),
    /** For tests: pictures a second (null = every refresh), and the player's switch. */
    debug: () => ({
      fps: Number.isFinite(rate()) ? rate() : null,
      cool: G.Settings.prefs.coolPhone,
    }),
  };
})((window.KQ = window.KQ || {}));
