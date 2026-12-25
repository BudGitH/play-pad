/* ============================================================================
 * FILE: lift-pad.js
 * PURPOSE: The lift's panel for fingers (G.LiftPad): a steel plate with the red display, a round button for every storey
 *          that glows until the lift has been there, doors open / close, the bell, and "Get out" where one may. The
 *          number keys work too. Text enters the DOM through textContent only.
 * BUSINESS CONTEXT: PLAY-037 L4, L5, H8 (buttons of at least 48 px on every device).
 * DEPENDENCIES: util.js (U.el), boot state (S().root), lift.css. Driven by lift-ride.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const el = (...a) => G.U.el(...a);
  /** The buttons below the storeys: action, mark, spoken label. */
  const KEYS = [
    ["open", "\u25C0\u25B6", "Doors open"],
    ["close", "\u25B6\u25C0", "Doors close"],
    ["bell", "\uD83D\uDD14", "Bell"],
  ];
  let pad = null;

  /** One round button. */
  function key(cls, text, label, fn) {
    const b = el("button", { cls: "kq-lift-key " + cls, type: "button", text, on: { click: fn } });
    b.setAttribute("aria-label", label);
    return b;
  }

  /** The storeys in rows from the bottom up (lift.css), the highest on top as in a real lift. */
  function storeys(floors, press) {
    const box = el("div", { cls: "kq-lift-storeys" });
    const keys = {};
    for (let n = 1; n <= floors; n += 1) {
      keys[n] = key("", String(n), "Storey " + n, () => press("floor", n));
      box.appendChild(keys[n]);
    }
    return { box, keys };
  }

  /** Digits pressed on a keyboard: 1 to 9, and a second digit within a moment for 10 and up. */
  function typed(floors, press) {
    let last = { n: 0, t: 0 };
    return function (e) {
      if (!/^[0-9]$/.test(e.key) || e.repeat) return;
      const two = e.timeStamp - last.t < 700 ? last.n * 10 + Number(e.key) : 0;
      const n = two && two <= floors ? two : Number(e.key);
      last = { n, t: e.timeStamp };
      e.preventDefault();
      if (n >= 1) press("floor", n);
    };
  }

  /** Put the panel up. `press(what, n)`: what = floor, open, close, bell, leave. */
  function show(L, press) {
    hide();
    const led = el("div", { cls: "kq-lift-led" });
    led.setAttribute("role", "status");
    const s = storeys(L.floors, press);
    const row = el("div", { cls: "kq-lift-row" });
    KEYS.forEach(([what, mark, label]) =>
      row.appendChild(key("door", mark, label, () => press(what))),
    );
    const out = el("button", {
      cls: "kq-lift-out",
      type: "button",
      text: "Get out here",
      on: { click: () => press("leave") },
    });
    const root = el("div", { cls: "kq-lift-pad" });
    root.setAttribute("role", "group");
    root.setAttribute("aria-label", "Lift buttons");
    root.append(led, s.box, row, out);
    const onKey = typed(L.floors, press);
    window.addEventListener("keydown", onKey);
    G.S.root.appendChild(root);
    pad = { root, led, keys: s.keys, out, onKey };
  }

  /** Bring lights, display and "Get out" up to date. */
  function update(L) {
    if (!pad) return;
    const arrow = L.phase !== "move" ? "" : L.dir > 0 ? "\u25B2 " : "\u25BC ";
    pad.led.textContent = arrow + L.at;
    Object.entries(pad.keys).forEach(([n, b]) => {
      const lit = L.calls.includes(Number(n));
      b.classList.toggle("lit", lit);
      b.setAttribute("aria-pressed", String(lit));
      const home = Number(n) === L.goal;
      b.classList.toggle("home", home);
      b.setAttribute("aria-label", `Storey ${n}` + (home ? ", home" : ""));
    });
    pad.out.hidden = !(KQ.Sim.Lift.canLeave(L) && L.calls.length);
  }

  /** Take the panel away. */
  function hide() {
    if (!pad) return;
    window.removeEventListener("keydown", pad.onKey);
    pad.root.remove();
    pad = null;
  }

  G.LiftPad = { show, update, hide };
})((window.KQ = window.KQ || {}));
