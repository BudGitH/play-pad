/* ============================================================================
 * FILE: home-draw.js
 * PURPOSE: The drawing pad at the child's desk (G.HomeDraw): draw with a finger, a pen or the mouse, eight crayons,
 *          three widths, one step back, a new sheet; and the drawing as a picture (`canvasOf`) for the fridge.
 * BUSINESS CONTEXT: PLAY-037 H3 ("draw a picture that then hangs on the fridge"), H4 (it is saved), H8 (every device).
 * DEPENDENCIES: ui-core.js (openSheet), sim/home-state.js (the paper's size and what fits on it).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const Rules = () => KQ.Sim.HomeState;
  const CRAYONS = [
    ["Black", "#2b2b33"],
    ["Red", "#e2503a"],
    ["Orange", "#f28a2e"],
    ["Yellow", "#f7c92f"],
    ["Green", "#3fa34d"],
    ["Blue", "#2f7fd0"],
    ["Purple", "#8a5fc7"],
    ["Brown", "#8a5a34"],
  ];
  /** The widths in paper units (the sheet is 100 wide). */
  const WIDTHS = [
    ["Thin", 0.9],
    ["Middle", 2.2],
    ["Thick", 5],
  ];
  const D = { pad: null };

  /** One stroke as a smooth line; a tap is a dot. */
  function paintStroke(c, s, k) {
    c.strokeStyle = c.fillStyle = CRAYONS[s[0]][1];
    c.lineWidth = WIDTHS[s[1]][1] * k;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.moveTo(s[2] * k, s[3] * k);
    if (s.length === 4) c.lineTo(s[2] * k + 0.01, s[3] * k);
    for (let i = 4; i < s.length - 2; i += 2) {
      const [x, y] = [s[i] * k, s[i + 1] * k];
      c.quadraticCurveTo(x, y, (x + s[i + 2] * k) / 2, (y + s[i + 3] * k) / 2);
    }
    if (s.length > 4) c.lineTo(s[s.length - 2] * k, s[s.length - 1] * k);
    c.stroke();
  }

  /** The whole sheet on a canvas. */
  function paint(canvas, strokes) {
    const c = canvas.getContext("2d");
    c.fillStyle = "#fffdf6";
    c.fillRect(0, 0, canvas.width, canvas.height);
    strokes.forEach((s) => paintStroke(c, s, canvas.width / Rules().PAPER.w));
  }

  /** The drawing as a new canvas, with a magnet at its top; null for an empty sheet. */
  function canvasOf(strokes) {
    if (!strokes.length) return null;
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 300;
    paint(canvas, strokes);
    const c = canvas.getContext("2d");
    c.fillStyle = "#e2503a";
    c.beginPath();
    c.arc(200, 16, 12, 0, Math.PI * 2);
    c.fill();
    return canvas;
  }

  const pointsIn = (strokes) => strokes.reduce((n, s) => n + s.length / 2 - 1, 0);
  const full = () => {
    const { points, strokes } = Rules().PAPER;
    return pointsIn(D.pad.strokes) >= points || D.pad.strokes.length > strokes;
  };

  /** Where a pointer is on the paper, in paper units. */
  function at(e) {
    const { w, h } = Rules().PAPER;
    const r = D.pad.canvas.getBoundingClientRect();
    const on = (v, size, max) => Math.round(U.clamp((v / size) * max, 0, max));
    return [on(e.clientX - r.left, r.width, w), on(e.clientY - r.top, r.height, h)];
  }

  /** A finger comes down: a new stroke with the crayon chosen. */
  function down(e) {
    if (D.pad.line || D.pad.strokes.length >= Rules().PAPER.strokes || full()) return;
    e.preventDefault();
    D.pad.canvas.setPointerCapture(e.pointerId);
    D.pad.id = e.pointerId;
    D.pad.line = [D.pad.crayon, D.pad.width, ...at(e)];
    D.pad.strokes.push(D.pad.line);
    refresh();
  }

  /** The finger moves: the points between two frames too, so a quick line stays round. */
  function move(e) {
    const { line, id } = D.pad;
    if (!line || e.pointerId !== id) return;
    const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    (all.length ? all : [e]).forEach(function (p) {
      const [x, y] = at(p);
      const n = line.length;
      if (full() || Math.hypot(x - line[n - 2], y - line[n - 1]) < 1) return;
      line.push(x, y);
    });
    paint(D.pad.canvas, D.pad.strokes);
  }

  /** The finger is lifted. */
  function lift(e) {
    if (D.pad && e.pointerId === D.pad.id) D.pad.line = null;
  }

  /** Paint the sheet and set which tools can be used. */
  function refresh() {
    paint(D.pad.canvas, D.pad.strokes);
    D.pad.back.disabled = D.pad.fresh.disabled = !D.pad.strokes.length;
  }

  /** The paper. */
  function paper() {
    const canvas = U.el("canvas", { cls: "kq-draw-paper", role: "img", "aria-label": "Your drawing" }); // prettier-ignore
    canvas.width = 800;
    canvas.height = 600;
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    ["pointerup", "pointercancel"].forEach((k) => canvas.addEventListener(k, lift));
    return canvas;
  }

  /** A row of buttons of which one is chosen. `look(button, row)` dresses each. */
  function choice(rows, key, look) {
    const all = rows.map(function (row, i) {
      const b = U.el("button", { type: "button", cls: "kq-draw-key kq-draw-" + key });
      b.setAttribute("aria-label", row[0]);
      look(b, row, i);
      b.addEventListener("click", () => pick(i));
      return b;
    });
    /** Choose one: only its button is pressed. */
    function pick(i) {
      D.pad[key] = i;
      all.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    }
    pick(D.pad[key]);
    return all;
  }

  /** A tool with a picture. */
  function tool(name, icon, run) {
    const b = U.el("button", { type: "button", cls: "kq-draw-key", "aria-label": name }, G.Pictures.icon(icon)); // prettier-ignore
    b.addEventListener("click", run);
    return b;
  }

  /** Crayons, widths, one step back, a new sheet, done. */
  function tools() {
    const box = U.el("div", { cls: "kq-draw-tools" });
    const dot = (b, row, i) => b.appendChild(U.el("span", { cls: "kq-draw-dot is-" + i }));
    D.pad.back = tool("One step back", "undo", () => (D.pad.strokes.pop(), refresh()));
    D.pad.fresh = tool("New sheet", "refresh", () => ((D.pad.strokes.length = 0), refresh()));
    const done = U.el("button", { type: "button", cls: "kq-draw-done", text: "Hang it up" });
    done.addEventListener("click", () => G.UI.closeSheet("done"));
    box.append(
      ...choice(CRAYONS, "crayon", (b, row) => b.style.setProperty("--crayon", row[1])),
      ...choice(WIDTHS, "width", dot),
      D.pad.back,
      D.pad.fresh,
      done,
    );
    return box;
  }

  /** Open the pad with a drawing on it; `done(strokes)` when it closes, however it closes. */
  function open(strokes, done) {
    D.pad = { strokes: strokes.map((s) => s.slice()), crayon: 5, width: 1, line: null };
    D.pad.canvas = paper();
    const el = U.el("div", { cls: "kq-draw" }, D.pad.canvas, tools());
    refresh();
    return G.UI.openSheet({
      el,
      label: "Draw a picture",
      variant: "draw",
      dismissible: false,
      focus: ".kq-draw-done",
      onClose: function () {
        const drawn = D.pad.strokes;
        D.pad = null;
        done(drawn);
      },
    });
  }

  G.HomeDraw = { open, canvasOf, debug: () => D.pad && { strokes: D.pad.strokes.length } };
})((window.KQ = window.KQ || {}));
