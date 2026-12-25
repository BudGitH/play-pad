/* ============================================================================
 * FILE: ride-ui.js
 * PURPOSE: The buttons of a ride: the one "Skip ride" pill of the MRT, the boat and the fast train (G.RideUI.skip), the
 *          row of pills of the bus (G.RideUI.bar: the bell, the towns), and a short dark curtain over a jump
 *          (G.RideUI.curtain). Text enters the DOM through textContent only.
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
    G.S.root.classList.toggle("kq-can-skip", Boolean(on)); // the Jump button steps aside (hud-ui.css)
    if (!on) return;
    btn.textContent = word || "Skip ride";
    btn.setAttribute("aria-label", line);
  }

  let row = null;
  /** Is there a button of a ride to press? */
  const open = () => Boolean((btn && btn.style.display === "block") || (row && !row.hidden));
  let list = null;
  let more = null;
  /** Show a row of pills [{ word, line (spoken), fn, lit }], wrapping on a narrow phone; null hides it. */
  function bar(pills) {
    list = pills;
    draw();
  }

  /** One more pill beside whatever the ride shows (scenic.js); null takes it away. */
  function extra(pill) {
    more = pill;
    draw();
  }

  /** Draw the row anew. */
  function draw() {
    const all = (more ? [more] : []).concat(list || []);
    if (!row) {
      row = G.U.el("div", { cls: "kq-ride-bar" });
      G.S.root.appendChild(row);
    }
    const had = [...row.children].findIndex((b) => b === document.activeElement);
    row.textContent = "";
    row.hidden = !all.length;
    row.classList.toggle("beside-skip", !list); // alone it stands beside the Skip button
    G.S.root.classList.toggle("kq-has-ride-bar", Boolean(all.length)); // stick and Jump step aside
    all.forEach((b) => {
      const pill = G.U.el("button", {
        cls: b.lit ? "lit" : "",
        type: "button",
        text: b.word,
        on: { click: b.fn },
      });
      pill.setAttribute("aria-label", b.line);
      row.appendChild(pill);
    });
    if (had >= 0 && row.children[had]) row.children[had].focus({ preventScroll: true }); // the same pill, new words
  }

  /** A dark curtain that opens again by itself: covers the moment when a ride jumps to another town. */
  function curtain() {
    const c = G.U.el("div", { cls: "kq-ride-curtain" });
    c.addEventListener("animationend", () => c.remove());
    G.S.root.appendChild(c);
  }

  G.RideUI = { open, skip, bar, extra, curtain };
})((window.KQ = window.KQ || {}));
