/* Kampung Quest — Ta'if on the radar and the full map (G.MinimapTaif), PLAY-036: the valley in the west, lawns, roses,
   the miqat stop, the buildings and the cable car station, drawn from the plan (world/layout-taif.js). The streets and
   the colliders are drawn by map-base.js. */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});

  /** [x0, z0, x1, z1, colour] of the flat places; the buildings come after. */
  const AREAS = [
    [1064, -86, 1122, -46, "#c98a9a"], // rose terraces
    [1102, -38, 1122, -12, "#e0b0bc"], // flower market
    [1188, -84, 1236, -38, "#9dbf7e"], // palace garden
    [1186, 12, 1234, 46, "#9dbf7e"], // garden and playground
    [1064, 48, 1122, 82, "#e6d3b0"], // miqat stop
    [1068, 22, 1120, 32, "#efe2c2"], // souq lane
    [1168, 18, 1182, 37, "#7fb58a"], // prayer court
    [1176, 58, 1202, 80, "#c9ab7c"], // horse yard
    [1208, 58, 1236, 80, "#c9ab7c"], // camel yard
  ];
  const BUILDINGS = [
    [1151, -69, 1177, -47, "#fbf6ea"], // Shubra palace
    [1152, -27, 1172, -12, "#ead9b4"], // mansion
    [1066, -38, 1098, -14, "#b58a5a"], // rose-water house
    [1068, 13, 1119, 22, "#cbb08a"], // souq houses
    [1068, 32, 1119, 41, "#cbb08a"],
    [1153, 18, 1167, 36, "#e8e2d2"], // mosque
    [1144, 60, 1170, 69, "#cbb08a"], // homes
    [1089, 64, 1097, 72, "#fbf6ea"], // miqat pavilion
    [1036, -19, 1048, -9, "#c0392b"], // cable station
  ];

  /** Paint Ta'if in world units onto a context already set to world space. */
  function paint(ctx) {
    ctx.fillStyle = "#b9a585"; // the valley, far below the ledge
    ctx.fillRect(960, -140, 68, 280);
    AREAS.concat(BUILDINGS).forEach(([x0, z0, x1, z1, colour]) => {
      ctx.fillStyle = colour;
      ctx.fillRect(x0, z0, x1 - x0, z1 - z0);
    });
    ctx.strokeStyle = "#4a4f56";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(1036, -14);
    ctx.lineTo(1000, -14);
    ctx.stroke();
  }

  G.MinimapTaif = { paint };
})((window.KQ = window.KQ || {}));
