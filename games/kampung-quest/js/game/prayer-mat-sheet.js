/* ============================================================================
 * FILE: prayer-mat-sheet.js
 * PURPOSE: The "My prayer mat" sheet: tabs Colour (8), Pattern (6) and Border (4 border colours and
 *          the tassels), a live 3D preview (the real mat in the world is restyled as you tap), Save
 *          or Cancel. Opened from the prayer card's small mat button and from the Bag.
 * BUSINESS CONTEXT: owner request "when solat, open an option to lay a mat, which can be customised".
 *   Child-friendly: every choice is a picture, nothing is wrong, nothing costs coins. A compact
 *   sheet (bottom sheet on a phone, <= 45 % of the screen high; a side panel on wide screens) so the
 *   hero and the mat stay visible.
 * DEPENDENCIES: KQ.Sim.PrayerMat, KQ.Figures.PrayerMatPaint (tile pictures), prayer-mat.js, ritual-ui.js
 *   (panel variant, camera shift, minimise the prayer card), camera.js, ui-core.js. Reuses the
 *   wardrobe's tab / swatch styles.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const M = () => KQ.Sim.PrayerMat;
  /** How far ahead of the hero (m) the preview mat lies when the sheet is opened from the Bag. */
  const PREVIEW_AHEAD_M = 1.3;

  const W = { handle: null, draft: null, tab: "colour", ui: null, committed: false, ctx: null };
  const TABS = [
    { id: "colour", name: "Colour" },
    { id: "pattern", name: "Pattern" },
    { id: "border", name: "Border" },
  ];

  /** Try a change: update the draft, the live mat, the name line and the open panel. */
  function change(next) {
    W.draft = M().patch(W.draft, next);
    G.PrayerMat.restyle(W.draft);
    G.Audio.play("tap");
    refresh();
  }

  /** The status line names the mat as it is now. */
  function refresh() {
    W.ui.status.textContent = M().nameOf(W.draft);
    G.UI.announce(M().nameOf(W.draft));
    renderPanel();
  }

  /** A round colour swatch (base or border colour). */
  function swatch(hex, name, on, key, onPick) {
    return U.el(
      "button",
      {
        type: "button",
        cls: "kq-wd-swatch kq-mat-swatch" + (on ? " is-on" : ""),
        style: "--sw:" + hex + ";",
        "aria-pressed": String(on),
        "aria-label": name,
        title: name,
        "data-key": key,
        on: { click: onPick },
      },
      on ? G.Pictures.icon("check", "kq-wd-tick") : null,
    );
  }

  /** The Colour tab: the eight base colours. */
  function colourPanel() {
    const row = U.el("div", { cls: "kq-wd-swatches kq-mat-swatches", role: "group" });
    M().BASES.forEach((b) =>
      row.appendChild(
        swatch(b.hex, b.name, W.draft.base === b.id, "base:" + b.id, () => change({ base: b.id })),
      ),
    );
    return [row];
  }

  /** A pattern picture: the real design painted small on a canvas. */
  function patternPicture(id) {
    const c = U.el("canvas", { cls: "kq-mat-pic", width: 46, height: 76, "aria-hidden": "true" });
    KQ.Figures.PrayerMatPaint.paint(
      c.getContext("2d"),
      46,
      76,
      Object.assign({}, W.draft, { pattern: id }),
    );
    return c;
  }

  /** The Pattern tab: the six field patterns as pictures (the name is in the label and the line above). */
  function patternPanel() {
    const row = U.el("div", { cls: "kq-mat-patterns", role: "group" });
    M().PATTERNS.forEach((p) =>
      row.appendChild(
        U.el(
          "button",
          {
            type: "button",
            cls: "kq-tile kq-mat-pattern" + (W.draft.pattern === p.id ? " is-now" : ""),
            "aria-pressed": String(W.draft.pattern === p.id),
            "aria-label": p.name,
            title: p.name,
            "data-key": "pattern:" + p.id,
            on: { click: () => change({ pattern: p.id }) },
          },
          patternPicture(p.id),
        ),
      ),
    );
    return [
      row,
      U.el("p", { cls: "kq-small", text: M().find(M().PATTERNS, W.draft.pattern).name }),
    ];
  }

  /** The Border tab: four border colours and the tassels switch. */
  function borderPanel() {
    const row = U.el("div", { cls: "kq-wd-swatches kq-mat-swatches", role: "group" });
    M().BORDERS.forEach((b) =>
      row.appendChild(
        swatch(b.hex, b.name, W.draft.border === b.id, "border:" + b.id, () =>
          change({ border: b.id }),
        ),
      ),
    );
    const tassels = U.el("button", {
      type: "button",
      cls: "kq-btn kq-mat-tassels" + (W.draft.tassels ? " is-on" : ""),
      "aria-pressed": String(W.draft.tassels),
      "data-key": "tassels",
      text: W.draft.tassels ? "Tassels: on" : "Tassels: off",
      on: { click: () => change({ tassels: !W.draft.tassels }) },
    });
    return [row, tassels];
  }

  const PANELS = { colour: colourPanel, pattern: patternPanel, border: borderPanel };

  /** Rebuild the open tab's panel, keeping keyboard focus on the same tile. */
  function renderPanel() {
    const ui = W.ui;
    const key = document.activeElement && document.activeElement.getAttribute("data-key");
    U.clear(ui.panel);
    PANELS[W.tab]().forEach((n) => ui.panel.appendChild(n));
    ui.panel.setAttribute("aria-labelledby", "kqMatTab-" + W.tab);
    ui.tabs.forEach((t) => {
      const on = t.id === W.tab;
      t.el.setAttribute("aria-selected", String(on));
      t.el.tabIndex = on ? 0 : -1;
      t.el.classList.toggle("is-on", on);
    });
    const again = key && ui.panel.querySelector('[data-key="' + key + '"]');
    if (again) again.focus({ preventScroll: true });
  }

  /** The tab bar. */
  function tabBar() {
    const bar = U.el("div", { cls: "kq-wd-tabs", role: "tablist", "aria-label": "Mat sections" });
    const tabs = TABS.map((def) => {
      const el = U.el("button", {
        type: "button",
        cls: "kq-wd-tab",
        role: "tab",
        id: "kqMatTab-" + def.id,
        "data-tab": def.id,
        "aria-selected": "false",
        text: def.name,
        on: { click: () => ((W.tab = def.id), renderPanel()) },
      });
      bar.appendChild(el);
      return { id: def.id, el };
    });
    return { bar, tabs };
  }

  /** The sheet's content. */
  function build() {
    const ui = {
      status: U.el("p", { cls: "kq-note", role: "status" }),
      panel: U.el("div", { cls: "kq-wd-panel kq-mat-panel", role: "tabpanel" }),
    };
    W.ui = ui;
    const bar = tabBar();
    ui.tabs = bar.tabs;
    const foot = U.el(
      "div",
      { cls: "kq-wd-foot" },
      U.el(
        "div",
        { cls: "kq-bubble-actions kq-wd-actions" },
        G.UI.btn("Save", { cls: "primary kq-mat-save", icon: "check", onClick: save }),
        G.UI.btn("Cancel", { icon: "close", onClick: () => G.UI.closeSheet("cancel") }),
      ),
    );
    return U.el("div", { cls: "kq-menu kq-wd kq-mat" }, [
      G.UI.header("My prayer mat"),
      ui.status,
      bar.bar,
      ui.panel,
      foot,
    ]);
  }

  /** Save: keep the look (the laid-mat memories stay as they are), write the game, close. */
  function save() {
    const keep = G.PrayerMat.spec();
    S().sim.mat = M().patch(W.draft, { auto: keep.auto, hall: keep.hall });
    W.committed = true;
    G.Audio.play("good");
    const ok = G.Loop.save();
    G.UI.closeSheet("save");
    G.UI.toast(
      ok ? "Your prayer mat is ready!" : "Your mat is on, but this game could not keep it.",
      ok ? "good" : "hint",
      3200,
    );
  }

  /** Frame the mat from behind and above, above the sheet. */
  function frameMat() {
    const k = G.PrayerMat.state;
    if (!k.spot) return;
    const mid = M().matAt(k.spot.x, k.spot.z, k.spot.heading);
    const P = S().player.pos;
    const t = 0.75; // look between the hero and the mat, so both stay in the picture
    G.Camera.shot({
      target: { x: P.x + (mid.x - P.x) * t, y: k.baseY, z: P.z + (mid.z - P.z) * t },
      yaw: k.spot.heading,
      pitch: 0.8,
      dist: G.RitualUI.variant() === "bottom" ? 3.7 : 3.1,
      lift: 0.1,
      rate: 3,
    });
    G.RitualUI.fitShift();
  }

  /** Open from the Bag: lock the hero and lay a preview mat a little ahead. */
  function previewFromBag() {
    const P = S().player;
    const f = [Math.sin(P.heading), Math.cos(P.heading)];
    const spot = {
      x: P.pos.x + f[0] * PREVIEW_AHEAD_M,
      z: P.pos.z + f[1] * PREVIEW_AHEAD_M,
      heading: P.heading,
    };
    W.heading0 = P.heading;
    G.Player.lock(P, null, null);
    G.PrayerMat.lay(spot, P.pos.y, true, true);
  }

  /** Open from the prayer card: tuck the card away, keep the hero on the laid mat (laying it if needed). */
  function previewFromPrayer() {
    const ctl = G.RitualUI.active;
    if (ctl) ctl.minimise("game");
    if (!G.PrayerMat.isLaid()) {
      const at = G.PrayerFlow.state.praySpot;
      G.PrayerMat.lay(at, S().player.pos.y, true, true);
      W.layOnClose = true;
    }
  }

  /** The sheet closed (any way): undo an unsaved preview and give the hero and the camera back. */
  function finish() {
    G.PrayerMat.restyle(G.PrayerMat.spec()); // the saved look (the new one after Save, the old one after Cancel)
    G.Camera.clearShot();
    G.Camera.setShift(0, 0);
    document.getElementById("kq").classList.remove("kq-mat-open");
    if (W.ctx === "bag") {
      G.PrayerMat.rollUp(true);
      S().player.heading = W.heading0;
      G.Player.release(S().player);
    } else {
      if (W.layOnClose) G.PrayerMat.rollUp(true);
      const ctl = G.RitualUI.active;
      if (ctl && ctl.minimised) ctl.restore();
      G.PrayerFlow.refit();
    }
    W.handle = W.ui = W.layOnClose = null;
  }

  /**
   * Open the sheet. `from` is "prayer" (the prayer card's mat button: the mat under the hero is
   * restyled) or "bag" (a preview mat lies ahead of the hero).
   */
  function open(from) {
    if (W.handle) return W.handle;
    if (S().player.locked && from !== "prayer") {
      G.UI.toast("Finish what you are doing first, then dress your mat.", "hint", 2600);
      return null;
    }
    W.ctx = from === "prayer" ? "prayer" : "bag";
    W.draft = M().sanitize(G.PrayerMat.spec());
    W.committed = false;
    W.tab = "colour";
    if (W.ctx === "bag") previewFromBag();
    else previewFromPrayer();
    G.PrayerMat.restyle(W.draft);
    const box = build();
    refresh();
    W.handle = G.UI.openSheet({
      el: box,
      label: "My prayer mat",
      variant: G.RitualUI.variant(),
      scrim: false,
      onClose: finish,
      focus: ".kq-wd-tab.is-on",
    });
    document.getElementById("kq").classList.add("kq-mat-open");
    frameMat();
    return W.handle;
  }

  /** What a test can see. */
  function debug() {
    return {
      open: Boolean(W.handle),
      tab: W.tab,
      draft: W.draft ? Object.assign({}, W.draft) : null,
      from: W.ctx,
    };
  }

  G.PrayerMatSheet = { open, debug };
})((window.KQ = window.KQ || {}));
