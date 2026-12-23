/* Kampung Quest — the Gelam Bay plan (KQ.WorldParts.LAYOUT.gelam), PLAY-033. The third district, east of the town centre
   (x 222..372, z -72..72), on the same E-W road (Jalan Raya) and the same MRT line (station GELAM BAY, x = 254).
     south of the road: Masjid Gelam (its qibla wall to the west, its porch on the east), a palm-lined walking street
       (x 252..328, z 24..36) between two rows of shophouses, and Lorong Warna behind it, a lane of painted walls
     north of the road: the station and the yellow heritage house in its garden
     east: the bay promenade (x 328..344), the boat jetty, and the road and the MRT line going on over the water.
   Units: metres, north = -Z, east = +X. The quay is the edge of the land: water from x 344 on. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const L = P.LAYOUT;
  const C = L.centre;

  L.gelam = {
    zone: { x0: 222, x1: 372, z0: -72, z1: 72 },
    quay: 344, // x of the water's edge
    water: -0.9, // the bay's level (y)
    far: { x0: 474, x1: 760 }, // the far shore, with the skyline on it
    mosque: { x: 236, z: 30, x0: 225.2, x1: 247.2, z0: 16.2, z1: 43.8, porch: { x: 251.6, z: 30 } },
    street: { x0: 251, x1: 328, z0: 24, z1: 36 },
    alley: { x0: 286, x1: 296 }, // the cross lane from the road to the garden
    lane: { x0: 252, x1: 296, z0: 46, z1: 52 },
    blocks: [
      [258, 286],
      [296, 324],
    ],
    garden: { x0: 298, x1: 328, z0: 50, z1: 68 },
    heritage: { x: 292, z: -25 },
    promenade: { x0: 328, x1: 344 },
    jetty: { x: 344, z: 16, berth: { x: 353, z: 12.1 } },
    hut: { x: 339, z: 20.5 },
    crossings: [
      { axis: "x", at: 262 },
      { axis: "x", at: 291 },
      { axis: "x", at: 334 },
    ],
  };

  C.busStops.push(
    { id: "bus_bay", side: "S", dir: -1, x0: 306, x1: 314, z0: 6.2, z1: 8.6 },
    { id: "bus_bay_n", side: "N", dir: 1, x0: 306, x1: 314, z0: -8.6, z1: -6.2 },
  );
  C.crossings.push(...L.gelam.crossings);
  C.mrt.x1 = 474; // the line crosses the bay to the far shore
  C.mrt.stations.push(P.station("mrt_bay", "GELAM BAY", 254, P.STATION_LOOK.bay, "KAMPUNG"));
})((window.KQ = window.KQ || {}));
