/* ============================================================================
 * FILE: kampung-life.js
 * PURPOSE: Small things to do in the kampung's green corners (G.KampungLife): feed the hens beside the stilt house
 *          (they run up and peck) and the fish in the lotus pond (rings on the water). Free, always works.
 * BUSINESS CONTEXT: PLAY-033 (the kampung itself is worth a walk).
 * DEPENDENCIES: player.js, camera untouched, audio.js, the world's `hens` (world/kampung-corner.js).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  /** Seconds the hens stay gathered round the corn, and the hero's pause while giving it. */
  const GATHER = 9;
  const GIVE = 1.4;

  /** Face a point and hold a giving pose for a moment. */
  function give(to) {
    const P = S().player;
    P.heading = Math.atan2(to.x - P.pos.x, to.z - P.pos.z);
    return G.Player.lockFor(P, GIVE, "wave");
  }

  /** Corn for the hens: they come running. */
  function hens() {
    const { hens: flock } = S().world;
    const { YARD } = KQ.WorldParts.KampungCorner;
    if (!flock || !give(YARD)) return;
    flock.feedFor = GATHER;
    G.Audio.play("patter");
    G.Expr.flash("laugh", 2);
    G.UI.toast("Cluck cluck! The hens love corn.", "good", 2600);
    G.MissionFlow.notify({ type: "take", target: "hens_feed" });
  }

  /** Bread for the fish: a splash and a ring on the pond. */
  function fish() {
    const { POND } = KQ.WorldParts.KampungCorner;
    if (!give(POND)) return;
    G.Audio.play("splash");
    G.Expr.flash("laugh", 2);
    G.UI.toast("Splash! The fish swim up for a nibble.", "good", 2600);
    G.MissionFlow.notify({ type: "take", target: "pond_fish" });
  }

  G.KampungLife = { hens, fish };
})((window.KQ = window.KQ || {}));
