/* ============================================================================
 * FILE: dress-more.js
 * PURPOSE: The second set of cloth patterns (stars, hearts, zigzag, diamonds, thin stripes, leaves) and the torso
 *          prints of the outfits in js/sim/wardrobe-more.js (blazer, baseball tee, kain pelikat shirt, explorer,
 *          firefighter, astronaut, dungarees, casual top, kaftan), painted on a 256 x 256 cell, y = 0 at the neck.
 * BUSINESS CONTEXT: features/kampung-quest-wardrobe-variety/requirements.md (AC-1, AC-3). Dani wears these prints; the
 *   pattern tiles of the wardrobe sheet are drawn with the same painters. Every drawing is our own.
 * DEPENDENCIES: F.printHelpers, F.TORSO_STYLES (prints.js), F.PATTERN_PAINT (dress-patterns.js). No THREE.
 * HOW TO TEST: npx playwright test tests/kampung-quest-wardrobe-variety.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const h = F.printHelpers;
  const SIZE = 256;
  const SEAM = "rgba(0,0,0,0.22)";

  /** Call draw(x, y, i) on a brick grid. */
  function bricks(step, draw) {
    for (let y = step * 0.4, r = 0; y < SIZE + step; y += step * 0.84, r += 1)
      for (let x = r % 2 ? step : step / 2, i = 0; x < SIZE + step; x += step, i += 1)
        draw(x, y, i + r);
  }

  /** Corner points of a five-pointed star. */
  function starPoints(x, y, r) {
    const out = [];
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const k = i % 2 ? r * 0.44 : r;
      out.push(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    return out;
  }
  /** Stars in rows. */
  const stars = (c, ink) => bricks(56, (x, y) => h.poly(c, starPoints(x, y, 14), ink));

  /** One heart with its point down. */
  function heart(c, x, y, r, ink) {
    c.beginPath();
    c.moveTo(x, y + r);
    c.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.8, y - r * 1.3, x, y - r * 0.4);
    c.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.7, y - r * 0.2, x, y + r);
    c.fillStyle = ink;
    c.fill();
  }
  /** Hearts in rows. */
  const hearts = (c, ink) => bricks(54, (x, y) => heart(c, x, y, 12, ink));

  /** Zigzag bands. */
  function zigzag(c, ink) {
    for (let y = 10; y < SIZE + 30; y += 38) {
      const line = [];
      for (let x = -16, i = 0; x <= SIZE + 16; x += 16, i += 1) line.push(x, y + (i % 2 ? 16 : 0));
      h.stroke(c, line, ink, 8);
    }
  }

  /** Rows of diamonds, tip to tip, with the cloth between them. */
  function argyle(c, ink) {
    c.save();
    c.globalAlpha = 0.75;
    for (let y = 0; y <= SIZE + 32; y += 64)
      for (let x = 0; x <= SIZE + 32; x += 52)
        h.poly(c, [x, y - 32, x + 26, y, x, y + 32, x - 26, y], ink);
    c.restore();
  }

  /** Thin upright lines. */
  function pinstripe(c, ink) {
    for (let x = 8; x < SIZE; x += 20) h.rect(c, x, 0, 3, SIZE, ink, 0);
  }

  /** Little sprigs of three leaves. */
  function leaves(c, ink) {
    bricks(58, function (x, y, i) {
      [-0.8, 0, 0.8].forEach(function (a) {
        const t = a + (i % 2 ? 0.5 : -0.5) - Math.PI / 2;
        const [dx, dy] = [Math.cos(t) * 22, Math.sin(t) * 22];
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + dx * 0.5 - dy * 0.35, y + dy * 0.5 + dx * 0.35, x + dx, y + dy);
        c.quadraticCurveTo(x + dx * 0.5 + dy * 0.35, y + dy * 0.5 - dx * 0.35, x, y);
        c.fillStyle = ink;
        c.fill();
      });
    });
  }

  Object.assign(F.PATTERN_PAINT, { stars, hearts, zigzag, argyle, pinstripe, leaves });

  // ---------- torso prints ----------
  const accent = (s) => (s.print && s.print.accent) || SEAM;
  /** The small of the back: one quiet seam. */
  const backSeam = (c) => h.stroke(c, [128, 40, 128, SIZE], "rgba(0,0,0,0.12)", 3);

  /** Blazer: a white shirt in the V, lapels, two buttons, a pocket square. */
  function blazer(c, s, front) {
    if (!front) return backSeam(c);
    h.poly(c, [82, 0, 174, 0, 128, 140], s.print.inner);
    h.stroke(c, [128, 26, 128, 132], "#d8d5ca", 3);
    [52, 80, 108].forEach((y) => h.dot(c, 128, y, 3.5, "#bdb9ad"));
    h.poly(c, [82, 0, 128, 140, 100, 112, 60, 40], accent(s));
    h.poly(c, [174, 0, 128, 140, 156, 112, 196, 40], accent(s));
    h.stroke(c, [128, 140, 128, SIZE], SEAM, 3);
    [158, 192].forEach((y) => h.dot(c, 136, y, 5.5, accent(s)));
    h.rect(c, 172, 92, 36, 6, accent(s), 2);
    h.poly(c, [178, 92, 188, 78, 196, 92], "#f6f5f0");
    [44, 164].forEach((x) => h.rect(c, x, 204, 48, 8, accent(s), 2));
  }

  /** Baseball tee: a coloured neck band and a star on the chest. */
  function raglan(c, s, front) {
    h.stroke(c, front ? [84, 0, 128, 28, 172, 0] : [84, 0, 128, 10, 172, 0], accent(s), 10);
    h.stroke(c, [0, 250, SIZE, 250], accent(s), 8);
    if (front) h.poly(c, starPoints(128, 122, 40), accent(s));
  }

  /** The shirt worn with a kain pelikat: a round neck, a short placket and a pocket. */
  function pelikat(c, s, front) {
    if (!front) return backSeam(c);
    h.stroke(c, [88, 0, 128, 24, 168, 0], accent(s), 7);
    h.stroke(c, [128, 24, 128, 112], accent(s), 5);
    [46, 70, 94].forEach((y) => h.dot(c, 128, y, 4, "#b7b09c"));
    h.rect(c, 164, 96, 42, 44, "rgba(0,0,0,0.07)", 5);
  }

  /** Explorer vest: open over a pale shirt, with four pockets. */
  function explorer(c, s, front) {
    if (!front) return h.stroke(c, [40, 70, 128, 84, 216, 70], accent(s), 5);
    h.poly(c, [92, 0, 164, 0, 146, SIZE, 110, SIZE], s.print.inner);
    h.stroke(c, [92, 0, 110, SIZE], accent(s), 7);
    h.stroke(c, [164, 0, 146, SIZE], accent(s), 7);
    [60, 90, 120].forEach((y) => h.dot(c, 128, y, 4, "#b8ab8c"));
    [
      [44, 84],
      [168, 84],
      [38, 172],
      [168, 172],
    ].forEach(function ([x, y]) {
      h.rect(c, x, y, 46, 50, "rgba(0,0,0,0.12)", 6);
      h.rect(c, x - 2, y, 50, 14, accent(s), 4);
    });
  }

  /** A silver band with a bright line above and below it. */
  function shiny(c, y, s) {
    h.rect(c, 0, y - 7, SIZE, 36, s.print.accent2, 0);
    h.rect(c, 0, y, SIZE, 22, s.print.accent, 0);
  }

  /** Firefighter's jacket: a storm flap with clips and two shiny bands. */
  function fire(c, s, front) {
    shiny(c, 110, s);
    shiny(c, 202, s);
    if (!front) return;
    h.rect(c, 110, 0, 36, SIZE, "rgba(0,0,0,0.2)", 0);
    [44, 86, 164].forEach((y) => h.rect(c, 116, y, 24, 10, s.print.accent, 3));
    h.stroke(c, [84, 0, 128, 22, 172, 0], "rgba(0,0,0,0.35)", 12);
  }

  /** Space suit: a neck ring, a control box and a ringed planet. */
  function space(c, s, front) {
    h.rect(c, 0, 0, SIZE, 20, "#c9ced6", 0);
    h.rect(c, 0, 20, SIZE, 7, accent(s), 0);
    h.rect(c, 0, 226, SIZE, 16, accent(s), 0);
    if (!front) return backSeam(c);
    h.rect(c, 78, 130, 100, 64, "#dfe3e8", 10);
    ["#d8403a", "#f2c230", "#3fa564"].forEach((hex, i) => h.dot(c, 100 + i * 28, 150, 9, hex));
    h.rect(c, 94, 170, 68, 12, "#33405e", 3);
    h.dot(c, 184, 78, 17, s.print.accent2);
    h.stroke(c, [156, 86, 184, 82, 212, 68], accent(s), 6);
  }

  /** Dungarees: the bib with a pocket, the straps and their buttons. */
  function dungarees(c, s, front) {
    const hex = accent(s);
    h.rect(c, 0, 186, SIZE, 70, hex, 0);
    if (!front) {
      h.stroke(c, [74, 0, 128, 96, 182, 0], hex, 20);
      return h.poly(c, [112, 80, 144, 80, 176, 190, 80, 190], hex);
    }
    h.rect(c, 66, 84, 124, 120, hex, 10);
    h.stroke(c, [76, 96, 66, 0], hex, 20);
    h.stroke(c, [180, 96, 190, 0], hex, 20);
    [80, 176].forEach((x) => h.dot(c, x, 100, 7, "#e2b13c"));
    h.rect(c, 98, 128, 60, 44, "rgba(0,0,0,0.18)", 6);
    h.stroke(c, [98, 134, 158, 134], "rgba(255,255,255,0.45)", 3);
  }

  /** A plain top with a neck band and a hem. */
  function casual(c, s, front) {
    h.stroke(c, front ? [84, 0, 128, 28, 172, 0] : [84, 0, 128, 10, 172, 0], accent(s), 9);
    h.stroke(c, [0, 250, SIZE, 250], accent(s), 8);
  }

  /** Kaftan: embroidery round the neck and down the front. */
  function kaftan(c, s, front) {
    const a = accent(s);
    h.stroke(c, front ? [80, 0, 128, 44, 176, 0] : [80, 0, 128, 14, 176, 0], a, 12);
    if (!front) return;
    h.rect(c, 114, 40, 28, 216, a, 0);
    for (let y = 56; y < SIZE; y += 24) h.dot(c, 128, y, 6, s.torso);
  }

  Object.assign(F.TORSO_STYLES, { blazer, raglan, pelikat, explorer, fire, space });
  Object.assign(F.TORSO_STYLES, { dungarees, casual, kaftan });
})((window.KQ = window.KQ || {}));
