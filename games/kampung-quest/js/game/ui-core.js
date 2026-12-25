/* ============================================================================
 * FILE: ui-core.js
 * PURPOSE: UI plumbing shared by every screen: the single modal "sheet" with a focus trap that
 *          returns focus to the opener, toasts, a polite live region, buttons and the
 *          read-to-me button.
 * BUSINESS CONTEXT: AC-15 (keyboard-playable, focus rings, >= 48 px targets, captions) and the
 *   chosen design D ("Every dialog traps focus and returns it to the control that opened it").
 *   All text enters the DOM through textContent (U.el).
 * DEPENDENCIES: util.js, pictures.js, speech.js. Needs the #kq root from index.html.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const FOCUSABLE =
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

  const UI = {
    root: null,
    layer: null,
    toasts: null,
    live: null,
    liveCaption: null,
    sheet: null,
    handle: null,
    queue: [],
    pill: null,
  };

  /**
   * Look up the layer, toast and live-region elements in the game root; call once at boot before
   * any sheet opens.
   */
  function init(root) {
    UI.root = root;
    UI.layer = root.querySelector("#kqSheetLayer");
    UI.toasts = root.querySelector("#kqToasts");
    UI.live = root.querySelector("#kqLive");
    UI.liveCaption = root.querySelector("#kqLiveCaption");
  }

  /** Keyboard focus goes to the 3D view (not a control) so the next Tab starts at the HUD's first item. */
  function focusHome() {
    const a = document.activeElement;
    if (a && a !== document.body && a.offsetParent !== null) return false;
    const stage = UI.root && UI.root.querySelector("#kqStage");
    if (stage) stage.focus({ preventScroll: true });
    return true;
  }

  /** The visible, tabbable elements inside a container (the candidates for the focus trap). */
  function focusables(container) {
    return Array.from(container.querySelectorAll(FOCUSABLE)).filter(
      (n) => n.offsetParent !== null && !n.closest("[inert]"),
    );
  }

  /** The box Tab is kept inside: the open sheet, else the title card while it is up. */
  function trapScope() {
    if (UI.sheet) return UI.sheet;
    const title = UI.root && UI.root.querySelector("#kqTitle");
    return title && !title.hidden ? title : null;
  }

  /**
   * Keep Tab / Shift+Tab inside the open sheet (or the title card), wrapping from last to first and
   * back.
   */
  function trap(e) {
    const scope = trapScope();
    if (e.key !== "Tab" || !scope) return;
    const list = focusables(scope);
    if (!list.length) {
      e.preventDefault();
      return;
    }
    const first = list[0];
    const last = list[list.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !scope.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !scope.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  }

  /**
   * Show one modal sheet. `opts`: { el, label, variant: "center"|"bottom"|"bubble", onClose,
   * dismissible (default true: a tap on the dimmed backdrop closes it, like Esc), scrim (default
   * true), focus (selector to focus first) }. Returns a handle { close() }. Opening a second
   * sheet closes the first.
   */
  function openSheet(opts) {
    if (UI.handle) UI.handle.close("replaced");
    const opener = document.activeElement;
    const { wrap, box } = buildSheet(opts);
    UI.layer.appendChild(wrap);
    UI.sheet = box;
    UI.root.classList.add("kq-modal");
    UI.root.classList.toggle("kq-modal-side", opts.variant === "side");
    UI.root.classList.toggle("kq-modal-panel", !opts.variant || opts.variant === "center");
    if (opts.scrim === false) UI.root.classList.add("kq-modal-clear");
    const handle = { opts, wrap, opener, close: (reason) => closeHandle(handle, reason) };
    UI.handle = handle;
    handle.unwatch = G.SheetScroll.watch(box);
    const first = opts.focus ? box.querySelector(opts.focus) : focusables(box)[0];
    if (first) first.focus({ preventScroll: true });
    return handle;
  }

  /** The backdrop wrapper and the dialog box around `opts.el`. */
  function buildSheet(opts) {
    const wrap = U.el("div", { cls: "kq-sheet kq-sheet-" + (opts.variant || "center") });
    if (opts.scrim === false) wrap.classList.add("kq-noscrim");
    else if (opts.dismissible !== false) wrap.addEventListener("click", onBackdropTap);
    const box = U.el("div", {
      cls: "kq-sheet-box",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": opts.label || "Dialog",
    });
    if (opts.variant !== "bubble" && opts.variant !== "full") box.appendChild(grabHandle(opts));
    box.appendChild(opts.el);
    wrap.appendChild(box);
    return { wrap, box };
  }

  /** The grab handle of a phone's bottom sheet (CSS shows it only there): drag it down to close the sheet. */
  function grabHandle(opts) {
    const grab = U.el("div", { cls: "kq-grab", "aria-hidden": "true" });
    if (opts.dismissible === false) return grab;
    let y0 = null;
    grab.addEventListener("pointerdown", (e) => (y0 = e.clientY));
    grab.addEventListener("pointerup", (e) => {
      if (y0 !== null && e.clientY - y0 > 50) closeSheet("grab");
      y0 = null;
    });
    return grab;
  }

  /**
   * Tear down a sheet: run its onClose, cancel speech, release held toasts and give focus back to
   * the opener.
   */
  function closeHandle(handle, reason) {
    if (UI.handle !== handle) return;
    UI.handle = null;
    UI.sheet = null;
    UI.root.classList.remove("kq-modal", "kq-modal-clear", "kq-modal-side", "kq-modal-panel");
    handle.unwatch();
    handle.wrap.remove();
    G.Speech.cancel();
    if (handle.opts.onClose) handle.opts.onClose(reason || "closed");
    if (reason === "replaced") return;
    releaseToasts();
    const opener = handle.opener;
    if (opener && opener.isConnected && opener.focus) opener.focus({ preventScroll: true });
    focusHome();
  }

  /** Close the open sheet (if any) with a reason string that is passed to its onClose. */
  function closeSheet(reason) {
    if (UI.handle) UI.handle.close(reason);
  }

  /** A tap on the dimmed backdrop (not on the sheet itself) closes a dismissible sheet (A11Y2-02). */
  function onBackdropTap(e) {
    if (e.target === e.currentTarget) closeSheet("scrim");
  }

  /** A sheet with a dimmed backdrop covers the toast lane; the walking-view sheets (dialogue, prayer) do not. */
  function toastsBlocked() {
    return Boolean(UI.handle && UI.handle.opts.scrim !== false);
  }

  /* ------------------------- the message queue (ONE pill at the top edge) ------------------------- */

  /** The icon on a pill, by kind (a colour is never the only signal). */
  const PILL_ICON = { good: "check", gold: "star", hint: "talk" };
  /** At most this many messages wait behind the one on screen; the oldest hint is dropped first. */
  const QUEUE_CAP = 3;
  /** A swipe or drag of this many pixels throws the pill away. */
  const SWIPE_PX = 28;
  const MIN_SHOW_MS = 1500;

  /** How long a message stays: long enough to read at a child's pace, never longer than the caller asked. */
  function showMs(text, ms, backlog) {
    const tuned = Math.min(5600, Math.max(2400, 1900 + 42 * text.length));
    const base = ms ? Math.min(ms, tuned) : tuned;
    return Math.max(MIN_SHOW_MS, backlog ? base * 0.7 : base);
  }

  /** Throw one pill away (a tap, a swipe, or its time) and show the next waiting message. */
  function retirePill(node) {
    const Q = UI.pill;
    if (!Q || Q.node !== node || Q.leaving) return;
    Q.leaving = true;
    clearTimeout(Q.timer);
    node.classList.add("is-out");
    setTimeout(() => {
      node.remove();
      if (UI.pill === Q) UI.pill = null;
      pump();
    }, 170);
  }

  /** Remove the shown pill now (no exit fade) and show the next waiting one. */
  function dropPill() {
    const Q = UI.pill;
    clearTimeout(Q.timer);
    Q.node.remove();
    UI.pill = null;
    pump();
  }

  /** Tap or swipe on a pill dismisses it. */
  function wirePill(node) {
    let from = null;
    node.addEventListener("pointerdown", (e) => (from = { x: e.clientX, y: e.clientY }));
    node.addEventListener("pointerup", (e) => {
      if (!from) return;
      const far = Math.hypot(e.clientX - from.x, e.clientY - from.y) >= SWIPE_PX;
      from = null;
      retirePill(node);
      if (far) G.Audio.play("tap");
    });
    node.addEventListener("pointercancel", () => (from = null));
  }

  /** Build the pill for one message: icon + short text, in the game's rounded style. */
  function buildPill(item) {
    const node = U.el(
      "div",
      { cls: "kq-toast kq-pill " + (item.kind || ""), role: "presentation" },
      U.el(
        "span",
        { cls: "kq-pill-ic", "aria-hidden": "true" },
        G.Pictures.icon(PILL_ICON[item.kind] || "talk"),
      ),
      U.el("span", { cls: "kq-pill-text", text: item.text }),
    );
    if (item.tag) node.setAttribute("data-tag", item.tag);
    wirePill(node);
    return node;
  }

  /** Show the next waiting message when nothing is on screen and nothing blocks the lane. */
  function pump() {
    if (UI.pill && !UI.pill.node.isConnected) clearTimeout(UI.pill.timer), (UI.pill = null); // removed from outside
    if (UI.pill || !UI.queue.length || toastsBlocked()) return;
    const item = UI.queue.shift();
    const node = buildPill(item);
    UI.toasts.appendChild(node);
    UI.pill = { node, item, timer: null };
    UI.pill.timer = setTimeout(
      () => retirePill(node),
      showMs(item.text, item.ms, UI.queue.length > 0),
    );
  }

  /** Show what was held back, if nothing blocks the lane any more (the newest two at most). */
  function releaseToasts() {
    if (toastsBlocked()) return;
    while (UI.queue.length > 2) UI.queue.shift();
    pump();
  }

  /** Add a message: a repeat of what is showing or waiting is ignored, a tagged one replaces its older self. */
  function enqueue(item) {
    const same = (m) => m.text === item.text || (item.tag && m.tag === item.tag);
    if (UI.pill && same(UI.pill.item)) {
      if (item.tag && UI.pill.item.text !== item.text) retirePill(UI.pill.node);
      else return;
    }
    UI.queue = UI.queue.filter((m) => !same(m));
    UI.queue.push(item);
    while (UI.queue.length > QUEUE_CAP) {
      const i = UI.queue.findIndex((m) => m.kind === "hint");
      UI.queue.splice(i < 0 ? 0 : i, 1);
    }
    pump();
  }

  /** A transient message in the single queue: one slim pill at the top edge at a time. kind: "" | "good" |
   *  "gold" | "hint". Screen readers hear it through the polite live region (the pill has no role).
   *  While a backdrop sheet is open it waits and shows when the sheet closes, so it never hides sheet
   *  content (A11Y2-05); the announcement is not delayed. An optional `tag` lets the caller retire it
   *  early with dismissToast(tag). */
  function toast(text, kind, ms, tag) {
    announce(text);
    enqueue({ text, kind, ms, tag });
  }

  /** Retire a tagged toast (shown or still waiting) once what it said is no longer true. */
  function dismissToast(tag) {
    UI.queue = UI.queue.filter((m) => m.tag !== tag);
    // a tagged message is being replaced (e.g. the city welcome after a trip), so it goes at once, with no
    // fade, and its replacement is never queued behind a stale line
    if (UI.pill && UI.pill.item.tag === tag) dropPill();
    announce("");
  }

  /** Drop every message (shown and waiting). */
  function clearToasts() {
    UI.queue = [];
    if (UI.pill) retirePill(UI.pill.node);
  }

  /** How long a spoken message stays in the live region before it is cleared (so it never goes stale). */
  const LIVE_CLEAR_MS = 6000;

  /**
   * Polite screen-reader message. channel "caption" uses its own region (azan and prayer text). The
   * text is cleared after a few seconds, or at once by announce("") (e.g. when the step it
   * described is done), so a reader browsing the page never meets an out-of-date sentence.
   */
  function announce(text, channel) {
    const region = channel === "caption" ? UI.liveCaption : UI.live;
    if (!region) return;
    clearTimeout(region.sayTimer);
    clearTimeout(region.clearTimer);
    region.textContent = "";
    if (!text) return;
    region.sayTimer = setTimeout(() => (region.textContent = text), 30);
    region.clearTimer = setTimeout(() => (region.textContent = ""), LIVE_CLEAR_MS);
  }

  /** A button: btn("Label", { icon, cls, onClick, label, disabled, type }). */
  function btn(text, o) {
    const opts = o || {};
    const kids = [];
    if (opts.icon) kids.push(G.Pictures.icon(opts.icon, opts.iconCls || ""));
    if (text) kids.push(U.el("span", { text }));
    const b = U.el(
      "button",
      {
        type: "button",
        cls: "kq-btn " + (opts.cls || ""),
        "aria-label": opts.label,
        disabled: opts.disabled,
        on: {
          click(e) {
            G.Audio.play("tap");
            if (opts.onClick) opts.onClick(e);
          },
        },
      },
      kids,
    );
    return b;
  }

  /** Read-to-me button (hidden when speech is unavailable). getText() returns the text. */
  function readButton(getText) {
    const b = U.el(
      "button",
      {
        type: "button",
        cls: "kq-btn kq-icon-btn kq-read",
        "aria-label": "Read to me",
        on: { click: () => G.Speech.speak(getText()) },
      },
      G.Pictures.icon("speaker"),
    );
    if (!G.Speech.available()) b.hidden = true;
    return b;
  }

  /** Header row for a sheet: title, optional extras (chips) and a close button. On a narrow screen the
   *  extras drop to their own row so the Close button always stays on screen (A11Y2-02). */
  function header(title, opts) {
    const o = opts || {};
    const kids = [
      U.el("i", { cls: "kq-code", "aria-hidden": "true", text: "KQ" + (o.code || 1) }),
      U.el("h2", { cls: "kq-sheet-title", text: title }),
    ];
    const extras = U.el("div", { cls: "kq-row kq-sheet-extras" });
    (o.extras || []).forEach((x) => extras.appendChild(x));
    if (extras.childNodes.length) kids.push(extras);
    if (o.close !== false) {
      kids.push(
        btn("", {
          icon: "close",
          cls: "kq-icon-btn kq-sheet-close",
          label: "Close",
          onClick: () => closeSheet("button"),
        }),
      );
    }
    return U.el("div", { cls: "kq-sheet-head" }, kids);
  }

  /** Is a modal sheet open? Gameplay input and the azan card wait while one is. */
  function modalOpen() {
    return Boolean(UI.handle);
  }

  G.UI = {
    state: UI,
    init,
    openSheet,
    closeSheet,
    toast,
    dismissToast,
    clearToasts,
    releaseToasts,
    announce,
    btn,
    readButton,
    header,
    modalOpen,
    focusHome,
    trap,
    focusables,
    current: () => UI.handle,
  };
})((window.KQ = window.KQ || {}));
