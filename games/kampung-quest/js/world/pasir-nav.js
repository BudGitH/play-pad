/* Kampung Quest — Pasir Ris for the game's systems (KQ.WorldParts.PasirNav), PLAY-036: its part of the walk graph (every
   pavement, crossing and park path of layout-pasir.js, called from centre-nav.js), the places of interest with the way
   to each, and the things to act on (called from centre.js). */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const PI = Math.PI;
  const EAST = PI / 2;
  const WEST = -PI / 2;

  /** How near counts as being there, per POI (metres). */
  const RADIUS = {
    pasir_mall: 8, pasir_plaza: 10, pasir_hawker: 8, pasir_town_park: 7, block_483: 9, playground_483: 8, masjid_pasir: 8,
    pasir_beach: 9, pasir_jetty: 5, pasir_playground: 9, pasir_kitchen: 7, pasir_maze: 5, pasir_lily: 7, mangrove: 5,
    bird_tower: 4, downtown_east: 9, east_bowling: 5, east_arcade: 5, water_park: 8, pasir_resort: 8,
  }; // prettier-ignore

  /** The spots of the way to each place: [x, z, poi?, facing?] from a pavement or a park path outwards. */
  const WAYS = [
    [[517.5, -4.75], [517.5, -9, "pasir_mall", PI], [517.5, -13], [517.5, -21.6, "pasir_mall_floor", PI], [518.8, -26], [518.8, -33]],
    [[570, -4.75], [571.5, -12], [571.5, -17, "pasir_plaza", EAST]],
    [[571.5, -17], [585.6, -17]],
    [[608.75, -52], [611.6, -52], [626, -51.4, "pasir_hawker", PI]],
    [[617.6, -4.75], [622.6, -6.8, "pasir_town_park", PI]],
    [[803.5, -110.75], [803.5, -101.25]],
    [[803.5, -101.25], [803.5, -91], [803.5, -80], [803.5, -64.4]],
    [[803.5, -64.4], [817.4, -64.4, "block_483", 0], [822, -64.4], [847.25, -64.4]],
    [[803.5, -80], [815, -80], [821.6, -83.6, "playground_483", WEST]],
    [[820.8, -64.4], [820.8, -66.6]],
    [[880, -4.75], [880, -7.4], [875, -7.4], [875, -11.4, "masjid_pasir", PI]],
    [[600, -246], [600, -251, "pasir_beach", PI]],
    [[690, -246], [690, -251], [690, -257, "pasir_jetty", PI], [690, -262.6], [690, -279]],
    [[560, -202.6], [570, -202.6], [587, -202.6, "pasir_playground", PI], [612, -202.6, "pasir_kitchen", PI], [630, -202.6, "pasir_maze", PI]],
    [[585, -200], [587, -202.6]],
    [[585, -200], [585, -196.4, "pasir_lily", 0]],
    [[604, -150], [607.6, -150], [633.8, -150, "mangrove", EAST]],
    [[690, -110.75], [690, -113], [690, -121, "downtown_east", PI], [690, -138], [690, -142.5]],
    [[690, -142.5], [690, -148, "water_park", PI], [690, -157]],
    [[690, -157], [696.4, -157.2], [696.4, -169.6], [690, -170], [690, -174.8], [686.2, -176.6]],
    [[686.2, -176.6], [686.2, -179.4, "pasir_resort", PI]],
    [[690, -122.4], [703.6, -122.4], [703.6, -125.6, "east_bowling", PI]],
    [[703.6, -122.4], [711.2, -122.4], [711.2, -127, "east_arcade", EAST]],
    [[690, -131.8], [670.4, -131.8]],
  ]; // prettier-ignore

  /** The bird tower's foot; its stairs are a ride of the park (pasir-park.js). */
  const tower = () => P.Playground.ways("birdtower").use.birds;

  /** Streets as lines to walk beside, Drive 1 among them: { axis, at, from, to }. */
  const streets = (L) =>
    [{ axis: "x", at: 0, from: L.pasir.zone.x0, to: 890 }].concat(L.pasir.roads);

  /** Does a street's own span, widened by `more`, reach the coordinate c? */
  const spans = (r, c, more) => c > r.from - more && c < r.to + more;

  /** The two pavement lines of a street: { axis, c, from, to }. */
  function pavements(r, SW) {
    const south = r.axis === "z" && r.to === 0 ? -SW : r.to + SW; // it ends in Drive 1
    return [-SW, SW].map((d) => ({ axis: r.axis, c: r.at + d, from: r.from - SW, to: south }));
  }

  /** A node at each corner of two pavements, at both ends of every street and at every zebra crossing. */
  function corners(g, L, SW) {
    const S = streets(L);
    const at = (r, along, across) =>
      r.axis === "x" ? g.node(along, across) : g.node(across, along);
    S.forEach((r) => {
      if (r.at !== 0) pavements(r, SW).forEach((p) => [p.from, p.to].forEach((u) => at(r, u, p.c)));
      S.filter((q) => q.axis !== r.axis && spans(q, r.at, 1) && spans(r, q.at, 1)).forEach((q) =>
        [-SW, SW].forEach((a) => [-SW, SW].forEach((b) => (r.at + b <= SW || r.at) && at(r, q.at + a, r.at + b))),
      ); // prettier-ignore
    });
    L.pasir.zebras.forEach(([id, u]) => {
      const r = L.pasir.roads.find((q) => q.id === id);
      g.link(at(r, u, r.at - SW), at(r, u, r.at + SW));
    });
    L.pasir.crossings.forEach((c) => g.link(g.node(c.at, -SW), g.node(c.at, SW)));
  }

  /** Join the nodes along one line in order, but not across a street that meets it there (a zebra does that). */
  function chain(g, ln, S) {
    const [u, v] = ln.axis === "x" ? ["x", "z"] : ["z", "x"];
    const on = g.nodes
      .filter((n) => Math.abs(n[v] - ln.c) < 0.02 && n[u] > ln.from - 0.02 && n[u] < ln.to + 0.02)
      .sort((a, b) => a[u] - b[u]);
    const over = S.filter((r) => r.axis !== ln.axis && spans(r, ln.c, -0.5));
    for (let i = 1; i < on.length; i += 1) {
      const [a, b] = [on[i - 1], on[i]];
      if (!over.some((r) => a[u] < r.at && b[u] > r.at)) g.link(a.id, b.id);
    }
  }

  /** The park's paths: a node at both ends and wherever two of them meet. */
  function parkPaths(g, L) {
    const { paths } = L.pasir;
    paths.forEach((p) => {
      const at = (u) => (p.axis === "x" ? g.node(u, p.at) : g.node(p.at, u));
      [p.from, p.to].forEach(at);
      paths
        .filter((q) => q.axis !== p.axis && spans(q, p.at, 0.1) && spans(p, q.at, 0.1))
        .forEach((q) => at(q.at));
    });
    // where a path starts from a pavement
    [560, 659].forEach((x) => g.link(g.node(x, -112), g.node(x, -110.75)));
    [-1, 1].forEach((s) => g.link(g.node(725, -157), g.node(725 + s * 4.75, -156.75)));
    g.link(g.node(720.25, -142.5), g.node(718.6, -142.5));
    g.node(585, -200);
    g.node(690, -142.5);
  }

  /** The park paths as lines for `chain`; the one to the water park ends at the pavement of Pasir Ris Close. */
  const pathLines = (L) =>
    L.pasir.paths.map((p) => ({ axis: p.axis, c: p.at, from: p.from, to: p.to === 725 ? 718.6 : p.to })); // prettier-ignore

  /** Add the town to the walk graph; `spur(pts)` joins [x, z, poi?, facing?] points in order. */
  function add(g, spur, pois, k, ctx) {
    const { L, SW } = k;
    const S = streets(L);
    parkPaths(g, L);
    corners(g, L, SW);
    WAYS.forEach(spur);
    const t = tower();
    spur([[t.x, -150], [t.x, t.z, "bird_tower", EAST]]); // prettier-ignore
    (ctx.pasirStalls || []).forEach((s) => {
      const aisle = s.id.startsWith("east_") ? [s.x, -131.8] : [s.x, -56];
      spur([aisle, [s.x, s.z, "stall_" + s.id, s.facing]]);
    });
    spur([[626, -51.4], [624.5, -52], [624.5, -56], [616.4, -56]]); // prettier-ignore
    spur([[624.5, -56], [636, -56]]); // prettier-ignore
    home(spur, pois);
    pathLines(L).forEach((ln) => chain(g, ln, []));
    stallAisles().forEach((ln) => chain(g, ln, []));
    L.pasir.roads.forEach((r) => pavements(r, SW).forEach((ln) => chain(g, ln, S)));
    Object.keys(RADIUS).forEach((id) => pois[id] && (pois[id].radius = RADIUS[id]));
  }

  /** The hero's own lift at block 483: the way in from the forecourt. */
  function home(spur, pois) {
    const st = P.Centre.ctx.homeStand;
    if (!st) return;
    spur([[820.8, -66.6], [st.x, st.z, "home", PI]]); // prettier-ignore
    pois.home.radius = 2.5;
  }

  /** The aisles before the stalls. */
  const stallAisles = () => [
    { axis: "x", c: -56, from: 614, to: 640 },
    { axis: "x", c: -131.8, from: 665, to: 691 },
  ];

  /** Which place a shop or a till at x belongs to. */
  const placeAt = (x) => (x < 478 ? "gelam_street" : x > 700 ? "block_483" : "pasir_mall_floor");

  /** The things to act on: `add(id, poi, x, z, label, extra)`. */
  function interactables(ctx, add) {
    (ctx.pasirStalls || []).forEach((s) => {
      const q = P.Cook.tillSpot(s.id, 0.6);
      add("counter_" + s.id, "stall_" + s.id, q.x, q.z, "Order food");
    });
    const lane = P.PasirEast.LANES[1];
    add("bowl_play", "east_bowling", lane.x, -126.2, "Play a game of bowling", { range: 2 });
    add("arcade_hoops", "east_arcade", 711.9, -124.2, "Throw some hoops", { range: 1.8 });
    add("arcade_dance", "east_arcade", 712.9, -128.4, "Dance on the lit floor", { range: 1.8 });
    add("arcade_claw", "east_arcade", 713.4, -133, "Try the claw machine", { range: 1.8 });
    const m = ctx.pasirMaze;
    if (m) add("maze_flag", "pasir_maze", m.flag.x, m.flag.z, "Touch the red flag", { range: 1.6 });
  }

  P.PasirNav = { add, interactables, placeAt };
})((window.KQ = window.KQ || {}));
