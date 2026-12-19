// Browser-side helpers for tests/kampung-quest-walkable.spec.mjs (added with page.addInitScript): a flood fill of
// the free floor for the hero's body circle, a shortest route over it, and a walker that steers along the route with
// the camera-relative stick (Input.move is replaced for the walk and always restored). Exposes window.__tools.
(function () {
  "use strict";
  const G = () => window.KQ.Game;
  const R = () => G().Player.RADIUS;
  const DIRS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  /** The free-cell grid (step metres) over the bounds of `cols`: a cell is free when the body circle fits. */
  function grid(cols, step) {
    const b = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
    cols.forEach((c) => {
      b.x0 = Math.min(b.x0, c.minX);
      b.x1 = Math.max(b.x1, c.maxX);
      b.z0 = Math.min(b.z0, c.minZ);
      b.z1 = Math.max(b.z1, c.maxZ);
    });
    const nx = Math.ceil((b.x1 - b.x0) / step);
    const nz = Math.ceil((b.z1 - b.z0) / step);
    const free = new Uint8Array(nx * nz);
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        free[i * nz + j] = G().Collide.blockedAt(cols, b.x0 + i * step, b.z0 + j * step, R() + 0.06)
          ? 0
          : 1;
    return { b, nx, nz, free, step };
  }

  const cell = (g, x, z) => [Math.round((x - g.b.x0) / g.step), Math.round((z - g.b.z0) / g.step)];
  const inGrid = (g, i, j) => i >= 0 && j >= 0 && i < g.nx && j < g.nz;

  /** Flood one component from (i, j): marks `comp` with `id`, returns its cell count. */
  function flood(g, comp, i, j, id) {
    const q = [[i, j]];
    comp[i * g.nz + j] = id;
    let n = 0;
    while (q.length) {
      const [a, c] = q.pop();
      n++;
      DIRS.forEach(([da, dc]) => {
        if (!inGrid(g, a + da, c + dc)) return;
        const k = (a + da) * g.nz + c + dc;
        if (comp[k] >= 0 || !g.free[k]) return;
        comp[k] = id;
        q.push([a + da, c + dc]);
      });
    }
    return n;
  }

  /** Connected components of the free cells: { comp: Int32Array (id per cell, -1 = blocked), sizes: [cells] }. */
  function components(g) {
    const comp = new Int32Array(g.nx * g.nz).fill(-1);
    const sizes = [];
    for (let i = 0; i < g.nx; i++)
      for (let j = 0; j < g.nz; j++)
        if (comp[i * g.nz + j] < 0 && g.free[i * g.nz + j])
          sizes.push(flood(g, comp, i, j, sizes.length));
    return { comp, sizes };
  }

  /** The component id under a world point. */
  const compAt = (g, comp, p) => comp[cell(g, p.x, p.z).reduce((a, c) => a * g.nz + c)];

  /** Breadth-first search from `from` to `to` over free cells: the cell indices walked, or null. */
  function search(g, from, to) {
    const [si, sj] = cell(g, from.x, from.z);
    const [ti, tj] = cell(g, to.x, to.z);
    const prev = new Int32Array(g.nx * g.nz).fill(-2);
    const q = [[si, sj]];
    prev[si * g.nz + sj] = -1;
    for (let h = 0; h < q.length && prev[ti * g.nz + tj] === -2; h++) {
      const [a, c] = q[h];
      DIRS.forEach(([da, dc]) => {
        if (!inGrid(g, a + da, c + dc)) return;
        const k = (a + da) * g.nz + c + dc;
        if (prev[k] !== -2 || !g.free[k]) return;
        prev[k] = a * g.nz + c;
        q.push([a + da, c + dc]);
      });
    }
    return prev[ti * g.nz + tj] === -2 ? null : { prev, end: ti * g.nz + tj };
  }

  /** The route over the grid as world points, start first, or null when there is none. */
  function route(g, from, to) {
    const hit = search(g, from, to);
    if (!hit) return null;
    const out = [];
    for (let k = hit.end; k >= 0; k = hit.prev[k])
      out.push({ x: g.b.x0 + Math.floor(k / g.nz) * g.step, z: g.b.z0 + (k % g.nz) * g.step });
    return out.reverse();
  }

  /** Can the body walk the straight line from the hero to t (sampled every 5 cm)? */
  function lineClear(cols, p, t) {
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    for (let u = 0.1; u < d; u += 0.05)
      if (
        G().Collide.blockedAt(
          cols,
          p.x + ((t.x - p.x) * u) / d,
          p.z + ((t.z - p.z) * u) / d,
          R() + 0.01,
        )
      )
        return false;
    return true;
  }

  /** The furthest route point (within 1.2 m, from index `at`) the hero can walk to in a straight line. */
  function carrot(path, at, p, cols) {
    for (let k = Math.min(path.length - 1, at + 24); k > at; k--) {
      const d = Math.hypot(path[k].x - p.x, path[k].z - p.z);
      if (d <= 1.2 && lineClear(cols, p, path[k])) return k;
    }
    return Math.hypot(path[at].x - p.x, path[at].z - p.z) < 0.3
      ? Math.min(path.length - 1, at + 1)
      : at;
  }

  /** The camera-relative stick that walks the hero towards (tx, tz) (Player.desiredVelocity inverted). */
  function stick(p, tx, tz) {
    const len = Math.hypot(tx - p.x, tz - p.z) || 1;
    const vx = (tx - p.x) / len;
    const vz = (tz - p.z) / len;
    const yaw = G().Camera.state.yaw;
    return {
      x: -Math.cos(yaw) * vx + Math.sin(yaw) * vz,
      y: Math.sin(yaw) * vx + Math.cos(yaw) * vz,
      mag: 1,
      run: false,
    };
  }

  /** Walk the hero to `to` over the colliders `cols`; { ok, steps } or { ok: false, why, at, near }. */
  function walk(to, cols) {
    const P = G().S.player;
    const path = route(grid(cols, 0.05), P.pos, to);
    if (!path) return { ok: false, why: "no route" };
    const real = G().Input.move;
    let at = 0;
    let steps = 0;
    try {
      for (; steps < 2400 && Math.hypot(to.x - P.pos.x, to.z - P.pos.z) >= 0.25; steps++) {
        at = carrot(path, at, P.pos, cols);
        const move = stick(P.pos, path[at].x, path[at].z);
        G().Input.move = () => move;
        window.__kq.step(17, true); // one frame: the camera turns behind the hero between decisions
      }
    } finally {
      G().Input.move = real;
    }
    const ok = Math.hypot(to.x - P.pos.x, to.z - P.pos.z) < 0.25;
    return ok ? { ok, steps } : { ok, why: "gave up", steps, at: { x: P.pos.x, z: P.pos.z } };
  }

  window.__tools = { grid, components, compAt, route, walk };
})();
