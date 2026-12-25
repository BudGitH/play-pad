/* ============================================================================
 * FILE: nav-route.js
 * PURPOSE: The pure maths of finding the way (KQ.Sim.Nav): a graph of paths or streets, the shortest way between two
 *          points on it, how much of a route is left from where the hero is, and where the ground arrows go.
 * BUSINESS CONTEXT: PLAY-034 ("the waypoints and navigation of the maps has to be tight and work"): one route feeds the
 *   radar, the full map, the arrows on the ground and the distance, on foot and at the wheel.
 * CONVENTIONS: points are {x, z} in metres; a route is a list of them, first the start, last the goal. A point with
 *   `w` true is reached on foot (the last leg after parking). Nothing here mutates its input.
 * DEPENDENCIES: none (no DOM, no THREE). HOW TO TEST: tests/kampung-quest/nav-route.test.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const Sim = (KQ.Sim = KQ.Sim || {});
  /** Two streets whose ends miss each other by up to this much are joined (a roundabout, a kerb corner). */
  const JOIN = 8;
  /** Streets are cut into pieces no longer than this, so a closed stretch closes only itself (m). */
  const PIECE = 30;
  /** A goal this near is pointed at directly (m). */
  const DIRECT = 7;

  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** A graph from nodes [{x, z}] and edges [[a, b]] with its neighbour lists. */
  function graph(nodes, edges) {
    const adj = nodes.map(() => []);
    edges.forEach(function (e) {
      const len = dist(nodes[e[0]], nodes[e[1]]);
      adj[e[0]].push({ to: e[1], len });
      adj[e[1]].push({ to: e[0], len });
    });
    return { nodes, edges, adj };
  }

  /** The closest point of segment a-b to (x, z): { x, z, d }. */
  function nearestOn(a, b, x, z) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const p = { x: a.x + dx * t, z: a.z + dz * t };
    p.d = Math.hypot(p.x - x, p.z - z);
    return p;
  }

  /** The closest point on the graph to (x, z): { x, z, d, a, b } (a, b = the ends of its edge), or null. */
  function snap(g, x, z) {
    let best = null;
    g.edges.forEach(function (e) {
      const p = nearestOn(g.nodes[e[0]], g.nodes[e[1]], x, z);
      if (!best || p.d < best.d) best = Object.assign(p, { a: e[0], b: e[1] });
    });
    return best;
  }

  /** Ends of the line looked at when the nearest path is behind a wall, and how much farther they may be (m). */
  const LOOK = 8;
  const FARTHER = 18;

  /** Like snap, but to the nearest path that can be walked to in a straight line, when the graph knows its walls. */
  function reach(g, x, z) {
    const first = snap(g, x, z);
    if (!g.clear || !first || first.d < 0.5 || g.clear(first, { x, z })) return first;
    const near = g.edges
      .map((e) =>
        Object.assign(nearestOn(g.nodes[e[0]], g.nodes[e[1]], x, z), { a: e[0], b: e[1] }),
      )
      .filter((p) => p.d < first.d + FARTHER)
      .sort((p, q) => p.d - q.d);
    return near.slice(1, LOOK).find((p) => g.clear(p, { x, z })) || first;
  }

  /** Take the open node with the smallest distance out of the list. */
  function popMin(open, cost) {
    let bi = 0;
    for (let i = 1; i < open.length; i += 1) if (cost[open[i]] < cost[open[bi]]) bi = i;
    return open.splice(bi, 1)[0];
  }

  /** Dijkstra outward from a snapped point: { cost, prev } per node. */
  function spread(g, start) {
    const cost = g.nodes.map(() => Infinity);
    const prev = g.nodes.map(() => -1);
    const open = [];
    [start.a, start.b].forEach(function (n) {
      const d = dist(start, g.nodes[n]);
      if (d < cost[n]) {
        cost[n] = d;
        open.push(n);
      }
    });
    while (open.length) {
      const n = popMin(open, cost);
      g.adj[n].forEach(function (e) {
        const d = cost[n] + e.len;
        if (d >= cost[e.to]) return;
        if (cost[e.to] === Infinity) open.push(e.to);
        cost[e.to] = d;
        prev[e.to] = n;
      });
    }
    return { cost, prev };
  }

  /** Are two snapped points on the same edge? */
  const sameEdge = (s, t) => (s.a === t.a && s.b === t.b) || (s.a === t.b && s.b === t.a);

  /** The shortest way over the graph between two points, from the graph's edge to the graph's edge, or null. */
  function over(g, from, to) {
    const s = reach(g, from.x, from.z);
    const t = reach(g, to.x, to.z);
    if (!s || !t) return null;
    const ends = [
      { x: s.x, z: s.z },
      { x: t.x, z: t.z },
    ];
    if (sameEdge(s, t)) return ends;
    const { cost, prev } = spread(g, s);
    const via = (n) => cost[n] + dist(g.nodes[n], t);
    const last = via(t.a) <= via(t.b) ? t.a : t.b;
    if (cost[last] === Infinity) return null;
    const mid = [];
    for (let n = last; n !== -1; n = prev[n]) mid.unshift({ x: g.nodes[n].x, z: g.nodes[n].z });
    return [ends[0]].concat(mid, [ends[1]]);
  }

  /** Longest new link between two paths (m); a short cut is made only where the way round is this many times longer. */
  const LINK = 45;
  const ROUND = 1.9;

  /** The best new link from one node: a clear straight line to a node that is far round (or not joined at all). */
  function linksFrom(g, n, rules) {
    const a = g.nodes[n];
    const { cost } = spread(g, { x: a.x, z: a.z, a: n, b: n });
    const out = [];
    for (let m = n + 1; m < g.nodes.length; m += 1) {
      const d = dist(a, g.nodes[m]);
      if (d > LINK || cost[m] <= d * ROUND + 4) continue;
      const street = rules.street(a, g.nodes[m]);
      if (cost[m] < Infinity && street) continue;
      if (rules.clear(a, g.nodes[m])) out.push({ e: [n, m], d, street });
    }
    return out;
  }

  /**
   * The same graph with links the townspeople do not need but a hero does: paths that were never joined are joined, and
   * a short cut is made where the way round is much longer. `rules`: clear(a, b) = nothing stands on the line;
   * street(a, b) = the line crosses a street (a short cut never does: children cross at the zebra).
   */
  function mend(g, rules) {
    let out = graph(g.nodes, g.edges);
    const wish = g.nodes.flatMap((p, n) => linksFrom(out, n, rules));
    wish.sort((p, q) => p.street - q.street || p.d - q.d);
    wish.forEach(function (w) {
      const [a, b] = w.e;
      const from = g.nodes[a];
      const now = spread(out, { x: from.x, z: from.z, a, b: a }).cost[b];
      if (now <= w.d * ROUND + 4 || (w.street && now < Infinity)) return; // an earlier link serves
      out = graph(g.nodes, out.edges.concat([w.e]));
    });
    out.clear = rules.clear;
    return out;
  }

  /** Is b on the straight line from a to c (so the route does not need it)? */
  function between(a, b, c) {
    if (Boolean(b.w) !== Boolean(c.w)) return false;
    const p = nearestOn(a, c, b.x, b.z);
    return p.d < 0.05;
  }

  /** The same route without repeated points and points in the middle of a straight. */
  function clean(pts) {
    const out = [];
    pts.forEach(function (p) {
      const last = out[out.length - 1];
      if (last && dist(last, p) < 0.05) return;
      if (out.length > 1 && between(out[out.length - 2], last, p)) out.pop();
      out.push(p);
    });
    return out;
  }

  /** On foot: from the hero to the nearest path, along the paths, and to the goal itself. */
  function walk(g, from, to) {
    const ends = [
      { x: from.x, z: from.z },
      { x: to.x, z: to.z },
    ];
    if (dist(from, to) <= DIRECT && (!g.clear || g.clear(from, to))) return ends;
    const mid = over(g, from, to);
    return clean([ends[0]].concat(mid || [], [ends[1]]));
  }

  /** From the middle of a street to its pavement (m). */
  const KERB = 5;

  /**
   * At the wheel: along the streets to the kerb nearest the goal, then on foot (those points carry `w`). Null when
   * there is no way by street, or when the goal is nearer than the street makes it.
   */
  function drive(roads, paths, from, to) {
    const way = over(roads, from, to);
    if (!way) return null;
    const park = way[way.length - 1];
    if (dist(from, to) <= dist(way[0], from) + dist(park, to)) return null;
    const off = dist(park, to) || 1; // step out on the goal's side of the street, or the walk starts by crossing it
    const kerb = {
      x: park.x + ((to.x - park.x) / off) * KERB,
      z: park.z + ((to.z - park.z) / off) * KERB,
    };
    const rest = off > KERB ? walk(paths, kerb, to) : [to];
    const onFoot = rest.map((p) => ({ x: p.x, z: p.z, w: true }));
    return clean([{ x: from.x, z: from.z }].concat(way, onFoot));
  }

  /** The point `u` metres along a street's own axis. */
  const onStreet = (r, u) => (r.axis === "x" ? { x: u, z: r.at } : { x: r.at, z: u });

  /** Where street r meets street q, along r (null when they do not meet; ends within JOIN are stretched to meet). */
  function meets(r, q) {
    if (r.axis === q.axis) return null;
    const near = (v, s) => v >= s.from - JOIN && v <= s.to + JOIN;
    return near(q.at, r) && near(r.at, q) ? q.at : null;
  }

  /** The stops along a street: its ends, its junctions, and enough points between that no piece is long. */
  function stopsOf(r, all) {
    const at = [r.from, r.to].concat(all.map((q) => meets(r, q)).filter((v) => v !== null));
    at.sort((a, b) => a - b);
    const out = [at[0]];
    at.slice(1).forEach(function (v) {
      const from = out[out.length - 1];
      const n = Math.ceil((v - from) / PIECE);
      for (let i = 1; i <= n; i += 1) out.push(from + ((v - from) * i) / n);
    });
    return out;
  }

  /** The graph of straight streets {axis, at, from, to}. `open(x, z)` false = no driving there. */
  function roadGraph(roads, open) {
    const nodes = [];
    const ids = {};
    const edges = [];
    const idOf = function (p) {
      const key = p.x.toFixed(1) + "," + p.z.toFixed(1);
      if (ids[key] === undefined) ids[key] = nodes.push(p) - 1;
      return ids[key];
    };
    roads.forEach(function (r) {
      const stops = stopsOf(r, roads);
      for (let i = 1; i < stops.length; i += 1) {
        const mid = onStreet(r, (stops[i - 1] + stops[i]) / 2);
        if (open && !open(mid.x, mid.z)) continue;
        edges.push([idOf(onStreet(r, stops[i - 1])), idOf(onStreet(r, stops[i]))]);
      }
    });
    return graph(nodes, edges);
  }

  /** How long a route is (m). */
  function length(pts) {
    let sum = 0;
    for (let i = 1; i < pts.length; i += 1) sum += dist(pts[i - 1], pts[i]);
    return sum;
  }

  /**
   * Where the hero is on a route: { off (m from it), rest (the route from here on, starting at the hero), left (m) }.
   * Of two stretches equally near, the one closer to the goal wins, so walking on never brings an old loop back.
   */
  function follow(pts, x, z) {
    let best = null;
    for (let i = 1; i < pts.length; i += 1) {
      const p = nearestOn(pts[i - 1], pts[i], x, z);
      if (!best || p.d <= best.d + 0.3) best = { i, d: Math.min(p.d, best ? best.d : p.d), p };
    }
    if (!best) return { off: Infinity, rest: [], left: 0 };
    const rest = [{ x, z }].concat(pts.slice(best.i));
    return { off: best.p.d, rest, left: length(rest) };
  }

  /**
   * Where the arrows on the ground go: every `gap` metres counted back from the goal, so they stand still while the hero
   * walks along them; the nearest `max` of them, none closer than `skip` to the hero. Each is {x, z, yaw}.
   */
  function arrows(rest, gap, max, skip) {
    const out = [];
    let left = length(rest);
    for (let i = 1; i < rest.length && out.length < max; i += 1) {
      const a = rest[i - 1];
      const b = rest[i];
      const len = dist(a, b);
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      for (let u = left % gap; u < len && out.length < max; u += gap) {
        const p = { x: a.x + ((b.x - a.x) * u) / len, z: a.z + ((b.z - a.z) * u) / len, yaw };
        if (dist(p, rest[0]) >= skip && left - u > 1) out.push(p);
      }
      left -= len;
    }
    return out;
  }

  /** A distance in words a child can read: "5 m", "40 m", "250 m". */
  function metres(d) {
    const step = d < 20 ? 5 : 10;
    return Math.max(5, Math.round(d / step) * step) + " m";
  }

  Sim.Nav = {
    graph,
    snap,
    over,
    walk,
    drive,
    roadGraph,
    mend,
    clean,
    length,
    follow,
    arrows,
    metres,
    DIRECT,
  };
})(
  typeof window !== "undefined"
    ? (window.KQ = window.KQ || {})
    : (globalThis.KQ = globalThis.KQ || {}),
);
