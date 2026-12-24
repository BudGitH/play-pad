/* Kampung Quest — the pictures of the Makkah and Madinah models (KQ.WorldParts.EnvArt): carved friezes, wooden and brass
   lattices, the gold work of the kiswah and of the Kaaba's door, ceiling roses. Every ornament is geometric: stars,
   roundels, borders and arches. No verses are written, because text this small would be garbled. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const { fill, round, poly, line, disc } = P.EnvArt.kit;
  const GOLD = "#d9ab45";
  const PALE = "#f3dc97";
  const DEEP = "#8a6420";
  const BLACK = "#17171b";

  /** The corners of an n-pointed star of radius r (inner radius r * k) at (x, y). */
  function starPts(x, y, r, n, k, turn) {
    return Array.from({ length: n * 2 }, (_, i) => {
      const a = (i * Math.PI) / n + (turn || 0);
      const q = i % 2 ? r * k : r;
      return [x + Math.sin(a) * q, y - Math.cos(a) * q];
    });
  }

  /** An eight-pointed star with a smaller one inside. */
  function star(g, x, y, r, c, inner) {
    poly(g, c, starPts(x, y, r, 8, 0.72));
    poly(g, inner, starPts(x, y, r * 0.62, 8, 0.72));
    disc(g, c, x, y, r * 0.2);
  }

  /** A row of eight-pointed stars joined by kites, in relief on stone (tiles from side to side). */
  function girih(g, w, h, n, col) {
    fill(g, col.bg, 0, 0, w, h);
    const s = w / n;
    const m = h / 2;
    for (let i = 0; i <= n; i += 1) {
      const x = i * s;
      poly(g, col.kite, [
        [x + s * 0.5, h * 0.06],
        [x + s * 0.72, m],
        [x + s * 0.5, h * 0.94],
        [x + s * 0.28, m],
      ]);
      poly(g, col.bg, starPts(x + s / 2, m, h * 0.18, 4, 0.5));
      star(g, x, m, h * 0.42, col.star, col.in);
    }
    [0.04, 0.96].forEach((k) => fill(g, col.star, 0, h * k - 1.5, w, 3));
  }

  /** A turned-wood or brass lattice: crossed bars with a bead on every crossing, dark behind. */
  function lattice(g, w, h, back, bar, lit) {
    fill(g, back, 0, 0, w, h);
    const s = w / 9;
    g.save();
    for (let i = -Math.ceil(h / s); i <= 9; i += 1) {
      line(g, bar, s * 0.2, [
        [i * s, 0],
        [i * s + h, h],
      ]);
      line(g, bar, s * 0.2, [
        [i * s + h, 0],
        [i * s, h],
      ]);
    }
    for (let y = 0; y <= h / s; y += 1)
      for (let x = 0; x <= 9; x += 1) disc(g, lit, x * s, y * s, s * 0.17);
    g.restore();
    g.strokeStyle = bar;
    g.lineWidth = s * 0.55;
    g.strokeRect(0, 0, w, h);
  }

  /** A border of small gold diamonds between two lines, along the top or bottom of a cloth. */
  function border(g, x, y, w, h) {
    fill(g, GOLD, x, y, w, h * 0.16);
    fill(g, GOLD, x, y + h * 0.84, w, h * 0.16);
    const n = Math.max(1, Math.round(w / (h * 0.8)));
    for (let i = 0; i < n; i += 1)
      poly(g, PALE, starPts(x + ((i + 0.5) * w) / n, y + h / 2, h * 0.27, 4, 0.55));
  }

  /** The gold belt of the kiswah: long rounded panels of fine scrolls with a roundel between each two. */
  function belt(g, w, h) {
    fill(g, BLACK, 0, 0, w, h);
    border(g, 0, 0, w, h * 0.17);
    border(g, 0, h * 0.83, w, h * 0.17);
    const n = 4;
    const s = w / n;
    for (let i = 0; i < n; i += 1) {
      const x = i * s + s * 0.13;
      round(g, GOLD, x, h * 0.23, s * 0.74, h * 0.54, h * 0.22);
      round(g, BLACK, x + 3, h * 0.23 + 3, s * 0.74 - 6, h * 0.54 - 6, h * 0.2);
      scrolls(g, x + h * 0.2, h * 0.5, s * 0.74 - h * 0.4, h * 0.36);
      star(g, i * s, h / 2, h * 0.24, GOLD, BLACK);
    }
    star(g, w, h / 2, h * 0.24, GOLD, BLACK);
  }

  /** Interlaced gold waves with leaves: the rhythm of embroidery without any letters. */
  function scrolls(g, x, y, w, h) {
    const n = Math.max(2, Math.round(w / (h * 0.9)));
    [0, Math.PI].forEach((ph, k) => {
      const pts = Array.from({ length: n * 10 + 1 }, (_, i) => {
        const t = i / (n * 10);
        return [x + t * w, y + Math.sin(t * n * Math.PI + ph) * h * 0.36];
      });
      line(g, k ? DEEP : GOLD, Math.max(2, h * 0.11), pts);
    });
    for (let i = 0; i < n; i += 1)
      poly(g, PALE, starPts(x + ((i + 0.5) * w) / n, y, h * 0.15, 4, 0.5));
  }

  /** A square kiswah panel: nested gold frames round a star. */
  function panel(g, w, h) {
    fill(g, BLACK, 0, 0, w, h);
    round(g, GOLD, 3, 3, w - 6, h - 6, 6);
    round(g, BLACK, 7, 7, w - 14, h - 14, 5);
    round(g, DEEP, 11, 11, w - 22, h - 22, 4);
    round(g, BLACK, 14, 14, w - 28, h - 28, 4);
    star(g, w / 2, h / 2, Math.min(w, h) * 0.3, GOLD, BLACK);
    [0.2, 0.8].forEach((a) =>
      [0.22, 0.78].forEach((b) => poly(g, PALE, starPts(w * a, h * b, 5, 4, 0.5))),
    );
  }

  /** A lamp-shaped kiswah panel (the small lanterns between the squares). */
  function lamp(g, w, h) {
    fill(g, BLACK, 0, 0, w, h);
    const m = w / 2;
    line(g, GOLD, 2, [
      [m, 2],
      [m, h * 0.24],
    ]);
    poly(g, GOLD, [
      [m - w * 0.16, h * 0.24],
      [m + w * 0.16, h * 0.24],
      [m + w * 0.36, h * 0.52],
      [m + w * 0.2, h * 0.8],
      [m - w * 0.2, h * 0.8],
      [m - w * 0.36, h * 0.52],
    ]);
    poly(g, BLACK, starPts(m, h * 0.52, w * 0.19, 8, 0.7));
    disc(g, PALE, m, h * 0.52, w * 0.07);
    poly(g, GOLD, [
      [m - w * 0.12, h * 0.82],
      [m + w * 0.12, h * 0.82],
      [m, h * 0.96],
    ]);
  }

  /** The door curtain: four framed fields of roundels and scrolls inside a broad border. */
  function curtain(g, w, h) {
    fill(g, BLACK, 0, 0, w, h);
    fill(g, GOLD, 4, 4, w - 8, h - 8);
    fill(g, BLACK, 8, 8, w - 16, h - 16);
    for (let i = 0; i < 26; i += 1)
      [w * 0.085, w * 0.915].forEach((x) =>
        poly(
          g,
          i % 2 ? PALE : GOLD,
          starPts(x, h * 0.03 + (i * h * 0.94) / 25, w * 0.034, 4, 0.55),
        ),
      );
    const x0 = w * 0.15;
    const bw = w * 0.7;
    fill(g, DEEP, x0 - 3, h * 0.02, bw + 6, h * 0.96);
    fill(g, BLACK, x0, h * 0.02 + 3, bw, h * 0.96 - 6);
    [0.05, 0.2, 0.42, 0.66].forEach((y, i) => {
      const bh = h * [0.12, 0.19, 0.21, 0.3][i];
      round(g, GOLD, x0 + 5, h * y, bw - 10, bh, 8);
      round(g, "#1d2a22", x0 + 8, h * y + 3, bw - 16, bh - 6, 7);
      if (i % 2) roundels(g, x0 + bw / 2, h * y + bh / 2, bh * 0.36, bw);
      else scrolls(g, x0 + 18, h * y + bh / 2, bw - 36, bh * 0.62);
    });
  }

  /** A large star roundel with two small ones beside it. */
  function roundels(g, x, y, r, w) {
    disc(g, GOLD, x, y, r * 1.12);
    disc(g, BLACK, x, y, r * 1.02);
    star(g, x, y, r * 0.92, GOLD, BLACK);
    [-1, 1].forEach((s) => {
      disc(g, GOLD, x + s * w * 0.36, y, r * 0.42);
      poly(g, BLACK, starPts(x + s * w * 0.36, y, r * 0.34, 8, 0.7));
    });
  }

  /** The Kaaba's door: two golden leaves of framed panels with roundels, bosses down the edges. */
  function door(g, w, h) {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, "#f0cd74");
    gr.addColorStop(0.5, "#cf9b36");
    gr.addColorStop(1, "#e7bf62");
    fill(g, gr, 0, 0, w, h);
    [0, 1].forEach((k) => {
      const x = k * (w / 2) + 5;
      const lw = w / 2 - 10;
      [0.02, 0.2, 0.5, 0.8].forEach((y, i) => {
        const bh = h * [0.16, 0.28, 0.28, 0.17][i];
        fill(g, DEEP, x, h * y, lw, bh);
        fill(g, "#e2b655", x + 2, h * y + 2, lw - 4, bh - 4);
        fill(g, "#b98530", x + 6, h * y + 6, lw - 12, bh - 12);
        star(g, x + lw / 2, h * y + bh / 2, Math.min(lw, bh) * 0.3, PALE, "#a87526");
      });
      for (let i = 0; i < 18; i += 1)
        disc(g, PALE, k ? w - 2.5 : 2.5, 6 + (i * (h - 12)) / 17, 1.6);
    });
    line(g, DEEP, 2, [
      [w / 2, 0],
      [w / 2, h],
    ]);
  }

  /** A gilded ceiling rose: rings of petals round a star, on white plaster. */
  function rose(g, w) {
    const m = w / 2;
    fill(g, "#f4efe3", 0, 0, w, w);
    disc(g, GOLD, m, m, m * 0.96);
    disc(g, "#f4efe3", m, m, m * 0.9);
    for (let i = 0; i < 16; i += 1) {
      const a = (i * Math.PI) / 8;
      disc(
        g,
        i % 2 ? "#7fa08c" : GOLD,
        m + Math.sin(a) * m * 0.72,
        m + Math.cos(a) * m * 0.72,
        m * 0.12,
      );
    }
    disc(g, GOLD, m, m, m * 0.55);
    star(g, m, m, m * 0.5, "#f4efe3", "#b98530");
  }

  const STONE = { bg: "#d8d2c3", star: "#f6f2e7", in: "#b3ac9b", kite: "#c3bcab" };
  P.EnvArt.add({
    girih_band: [480, 48, (g, w, h) => girih(g, w, h, 10, STONE)],
    girih_tall: [
      88,
      320,
      (g, w, h) => {
        g.translate(0, h);
        g.rotate(-Math.PI / 2);
        girih(g, h, w, 4, STONE);
      },
    ],
    mashrabiya_white: [120, 150, (g, w, h) => lattice(g, w, h, "#33403d", "#ded8c9", "#f6f2e7")],
    mashrabiya_gold: [120, 156, (g, w, h) => lattice(g, w, h, "#2a2a22", "#a97c30", "#e9c469")],
    kiswah_belt: [1000, 116, belt],
    kiswah_panel: [104, 92, panel],
    kiswah_lamp: [60, 92, lamp],
    kiswah_curtain: [208, 392, curtain],
    kaaba_door: [160, 272, door],
    rose_gold: [136, 136, rose],
  });
})((window.KQ = window.KQ || {}));
