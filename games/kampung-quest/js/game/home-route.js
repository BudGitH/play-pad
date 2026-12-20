/* ============================================================================
 * FILE: home-route.js
 * PURPOSE: Walking routes inside the flat (G.HomeRoute.path): a small grid search over the home's own colliders,
 *          so the family (and the hero walking to the table) go round the sofa, the chairs, the kitchen divider
 *          and the low tables instead of along hand-placed waypoints that pushed people into walls.
 * BUSINESS CONTEXT: kids saw characters "moving back and forth" in the homes: a person whose route ran into a
 *   collider slid along it, was pushed back and never arrived (features/kampung-quest-quality/). A real route
 *   always ends where it says, so people settle.
 * DEPENDENCIES: the home's colliders (world/home.js: `home.colliders`, boxes with minX / maxX / minZ / maxZ).
 *   No THREE; pure arithmetic on the colliders, cached per home.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  /** Grid cell size (m), the body radius kept clear, and the flat's local extent (shell x 2.4-13.6, z -10.4-0.2). */
  const CELL = 0.2;
  const CLEAR = 0.31;
  const BOX = { x0: 2.4, z0: -10.4, x1: 13.6, z1: 0.2 };
  const NX = Math.round((BOX.x1 - BOX.x0) / CELL);
  const NZ = Math.round((BOX.z1 - BOX.z0) / CELL);
  const DIRS = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  /** Is a circle at (x, z) (world) touching a collider box? */
  function touches(c, x, z) {
    const dx = Math.max(c.minX - x, 0, x - c.maxX);
    const dz = Math.max(c.minZ - z, 0, z - c.maxZ);
    return dx * dx + dz * dz < CLEAR * CLEAR;
  }

  /** The blocked grid of a home (built once, kept on the home): 1 = a body cannot stand there. */
  function gridOf(home) {
    if (home.routeGrid) return home.routeGrid;
    const o = home.origin;
    const g = new Uint8Array(NX * NZ);
    for (let j = 0; j < NZ; j += 1) {
      for (let i = 0; i < NX; i += 1) {
        const x = o.x + BOX.x0 + (i + 0.5) * CELL;
        const z = o.z + BOX.z0 + (j + 0.5) * CELL;
        g[j * NX + i] = home.colliders.some((c) => touches(c, x, z)) ? 1 : 0;
      }
    }
    home.routeGrid = g;
    return g;
  }

  /** Grid cell of a world point (clamped into the grid). */
  function cellOf(home, p) {
    const o = home.origin;
    const i = Math.min(NX - 1, Math.max(0, Math.floor((p.x - o.x - BOX.x0) / CELL)));
    const j = Math.min(NZ - 1, Math.max(0, Math.floor((p.z - o.z - BOX.z0) / CELL)));
    return { i, j };
  }

  /** World centre of a cell. */
  function centre(home, c) {
    const o = home.origin;
    return { x: o.x + BOX.x0 + (c.i + 0.5) * CELL, z: o.z + BOX.z0 + (c.j + 0.5) * CELL };
  }

  /** The free cell nearest to cell `c` on the square ring of radius r around it, or null. */
  function freeOnRing(grid, c, r) {
    let best = null;
    for (let dj = -r; dj <= r; dj += 1) {
      const step = Math.abs(dj) === r ? 1 : Math.max(1, 2 * r);
      for (let di = -r; di <= r; di += step) {
        const i = c.i + di;
        const j = c.j + dj;
        const d = di * di + dj * dj;
        const free = i >= 0 && j >= 0 && i < NX && j < NZ && !grid[j * NX + i];
        if (free && (!best || d < best.d)) best = { i, j, d };
      }
    }
    return best;
  }

  /** The nearest free cell to a cell (itself when free), searched in growing squares. */
  function nearestFree(grid, c) {
    for (let r = 0; r < 12; r += 1) {
      const hit = freeOnRing(grid, c, r);
      if (hit) return hit;
    }
    return c;
  }

  /** Cheapest routes from a free cell to every cell it can reach (Dijkstra over 8 neighbours). */
  function explore(grid, a) {
    const dist = new Float32Array(NX * NZ).fill(Infinity);
    const from = new Int32Array(NX * NZ).fill(-1);
    const open = [a.j * NX + a.i];
    dist[open[0]] = 0;
    while (open.length) {
      let k = 0;
      open.forEach((n, idx) => (k = dist[n] < dist[open[k]] ? idx : k));
      relax(grid, open.splice(k, 1)[0], dist, from, open);
    }
    return { dist, from };
  }

  /** The reached cell nearest (as the crow flies) to a world point: where the way ends when the point is not reachable. */
  function nearestReached(home, dist, to) {
    let best = -1;
    let bd = Infinity;
    for (let n = 0; n < dist.length; n += 1) {
      if (dist[n] === Infinity) continue;
      const c = centre(home, { i: n % NX, j: Math.floor(n / NX) });
      const d = (c.x - to.x) * (c.x - to.x) + (c.z - to.z) * (c.z - to.z);
      if (d < bd - 1e-6 || (Math.abs(d - bd) <= 1e-6 && dist[n] < dist[best])) {
        bd = d;
        best = n;
      }
    }
    return best;
  }

  /** The cells from the start to cell `end`, in order. */
  function trace(from, end) {
    const cells = [];
    for (let n = end; n >= 0; n = from[n]) cells.unshift({ i: n % NX, j: Math.floor(n / NX) });
    return cells;
  }

  /** Relax the neighbours of a cell. */
  function relax(grid, cur, dist, from, open) {
    const ci = cur % NX;
    const cj = Math.floor(cur / NX);
    DIRS.forEach((d) => {
      const i = ci + d[0];
      const j = cj + d[1];
      if (i < 0 || j < 0 || i >= NX || j >= NZ || grid[j * NX + i]) return;
      if (d[2] > 1 && (grid[cj * NX + i] || grid[j * NX + ci])) return; // no cutting a corner
      const n = j * NX + i;
      const nd = dist[cur] + d[2];
      if (nd >= dist[n]) return;
      if (dist[n] === Infinity) open.push(n);
      dist[n] = nd;
      from[n] = cur;
    });
  }

  /** Is the straight line between two cells free? */
  function clear(grid, a, b) {
    const n = Math.max(Math.abs(b.i - a.i), Math.abs(b.j - a.j)) * 2 || 1;
    for (let s = 0; s <= n; s += 1) {
      const i = Math.round(a.i + ((b.i - a.i) * s) / n);
      const j = Math.round(a.j + ((b.j - a.j) * s) / n);
      if (grid[j * NX + i]) return false;
    }
    return true;
  }

  /** Pull the string tight: keep only the cells where the way has to turn. */
  function pull(grid, cells) {
    const out = [];
    let at = 0;
    while (at < cells.length - 1) {
      let far = cells.length - 1;
      while (far > at + 1 && !clear(grid, cells[at], cells[far])) far -= 1;
      out.push(cells[far]);
      at = far;
    }
    return out;
  }

  /**
   * The waypoints from `from` to `to` (world points, the start left out), round everything in the flat. The last
   * waypoint is the free spot nearest to `to` (a seat itself is inside its furniture, so the way ends beside it).
   * Falls back to `[to]` when there is no way (a person is then walked straight, as before).
   */
  function path(home, from, to) {
    const grid = gridOf(home);
    const start = cellOf(home, from);
    const a = nearestFree(grid, start);
    const { dist, from: back } = explore(grid, a);
    const end = nearestReached(home, dist, to);
    const pts = pull(grid, trace(back, end)).map((c) => centre(home, c));
    if (grid[start.j * NX + start.i]) pts.unshift(centre(home, a)); // inside furniture: step out first
    const cell = cellOf(home, to);
    const exact = !grid[cell.j * NX + cell.i] && dist[cell.j * NX + cell.i] < Infinity;
    if (exact && pts.length) pts[pts.length - 1] = { x: to.x, z: to.z };
    else if (!pts.length) pts.push(exact ? { x: to.x, z: to.z } : centre(home, a));
    return doorway(home, from).concat(pts);
  }

  /** Somebody still in the corridor first goes in through the flat's door (local x 8.6). */
  function doorway(home, from) {
    const o = home.origin;
    if (from.z - o.z <= 0.15) return [];
    return [
      { x: o.x + 8.6, z: o.z + 0.5 },
      { x: o.x + 8.6, z: o.z - 0.6 },
    ];
  }

  G.HomeRoute = { path, gridOf, cellOf, CELL };
})((window.KQ = window.KQ || {}));
