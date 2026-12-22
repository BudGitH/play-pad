/* ============================================================================
 * FILE: dani-cloth.js
 * PURPOSE: A small cutting table for clothes on a skinned body: cut the body's surface along planes, push it
 *          out, smooth it, find its open edges and draw them on into a hem, a trouser leg or a skirt.
 * BUSINESS CONTEXT: features/kampung-quest-dani-default/requirements.md (AC-4): every outfit fits Dani because
 *   it is cut from Dani, and bends with him because each cloth point keeps the body's own bone weights.
 * HOW IT WORKS: a cloth is { v: [{ p, n, w }], t: [vertex indices] }: position and normal in the T-pose
 *   (metres), and one weight per bone. All functions are pure except `inflate`, `smooth` and `extrude`.
 * DEPENDENCIES: none beyond plain arrays. Used by dani-wear.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  /** Linear blend of two cloth points. */
  function mix(a, b, k) {
    const f = (u, v) => u.map((x, i) => x + (v[i] - x) * k);
    return { p: f(a.p, b.p), n: f(a.n, b.n), w: f(a.w, b.w) };
  }

  /** The part of a cloth where field(point) >= 0, cut straight through the triangles on the line. */
  function clip(M, field) {
    const d = M.v.map(field);
    const out = { v: [], t: [] };
    const kept = new Map();
    const keep = function (key, make) {
      if (!kept.has(key)) kept.set(key, out.v.push(make()) - 1);
      return kept.get(key);
    };
    const cut = (a, b) => {
      const [i, j] = a < b ? [a, b] : [b, a];
      return keep(i * M.v.length + j + M.v.length, () => mix(M.v[i], M.v[j], d[i] / (d[i] - d[j])));
    };
    for (let k = 0; k < M.t.length; k += 3) {
      const poly = [];
      for (let e = 0; e < 3; e += 1) {
        const a = M.t[k + e];
        const b = M.t[k + ((e + 1) % 3)];
        if (d[a] >= 0) poly.push(keep(a, () => M.v[a]));
        if (d[a] >= 0 !== d[b] >= 0) poly.push(cut(a, b));
      }
      for (let e = 2; e < poly.length; e += 1) out.t.push(poly[0], poly[e - 1], poly[e]);
    }
    return out;
  }

  /** A deep copy, so a garment can be moved without moving the body it was cut from. */
  function copy(M) {
    return {
      v: M.v.map((q) => ({ p: q.p.slice(), n: q.n.slice(), w: q.w.slice() })),
      t: M.t.slice(),
    };
  }

  /** Push every point out along its normal by `by` metres (a number, or a function of the point). */
  function inflate(M, by) {
    const f = typeof by === "function" ? by : () => by;
    M.v.forEach(function (q) {
      const k = f(q);
      q.p = q.p.map((x, c) => x + q.n[c] * k);
    });
    return M;
  }

  /** Directed edges that belong to one triangle only: the open rims. Map: from -> to. */
  function rimEdges(M) {
    const seen = new Set();
    const n = M.v.length;
    const each = (fn) => {
      for (let k = 0; k < M.t.length; k += 3)
        for (let e = 0; e < 3; e += 1) fn(M.t[k + e], M.t[k + ((e + 1) % 3)]);
    };
    each((a, b) => seen.add(a * n + b));
    const next = new Map();
    each((a, b) => {
      if (!seen.has(b * n + a)) next.set(a, b);
    });
    return next;
  }

  /** The open rims as closed rings of vertex indices. */
  function loops(M) {
    const next = rimEdges(M);
    const out = [];
    while (next.size) {
      const start = next.keys().next().value;
      const ring = [];
      for (let a = start; next.has(a); ) {
        ring.push(a);
        const b = next.get(a);
        next.delete(a);
        a = b;
      }
      if (ring.length > 4) out.push(ring);
    }
    return out;
  }

  /** The rings whose middle passes a test on [x, y, z]. */
  function loopsWhere(M, test) {
    const mid = (r) => [0, 1, 2].map((c) => r.reduce((s, i) => s + M.v[i].p[c], 0) / r.length);
    return loops(M).filter((r) => test(mid(r)));
  }

  /** Average each point with its neighbours (the rims stay), to iron creases out. */
  function smooth(M, rounds) {
    const fixed = rimEdges(M);
    const near = M.v.map(() => new Set());
    for (let k = 0; k < M.t.length; k += 1) {
      const e = k % 3;
      const b = M.t[k - e + ((e + 1) % 3)];
      near[M.t[k]].add(b);
      near[b].add(M.t[k]);
    }
    for (let r = 0; r < rounds; r += 1) {
      const p = M.v.map((q) => q.p);
      M.v.forEach(function (q, i) {
        if (fixed.has(i) || !near[i].size) return;
        const s = [0, 0, 0];
        near[i].forEach((j) => p[j].forEach((x, c) => (s[c] += x / near[i].size)));
        q.p = q.p.map((x, c) => (x + s[c]) / 2);
      });
    }
    return M;
  }

  /**
   * Grow the cloth from a ring: each step makes a new ring from the first one with
   * make(point, step) -> { p, w? }. Returns the last ring.
   */
  function extrude(M, ring, steps, make) {
    const from = ring.map((i) => M.v[i]);
    let prev = ring;
    steps.forEach(function (step) {
      const now = from.map(function (q) {
        const m = make(q, step);
        return M.v.push({ p: m.p, n: q.n.slice(), w: (m.w || q.w).slice() }) - 1;
      });
      now.forEach(function (_, i) {
        const j = (i + 1) % now.length;
        M.t.push(prev[j], prev[i], now[i], prev[j], now[i], now[j]);
      });
      prev = now;
    });
    return prev;
  }

  /** Turn a rim inwards by `depth`, so a hem has an edge with some thickness. */
  function hem(M, ring, depth) {
    normals(M);
    return extrude(M, ring, [depth], (q, k) => ({ p: q.p.map((x, c) => x - q.n[c] * k) }));
  }

  /** Smooth normals from the triangles. */
  function normals(M) {
    M.v.forEach((q) => (q.n = [0, 0, 0]));
    for (let k = 0; k < M.t.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((e) => M.v[M.t[k + e]]);
      const u = b.p.map((x, i) => x - a.p[i]);
      const v = c.p.map((x, i) => x - a.p[i]);
      const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      [a, b, c].forEach((q) => f.forEach((x, i) => (q.n[i] += x)));
    }
    M.v.forEach(function (q) {
      const l = Math.hypot(...q.n) || 1;
      q.n = q.n.map((x) => x / l);
    });
    return M;
  }

  /** One cloth from a geometry with seam copies: points at the same place become one. */
  function weld(position, index, weightsOf) {
    const at = new Map();
    const M = { v: [], t: [] };
    const id = [];
    for (let i = 0; i < position.count; i += 1) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)];
      const key = p.map((x) => Math.round(x * 1e4)).join();
      if (!at.has(key)) at.set(key, M.v.push({ p, n: [0, 0, 0], w: weightsOf(i) }) - 1);
      id.push(at.get(key));
    }
    for (let k = 0; k < index.count; k += 3) {
      const t = [0, 1, 2].map((e) => id[index.getX(k + e)]);
      if (t[0] !== t[1] && t[1] !== t[2] && t[2] !== t[0]) M.t.push(...t);
    }
    return normals(M);
  }

  F.Cloth = { clip, copy, inflate, smooth, loopsWhere, extrude, hem, normals, weld };
})((window.KQ = window.KQ || {}));
