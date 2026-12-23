/* ============================================================================
 * FILE: simplify.mjs
 * PURPOSE: Reduce the triangles of a traced vehicle to a budget: edge collapses in order of the damage they do
 *          (quadric error, Garland and Heckbert 1997), with the borders between colours and between moving parts
 *          held like edges of the model. PLAY-032, step 4 of the house rules
 *          (features/kampung-quest-hero-model/models/MODELING.md).
 * USAGE: node simplify.mjs <in.json> <out.json>   (called by models/game.py)
 *   in:  { budgets: [triangles drawn, ...], pieces: [{ p: base64 float32 xyz, t: base64 uint32 triangles,
 *          g: base64 uint16 group of each triangle, w: [weight of each group], b: [how hard its borders are held], times: how often it is drawn,
 *          twin: true when it is the left half of a mirrored piece }] }
 *   out: [{ pieces: [{ p, t, g }], drawn }] one entry per budget, the budgets going down
 *   All pieces share one queue, so the triangles go where they are seen most.
 * DEPENDENCIES: node only.
 * ========================================================================== */
import { readFileSync, writeFileSync } from "node:fs";

/** How strongly a border between two groups is held, against the surface itself. */
const BORDER = 4;
/** A collapse may turn a triangle by no more than this (cosine). */
const FLIP = 0.35;
/** On the middle plane of a mirrored half (m). */
const MID = 1e-4;

/** Base64 to a typed array. */
function open(text, Type) {
  const b = Buffer.from(text, "base64");
  return new Type(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}
/** A typed array to base64. */
const shut = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString("base64");

/** Normal (unit) and doubled area of the triangle a, b, c given as xyz. */
function face(a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(n[0], n[1], n[2]);
  return l > 1e-14 ? [n[0] / l, n[1] / l, n[2] / l, l] : [0, 0, 0, 0];
}

/** Add the plane through q with unit normal n, weight w, to the quadric at offset o (10 numbers). */
function addPlane(Q, o, n, q, w) {
  const d = -(n[0] * q[0] + n[1] * q[1] + n[2] * q[2]);
  const k = [n[0], n[1], n[2], d];
  let at = o;
  for (let i = 0; i < 4; i += 1) for (let j = i; j < 4; j += 1) Q[at++] += w * k[i] * k[j];
}

/** The error of a quadric (10 numbers) at a point. */
function errorAt(q, [x, y, z]) {
  const a = q[0] * x * x + q[4] * y * y + q[7] * z * z + q[9];
  return Math.max(
    0,
    a + 2 * (q[1] * x * y + q[2] * x * z + q[3] * x + q[5] * y * z + q[6] * y + q[8] * z),
  );
}

/** The point with the least error, or null when it is not well defined. */
function best(q) {
  const [a, b, c, d, e, f, g, h, i] = q;
  const A = e * h - f * f;
  const B = c * f - b * h;
  const C = b * f - c * e;
  const det = a * A + b * B + c * C;
  const size = a + e + h;
  if (Math.abs(det) < 1e-4 * size * size * size) return null;
  const D = a * h - c * c;
  const E = b * c - a * f;
  const G = a * e - b * b;
  return [
    -(A * d + B * g + C * i) / det,
    -(B * d + D * g + E * i) / det,
    -(C * d + E * g + G * i) / det,
  ];
}

/** A smallest-first queue of [cost, piece, a, b, stamp a, stamp b]. */
class Queue {
  constructor() {
    this.h = [];
  }
  /** Add an entry. */
  push(x) {
    const h = this.h;
    let i = h.push(x) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (h[up][0] <= x[0]) break;
      h[i] = h[up];
      i = up;
    }
    h[i] = x;
  }
  /** Take the smallest entry. */
  pop() {
    const h = this.h;
    const top = h[0];
    const x = h.pop();
    if (h.length) this.sink(x);
    return top;
  }
  /** Put x in at the top and let it sink to its place. */
  sink(x) {
    const h = this.h;
    let i = 0;
    for (;;) {
      let k = 2 * i + 1;
      if (k >= h.length) break;
      if (k + 1 < h.length && h[k + 1][0] < h[k][0]) k += 1;
      if (h[k][0] >= x[0]) break;
      h[i] = h[k];
      i = k;
    }
    h[i] = x;
  }
}

/** One piece being reduced: points, live triangles, the triangles round each point, quadrics. */
class Piece {
  constructor(d) {
    this.p = Float64Array.from(open(d.p, Float32Array));
    this.t = open(d.t, Uint32Array).slice();
    this.g = open(d.g, Uint16Array);
    this.w = d.w;
    this.b = d.b;
    this.times = d.times;
    this.twin = d.twin;
    this.live = new Uint8Array(this.t.length / 3).fill(1);
    this.stamp = new Uint32Array(this.p.length / 3);
    this.round = Array.from(this.stamp, () => new Set());
    this.t.forEach((v, k) => this.round[v].add(Math.floor(k / 3)));
    this.Q = new Float64Array((this.p.length / 3) * 10);
    this.quadrics();
  }
  /** A point as xyz. */
  at(v) {
    return [this.p[3 * v], this.p[3 * v + 1], this.p[3 * v + 2]];
  }
  /** The corners of triangle f. */
  corners(f) {
    return [this.t[3 * f], this.t[3 * f + 1], this.t[3 * f + 2]];
  }
  /** Fill the quadrics from the faces and from the borders between groups. */
  quadrics() {
    const edges = new Map();
    for (let f = 0; f < this.live.length; f += 1) {
      const c = this.corners(f);
      const n = face(...c.map((v) => this.at(v)));
      const w = this.w[this.g[f]];
      c.forEach((v) => addPlane(this.Q, v * 10, n, this.at(v), n[3] * w));
      for (let k = 0; k < 3; k += 1) this.edge(edges, f, n, c[k], c[(k + 1) % 3]);
    }
    edges.forEach((list) => this.border(list));
  }
  /** Note that triangle f has the edge a-b. */
  edge(edges, f, n, a, b) {
    const key = a < b ? a * 2097152 + b : b * 2097152 + a;
    if (!edges.has(key)) edges.set(key, []);
    edges.get(key).push({ f, n, a, b });
  }
  /** Hold an edge that is open, crowded or between two groups. */
  border(list) {
    const same = list.length === 2 && this.g[list[0].f] === this.g[list[1].f];
    if (same) return;
    const { a, b } = list[0];
    const p = this.at(a);
    const q = this.at(b);
    if (this.twin && Math.abs(p[0]) < MID && Math.abs(q[0]) < MID) return; // the seam of the two halves
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const len = Math.hypot(...d) || 1e-9;
    const hold = BORDER * Math.max(...list.map(({ f }) => this.b[this.g[f]]));
    list.forEach(({ f, n }) => {
      const m = [
        (d[1] * n[2] - d[2] * n[1]) / len,
        (d[2] * n[0] - d[0] * n[2]) / len,
        (d[0] * n[1] - d[1] * n[0]) / len,
      ];
      const w = (len * len * hold * this.w[this.g[f]]) / list.length;
      [a, b].forEach((v) => addPlane(this.Q, v * 10, m, p, w));
    });
  }
  /** The points joined to v by a live triangle. */
  around(v) {
    const out = new Set();
    this.round[v].forEach((f) => this.corners(f).forEach((c) => c !== v && out.add(c)));
    return out;
  }
  /** Where a and b would meet, and the cost: [cost, xyz]. */
  meet(a, b) {
    const q = Array.from({ length: 10 }, (_, k) => this.Q[a * 10 + k] + this.Q[b * 10 + k]);
    const p = this.at(a);
    const r = this.at(b);
    const mid = p.map((v, k) => (v + r[k]) / 2);
    const span = Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]);
    const spots = this.allowed([best(q), mid, p, r], p, r, mid, span);
    let out = [Infinity, null];
    spots.forEach((s) => {
      const e = errorAt(q, s);
      if (e < out[0]) out = [e, s];
    });
    out[0] += 1e-9 * span * span; // among equals the short ones go first
    return out;
  }
  /** The places where two points may meet: near them, and on the middle plane if one of them is. */
  allowed(spots, p, r, mid, span) {
    const close = (s) => s && Math.hypot(s[0] - mid[0], s[1] - mid[1], s[2] - mid[2]) < span * 1.5;
    const on = [p, r].filter((s) => this.twin && Math.abs(s[0]) < MID);
    if (!on.length) return spots.filter(close).filter((s) => !this.twin || s[0] > MID);
    return spots
      .filter(close)
      .map((s) => [0, s[1], s[2]])
      .concat(on);
  }
  /** Would the triangles round v (not those with `other`) stay the right way up if v moved to s? */
  keeps(v, other, s) {
    for (const f of this.round[v]) {
      const c = this.corners(f);
      if (c.includes(other)) continue;
      const was = face(...c.map((k) => this.at(k)));
      const now = face(...c.map((k) => (k === v ? s : this.at(k))));
      if (!was[3]) continue;
      if (now[3] < 1e-10 || was[0] * now[0] + was[1] * now[1] + was[2] * now[2] < FLIP)
        return false;
    }
    return true;
  }
  /** May a and b be joined at s without folding or pinching the surface? */
  sound(a, b, s) {
    const near = this.around(b);
    let shared = 0;
    this.around(a).forEach((v) => (shared += near.has(v) ? 1 : 0));
    let faces = 0;
    this.round[a].forEach((f) => (faces += this.round[b].has(f) ? 1 : 0));
    return shared === faces && this.keeps(a, b, s) && this.keeps(b, a, s);
  }
  /** Join b into a at s; returns how many triangles went. */
  join(a, b, s) {
    let gone = 0;
    this.p.set(s, 3 * a);
    for (let k = 0; k < 10; k += 1) this.Q[a * 10 + k] += this.Q[b * 10 + k];
    this.round[b].forEach((f) => {
      const c = this.corners(f);
      if (c.includes(a)) {
        this.live[f] = 0;
        gone += 1;
        c.forEach((v) => v !== b && this.round[v].delete(f));
      } else {
        this.t[3 * f + c.indexOf(b)] = a;
        this.round[a].add(f);
      }
    });
    this.round[b].clear();
    this.stamp[a] += 1;
    this.stamp[b] += 1;
    return gone;
  }
  /** What is left, with unused points dropped. */
  result() {
    const map = new Map();
    const p = [];
    const t = [];
    const g = [];
    this.live.forEach((on, f) => {
      if (!on) return;
      g.push(this.g[f]);
      this.corners(f).forEach((v) => {
        if (!map.has(v)) {
          map.set(v, map.size);
          p.push(...this.at(v));
        }
        t.push(map.get(v));
      });
    });
    return {
      p: shut(Float32Array.from(p)),
      t: shut(Uint32Array.from(t)),
      g: shut(Uint16Array.from(g)),
    };
  }
}

/** Queue the collapse of an edge. */
function offer(queue, pieces, k, a, b) {
  const q = pieces[k];
  const [cost, s] = q.meet(a, b);
  if (s) queue.push([cost, k, a, b, q.stamp[a], q.stamp[b], s]);
}

/** Queue every edge of every piece. */
function fill(queue, pieces) {
  pieces.forEach((q, k) =>
    q.round.forEach((_, a) => q.around(a).forEach((b) => a < b && offer(queue, pieces, k, a, b))),
  );
}

/** Collapse edges until no more than `budget` triangles are drawn. */
function reduce(queue, pieces, state, budget) {
  while (state.drawn > budget && queue.h.length) {
    const [, k, a, b, sa, sb, s] = queue.pop();
    const q = pieces[k];
    if (q.stamp[a] !== sa || q.stamp[b] !== sb || !q.sound(a, b, s)) continue;
    state.drawn -= q.join(a, b, s) * q.times;
    q.around(a).forEach((c) => offer(queue, pieces, k, a, c));
  }
}

const job = JSON.parse(readFileSync(process.argv[2], "utf8"));
const pieces = job.pieces.map((d) => new Piece(d));
const queue = new Queue();
const state = { drawn: pieces.reduce((n, q) => n + q.live.length * q.times, 0) };
fill(queue, pieces);
const out = job.budgets.map((budget) => {
  reduce(queue, pieces, state, budget);
  return { pieces: pieces.map((q) => q.result()), drawn: state.drawn };
});
writeFileSync(process.argv[3], JSON.stringify(out));
