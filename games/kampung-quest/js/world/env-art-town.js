/* Kampung Quest — the street pictures of the art atlas (KQ.WorldParts.EnvArt): the bus stop's flag and route panel, and
   the wall paintings of Gelam Bay's mural lane (a bumboat at sunset, wau kites, a batik garden, a kampung house).
   All drawn for the game, generic and unbranded. */
(function (KQ) {
  "use strict";
  const A = KQ.WorldParts.EnvArt;
  const { fill, round, words, poly, line, disc } = A.kit;

  /** The bus stop flag: a front-view bus over the service number. */
  function busFlag(g, w, h) {
    fill(g, "#1f6fae", 0, 0, w, h);
    round(g, "#ffffff", w * 0.16, h * 0.07, w * 0.68, h * 0.4, 16);
    round(g, "#1f6fae", w * 0.25, h * 0.13, w * 0.5, h * 0.17, 6);
    [0.31, 0.69].forEach((x) => disc(g, "#f2c230", w * x, h * 0.38, w * 0.06));
    [0.27, 0.63].forEach((x) => fill(g, "#ffffff", w * x, h * 0.47, w * 0.1, h * 0.04));
    round(g, "#f4f6f6", w * 0.08, h * 0.56, w * 0.84, h * 0.38, 8);
    words(g, "21", w / 2, h * 0.7, w * 0.7, h * 0.22, "#1d2a33", 900);
    words(g, "Bus stop", w / 2, h * 0.87, w * 0.76, h * 0.09, "#1f6fae", 800);
  }

  /** The shelter's lit panel: route 21 as a line of stops, a small street map and a poster. */
  function busMap(g, w, h) {
    fill(g, "#f7f6f0", 0, 0, w, h);
    fill(g, "#1f6fae", 0, 0, w, h * 0.17);
    words(g, "Bus 21", w * 0.04, h * 0.095, w * 0.4, h * 0.12, "#fff", 900, "left");
    const stops = ["Kampung", "Hawker", "Mall", "Bazaar", "Town"];
    line(g, "#2f9e5b", h * 0.03, [
      [w * 0.07, h * 0.34],
      [w * 0.56, h * 0.34],
    ]);
    stops.forEach((s, i) => {
      const x = w * (0.07 + i * 0.1225);
      disc(g, "#1d2a33", x, h * 0.34, h * 0.035);
      disc(g, "#fff", x, h * 0.34, h * 0.02);
      words(g, s, x, h * (i % 2 ? 0.46 : 0.24), w * 0.12, h * 0.06, "#1d2a33", 700);
    });
    fill(g, "#e9e3d2", w * 0.04, h * 0.55, w * 0.54, h * 0.39);
    [0.12, 0.3, 0.46].forEach((x) => fill(g, "#fff", w * x, h * 0.55, w * 0.015, h * 0.39));
    fill(g, "#fff", w * 0.04, h * 0.72, w * 0.54, h * 0.03);
    fill(g, "#a9d08a", w * 0.33, h * 0.78, w * 0.11, h * 0.13);
    disc(g, "#d9352b", w * 0.24, h * 0.735, h * 0.028);
    poster(g, w * 0.64, h * 0.22, w * 0.32, h * 0.72);
  }

  /** The poster on the panel: the bay's skyline at dusk. */
  function poster(g, x, y, w, h) {
    fill(g, "#f7c98a", x, y, w, h);
    fill(g, "#ef9a6a", x, y + h * 0.35, w, h * 0.3);
    disc(g, "#fff2c4", x + w * 0.7, y + h * 0.4, w * 0.12);
    fill(g, "#2f7f9e", x, y + h * 0.62, w, h * 0.38);
    [0.12, 0.26, 0.4].forEach((k) =>
      fill(g, "#6a4a6e", x + w * k, y + h * 0.36, w * 0.09, h * 0.27),
    );
    fill(g, "#6a4a6e", x + w * 0.08, y + h * 0.33, w * 0.46, h * 0.04);
    words(g, "Visit Gelam Bay", x + w / 2, y + h * 0.13, w * 0.9, h * 0.13, "#5a2f3a", 900);
    words(g, "3 stops by MRT", x + w / 2, y + h * 0.86, w * 0.8, h * 0.08, "#ffffff", 800);
  }

  /** A soft two-tone brush wash behind a mural. */
  function wash(g, w, h, top, low) {
    const k = g.createLinearGradient(0, 0, 0, h);
    k.addColorStop(0, top);
    k.addColorStop(1, low);
    fill(g, k, 0, 0, w, h);
  }

  /** Mural: a bumboat at sunset with its painted bow. */
  function muralBoat(g, w, h) {
    wash(g, w, h, "#f58a5a", "#ffd98a");
    disc(g, "#fff1bf", w * 0.7, h * 0.42, h * 0.17);
    for (let i = 0; i < 9; i += 1) {
      g.strokeStyle = i % 2 ? "#1f7f9e" : "#4fb3c4";
      g.lineWidth = h * 0.055;
      g.beginPath();
      for (let x = 0; x <= w; x += 12)
        g.lineTo(x, h * (0.66 + i * 0.045) + Math.sin(x * 0.035 + i * 1.7) * h * 0.012);
      g.stroke();
    }
    poly(g, "#7a3226", [
      [w * 0.12, h * 0.5],
      [w * 0.2, h * 0.7],
      [w * 0.56, h * 0.7],
      [w * 0.68, h * 0.44],
      [w * 0.6, h * 0.53],
      [w * 0.22, h * 0.55],
    ]);
    fill(g, "#2f8f83", w * 0.24, h * 0.36, w * 0.28, h * 0.05);
    [0.26, 0.37, 0.48].forEach((x) => fill(g, "#f7efdc", w * x, h * 0.4, w * 0.012, h * 0.15));
    disc(g, "#ffffff", w * 0.6, h * 0.57, h * 0.035);
    disc(g, "#1d2a33", w * 0.605, h * 0.57, h * 0.017);
  }

  /** One wau (moon kite) at (x, y) of size s. */
  function wau(g, x, y, s, a, b) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.25);
    poly(g, a, [
      [0, -s],
      [s * 0.95, -s * 0.15],
      [0, s * 0.18],
      [-s * 0.95, -s * 0.15],
    ]);
    g.fillStyle = b;
    g.beginPath();
    g.arc(0, s * 0.5, s * 0.52, 0, Math.PI);
    g.arc(0, s * 0.42, s * 0.44, Math.PI, 0, true);
    g.fill();
    for (let i = 0; i < 6; i += 1) {
      const t = (i * Math.PI) / 3;
      disc(g, "#fff3cf", Math.cos(t) * s * 0.17, -s * 0.3 + Math.sin(t) * s * 0.17, s * 0.085);
    }
    disc(g, b, 0, -s * 0.3, s * 0.1);
    g.restore();
  }

  /** Mural: three kites over rolling hills. */
  function muralKites(g, w, h) {
    wash(g, w, h, "#58b5d9", "#d5f0f2");
    [
      ["#7cc36a", 0.74, 0.07, 0.011],
      ["#3f9a5a", 0.84, 0.05, 0.017],
    ].forEach(([c, y, a, f]) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 10) g.lineTo(x, h * (y + Math.sin(x * f) * a));
      g.lineTo(w, h);
      g.fill();
    });
    wau(g, w * 0.24, h * 0.36, h * 0.24, "#e2483d", "#f2b53a");
    wau(g, w * 0.56, h * 0.27, h * 0.17, "#7b3f9e", "#ff9f6a");
    wau(g, w * 0.82, h * 0.42, h * 0.2, "#1a8c7a", "#ffd45a");
  }

  /** Mural: a batik garden of big petalled flowers and leaves. */
  function muralBatik(g, w, h) {
    fill(g, "#123f4f", 0, 0, w, h);
    const cols = ["#ff8f6a", "#ffd45a", "#e85a8a", "#6fd0c0", "#ffffff"];
    for (let i = 0; i < 14; i += 1) {
      const x = w * (0.06 + ((i * 0.618) % 1) * 0.9);
      const y = h * (0.12 + ((i * 0.377) % 1) * 0.78);
      const r = h * (0.08 + (i % 4) * 0.028);
      line(g, "#3fa58a", h * 0.014, [
        [x, y],
        [x + r * 1.6, y + r * 1.8],
      ]);
      for (let k = 0; k < 8; k += 1) {
        const t = (k * Math.PI) / 4;
        disc(g, cols[i % 5], x + Math.cos(t) * r * 0.72, y + Math.sin(t) * r * 0.72, r * 0.36);
      }
      disc(g, "#7a2f3a", x, y, r * 0.42);
      disc(g, "#ffd45a", x, y, r * 0.2);
    }
  }

  /** Mural: a wooden kampung house on stilts between coconut palms. */
  function muralHouse(g, w, h) {
    wash(g, w, h, "#ffe3a8", "#ffc7a0");
    fill(g, "#6fae5a", 0, h * 0.8, w, h * 0.2);
    [0.3, 0.42, 0.55, 0.68].forEach((x) =>
      fill(g, "#6a4326", w * x, h * 0.64, w * 0.014, h * 0.19),
    );
    fill(g, "#b8713f", w * 0.27, h * 0.44, w * 0.44, h * 0.22);
    poly(g, "#7a3226", [
      [w * 0.22, h * 0.46],
      [w * 0.34, h * 0.24],
      [w * 0.64, h * 0.24],
      [w * 0.76, h * 0.46],
    ]);
    [0.32, 0.44, 0.6].forEach((x) => fill(g, "#2f8f83", w * x, h * 0.49, w * 0.06, h * 0.12));
    [0.1, 0.88].forEach((x, i) => {
      line(g, "#8a5a34", w * 0.016, [
        [w * x, h * 0.84],
        [w * (x + (i ? -0.02 : 0.03)), h * 0.3],
      ]);
      for (let k = 0; k < 7; k += 1) {
        const t = Math.PI + (k * Math.PI) / 6;
        const cx = w * (x + (i ? -0.02 : 0.03));
        line(g, "#2f7d4f", h * 0.022, [
          [cx, h * 0.3],
          [cx + Math.cos(t) * h * 0.12, h * 0.27 + Math.sin(t) * h * 0.08],
          [cx + Math.cos(t) * h * 0.23, h * 0.34 + Math.sin(t) * h * 0.04],
        ]);
      }
    });
  }

  A.add({
    bus_flag: [96, 192, busFlag],
    bus_map: [448, 280, busMap],
    mural_boat: [448, 256, muralBoat],
    mural_kites: [448, 256, muralKites],
    mural_batik: [448, 256, muralBatik],
    mural_house: [448, 256, muralHouse],
  });
})((window.KQ = window.KQ || {}));
