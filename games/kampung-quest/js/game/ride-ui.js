/* ============================================================================
 * FILE: ride-ui.js
 * PURPOSE: The one "Skip ride" button the MRT and bus rides share (G.RideUI.skip): a big white pill at the bottom
 *          right that jumps a ride to its arrival. Text enters the DOM through textContent only.
 * BUSINESS CONTEXT: PLAY-018 (the owner wants to ride the train and the bus; a child can also skip the wait).
 * DEPENDENCIES: util.js (U.el), boot state (S().root).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  let btn = null;
  let onTap = null;

  /** Build the button once. */
  function make() {
    btn = G.U.el("button", { cls: "kq-skip-ride", type: "button", text: "Skip ride" });
    btn.style.cssText =
      "position:absolute;right:14px;bottom:96px;min-width:120px;min-height:48px;padding:8px 18px;border-radius:24px;border:0;" +
      "background:#fff;color:#1f3a6a;font:700 16px system-ui,sans-serif;z-index:70;display:none;box-shadow:0 2px 8px #0005;";
    btn.addEventListener("click", () => onTap && onTap());
    G.S.root.appendChild(btn);
  }

  /** Show (on) or hide the button; `line` is its spoken label, `fn` what a tap does, `word` what stands on it. */
  function skip(on, line, fn, word) {
    if (!btn) make();
    onTap = on ? fn : null;
    btn.style.display = on ? "block" : "none";
    if (!on) return;
    btn.textContent = word || "Skip ride";
    btn.setAttribute("aria-label", line);
  }

  G.RideUI = { skip };
})((window.KQ = window.KQ || {}));
