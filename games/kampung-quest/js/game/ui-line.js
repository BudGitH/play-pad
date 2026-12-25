/* ============================================================================
 * FILE: ui-line.js
 * PURPOSE: The parts the menus are built of (G.Line): a stop (a round picture or icon with its name) on the green line,
 *          and pages of things that never scroll (as many as fit, arrows, "2 of 6", a swipe).
 * BUSINESS CONTEXT: PLAY-038, direction C "Station signs" (features/kampung-quest-menus/): each choice is a stop of an
 *   MRT line. On a phone on its side the line runs across, upright it runs down with the names beside the stops.
 *   Pages instead of a long list, because a cut-off list looked like the end of the list on phones (PLAY-034).
 * DEPENDENCIES: util.js, pictures.js, data/menu-pics.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;

  /** The round face of a stop: a cell of the picture sheet, else an icon; with a tick when done (never colour alone). */
  function face(o) {
    const at = o.pic && KQ.MenuPics.cell(o.pic);
    const el = U.el("span", { cls: "kq-stop-pic" + (at ? "" : " is-icon"), "aria-hidden": "true" });
    if (at) {
      el.style.backgroundImage = 'url("' + KQ.MenuPics.sheet() + '")';
      el.style.backgroundSize = at.size;
      el.style.backgroundPosition = at.at;
    } else el.appendChild(o.node || G.Pictures.icon(o.icon || "star"));
    if (o.state === "done") el.appendChild(G.Pictures.icon("check", "kq-stop-tick"));
    return el;
  }

  /**
   * One stop. o: { name, sub, say (spoken instead of the name), pic | icon | node, go (what a tap does),
   * state: "now" | "done" | "" , cls }. Without `go` it is a picture, not a button.
   */
  function stop(o) {
    const tag = o.go ? "button" : "div";
    return U.el(
      tag,
      {
        cls: "kq-stop" + (o.state ? " is-" + o.state : "") + (o.cls ? " " + o.cls : ""),
        type: o.go ? "button" : null,
        role: o.go ? null : "group",
        tabindex: o.go ? null : "-1", // focus may be put there, Tab passes by
        "aria-label": o.say || null,
        on: o.go ? { click: o.go } : null,
      },
      face(o),
      U.el(
        "span",
        { cls: "kq-stop-name" },
        U.el("b", { text: o.name }),
        o.sub ? U.el("small", { text: o.sub }) : null,
      ),
    );
  }

  /** A short line that shows all its stops at once (the pause menu). */
  function line(stops) {
    return U.el("div", { cls: "kq-line" }, stops);
  }

  /** The two arrows and the page number. */
  function pager(turn) {
    const arrow = (by, label) =>
      U.el(
        "button",
        {
          type: "button",
          cls: "kq-page-btn" + (by < 0 ? " is-back" : ""),
          "aria-label": label,
          on: { click: () => turn(by) },
        },
        G.Pictures.icon("chevron"),
      );
    return {
      back: arrow(-1, "Page before"),
      on: arrow(1, "Next page"),
      count: U.el("span", { cls: "kq-page-count", role: "status" }),
    };
  }

  /** Turn the page with a sideways swipe over the box. */
  function swipe(box, turn) {
    let x0 = null;
    box.addEventListener("pointerdown", (e) => (x0 = e.clientX));
    box.addEventListener("pointercancel", () => (x0 = null));
    box.addEventListener("pointerup", function (e) {
      const by = x0 === null ? 0 : e.clientX - x0;
      x0 = null;
      if (Math.abs(by) > 60) turn(by < 0 ? 1 : -1);
    });
  }

  /**
   * Pages of `make` functions (each returns one element). `fit(w, h)` -> { cols, rows, size, down } for the room there
   * is; `size` is the picture's width in px. The page is filled again when the room changes (a turned phone), starting
   * from the first thing that was in view.
   */
  function pages(makes, fit, cls) {
    const st = { first: 0, per: 1, key: "" };
    const box = U.el("div", { cls: "kq-page " + (cls || "") });
    const nav = pager((by) => show(st.first + by * st.per, true));
    const el = U.el("div", { cls: "kq-pages" }, nav.back, box, nav.on, nav.count);

    /** Fill the page that holds thing number `i`. */
    function show(i, byHand) {
      const last = Math.max(0, Math.ceil(makes.length / st.per) - 1);
      const page = U.clamp(Math.floor(Math.max(0, i) / st.per), 0, last);
      st.first = page * st.per;
      U.clear(box);
      makes.slice(st.first, st.first + st.per).forEach((make) => box.appendChild(make()));
      nav.count.textContent = page + 1 + " of " + (last + 1);
      nav.back.disabled = page === 0;
      nav.on.disabled = page === last;
      el.classList.toggle("is-one", last === 0);
      if (byHand) G.Audio.play("tap");
      // an arrow that has just gone out hands the focus to its twin
      if (byHand && document.activeElement === document.body)
        (page ? nav.back : nav.on).focus({ preventScroll: true });
    }

    /** Measure the room and lay the page out again when it has changed. */
    function measure() {
      const w = box.clientWidth;
      const h = box.clientHeight;
      if (!w || !h) return;
      const f = fit(w, h);
      const key = [f.cols, f.rows, f.size, f.down].join();
      if (key === st.key) return;
      st.key = key;
      st.per = Math.max(1, f.cols * f.rows);
      box.style.setProperty("--kq-cols", f.cols);
      box.style.setProperty("--kq-rows", f.rows);
      box.style.setProperty("--kq-stop", f.size + "px");
      box.classList.toggle("is-down", Boolean(f.down));
      show(st.first);
    }

    swipe(box, (by) => show(st.first + by * st.per, true));
    const seen = new ResizeObserver(() => (box.isConnected ? measure() : seen.disconnect())); // a closed board lets go
    seen.observe(box);
    return { el, measure, find: (i) => show(i) };
  }

  /** How many stops of a line fit: across on a wide page, one under the other on an upright phone. */
  function fitLine(w, h) {
    if (w < 560 && h > w) {
      const rows = Math.max(3, Math.floor(h / 80));
      return { cols: 1, rows, size: Math.min(84, Math.floor(h / rows) - 12), down: true };
    }
    const rows = Math.max(1, Math.round(h / (h > 460 ? 190 : 150)));
    const size = Math.min(124, Math.floor(h / rows) - 64); // two lines of name and "Doing now"
    return { cols: Math.max(2, Math.min(7, Math.floor(w / Math.max(136, size + 34)))), rows, size };
  }

  /** How many cards of a shelf fit. */
  function fitShelf(w, h) {
    const big = Math.min(w, h) > 460 ? 1.4 : 1;
    const cols = Math.max(3, Math.min(9, Math.floor(w / (116 * big))));
    const rows = Math.max(1, Math.floor(h / (104 * big)));
    return { cols, rows, size: Math.min(72 * big, Math.floor(h / rows) - 50) };
  }

  G.Line = { stop, line, pages, fitLine, fitShelf };
})((window.KQ = window.KQ || {}));
