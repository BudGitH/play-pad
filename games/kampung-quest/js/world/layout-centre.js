/* Kampung Quest — the town centre plan (KQ.WorldParts.LAYOUT.centre), PLAY-018. East of the kampung
   (x 72..222, z -72..72) and joined to it by the same E-W road (Jalan Raya) and a second N-S road
   (Jalan Pasar, x = 150). One place for every footprint so the builders, colliders, POIs, walk graph,
   map, bus and traffic agree. Units: metres, Y up, north = -Z, east = +X.
     north of the road: the MRT line on a viaduct (z -54..-49, deck 5 m up) with the Kampung station
       (x 80..116) and the Town Centre station (x 158..194) each over an open concourse; the mall
       (x 112..144); the public library (x 196..220)
     south of the road: shophouses (x 106..144), the town plaza, the Pasar Ramadan bazaar street
       (x 158..218, z 20..42), the park connector from the kampung park (70, 24) to the plaza.
   Numbers are documented in features/kampung-quest-world/notes-sg.md. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const L = P.LAYOUT;

  /** One station: the open concourse under the platform, the gate line, the covered walkway to the road. */
  function station(id, name, cx, look, code) {
    return {
      id,
      name,
      look, // the roof model and the station's own colours (centre-mrt.js, centre-mrt-hall.js)
      code, // its number on the line, counted from Pasir Ris in the east (EW 1, as in life)
      platform: { x0: cx - 18, x1: cx + 18, z0: -49, z1: -37 },
      hall: { x0: cx - 12, x1: cx + 12, z0: -48, z1: -37 },
      gate: { x: cx, z: -43, stand: { x: cx, z: -40.8 } },
      walkway: { x0: cx - 3, x1: cx + 3, z0: -37, z1: -6 },
    };
  }

  /** Each station has its own architecture: a terracotta gable, a steel barrel, a white wave, a ribbed barrel over a vault. */
  const LOOK = {
    kampung: {
      roof: "gable",
      seat: 0xb5562f,
      c: { roof: 0xc8683a, post: 0x7a3a22, stone: 0xa9705c, panel: 0xf6eedb, trim: 0x7a3a22 },
    },
    town: {
      roof: "barrel",
      seat: 0x2a63b0,
      c: { roof: 0xdfe6e9, post: 0x5f6b75, stone: 0x7e8a94, panel: 0xeef2f3, trim: 0x1f6fae },
    },
    bay: {
      roof: "wave",
      seat: 0x1a8c7a,
      c: { roof: 0xf6f7f4, post: 0xdfe3e4, stone: 0x6f8f8a, panel: 0xf4f6f2, trim: 0x1a8c7a },
    },
    pasir: {
      roof: "ribs",
      seat: 0xd9668c,
      c: { roof: 0xa9b7c4, post: 0xe9ecee, stone: 0xa89c92, panel: 0xf4f0ea, trim: 0xa8665f },
    },
  };

  P.station = station; // layout-gelam.js adds the third station
  P.STATION_LOOK = LOOK;

  L.centre = {
    zone: { x0: 72, x1: 222, z0: -72, z1: 72 },
    ns: { x: 150, bays: [-52, -36, 36, 58] }, // Jalan Pasar, the second N-S road, and its parking bays (z)
    crossings: [
      { axis: "x", at: 104 }, // zebra crossings over the E-W road (fixed x)
      { axis: "x", at: 128 },
      { axis: "x", at: 170 },
      { axis: "x", at: 204 },
      { axis: "z", at: -22, cx: 150 }, // over Jalan Pasar (fixed z)
      { axis: "z", at: 22, cx: 150 },
      { axis: "z", at: 48, cx: 150 },
    ],
    mrt: {
      deckY: 5.0, // top of the viaduct deck
      trackZ: -51, // the rails' centre line
      z0: -54,
      z1: -49, // the viaduct deck
      x0: 72, // the buffer stop
      x1: 330, // the line runs on out of town
      stations: [
        station("mrt_kampung", "KAMPUNG", 98, LOOK.kampung, "EW 4"),
        station("mrt_town", "TOWN CENTRE", 176, LOOK.town, "EW 3"),
      ],
    },
    mall: { x0: 112, x1: 144, z0: -34, z1: -12, h: 9, door: { x0: 123, x1: 133 } },
    library: { x0: 196, x1: 220, z0: -34, z1: -12, h: 6.4 },
    shophouses: { x0: 106, x1: 144, z0: 12, z1: 22, h: 8.6, alley: { x0: 122, x1: 130 } },
    plaza: { x0: 106, x1: 144, z0: 22, z1: 66 },
    bazaar: { x0: 156, x1: 220, z0: 20.5, z1: 41.5, laneZ0: 25, laneZ1: 37, arch: [157, 219] },
    connector: [
      [70, 24],
      [88, 24],
      [98, 35],
      [106, 44],
    ],
    // Bus stops (the shelter rectangle as in LAYOUT.busStop): south side westbound, north side eastbound.
    busStops: [
      { id: "bus_town", side: "S", dir: -1, x0: 110, x1: 118, z0: 6.2, z1: 8.6 },
      { id: "bus_town_n", side: "N", dir: 1, x0: 110, x1: 118, z0: -8.6, z1: -6.2 },
      // the kampung's north-side stop (eastbound to the town centre): the first one the eastbound bus serves
      { id: "bus_stop_n", side: "N", dir: 1, x0: -28, x1: -20, z0: -8.6, z1: -6.2 },
    ],
    // The bus park south of the E-W road (bus-park.js): the lot from the pavement to z1, the boarding pavement to
    // `back`, the lowered kerb it drives out over (x) and the bus that stands there (heading west, its door south).
    busPark: {
      x0: 75,
      x1: 100,
      z1: 9.7,
      back: 11.6,
      out: [76, 86],
      bus: { x: 91, z: 7.9, heading: -Math.PI / 2 },
    },
    // The tropical edge of the world: noise barrier + tree belt, with a road barrier where a road leaves.
    edgeBelt: 6,
  };
})((window.KQ = window.KQ || {}));
