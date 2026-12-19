/* ============================================================================
 * FILE: dress-patterns.js
 * PURPOSE: Kampung Quest - cloth patterns painted onto the hero's torso print (stripes, batik, songket
 *          trim, flowers, check, polka dots) and the extra print styles of the new outfits (school
 *          tie, hoodie, kebaya, pinafore). F.paintPattern(ctx, spec, front) is called by the toy and the
 *          humanoid atlas between the base colour and the outfit's print, so collars and buttons stay on top.
 * BUSINESS CONTEXT: owner request "add variety when changing clothes": patterns are chosen per outfit
 *   in the tailor's sheet (spec.pattern, spec.patternInk come from KQ.Sim.Wardrobe).
 * DEPENDENCIES: F.printHelpers (prints.js), F.TORSO_STYLES. Drawing only: no THREE, no assets.
 * HOW TO TEST: npx playwright test tests/kampung-quest-wardrobe.spec.mjs (the pattern tiles and the rig).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const h = F.printHelpers;
  const SIZE = 256;

  /** Vertical stripes. */
  function stripes(c, ink) {
    for (let x = 14; x < SIZE; x += 36) h.rect(c, x, 0, 14, SIZE, ink, 0);
  }

  /** Batik: rows of diamonds with a dot in the middle, in the pattern colour. */
  function batik(c, ink) {
    for (let y = 26; y < SIZE; y += 52) {
      for (let x = 16; x < SIZE + 40; x += 52) {
        const dx = (y / 52) % 2 ? 26 : 0;
        const px = x + dx;
        h.stroke(c, [px, y, px + 15, y + 15, px, y + 30, px - 15, y + 15, px, y], ink, 4);
        h.dot(c, px, y + 15, 4.5, ink);
        h.dot(c, px + 26, y + 41, 2.5, ink);
      }
    }
  }

  /** Songket trim: gold bands with small diamonds at the hem, the chest and the shoulders. */
  function songket(c, ink) {
    [236, 150, 40].forEach((y) => {
      h.rect(c, 0, y, SIZE, 10, ink, 0);
      for (let x = 12; x < SIZE; x += 24)
        h.poly(c, [x, y + 12, x + 7, y + 19, x, y + 26, x - 7, y + 19], ink);
    });
    h.rect(c, 0, 224, SIZE, 4, ink, 0);
  }

  /** Little flowers scattered over the cloth. */
  function floral(c, ink) {
    const spots = [
      30, 36, 120, 30, 210, 40, 70, 96, 170, 100, 24, 160, 120, 150, 220, 168, 60, 220, 160, 226,
    ];
    for (let i = 0; i < spots.length; i += 2) {
      for (let k = 0; k < 5; k += 1) {
        const a = (k / 5) * Math.PI * 2;
        h.dot(c, spots[i] + Math.cos(a) * 8, spots[i + 1] + Math.sin(a) * 8, 6, ink);
      }
      h.dot(c, spots[i], spots[i + 1], 4, "#fff4cf");
    }
  }

  /** Gingham check: wide soft bands each way (they cross darker). */
  function check(c, ink) {
    c.save();
    c.globalAlpha = 0.45;
    for (let p = 8; p < SIZE; p += 48) {
      h.rect(c, p, 0, 24, SIZE, ink, 0);
      h.rect(c, 0, p, SIZE, 24, ink, 0);
    }
    c.restore();
  }

  /** Polka dots in rows, every other row shifted. */
  function polka(c, ink) {
    for (let y = 20, r = 0; y < SIZE + 20; y += 38, r += 1)
      for (let x = r % 2 ? 40 : 14; x < SIZE + 20; x += 52) h.dot(c, x, y, 9, ink);
  }

  const PAINT = { stripes, batik, songket, floral, check, polka };
  F.PATTERN_PAINT = PAINT;

  /** Paint a spec's cloth pattern over the torso region (256 x 256, y = 0 at the neck). */
  F.paintPattern = function (c, spec, front) {
    const fn = spec && spec.pattern && PAINT[spec.pattern];
    if (fn) fn(c, spec.patternInk || "#ffffff", front);
  };

  /** School shirt print: a pointed collar, a tie in the accent colour, a pocket with a badge. */
  function school(c, s, front) {
    const a = (s.print && s.print.accent) || "#d8403a";
    if (!front) return h.stroke(c, [128, 60, 128, 256], "rgba(0,0,0,0.10)", 3);
    h.poly(c, [86, 0, 128, 54, 112, 66, 70, 8], "#ffffff");
    h.poly(c, [170, 0, 128, 54, 144, 66, 186, 8], "#ffffff");
    h.poly(c, [118, 50, 138, 50, 142, 76, 114, 76], a);
    h.poly(c, [114, 76, 142, 76, 150, 200, 128, 222, 106, 200], a);
    h.rect(c, 168, 96, 40, 44, "rgba(0,0,0,0.10)", 5);
    h.dot(c, 188, 112, 7, "#e2b13c");
  }

  /** Hoodie print: a hood band at the neck, drawstrings and a kangaroo pocket. */
  function hoodie(c, s, front) {
    const a = (s.print && s.print.accent) || "rgba(0,0,0,0.2)";
    if (!front) return h.stroke(c, [60, 0, 128, 44, 196, 0], a, 14);
    h.stroke(c, [60, 0, 128, 52, 196, 0], a, 16);
    h.stroke(c, [112, 50, 108, 130], "#f4f1e8", 4);
    h.stroke(c, [144, 50, 148, 130], "#f4f1e8", 4);
    h.dot(c, 108, 134, 5, "#f4f1e8");
    h.dot(c, 148, 134, 5, "#f4f1e8");
    h.poly(c, [40, 170, 216, 170, 232, 246, 24, 246], "rgba(0,0,0,0.14)");
    h.stroke(c, [40, 170, 216, 170], a, 4);
  }

  /** Kebaya print: a lace-edged V neckline, a brooch and a lacy hem. */
  function kebaya(c, s, front) {
    const a = (s.print && s.print.accent) || "#fbe3ec";
    h.stroke(c, [0, 244, SIZE, 244], a, 12);
    for (let x = 8; x < SIZE; x += 22) h.dot(c, x, 252, 7, a);
    if (!front) return;
    h.stroke(c, [74, 0, 128, 96, 182, 0], a, 14);
    for (let i = 0; i < 8; i += 1) h.dot(c, 82 + i * 7.5, 12 + i * 11, 5, a);
    for (let i = 0; i < 8; i += 1) h.dot(c, 174 - i * 7.5, 12 + i * 11, 5, a);
    h.dot(c, 128, 104, 8, "#e2b13c");
  }

  /** Pinafore print: a white blouse with a round collar under a bib in the pinafore colour. */
  function pinafore(c, s, front) {
    const col = (s.print && s.print.accent) || "#26335a";
    h.rect(c, 0, 0, SIZE, SIZE, "#f6f5f0", 0);
    if (!front) return h.rect(c, 40, 90, 176, 166, col, 8);
    h.rect(c, 56, 78, 144, 178, col, 8);
    h.stroke(c, [64, 78, 70, 0], col, 18);
    h.stroke(c, [192, 78, 186, 0], col, 18);
    h.stroke(c, [88, 0, 104, 30, 128, 36, 152, 30, 168, 0], "#ffffff", 12);
    h.dot(c, 128, 120, 6, "#f6f5f0");
    h.dot(c, 128, 150, 6, "#f6f5f0");
  }

  if (F.TORSO_STYLES) Object.assign(F.TORSO_STYLES, { school, hoodie, kebaya, pinafore });
})((window.KQ = window.KQ || {}));
