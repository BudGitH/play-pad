/* ============================================================================
 * FILE: shop-art.js
 * PURPOSE: The picture sheet of the shop interiors (KQ.WorldParts.ShopArt): patterned floor tiles, wallpaper, wall
 *          tiles, wood grain, ceiling boards, panelling, batik, carpets, book spines, cartons, labels, wicker. One
 *          canvas for the one material "shop", so a richly dressed room is still one draw call a cell.
 * HOW IT WORKS: `rect("batik|2")` draws the picture on first use and gives its UV rectangle. A part without a picture
 *          reads the white corner of the sheet, so its vertex colour shows plain. Greyscale pictures (wood, boards,
 *          panel, plaster, weave) are tinted by the vertex colour. Pictures that repeat are drawn with a wrapped rim.
 * BUSINESS CONTEXT: PLAY-033 ("the inside of the shophouses, please improve it"). Patterns of flowers, stars and
 *          stripes only; no brands, no words, no living beings.
 * DEPENDENCIES: canvas.js (Atlas), geo.js (rng), env-art.js (kit). HOW TO TEST: tests/kampung-quest-shops.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const { fill, poly, disc, line } = P.EnvArt.kit;
  const [WIDE, HIGH] = [2048, 1024];
  const RIM = 6; // px of wrapped picture round a slot that repeats
  const TAU = Math.PI * 2;
  let atlas = null;
  let rects = new Map();

  /* ---------------------------------------------------------------------------- finishes ---------------------------------------------------------------------------- */

  /** Fine streaks along x: the grain of a plank (pale, for tinting). */
  function grain(g, w, h, seed, n) {
    const r = P.rng(seed);
    for (let i = 0; i < n; i += 1) {
      const y = r() * h;
      const a = 0.05 + r() * 0.13;
      const c = r() < 0.62 ? `rgba(60,34,14,${a})` : `rgba(255,255,255,${a})`;
      const bow = (r() - 0.5) * 5;
      line(g, c, 0.6 + r() * 1.6, [
        [-4, y],
        [w * 0.3, y + bow],
        [w * 0.7, y - bow * 0.6],
        [w + 4, y],
      ]);
    }
  }

  /** One plank. */
  function wood(g, w, h) {
    fill(g, "#ece4da", 0, 0, w, h);
    grain(g, w, h, 5, 46);
    [0.24, 0.71].forEach((k, i) => {
      for (let j = 4; j > 0; j -= 1)
        disc(g, `rgba(70,40,18,${0.09})`, w * k, h * (i ? 0.66 : 0.3), j * 4.2, j * 2);
    });
  }

  /** Four boards side by side with dark grooves (a ceiling, a cabinet's back, a timber floor). */
  function boards(g, w, h) {
    const n = 4;
    for (let i = 0; i < n; i += 1) {
      g.save();
      g.translate(0, (i * h) / n);
      fill(g, ["#efe7dc", "#e0d6c8", "#eadfd1", "#d9cdbd"][i], 0, 0, w, h / n);
      g.beginPath();
      g.rect(0, 0, w, h / n);
      g.clip();
      grain(g, w, h / n, 11 + i * 7, 14);
      fill(g, "rgba(40,22,10,0.62)", 0, 0, w, 2.4);
      fill(g, "rgba(255,255,255,0.35)", 0, 2.4, w, 1.6);
      g.restore();
    }
  }

  /** A raised and moulded panel, lit from above. */
  function panel(g, w, h) {
    fill(g, "#efece6", 0, 0, w, h);
    const rim = (d, up, down) => {
      fill(g, up, d, d, w - 2 * d, 3);
      fill(g, up, d, d, 3, h - 2 * d);
      fill(g, down, d, h - d - 3, w - 2 * d, 3);
      fill(g, down, w - d - 3, d, 3, h - 2 * d);
    };
    fill(g, "rgba(0,0,0,0.30)", 0, 0, 1.5, h);
    rim(13, "rgba(40,25,10,0.42)", "rgba(255,255,255,0.95)");
    fill(g, "#e2ddd3", 16, 16, w - 32, h - 32);
    rim(24, "rgba(255,255,255,0.95)", "rgba(40,25,10,0.36)");
    fill(g, "#f4f1ec", 27, 27, w - 54, h - 54);
  }

  /** Lime plaster: soft clouds, a few trowel strokes. */
  function plaster(g, w, h) {
    fill(g, "#f1ede6", 0, 0, w, h);
    const r = P.rng(31);
    for (let i = 0; i < 60; i += 1) {
      const c = r() < 0.5 ? "rgba(120,95,65,0.035)" : "rgba(255,255,255,0.11)";
      const [x, y, s] = [r() * w, r() * h, 8 + r() * 26];
      [-w, 0, w].forEach((dx) =>
        [-h, 0, h].forEach((dy) => disc(g, c, x + dx, y + dy, s, s * 0.6)),
      );
    }
  }

  /** Glazed wall tiles, 4 x 4, white or tinted, with grout and a shine. */
  function wtile(g, w, h, a, b) {
    fill(g, b || "#b9b4a8", 0, 0, w, h);
    const s = w / 4;
    for (let i = 0; i < 16; i += 1) {
      const [x, y] = [(i % 4) * s, Math.floor(i / 4) * s];
      fill(g, a, x + 1.2, y + 1.2, s - 2.4, s - 2.4);
      fill(g, "rgba(255,255,255,0.42)", x + 3, y + 3, s - 8, 2.4);
      fill(g, `rgba(30,20,10,${0.02 + ((i * 7) % 5) * 0.012})`, x + 1.2, y + 1.2, s - 2.4, s - 2.4);
    }
  }

  /* ---------------------------------------------------------------------------- floors and walls ---------------------------------------------------------------------------- */

  /** n petals round (x, y). */
  function petals(g, c, x, y, r, n, fat, turn) {
    g.fillStyle = c;
    for (let i = 0; i < n; i += 1) {
      const a = (turn || 0) + (i * TAU) / n;
      g.beginPath();
      g.ellipse(
        x + Math.cos(a) * r * 0.55,
        y + Math.sin(a) * r * 0.55,
        r * 0.5,
        r * fat,
        a,
        0,
        TAU,
      );
      g.fill();
    }
  }
  /** An n-pointed star. */
  const star = (g, c, x, y, r, n, k) =>
    poly(
      g,
      c,
      Array.from({ length: n * 2 }, (_, i) => {
        const a = (i * Math.PI) / n + Math.PI / n / 2;
        const q = i % 2 ? r * k : r;
        return [x + Math.cos(a) * q, y + Math.sin(a) * q];
      }),
    );
  const corners = (w, h) => [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ];

  /** The cement tiles of the old shophouses: a figure in the middle, quarter figures that meet at the corners. */
  const FLOOR = {
    star(g, w, h, a, b, c) {
      corners(w, h).forEach(([x, y]) => {
        disc(g, a, x, y, w * 0.36);
        disc(g, c, x, y, w * 0.29);
        petals(g, b, x, y, w * 0.25, 8, 0.16, TAU / 16);
      });
      star(g, a, w / 2, h / 2, w * 0.33, 8, 0.7);
      star(g, c, w / 2, h / 2, w * 0.25, 8, 0.7);
      petals(g, b, w / 2, h / 2, w * 0.21, 8, 0.17);
      disc(g, a, w / 2, h / 2, w * 0.05);
    },
    flower(g, w, h, a, b, c) {
      corners(w, h).forEach(([x, y]) => {
        star(g, a, x, y, w * 0.3, 4, 0.5);
        disc(g, b, x, y, w * 0.09);
      });
      petals(g, b, w / 2, h / 2, w * 0.44, 4, 0.27, TAU / 8);
      petals(g, c, w / 2, h / 2, w * 0.36, 4, 0.18, TAU / 8);
      petals(g, a, w / 2, h / 2, w * 0.36, 4, 0.13);
      disc(g, b, w / 2, h / 2, w * 0.07);
    },
    diamond(g, w, h, a, b, c) {
      const d = (r, col, x, y) =>
        poly(g, col, [
          [x - r, y],
          [x, y - r],
          [x + r, y],
          [x, y + r],
        ]);
      d(w * 0.5, a, w / 2, h / 2);
      d(w * 0.4, c, w / 2, h / 2);
      d(w * 0.31, b, w / 2, h / 2);
      petals(g, c, w / 2, h / 2, w * 0.2, 4, 0.2);
      corners(w, h).forEach(([x, y]) => d(w * 0.2, b, x, y));
    },
    plain(g, w, h, a) {
      fill(g, a, 0, 0, w, h);
      fill(g, "rgba(255,255,255,0.10)", 3, 3, w - 6, h - 6);
    },
  };
  /** A floor tile: figure, two colours, the ground; worn a little, with its joint. */
  function floor(g, w, h, kind, a, b, c) {
    fill(g, c, 0, 0, w, h);
    FLOOR[kind](g, w, h, a, b, c);
    const r = P.rng(77);
    for (let i = 0; i < 90; i += 1)
      disc(
        g,
        `rgba(${r() < 0.5 ? "50,35,20" : "255,250,240"},0.05)`,
        r() * w,
        r() * h,
        1 + r() * 7,
      );
    g.strokeStyle = "rgba(60,45,30,0.4)";
    g.lineWidth = 2;
    g.strokeRect(0, 0, w, h);
  }

  /** Wallpaper and stencil work: a small figure that repeats, on the wall's own colour. */
  const PAPER = {
    sprig(g, w, h, a, b) {
      [
        [0.25, 0.25],
        [0.75, 0.75],
      ].forEach(([x, y]) => {
        line(g, b, 2, [
          [w * x, h * (y + 0.17)],
          [w * x, h * y],
        ]);
        petals(g, b, w * x, h * (y + 0.1), w * 0.09, 2, 0.24, 0);
        petals(g, a, w * x, h * (y - 0.03), w * 0.11, 5, 0.3, -TAU / 4);
        disc(g, "#fff3cf", w * x, h * (y - 0.03), w * 0.022);
      });
    },
    trellis(g, w, h, a, b) {
      [
        [0, 0.5, 0.5, 0],
        [0.5, 0, 1, 0.5],
        [1, 0.5, 0.5, 1],
        [0.5, 1, 0, 0.5],
      ].forEach(([x0, y0, x1, y1]) =>
        line(g, a, 2.6, [
          [x0 * w, y0 * h],
          [x1 * w, y1 * h],
        ]),
      );
      petals(g, b, w / 2, h / 2, w * 0.14, 4, 0.2, TAU / 8);
      corners(w, h).forEach(([x, y]) => petals(g, b, x, y, w * 0.14, 4, 0.2, TAU / 8));
    },
    stripe(g, w, h, a, b) {
      [0, 0.5].forEach((x) => fill(g, a, w * (x + 0.06), 0, w * 0.16, h));
      [0.3, 0.8].forEach((x) => fill(g, b, w * x, 0, w * 0.03, h));
      [0.38, 0.88].forEach((x) => fill(g, b, w * x, 0, w * 0.03, h));
    },
  };
  /** A piece of papered wall. */
  function paper(g, w, h, kind, bg, a, b) {
    fill(g, bg, 0, 0, w, h);
    PAPER[kind](g, w, h, a, b);
  }

  /* ---------------------------------------------------------------------------- goods ---------------------------------------------------------------------------- */

  /** Colours of the cloths: [ground, figure, second figure]. */
  const DYES = [
    ["#5b2a1c", "#e2b268", "#f3e3c0"],
    ["#1f3f5e", "#e9dcc0", "#c98f3f"],
    ["#6d1f35", "#eab65a", "#f6d9c8"],
    ["#1f5a4c", "#efd9a0", "#d9743f"],
    ["#e9dcc0", "#7a3b20", "#31586b"],
    ["#4a2a5e", "#e8b9d0", "#efd28a"],
    ["#c4622a", "#fbe6bd", "#5b2a1c"],
    ["#2b6f86", "#f6ead0", "#e2a13f"],
  ];
  const CLOTH = [
    /** Slanting bands of little curls (parang). */
    (g, w, h, a, b) => {
      for (let i = -4; i < 9; i += 1) {
        const x = (i * w) / 4;
        line(g, b, 2.5, [
          [x, 0],
          [x + h, h],
        ]);
        for (let j = 0; j < 8; j += 1)
          disc(g, a, x + w / 8 + (j * h) / 8, (j * h) / 8 + 4, w * 0.045, w * 0.026);
      }
    },
    /** Four ovals round a dot (kawung). */
    (g, w, h, a, b) => {
      for (let i = 0; i < 9; i += 1) {
        const [x, y] = [((i % 3) * w) / 2, (Math.floor(i / 3) * h) / 2];
        petals(g, a, x, y, w * 0.21, 4, 0.42, TAU / 8);
        disc(g, b, x + w / 4, y + h / 4, w * 0.035);
        disc(g, b, x, y, w * 0.03);
      }
    },
    /** Hibiscus and leaves. */
    (g, w, h, a, b) => {
      [
        [0.28, 0.3],
        [0.78, 0.78],
      ].forEach(([x, y], i) => {
        petals(g, b, w * x, h * y, w * 0.34, 4, 0.16, TAU / 16);
        petals(g, a, w * x, h * y, w * 0.24, 5, 0.42, i);
        disc(g, b, w * x, h * y, w * 0.035);
      });
      [
        [0.75, 0.22],
        [0.25, 0.8],
      ].forEach(([x, y]) => petals(g, a, w * x, h * y, w * 0.1, 6, 0.2));
    },
    /** Songket: rows of lozenges and gold lines. */
    (g, w, h, a, b) => {
      for (let i = 0; i < 4; i += 1) {
        const y = ((i + 0.5) * h) / 4;
        fill(g, a, 0, y - h / 8, w, 1.6);
        for (let k = 0; k < 4; k += 1) {
          const x = ((k + 0.5) * w) / 4;
          star(g, i % 2 ? b : a, x, y, w * 0.085, 4, 0.55);
        }
      }
    },
  ];
  /** Batik no. k: 4 patterns in 8 dyes. */
  function batik(g, w, h, k) {
    const [bg, a, b] = DYES[k % 8];
    fill(g, bg, 0, 0, w, h);
    CLOTH[(k + Math.floor(k / 4)) % 4](g, w, h, a, b);
  }

  /** A carpet: borders, a field of small figures, a medallion. */
  function rug(g, w, h, k) {
    const [bg, a, b] = [DYES[2], DYES[1], DYES[3]][k % 3];
    fill(g, b, 0, 0, w, h);
    fill(g, bg, 4, 4, w - 8, h - 8);
    for (let i = 0; i < 9; i += 1)
      [8.5, h - 8.5].forEach((y) => star(g, a, 9 + (i * (w - 18)) / 8, y, 4.4, 4, 0.5));
    for (let i = 1; i < 13; i += 1)
      [8.5, w - 8.5].forEach((x) => star(g, a, x, 9 + (i * (h - 18)) / 13, 4.4, 4, 0.5));
    fill(g, a, 15, 15, w - 30, h - 30);
    fill(g, DYES[(k + 1) % 3 ? 0 : 1][0], 17, 17, w - 34, h - 34);
    for (let i = 0; i < 40; i += 1)
      petals(
        g,
        b,
        24 + (i % 5) * ((w - 48) / 4),
        26 + Math.floor(i / 5) * ((h - 52) / 7),
        4,
        4,
        0.3,
      );
    const mid = (r, c) =>
      poly(g, c, [
        [w / 2 - w * r, h / 2],
        [w / 2, h / 2 - h * r * 0.92],
        [w / 2 + w * r, h / 2],
        [w / 2, h / 2 + h * r * 0.92],
      ]);
    [
      [0.33, a],
      [0.3, bg],
      [0.2, b],
      [0.13, bg],
    ].forEach(([r, c]) => mid(r, c));
    petals(g, a, w / 2, h / 2, w * 0.1, 8, 0.2);
  }

  const SPINES = ["#7a2a24", "#2f4a6b", "#c9a24a", "#3f6a4a", "#e6d8b8", "#5a3a5e", "#b5602c", "#24343c", "#8a6a3a", "#a94452"]; // prettier-ignore
  /** A row of books, seen from the reader's side; two lie flat on some rows. */
  function spines(g, w, h, k) {
    fill(g, "#2a1a10", 0, 0, w, h);
    const r = P.rng(40 + k * 13);
    let x = 1;
    while (x < w - 5) {
      const t = 6 + r() * 9;
      const top = h * (0.04 + r() * 0.24);
      const c = SPINES[Math.floor(r() * SPINES.length)];
      fill(g, c, x, top, t, h - top);
      fill(g, "rgba(255,255,255,0.22)", x + 0.8, top, 1.5, h - top);
      fill(g, "rgba(0,0,0,0.34)", x + t - 1.4, top, 1.4, h - top);
      const gold = c === "#e6d8b8" || c === "#c9a24a" ? "#6a3a20" : "#e8c878";
      fill(g, gold, x + 1, top + (h - top) * 0.14, t - 2.4, 1.6);
      fill(g, gold, x + 1, top + (h - top) * 0.8, t - 2.4, 1.6);
      if (r() < 0.6) fill(g, gold, x + t * 0.3, top + (h - top) * 0.3, t * 0.36, (h - top) * 0.3);
      x += t + 0.6;
    }
  }

  const BRANDLESS = [
    ["#2f7d8f", "#f4ead2", "#e0a030"],
    ["#c5533a", "#fbf1dc", "#2f5f6a"],
    ["#f1e4c6", "#7a4a2a", "#4f8f5a"],
    ["#4f7f4a", "#f6f0dc", "#d9702f"],
    ["#e0a030", "#fff6e0", "#8a2f3a"],
    ["#d8e6ec", "#2f5f9a", "#c5533a"],
  ];
  /** The front of a carton or tin: a band, a leaf or sun as its picture, lines for the small print. */
  function carton(g, w, h, k) {
    const [bg, band, c] = BRANDLESS[k % 6];
    fill(g, bg, 0, 0, w, h);
    fill(g, band, 0, h * 0.2, w, h * 0.52);
    fill(g, c, 0, h * 0.2, w, h * 0.045);
    fill(g, c, 0, h * 0.68, w, h * 0.045);
    if (k % 2) petals(g, c, w / 2, h * 0.44, w * 0.21, 6, 0.24);
    else {
      disc(g, c, w / 2, h * 0.44, w * 0.15);
      disc(g, bg, w / 2, h * 0.44, w * 0.09);
    }
    [0.8, 0.87].forEach((y) => fill(g, band, w * 0.2, h * y, w * 0.6, h * 0.025));
    fill(g, "rgba(0,0,0,0.16)", w - 2, 0, 2, h);
    fill(g, "rgba(255,255,255,0.35)", 0, 0, w, 2);
  }

  /** Woven rattan (tinted). */
  function weave(g, w, h) {
    fill(g, "#8d7a60", 0, 0, w, h);
    const s = w / 8;
    for (let i = 0; i < 64; i += 1) {
      const [x, y] = [(i % 8) * s, Math.floor(i / 8) * s];
      const over = (i + Math.floor(i / 8)) % 2;
      const c = over ? "#f4ead8" : "#d9c9ae";
      if (over) fill(g, c, x - 0.4, y + 1.2, s + 0.8, s - 2.4);
      else fill(g, c, x + 1.2, y - 0.4, s - 2.4, s + 0.8);
    }
  }

  /** Small framed views: kampung house, boats, hills, kites, a mosaic, batik. */
  const VIEWS = [
    (g, w, h) => {
      fill(g, "#7fb0a0", 0, h * 0.62, w, h * 0.38);
      poly(g, "#6a4426", [[w * 0.22, h * 0.48], [w * 0.78, h * 0.48], [w * 0.78, h * 0.68], [w * 0.22, h * 0.68]]); // prettier-ignore
      poly(g, "#a34a2c", [[w * 0.12, h * 0.5], [w * 0.5, h * 0.18], [w * 0.88, h * 0.5]]); // prettier-ignore
      [0.28, 0.5, 0.72].forEach((x) => fill(g, "#4a2e1a", w * x - 2, h * 0.68, 4, h * 0.12));
      fill(g, "#f3dfa8", w * 0.44, h * 0.53, w * 0.12, h * 0.15);
    },
    (g, w, h) => {
      fill(g, "#3f7f96", 0, h * 0.55, w, h * 0.45);
      poly(g, "#f6ecd6", [[w * 0.46, h * 0.56], [w * 0.46, h * 0.14], [w * 0.74, h * 0.56]]); // prettier-ignore
      poly(g, "#7a3f22", [[w * 0.24, h * 0.6], [w * 0.8, h * 0.6], [w * 0.7, h * 0.74], [w * 0.34, h * 0.74]]); // prettier-ignore
      [0.82, 0.9].forEach((y) => fill(g, "#7fb8c6", w * 0.15, h * y, w * 0.7, 2));
    },
    (g, w, h) => {
      disc(g, "#f3c65a", w * 0.7, h * 0.3, w * 0.1);
      poly(g, "#5f8f5a", [[0, h], [0, h * 0.55], [w * 0.35, h * 0.35], [w * 0.7, h * 0.62], [w, h * 0.45], [w, h]]); // prettier-ignore
      poly(g, "#3f6f4a", [[0, h], [0, h * 0.8], [w * 0.4, h * 0.62], [w, h * 0.82], [w, h]]); // prettier-ignore
    },
    (g, w, h) => {
      [
        [0.32, 0.36, "#c8453a"],
        [0.68, 0.56, "#e0a030"],
      ].forEach(([x, y, c]) => {
        poly(g, c, [[w * x, h * (y - 0.24)], [w * (x + 0.14), h * y], [w * x, h * (y + 0.24)], [w * (x - 0.14), h * y]]); // prettier-ignore
        line(g, "#fff6e0", 2, [[w * x, h * (y + 0.24)], [w * (x + 0.08), h * 0.95]]); // prettier-ignore
      });
    },
  ];
  /** A framed picture, mount and all. */
  function view(g, w, h, k) {
    fill(g, "#f6f0e0", 0, 0, w, h);
    g.save();
    g.beginPath();
    g.rect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
    g.clip();
    g.translate(w * 0.1, h * 0.1);
    const [W, H] = [w * 0.8, h * 0.8];
    if (k > 3) batik(g, W, H, k + 1);
    else {
      fill(g, ["#f0dcb0", "#cfe4ea", "#f6dcc0", "#bfe0ee"][k], 0, 0, W, H);
      VIEWS[k](g, W, H);
    }
    g.restore();
    fill(g, "rgba(0,0,0,0.25)", w * 0.1, h * 0.1, w * 0.8, 1.5);
  }

  /* ---------------------------------------------------------------------------- the sheet ---------------------------------------------------------------------------- */

  /** kind: [width, height, draw(g, w, h, ...the words of the name), does it repeat?]. */
  const DRAW = {
    wood: [192, 48, wood, true],
    boards: [128, 128, boards, true],
    panel: [96, 144, panel],
    plaster: [128, 128, plaster, true],
    wtile: [112, 112, wtile, true],
    floor: [112, 112, floor, true],
    paper: [112, 112, paper, true],
    batik: [96, 96, (g, w, h, k) => batik(g, w, h, Number(k)), true],
    rug: [112, 176, (g, w, h, k) => rug(g, w, h, Number(k))],
    spines: [240, 56, (g, w, h, k) => spines(g, w, h, Number(k))],
    carton: [48, 56, (g, w, h, k) => carton(g, w, h, Number(k))],
    weave: [64, 64, weave, true],
    view: [96, 80, (g, w, h, k) => view(g, w, h, Number(k))],
  };

  /** Draw a picture on its own small canvas (copied to the sheet, wrapped round its rim if it repeats). */
  function picture(name) {
    const [kind, ...words] = name.split("|");
    if (!DRAW[kind]) throw new Error("ShopArt: no picture named " + name);
    const [w, h, draw, repeats] = DRAW[kind];
    const c = P.Canvas.canvas(w, h);
    draw(c.getContext("2d"), w, h, ...words);
    return { c, w, h, rim: repeats ? RIM : 1 };
  }

  /** The UV rectangle of a picture, drawing it the first time. */
  function rect(name) {
    if (rects.has(name)) return rects.get(name);
    const { c, w, h, rim } = picture(name);
    const s = atlas.alloc(w + rim * 2, h + rim * 2);
    const g = atlas.ctx;
    g.save();
    g.beginPath();
    g.rect(s.x, s.y, s.w, s.h);
    g.clip();
    [-1, 0, 1].forEach((i) =>
      [-1, 0, 1].forEach((j) => g.drawImage(c, s.x + rim + i * w, s.y + rim + j * h)),
    );
    g.restore();
    const [x, y] = [s.x + rim, s.y + rim];
    const uv = [x / WIDE, 1 - (y + h) / HIGH, (x + w) / WIDE, 1 - y / HIGH];
    rects.set(name, uv);
    atlas.texture.needsUpdate = true;
    return uv;
  }

  /** A fresh sheet for one region; its lower left corner is white, for the parts without a picture. */
  function create() {
    atlas = new P.Canvas.Atlas(WIDE, HIGH);
    rects = new Map();
    atlas.ctx.fillStyle = "#ffffff";
    atlas.ctx.fillRect(0, HIGH - 8, 8, 8);
    return atlas.texture;
  }

  /** How full the sheet is: { used 0..1, overflow } (a test keeps it under 1). */
  const fullness = () => ({
    used: (atlas.y + atlas.rowH) / (HIGH - 8),
    overflow: Boolean(atlas.overflow) || atlas.y + atlas.rowH > HIGH - 8,
  });

  P.ShopArt = { create, rect, fullness };
})((window.KQ = window.KQ || {}));
