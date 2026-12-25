/* ============================================================================
 * FILE: mouse-look.js
 * PURPOSE: Looking round with the mouse on a desktop (G.MouseLook). A click on the scene hides the pointer and from
 *          then on every movement of the mouse turns the view; a click presses the big Action button. Esc brings the
 *          pointer back, and so does by itself everything that has buttons to press (a menu, a card, the lift's panel);
 *          when that closes, looking round goes on. Dragging without the click works as before.
 * BUSINESS CONTEXT: PLAY-043 ("we should be able to have the mouse to move around to take a look at the environment").
 * DEPENDENCIES: Pointer Lock (a browser without it keeps the drag), input.js, ui-core.js, action-bar.js.
 * HOW TO TEST: tests/kampung-quest-camera-scenes.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  /** A press that moved less than this (px) and was shorter than this (ms) is a click, not a drag. */
  const STILL = 5;
  const SHORT = 350;
  /** One event never turns the view by more than this (px): some browsers report a jump when the lock begins. */
  const JUMP = 160;
  /** Looking round is paused for a while by something that has buttons; it goes on by itself afterwards. */
  let paused = false;
  let press = null;
  let told = false;

  const stage = () => G.S.stage;
  const locked = () => document.pointerLockElement === stage();

  /** The azan card with its Pray button, while it is unfolded. */
  function azanCard() {
    const card = document.getElementById("kqAzan");
    return Boolean(card && !card.hidden && !card.classList.contains("is-bar"));
  }

  /** Is something on the screen that wants the pointer? */
  function wanted() {
    const s = G.S;
    return Boolean(
      !s.started ||
        s.paused ||
        G.UI.modalOpen() ||
        G.PrayerFlow.screenOpen() ||
        G.GamePanel.isOpen() ||
        G.RideUI.open() ||
        azanCard() ||
        s.root.matches(".kq-in-lift, .kq-partying"),
    );
  }

  /** Take the pointer; a browser may refuse, then dragging is still there. */
  function lock() {
    const asked = stage().requestPointerLock && stage().requestPointerLock();
    if (asked && asked.catch) asked.catch(() => (paused = false));
  }

  /** A press of the left button on the scene: a click or the start of a drag, onUp decides. */
  function onDown(e) {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    press = { x: e.clientX, y: e.clientY, at: performance.now() };
  }

  /** A click: take the pointer, or, when it is taken, press the big button. */
  function onUp(e) {
    const p = press;
    press = null;
    if (!p || e.pointerType !== "mouse" || performance.now() - p.at > SHORT) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > STILL) return;
    if (locked()) G.Actions.handle("interact");
    else if (!wanted()) lock();
  }

  /** The mouse moves while it is taken: the view turns. */
  function onMove(e) {
    if (!locked()) return;
    const cut = (v) => G.U.clamp(v || 0, -JUMP, JUMP);
    G.Input.look(cut(e.movementX), cut(e.movementY));
  }

  /** The first time: how to get the pointer back. */
  function onChange() {
    G.S.root.classList.toggle("kq-mouse", locked());
    if (!locked() || told) return;
    told = true;
    G.UI.toast("Move the mouse to look round. Click = the big button. Esc = pointer back.", "hint", 5200); // prettier-ignore
  }

  /** Once a frame: give the pointer back while something wants it, and take it again afterwards. */
  function update() {
    if (locked() && wanted()) {
      paused = true;
      document.exitPointerLock();
    } else if (paused && !locked() && !wanted()) {
      paused = false;
      lock();
    }
  }

  /** Listen (once, from boot.js). */
  function attach() {
    stage().addEventListener("pointerdown", onDown);
    stage().addEventListener("pointerup", onUp);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("pointerlockchange", onChange);
  }

  G.MouseLook = { attach, update, locked };
})((window.KQ = window.KQ || {}));
