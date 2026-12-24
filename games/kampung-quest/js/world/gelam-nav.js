/* Kampung Quest — Gelam Bay for the game's systems (KQ.WorldParts.GelamNav), PLAY-033: its part of the walk graph with
   the POIs (called from centre-nav.js), and its interactables (called from centre.js): the two food stalls, the boat
   ride, the bus stops, and the extra train choices a third station brings. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const PI = Math.PI;
  const EAST = PI / 2;

  /** How near counts as being there, per POI (metres). */
  const RADIUS = {
    masjid_gelam: 9,
    gelam_street: 9,
    lorong_warna: 7,
    rumah_gelam: 7,
    bay_promenade: 9,
    bay_jetty: 4,
    bay_garden: 9,
  };

  /** The heritage quarter: the mosque's yard, the street, the cross lane, Lorong Warna, the garden. */
  function quarter(spur, G, SW) {
    const zs = (G.street.z0 + G.street.z1) / 2;
    const ax = G.alley.x1 - 1.6; // past the stalls, on their east side
    const zl = (G.lane.z0 + G.lane.z1) / 2;
    const west = G.street.x0 + 3;
    spur([
      [215, 31], // the bazaar's east gate
      [222.6, 31],
      [222.6, 13],
      [west, 13],
    ]);
    spur([
      [west, SW],
      [west, 13],
      [west, zs, "masjid_gelam", -EAST],
      [west, zl],
    ]);
    spur([
      [ax, SW],
      [ax, 12],
      [ax, zs, "gelam_street", EAST],
      [ax, zl],
      [ax, 59],
      [306, 59, "bay_garden", EAST],
      [334, 59],
    ]);
    spur([
      [west, zl],
      [270, zl, "lorong_warna", 0],
      [ax, zl],
    ]);
  }

  /** The waterfront and the heritage house. */
  function waterside(spur, G, SW) {
    const x = G.promenade.x0 + 6;
    spur([
      [291, -SW],
      [291, -11.5, "rumah_gelam", PI],
    ]);
    spur([
      [x, 34],
      [340.2, 34, "bay_promenade", EAST],
    ]);
    spur([
      [x, G.hut.z - 2.4],
      [G.hut.x, G.hut.z - 2.4, "bay_jetty", 0],
    ]);
    spur([
      [x, SW],
      [x, 12],
    ]);
    spur([
      [x, -SW],
      [x, -12],
    ]);
  }

  /** The stalls and the bus stops. */
  function stops(spur, G, k, stalls) {
    const zs = (G.street.z0 + G.street.z1) / 2;
    (stalls || []).forEach((s) =>
      spur([
        [G.alley.x1 - 1.6, zs],
        [s.x, zs],
        [s.x, s.z, "stall_" + s.id, s.facing],
      ]),
    );
    k.L.centre.busStops.slice(3).forEach((b) => {
      const s = b.side === "S" ? 1 : -1;
      const x = (b.x0 + b.x1) / 2;
      spur([
        [x, s * k.SW],
        [x, s * 6.9, b.id, s > 0 ? PI : 0],
      ]);
    });
  }

  /** Add the district to the walk graph; `spur(pts)` joins [x, z, poi?, facing?] points in order. */
  function add(spur, pois, k, ctx) {
    const G = k.L.gelam;
    quarter(spur, G, k.SW);
    waterside(spur, G, k.SW);
    stops(spur, G, k, ctx.gelamStalls);
    Object.keys(RADIUS).forEach((id) => pois[id] && (pois[id].radius = RADIUS[id]));
  }

  /** The lines people stroll along (chained once every spur has its nodes): the street and the promenade. */
  function lines(L) {
    const G = L.gelam;
    const x = G.promenade.x0 + 6;
    return [
      { axis: "x", c: (G.street.z0 + G.street.z1) / 2, from: G.street.x0 + 3, to: x },
      { axis: "z", c: x, from: -62, to: -12 },
      { axis: "z", c: x, from: 12, to: 62 },
    ];
  }

  /** The things to act on: `add(id, poi, x, z, label, extra)`. */
  function interactables(ctx, add) {
    const L = ctx.L;
    const G = L.gelam;
    (ctx.gelamStalls || []).forEach((s) => {
      const q = P.Cook.tillSpot(s.id, 0.6);
      add("counter_" + s.id, "stall_" + s.id, q.x, q.z, "Order food");
    });
    add("bay_boat", "bay_jetty", G.hut.x, G.hut.z - 1.9, "Take the boat ride", { range: 2.8 });
    trains(L.centre.mrt.stations, add);
    L.centre.busStops.slice(3).forEach((b) =>
      add("bus_board_" + b.id, b.id, (b.x0 + b.x1) / 2, b.side === "S" ? 5 : -5, "Take the bus", {
        range: 2.8,
      }),
    );
  }

  /**
   * The second train choice at each gate: the gate itself rides to the next station, this one to the farther one. It is
   * offered beside the gate (`beside`), as the second tile.
   */
  function trains(stations, add) {
    const key = (s) => s.id.replace("mrt_", "");
    stations.forEach((s, i) => {
      const next = i > 0 ? i - 1 : 1;
      stations.forEach((t, j) => {
        if (j === i || j === next) return;
        const id = "mrt_to_" + key(s) + "_" + key(t);
        add(id, s.id, s.gate.x + 0.9, s.gate.stand.z, "Ride to " + t.name, {
          range: 2.2,
          beside: "mrt_gate_" + key(s),
        });
      });
    });
  }

  P.GelamNav = { add, lines, interactables };
})((window.KQ = window.KQ || {}));
