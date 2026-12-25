/* Kampung Quest — the plan of Ta'if (KQ.WorldParts.TAIF), PLAY-036: the third city of the Haramain world, a cool hill
   town in the mountains east of Makkah (x 1000..1240, z -90..90). Every x and z of the town is here; the buildings
   (holy-taif.js), the walk graph and stand spots (taif-nav.js), the cable car (holy-cable.js) and the map read it.
     west: the mountain edge, with the cable car station and the viewpoint on a ledge over the valley
     north of the road: rose terraces, the rose-water house and flower market, Shubra palace and its garden, the arched
       mansion and the fruit market
     south of the road: the old souq, the miqat stop, the mosque with its wudu place, a garden with a playground,
       the homes, the horse yard and the camel yard
   Units: metres, north = -Z, east = +X. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});

  P.TAIF = {
    BOUNDS: { x0: 1000, x1: 1240, z0: -90, z1: 90 },
    /** West of this x the ground ends: the drop into the valley. */
    edge: 1028,
    road: { axis: "x", at: 0, from: 1052, to: 1240, w: 7 },
    cross: { axis: "z", at: 1131, from: -84, to: 84, w: 6 },
    station: { x: 1042, z: -14, pylonX: 1031 },
    view: { x0: 1030, x1: 1052, z0: 8, z1: 30 },
    terraces: { x0: 1064, x1: 1122, rows: [-78, -69, -60, -51] },
    roseHouse: { x0: 1066, x1: 1098, z0: -38, z1: -14 },
    flowers: { x0: 1102, x1: 1122, z0: -38, z1: -12 },
    souq: { x0: 1068, north: 22, south: 32, kinds: "abcabcab", z: 27 },
    miqat: { x: 1093, z: 68, wallZ: 80 },
    palace: { x: 1164, z: -58, w: 26, d: 22, door: 3, fenceZ: -38 },
    gardenPalace: { x0: 1188, x1: 1234, z0: -80, z1: -38 },
    mansion: { x: 1162, z: -20 },
    fruit: { x0: 1188, x1: 1232, z: -18 },
    mosque: { x: 1167, z: 27 },
    court: { x0: 1168, x1: 1182, z0: 18, z1: 37 },
    garden: { x0: 1188, x1: 1232, z0: 12, z1: 46 },
    homes: { from: 1144, at: 60, kinds: "abc" },
    horses: { x0: 1176, z0: 58, x1: 1202, z1: 80 },
    camels: { x0: 1208, z0: 58, x1: 1236, z1: 80 },
    /** The palace's showcases: [model, x, z, card]. */
    cases: [
      ["tf_show_coffee", 1154.5, -64, "coffee"],
      ["tf_show_dress", 1173.5, -64, "dress"],
      ["tf_show_loom", 1154.5, -54, "loom"],
      ["tf_show_saddle", 1173.5, -54, "saddle"],
      ["tf_showcase", 1164, -66, "house"],
    ],
  };
})((window.KQ = window.KQ || {}));
