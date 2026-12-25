/* ============================================================================
 * FILE: nav-guide.js
 * PURPOSE: The way to where the hero is going (G.NavGuide): one route each for the go-here place (blue) and the mission
 *          (pink), on foot along the paths or at the wheel along the streets, worked out again when the hero strays. The
 *          radar, the full map, the arrows on the ground and the distance all read it from here, so they always agree.
 * BUSINESS CONTEXT: PLAY-034 ("when you select the place that you want to go to, in the minimap it doesn't really
 *   show"). The go-here place leads when both are set: the player asked for it by hand.
 * DEPENDENCIES: KQ.Sim.Nav (the maths), map-target.js, mission-flow.js, map-places.js, KQ.WorldParts (the streets),
 *   KQ.Holy.inNoDrive. Loop.stepUi calls update(s) about eight times a second.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const Nav = () => KQ.Sim.Nav;
  /** Metres off the route before it is worked out again: on foot, at the wheel. */
  const STRAY = { walk: 5, drive: 10 };
  /** A goal that moves (a neighbour on the way home) gets a new route after this many metres. */
  const MOVED = 2.5;
  /** Ground arrows: metres between them, how many, and how far from the hero the first one lies. */
  const ARROWS = {
    walk: { gap: 2.4, max: 12, skip: 1.4 },
    drive: { gap: 6, max: 12, skip: 5 },
  };
  /** The radar shows this much more ground at the wheel or in the saddle; how fast it changes per tick. */
  const RIDE_ZOOM = 1.6;
  const EASE = 0.18;

  const N = { world: null, paths: null, roads: {}, routes: {}, zoom: 1, plans: 0 };

  /** Is the hero at the wheel or in the saddle? */
  const mounted = () => G.Vehicles.mounted() || G.Mounts.riding();

  /** The streets of a city as {axis, at, from, to}. */
  function streets(city) {
    const P = KQ.WorldParts;
    if (city === "madinah") return P.HolyMadinah.ROADS;
    if (city === "taif") return P.HolyTaif.ROADS;
    if (city === "makkah") return P.HolyMakkah.ROADS.concat(P.HIJAZ ? [P.HIJAZ.road] : []);
    const b = P.LAYOUT.bounds;
    const cross = [0].concat(P.LAYOUT.centre ? [P.LAYOUT.centre.ns.x] : []);
    return [{ axis: "x", at: 0, from: b.x0, to: P.LAYOUT.road.x1 }].concat(
      cross.map((at) => ({ axis: "z", at, from: b.z0, to: b.z1 })),
      P.LAYOUT.pasir.roads,
    );
  }

  /** Is the straight line a-b free of walls and furniture for the hero's body? */
  function clearLine(colliders, a, b) {
    const r = 0.35;
    const x0 = Math.min(a.x, b.x) - r;
    const x1 = Math.max(a.x, b.x) + r;
    const z0 = Math.min(a.z, b.z) - r;
    const z1 = Math.max(a.z, b.z) + r;
    const near = colliders.filter((c) => c.minX < x1 && c.maxX > x0 && c.minZ < z1 && c.maxZ > z0);
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5);
    for (let i = 1; near.length && i < n; i += 1) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const z = a.z + ((b.z - a.z) * i) / n;
      if (near.some((c) => G.Collide.hits(c, x, z, r))) return false;
    }
    return true;
  }

  /** Does the line a-b cross the middle of a street? */
  function crosses(a, b, list) {
    return list.some(function (r) {
      const [u, v] = r.axis === "x" ? ["z", "x"] : ["x", "z"];
      if ((a[u] - r.at) * (b[u] - r.at) >= 0) return false;
      const at = a[v] + ((b[v] - a[v]) * (r.at - a[u])) / (b[u] - a[u]);
      return at > r.from && at < r.to;
    });
  }

  /** The footpaths of this world, with the links a hero needs (Sim.Nav.mend). */
  function footpaths(s) {
    const g = s.world.walkGraph;
    const all = G.MapPlaces.cities(s).flatMap(streets);
    return Nav().mend(Nav().graph(g.nodes, g.edges), {
      clear: (a, b) => clearLine(s.world.colliders, a, b),
      street: (a, b) => crosses(a, b, all),
    });
  }

  /** The graphs of this world (made once): its footpaths, and the streets of the hero's city. */
  function graphs(s) {
    if (N.world !== s.world)
      Object.assign(N, { world: s.world, paths: footpaths(s), roads: {}, routes: {} });
    const city = G.MapPlaces.cityNow(s);
    if (!N.roads[city]) {
      const zone = KQ.region === "haramain" && KQ.Holy ? KQ.Holy.inNoDrive : null;
      N.roads[city] = Nav().roadGraph(streets(city), zone && ((x, z) => !zone(x, z, 1)));
    }
    return { paths: N.paths, roads: N.roads[city] };
  }

  /** Work out the way from the hero to a goal: { mode, pts, to }. */
  function plan(s, to) {
    const g = graphs(s);
    const h = s.player.pos;
    const byCar = G.Vehicles.mounted() ? Nav().drive(g.roads, g.paths, h, to) : null;
    N.plans += 1;
    return { mode: G.Vehicles.mounted() ? "drive" : "walk", pts: byCar || Nav().walk(g.paths, h, to), to, streets: Boolean(byCar) }; // prettier-ignore
  }

  /** Does the route still hold: same way of going, same goal, and the hero still on it? */
  function holds(r, mode, to, at) {
    if (!r || r.mode !== mode || at.off > STRAY[mode]) return false;
    return Math.hypot(r.to.x - to.x, r.to.z - to.z) <= MOVED;
  }

  /** Keep one route (`key`: "goto" or "objective") fresh; null when there is nothing to go to. */
  function keep(s, key, to) {
    if (!to) return (N.routes[key] = null);
    const h = s.player.pos;
    const mode = G.Vehicles.mounted() ? "drive" : "walk";
    let r = N.world === s.world ? N.routes[key] : null;
    let at = r ? Nav().follow(r.pts, h.x, h.z) : null;
    if (!holds(r, mode, to, at)) {
      r = plan(s, to);
      at = Nav().follow(r.pts, h.x, h.z);
    }
    const color = G.MapMarkers.COLORS[key];
    return (N.routes[key] = Object.assign(r, { key, color, rest: at.rest, left: at.left }));
  }

  /** Per tick: both routes, and how much ground the radar shows. */
  function update(s) {
    const home = G.Home.state.inside;
    const goto = home ? null : G.MapTarget.pos(s);
    keep(s, "goto", goto);
    keep(s, "objective", home ? null : G.MissionFlow.targetPos());
    const want = mounted() ? RIDE_ZOOM : 1;
    N.zoom = G.Settings.reduced() ? want : N.zoom + (want - N.zoom) * EASE;
  }

  /** The routes to draw, the leading one last (on top). */
  const lines = () => [N.routes.objective, N.routes.goto].filter(Boolean);

  /** The route the hero is following: the go-here place first, else the mission; or null. */
  const lead = () => N.routes.goto || N.routes.objective || null;

  /** The arrows on the ground for the leading route: { color, list: [{x, z, yaw}] } or null. */
  function trail() {
    const r = lead();
    if (!r) return null;
    const a = ARROWS[r.streets ? "drive" : "walk"];
    return { color: r.color, big: r.streets, list: Nav().arrows(r.rest, a.gap, a.max, a.skip) }; // prettier-ignore
  }

  /** Draw the routes with `at(x, z)` -> canvas point; `w` = the line's width: a white edge, then the colour. */
  function draw(ctx, at, w) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    lines().forEach(function (r) {
      stroke(ctx, r.rest, at, "#ffffff", w * 1.7, false);
      stroke(ctx, r.rest, at, r.color, w, true);
    });
    ctx.restore();
  }

  /** One pass over a route. The last leg on foot after driving is dotted (`dots`), the rest is solid. */
  function stroke(ctx, pts, at, color, w, dots) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    [false, true].forEach(function (foot) {
      ctx.setLineDash(foot && dots ? [0.1, w * 1.8] : []);
      ctx.beginPath();
      for (let i = 1; i < pts.length; i += 1) {
        if (Boolean(pts[i].w) !== foot) continue;
        const a = at(pts[i - 1].x, pts[i - 1].z);
        const b = at(pts[i].x, pts[i].z);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    });
    ctx.setLineDash([]);
  }

  /** What a test can see. */
  function debug() {
    const r = lead();
    const brief = (q) => q && { key: q.key, mode: q.mode, left: q.left, pts: q.rest.map((p) => ({ x: p.x, z: p.z, w: Boolean(p.w) })) }; // prettier-ignore
    return { lead: brief(r), lines: lines().map(brief), zoom: N.zoom, plans: N.plans };
  }

  G.NavGuide = { graphs, update, lead, trail, draw, debug, zoom: () => N.zoom };
})((window.KQ = window.KQ || {}));
