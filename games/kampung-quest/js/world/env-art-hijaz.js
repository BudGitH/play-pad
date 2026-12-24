/* Kampung Quest — the drawn cards of the Hijaz quarter (PLAY-033): the turned-wood lattice of the old houses' bays, the
   diamond skylights of the railway station's roof and the steel lace of its front. Geometry only: no letters, no living
   things. Slots join the art atlas (env-art.js); models name them (hijaz_set.py). */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const { fill, poly, line, disc } = P.EnvArt.kit;

  /** The lattice of a rawshan: amber light between crossed laths and turned beads, in a dark frame with a small arch. */
  function rawshan(g, w, h) {
    const warm = g.createLinearGradient(0, 0, 0, h);
    warm.addColorStop(0, "#c98a3e");
    warm.addColorStop(1, "#7d4f26");
    fill(g, warm, 0, 0, w, h);
    const s = w / 9;
    const wood = "#4b2f1d";
    for (let i = -Math.ceil(h / s); i <= 9 + Math.ceil(h / s); i += 1)
      [1, -1].forEach((k) =>
        line(g, wood, s * 0.34, [
          [i * s, 0],
          [i * s + k * h, h],
        ]),
      );
    for (let y = 0; y * s <= h * 2; y += 1)
      for (let x = 0; x <= 9; x += 1) disc(g, "#8a5a36", x * s, (y * s) / 1, s * 0.2);
    const f = s * 0.8;
    [
      [0, 0, w, f],
      [0, h - f, w, f],
      [0, 0, f, h],
      [w - f, 0, f, h],
      [0, h * 0.3, w, f * 0.7],
      [0, h * 0.66, w, f * 0.7],
      [w / 2 - f * 0.35, h * 0.3, f * 0.7, h * 0.36],
    ].forEach((r) => fill(g, "#6b4429", ...r));
    [0, 1, 2].forEach((i) => {
      const x = f + ((w - 2 * f) * (i + 0.5)) / 3; // three little arched lights over the lattice
      const r = ((w - 2 * f) / 3) * 0.36;
      disc(g, "#6b4429", x, h * 0.17, r * 1.3, h * 0.105);
      disc(g, "#e8b45c", x, h * 0.17, r, h * 0.08);
    });
  }

  /** One 1.5 m tile of the station's roof: bronze-green panels round a diamond skylight. */
  function skylight(g, w, h) {
    fill(g, "#3c4a46", 0, 0, w, h);
    const d = (k, c) =>
      poly(g, c, [
        [w / 2, h * (0.5 - k)],
        [w * (0.5 + k), h / 2],
        [w / 2, h * (0.5 + k)],
        [w * (0.5 - k), h / 2],
      ]);
    d(0.47, "#66756f");
    d(0.41, "#2b3734");
    d(0.33, "#d9ecf0");
    d(0.24, "#f5fbf8");
    const seam = "#2f3b38";
    line(g, seam, 1.4, [[0, 0], [w, 0], [w, h], [0, h], [0, 0]]); // prettier-ignore
  }

  /** The lace of the station's front: pale glass behind three sizes of steel diamonds. */
  function lace(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#bcd6dc");
    sky.addColorStop(1, "#8fb2ba");
    fill(g, sky, 0, 0, w, h);
    const n = 8;
    const s = w / n;
    const mesh = (step, lw, c) => {
      for (let i = -Math.ceil(h / step) - n; i * step < w + h; i += 1)
        [1, -1].forEach((k) =>
          line(g, c, lw, [
            [i * step, 0],
            [i * step + k * h * 0.7, h],
          ]),
        );
    };
    mesh(s / 2, 1.6, "#d7dfe0");
    mesh(s, 4.2, "#59686c");
    mesh(s * 2, 7, "#3d4b4f");
    fill(g, "#59686c", 0, h - 5, w, 5);
  }

  P.EnvArt.add({
    rawshan_wood: [72, 148, rawshan],
    rail_diamond: [72, 72, skylight],
    rail_lace: [360, 218, lace],
  });
})((window.KQ = window.KQ || {}));
