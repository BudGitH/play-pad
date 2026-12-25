/* Kampung Quest — the station pictures of the art atlas (KQ.WorldParts.EnvArt): readers, screens, maps and signs of the
   MRT set. Drawn, generic and unbranded. The three stations are the game's own (LAYOUT.centre.mrt). */
(function (KQ) {
  "use strict";
  const A = KQ.WorldParts.EnvArt;
  const { fill, round, words, poly, line, disc } = A.kit;
  const STOPS = ["KAMPUNG", "TOWN CENTRE", "GELAM BAY"];

  /** The contactless reader: a dark glass pad with card and wave marks. */
  function tapPad(g, w, h) {
    fill(g, "#10161b", 0, 0, w, h);
    round(g, "#17313c", 6, 6, w - 12, h - 12, 12);
    round(g, "#e9f4f7", w * 0.2, h * 0.42, w * 0.34, h * 0.3, 5);
    fill(g, "#2a86a0", w * 0.2, h * 0.5, w * 0.34, h * 0.06);
    [0, 1, 2].forEach((k) => {
      g.strokeStyle = "#7fe3b4";
      g.lineWidth = 5;
      g.beginPath();
      g.arc(w * 0.6, h * 0.56, 12 + k * 12, -0.8, 0.8);
      g.stroke();
    });
    words(g, "TAP CARD", w / 2, h * 0.2, w * 0.8, h * 0.18, "#ffffff", 800);
  }

  /** The prayer hall as seen through the open door of a mosque: lamplight, the mihrab, rows on the green carpet. */
  function hallView(g, w, h) {
    const floor = h * 0.62;
    const wall = g.createLinearGradient(0, 0, 0, floor);
    wall.addColorStop(0, "#8a5f2e");
    wall.addColorStop(0.45, "#f0c474");
    wall.addColorStop(1, "#d99f52");
    fill(g, wall, 0, 0, w, floor);
    fill(g, "#2f7466", 0, floor - h * 0.11, w, h * 0.11); // the tiled dado
    fill(g, "#e2b75a", 0, floor - h * 0.125, w, h * 0.015);
    const niche = (x, half, top, c) => {
      disc(g, c, x, top + half, half, half * 1.25);
      fill(g, c, x - half, top + half, half * 2, floor - top - half);
    };
    niche(w / 2, w * 0.17, h * 0.27, "#d9b25c");
    niche(w / 2, w * 0.135, h * 0.3, "#1f5f55");
    [0.13, 0.87].forEach((k) => niche(w * k, w * 0.075, h * 0.3, "#b98240"));
    fill(g, "#1f7a4d", 0, floor, w, h - floor);
    [0.03, 0.09, 0.18, 0.3].forEach((k, i) =>
      fill(g, "#8e2f2c", 0, floor + h * k, w, h * (0.006 + i * 0.004)),
    );
    [-0.9, -0.35, 0, 0.35, 0.9].forEach(
      (k) =>
      line(g, "#d8b24e", 1.2, [[w * (0.5 + k * 0.4), floor], [w * (0.5 + k * 1.1), h]]), // prettier-ignore
    );
    line(g, "#5a3a1a", 1.5, [[w / 2, 0], [w / 2, h * 0.1]]); // prettier-ignore
    fill(g, "#e2b75a", w * 0.3, h * 0.1, w * 0.4, h * 0.012);
    [0.32, 0.44, 0.56, 0.68].forEach((k) => disc(g, "#fff6da", w * k, h * 0.125, w * 0.028));
  }

  /** The lit arrow (go) or cross (no entry) on a gate's nose. */
  const lamp = (go) => (g, w, h) => {
    fill(g, "#0f1417", 0, 0, w, h);
    const c = go ? "#3fe08c" : "#ff5a4a";
    if (go)
      poly(g, c, [
        [w * 0.5, h * 0.14],
        [w * 0.84, h * 0.52],
        [w * 0.63, h * 0.52],
        [w * 0.63, h * 0.86],
        [w * 0.37, h * 0.86],
        [w * 0.37, h * 0.52],
        [w * 0.16, h * 0.52],
      ]);
    else
      [
        [0.2, 0.8],
        [0.8, 0.2],
      ].forEach(([a, b]) =>
        line(g, c, w * 0.16, [
          [w * a, h * 0.2],
          [w * b, h * 0.8],
        ]),
      );
  };

  /** The accessible-aisle floor mark: a wheelchair symbol in white on blue. */
  function access(g, w, h) {
    round(g, "#1f5fa8", 0, 0, w, h, 14);
    disc(g, "#fff", w * 0.45, h * 0.18, w * 0.08);
    line(g, "#fff", w * 0.07, [
      [w * 0.45, h * 0.3],
      [w * 0.47, h * 0.55],
      [w * 0.68, h * 0.55],
      [w * 0.78, h * 0.78],
      [w * 0.86, h * 0.75],
    ]);
    line(g, "#fff", w * 0.06, [
      [w * 0.46, h * 0.4],
      [w * 0.65, h * 0.4],
    ]);
    g.beginPath();
    g.arc(w * 0.48, h * 0.63, w * 0.21, -0.1, Math.PI * 1.25);
    g.lineWidth = w * 0.06;
    g.stroke();
  }

  /** The ticket machine's touch screen: the line and big price buttons. */
  function ticketUi(g, w, h) {
    fill(g, "#eaf3f6", 0, 0, w, h);
    fill(g, "#1f6f7c", 0, 0, w, h * 0.17);
    words(g, "Where are you going?", w / 2, h * 0.09, w * 0.9, h * 0.1, "#fff", 800);
    lineMap(g, w * 0.08, h * 0.36, w * 0.84, h * 0.055);
    ["$2", "$5", "$10", "$20"].forEach((t, i) => {
      const x = w * (0.05 + i * 0.235);
      round(g, i === 2 ? "#f2a33a" : "#2a86a0", x, h * 0.62, w * 0.205, h * 0.26, 10);
      words(g, t, x + w * 0.1, h * 0.75, w * 0.18, h * 0.15, "#fff", 900);
    });
  }

  /** The line as a coloured bar with its named stops. */
  function lineMap(g, x, y, w, px) {
    line(g, "#2f9e5b", px * 1.1, [
      [x, y],
      [x + w, y],
    ]);
    STOPS.forEach((s, i) => {
      const cx = x + (w * i) / (STOPS.length - 1);
      disc(g, "#1d2a33", cx, y, px * 1.25);
      disc(g, "#ffffff", cx, y, px * 0.8);
      words(
        g,
        s,
        Math.min(x + w - px * 2, Math.max(x + px * 2, cx)),
        y + px * 3,
        w * 0.36,
        px * 1.7,
        "#1d2a33",
        800,
      );
    });
  }

  /** The kiosk's round-cornered screen. */
  function kioskUi(g, w, h) {
    round(g, "#0f5f6c", 0, 0, w, h, 26);
    round(g, "#eefafb", w * 0.06, h * 0.2, w * 0.88, h * 0.74, 18);
    words(g, "Top up", w / 2, h * 0.11, w * 0.8, h * 0.12, "#fff", 900);
    ["#2a86a0", "#58b27a", "#f2a33a", "#d9584a"].forEach((c, i) =>
      round(
        g,
        c,
        w * (0.12 + (i % 2) * 0.4),
        h * (0.28 + Math.floor(i / 2) * 0.32),
        w * 0.36,
        h * 0.27,
        14,
      ),
    );
  }

  /** "Passenger service" on black, with an i mark. */
  function service(g, w, h) {
    fill(g, "#1b1f23", 0, 0, w, h);
    round(g, "#f2c230", w * 0.03, h * 0.18, h * 0.64, h * 0.64, 8);
    words(g, "i", w * 0.03 + h * 0.32, h * 0.52, h, h * 0.55, "#1b1f23", 900);
    words(g, "Passenger service", w * 0.15, h * 0.4, w * 0.8, h * 0.44, "#fff", 800, "left");
    words(g, "Pusat Perkhidmatan", w * 0.15, h * 0.78, w * 0.8, h * 0.26, "#d7dde2", 600, "left");
  }

  /** The entrance pillar: a front-view train in a rounded square and the letters MRT. */
  function totem(g, w, h) {
    fill(g, "#1f5fa8", 0, 0, w, h);
    fill(g, "#174a85", 0, h * 0.62, w, h * 0.38);
    round(g, "#ffffff", w * 0.18, h * 0.08, w * 0.64, h * 0.46, 34);
    round(g, "#1f5fa8", w * 0.29, h * 0.15, w * 0.42, h * 0.15, 12);
    [0.33, 0.67].forEach((x) => disc(g, "#f2c230", w * x, h * 0.4, w * 0.055));
    line(g, "#ffffff", w * 0.05, [
      [w * 0.3, h * 0.6],
      [w * 0.2, h * 0.665],
    ]);
    line(g, "#ffffff", w * 0.05, [
      [w * 0.7, h * 0.6],
      [w * 0.8, h * 0.665],
    ]);
    words(g, "MRT", w / 2, h * 0.82, w * 0.86, h * 0.24, "#ffffff", 900);
  }

  /** The framed line map. */
  function routeMap(g, w, h) {
    fill(g, "#f7f6f0", 0, 0, w, h);
    fill(g, "#1f5fa8", 0, 0, w, h * 0.15);
    words(g, "MRT line map", w / 2, h * 0.08, w * 0.9, h * 0.1, "#fff", 900);
    lineMap(g, w * 0.12, h * 0.42, w * 0.76, h * 0.05);
    line(g, "#d9584a", h * 0.012, [
      [w * 0.5, h * 0.42],
      [w * 0.5, h * 0.3],
      [w * 0.8, h * 0.24],
    ]);
    words(g, "Bus 21 at every stop", w / 2, h * 0.76, w * 0.8, h * 0.065, "#47525b", 700);
    words(
      g,
      "Wait behind the line · Tunggu di sini",
      w / 2,
      h * 0.88,
      w * 0.8,
      h * 0.055,
      "#8a6a1a",
      700,
    );
  }

  /** The street map: blocks, parks and water in soft colours with a red "you are here". */
  function areaMap(g, w, h) {
    fill(g, "#f3efe2", 0, 0, w, h);
    fill(g, "#a9d3ea", w * 0.78, h * 0.5, w * 0.22, h * 0.5);
    fill(g, "#bfe0a4", w * 0.06, h * 0.56, w * 0.2, h * 0.3);
    fill(g, "#bfe0a4", w * 0.6, h * 0.62, w * 0.12, h * 0.2);
    [0.3, 0.56, 0.8].forEach((x) => fill(g, "#ffffff", w * x - 5, h * 0.14, 12, h));
    fill(g, "#ffffff", 0, h * 0.46, w, 16);
    for (let i = 0; i < 16; i += 1)
      round(
        g,
        ["#e7cdb0", "#d9c2e0", "#f1d58e", "#cfd8df"][i % 4],
        w * (0.05 + (i % 8) * 0.118),
        h * (i < 8 ? 0.22 : 0.33),
        w * 0.075,
        h * 0.08,
        4,
      );
    disc(g, "#d9352b", w * 0.52, h * 0.4, w * 0.022);
    fill(g, "#2f7d4f", 0, 0, w, h * 0.13);
    words(g, "Around this station", w / 2, h * 0.07, w * 0.9, h * 0.085, "#fff", 900);
  }

  /** A stack of coloured leaflets. */
  function leaflet(g, w, h) {
    ["#d9584a", "#f2c230", "#2a86a0"].forEach((c, i) => fill(g, c, (w * i) / 3, 0, w / 3 - 3, h));
    [0, 1, 2].forEach((i) => fill(g, "#ffffffcc", (w * i) / 3 + 6, h * 0.55, w / 3 - 15, h * 0.3));
  }

  /** The "do not lean" door label. */
  function doorLabel(g, w, h) {
    round(g, "#f2c230", 0, 0, w, h, 8);
    poly(g, "#1d2a33", [
      [w * 0.5, h * 0.1],
      [w * 0.88, h * 0.62],
      [w * 0.12, h * 0.62],
    ]);
    words(g, "!", w / 2, h * 0.44, w * 0.4, h * 0.34, "#f2c230", 900);
    words(g, "JAGA", w / 2, h * 0.82, w * 0.8, h * 0.2, "#1d2a33", 900);
  }

  /** The lift sign: two arrows. */
  function liftSign(g, w, h) {
    fill(g, "#1b1f23", 0, 0, w, h);
    poly(g, "#ffffff", [
      [w * 0.14, h * 0.7],
      [w * 0.22, h * 0.3],
      [w * 0.3, h * 0.7],
    ]);
    poly(g, "#ffffff", [
      [w * 0.36, h * 0.3],
      [w * 0.52, h * 0.3],
      [w * 0.44, h * 0.7],
    ]);
    words(g, "Lift", w * 0.76, h * 0.53, w * 0.38, h * 0.6, "#fff", 800);
  }

  A.add({
    tap_pad: [128, 128, tapPad],
    gate_go: [64, 64, lamp(true)],
    gate_stop: [64, 64, lamp(false)],
    access: [128, 128, access],
    ticket_ui: [288, 176, ticketUi],
    ticket_top: [
      288,
      56,
      (g, w, h) => (
        fill(g, "#1f6f7c", 0, 0, w, h),
        words(g, "Tickets · Top up", w / 2, h * 0.54, w * 0.9, h * 0.62, "#fff", 800)
      ),
    ],
    kiosk_ui: [160, 160, kioskUi],
    service: [512, 64, service],
    leaflet: [96, 64, leaflet],
    door_label: [48, 72, doorLabel],
    totem: [160, 344, totem],
    route_map: [320, 264, routeMap],
    area_map: [320, 264, areaMap],
    lift: [160, 46, liftSign],
    mosque_hall_view: [152, 200, hallView],
  });
})((window.KQ = window.KQ || {}));
