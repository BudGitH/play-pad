/* ============================================================================
 * FILE: villager-face.js
 * PURPOSE: Paints a villager's face (eyes, brows, mouth, cheeks, wrinkles) for each expression.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-4): ten people with their own
 *   features, and the same expressions as Dani (happy, laugh, surprised, wink, sad, blink).
 * HOW IT WORKS: everything is drawn in face units on a canvas whose origin is between the eyes: 1 = half the
 *   width of the head, x to the figure's left, y down. villager-paint.js sets that transform per build, so
 *   round eyes stay round on a wide or a narrow head. The nose is modelled, only its shade is painted.
 * DEPENDENCIES: canvas 2D only. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const TAU = Math.PI * 2;
  const INK = "#140906";
  const DARK = "#43100f";
  /** A calm default face; a person's `face` changes what is theirs. */
  const FACE = {
    eye: 0.2, // half width of an eye
    tall: 0.98, // its height for that width
    apart: 0.44, // from the middle to an eye's centre
    iris: "#5a2d14",
    lid: 0, // how far the upper lid is down (0..1)
    lash: 0, // outer lashes
    line: 0.036, // upper lash line
    brow: { w: 0.062, y: -0.36, arch: 0.07, tilt: 0, hex: "#1b120d", len: 0.2 },
    mouth: "smile",
    mouthY: 0.58,
    wide: 0.3,
    blush: 0.22,
    lip: "#a9523c",
    lines: 0, // wrinkles, 0..1
  };

  /** A soft stroke through three points. */
  function arc(c, p, width, hex) {
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.quadraticCurveTo(p[2], p[3], p[4], p[5]);
    c.lineWidth = width;
    c.lineCap = "round";
    c.strokeStyle = hex;
    c.stroke();
  }

  /** A filled oval. */
  function oval(c, x, y, rx, ry, hex) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fillStyle = hex;
    c.fill();
  }

  /** A soft round shade. */
  function glow(c, x, y, r, hex, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const [R, G, B] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    g.addColorStop(0, `rgba(${R},${G},${B},${a})`);
    g.addColorStop(1, `rgba(${R},${G},${B},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  /** The outline of an open eye: a full round below, a little flatter on top. */
  function eyeShape(c, s, f) {
    const [w, h] = [f.eye, f.eye * f.tall];
    const x = s * f.apart;
    const top = -h * (1 - f.lid * 0.9);
    c.beginPath();
    c.moveTo(x - w, h * 0.12);
    c.bezierCurveTo(x - w * 0.92, top * 1.24, x + w * 0.92, top * 1.24, x + w, h * 0.12);
    c.bezierCurveTo(x + w * 0.86, h * 1.22, x - w * 0.86, h * 1.22, x - w, h * 0.12);
    c.closePath();
  }

  /** The upper lash line, a little past the outer corner. */
  function lashLine(c, s, f) {
    const [w, h] = [f.eye, f.eye * f.tall];
    const x = s * f.apart;
    const top = -h * (1 - f.lid * 0.9);
    c.beginPath();
    c.moveTo(x - w * 1.03, h * 0.12);
    c.bezierCurveTo(x - w * 0.92, top * 1.27, x + w * 0.92, top * 1.27, x + w * 1.03, h * 0.12);
    c.lineWidth = f.line;
    c.lineCap = "round";
    c.strokeStyle = INK;
    c.stroke();
    for (let i = 0; i < f.lash; i += 1) {
      const y = -h * (0.18 + 0.3 * i);
      const at = x + s * w * (1.0 - 0.13 * i);
      arc(c, [at, y, at + s * 0.05, y - 0.02, at + s * 0.085, y - 0.065], 0.024, INK);
    }
  }

  /** One open eye with a big warm iris and two lights. */
  function openEye(c, s, f, wide) {
    const x = s * f.apart;
    const r = f.eye * (wide ? 0.6 : 0.7);
    const cx = x - s * f.eye * 0.08;
    const cy = f.eye * 0.06;
    c.save();
    eyeShape(c, s, f);
    c.fillStyle = "#fbfaf6";
    c.fill();
    c.clip();
    oval(c, cx, cy, r, r * 1.04, f.iris);
    glow(c, cx, cy + r * 0.55, r * 0.7, "#c98246", 0.55);
    oval(c, cx, cy, r * 0.62, r * 0.64, "#120704");
    oval(c, cx + r * 0.32, cy - r * 0.4, r * 0.24, r * 0.24, "#ffffff");
    oval(c, cx - r * 0.38, cy + r * 0.42, r * 0.11, r * 0.11, "#ffffff");
    const g = c.createLinearGradient(0, -f.eye * f.tall, 0, -f.eye * 0.2);
    g.addColorStop(0, "rgba(60,30,30,0.42)");
    g.addColorStop(1, "rgba(60,30,30,0)");
    c.fillStyle = g;
    c.fillRect(x - f.eye, -f.eye * 1.3, f.eye * 2, f.eye * 1.3);
    c.restore();
    lashLine(c, s, f);
  }

  /** A shut eye: lashes curved down (blink) or up (a laugh). */
  function shutEye(c, s, f, up) {
    const x = s * f.apart;
    const y = up ? f.eye * 0.35 : f.eye * 0.2;
    const bow = up ? -f.eye * 1.25 : f.eye * 0.8;
    arc(c, [x - f.eye, y, x, y + bow, x + f.eye, y], f.line * 1.25, INK);
  }

  /** The two brows: thick in the middle, thin at the outer end. */
  function brows(c, f, dy, turn) {
    const b = f.brow;
    [1, -1].forEach(function (s) {
      c.save();
      c.translate(s * (f.apart + 0.01), b.y + dy);
      c.scale(s, 1);
      c.rotate(b.tilt + turn);
      const [l, w, a] = [b.len, b.w, b.arch];
      c.beginPath();
      c.moveTo(-l, a * 0.5 + w * 0.5);
      c.quadraticCurveTo(-l * 1.12, a * 0.35 - w * 0.4, -l * 0.9, a * 0.2 - w * 0.55);
      c.quadraticCurveTo(l * 0.1, -a - w * 0.6, l * 1.05, a * 0.8);
      c.quadraticCurveTo(l * 0.1, -a + w * 0.75, -l, a * 0.5 + w * 0.5);
      c.closePath();
      c.fillStyle = b.hex;
      c.fill();
      c.restore();
    });
  }

  /** An open smile: dark inside, upper teeth, a tongue when wide open. */
  function openMouth(c, f, w, h, tongue) {
    const y = f.mouthY - 0.05;
    c.save();
    c.beginPath();
    c.moveTo(-w, y - 0.02);
    c.quadraticCurveTo(0, y + 0.07, w, y - 0.02);
    c.bezierCurveTo(w * 0.8, y + h, w * 0.35, y + h * 1.12, 0, y + h * 1.12);
    c.bezierCurveTo(-w * 0.35, y + h * 1.12, -w * 0.8, y + h, -w, y - 0.02);
    c.closePath();
    c.lineWidth = 0.045;
    c.lineJoin = "round";
    c.strokeStyle = f.lip;
    c.stroke();
    c.fillStyle = DARK;
    c.fill();
    c.clip();
    if (tongue) oval(c, 0, y + h * 1.12, w * 0.6, h * 0.42, "#d9665d");
    c.beginPath();
    c.moveTo(-w * 0.9, y - 0.05);
    c.quadraticCurveTo(0, y + 0.07, w * 0.9, y - 0.05);
    c.lineTo(w * 0.78, y + 0.045);
    c.quadraticCurveTo(0, y + 0.15, -w * 0.78, y + 0.045);
    c.closePath();
    c.fillStyle = "#fbfaf4";
    c.fill();
    c.restore();
  }

  /** The mouths by name. */
  const MOUTH = {
    smile(c, f) {
      openMouth(c, f, f.wide, 0.13, false);
      corners(c, f, f.wide);
    },
    grin: (c, f) => openMouth(c, f, f.wide * 1.1, 0.2, true),
    big: (c, f) => openMouth(c, f, f.wide * 1.15, 0.29, true),
    laugh: (c, f) => openMouth(c, f, f.wide * 1.25, 0.33, true),
    soft(c, f) {
      const [w, y] = [f.wide * 0.85, f.mouthY];
      arc(c, [-w, y - 0.03, 0, y + 0.1, w, y - 0.03], 0.036, "#7c3a2a");
      arc(c, [-w * 0.35, y + 0.1, 0, y + 0.13, w * 0.35, y + 0.1], 0.03, f.lip);
      corners(c, f, w);
    },
    smirk(c, f) {
      const [w, y] = [f.wide * 0.8, f.mouthY];
      arc(c, [-w, y + 0.015, w * 0.2, y + 0.075, w, y - 0.07], 0.038, "#7c3a2a");
      arc(c, [w * 0.98, y - 0.1, w * 1.1, y - 0.06, w * 1.02, y - 0.02], 0.022, "#8c4a35");
    },
    oh(c, f) {
      oval(c, 0, f.mouthY + 0.05, 0.115, 0.14, f.lip);
      oval(c, 0, f.mouthY + 0.05, 0.085, 0.11, DARK);
    },
    sad(c, f) {
      const [w, y] = [f.wide * 0.6, f.mouthY + 0.08];
      arc(c, [-w, y, 0, y - 0.12, w, y], 0.036, "#7c3a2a");
    },
  };

  /** The little creases at the ends of a smile. */
  function corners(c, f, w) {
    [1, -1].forEach((s) =>
      arc(
        c,
        [
          s * w * 0.97,
          f.mouthY - 0.115,
          s * w * 1.12,
          f.mouthY - 0.07,
          s * w * 1.04,
          f.mouthY - 0.02,
        ],
        0.02,
        "rgba(140,70,48,0.6)",
      ),
    );
  }

  /** Age: lines on the brow, at the eyes and beside the nose. */
  function wrinkles(c, f) {
    if (!f.lines) return;
    const hex = `rgba(120,62,38,${0.55 * f.lines})`;
    [-0.62, -0.74].forEach((y, i) =>
      arc(c, [-0.36 + i * 0.05, y, 0, y - 0.06, 0.36 - i * 0.05, y], 0.02, hex),
    );
    [1, -1].forEach(function (s) {
      const x = s * f.apart;
      arc(c, [x - 0.12, f.eye * 1.35, x, f.eye * 1.35 + 0.06, x + 0.12, f.eye * 1.3], 0.024, hex);
      [0, 1, 2].forEach((i) =>
        arc(
          c,
          [
            x + s * 0.23,
            -0.03 + i * 0.06,
            x + s * 0.28,
            -0.04 + i * 0.075,
            x + s * 0.33,
            -0.06 + i * 0.1,
          ],
          0.017,
          hex,
        ),
      );
      arc(c, [s * 0.19, 0.34, s * 0.4, 0.42, s * 0.43, 0.64], 0.026, hex);
    });
  }

  /** Three freckles on each cheek. */
  function freckles(c) {
    [1, -1].forEach((s) =>
      [
        [0.5, 0.33],
        [0.6, 0.38],
        [0.68, 0.31],
      ].forEach(([x, y]) => oval(c, s * x, y, 0.017, 0.015, "rgba(150,84,50,0.55)")),
    );
  }

  const both = (fn) => [1, -1].forEach(fn);
  const eyesOpen = (c, f, wide) => both((s) => openEye(c, s, f, wide));
  /** What each expression changes: eyes, brow lift and turn, mouth. */
  const LOOKS = {
    happy: (c, f) => (eyesOpen(c, f), brows(c, f, 0, 0), MOUTH[f.mouth](c, f)),
    blink: (c, f) => (
      both((s) => shutEye(c, s, f, false)), brows(c, f, 0.02, 0), MOUTH[f.mouth](c, f)
    ),
    laugh: (c, f) => (
      both((s) => shutEye(c, s, f, true)), brows(c, f, -0.05, 0), MOUTH.laugh(c, f)
    ),
    surprised: (c, f) => (
      eyesOpen(c, Object.assign({}, f, { lid: 0 }), true), brows(c, f, -0.1, 0), MOUTH.oh(c, f)
    ),
    sad: (c, f) => (eyesOpen(c, f), brows(c, f, -0.01, 0.28), MOUTH.sad(c, f)),
    wink(c, f) {
      openEye(c, -1, f);
      shutEye(c, 1, f, true);
      brows(c, f, -0.02, 0);
      MOUTH.grin(c, f);
    },
  };

  /**
   * Paint one face over plain skin.
   * @param {CanvasRenderingContext2D} c transformed to face units
   * @param {object} own what is this person's (keys of FACE)
   * @param {string} name the expression
   */
  F.villagerFace = function (c, own, name) {
    const f = Object.assign({}, FACE, own);
    f.brow = Object.assign({}, FACE.brow, own.brow);
    both((s) => glow(c, s * 0.62, 0.42, 0.3, "#e4574a", f.blush));
    glow(c, 0, f.nose + 0.1, 0.17, "#a04a30", 0.3);
    both((s) => glow(c, s * f.apart, 0, f.eye * 1.6, "#8a4128", 0.16));
    wrinkles(c, f);
    if (f.freckles) freckles(c);
    (LOOKS[name] || LOOKS.happy)(c, f);
  };
})((window.KQ = window.KQ || {}));
