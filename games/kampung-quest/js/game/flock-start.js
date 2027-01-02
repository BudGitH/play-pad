/* ============================================================================
 * FILE: flock-start.js
 * PURPOSE: Fetches the roosters and geese (code and models) when the first prayer falls due, then hands each frame to
 *          them (G.FlockStart).
 * BUSINESS CONTEXT: PLAY-041 / PLAY-049: nobody needs them before a prayer is due, so they may not make Start wait.
 *   A file that cannot be had costs the animals, not the game.
 * DEPENDENCIES: files.js (KQ.Files), prayer.js current(). Loads flock.js and what it needs; called by loop.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const CODE = [
    "sim/flock",
    "sim/flock-fits",
    "sim/flock-move",
    "figures/flock-pose",
    "figures/flock-body",
    "game/flock-sound",
    "game/flock",
  ];
  const MODELS = "figures/flock-data";

  /** Ask for everything once; resolves when each file is there or cannot be had. */
  const load = () => Promise.all([...CODE, MODELS].map(KQ.Files.load));
  const there = () => CODE.every(KQ.Files.has);

  /** Each frame: theirs once they are there; until then, wait for the first prayer in Singapore. */
  function update(dt) {
    if (there()) G.Flock.update(dt);
    else if (KQ.region !== "haramain" && !KQ.Files.settled(MODELS) && G.S.sim.prayer.current())
      load();
  }

  /** What a test can see; "off" as long as they are not there. */
  const debug = () =>
    there()
      ? G.Flock.debug()
      : { mode: "off", had: 0, count: 0, panic: false, near: null, birds: [], drawn: 0 };

  G.FlockStart = { update, load, debug, hurry: (many) => there() && G.Flock.hurry(many) };
})((window.KQ = window.KQ || {}));
