/* ============================================================================
 * FILE: traffic-routes.js
 * PURPOSE: Where the ambient traffic cars drive: the road lanes they follow in each region, the kerbside parking
 *          bays they pull into, the looks of the cars, and how a car's place along its road turns into x, z and
 *          a heading.
 * BUSINESS CONTEXT: AC-P26 (features/kampung-quest-playability/requirements.md). Owner request for cars driven around the town. Kampung: the N-S road (the E-W road belongs to
 *   the bus, whose lanes sit too close to the middle for a car to share, see notes-vehicle-life.md); Makkah: the
 *   outer streets only, always clear of every no-drive zone (checked here against KQ.Holy.inNoDrive).
 * CONVENTIONS: a route has an `axis` ("z" runs north-south, "x" east-west), a stretch `from`..`to` along it and a
 *   lane `lane` (metres off the road's middle). Direction +1 goes toward increasing coordinate. Left-hand traffic
 *   in the kampung (a car keeps to the left of the middle), right-hand in Makkah.
 * DEPENDENCIES: KQ.WorldParts.LAYOUT (kampung roads, bays and zebra crossings), KQ.VehicleColours, KQ.Holy
 *   (Haramain no-drive zones).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const PI = Math.PI;
  /** Where cars enter and leave the kampung's N-S road (|z|), as the bus does at |x| 70. */
  const END = 70;
  /**
   * The kampung lane and a parked car's place (m off the road's middle), in the bay on the car's left kerb: a car in
   * its lane, 0.1 m clear of the middle, passes one in a bay with 0.2 m to spare.
   */
  const LANE = 1.05;
  const BAY_X = 3.15;
  /** A Makkah lane's offset from the street's middle (m): between the rows of parked cars at +-3.3. */
  const HOLY_LANE = 1.25;
  /** Minimum clear distance from every Haramain no-drive zone for a lane to be used (m). */
  const ZONE_CLEAR = 6;
  /** The body styles of the pool's cars; each trip a car comes in the next of its colours (KQ.VehicleColours). */
  const STYLES = {
    kampung: ["sedan", "mpv", "taxi", "buzz"],
    haramain: ["taxi", "mpv", "sedan", "buzz"],
  };
  /** Makkah's outer streets (centre z, stretch in x, half width): the ones the Haram's zones never touch. */
  const HOLY_STREETS = [
    { at: 85, from: -125, to: 120, half: 7, name: "Makkah south street" },
    { at: -175, from: -125, to: 120, half: 6, name: "Makkah north street" },
    { at: -106, from: 135, to: 300, half: 6, name: "Mina road" },
  ];

  /** The region this page runs. */
  const region = () => G.VehicleSpots.region();

  /** The kampung's N-S route and the town centre's Jalan Pasar. */
  function kampungRoutes() {
    const L = KQ.WorldParts && KQ.WorldParts.LAYOUT;
    const pasar = L && L.centre ? L.centre.ns.x : null;
    const list = [
      {
        id: "ns",
        axis: "z",
        from: -END,
        to: END,
        lane: LANE,
        bays: L ? L.road.bays : [],
        bayLat: BAY_X,
        rightHand: false,
      },
    ];
    if (pasar === null) return list;
    list.push({
      id: "pasar",
      axis: "z",
      centre: pasar,
      from: -END,
      to: END,
      lane: LANE,
      bays: L.centre.ns.bays,
      bayLat: BAY_X,
      rightHand: false,
    });
    return list.concat(pasirRoutes(L.pasir));
  }

  /** The streets of Pasir Ris (all but its Drive 1, which the bus has for itself). */
  function pasirRoutes(S) {
    if (!S) return [];
    return S.roads
      .filter((r) => r.to - r.from > 60)
      .map((r) => ({
        id: "pasir:" + r.id,
        axis: r.axis,
        centre: r.at,
        from: r.from + (r.axis === "z" ? 6 : 0),
        to: r.to - (r.axis === "z" ? 6 : 0),
        lane: LANE,
        bays: [],
        rightHand: false,
      }));
  }

  /** Is a lane of a Haramain street clear of every no-drive zone along its whole stretch? */
  function laneClear(s, lat) {
    const holy = KQ.Holy;
    if (!holy || typeof holy.inNoDrive !== "function") return false;
    for (let u = s.from; u <= s.to; u += 8) if (holy.inNoDrive(u, lat, ZONE_CLEAR)) return false;
    return true;
  }

  /** Makkah's outer routes: right-hand traffic between the rows of parked cars, only where both lanes are clear of zones. */
  function holyRoutes() {
    return HOLY_STREETS.filter(
      (s) => laneClear(s, s.at + HOLY_LANE) && laneClear(s, s.at - HOLY_LANE),
    ).map((s) => ({
      id: "holy:" + s.at,
      axis: "x",
      centre: s.at,
      from: s.from,
      to: s.to,
      lane: HOLY_LANE,
      bays: [],
      rightHand: true,
      name: s.name,
    }));
  }

  /** The routes of this region. */
  function routes() {
    return region() === "haramain" ? holyRoutes() : kampungRoutes();
  }

  /** The heading of a car going `dir` (+1 / -1) on a route. */
  function headingOf(r, dir) {
    if (r.axis === "z") return dir > 0 ? 0 : PI;
    return dir > 0 ? PI / 2 : -PI / 2;
  }

  /** The lateral coordinate (x for an N-S road, z for an E-W one) of a car's lane going `dir`. */
  function laneCoord(r, dir) {
    if (r.axis === "z") return (r.centre || 0) + dir * r.lane; // left-hand traffic: south-bound (heading 0) on +x
    return r.centre + (r.rightHand ? dir : -dir) * r.lane; // right-hand traffic: east-bound (heading +x) on +z
  }

  /** The bay's lateral coordinate for a car going `dir` (the kerb on its left, kampung only). */
  const bayCoord = (r, dir) => (r.centre || 0) + dir * r.bayLat;

  /** World x, z of a place on a route: `u` along it, `lat` the lateral coordinate. */
  const pointAt = (r, u, lat) => (r.axis === "z" ? { x: lat, z: u } : { x: u, z: lat });

  /** The along-coordinate of a world point on a route. */
  const alongOf = (r, x, z) => (r.axis === "z" ? z : x);

  /** The zebra crossings over a route's road, for Sim.Traffic.crossingCap: {axis, at, half, margin}. */
  function crossingsOf(r) {
    const L = KQ.WorldParts && KQ.WorldParts.LAYOUT;
    if (L && r.id.indexOf("pasir:") === 0)
      return L.pasir.zebras
        .filter((z) => "pasir:" + z[0] === r.id)
        .map((z) => ({ axis: r.axis, at: z[1], mid: r.centre, half: L.road.half, margin: 0.8 }));
    if (!L || r.axis !== "z") return [];
    const list = r.centre && L.centre ? L.centre.crossings : L.crossings;
    return list
      .filter((c) => c.axis === "z")
      .map((c) => ({ axis: "z", at: c.at, mid: r.centre || 0, half: L.road.half, margin: 0.8 }));
  }

  /** The look of the nth traffic car on its `trip`th trip: its body style and one of its colours. */
  function lookOf(n, trip) {
    const list = STYLES[region()];
    const style = list[n % list.length];
    return Object.assign({ style }, KQ.VehicleColours.pick("car", style, n * 5 + 3 + trip * 3));
  }

  G.TrafficRoutes = {
    END,
    routes,
    headingOf,
    laneCoord,
    bayCoord,
    pointAt,
    alongOf,
    crossingsOf,
    lookOf,
    LANE,
    BAY_X,
    ZONE_CLEAR,
  };
})((window.KQ = window.KQ || {}));
