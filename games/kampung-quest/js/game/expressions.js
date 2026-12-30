/* ============================================================================
 * FILE: expressions.js
 * PURPOSE: The face of a humanoid hero (Dani) in play: happy by default, laughing on Say hi,
 *          surprised on a jump, sad while the food meter is low, a wink in the tailor's preview.
 *          A flash (a named face for a short time) wins over the mood; the toy hero has no faces, so
 *          every call is a no-op for it. F.setExpression repaints one atlas region (cheap), and only
 *          when the face actually changes.
 * BUSINESS CONTEXT: features/kampung-quest-homes/requirements.md C2.
 * DEPENDENCIES: KQ.Figures.setExpression (humanoid-atlas.js), the hero rig (player.js).
 * HOW TO TEST: npx playwright test tests/kampung-quest-characters.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const E = { name: null, left: 0 };

  /** Show a named face for `sec` seconds (a later flash replaces an earlier one). */
  function flash(name, sec) {
    E.name = name;
    E.left = sec || 1.5;
  }

  /** The face to wear now: a running flash, else sad while hungry, else happy. */
  function face(hungry) {
    if (E.left > 0) return E.name;
    return hungry ? "sad" : "happy";
  }

  /** Per frame: count the flash down and set the hero's face. */
  function update(P, dt, hungry) {
    E.left = Math.max(0, E.left - dt);
    if (P.rig.blinkShut && (KQ.Figures.isDaniV2(P.rig) || KQ.Figures.isBlock(P.rig))) return; // let a blink finish
    KQ.Figures.setExpression(P.rig, face(hungry));
  }

  /** What a test can see: the face on the hero's rig now. */
  function debug() {
    const P = G.S && G.S.player;
    return { name: P && P.rig.expression, flash: E.name, left: Number(E.left.toFixed(2)) };
  }

  G.Expr = { flash, update, debug };
})((window.KQ = window.KQ || {}));
