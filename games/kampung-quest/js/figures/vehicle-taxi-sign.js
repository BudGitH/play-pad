/* ============================================================================
 * FILE: vehicle-taxi-sign.js
 * PURPOSE: Kampung Quest: the taxi's roof sign (F.VehicleTaxiSign): a lit cream box reading "TAXI" both ways. No
 *          operator's name. It shines with the vehicle's own "sign" lamp (vehicle-mats.js) when the head lamps are on.
 * BUSINESS CONTEXT: PLAY-032 (the taxi is a plain coloured Seal with this sign); first drawn for the realism pass.
 * DEPENDENCIES: KQ.Figures.VehicleParts, VehicleMats, Geo; THREE.
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicle-models.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const P = () => F.VehicleParts;
  /** Strokes of "TAXI": [x, y, width, height, tilt] in a letter's own frame (metres). */
  const LETTERS = [
    [
      [0, 0.04, 0.075, 0.016, 0],
      [0, 0, 0.016, 0.095, 0],
    ],
    [
      [-0.019, 0, 0.015, 0.1, -0.36],
      [0.019, 0, 0.015, 0.1, 0.36],
      [0, -0.012, 0.04, 0.013, 0],
    ],
    [
      [0, 0, 0.015, 0.105, 0.6],
      [0, 0, 0.015, 0.105, -0.6],
    ],
    [[0, 0, 0.016, 0.095, 0]],
  ];
  let made = null;

  /** The word in dark strokes on a face of the sign (dir 1 front, -1 back). */
  function word(z, dir) {
    return LETTERS.flatMap(function (strokes, i) {
      const cx = dir * (i - 1.5) * 0.1;
      return strokes.map(function (st) {
        const g = P().paint(new THREE.BoxGeometry(st[2], st[3], 0.008), "#1b1c20");
        return F.Geo.place(g, [cx + dir * st[0], st[1], z], [0, 0, dir * st[4]]);
      });
    });
  }

  /** The sign's geometry (shared), standing on y 0. */
  function geometry() {
    if (made) return made;
    const parts = [
      P().tag(P().block(0.5, 0.15, 0.2, [0, 0, 0], "#fff1b0"), F.VehicleMats.CLS.sign),
    ];
    parts.push(...word(0.102, 1), ...word(-0.102, -1));
    parts.push(P().block(0.42, 0.04, 0.16, [0, -0.09, 0], "#111215"));
    made = F.Geo.merge(parts).translate(0, 0.11, 0);
    return made;
  }

  F.VehicleTaxiSign = { geometry };
})((window.KQ = window.KQ || {}));
