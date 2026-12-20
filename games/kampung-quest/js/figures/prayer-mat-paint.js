// Kampung Quest — the prayer mat's painted design, drawn on a 2D canvas (no images, works on file://).
// The mat is 384 x 630 canvas units (about 70 x 115 cm): the HEAD end is the top (the mihrab arch),
// then the field pattern, framed by a border band. Only arches, stars, flowers, stripes and moons:
// never a picture of a living being. Used for the 3D mat's texture and for the sheet's tile pictures.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** The design is laid out in these units and scaled to the canvas it is drawn on. */
  const UW = 384;
  const UH = 630;
  const BAND = 22; // border band width
  const KIDS_COLOURS = ["#ffd54f", "#ff8a65", "#4dd0e1", "#aed581", "#f48fb1", "#ba68c8"];

  /** The colours of one spec: field, deep and soft shades of the base, and the border colour. */
  function palette(spec) {
    const M = KQ.Sim.PrayerMat;
    const base = M.find(M.BASES, spec.base);
    const border = M.find(M.BORDERS, spec.border);
    return { field: base.hex, deep: base.deep, soft: base.soft, border: border.hex };
  }

  /** Fill a polygon from [x, y, x, y ...]. */
  function poly(c, pts, fill, line, width) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    if (fill) (c.fillStyle = fill), c.fill();
    if (line) (c.strokeStyle = line), (c.lineWidth = width || 2), c.stroke();
  }

  /** A star of `n` points (outer radius r, inner radius r * pinch) centred at x, y. */
  function star(c, x, y, r, n, pinch, fill, line) {
    const pts = [];
    for (let i = 0; i < n * 2; i += 1) {
      const a = (i * Math.PI) / n - Math.PI / 2;
      const rr = i % 2 ? r * pinch : r;
      pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    poly(c, pts, fill, line, 1.5);
  }

  /** A pointed mihrab arch from (x - hw, base) up to the apex (x, top), as a path. */
  function archPath(c, x, hw, top, base) {
    const spring = top + (base - top) * 0.42;
    c.beginPath();
    c.moveTo(x - hw, base);
    c.lineTo(x - hw, spring);
    c.bezierCurveTo(x - hw, spring - hw * 0.9, x - hw * 0.25, top + hw * 0.55, x, top);
    c.bezierCurveTo(x + hw * 0.25, top + hw * 0.55, x + hw, spring - hw * 0.9, x + hw, spring);
    c.lineTo(x + hw, base);
    c.closePath();
  }

  /** The frame: border colour all round, the field inside it and a thin inner line. */
  function frame(c, p) {
    c.fillStyle = p.border;
    c.fillRect(0, 0, UW, UH);
    c.fillStyle = p.field;
    c.fillRect(BAND, BAND, UW - BAND * 2, UH - BAND * 2);
    c.strokeStyle = p.border;
    c.lineWidth = 3;
    c.strokeRect(BAND + 9, BAND + 9, UW - (BAND + 9) * 2, UH - (BAND + 9) * 2);
    c.strokeStyle = p.deep;
    c.lineWidth = 2;
    c.strokeRect(BAND - 1, BAND - 1, UW - (BAND - 1) * 2, UH - (BAND - 1) * 2);
  }

  /** The mihrab arch at the head end. `bold` (the "Arch only" mat) is a double arch with a lamp. */
  function arch(c, p, spec) {
    const x = UW / 2;
    const top = BAND + 30;
    const base = 300;
    const plain = spec.pattern === "plain";
    archPath(c, x, 118, top, base);
    if (!plain) (c.fillStyle = p.deep), c.fill();
    c.strokeStyle = p.border;
    c.lineWidth = plain ? 3 : 5;
    c.stroke();
    archPath(c, x, 92, top + 24, base);
    c.strokeStyle = plain ? p.soft : p.soft;
    c.lineWidth = 3;
    c.stroke();
    if (spec.pattern === "arch") archBold(c, p, x, top, base);
    if (!plain) lamp(c, p, x, top + 46);
  }

  /** The extra rings and pillars of the "Arch only" mat. */
  function archBold(c, p, x, top, base) {
    archPath(c, x, 66, top + 52, base);
    c.fillStyle = p.soft;
    c.fill();
    c.strokeStyle = p.border;
    c.lineWidth = 3;
    c.stroke();
    [x - 150, x + 150].forEach((px) => {
      c.fillStyle = p.deep;
      c.fillRect(px - 10, base - 190, 20, 190);
      c.strokeStyle = p.border;
      c.lineWidth = 2;
      c.strokeRect(px - 10, base - 190, 20, 190);
    });
  }

  /** A little hanging lamp inside the arch. */
  function lamp(c, p, x, y) {
    c.strokeStyle = p.border;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, y + 34);
    c.stroke();
    poly(c, [x - 10, y + 34, x + 10, y + 34, x + 15, y + 56, x - 15, y + 56], p.border, null);
    c.beginPath();
    c.arc(x, y + 58, 6, 0, Math.PI * 2);
    c.fillStyle = p.border;
    c.fill();
  }

  /** Geometric pattern: a grid of eight-point stars, with a big one in the middle. */
  function patternStar(c, p) {
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const x = 62 + col * 86 + (row % 2) * 43;
        if (x > UW - 50 || Math.hypot(x - UW / 2, 355 + row * 66 - 490) < 62) continue;
        star(c, x, 355 + row * 66, 22, 8, 0.62, p.soft, p.border);
      }
    }
    star(c, UW / 2, 490, 50, 8, 0.6, p.deep, p.border);
    star(c, UW / 2, 490, 24, 8, 0.6, p.soft, null);
  }

  /** One six-petal flower with a centre. */
  function flower(c, p, x, y, r) {
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      c.beginPath();
      c.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, r * 0.28, a, 0, 7);
      c.fillStyle = p.soft;
      c.fill();
      c.strokeStyle = p.border;
      c.lineWidth = 1.2;
      c.stroke();
    }
    c.beginPath();
    c.arc(x, y, r * 0.26, 0, Math.PI * 2);
    c.fillStyle = p.border;
    c.fill();
  }

  /** Floral pattern: a vine up the middle with flowers and leaves. */
  function patternFloral(c, p) {
    c.strokeStyle = p.soft;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(UW / 2, 585);
    c.bezierCurveTo(UW / 2 - 70, 520, UW / 2 + 70, 450, UW / 2, 340);
    c.stroke();
    [
      [UW / 2, 345, 24],
      [UW / 2 - 78, 430, 30],
      [UW / 2 + 78, 505, 30],
      [UW / 2 - 70, 560, 22],
      [UW / 2 + 70, 400, 22],
    ].forEach((f) => flower(c, p, f[0], f[1], f[2]));
    [100, 280].forEach((x) => star(c, x, 580, 12, 6, 0.5, p.soft, null));
  }

  /** Stripes: bands across the lower field. */
  function patternStripes(c, p) {
    for (let i = 0; i < 9; i += 1) {
      c.fillStyle = i % 2 ? p.deep : p.soft;
      c.fillRect(BAND + 9, 330 + i * 28, UW - (BAND + 9) * 2, 14);
    }
  }

  /** A crescent moon. */
  function crescent(c, x, y, r, colour, bg) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = colour;
    c.fill();
    c.beginPath();
    c.arc(x + r * 0.42, y - r * 0.1, r * 0.82, 0, Math.PI * 2);
    c.fillStyle = bg;
    c.fill();
  }

  /** Kids' pattern: bright stars and moons, always in the same places. */
  function patternKids(c, p) {
    const spots = [
      [80, 360, 20],
      [190, 345, 14],
      [300, 372, 22],
      [135, 430, 16],
      [250, 440, 20],
      [70, 500, 14],
      [190, 505, 24],
      [310, 520, 14],
      [120, 570, 20],
      [260, 580, 16],
    ];
    spots.forEach((s, i) => star(c, s[0], s[1], s[2], 5, 0.45, KIDS_COLOURS[i % 6], "#ffffff"));
    crescent(c, 72, 440, 17, "#fff3b0", p.field);
    crescent(c, 312, 450, 17, "#fff3b0", p.field);
  }

  const PATTERN_PAINT = {
    star: patternStar,
    floral: patternFloral,
    stripes: patternStripes,
    kids: patternKids,
  };

  /**
   * Draw a mat spec onto a canvas of any size with the 384:630 shape. The design is scaled to fit.
   * `c` is a 2D context; (w, h) its canvas size.
   */
  function paint(c, w, h, spec) {
    const p = palette(spec);
    c.save();
    c.scale(w / UW, h / UH);
    frame(c, p);
    c.save();
    c.beginPath();
    c.rect(BAND, BAND, UW - BAND * 2, UH - BAND * 2);
    c.clip();
    if (PATTERN_PAINT[spec.pattern]) PATTERN_PAINT[spec.pattern](c, p);
    arch(c, p, spec);
    c.restore();
    c.restore();
  }

  F.PrayerMatPaint = { paint, palette, UW, UH };
})((window.KQ = window.KQ || {}));
