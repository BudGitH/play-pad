// Kampung Quest — humanoid faces. The face is painted into the head's face region of the human atlas
// (512 x 256 px wrapped over the front half of the head). Drawing units are head-surface
// millimetres: x across (0 = centre of the face, + = the figure's left), y up from the chin. Small
// dark-brown almond eyes with one catch-light, thin arched brows, a small nose and a wide smile; five
// expressions (happy, laugh, surprised, wink, sad) swap by repainting just this region
// (F.setExpression), never by rebuilding geometry.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  /** Face region in the human atlas (px). */
  const REGION = [0, 256, 512, 256];
  const HEAD_H = 190;
  const EYE_X = 37;
  const EYE_Y = 80;
  const BROW_Y = 110;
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

  /** The small almond outline of an open eye (half width 16 mm x k; open eyes use k 1.2). */
  function almondPath(c, x, k, lift) {
    const w = 16 * k;
    const h = 14.5 * k;
    c.beginPath();
    c.moveTo(x - w, Y(EYE_Y - 1));
    c.quadraticCurveTo(x, Y(EYE_Y + h * 1.75 + lift), x + w, Y(EYE_Y + 1.5));
    c.quadraticCurveTo(x + 1, Y(EYE_Y - h * 1.15), x - w, Y(EYE_Y - 1));
    c.closePath();
  }

  /** A small open eye: a thin sliver of white, a dark-brown iris, one catch-light, a thin upper lash line. */
  function openEye(c, x, big) {
    const k = big ? 1.4 : 1.2; // 1.2: a touch bigger, closer to the reference sheet
    c.save();
    almondPath(c, x, k, 0);
    c.fillStyle = "#fbf8f2";
    c.fill();
    c.clip();
    ell(c, x, EYE_Y + 1, 12.2 * k, 13.6 * k, EYE);
    ell(c, x, EYE_Y - 4.5, 9 * k, 6 * k, "rgba(120,68,34,0.45)");
    ell(c, x + 3.8 * k, EYE_Y + 6 * k, 2.7 * k, 2.8 * k, "#ffffff");
    c.restore();
    c.beginPath();
    c.moveTo(x - 16 * k, Y(EYE_Y - 1));
    c.quadraticCurveTo(x, Y(EYE_Y + 25 * k), x + 16 * k, Y(EYE_Y + 1.5));
    c.lineTo(x + 18.5 * k, Y(EYE_Y + 3.5));
    c.strokeStyle = INK;
    c.lineWidth = 2.4;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
  }

  /** A happy closed eye: a small upward arc. */
  function closedEye(c, x, lift) {
    c.beginPath();
    c.moveTo(x - 19, Y(EYE_Y - 2));
    c.quadraticCurveTo(x, Y(EYE_Y + 16 + (lift || 0)), x + 19, Y(EYE_Y - 2));
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.lineCap = "round";
    c.stroke();
  }

  /** A thick arched brow from the inner end to the outer end (tilt raises the inner end). */
  function brow(c, s, lift, tilt) {
    const x = s * EYE_X;
    const yi = BROW_Y + lift + tilt;
    const yo = BROW_Y + lift - 3 - tilt * 0.5;
    c.beginPath();
    c.moveTo(x - s * 20, Y(yi - 1));
    c.quadraticCurveTo(x, Y(BROW_Y + lift + 10), x + s * 20, Y(yo));
    c.quadraticCurveTo(x, Y(BROW_Y + lift + 4), x - s * 20, Y(yi - 1));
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
    else openMouth(c, 35, 23, 0);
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
      openMouth(c, 36, 26, 0);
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
      openMouth(c, 26, 13, 2);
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
    style = { brow: f.browColour || INK, width: f.thickBrows ? 7 : 2.4, mouth: f.mouth };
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
