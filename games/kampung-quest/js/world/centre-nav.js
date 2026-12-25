/* Kampung Quest — the town centre's walk graph (KQ.WorldParts.CentreNav): Jalan Pasar's pavements, the zebra crossings,
   and a spur to every new POI (stations, mall, library, bazaar stalls, bus stops, the park connector, the plaza).
   Called from nav.js build() after the kampung spurs, before the pavement lines are chained. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const S = Math.PI / 2;

  /** Add one polyline: [x, z, poiId?, facing?] points, joined in order. */
  function spur(g, pois, pts) {
    let prev = -1;
    pts.forEach(([x, z, id, facing]) => {
      const n = g.node(x, z);
      if (prev >= 0) g.link(prev, n);
      prev = n;
      if (id)
        pois[id] = { pos: new THREE.Vector3(x, 0, z), facing: facing || 0, radius: 2.5, node: n };
    });
  }

  /** Jalan Pasar's two pavements, its corner nodes and every zebra crossing of the town centre. */
  function streets(g, k) {
    const cx = k.L.centre.ns.x;
    const b = k.L.bounds;
    [-1, 1].forEach((s) => {
      const x = cx + s * k.SW;
      [-k.SW, k.SW].forEach((z) => g.node(x, z));
      [b.z0 + 1.5, b.z1 - 1.5].forEach((z) => g.node(x, z));
    });
    k.L.centre.crossings.forEach((c) => {
      const a =
        c.axis === "x"
          ? [g.node(c.at, -k.SW), g.node(c.at, k.SW)]
          : [g.node(cx - k.SW, c.at), g.node(cx + k.SW, c.at)];
      g.link(a[0], a[1]);
    });
  }

  /** From the pavement up a station's covered walkway to the gate line. */
  function stations(g, pois, L) {
    L.centre.mrt.stations.forEach((s) => {
      const x = s.gate.x;
      spur(g, pois, [
        [x, -P.Nav.SW],
        [x, -10],
        [x, -30],
        [x, -36.5],
        [x, s.gate.stand.z, s.id, Math.PI],
      ]);
      pois[s.id].radius = 3;
    });
  }

  /** The mall: door, atrium floor, the two food counters, the island kiosk. */
  function mall(g, pois, ctx) {
    const SW = P.Nav.SW;
    spur(g, pois, [
      [128, SW * -1],
      [128, -10, "mall", Math.PI],
      [128, -15, "mall_floor", Math.PI],
    ]);
    pois.mall.radius = 6;
    (ctx.mallCounters || []).forEach((c) => {
      const west = c.x < 128;
      spur(g, pois, [
        [128, -15],
        [west ? 121.5 : 134.5, -15],
        [c.x, -15],
        [c.x, c.z, c.poi, 0],
      ]);
    });
    if (ctx.mallKiosk)
      spur(g, pois, [
        [121.5, -15],
        [120, ctx.mallKiosk.z],
        [ctx.mallKiosk.x, ctx.mallKiosk.z, "mall_kiosk", Math.PI],
      ]);
  }

  /** The library: door and desk. */
  function library(g, pois, L, ctx) {
    const d = ctx.libraryDesk;
    const x = (L.centre.library.x0 + L.centre.library.x1) / 2;
    spur(g, pois, [
      [x, -P.Nav.SW],
      [x, -10],
      [x, -13],
      [x, d ? d.z : -14.8, "town_library", Math.PI],
    ]);
    pois.town_library.radius = 5;
  }

  /** The bazaar: two walking lines either side of the tables, a spur to every food stall. */
  function bazaar(g, pois, k, ctx) {
    const Z = k.L.centre.bazaar;
    const cx = k.L.centre.ns.x;
    const north = Z.laneZ0 + 2.5;
    const south = Z.laneZ1 - 2.5;
    const zc = (Z.laneZ0 + Z.laneZ1) / 2;
    const w = Z.x0 + 2;
    const e = Z.x1 - 5;
    spur(g, pois, [
      [cx + k.SW, zc],
      [w, zc, "bazaar", S],
      [w, north],
    ]);
    spur(g, pois, [
      [w, zc],
      [w, south],
    ]);
    spur(g, pois, [
      [e, north],
      [e, zc],
      [e, south],
    ]);
    (ctx.bazaarStalls || []).forEach((s) => {
      const lane = s.z < zc ? north : south;
      spur(g, pois, [
        [s.x, lane],
        [s.x, s.z, "stall_" + s.id, s.facing],
      ]);
    });
    k.bazaarLines = [north, south].map((c) => ({ axis: "x", c, from: w, to: e }));
    pois.bazaar.radius = 8;
  }

  /** Bus stops, the park connector and the plaza. */
  function outdoors(g, pois, L) {
    const SW = P.Nav.SW;
    spur(g, pois, [
      [114, SW],
      [114, 6.9, "bus_town", Math.PI],
    ]);
    spur(g, pois, [
      [114, -SW],
      [114, -6.9, "bus_town_n", 0],
    ]);
    spur(g, pois, [
      [-24, -SW],
      [-24, -6.9, "bus_stop_n", 0],
    ]);
    spur(g, pois, [
      [48.8, 17],
      [62, 15.5],
      [70, 24, "connector", S],
      [88, 24],
      [98, 35],
      [106, 42],
      [116, 36],
      [128, 34, "town_plaza", 0],
    ]);
    spur(g, pois, [
      [128, SW],
      [128, 12],
      [128, 22],
      [128, 34],
    ]);
    spur(g, pois, [
      [128, 34],
      [140, 34],
      [140, 48],
      [L.centre.ns.x - SW, 48],
    ]);
    pois.town_plaza.radius = 10;
    pois.connector.radius = 6;
  }

  /** Add the town centre to the walk graph. */
  function add(g, pois, k) {
    const ctx = (P.Centre && P.Centre.ctx) || {};
    streets(g, k);
    stations(g, pois, k.L);
    mall(g, pois, ctx);
    library(g, pois, k.L, ctx);
    bazaar(g, pois, k, ctx);
    outdoors(g, pois, k.L);
    P.GelamNav.add((pts) => spur(g, pois, pts), pois, k, ctx);
    P.PasirNav.add(g, (pts) => spur(g, pois, pts), pois, k, ctx);
    const b = k.L.bounds;
    const x = k.L.centre.ns.x;
    [x - k.SW, x + k.SW].forEach((c) =>
      k.chain(g, { axis: "z", c, from: b.z0 + 1.5, to: b.z1 - 1.5 }),
    );
    k.bazaarLines.concat(P.GelamNav.lines(k.L)).forEach((ln) => k.chain(g, ln));
  }

  P.CentreNav = { add };
})((window.KQ = window.KQ || {}));
