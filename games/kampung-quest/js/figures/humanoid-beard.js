// Kampung Quest — humanoid facial hair: a beard and a moustache that grow out of the head (head units,
// origin = chin / top of the neck, like every head piece). Each is a thin open shell that follows the
// head surface: the beard runs from a soft, irregular cheek line down over the jaw and chin and joins the
// sideburn at the ear; the moustache lies over the upper lip. Strand ridges and a tone that varies from
// root to tip are painted in vertex colours, the cheek edge fades into the skin. Built from the same
// head egg as the skull (`F.humanHeadRadius`), so it never floats or sinks. Attached by `headpieces.js`
// when a head spec carries `facial: { beard, moustache, colour, skin }`:
//   beard styles: full (sunnah: longer at the chin), short (trimmed), goatee (chin and moustache), stubble.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = F.Geo;
  const H = F.HShape;
  /** The head radius just above where the head closes at the chin, and the neck radius it hangs towards. */
  const JAW_Y = 0.014;
  const NECK_R = 0.054;
  /** The lowest height at which a skull table (F.heroHeadRadius) still gives the jaw's radius. */
  const SKULL_JAW_Y = 0.02;
  const SIDE = 1.38; // the sideburn ends in front of the ear (the ear sits at 90 degrees)
  /** Cheek line (top edge of the beard) by angle from the front: [|a|, y]. Clear of the mouth and the nose. */
  const CHEEK = [
    [0, 0.031],
    [0.3, 0.035],
    [0.55, 0.045],
    [0.75, 0.066],
    [0.95, 0.083],
    [1.2, 0.091],
    [SIDE, 0.088],
  ];
  /** Jaw line (bottom edge on the skull) by angle: [|a|, y]. */
  const JAW = [
    [0, 0.0],
    [0.5, 0.0],
    [0.9, 0.003],
    [1.2, 0.011],
    [SIDE, 0.05],
  ];
  const STYLES = {
    full: { hang: 0.006, thick: 0.0052, cheek: 0, fade: 0.12 },
    short: { hang: 0.005, thick: 0.003, cheek: -0.005, fade: 0.2 },
    stubble: { hang: 0, thick: 0.0014, cheek: -0.008, fade: 0.55, flat: true },
    goatee: { hang: 0.006, thick: 0.0045, cheek: 0, fade: 0.14, narrow: true },
  };

  /** Smooth step 0..1. */
  function sstep(e0, e1, x) {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  /** Linear lookup in a [x, y] table (clamped at the ends). */
  function look(tbl, x) {
    for (let i = 1; i < tbl.length; i += 1) {
      if (x <= tbl[i][0]) {
        const p = tbl[i - 1];
        const q = tbl[i];
        return p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]);
      }
    }
    return tbl[tbl.length - 1][1];
  }

  /** The head surface radius at height y; below the jaw the beard hangs from a round collar of that size. */
  function surface(y, a, o) {
    if (!o || !o.radius) return F.humanHeadRadius(Math.max(y, JAW_Y));
    // a skull table (the hero / NPC head) reads 0 under its lowest valid row: below it the beard hung from
    // a collapsed radius, tucked inside the head, and the bare chin showed under it (PLAY-023)
    return o.radius(Math.max(y, SKULL_JAW_Y), a);
  }

  /** Strand ridges (-1..1): they run down the beard and bunch up a little on the chin. */
  function strand(a, u) {
    return (
      0.6 * Math.sin(30 * a + 0.9 * Math.sin(3 * a + u * 2.6)) +
      0.4 * Math.sin(57 * a + 0.7 * Math.sin(5 * a - u * 2))
    );
  }

  /** Linear colour of a facial-hair vertex: tone by strand, darker roots, lighter tips, fade into the skin at the edge. */
  function tone(o, a, u, r, edge) {
    const c = F.lin(o.colour);
    const s = F.lin(o.skin);
    const drift = 0.06 * Math.sin(a * 3.1 + u * 2.4) + 0.04 * Math.sin(a * 9 - u * 5);
    const light = c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.25; // grey / white hair: gentle strands
    const k = light
      ? 0.9 + 0.1 * (r * 0.5 + 0.5) + drift + 0.1 * u
      : 0.62 + 0.5 * (r * 0.5 + 0.5) + drift + 0.2 * u;
    const lift = 0.05 * Math.exp(-Math.pow((u - 0.55) / 0.25, 2));
    const f = o.flat ? 0.72 : edge * 0.28;
    const mix = (v, sv) => v * k + lift + (sv - v * k) * f;
    const sk = o.flat ? [0.82, 0.74, 0.68] : [0.6, 0.5, 0.45]; // stubble is a light shadow on the skin
    return [mix(c.r, s.r * sk[0]), mix(c.g, s.g * sk[1]), mix(c.b, s.b * sk[2])];
  }

  /** Top and bottom edge (y) of the beard at angle a, for a style. */
  function edges(st, a) {
    const x = Math.abs(a);
    const wob =
      (0.0012 * Math.sin(a * 17 + 1) + 0.0007 * Math.sin(a * 41)) * (st.coarse ? 0.35 : 1);
    const jaw = look(JAW, x);
    const hang = st.hang * (1 - sstep(0.12, 0.95, x));
    const bot = jaw - hang;
    const top = look(CHEEK, x) + st.cheek * sstep(0.45, 1.1, x) + wob;
    if (st.narrow) return goateeEdges(st, x);
    return { top: Math.max(top, bot + 0.0004), bot: bot };
  }

  /** A goatee: a rounded chin tuft (x < 0.3) joined to the moustache by a thin line at each mouth corner. */
  function goateeEdges(st, x) {
    const q = Math.min(1, x / 0.3);
    if (x < 0.3) return { top: 0.026 + 0.006 * q * q, bot: -st.hang * Math.sqrt(1 - q * q) };
    const t = sstep(0.3, 0.4, x);
    return { top: 0.032 + 0.012 * t, bot: 0.032 * 0 + 0.038 * t };
  }

  /** The radius at row fraction u of a column: the head surface plus the hair's thickness, tucked in at the ends. */
  function radiusAt(o, st, a, u, y, yEnd, ridgeV) {
    const x = Math.abs(a);
    const base = surface(y, a, o);
    const mask = st.narrow ? 1 - sstep(0.42, 0.48, x) : 1;
    const chin = st.narrow
      ? 1 - 0.65 * sstep(0.28, 0.36, x)
      : 0.75 + 0.5 * (1 - sstep(0.15, 1.0, x));
    const grow =
      (0.18 + 0.82 * sstep(0, 0.28, u)) * (1 - 0.82 * sstep(SIDE - 0.3, SIDE, x)) * mask * chin;
    const off =
      (mask < 0.05 ? -0.004 : 0.0012 * mask) +
      st.thick * grow +
      (st.flat ? 0.0003 : 0.0008) * ridgeV * mask * Math.sin(Math.PI * Math.min(1, u * 1.1));
    if (y >= JAW_Y) return base + off;
    const k = Math.min(1, (JAW_Y - y) / Math.max(0.006, JAW_Y - yEnd));
    return (base + off * (1 - 0.4 * k)) * (1 - 0.14 * k) - (base - NECK_R) * 0.5 * k;
  }

  /** One vertex of the beard shell at column angle a and row fraction u. */
  function vertex(o, st, a, u) {
    const e = edges(st, a);
    const y = e.top + (e.bot - e.top) * u;
    const rv = strand(a, u);
    const r = radiusAt(o, st, a, u, y, e.bot, rv);
    const edge = Math.max(1 - sstep(0, st.fade, u), sstep(SIDE - 0.18, SIDE, Math.abs(a)) * 0.8);
    return {
      p: [r * Math.sin(a), y, r * Math.cos(a)],
      c: tone(o, a, u, rv, Math.max(edge, o.flat ? 0.5 : 0)),
    };
  }

  /** Triangles of an open grid (cols + 1 columns, rows + 1 rows). */
  function gridIndex(cols, rows) {
    const idx = [];
    const w = cols + 1;
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const a = j * w + i;
        idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    }
    return idx;
  }

  /** Finish a shell: smooth normals, white-strip uvs, vertex colours. */
  function finish(pos, col, index) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2),
    );
    g.setIndex(index);
    g.computeVertexNormals();
    H.paint(g, "#ffffff");
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  }

  /** The beard of a style, `k` = detail (1 cast, 0.5 crowd). */
  function beardShell(o, k) {
    const st = Object.assign({}, STYLES[o.beard] || STYLES.full, {
      flat: o.beard === "stubble",
      coarse: k < 0.8,
    });
    const cols = Math.round(46 * k);
    const rows = k < 0.8 ? 4 : 8;
    const pos = [];
    const col = [];
    for (let j = 0; j <= rows; j += 1) {
      for (let i = 0; i <= cols; i += 1) {
        const a = -SIDE + (2 * SIDE * i) / cols;
        const v = vertex(Object.assign({ flat: st.flat }, o), st, a, j / rows);
        pos.push(v.p[0], v.p[1], v.p[2]);
        col.push(v.c[0], v.c[1], v.c[2]);
      }
    }
    return finish(pos, col, gridIndex(cols, rows));
  }

  /** Moustache outline by angle: the lip line it lies over (top and bottom y). Thicker in the middle, drooping at the ends. */
  function lipEdges(a) {
    const x = Math.abs(a);
    const mid = 1 - sstep(0, 0.46, x);
    return {
      top:
        0.052 + 0.01 * sstep(0, 0.2, x) * (1 - sstep(0.3, 0.46, x)) - 0.004 * sstep(0.3, 0.46, x),
      bot: 0.042 - 0.004 * sstep(0.1, 0.42, x) + 0 * mid,
    };
  }

  /** The moustache: a shell over the upper lip that thins out towards the corners of the mouth. */
  function moustacheShell(o, k) {
    const cols = Math.round(20 * k);
    const rows = 3;
    const A = 0.5;
    const pos = [];
    const col = [];
    for (let j = 0; j <= rows; j += 1) {
      for (let i = 0; i <= cols; i += 1) {
        const a = -A + (2 * A * i) / cols;
        const u = j / rows;
        const e = lipEdges(a);
        const y = e.top + (e.bot - e.top) * u;
        const rv = strand(a * 1.3, u);
        const x = Math.abs(a);
        const grow =
          (1 - 0.7 * sstep(0.3, A, x)) *
          (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, 0.15 + u * 0.85)));
        const r = surface(y, a, o) + 0.001 + 0.0042 * grow + 0.0008 * rv;
        pos.push(r * Math.sin(a), y, r * Math.cos(a));
        const c = tone(o, a, u * 0.8, rv, sstep(0.38, A, x) * 0.7);
        col.push(c[0], c[1], c[2]);
      }
    }
    return finish(pos, col, gridIndex(cols, rows));
  }

  /**
   * The facial hair of a head spec as one merged geometry (or null): `{ beard: "full"|"short"|"goatee"|
   * "stubble"|falsy, moustache: bool, colour, skin, k }`. A goatee and a full beard always carry a moustache
   * when asked, so the lip joins the sideburns visually.
   */
  F.humanFacialHair = function (f) {
    if (!f || (!f.beard && !f.moustache)) return null;
    const o = {
      beard: f.beard,
      colour: f.colour || "#2a1c14",
      skin: f.skin || "#e0a982",
      radius: f.radius,
    };
    const k = f.k || 1;
    const list = [];
    if (f.beard) list.push(beardShell(o, k));
    if (f.moustache) list.push(moustacheShell(o, k));
    return list.length === 1 ? list[0] : G.merge(list);
  };

  /** The crowd's coarse beard in grey scale (tinted by the instance colour): same shape, half the detail. */
  F.crowdBeardGeometry = function (style, radius) {
    return F.humanFacialHair({
      beard: style,
      moustache: true,
      colour: "#ffffff",
      skin: "#d0d0d0",
      k: 0.5,
      radius: radius,
    });
  };
})((window.KQ = window.KQ || {}));
