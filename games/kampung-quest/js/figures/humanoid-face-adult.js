// Kampung Quest — humanoid faces, part 3: the grown-up (and kid) neighbour face. Less chibi than the
// heroes' sheet: smaller almond eyes with an iris, a highlight, a lid line (lashes for women), natural
// tapered brows, a nose with a soft bridge shadow, soft lips and a gently shaded jaw. Same drawing
// units as humanoid-face.js (mm on the head surface, x across, y up from the chin, head 190 tall).
// Used for specs whose `proportion` is "adult" or "kid"; Dani and Iqbal keep their own sheet.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const HEAD_H = 190;
  const INK = "#2b1a12";
  const IRIS = "#3a2014";
  const Y = (y) => HEAD_H - y;

  /** Eye geometry of a face: centre x, centre y, half width, half height (kids: a little bigger). */
  function geo(kid) {
    return kid ? { x: 35, y: 84, w: 15, h: 10, k: 0.78 } : { x: 33, y: 90, w: 12.5, h: 8, k: 0.64 };
  }
  F.adultEyeGeo = geo;

  /** The almond outline of an open eye (s = +1 for the figure's left). `open` scales the lid height. */
  function almond(c, e, s, open) {
    const x = s * e.x;
    const inner = [x - s * e.w, Y(e.y - 1.5)];
    const outer = [x + s * e.w, Y(e.y + 2.5)];
    c.beginPath();
    c.moveTo(inner[0], inner[1]);
    c.quadraticCurveTo(x - s * 2, Y(e.y + 2.5 + e.h * 1.7 * open), outer[0], outer[1]);
    c.quadraticCurveTo(x + s * 2, Y(e.y - e.h * 1.0 * open - 2), inner[0], inner[1]);
    c.closePath();
  }

  /** The upper lid line: a thick dark edge with a small flick past the outer corner. */
  function lidLine(c, e, s, open, lash) {
    const x = s * e.x;
    c.beginPath();
    c.moveTo(x - s * (e.w + 1), Y(e.y - 1.5));
    c.quadraticCurveTo(x - s * 2, Y(e.y + 2.5 + e.h * 1.7 * open), x + s * e.w, Y(e.y + 2.5));
    c.lineTo(x + s * (e.w + (lash ? 7 : 4)), Y(e.y + (lash ? 8 : 5.5)));
    c.strokeStyle = INK;
    c.lineWidth = lash ? 3 : 2.4;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
  }

  /** Lashes: three short flicks along the outer half of the upper lid (women). */
  function lashes(c, e, s) {
    [0.45, 0.65, 0.85].forEach((t, i) => {
      const px = s * (e.x - e.w + 2 * e.w * t);
      const py = e.y + 2.5 + e.h * 1.2 * Math.sin(Math.PI * t) + 1;
      c.beginPath();
      c.moveTo(px, Y(py));
      c.lineTo(px + s * (3 + i), Y(py + 5.5));
      c.strokeStyle = INK;
      c.lineWidth = 2.6;
      c.lineCap = "round";
      c.stroke();
    });
  }

  /** An open eye: white, iris, pupil, two highlights, lid crease, lid line. */
  function openEye(c, e, s, f, open) {
    const o = open === undefined ? 1 : open;
    c.save();
    almond(c, e, s, o);
    c.fillStyle = "#fbf8f2";
    c.fill();
    c.clip();
    const ix = s * e.x;
    const iy = e.y + 1;
    const g = c.createRadialGradient(ix, Y(iy - 3), 1, ix, Y(iy), 11 * e.k);
    g.addColorStop(0, "#6b3d22");
    g.addColorStop(1, IRIS);
    c.beginPath();
    c.arc(ix, Y(iy), 10.5 * e.k, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.beginPath();
    c.arc(ix, Y(iy), 5.2 * e.k, 0, Math.PI * 2);
    c.fillStyle = "#120a07";
    c.fill();
    c.beginPath();
    c.arc(ix - 2.2 * e.k, Y(iy + 3 * e.k), 2.2 * e.k, 0, Math.PI * 2);
    c.fillStyle = "#ffffff";
    c.fill();
    c.beginPath();
    c.arc(ix + 2.6 * e.k, Y(iy - 2.6 * e.k), 0.9 * e.k, 0, Math.PI * 2);
    c.fillStyle = "rgba(255,255,255,0.8)";
    c.fill();
    c.restore();
    lidLine(c, e, s, o, f.lashes);
    if (f.lashes) lashes(c, e, s);
    crease(c, e, s, o);
  }

  /** The soft crease above the lid and a faint lower lid. */
  function crease(c, e, s, open) {
    const x = s * e.x;
    c.beginPath();
    c.moveTo(x - s * (e.w - 3), Y(e.y + 9 + e.h * 0.9 * open));
    c.quadraticCurveTo(x, Y(e.y + 12 + e.h * 1.9 * open), x + s * (e.w - 1), Y(e.y + 8));
    c.strokeStyle = "rgba(110,62,40,0.4)";
    c.lineWidth = 1.8;
    c.lineCap = "round";
    c.stroke();
    c.beginPath();
    c.moveTo(x - s * (e.w - 4), Y(e.y - 3.5));
    c.quadraticCurveTo(x, Y(e.y - e.h * open - 3), x + s * (e.w - 2), Y(e.y - 0.5));
    c.strokeStyle = "rgba(110,62,40,0.3)";
    c.lineWidth = 1.6;
    c.stroke();
  }

  /** A closed eye: a soft downward lid line (blink) or a happy upward arc (laugh). */
  function closedEye(c, e, s, f, happy) {
    const x = s * e.x;
    c.beginPath();
    c.moveTo(x - s * e.w, Y(e.y));
    if (happy) c.quadraticCurveTo(x, Y(e.y + 17), x + s * e.w, Y(e.y));
    else c.quadraticCurveTo(x, Y(e.y - 8), x + s * e.w, Y(e.y + 1));
    c.strokeStyle = INK;
    c.lineWidth = f.lashes ? 3 : 2.6;
    c.lineCap = "round";
    c.stroke();
    if (f.lashes && !happy) lashes(c, Object.assign({}, e, { y: e.y - 7 }), s);
  }

  /** A natural brow: a tapered arch from the inner end to a thin outer tail. */
  function brow(c, e, s, f, lift, tilt) {
    const x = s * (e.x + 1);
    const by = e.y + 19 + lift;
    const t = f.thickBrows ? 3.4 : 2.1;
    c.beginPath();
    c.moveTo(x - s * 15, Y(by - 1 + tilt));
    c.quadraticCurveTo(x - s * 3, Y(by + 6 + t), x + s * 16, Y(by - 5 - tilt * 0.4));
    c.quadraticCurveTo(x, Y(by + 4), x - s * 15, Y(by - 1 - t + tilt));
    c.closePath();
    c.fillStyle = f.browColour || INK;
    c.fill();
  }

  /** Nose: a soft bridge shadow, nostril wings, a lit tip and a shadow underneath. */
  function nose(c, e) {
    [-1, 1].forEach((s) => {
      c.beginPath();
      c.moveTo(s * 8, Y(e.y - 4));
      c.quadraticCurveTo(s * 11, Y(e.y - 20), s * 11.5, Y(66));
      c.strokeStyle = "rgba(140,84,56,0.2)";
      c.lineWidth = 5;
      c.lineCap = "round";
      c.stroke();
      c.beginPath();
      c.arc(
        s * 8.5,
        Y(58.5),
        4.2,
        Math.PI * (s > 0 ? 0.1 : 0.9),
        Math.PI * (s > 0 ? 0.95 : 0.05),
        s < 0,
      );
      c.strokeStyle = "rgba(120,66,42,0.55)";
      c.lineWidth = 2.2;
      c.stroke();
    });
    const g = c.createRadialGradient(0, Y(64), 0.5, 0, Y(64), 7);
    g.addColorStop(0, "rgba(255,238,214,0.55)");
    g.addColorStop(1, "rgba(255,238,214,0)");
    c.fillStyle = g;
    c.fillRect(-8, Y(64) - 8, 16, 16);
    c.beginPath();
    c.ellipse(0, Y(55), 9, 2.6, 0, 0, Math.PI * 2);
    c.fillStyle = "rgba(120,70,46,0.25)";
    c.fill();
  }

  /** A soft jaw: the face edge and the chin are shaded a little, so the head reads round and warm. */
  function jaw(c) {
    const g = c.createRadialGradient(0, Y(98), 60, 0, Y(98), 122);
    g.addColorStop(0, "rgba(120,70,44,0)");
    g.addColorStop(1, "rgba(120,70,44,0.12)");
    c.fillStyle = g;
    c.fillRect(-110, 0, 220, HEAD_H);
  }

  /** Gentle cheek blush. */
  function blush(c, k) {
    [-1, 1].forEach((s) => {
      const g = c.createRadialGradient(s * 68, Y(52), 1, s * 68, Y(52), 24);
      g.addColorStop(0, "rgba(226,118,104," + 0.26 * k + ")");
      g.addColorStop(1, "rgba(226,118,104,0)");
      c.fillStyle = g;
      c.fillRect(s * 68 - 26, Y(52) - 26, 52, 52);
    });
  }

  /** Lips: a soft upper and lower lip (women: a natural rose; men: skin deepened), corners lifted by `up`. */
  function lips(c, f, up, width) {
    const w = width || 20;
    const hex = f.lashes ? "rgba(196,92,104,0.92)" : "rgba(150,84,64,0.6)";
    c.beginPath();
    c.moveTo(-w, Y(40 + up));
    c.quadraticCurveTo(-w * 0.45, Y(47), 0, Y(45));
    c.quadraticCurveTo(w * 0.45, Y(47), w, Y(40 + up));
    c.quadraticCurveTo(0, Y(37.5), -w, Y(40 + up));
    c.fillStyle = hex;
    c.fill();
    c.beginPath();
    c.moveTo(-w * 0.85, Y(39.6 + up * 0.8));
    c.quadraticCurveTo(0, Y(28 - up * 0.3), w * 0.85, Y(39.6 + up * 0.8));
    c.quadraticCurveTo(0, Y(36.6), -w * 0.85, Y(39.6 + up * 0.8));
    c.fillStyle = f.lashes ? "rgba(206,104,116,0.95)" : "rgba(160,92,70,0.55)";
    c.fill();
    c.beginPath();
    c.moveTo(-w, Y(40 + up));
    c.quadraticCurveTo(0, Y(36.5 - up * 0.5), w, Y(40 + up));
    c.strokeStyle = "rgba(100,40,34,0.75)";
    c.lineWidth = 2;
    c.lineCap = "round";
    c.stroke();
  }

  /** A broad open smile: lips parted over a row of teeth. */
  function grin(c, f, depth) {
    c.beginPath();
    c.moveTo(-26, Y(43));
    c.quadraticCurveTo(0, Y(41), 26, Y(43));
    c.quadraticCurveTo(22, Y(43 - depth), 0, Y(43 - depth * 1.05));
    c.quadraticCurveTo(-22, Y(43 - depth), -26, Y(43));
    c.closePath();
    c.fillStyle = "#5e211c";
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = "#fffaf0";
    c.fillRect(-26, Y(43), 52, 7);
    c.beginPath();
    c.ellipse(0, Y(43 - depth + 2), 12, 4.5, 0, 0, Math.PI * 2);
    c.fillStyle = "#d9665f";
    c.fill();
    c.restore();
    c.strokeStyle = f.lashes ? "rgba(190,86,98,0.95)" : "rgba(120,60,48,0.8)";
    c.lineWidth = 3;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-27, Y(43));
    c.quadraticCurveTo(0, Y(40), 27, Y(43));
    c.stroke();
  }

  /** The face-wide pieces under the features: jaw shading, blush and the nose. */
  F.adultFaceBase = function (c, f, kid) {
    jaw(c);
    blush(c, f.blush ? 1.9 : kid ? 1.3 : 1);
    nose(c, geo(kid));
  };

  /** The resting mouth of a neighbour by `spec.face.mouth`. */
  function restMouth(c, f) {
    if (f.mouth === "grin") grin(c, f, 17);
    else if (f.mouth === "calm") lips(c, f, 0.5, 17);
    else lips(c, f, 3.5, 20);
  }

  const FACES = {
    happy(c, e, f) {
      [-1, 1].forEach((s) => {
        openEye(c, e, s, f);
        brow(c, e, s, f, 0, 0);
      });
      restMouth(c, f);
    },
    blink(c, e, f) {
      [-1, 1].forEach((s) => {
        closedEye(c, e, s, f, false);
        brow(c, e, s, f, -1, 0);
      });
      restMouth(c, f);
    },
    laugh(c, e, f) {
      [-1, 1].forEach((s) => {
        closedEye(c, e, s, f, true);
        brow(c, e, s, f, 4, 1);
      });
      grin(c, f, 20);
    },
    surprised(c, e, f) {
      [-1, 1].forEach((s) => {
        openEye(c, e, s, f, 1.25);
        brow(c, e, s, f, 8, 2);
      });
      c.beginPath();
      c.ellipse(0, Y(40), 8, 10, 0, 0, Math.PI * 2);
      c.fillStyle = "#5e211c";
      c.fill();
    },
    wink(c, e, f) {
      openEye(c, e, -1, f);
      closedEye(c, e, 1, f, true);
      brow(c, e, -1, f, 0, 0);
      brow(c, e, 1, f, -2, -2);
      grin(c, f, 14);
    },
    sad(c, e, f) {
      [-1, 1].forEach((s) => {
        openEye(c, e, s, f);
        brow(c, e, s, f, 2, 5);
      });
      lips(c, f, -3, 16);
    },
  };

  /** Paint one expression's eyes, brows and mouth. */
  F.adultFaceExpression = function (c, name, f, kid) {
    (FACES[name] || FACES.happy)(c, geo(kid), f);
  };
})((window.KQ = window.KQ || {}));
