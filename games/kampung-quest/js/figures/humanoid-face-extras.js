// Kampung Quest — humanoid faces, part 2: what makes a neighbour themselves. The hero faces are plain;
// the cast adds lashes, round glasses, wrinkles, a moustache, a beard and freckles from `spec.face`
// (the same flags the toy faces use). Same drawing units as humanoid-face.js: mm on the head surface,
// x across (0 = centre, + = the figure's left), y up from the chin (the head is 190 tall).
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const HEAD_H = 190;
  const EYE_X = 50;
  const EYE_Y = 80;
  const INK = "#2b1a12";
  const Y = (y) => HEAD_H - y;

  /** Stroke a smooth line through [x, y] points. */
  function line(c, pts, hex, w) {
    c.beginPath();
    c.moveTo(pts[0][0], Y(pts[0][1]));
    for (let i = 1; i < pts.length; i += 1) c.lineTo(pts[i][0], Y(pts[i][1]));
    c.strokeStyle = hex;
    c.lineWidth = w;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
  }

  /** Three little lashes flicked up and out from the outer corner of each eye. */
  function lashes(c) {
    [-1, 1].forEach((s) => {
      [0, 1, 2].forEach((k) => {
        const a = 0.55 + k * 0.4;
        const x0 = s * (EYE_X + 24 * Math.cos(a));
        const y0 = EYE_Y + 28 * Math.sin(a);
        line(
          c,
          [
            [x0, y0],
            [x0 + s * (7 - k * 1.5), y0 + 7 + k * 0.5],
          ],
          INK,
          4.2,
        );
      });
    });
  }

  /** Round glasses with a bridge and arms, in the frame colour. */
  function glasses(c, hex, g) {
    const e = g || { x: EYE_X, y: EYE_Y, rx: 33, ry: 35, br: 6 };
    c.strokeStyle = hex || "#3a3a44";
    c.lineWidth = 4.2;
    [-1, 1].forEach((s) => {
      c.beginPath();
      c.ellipse(s * e.x, Y(e.y), e.rx, e.ry, 0, 0, Math.PI * 2);
      c.fillStyle = "rgba(255,255,255,0.14)";
      c.fill();
      c.stroke();
    });
    c.beginPath();
    c.moveTo(-(e.x - e.rx), Y(e.y + 6));
    c.quadraticCurveTo(0, Y(e.y + 14), e.x - e.rx, Y(e.y + 6));
    c.stroke();
    [-1, 1].forEach((s) =>
      line(
        c,
        [
          [s * (e.x + e.rx), e.y + 4],
          [s * (e.x + e.rx + 21), e.y + 8],
        ],
        hex || "#3a3a44",
        3.4,
      ),
    );
  }

  /** Crow's feet at the eyes and two smile lines either side of the nose. */
  function wrinkles(c, adult) {
    const ex = adult ? 63 : 80;
    const ey = adult ? 90 : EYE_Y;
    const ink = "rgba(96,58,36,0.5)";
    [-1, 1].forEach((s) => {
      [-7, 0, 7].forEach((o) =>
        line(
          c,
          [
            [s * ex, ey + o],
            [s * (ex + 13), ey + o * 1.7],
          ],
          ink,
          2.2,
        ),
      );
      line(
        c,
        [
          [s * 24, 68],
          [s * 40, 54],
          [s * 46, 38],
        ],
        ink,
        2.4,
      );
    });
  }

  /** A moustache over the lip in the hair colour. */
  function moustache(c, hex) {
    c.beginPath();
    c.moveTo(0, Y(58));
    c.quadraticCurveTo(20, Y(64), 38, Y(51));
    c.quadraticCurveTo(24, Y(49), 0, Y(52.5));
    c.quadraticCurveTo(-24, Y(49), -38, Y(51));
    c.quadraticCurveTo(-20, Y(64), 0, Y(58));
    c.fillStyle = hex;
    c.fill();
  }

  /** A neat beard along the jaw and chin that leaves the mouth clear (the window is the skin showing). */
  function beard(c, hex) {
    const out = [
      [-98, 106],
      [-102, 58],
      [-84, 16],
      [-48, 0],
      [0, -4],
      [48, 0],
      [84, 16],
      [102, 58],
      [98, 106],
    ];
    const win = [
      [72, 98],
      [62, 62],
      [52, 40],
      [28, 30],
      [0, 28],
      [-28, 30],
      [-52, 40],
      [-62, 62],
      [-72, 98],
    ];
    c.beginPath();
    out.forEach((p, i) => (i ? c.lineTo(p[0], Y(p[1])) : c.moveTo(p[0], Y(p[1]))));
    win.forEach((p, i) => (i ? c.lineTo(p[0], Y(p[1])) : c.moveTo(p[0], Y(p[1]))));
    c.closePath();
    c.fillStyle = hex;
    c.fill("evenodd");
  }

  /** A few freckles over the nose and cheeks. */
  function freckles(c) {
    c.fillStyle = "rgba(150,84,52,0.65)";
    [
      [-66, 58],
      [-74, 52],
      [-60, 50],
      [-70, 44],
      [66, 58],
      [74, 52],
      [60, 50],
      [70, 44],
      [-8, 66],
      [8, 66],
    ].forEach((p) => {
      c.beginPath();
      c.arc(p[0], Y(p[1]), 2.4, 0, Math.PI * 2);
      c.fill();
    });
  }

  /** Drawn before the expression: the beard (the mouth is painted over its clear window). */
  F.drawHumanFaceBeard = function (c, f) {
    if (f.beard) beard(c, f.hairColour || "#2a1c14");
  };

  /** Drawn after the expression: lashes, wrinkles, freckles, moustache and glasses. */
  F.drawHumanFaceExtras = function (c, f, grown) {
    if (f.lashes && !grown) lashes(c);
    if (f.wrinkles) wrinkles(c, Boolean(grown));
    if (f.freckles) freckles(c);
    if (f.moustache) moustache(c, f.hairColour || "#2a1c14");
    if (f.glasses) glasses(c, f.glassesColour, grown ? F.adultGlassesGeo(grown === "kid") : null);
  };
  /** Round glasses sized for the smaller grown-up eyes. */
  F.adultGlassesGeo = function (kid) {
    const e = F.adultEyeGeo(kid);
    return { x: e.x, y: e.y + 1, rx: e.w + 9, ry: e.h + 11, br: 6 };
  };
})((window.KQ = window.KQ || {}));
