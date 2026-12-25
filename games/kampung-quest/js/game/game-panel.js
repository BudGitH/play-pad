/* ============================================================================
 * FILE: game-panel.js
 * PURPOSE: The one panel of the small games (G.GamePanel): a title, a line that says what to do, a row of pictures for
 *          the score, a sliding pointer over a bar with a green part, and big buttons. Bowling and the arcade machines
 *          use it. It stands at the bottom of the screen, on a phone held sideways too, and leaves the scene in sight.
 *          Text enters the DOM through textContent only; Space and Enter press the first button, Escape leaves.
 * BUSINESS CONTEXT: PLAY-036 (Downtown East); one look for every small game.
 * DEPENDENCIES: util.js (U.el), styles in games.css, the boot state (S().root).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const el = (...a) => G.U.el(...a);
  let P = null;

  /** Space / Enter = the first button, Escape = leave (the keyboard of a desktop player). */
  function onKey(e) {
    if (!P || G.S.paused || G.UI.modalOpen()) return;
    const leave = e.key === "Escape";
    if (!leave && e.key !== " " && e.key !== "Enter") return;
    if (!leave && document.activeElement && P.box.contains(document.activeElement)) return; // the button itself
    e.preventDefault();
    e.stopPropagation();
    const btn = leave ? P.off : P.acts.querySelector("button:not([disabled])");
    if (btn) btn.click();
  }

  /** Lift the picture so that the hero and the game stand clear above the panel. */
  const lift = () => P && G.Camera.setShift(P.box.offsetHeight * 0.55, 0);

  /** Put the panel up: { title, onLeave }. */
  function open(o) {
    close();
    const off = el("button", { cls: "kq-game-off", type: "button", text: "Leave", on: { click: o.onLeave } });
    const hint = el("p", { cls: "kq-game-hint", "aria-live": "polite" });
    const score = el("div", { cls: "kq-game-score" });
    const dot = el("i", { cls: "kq-game-dot" });
    const zone = el("i", { cls: "kq-game-zone" });
    const bar = el("div", { cls: "kq-game-bar", "aria-hidden": "true" }, zone, dot);
    const acts = el("div", { cls: "kq-game-acts" });
    const head = el("div", { cls: "kq-game-head" }, el("h2", { text: o.title }), score, off);
    const box = el("section", { cls: "kq-game", "aria-label": o.title }, head, hint, bar, acts);
    bar.hidden = true;
    G.S.root.appendChild(box);
    G.S.root.classList.add("kq-gaming");
    window.addEventListener("keydown", onKey, true);
    P = { box, off, hint, score, bar, dot, zone, acts };
    window.addEventListener("resize", lift);
    window.requestAnimationFrame(lift); // the first words and buttons are in by then
  } // prettier-ignore

  /** Take it away. */
  function close() {
    if (!P) return;
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", lift);
    G.Camera.setShift(0, 0);
    P.box.remove();
    G.S.root.classList.remove("kq-gaming");
    P = null;
  }

  /** The line that says what to do or what happened. */
  const hint = (text) => P && (P.hint.textContent = text);

  /** The score as a row of small signs: [{ text, on }]. */
  function score(list) {
    if (!P) return;
    P.score.textContent = "";
    list.forEach((s) => P.score.appendChild(el("b", { cls: s.on ? "on" : "", text: s.text })));
  }

  /** The buttons: [{ word, line (spoken), fn, cls }]. */
  function buttons(list) {
    if (!P) return;
    P.acts.textContent = "";
    list.forEach((b) => {
      const n = el("button", {
        type: "button",
        cls: b.cls || "",
        text: b.word,
        on: { click: b.fn },
      });
      n.setAttribute("aria-label", b.line || b.word);
      if (b.off) n.disabled = true;
      P.acts.appendChild(n);
    });
  }

  /** The bar: `at` 0..1 is the pointer, `zone` [from, to] the green part; null hides the bar. */
  function meter(at, zone) {
    if (!P) return;
    P.bar.hidden = at === null;
    if (at === null) return;
    P.dot.style.left = (at * 100).toFixed(1) + "%";
    if (!zone) return;
    P.zone.style.left = (zone[0] * 100).toFixed(1) + "%";
    P.zone.style.width = ((zone[1] - zone[0]) * 100).toFixed(1) + "%";
  }

  G.GamePanel = { open, close, hint, score, buttons, meter, isOpen: () => P !== null };
})((window.KQ = window.KQ || {}));
