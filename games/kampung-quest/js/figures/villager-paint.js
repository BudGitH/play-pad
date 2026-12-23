/* ============================================================================
 * FILE: villager-paint.js
 * PURPOSE: One picture per villager look: the face, the shirt and sarong prints, the sleeves and the hat.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-2, AC-4, AC-7): many looks, one draw
 *   per figure, every print our own (no brand, no film character).
 * HOW IT WORKS: a 1024 x 512 canvas cut into cells (CELLS). A kit triangle knows its zone; the zone picks the
 *   cell and the kit's own 0..1 coordinates pick the place in it. Zones without a cell use the white cell and
 *   are coloured by vertex colour. Wrapped cells (shirt, sarong, hat) hold 1.2 turns, so a seam never shows.
 * DEPENDENCIES: villager-face.js, villager-mesh.js, THREE (r147). Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const SIZE = [1024, 512];
  const TAU = Math.PI * 2;
  /** Cells of the picture: x, y, width, height (px). */
  const CELLS = {
    face: [0, 0, 512, 512],
    top: [512, 0, 512, 256],
    low: [512, 256, 512, 160],
    sleeve: [512, 416, 192, 96],
    ear: [704, 416, 64, 96],
    hat: [768, 416, 224, 96],
    white: [992, 416, 32, 96],
  };
  /** One turn of a wrapped cell is this share of its width. */
  const TURN = 1 / 1.2;
  /** Radius (m) of the face at which the kit's face angles were laid out. */
  const FACE_R = 0.295;

  /** A small repeatable random source. */
  function dice(seed) {
    let s = seed * 7919 + 13;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  /** Call draw(x, y) at scattered places of a w x h tile, repeating over the left and right edge. */
  function scatter(w, h, step, seed, draw) {
    const r = dice(seed);
    const cols = Math.max(1, Math.round(w / step));
    const rows = Math.max(1, Math.ceil(h / step));
    for (let j = 0; j <= rows; j += 1)
      for (let i = 0; i < cols; i += 1) {
        const x = ((i + (j % 2) / 2 + (r() - 0.5) * 0.35) * w) / cols;
        const y = (j + (r() - 0.5) * 0.35) * step;
        const [a, k] = [r() * TAU, r()];
        [0, w, -w].forEach((d) => draw(x + d, y, a, k));
      }
  }

  /** A flower of n petals. */
  function flower(c, x, y, r, a, n, petal, heart) {
    c.fillStyle = petal;
    for (let i = 0; i < n; i += 1) {
      const t = a + (i / n) * TAU;
      c.beginPath();
      c.ellipse(
        x + Math.cos(t) * r * 0.62,
        y + Math.sin(t) * r * 0.62,
        r * 0.5,
        r * 0.32,
        t,
        0,
        TAU,
      );
      c.fill();
    }
    dot(c, x, y, r * 0.26, heart);
  }

  /** A filled spot. */
  function dot(c, x, y, r, hex) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = hex;
    c.fill();
  }

  /** A leaf from a point along an angle. */
  function leaf(c, x, y, l, a, hex) {
    const [dx, dy] = [Math.cos(a) * l, Math.sin(a) * l];
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + dx * 0.5 - dy * 0.4, y + dy * 0.5 + dx * 0.4, x + dx, y + dy);
    c.quadraticCurveTo(x + dx * 0.5 + dy * 0.4, y + dy * 0.5 - dx * 0.4, x, y);
    c.fillStyle = hex;
    c.fill();
  }

  /** Prints: (context, width of one turn, height, colours, scale). */
  const PRINTS = {
    floral(c, w, h, [, a, b], k) {
      scatter(w, h, 46 * k, 3, function (x, y, t, r) {
        leaf(c, x, y, 20 * k, t + 2.2, b);
        leaf(c, x, y, 17 * k, t + 3.4, b);
        flower(c, x, y, (9 + 5 * r) * k, t, 5, a, b);
      });
      scatter(w, h, 31 * k, 8, (x, y) => dot(c, x, y, 1.7 * k, a));
    },
    batik(c, w, h, [, a, b], k) {
      scatter(w, h, 40 * k, 5, function (x, y, t, r) {
        [0, 1, 2, 3].forEach((i) => leaf(c, x, y, (15 + 6 * r) * k, t + i * 1.35, i % 2 ? a : b));
        c.strokeStyle = a;
        c.lineWidth = 2 * k;
        c.beginPath();
        c.arc(x, y, 14 * k, t, t + 2.1);
        c.stroke();
        dot(c, x, y, 3 * k, b);
      });
    },
    rings(c, w, h, [, a, b], k) {
      scatter(w, h, 38 * k, 6, function (x, y, t, r) {
        c.lineWidth = 2.6 * k;
        c.strokeStyle = r > 0.4 ? a : b;
        c.beginPath();
        c.arc(x, y, (6 + 3 * r) * k, t, t + 5.2);
        c.stroke();
        dot(c, x, y, 2 * k, b);
      });
    },
    check(c, w, h, [, a, b], k) {
      const n = Math.round(w / (34 * k));
      const s = w / n;
      c.globalAlpha = 0.55;
      for (let i = 0; i < n; i += 1) bar(c, i * s, 0, s * 0.45, h, a);
      for (let y = 0; y < h; y += s) bar(c, 0, y, w, s * 0.45, a);
      c.globalAlpha = 0.9;
      for (let i = 0; i < n; i += 1) bar(c, i * s + s * 0.7, 0, 1.6, h, b);
      for (let y = 0; y < h; y += s) bar(c, 0, y + s * 0.7, w, 1.6, b);
      c.globalAlpha = 1;
    },
    argyle(c, w, h, [, a, b], k) {
      const n = Math.round(w / (36 * k));
      const s = w / n;
      for (let j = -1; j * s * 0.62 < h + s; j += 1)
        for (let i = 0; i <= n; i += 1) {
          const [x, y] = [(i + (j % 2 ? 0.5 : 0)) * s, j * s * 0.62];
          c.beginPath();
          c.moveTo(x, y - s * 0.58);
          c.lineTo(x + s * 0.46, y);
          c.lineTo(x, y + s * 0.58);
          c.lineTo(x - s * 0.46, y);
          c.fillStyle = j % 4 < 2 ? a : b;
          c.fill();
        }
    },
    stripes(c, w, h, [, a, b], k) {
      for (let y = 0; y < h; y += 34 * k) {
        bar(c, 0, y, w, 14 * k, a);
        bar(c, 0, y + 19 * k, w, 3 * k, b);
      }
    },
    pinstripe(c, w, h, [, a], k) {
      const n = Math.round(w / (15 * k));
      for (let i = 0; i < n; i += 1) bar(c, (i * w) / n, 0, 2, h, a);
    },
    dots(c, w, h, [, a, b], k) {
      scatter(w, h, 27 * k, 2, (x, y, t, r) => dot(c, x, y, 4.6 * k, r > 0.5 ? a : b));
    },
    songket(c, w, h, [, a, b], k) {
      const n = Math.round(w / (30 * k));
      const s = w / n;
      for (let y = s * 0.5, j = 0; y < h + s; y += s * 0.8, j += 1)
        for (let i = 0; i <= n; i += 1)
          flower(c, (i + (j % 2) / 2) * s, y, s * 0.26, 0.785, 4, a, b);
      [0.03, 0.09].forEach((q) => bar(c, 0, h * (1 - q) - 2, w, 3, a));
    },
    yoke(c, w, h, [, a, b]) {
      bar(c, 0, 0, w, h * 0.23, a);
      bar(c, 0, h * 0.23, w, h * 0.045, b);
    },
    stars(c, w, h, [, a, b], k) {
      scatter(w, h, 38 * k, 4, (x, y, t, r) => star(c, x, y, (8 + 3 * r) * k, r > 0.7 ? b : a));
    },
    hearts(c, w, h, [, a, b], k) {
      scatter(w, h, 36 * k, 7, (x, y, t, r) => heart(c, x, y, (7 + 2 * r) * k, r > 0.7 ? b : a));
    },
    zigzag(c, w, h, [, a], k) {
      const n = Math.round(w / (30 * k));
      const s = w / n;
      c.strokeStyle = a;
      c.lineWidth = 6 * k;
      c.lineJoin = "miter";
      for (let y = s * 0.3; y < h + s; y += s * 1.1) {
        c.beginPath();
        for (let i = -1; i <= n * 2 + 1; i += 1) c.lineTo((i * s) / 2, y + (i % 2 ? s * 0.45 : 0));
        c.stroke();
      }
    },
    leaves(c, w, h, [, a, b], k) {
      scatter(w, h, 40 * k, 9, (x, y, t, r) =>
        [-0.8, 0, 0.8].forEach((d) => leaf(c, x, y, 17 * k, t + d, r > 0.6 ? b : a)),
      );
    },
    /** Shiny bands round a suit; `k` moves them down the cell (0.62 = chest height on a shirt). */
    bands(c, w, h, [, a, b], k) {
      [0, 0.34].forEach(function (d) {
        bar(c, 0, h * (k + d) - 4, w, h * 0.1 + 8, b);
        bar(c, 0, h * (k + d), w, h * 0.1, a);
      });
    },
    /** Little petals over a scarf: narrow, as the hat cell is pulled wide, and none on the cape, where it is pressed flat. */
    petals(c, w, h, [, a, b]) {
      const n = Math.round(w / 15);
      for (let j = 0; j < 7; j += 1)
        for (let i = 0; i < n; i += 1) {
          const x = ((i + (j % 2) / 2 + 0.25) * w) / n;
          c.beginPath();
          c.ellipse(x, h * (0.16 + j * 0.13), 2.1, 3.6, 0, 0, TAU);
          c.fillStyle = (i + j) % 3 ? a : b;
          c.fill();
        }
    },
    /** The rings at the joints of a space suit. */
    cuffs(c, w, h, [, a]) {
      [0.3, 0.88].forEach((y) => bar(c, 0, h * y, w, h * 0.07, a));
    },
    plain() {},
  };

  /** A five-pointed star. */
  function star(c, x, y, r, hex) {
    c.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const t = (i / 10) * TAU - Math.PI / 2;
      c.lineTo(x + Math.cos(t) * r * (i % 2 ? 0.44 : 1), y + Math.sin(t) * r * (i % 2 ? 0.44 : 1));
    }
    c.fillStyle = hex;
    c.fill();
  }

  /** A heart with its point down. */
  function heart(c, x, y, r, hex) {
    c.beginPath();
    c.moveTo(x, y + r);
    c.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.8, y - r * 1.3, x, y - r * 0.4);
    c.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.7, y - r * 0.2, x, y + r);
    c.fillStyle = hex;
    c.fill();
  }

  /** A filled bar. */
  function bar(c, x, y, w, h, hex) {
    c.fillStyle = hex;
    c.fillRect(x, y, w, h);
  }

  /** Small pictures on the chest, all our own: (context, size, colours). */
  const BADGES = {
    kite(c, s, [a, b]) {
      c.strokeStyle = b;
      c.lineWidth = s * 0.07;
      c.beginPath();
      c.arc(0, -s * 0.15, s * 0.62, 0.35, Math.PI - 0.35, true);
      c.quadraticCurveTo(0, -s * 0.1, s * 0.58, s * 0.06);
      c.fillStyle = a;
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(0, s * 0.5, s * 0.3, 0.2, Math.PI - 0.2);
      c.lineTo(0, s * 0.15);
      c.closePath();
      c.fill();
      c.stroke();
      flower(c, 0, -s * 0.38, s * 0.2, 0.3, 5, b, "#fff6d8");
    },
    cat(c, s, [a, b]) {
      [-1, 1].forEach(function (q) {
        c.beginPath();
        c.moveTo(q * s * 0.52, -s * 0.05);
        c.lineTo(q * s * 0.5, -s * 0.72);
        c.lineTo(q * s * 0.08, -s * 0.42);
        c.fillStyle = a;
        c.fill();
      });
      dot(c, 0, 0, s * 0.55, a);
      [-1, 1].forEach((q) => dot(c, q * s * 0.21, -s * 0.05, s * 0.08, b));
      arc(c, s * 0.02, b, s);
    },
    ball(c, s, [a, b]) {
      dot(c, 0, 0, s * 0.6, a);
      for (let i = 0; i < 6; i += 1) {
        const t = (i / 5) * TAU - Math.PI / 2;
        const k = i === 5 ? 0 : 0.5;
        dot(c, Math.cos(t) * s * k, Math.sin(t) * s * k, s * (i === 5 ? 0.17 : 0.1), b);
      }
    },
    /** The number of a jersey. */
    number(c, s, [a, b], text) {
      c.fillStyle = a;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `bold ${Math.round(s * 1.5)}px sans-serif`;
      c.lineWidth = s * 0.3;
      c.lineJoin = "round";
      c.strokeStyle = b;
      c.strokeText(text, 0, 0);
      c.fillText(text, 0, 0);
    },
    spot: (c, s, [a]) => dot(c, 0, 0, s, a),
    /** A sash with a bow. */
    bow(c, s, [a]) {
      bar(c, -400, -s * 0.16, 800, s * 0.32, a);
      leaf(c, 0, 0, s * 1.1, 0.25, a);
      leaf(c, 0, 0, s * 1.1, Math.PI - 0.25, a);
      leaf(c, 0, 0, s * 1.3, 1.2, a);
      leaf(c, 0, 0, s * 1.3, 1.95, a);
      dot(c, 0, 0, s * 0.24, a);
    },
    /** Embroidery down the front of a tunic. */
    neckline(c, s, [a, b]) {
      bar(c, -s * 0.24, -s * 1.6, s * 0.48, s * 3.2, a);
      for (let i = 0; i < 6; i += 1) dot(c, 0, s * (0.5 * i - 1.2), s * 0.09, b);
    },
    star: (c, s, [a]) => star(c, 0, 0, s * 0.66, a),
    /** The control box of a space suit, with a ringed planet above it. */
    panel(c, s, [a, b]) {
      bar(c, -s * 0.8, 0, s * 1.6, s, "#cfd5dc");
      ["#d8403a", "#f2c230", "#3fa564"].forEach((q, i) =>
        dot(c, s * (i - 1) * 0.45, s * 0.3, s * 0.15, q),
      );
      bar(c, -s * 0.5, s * 0.6, s, s * 0.18, "#33405e");
      c.translate(s * 0.75, -s * 0.75);
      BADGES.planet(c, s * 0.75, [a, b]);
    },
    /** A planet with its ring. */
    planet(c, s, [a, b]) {
      dot(c, 0, 0, s * 0.5, a);
      c.save();
      c.rotate(-0.35);
      c.beginPath();
      c.ellipse(0, 0, s * 0.85, s * 0.22, 0, 0, TAU);
      c.lineWidth = s * 0.13;
      c.strokeStyle = b;
      c.stroke();
      c.restore();
    },
    fish(c, s, [a, b]) {
      leaf(c, -s * 0.62, 0, s * 1.05, 0, a);
      leaf(c, s * 0.2, 0, s * 0.5, 0.6, a);
      leaf(c, s * 0.2, 0, s * 0.5, -0.6, a);
      dot(c, -s * 0.36, -s * 0.04, s * 0.06, b);
    },
  };

  /** One curved line across a shirt cell. */
  function arc(c, y, hex, s) {
    c.strokeStyle = hex;
    c.lineWidth = s * 0.06;
    c.beginPath();
    c.arc(-s * 0.09, y + s * 0.12, s * 0.09, 0, Math.PI);
    c.arc(s * 0.09, y + s * 0.12, s * 0.09, Math.PI, 0, true);
    c.stroke();
  }

  /** Fill a cell with a print: { style, hexes: [ground, a, b], scale, badge: { kind, hexes, size } }. */
  function printCell(c, cell, p, turn) {
    const [x, y, w, h] = CELLS[cell];
    const one = Math.round(w * turn);
    const tile = document.createElement("canvas");
    tile.width = one;
    tile.height = h;
    const t = tile.getContext("2d");
    bar(t, 0, 0, one, h, p.hexes[0]);
    (PRINTS[p.style] || PRINTS.plain)(t, one, h, p.hexes, p.scale || 1);
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    const from = turn < 1 ? x + w * 0.1 * TURN - one : x;
    for (let i = 0; i < 3; i += 1) c.drawImage(tile, Math.round(from + i * one), y);
    if (p.badge && cell === "top") {
      const b = p.badge;
      const put = function (dx, k) {
        c.save();
        c.translate(x + w * 0.5 + dx * one, y + h * (b.y || 0.36));
        BADGES[b.kind](c, (b.size || 22) * k, b.hexes, b.text);
        c.restore();
      };
      put(b.at || 0, 1);
      if (b.back) [-0.5, 0.5].forEach((dx) => put(dx, 2)); // half a turn on, at both ends of the cell
    }
    c.restore();
  }

  /** A sleeve's print, drawn at the shirt's scale and pressed into its small cell. */
  function sleeveCell(c, p) {
    const [x, y, w, h] = CELLS.sleeve;
    const tile = document.createElement("canvas");
    [tile.width, tile.height] = [120, 202];
    const t = tile.getContext("2d");
    bar(t, 0, 0, 120, 202, p.hexes[0]);
    (PRINTS[p.style] || PRINTS.plain)(t, 120, 202, p.hexes, p.scale || 1);
    c.drawImage(tile, x, y, w, h);
  }

  /** The folds of an ear, in greys over the skin's own colour. */
  function earCell(c) {
    const [x, y, w, h] = CELLS.ear;
    c.save();
    c.translate(x + w * 0.54, y + h / 2);
    c.filter = "blur(1.6px)";
    const fold = function (rx, ry, from, to, width, hex) {
      c.beginPath();
      c.ellipse(0, 0, w * rx, h * ry, 0, from, to);
      c.lineWidth = width;
      c.strokeStyle = hex;
      c.stroke();
    };
    c.beginPath();
    c.ellipse(w * 0.05, h * 0.02, w * 0.17, h * 0.19, 0, 0, TAU);
    c.fillStyle = "#e6bba6";
    c.fill();
    fold(0.29, 0.31, Math.PI * 0.62, Math.PI * 1.9, 4, "#dba78f");
    fold(0.16, 0.18, Math.PI * 0.75, Math.PI * 1.7, 3, "#d69f86");
    c.restore();
  }

  /** Put the canvas in face units for a build: origin between the eyes, 1 = half the head's width. */
  function faceFrame(c, b) {
    const K = F.VillagerKit;
    const [x, y, w, h] = CELLS.face;
    const T = F.VillagerMesh;
    const wide = T.table(T.KNOTS.head, b.headWide, 1.08);
    const tall = (b.y[6] - b.y[5]) / 0.495;
    const half = 0.242 * wide;
    const px = (half / (FACE_R * wide)) * (w / (2 * K.faceA));
    const py = (half / tall) * (h / (K.faceY[1] - K.faceY[0]));
    const nose = y + h * (1 - (K.noseY - K.faceY[0]) / (K.faceY[1] - K.faceY[0]));
    c.translate(x + w / 2, nose - NOSE * py);
    c.scale(px, py);
  }
  /** The nose stands this far under the eyes (face units). */
  const NOSE = 0.27;

  /** Repaint only the face. */
  function paintFace(canvas, spec, name) {
    const c = canvas.getContext("2d");
    const v = spec.villager;
    const [x, y, w, h] = CELLS.face;
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    bar(c, x, y, w, h, spec.skin);
    faceFrame(c, F.VillagerBuilds[v.build]);
    F.villagerFace(c, Object.assign({ nose: NOSE }, v.face), name);
    c.restore();
  }

  /** The whole picture of a look. */
  function paint(spec, name) {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = SIZE;
    const c = canvas.getContext("2d");
    const v = spec.villager;
    bar(c, 0, 0, SIZE[0], SIZE[1], "#ffffff");
    const top = v.top || { style: "plain", hexes: ["#ffffff"] };
    printCell(c, "top", top, TURN);
    const same = {
      style: top.style === "yoke" ? "plain" : top.style,
      hexes: top.hexes,
      scale: top.scale,
    };
    sleeveCell(c, v.sleeve || same);
    earCell(c);
    printCell(c, "low", v.low || { style: "plain", hexes: ["#ffffff"] }, TURN);
    printCell(c, "hat", v.hat || { style: "plain", hexes: ["#ffffff"] }, TURN);
    paintFace(canvas, spec, name);
    return canvas;
  }

  /** Where a kit coordinate of a zone lies on the picture: [u, v], v up as three.js wants it. */
  function place(zone, u, v) {
    const [x, y, w, h] = CELLS[zone] || CELLS.white;
    const inset = CELLS[zone] ? 1.5 : 8;
    return [
      (x + inset + u * (w - 2 * inset)) / SIZE[0],
      1 - (y + inset + (1 - v) * (h - 2 * inset)) / SIZE[1],
    ];
  }

  F.VillagerPaint = { paint, paintFace, faceFrame, place, CELLS, PRINTS, BADGES };
})((window.KQ = window.KQ || {}));
