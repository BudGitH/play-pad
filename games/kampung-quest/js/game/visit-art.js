/* ============================================================================
 * FILE: visit-art.js
 * PURPOSE: The flat things a child makes in the shops (G.VisitArt), drawn on a canvas while they grow: a batik cloth, a
 *          shawl, a knotted rug, a painting, a drawing, a prayer mat.
 * BUSINESS CONTEXT: PLAY-033 ("every shop has an experience"): one sees one's own choices in what is made.
 *   Plants, stars and geometry only; no living being and no writing on a cloth, a rug or a mat.
 * DEPENDENCIES: none (2D canvas). HOW TO TEST: tests/kampung-quest-visits.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const TAU = Math.PI * 2;
  const W = 384;
  const RAW = "#f3e8d2"; // cloth, wool or paper before anything is on it
  const hexOf = (a, fallback) => (a ? a.hex : fallback);

  /** A closed shape round (x, y): `at(i)` = [angle, radius] of its corner i of n. */
  function ring(c, x, y, n, at) {
    c.beginPath();
    for (let i = 0; i < n; i += 1) {
      const [a, r] = at(i);
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath();
  }

  /** The outlines of the motifs, as paths of size r round (x, y). */
  const MOTIF = {
    star: (c, x, y, r) => ring(c, x, y, 16, (i) => [(i * TAU) / 16, i % 2 ? r * 0.62 : r]),
    diamond: (c, x, y, r) => ring(c, x, y, 4, (i) => [(i * TAU) / 4, i % 2 ? r : r * 0.72]),
    flower: (c, x, y, r) => ring(c, x, y, 72, (i) => [(i * TAU) / 72, r * (0.68 + 0.32 * Math.cos((i / 72) * TAU * 6))]), // prettier-ignore
    leaf(c, x, y, r) {
      c.beginPath();
      c.moveTo(x - r * 0.7, y + r * 0.7);
      c.quadraticCurveTo(x - r * 0.75, y - r * 0.6, x + r * 0.75, y - r * 0.75);
      c.quadraticCurveTo(x + r * 0.6, y + r * 0.75, x - r * 0.7, y + r * 0.7);
      c.closePath();
    },
  };

  /** One motif: filled, outlined, with its inner line and heart. */
  function motif(c, id, x, y, r, fill, line) {
    const draw = MOTIF[id] || MOTIF.star;
    draw(c, x, y, r);
    if (fill) (c.fillStyle = fill), c.fill();
    c.strokeStyle = line;
    c.lineWidth = Math.max(2, r * 0.09);
    c.lineJoin = "round";
    c.stroke();
    if (id === "leaf") {
      c.beginPath();
      c.moveTo(x - r, y + r);
      c.lineTo(x + r * 0.55, y - r * 0.55);
      c.stroke();
      return;
    }
    draw(c, x, y, r * 0.55);
    c.stroke();
    c.beginPath();
    c.arc(x, y, r * 0.16, 0, TAU);
    c.fillStyle = line;
    c.fill();
  }

  /** A sheen of threads, so that a plain colour still looks woven. */
  function weave(c, h, alpha) {
    c.globalAlpha = alpha;
    c.fillStyle = "#ffffff";
    for (let y = 0; y < h; y += 6) c.fillRect(0, y, W, 1.5);
    c.fillStyle = "#000000";
    for (let x = 0; x < W; x += 6) c.fillRect(x, 0, 1.5, h);
    c.globalAlpha = 1;
  }

  /** Batik: rows of motifs in wax lines on raw cloth, then the dye round them; a border of triangles below. */
  function batik(c, h, look) {
    const dyed = look.art.ground;
    const accent = hexOf(look.art.figure, "#d9a441");
    const id = look.art.figure ? look.art.figure.id : "";
    c.fillStyle = hexOf(dyed, RAW);
    c.fillRect(0, 0, W, h);
    weave(c, h, 0.05);
    const line = dyed ? "#fbf3df" : "#b98a4a";
    const rows = 5;
    const done = Math.round((dyed ? 1 : look.grow) * rows * 4);
    for (let i = 0; i < done && id; i += 1) {
      const row = Math.floor(i / 4);
      const x = (((i % 4) + (row % 2 ? 0.95 : 0.45)) * W) / 4;
      const y = ((row + 0.55) * (h - 60)) / rows;
      motif(c, id, x, y, 36, dyed ? accent : null, line);
      dot(c, x + W / 8, y - 34, 5, line);
    }
    if (done >= rows * 4) teeth(c, h, dyed ? accent : null, line);
  }
  const dot = (c, x, y, r, fill) => ((c.fillStyle = fill), c.beginPath(), c.arc(x, y, r, 0, TAU), c.fill()); // prettier-ignore

  /** The row of tall triangles (pucuk rebung) at the lower edge. */
  function teeth(c, h, fill, line) {
    for (let i = 0; i < 8; i += 1) {
      const x = (i * W) / 8;
      c.beginPath();
      c.moveTo(x + 3, h - 4);
      c.lineTo(x + W / 16, h - 54);
      c.lineTo(x + W / 8 - 3, h - 4);
      c.closePath();
      if (fill) (c.fillStyle = fill), c.fill();
      c.strokeStyle = line;
      c.lineWidth = 3;
      c.stroke();
    }
  }

  /** A plain woven shawl: two stripes at each end and a fringe. */
  function shawl(c, h, look) {
    c.fillStyle = hexOf(look.art.ground, RAW);
    c.fillRect(0, 0, W, h);
    weave(c, h, 0.09);
    c.fillStyle = "#fff7e4";
    [h - 78, h - 60].forEach((y) => c.fillRect(0, y, W, 8));
    for (let x = 4; x < W; x += 12) c.fillRect(x, h - 34, 5, 34);
    c.globalAlpha = 0.16;
    c.fillStyle = "#000";
    c.fillRect(0, h - 36, W, 4);
    c.globalAlpha = 1;
  }

  /** A knotted rug from the bottom up: above the finished rows only the threads of the loom. */
  function rug(c, h, look) {
    const ground = hexOf(look.art.ground, "#9c2f2c");
    const figure = hexOf(look.art.figure, "#e8b84a");
    const id = look.art.figure ? look.art.figure.id : "diamond";
    c.fillStyle = "#efe2c6";
    c.fillRect(0, 0, W, h);
    c.fillStyle = "#c9b48c";
    for (let x = 4; x < W; x += 8) c.fillRect(x, 0, 2.5, h);
    const top = h * (1 - (0.14 + 0.86 * look.grow));
    c.save();
    c.beginPath();
    c.rect(0, top, W, h);
    c.clip();
    c.fillStyle = "#2a1a1a";
    c.fillRect(0, 0, W, h);
    c.fillStyle = figure;
    c.fillRect(12, 12, W - 24, h - 24);
    c.fillStyle = ground;
    c.fillRect(44, 44, W - 88, h - 88);
    for (let i = 0; i < 9; i += 1)
      [28, h - 28].forEach((y) => motif(c, "diamond", 28 + (i * (W - 56)) / 8, y, 13, ground, "#2a1a1a")); // prettier-ignore
    for (let i = 1; i < 10; i += 1)
      [28, W - 28].forEach((x) => motif(c, "diamond", x, 28 + (i * (h - 56)) / 10, 13, ground, "#2a1a1a")); // prettier-ignore
    motif(c, id, W / 2, h / 2, 104, figure, "#2a1a1a");
    motif(c, id, W / 2, h / 2, 58, "#f3e8d2", "#2a1a1a");
    [[82, 82], [W - 82, 82], [82, h - 82], [W - 82, h - 82]].forEach(([x, y]) => motif(c, id, x, y, 26, figure, "#2a1a1a")); // prettier-ignore
    c.restore();
    knots(c, h);
  }

  /** The grain of the knots. */
  function knots(c, h) {
    c.globalAlpha = 0.1;
    c.fillStyle = "#000";
    for (let y = 0; y < h; y += 5) c.fillRect(0, y, W, 1.6);
    c.globalAlpha = 1;
  }

  /** The three scenes of the painters, with the colour of the sky chosen. */
  const SCENE = {
    sea(c, h) {
      disc(c, 286, h * 0.34, 34, "#fff2b8");
      band(c, h * 0.58, h, "#2f7f9f", 0);
      [0.66, 0.76, 0.87].forEach((k, i) => band(c, h * k, h * k + 9, "#9fd4e0", 16 + i * 6));
      sail(c, 150, h * 0.6);
    },
    hills(c, h) {
      disc(c, 92, h * 0.28, 32, "#fff2b8");
      hill(c, h, 0.52, "#7fb08a", 0.6);
      hill(c, h, 0.66, "#4f8a4a", 2.4);
      hill(c, h, 0.82, "#2f6a3a", 4.4);
    },
    house(c, h) {
      band(c, h * 0.72, h, "#6aa04a", 0);
      c.fillStyle = "#c98a4a";
      c.fillRect(120, h * 0.46, 150, h * 0.22);
      c.fillStyle = "#6a3a24";
      [130, 190, 250].forEach((x) => c.fillRect(x, h * 0.68, 10, h * 0.1));
      ring(c, 0, 0, 3, (i) => [Math.atan2([0.46, 0.24, 0.46][i] * h, [96, 195, 294][i]), Math.hypot([0.46, 0.24, 0.46][i] * h, [96, 195, 294][i])]); // prettier-ignore
      c.fillStyle = "#a5402f";
      c.fill();
      c.fillStyle = "#f6e3a0";
      [142, 214].forEach((x) => c.fillRect(x, h * 0.51, 32, h * 0.09));
      disc(c, 330, h * 0.44, 38, "#3f8a4a");
      c.fillStyle = "#7a5230";
      c.fillRect(325, h * 0.5, 10, h * 0.26);
    },
  };
  const disc = (c, x, y, r, fill) => dot(c, x, y, r, fill);

  /** A band of colour right across, its upper edge in waves of height `a`. */
  function band(c, y0, y1, fill, a) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(0, y1);
    for (let x = 0; x <= W; x += 12) c.lineTo(x, y0 + (a ? Math.sin(x / a) * 4 : 0));
    c.lineTo(W, y1);
    c.closePath();
    c.fill();
  }
  /** One range of hills. */
  function hill(c, h, k, fill, turn) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= W; x += 12) c.lineTo(x, h * k + Math.sin(x / 62 + turn) * h * 0.075);
    c.lineTo(W, h);
    c.closePath();
    c.fill();
  }
  /** A little boat with one sail. */
  function sail(c, x, y) {
    c.fillStyle = "#7a4426";
    c.beginPath();
    c.moveTo(x - 46, y);
    c.lineTo(x + 46, y);
    c.lineTo(x + 28, y + 22);
    c.lineTo(x - 30, y + 22);
    c.closePath();
    c.fill();
    c.fillStyle = "#fbf3df";
    c.beginPath();
    c.moveTo(x, y - 6);
    c.lineTo(x, y - 82);
    c.lineTo(x + 42, y - 10);
    c.closePath();
    c.fill();
  }

  /** A painting: the pencil lines first, colour spreading from the left with every stroke of the brush. */
  function painting(c, h, look) {
    const id = look.art.scene ? look.art.scene.id : "sea";
    const all = look.full ? 1 : look.grow;
    c.fillStyle = "#fbf6ea";
    c.fillRect(0, 0, W, h);
    c.globalAlpha = 0.16;
    SCENE[id](c, h);
    c.globalAlpha = 1;
    if (!all) return;
    c.save();
    c.beginPath();
    c.moveTo(-10, 0);
    const edge = all >= 1 ? W + 90 : W * all;
    for (let y = 0; y <= h; y += h / 14) c.lineTo(edge + 40 * Math.sin(y * 0.21) - y * 0.12, y);
    c.lineTo(-10, h);
    c.closePath();
    c.clip();
    const sky = c.createLinearGradient(0, 0, 0, h * 0.7);
    sky.addColorStop(0, hexOf(look.art.ground, "#8ec4e0"));
    sky.addColorStop(1, "#fbf3df");
    c.fillStyle = sky;
    c.fillRect(0, 0, W, h);
    SCENE[id](c, h);
    c.restore();
  }

  /** A drawing on white paper: the outline, then coloured in from the bottom. */
  function drawing(c, h, look) {
    const ink = hexOf(look.art.ink, "#3a4048");
    const id = look.art.figure ? look.art.figure.id : "star";
    c.fillStyle = "#fdfcf6";
    c.fillRect(0, 0, W, h);
    c.save();
    c.beginPath();
    c.rect(0, h * (1 - look.grow), W, h);
    c.clip();
    motif(c, id, W / 2, h / 2, 140, ink, "#ffffff");
    [[64, 70], [W - 64, 70], [64, h - 70], [W - 64, h - 70]].forEach(([x, y]) => motif(c, id, x, y, 34, ink, "#ffffff")); // prettier-ignore
    c.restore();
    MOTIF[id](c, W / 2, h / 2, 140);
    c.strokeStyle = ink;
    c.lineWidth = 7;
    c.stroke();
  }

  /** A prayer mat: a border, an arch and a lamp under it. */
  function mat(c, h, look) {
    const ground = hexOf(look.art.ground, "#2f6a4a");
    const ink = hexOf(look.art.ink, "#e8c87a");
    c.fillStyle = ground;
    c.fillRect(0, 0, W, h);
    c.strokeStyle = ink;
    c.lineWidth = 16;
    c.strokeRect(22, 22, W - 44, h - 44);
    for (let i = 0; i < 10; i += 1) [22, h - 22].forEach((y) => motif(c, "diamond", 22 + (i * (W - 44)) / 9, y, 11, ground, ink)); // prettier-ignore
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(74, h - 58);
    c.lineTo(74, h * 0.42);
    c.quadraticCurveTo(80, h * 0.2, W / 2, 62);
    c.quadraticCurveTo(W - 80, h * 0.2, W - 74, h * 0.42);
    c.lineTo(W - 74, h - 58);
    c.stroke();
    motif(c, "star", W / 2, h * 0.38, 40, ink, ground);
    for (let i = 0; i < 3; i += 1) motif(c, "flower", W / 2, h * (0.58 + i * 0.12), 20, ink, ground); // prettier-ignore
    knots(c, h);
  }

  /** What each flat model is drawn by, and its height for a width of 1. */
  const KINDS = {
    batik: { paint: batik, tall: 1.18 },
    shawl: { paint: shawl, tall: 1.18 },
    rug: { paint: rug, tall: 1.3 },
    painting: { paint: painting, tall: 0.8 },
    drawing: { paint: drawing, tall: 1.12 },
    mat: { paint: mat, tall: 1.45 },
  };

  /** A canvas for a kind, and `draw(look)` to paint it anew (KQ.Sim.Visit look()). */
  function create(kind) {
    const k = KINDS[kind];
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = Math.round(W * k.tall);
    const c = canvas.getContext("2d");
    return { canvas, tall: k.tall, draw: (look) => k.paint(c, canvas.height, look) };
  }

  G.VisitArt = { create, KINDS };
})((window.KQ = window.KQ || {}));
