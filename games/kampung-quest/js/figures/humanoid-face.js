// Kampung Quest — humanoid faces. The face is painted into the head's face region of the human atlas
// (512 x 256 px wrapped over the front half of the head). Drawing units are head-surface
// millimetres: x across (0 = centre of the face, + = the figure's left), y up from the chin. Large
// dark-brown eyes with white highlights, thick arched brows, a small nose and a wide smile; five
// expressions (happy, laugh, surprised, wink, sad) swap by repainting just this region
// (F.setExpression), never by rebuilding geometry.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  /** Face region in the human atlas (px). */
  const REGION = [0, 256, 512, 256];
  const HEAD_H = 190;
  const EYE_X = 50;
  const EYE_Y = 80;
  const BROW_Y = 124;
  const INK = "#2b1a12";
  const EYE = "#34190d";
  const MOUTH = "#6a241e";
  /** The five faces, in the order of the reference sheet. */
  F.EXPRESSIONS = ["happy", "laugh", "surprised", "wink", "sad"];

  /** What the face being painted asks for (spec.face of a neighbour: brow colour, thick brows ...). */
  let style = { brow: INK, width: 4 };

  /** Canvas y of a height above the chin (mm). */
  const Y = (y) => HEAD_H - y;

  /** Fill an ellipse centred at (x, y up) with radii in mm. */
  function ell(c, x, y, rx, ry, fill) {
    c.beginPath();
    c.ellipse(x, Y(y), rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  }

  /** A round open eye: a white of the eye, a big dark-brown iris and two catch-lights. */
  function openEye(c, x, big) {
    const k = big ? 1.12 : 1;
    ell(c, x, EYE_Y, 24 * k, 28 * k, "#fbf8f2");
    ell(c, x, EYE_Y - 0.5, 21 * k, 26 * k, EYE);
    ell(c, x, EYE_Y - 9, 17 * k, 11 * k, "rgba(120,68,34,0.55)");
    ell(c, x - 6.5, EYE_Y + 9.5, 7.5 * k, 8 * k, "#ffffff");
    ell(c, x + 6.5, EYE_Y - 9, 3.4 * k, 3.5 * k, "rgba(255,255,255,0.85)");
    c.beginPath();
    c.ellipse(x, Y(EYE_Y), 24 * k, 28 * k, 0, 1.08 * Math.PI, 1.92 * Math.PI);
    c.strokeStyle = INK;
    c.lineWidth = 4.4;
    c.lineCap = "round";
    c.stroke();
  }

  /** A happy closed eye: an upward arc. */
  function closedEye(c, x, lift) {
    c.beginPath();
    c.moveTo(x - 21, Y(EYE_Y - 2));
    c.quadraticCurveTo(x, Y(EYE_Y + 20 + (lift || 0)), x + 21, Y(EYE_Y - 2));
    c.strokeStyle = INK;
    c.lineWidth = 5.5;
    c.lineCap = "round";
    c.stroke();
  }

  /** A thick arched brow from the inner end to the outer end (tilt raises the inner end). */
  function brow(c, s, lift, tilt) {
    const x = s * EYE_X;
    const yi = BROW_Y + lift + tilt;
    const yo = BROW_Y + lift - 3 - tilt * 0.5;
    c.beginPath();
    c.moveTo(x - s * 26, Y(yi - 1));
    c.quadraticCurveTo(x, Y(BROW_Y + lift + 15), x + s * 26, Y(yo));
    c.quadraticCurveTo(x, Y(BROW_Y + lift + 3), x - s * 26, Y(yi - 1));
    c.closePath();
    c.fillStyle = style.brow;
    c.fill();
    c.strokeStyle = style.brow;
    c.lineWidth = style.width;
    c.lineJoin = "round";
    c.stroke();
  }

  /** The small nose: a soft arc and a highlight. */
  function nose(c) {
    c.beginPath();
    c.moveTo(-6, Y(66));
    c.quadraticCurveTo(0, Y(60), 6, Y(66));
    c.strokeStyle = "rgba(150,88,56,0.6)";
    c.lineWidth = 2.4;
    c.lineCap = "round";
    c.stroke();
    ell(c, 0, 72, 3.2, 2.4, "rgba(255,236,210,0.55)");
  }

  /** Soft rosy cheeks. */
  function cheeks(c, k) {
    [-1, 1].forEach((s) => {
      const g = c.createRadialGradient(s * 74, Y(48), 1, s * 74, Y(48), 20);
      g.addColorStop(0, "rgba(232,120,100," + 0.3 * (k || 1) + ")");
      g.addColorStop(1, "rgba(232,120,100,0)");
      c.fillStyle = g;
      c.fillRect(s * 74 - 22, Y(48) - 22, 44, 44);
    });
  }

  /** An open mouth: a wide D with a row of teeth along the top and a tongue. */
  function openMouth(c, w, depth, skew) {
    c.beginPath();
    c.moveTo(-w, Y(50 + skew));
    c.quadraticCurveTo(0, Y(48), w, Y(50 - skew));
    c.quadraticCurveTo(w * 0.7, Y(50 - depth), 0, Y(50 - depth * 1.08));
    c.quadraticCurveTo(-w * 0.7, Y(50 - depth), -w, Y(50 + skew));
    c.closePath();
    c.fillStyle = MOUTH;
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = "#fffaf0";
    c.fillRect(-w, Y(50 + 2 + skew), w * 2, 9);
    ell(c, 0, 50 - depth + 3, w * 0.5, 5.5, "#e2736d");
    c.restore();
    c.beginPath();
    c.moveTo(-w, Y(50 + skew));
    c.quadraticCurveTo(0, Y(48), w, Y(50 - skew));
    c.strokeStyle = "#5a2018";
    c.lineWidth = 2.2;
    c.stroke();
  }

  /** A closed little smile (the wink's smirk) or a frown (sad). */
  function lineMouth(c, w, up, tilt) {
    c.beginPath();
    c.moveTo(-w, Y(40 + tilt));
    c.quadraticCurveTo(0, Y(40 + up), w, Y(40 - tilt));
    c.strokeStyle = "#7a2f26";
    c.lineWidth = 3.2;
    c.lineCap = "round";
    c.stroke();
  }

  /** The resting mouth of a neighbour: a wide grin (open), a closed smile or a calm little curve. */
  function restMouth(c, kind) {
    if (kind === "smile") lineMouth(c, 27, -15, 0);
    else if (kind === "calm") lineMouth(c, 17, -6, 0);
    else openMouth(c, 42, 27, 0);
  }

  /** The five expressions: what each draws (eyes, brows, mouth). */
  const FACES = {
    happy(c) {
      openEye(c, -EYE_X);
      openEye(c, EYE_X);
      brow(c, -1, 0, 0);
      brow(c, 1, 0, 0);
      restMouth(c, style.mouth);
    },
    laugh(c) {
      closedEye(c, -EYE_X, 0);
      closedEye(c, EYE_X, 0);
      brow(c, -1, 5, 1);
      brow(c, 1, 5, 1);
      openMouth(c, 44, 31, 0);
    },
    surprised(c) {
      openEye(c, -EYE_X, true);
      openEye(c, EYE_X, true);
      brow(c, -1, 11, 2);
      brow(c, 1, 11, 2);
      ell(c, 0, 42, 9.5, 13, MOUTH);
      ell(c, 0, 37, 5.5, 3.6, "#e2736d");
    },
    wink(c) {
      openEye(c, -EYE_X);
      closedEye(c, EYE_X, -2);
      brow(c, -1, 1, 0);
      brow(c, 1, -4, -3);
      openMouth(c, 30, 15, 2);
    },
    sad(c) {
      openEye(c, -EYE_X);
      openEye(c, EYE_X);
      brow(c, -1, 3, 7);
      brow(c, 1, 3, 7);
      lineMouth(c, 13, 8, 0);
    },
  };

  /**
   * Paint one expression of a humanoid spec into its atlas context (clears just the face region).
   * @param {CanvasRenderingContext2D} ctx the atlas context
   * @param {object} spec the cast spec (skin colour)
   * @param {string} name one of F.EXPRESSIONS
   */
  F.drawHumanFace = function (ctx, spec, name) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(REGION[0], REGION[1], REGION[2], REGION[3]);
    ctx.clip();
    ctx.fillStyle = spec.skin;
    ctx.fillRect(REGION[0], REGION[1], REGION[2], REGION[3]);
    ctx.translate(REGION[0] + REGION[2] / 2, REGION[1]);
    ctx.scale(REGION[2] / 210, REGION[3] / HEAD_H);
    const f = spec.face || {};
    const grown = spec.proportion === "adult" || spec.proportion === "kid";
    style = { brow: f.browColour || INK, width: f.thickBrows ? 9 : 4, mouth: f.mouth };
    if (grown) {
      const kid = spec.proportion === "kid";
      F.adultFaceBase(ctx, f, kid);
      F.drawHumanFaceBeard(ctx, f);
      F.adultFaceExpression(ctx, name, f, kid);
      F.drawHumanFaceExtras(ctx, f, kid ? "kid" : "adult");
    } else {
      cheeks(ctx, f.blush ? 1.9 : 1);
      nose(ctx);
      F.drawHumanFaceBeard(ctx, f);
      (FACES[name] || FACES.happy)(ctx);
      F.drawHumanFaceExtras(ctx, f);
    }
    ctx.restore();
  };
})((window.KQ = window.KQ || {}));
