/* ============================================================================
 * FILE: block-shape.js
 * PURPOSE: The solid pieces of Pudina, the TV-head block hero (KQ.Figures.BlockShape): head, body, arms, hook hands,
 *          thighs, and shins with feet. Each piece is one hard body that never bends.
 * BUSINESS CONTEXT: features/kampung-quest-new-rides/requirements.md (AC-H1, AC-H2). Traced from the owner's sheet,
 *   features/kampung-quest-new-rides/reference/sheet-block-hero.png; models/check_block.py lays the pieces over it.
 * HOW IT WORKS: sizes are written in the sheet's own pixels (front view; y up from the soles, x from the middle, z ahead
 *   of the hip axle) and turned into figure units at the end. A piece is a loft of rounded rectangles, a turned
 *   profile, or (the hook) a tube of changing thickness. Every hinge has a round barrel in it, so an open joint shows
 *   a hinge and never a gap.
 * DEPENDENCIES: THREE (r147). Classic script; no work until the first wearBlock (block-body.js).
 * HOW TO TEST: npx playwright test tests/kampung-quest-block-hero.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** One figure unit in metres (props in the hand keep the size they have for Dani). */
  const SCALE = 1.57;
  /** One pixel of the sheet in figure units: 448 px of figure make 1.30 m. */
  const PX = 0.0029 / SCALE;
  /** The joints in sheet px: hip axle, knee, neck, shoulder, wrist and the middle of the hook. */
  const J = Object.freeze({
    hip: { x: 31, y: 104 },
    knee: { x: 33, y: 78 },
    neck: { y: 271, z: -5 },
    shoulder: { x: 78, y: 241, z: -4 },
    wrist: 71,
    grip: 97,
  });
  const COLOURS = { mint: "#5ad2a4", groove: "#23896a", cream: "#ffeac6", cloth: "#f7f6f1" };
  const ROUND = 4; // steps round a quarter corner

  /** An empty piece to add shapes to: positions, colours, picture corners and triangles. */
  const blank = () => ({ pos: [], col: [], uv: [], idx: [] });

  /** Add rings of points (each the same length) as a closed skin; `caps` closes both ends with a fan. */
  function skin(out, rings, colour, caps) {
    const base = out.pos.length;
    const n = rings[0].length;
    rings.forEach((r) => r.forEach((p) => out.pos.push(p)));
    const quad = (a, b, c, d) => out.idx.push([a, b, c], [a, c, d]);
    for (let r = 0; r + 1 < rings.length; r += 1)
      for (let i = 0; i < n; i += 1) {
        const j = (i + 1) % n;
        const at = base + r * n;
        quad(at + i, at + j, at + n + j, at + n + i);
      }
    if (caps) {
      const top = base + (rings.length - 1) * n;
      for (let i = 1; i + 1 < n; i += 1) {
        out.idx.push([base, base + i + 1, base + i]);
        out.idx.push([top, top + i, top + i + 1]);
      }
    }
    while (out.col.length < out.pos.length) out.col.push(colour);
    return out;
  }

  /** A rounded rectangle of half sizes a, b round (cx, cz), its corner radius r, its sides bowed out by `bow`. */
  function outline(a, b, cx, cz, r, bow) {
    const pts = [];
    const corner = Math.min(r, a, b);
    for (let q = 0; q < 4; q += 1)
      for (let k = 0; k <= ROUND; k += 1) {
        const t = ((q + k / ROUND) * Math.PI) / 2;
        const sx = q === 0 || q === 3 ? 1 : -1;
        const sz = q < 2 ? 1 : -1;
        pts.push([
          sx * (a - corner) + corner * Math.cos(t),
          sz * (b - corner) + corner * Math.sin(t),
        ]);
        if (k < ROUND || !bow) continue;
        const next = [q === 0 || q === 2 ? -1 : 1, q === 0 || q === 2 ? 1 : -1];
        [-0.6, -0.2, 0.2, 0.6].forEach(function (s) {
          if (q % 2 === 0) pts.push([s * sx * -1 * (a - corner), sz * (b + bow * (1 - s * s))]);
          else pts.push([sx * (a + bow * (1 - s * s)), s * next[1] * -1 * -sz * (b - corner)]);
        });
      }
    return pts.map(([x, z]) => [x + cx, z + cz]);
  }

  /**
   * A solid block standing on its sections, bottom to top. A section is { y, x: [from, to], z: [from, to], r }: its
   * height, its box and its corner radius. Both ends are rounded off by `edge` px.
   * @param {function} [turn] maps [x, y, z] of the block to the piece (a block built along another axis)
   */
  function block(out, sections, edge, colour, turn) {
    const steps = [0, 0.38, 0.72, 1].map((t) => (t * Math.PI) / 2);
    const ring = function (s, inset, y) {
      const [x0, x1] = s.x;
      const [z0, z1] = s.z;
      const flat = outline((x1 - x0) / 2 - inset, (z1 - z0) / 2 - inset, (x0 + x1) / 2, (z0 + z1) / 2, Math.max(1, s.r - inset), s.bow || 0); // prettier-ignore
      return flat.map(([x, z]) => (turn ? turn([x, y, z]) : [x, y, z]));
    };
    const first = sections[0];
    const last = sections[sections.length - 1];
    const rings = steps.map((t) => ring(first, edge * (1 - Math.sin(t)), first.y + edge * (1 - Math.cos(t)))); // prettier-ignore
    sections.slice(1, -1).forEach((s) => rings.push(ring(s, 0, s.y)));
    steps
      .slice()
      .reverse()
      .forEach((t) => rings.push(ring(last, edge * (1 - Math.sin(t)), last.y - edge * (1 - Math.cos(t))))); // prettier-ignore
    return skin(out, rings, colour, true);
  }

  /** A shape turned round the y axis from a profile of [radius, y] bottom to top; `turn` as for block. */
  function turned(out, profile, colour, turn, n) {
    const count = n || 20;
    const rings = profile.map(([r, y]) =>
      Array.from({ length: count }, function (_, i) {
        const a = (-i / count) * Math.PI * 2;
        const p = [r * Math.cos(a), y, -r * Math.sin(a)];
        return turn ? turn(p) : p;
      }),
    );
    return skin(out, rings, colour, true);
  }

  /** Turns the y axis of a shape onto the x axis (hinge barrels). */
  const across =
    (x, y, z) =>
    ([px, py, pz]) => [x + py, y - px, z + pz];

  // ------------------------------------------------------------------ the pieces, joint at the origin
  /** Triangles facing the wrong way are turned round, so every closed piece faces outward. */
  function outward(piece) {
    let volume = 0;
    piece.idx.forEach(function ([a, b, c]) {
      const [p, q, r] = [piece.pos[a], piece.pos[b], piece.pos[c]];
      volume += p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0]); // prettier-ignore
    });
    if (volume < 0) piece.idx.forEach((t) => t.reverse());
    return piece;
  }

  /** Several closed shapes as one piece, each facing outward. */
  function solid(...shapes) {
    const all = blank();
    shapes.forEach(function (make) {
      const one = outward(make(blank()));
      const base = all.pos.length;
      all.pos.push(...one.pos);
      all.col.push(...one.col);
      one.idx.forEach((t) => all.idx.push(t.map((i) => i + base)));
      while (all.uv.length < base) all.uv.push(null);
      one.pos.forEach((_, i) => all.uv.push(one.uv[i] || null));
    });
    return all;
  }

  /** The front of the sheet's head: half width, half height and the middle's height over the neck. */
  const HEAD = { a: 109.5, b: 85, y: 90, r: 28, bow: 2 };
  /** The screen: half width and height, how far it bulges, and where its edge lies (z). */
  const SCREEN = { a: 90, b: 66, y: 89, r: 13, bulge: 11, z: 53, sink: 40 };

  /** One slab of the head between two depths, set in from the head's outline by `inset`. */
  function slab(z0, z1, inset, edge, colour) {
    const s = (y) => ({
      y,
      x: [-HEAD.a + inset, HEAD.a - inset],
      z: [HEAD.y - HEAD.b + inset, HEAD.y + HEAD.b - inset],
      r: HEAD.r - inset,
      bow: HEAD.bow,
    });
    return (out) => block(out, [s(z0), s(z1)], edge, colour, ([x, y, z]) => [x, z, y]);
  }

  /** The frame round the screen: a rounded lip outside, a wall going back to the screen inside. */
  function frame(out) {
    const at = (inset, z) =>
      outline(HEAD.a - inset, HEAD.b - inset, 0, HEAD.y, Math.max(8, HEAD.r - inset * 0.85), HEAD.bow).map(([x, y]) => [x, y, z]); // prettier-ignore
    const rows = [
      [4, 36], [0.5, 37], [0, 40], [0, 50], [1, 54.5], [3.6, 58], [7.5, 60], [12, 60], [15.6, 58.4],
      [17.8, 55], [18.4, 51], [18.8, 42], [30, 36],
    ]; // prettier-ignore
    return skin(out, rows.map(([i, z]) => at(i, z)), COLOURS.mint, true); // prettier-ignore
  }

  /** The cream screen: a gently bulging pane; its picture corners lie on the face picture. */
  function screen(out) {
    const N = 12;
    const M = 9;
    const p = (s, t) => {
      const [x, y] = [s * SCREEN.a, t * SCREEN.b];
      const cx = Math.max(0, Math.abs(x) - (SCREEN.a - SCREEN.r));
      const cy = Math.max(0, Math.abs(y) - (SCREEN.b - SCREEN.r));
      const over = Math.max(0, Math.hypot(cx, cy) / SCREEN.r);
      const k = over > 1 ? 1 / over : 1; // the corners of the grid are pulled onto the round corner
      const px = cx > 0 && over > 1 ? Math.sign(x) * (SCREEN.a - SCREEN.r + cx * k) : x;
      const py = cy > 0 && over > 1 ? Math.sign(y) * (SCREEN.b - SCREEN.r + cy * k) : y;
      const dome = (1 - Math.abs(px / SCREEN.a) ** 2.6) * (1 - Math.abs(py / SCREEN.b) ** 2.6);
      return [px, py, SCREEN.z + SCREEN.bulge * Math.sqrt(Math.max(0, dome)) * 0.85];
    };
    const ease = (i, n) => Math.sin(((i / n) * 2 - 1) * 1.35) / Math.sin(1.35);
    for (let j = 0; j <= M; j += 1)
      for (let i = 0; i <= N; i += 1) {
        const [x, y, z] = p(ease(i, N), ease(j, M));
        out.pos.push([x, y + SCREEN.y, z]);
        out.col.push(COLOURS.cream);
        out.uv.push([0.5 + x / (2 * SCREEN.a), 0.5 + y / (2 * SCREEN.b)]);
      }
    const at = (i, j) => j * (N + 1) + i;
    for (let j = 0; j < M; j += 1)
      for (let i = 0; i < N; i += 1)
        out.idx.push(
          [at(i, j), at(i + 1, j), at(i + 1, j + 1)],
          [at(i, j), at(i + 1, j + 1), at(i, j + 1)],
        );
    return out;
  }

  /** The pane is open at the back: it always faces ahead. */
  function paneFacing(out) {
    const piece = screen(out);
    const [a, b, c] = piece.idx[0].map((i) => piece.pos[i]);
    const ahead = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (ahead < 0) piece.idx.forEach((t) => t.reverse());
    return piece;
  }

  /** The TV: back plate, box and frame with a thin groove between them, and the screen. */
  function head() {
    const box = solid(
      slab(-61, -50.6, 6.5, 6, COLOURS.mint),
      slab(-52, -48, 9, 1, COLOURS.groove),
      slab(-50, 35.4, 1, 6, COLOURS.mint),
      slab(33, 39, 4.5, 1, COLOURS.groove),
      frame,
    );
    const pane = paneFacing(blank());
    const base = box.pos.length;
    box.pos.push(...pane.pos);
    box.col.push(...pane.col);
    box.uv.push(...pane.uv);
    pane.idx.forEach((t) => box.idx.push(t.map((i) => i + base)));
    return box;
  }

  /** The body: narrower at the shoulders, a fuller front below, the neck block on top and a peg for each arm. */
  function torso(colour) {
    const y = (sheet) => 505.5 - sheet - J.hip.y;
    const body = [
      { y: y(374.5), x: [-59, 59], z: [-42, 44], r: 11 },
      { y: y(362), x: [-59.4, 59.4], z: [-42, 44], r: 11 },
      { y: y(335), x: [-58, 58], z: [-41, 42], r: 11 },
      { y: y(300), x: [-56, 56], z: [-39.6, 37], r: 11 },
      { y: y(270), x: [-53.6, 53.6], z: [-38, 31], r: 11 },
      { y: y(250), x: [-51.4, 51.4], z: [-36, 26], r: 11 },
      { y: y(235.5), x: [-49, 49], z: [-34, 21], r: 11 },
    ];
    const neck = [
      { y: y(238), x: [-39, 39], z: [-26, 17], r: 9 },
      { y: y(226), x: [-39.5, 39.5], z: [-26, 17], r: 9 },
    ];
    const at = J.shoulder.y - J.hip.y;
    return solid(
      (o) => block(o, body, 9, colour || COLOURS.mint),
      (o) => block(o, neck, 2, COLOURS.mint),
      (o) => turned(o, [[13, -64], [13, 64]], COLOURS.groove, across(0, at, J.shoulder.z), 16), // prettier-ignore
    );
  }

  /** The little bar between the legs, and the axle both legs turn on. */
  function hips() {
    const bar = [
      { y: 14, x: [-9, 9], z: [-15, 18], r: 4 },
      { y: 31, x: [-9, 9], z: [-15, 18], r: 4 },
    ];
    return solid(
      (o) => block(o, bar, 2, COLOURS.mint),
      (o) => turned(o, [[17, -46], [19, -44], [19, 44], [17, 46]], COLOURS.groove, across(0, 0, 0), 16), // prettier-ignore
    );
  }

  /**
   * The left thigh: from under the body to the knee seam, a round top so that it turns under the body, and the knee's
   * barrel. x is measured from its own hinge; `s` is -1 for the right leg.
   */
  function thigh(s, colour) {
    const x = (a, b) => (s > 0 ? [a - J.hip.x, b - J.hip.x] : [J.hip.x - b, J.hip.x - a]);
    const y = (sheet) => 505.5 - sheet - J.hip.y;
    const round = [
      [400, 28], [387, 27.8], [381.6, 26.4], [377.6, 23.2], [375.4, 18.4],
    ]; // prettier-ignore
    const rows = [{ y: y(427), x: x(5.8, 60.4), z: [-29, 31], r: 8 }].concat(
      round.map(([v, half], i) => ({
        y: y(v),
        x: x(4.6 - i * 0.2, 57.4 - i * 0.7),
        z: [-half, half + 0.6],
        r: 8,
      })),
    );
    const mid = J.knee.x - J.hip.x;
    const barrel = across(s * mid, J.knee.y - J.hip.y, 0.6);
    return solid(
      (o) => block(o, rows, 1.6, colour || COLOURS.mint),
      (o) => turned(o, [[25, -22], [27.4, -19.5], [27.4, 19.5], [25, 22]], COLOURS.mint, barrel, 24), // prettier-ignore
    );
  }

  /** The left shin and its foot, one solid piece from the knee seam to the sole. */
  function shin(s) {
    const x = (a, b) => (s > 0 ? [a - J.knee.x, b - J.knee.x] : [J.knee.x - b, J.knee.x - a]);
    const y = (sheet) => 505.5 - sheet - J.knee.y;
    const leg = [
      { y: y(474), x: x(7.4, 65.4), z: [-33, 32], r: 8 },
      { y: y(450), x: x(6.8, 63.8), z: [-32, 31.6], r: 8 },
      { y: y(428), x: x(5.8, 61.6), z: [-30.4, 31.4], r: 8 },
    ];
    const foot = [
      { y: y(505.5), x: x(6, 69), z: [-40, 48], r: 9 },
      { y: y(486), x: x(6, 69), z: [-40, 49], r: 9 },
      { y: y(466.5), x: x(6.4, 68.4), z: [-39, 47], r: 9 },
    ];
    return solid(
      (o) => block(o, leg, 1.6, COLOURS.mint),
      (o) => block(o, foot, 6, COLOURS.mint),
    );
  }

  /** An arm hanging down from the shoulder: one stiff cone with a rounded shoulder end, and the wrist's peg. */
  function arm() {
    const cone = [
      [13, 22.4], [17.4, 21.4], [20.6, 19], [22.8, 15.4], [23.6, 11], [23.2, -2], [19.6, -62], [18.8, -67.4],
      [16.8, -70.4], [13, -71.4],
    ]; // prettier-ignore
    const peg = [[12.6, -70], [12.6, -80]]; // prettier-ignore
    const up = (list) => list.slice().reverse();
    return solid(
      (o) => turned(o, up(cone), COLOURS.mint, null, 22),
      (o) => turned(o, up(peg), COLOURS.groove, null, 16),
    );
  }

  /** The hook's middle line in the sheet's hand detail: x, y and radius from the upper tip round to the lower one. */
  const HOOK = [
    [808, 728.6, 13.4], [801.5, 712.6, 15.4], [789, 701.6, 17.8], [771, 699.4, 20.4], [752, 705, 22], [737, 719, 23],
    [729.4, 741, 23.4], [732, 764, 23.2], [743, 782.6, 22], [760, 794, 20], [779, 795, 17.6], [794, 787.4, 15],
    [801, 781, 13.2],
  ]; // prettier-ignore

  /** The left hook hand hanging from the wrist: a C open downward, its flat side ahead. */
  function hand() {
    const k = 57 / 135; // the detail is drawn larger than the front view
    const mid = [768, 746];
    const line = new THREE.CatmullRomCurve3(
      HOOK.map(([x, y]) => new THREE.Vector3((x - mid[0]) * k, (mid[1] - y) * k, 0)),
    );
    const N = 22;
    const rows = [];
    const radius = (t) => {
      const f = t * (HOOK.length - 1);
      const i = Math.min(HOOK.length - 2, Math.floor(f));
      return (HOOK[i][2] + (HOOK[i + 1][2] - HOOK[i][2]) * (f - i)) * k;
    };
    const ring = (t, grow, along) => {
      const c = line.getPoint(t);
      const d = line.getTangent(t);
      const r = radius(t);
      return Array.from({ length: 10 }, function (_, i) {
        const a = (i / 10) * Math.PI * 2;
        const flat = r * grow * Math.cos(a);
        const deep = Math.min(10.5, r * 1.15) * grow * Math.sin(a);
        const [x, y] = [c.x + d.x * along * r - d.y * flat, c.y + d.y * along * r + d.x * flat];
        return [y, -x - (J.grip - J.wrist), deep]; // out along the arm is down, up is out to the side
      });
    };
    [[0.3, -0.94], [0.62, -0.78], [0.87, -0.48]].forEach(([g, a]) => rows.push(ring(0, g, a))); // prettier-ignore
    for (let i = 0; i <= N; i += 1) rows.push(ring(i / N, 1, 0));
    [[0.87, 0.48], [0.62, 0.78], [0.3, 0.94]].forEach(([g, a]) => rows.push(ring(1, g, a))); // prettier-ignore
    return solid((o) => skin(o, rows, COLOURS.mint, true));
  }

  /** A piece as a geometry in figure units: vertex colours, and picture corners (the plain parts use a white texel). */
  function geometry(piece) {
    const g = new THREE.BufferGeometry();
    const flat = (list, size, of) => {
      const a = new Float32Array(list.length * size);
      list.forEach((v, i) => a.set(of(v), i * size));
      return new THREE.BufferAttribute(a, size);
    };
    const rgb = {};
    const colour = (c) => (rgb[c] = rgb[c] || F.trueLin(c).toArray());
    g.setAttribute(
      "position",
      flat(piece.pos, 3, (p) => p.map((v) => v * PX)),
    );
    g.setAttribute("color", flat(piece.col, 3, colour));
    g.setAttribute("uv", flat(piece.pos.map((_, i) => piece.uv[i] || null), 2, (t) => (t ? [t[0], 0.25 + t[1] * 0.75] : [0.5, 0.06]))); // prettier-ignore
    g.setIndex(piece.idx.flat());
    g.computeVertexNormals();
    return g;
  }

  /** Every piece by joint name. `cloth`: the body and thighs are wrapped in white (ihram). */
  function pieces(cloth) {
    const c = cloth ? COLOURS.cloth : null;
    const both = { armL: arm(), handL: hand() };
    const list = {
      hips: hips(),
      torso: torso(c),
      head: head(),
      legL: thigh(1, c),
      legR: thigh(-1, c),
      kneeL: shin(1),
      kneeR: shin(-1),
      armL: both.armL,
      armR: both.armL,
      handL: both.handL,
      handR: both.handL, // rig-merge.js mirrors a right hand
    };
    const out = {};
    Object.keys(list).forEach((k) => (out[k] = geometry(list[k])));
    out.foreL = out.foreR = geometry(blank()); // the arm has no elbow
    return out;
  }

  F.BlockShape = { SCALE, PX, J, HEAD, SCREEN, COLOURS, pieces };
})((window.KQ = window.KQ || {}));
