/* ============================================================================
 * FILE: wake.js
 * PURPOSE: Keep the phone screen on while the game is being played, and let it sleep when the child
 *          walks away: a Screen Wake Lock is held while the game runs, and released after 60 s with
 *          no pointer, touch or key input (or while paused / in a hidden tab). Any input takes it
 *          back. The phone's own screen timeout then applies again.
 * BUSINESS CONTEXT: owner feedback (PLAY-018): the screen switched off by the phone's own short timer
 *   mid-game, but should also not stay on for ever when nobody is there.
 * DEPENDENCIES: navigator.wakeLock (feature-detected; absent or refused = silently nothing), G.S
 *   (started / paused / hidden).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const IDLE_MS = 60000;
  /** After a refused request (battery saver, NotAllowedError), wait this long before asking again. */
  const REFUSED_BACKOFF_MS = 10000;
  const CHECK_MS = 1000;
  const INPUTS = ["pointerdown", "pointermove", "touchstart", "touchmove", "keydown", "wheel"];
  const W = {
    sentinel: null,
    pending: false,
    lastInput: 0,
    timer: 0,
    requests: 0,
    releases: 0,
    retryAt: 0,
  };

  /** Is the game running right now (started, not paused, tab visible)? */
  function playing() {
    const s = G.S;
    return Boolean(s && s.started && !s.paused && !s.hidden && !document.hidden);
  }

  /** Should the screen be kept on: playing, and input seen within the last minute. */
  function wanted(now) {
    return playing() && now - W.lastInput < IDLE_MS;
  }

  /** Ask for the lock (once at a time); a refusal (battery saver, no permission) is not an error. */
  function acquire() {
    if (W.sentinel || W.pending || !navigator.wakeLock || !navigator.wakeLock.request) return;
    if (Date.now() < W.retryAt) return; // a refused request (battery saver) backs off
    W.pending = true;
    W.requests += 1;
    navigator.wakeLock
      .request("screen")
      .then((lock) => {
        W.pending = false;
        W.sentinel = lock;
        if (lock.addEventListener) lock.addEventListener("release", () => forget(lock));
        if (!wanted(Date.now())) release(); // went idle while the request was in flight
      })
      .catch(() => {
        W.pending = false;
        W.retryAt = Date.now() + REFUSED_BACKOFF_MS;
      });
  }

  /** The browser released the lock by itself (tab hidden): next input or visible tab asks again. */
  function forget(lock) {
    if (W.sentinel === lock) W.sentinel = null;
  }

  /** Let go of the lock. */
  function release() {
    const lock = W.sentinel;
    if (!lock) return;
    W.sentinel = null;
    W.releases += 1;
    try {
      Promise.resolve(lock.release()).catch(() => {});
    } catch (e) {
      /* already released */
    }
  }

  /** Bring the lock in line with the rules (called every second and on every state change). */
  function sync() {
    if (wanted(Date.now())) acquire();
    else release();
  }

  /** Any input counts as "still here". */
  function onInput() {
    W.lastInput = Date.now();
    if (!W.sentinel) sync();
  }

  /** Hook up the input listeners, the visibility handler and the 1 s check. Safe to call once. */
  function init() {
    if (W.timer) return;
    W.lastInput = Date.now();
    INPUTS.forEach((n) => window.addEventListener(n, onInput, { capture: true, passive: true }));
    document.addEventListener("visibilitychange", sync);
    W.timer = setInterval(sync, CHECK_MS);
    sync();
  }

  /** Test hook: what the lock is doing. */
  function info() {
    return { held: Boolean(W.sentinel), requests: W.requests, releases: W.releases };
  }

  /** Seconds since the last touch, key or mouse move. */
  const quiet = () => (Date.now() - W.lastInput) / 1000;

  G.Wake = { init, sync, info, quiet, IDLE_MS };
})((window.KQ = window.KQ || {}));
