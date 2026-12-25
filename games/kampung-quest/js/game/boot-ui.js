/* ============================================================================
 * FILE: boot-ui.js
 * PURPOSE: The loading screen (the hero walks along a line of five stops) and the start screen (the station, Play, a
 *          "New game" choice when a save exists, the place button), the WebGL-missing card and the "saving
 *          unavailable" notice. The look is in signs.css.
 * BUSINESS CONTEXT: AC-1 (boot with zero errors, http and file://), AC-13 (blocked storage -> play
 *   without saving, with a small notice), edge case "WebGL unavailable -> a friendly message, no
 *   crash". On file:// the photo textures are skipped and drawn in code; no error is shown.
 * DEPENDENCIES: util.js, pictures.js. Works on the static markup in index.html.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const DEFAULT_STEPS = [
    "Streets and blocks",
    "Waking up the neighbours",
    "Painting the town",
    "Azan recording",
    "Pictures",
  ];
  let STEPS = DEFAULT_STEPS;
  const B = { muted: false };

  /** Look up the title screen elements once, and put this region's stops on the loading line. */
  function bind() {
    const q = (id) => document.getElementById(id);
    Object.assign(B, {
      title: q("kqTitle"),
      bar: q("kqBar"),
      status: q("kqLoadStatus"),
      list: q("kqLoadSteps"),
      start: q("kqStart"),
      newGame: q("kqNew"),
      note: q("kqLoadNote"),
      error: q("kqError"),
    });
    STEPS = G.Region.applyTitle(q("kqRegions"), q("kqLead")) || DEFAULT_STEPS;
    Array.from(B.list.children).forEach(function (li, i) {
      li.append(U.el("span", { cls: "kq-sr", text: " " + STEPS[i] }));
    });
    B.start.append(G.Pictures.icon("play"));
    places(q);
    return B;
  }

  /** The place button and what it opens: the regions, the credits, back to PlayPad. */
  function places(q) {
    const panel = q("kqPlaces");
    const open = q("kqPlace");
    const shut = q("kqPlacesClose");
    open.prepend(G.Pictures.icon("pin"));
    open.lastElementChild.textContent = KQ.MenuPics.LINE[KQ.region].name;
    open.setAttribute("aria-label", KQ.MenuPics.LINE[KQ.region].name + ". Change place, credits");
    shut.append(G.Pictures.icon("close"));
    shut.setAttribute("aria-label", "Close");
    const show = function (on) {
      panel.hidden = !on;
      // what lies under the panel is out of reach while it is up
      Array.from(panel.parentElement.children).forEach((n) => n !== panel && (n.inert = on));
      (on ? shut : open).focus({ preventScroll: true });
    };
    open.addEventListener("click", () => show(true));
    shut.addEventListener("click", () => show(false));
    panel.addEventListener("keydown", (e) => e.key === "Escape" && show(false));
  }

  /** The sound button: the choice counts from Play on (boot.js begin). */
  function soundButton(muted) {
    const b = document.getElementById("kqTitleSound");
    B.muted = Boolean(muted);
    const draw = function () {
      U.clear(b).append(G.Pictures.icon(B.muted ? "mute" : "sound"));
      b.setAttribute("aria-label", B.muted ? "Sound is off" : "Sound is on");
    };
    b.addEventListener("click", function () {
      B.muted = !B.muted;
      draw();
    });
    draw();
  }

  /** Update the loading line (0..1), its spoken value and the status text. */
  function setProgress(p, text) {
    KQ.loadTo(U.clamp(p, 0, 1) * 100, text || "Building the town...");
  }

  /** state: "todo" | "now" | "done" | "skip"; told to a screen reader, the eye has the walking hero */
  function setStep(i, state, detail) {
    const li = B.list.children[i];
    if (!li) return;
    li.dataset.state = state;
    li.lastElementChild.textContent = " " + STEPS[i] + (detail ? " \u00b7 " + detail : "");
  }

  /**
   * Loading finished: the station comes up with Play in focus. When a save exists its day stands on the button
   * (`saved`, "Day 3, 09:40") and "New game" appears beside it as the quieter choice.
   */
  function ready(saved, muted) {
    soundButton(muted);
    setProgress(1, "Ready.");
    B.title.classList.remove("is-loading");
    B.start.disabled = false;
    if (saved) {
      const day = document.getElementById("kqDay");
      day.textContent = saved;
      day.hidden = false;
      B.newGame.hidden = false;
    }
    // a first run has the hero picker above Play: keyboard focus begins there (WCAG 2.4.3, reading order)
    if (!(KQ.Game.Hero && KQ.Game.Hero.focusPicker())) B.start.focus({ preventScroll: true });
  }

  /**
   * "New game" was pressed and "Who are you?" is up: starting anew is now the big button, and the other one says that it
   * goes back to the old game, so that a hero picked here is never lost to a tap on Play.
   */
  function askNew() {
    B.title.classList.add("is-new");
    B.newGame.classList.add("primary");
    B.start.classList.remove("primary");
    B.newGame.lastElementChild.textContent = "Start new game";
    B.start.firstElementChild.textContent = "Back to";
  }

  /** Show a small notice on the title screen (e.g. saving is unavailable). */
  function note(text) {
    B.note.textContent = text;
  }

  /** Hide the title screen once the game starts. */
  function hideTitle() {
    B.title.hidden = true;
  }

  /** Show the friendly WebGL-missing card, with a Retry button wired to onRetry. */
  function showError(onRetry) {
    B.title.hidden = true;
    B.error.hidden = false;
    document.getElementById("kqRetry").addEventListener("click", onRetry);
  }

  G.BootUI = { bind, setProgress, setStep, ready, askNew, note, hideTitle, showError, refs: B };
})((window.KQ = window.KQ || {}));
