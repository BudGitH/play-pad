/* The crowd's bodies: join each body and head piece of js/figures/crowd-cast.js from the villager kit, thin it to
 * its triangle budget and write js/figures/crowd-body-data.js.
 * Run: node features/kampung-quest-villagers/tools/crowd-lod.mjs   (after models/kit.py; about 20 s)
 * Thinning is a half-edge collapse (Garland-Heckbert quadrics): a point only ever moves onto a neighbour, so every
 * kept point still has its own exact skin weights, picture place and colour zone, and a border between two
 * colours can only be shortened along itself. */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const HERE = dirname(fileURLToPath(import.meta.url));
const FIG = join(HERE, "../../../games/kampung-quest/js/figures");
const window = {};
const box = vm.createContext({ window, atob, console });
[
  "helmet-data.js",
  "helmets.js",
  "villager-kit-data.js",
  "villager-mesh.js",
  "folk-builds.js",
  "crowd-cast.js",
].forEach((f) => vm.runInContext(readFileSync(join(FIG, f), "utf8"), box));
const F = window.KQ.Figures;
const extra = JSON.parse(readFileSync(join(HERE, "../models/crowd-pieces.json"), "utf8"));
Object.assign(F.VillagerKit.pieces, extra);
const ZONES = F.VillagerKit.zones;
const BONES = F.VillagerKit.bones;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(dot(a, a));

/** The quadric of a plane through p with unit normal n, weighted. */
function plane(n, p, w) {
  const d = -dot(n, p);
  const v = [n[0], n[1], n[2], d];
  const q = [];
  for (let i = 0; i < 4; i += 1) for (let j = i; j < 4; j += 1) q.push(w * v[i] * v[j]);
  return q;
}
const errorAt = (q, [x, y, z]) =>
  q[0] * x * x +
  2 * q[1] * x * y +
  2 * q[2] * x * z +
  2 * q[3] * x +
  q[4] * y * y +
  2 * q[5] * y * z +
  2 * q[6] * y +
  q[7] * z * z +
  2 * q[8] * z +
  q[9];
const addTo = (a, b, k = 1) => b.forEach((v, i) => (a[i] += v * k));

/** Points welded by place; corners keep their own seams. */
function weld(m) {
  const seen = new Map();
  const of = [];
  const pts = [];
  for (let i = 0; i < m.zone.length; i += 1) {
    const p = m.position.slice(i * 3, i * 3 + 3);
    const key = p.map((v) => Math.round(v * 1e5)).join();
    if (!seen.has(key)) seen.set(key, pts.push(p) - 1);
    of.push(seen.get(key));
  }
  return { of, pts };
}

/** How much a point matters: the face and the outline of the head most, the soles least. */
function worth(p) {
  if (p[1] < 0.03) return 0.5;
  return 1;
}

/** How much of a corner belongs to some bones: heads are looked at and hands are thin, so both keep more shape. */
const share = (m, c, bones) => {
  let w = 0;
  for (let k = 0; k < 4; k += 1)
    if (bones.test(BONES[m.bones[c * 4 + k]])) w += m.shares[c * 4 + k] / 255;
  return w;
};

/** Skin weights of a corner as one number per bone. */
function weightsOf(m, c) {
  const w = new Float32Array(BONES.length);
  for (let k = 0; k < 4; k += 1) w[m.bones[c * 4 + k]] += m.shares[c * 4 + k] / 255;
  return w;
}

/** One mesh being thinned. */
class Thin {
  constructor(m) {
    this.m = m;
    const { of, pts } = weld(m);
    this.of = of;
    this.pts = pts;
    this.faces = [];
    for (let k = 0; k < m.index.length; k += 3) {
      const f = [m.index[k], m.index[k + 1], m.index[k + 2]];
      const [a, b, c] = f.map((v) => of[v]);
      if (a !== b && b !== c && a !== c) this.faces.push(f);
    }
    this.at = pts.map(() => new Set());
    this.faces.forEach((f, i) => f.forEach((c) => this.at[of[c]].add(i)));
    this.count = this.faces.length;
    this.stamp = pts.map(() => 0);
    this.corner = pts.map(() => -1);
    of.forEach((v, c) => (this.corner[v] = c));
    this.quadrics();
    this.heap = [];
    pts.forEach((_, v) => this.around(v).forEach((u) => this.offer(v, u)));
  }

  normal(f) {
    const [a, b, c] = f.map((v) => this.pts[this.of[v]]);
    return cross(sub(b, a), sub(c, a));
  }

  around(v) {
    const out = new Set();
    this.at[v].forEach((i) =>
      this.faces[i].forEach((c) => this.of[c] !== v && out.add(this.of[c])),
    );
    return out;
  }

  quadrics() {
    this.q = this.pts.map(() => new Array(10).fill(0));
    const edges = new Map();
    this.faces.forEach((f, i) => {
      const n = this.normal(f);
      const area = len(n) || 1e-12;
      const unit = n.map((v) => v / area);
      const k = area * (1 + 2.5 * share(this.m, f[0], /^head/) + 5 * share(this.m, f[0], /^hand/));
      const q = plane(unit, this.pts[this.of[f[0]]], k);
      f.forEach((c) => addTo(this.q[this.of[c]], q));
      f.forEach((c, e) => {
        const d = f[(e + 1) % 3];
        const [a, b] = [this.of[c], this.of[d]];
        const key = a < b ? a + "," + b : b + "," + a;
        const corners = a < b ? c + "," + d : d + "," + c;
        if (!edges.has(key)) edges.set(key, []);
        edges.get(key).push({ i, corners, unit });
      });
    });
    edges.forEach((list, key) => {
      if (list.length === 2 && list[0].corners === list[1].corners) return;
      const [a, b] = key.split(",").map(Number);
      const e = sub(this.pts[b], this.pts[a]);
      const l = len(e) || 1e-9;
      list.forEach(({ unit }) => {
        const n = cross(e, unit);
        const s = len(n) || 1e-9;
        const q = plane(
          n.map((v) => v / s),
          this.pts[a],
          l * l * 3,
        );
        [a, b].forEach((v) => addTo(this.q[v], q));
      });
    });
  }

  /** Cost of moving u onto v. */
  cost(u, v) {
    const p = this.pts[v];
    const q = errorAt(this.q[u], p) + errorAt(this.q[v], p);
    const [a, b] = [weightsOf(this.m, this.corner[u]), weightsOf(this.m, this.corner[v])];
    let dw = 0;
    a.forEach((w, i) => (dw += (w - b[i]) ** 2));
    const l2 = dot(sub(p, this.pts[u]), sub(p, this.pts[u]));
    return (Math.max(0, q) + dw * l2 * 0.002 + l2 * 1e-7) * worth(p);
  }

  offer(u, v) {
    this.push({ c: this.cost(u, v), u, v, s: this.stamp[u] + this.stamp[v] });
  }

  push(e) {
    const h = this.heap;
    let i = h.push(e) - 1;
    while (i && h[(i - 1) >> 1].c > e.c) {
      h[i] = h[(i - 1) >> 1];
      i = (i - 1) >> 1;
    }
    h[i] = e;
  }

  pop() {
    const h = this.heap;
    const top = h[0];
    const e = h.pop();
    if (!h.length) return top;
    let i = 0;
    for (;;) {
      let k = i * 2 + 1;
      if (k >= h.length) break;
      if (k + 1 < h.length && h[k + 1].c < h[k].c) k += 1;
      if (h[k].c >= e.c) break;
      h[i] = h[k];
      i = k;
    }
    h[i] = e;
    return top;
  }

  /** Where each corner of u goes when u moves onto v, or null when that would tear a seam. */
  moves(u, v) {
    const map = new Map();
    const gone = [...this.at[u]].filter((i) => this.faces[i].some((c) => this.of[c] === v));
    if (!gone.length || gone.length > 2) return null;
    for (const i of gone) {
      const f = this.faces[i];
      const cu = f.find((c) => this.of[c] === u);
      const cv = f.find((c) => this.of[c] === v);
      if (map.has(cu) && map.get(cu) !== cv) return null;
      map.set(cu, cv);
    }
    for (const i of this.at[u])
      if (!map.has(this.faces[i].find((c) => this.of[c] === u))) return null;
    return { map, gone };
  }

  /** An edge of the surface may only be shortened along itself. */
  sound(u, v, gone) {
    const near = this.around(v);
    const shared = [...this.around(u)].filter((w) => near.has(w));
    if (shared.length !== gone.length) return false;
    const open = (a) => {
      const n = new Map();
      this.at[a].forEach((i) =>
        this.faces[i].forEach(
          (c) => this.of[c] !== a && n.set(this.of[c], (n.get(this.of[c]) || 0) + 1),
        ),
      );
      return [...n.values()].some((k) => k === 1);
    };
    return gone.length === 1 || !open(u);
  }

  flips(u, v, gone) {
    for (const i of this.at[u]) {
      if (gone.includes(i)) continue;
      const f = this.faces[i];
      const n = this.normal(f);
      const p = f.map((c) => this.pts[this.of[c] === u ? v : this.of[c]]);
      const k = cross(sub(p[1], p[0]), sub(p[2], p[0]));
      if (dot(n, k) < 0.25 * len(n) * len(k) || len(k) < 1e-9) return true;
    }
    return false;
  }

  collapse(u, v, { map, gone }) {
    gone.forEach((i) => {
      this.faces[i].forEach((c) => this.at[this.of[c]].delete(i));
      this.faces[i] = null;
    });
    this.count -= gone.length;
    this.at[u].forEach((i) => {
      this.faces[i] = this.faces[i].map((c) => (map.has(c) ? map.get(c) : c));
      this.at[v].add(i);
    });
    this.at[u].clear();
    addTo(this.q[v], this.q[u]);
    this.stamp[u] = -1e9;
    this.stamp[v] += 1;
    this.around(v).forEach((w) => {
      this.offer(v, w);
      this.offer(w, v);
    });
  }

  run(target) {
    while (this.count > target && this.heap.length) {
      const { u, v, s } = this.pop();
      if (s !== this.stamp[u] + this.stamp[v] || !this.at[u].size) continue;
      const step = this.moves(u, v);
      if (!step || !this.sound(u, v, step.gone) || this.flips(u, v, step.gone)) continue;
      this.collapse(u, v, step);
    }
    return this.faces.filter(Boolean);
  }
}

/** Zones the crowd paints itself, after the kit's own: a bare forearm and shin that long clothes cover. */
const MORE = ["arm", "shin"];
/** The strongest bone of a corner. */
function mainBone(m, c) {
  let best = 0;
  for (let k = 1; k < 4; k += 1) if (m.shares[c * 4 + k] > m.shares[c * 4 + best]) best = k;
  return BONES[m.bones[c * 4 + best]];
}
/** Bare forearms and shins get zones of their own, whole triangles at a time. */
function splitLimbs(m) {
  const twin = new Map();
  for (let k = 0; k < m.index.length; k += 3) {
    const f = [0, 1, 2].map((e) => m.index[k + e]);
    if (!f.every((c) => ZONES[m.zone[c]] === "skin")) continue;
    const kind = f.every((c) => /^(arm|fore)/.test(mainBone(m, c)))
      ? "arm"
      : f.every((c) => /^(leg|knee)/.test(mainBone(m, c)))
        ? "shin"
        : null;
    if (!kind) continue;
    f.forEach((c, e) => {
      if (!twin.has(c)) twin.set(c, copy(m, c, ZONES.length + MORE.indexOf(kind)));
      m.index[k + e] = twin.get(c);
    });
  }
}
/** Append a copy of a corner in another zone. */
function copy(m, c, zone) {
  const n = m.zone.length;
  [
    ["position", 3],
    ["normal", 3],
    ["uv", 2],
    ["bones", 4],
    ["shares", 4],
  ].forEach(([k, w]) => {
    for (let e = 0; e < w; e += 1) m[k].push(m[k][c * w + e]);
  });
  m.zone.push(zone);
  m.light.push(m.light[c]);
  m.hung.push(m.hung[c]);
  return n;
}

const LO = [-1, -0.05, -0.5];
const HI = [1, 2, 0.5];
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString("base64");

/** The kept corners as packed arrays. */
function pack(m, faces) {
  const id = new Map();
  const t = new Uint16Array(faces.length * 3);
  faces.flat().forEach((c, i) => {
    if (!id.has(c)) id.set(c, id.size);
    t[i] = id.get(c);
  });
  const n = id.size;
  const A = {
    p: new Uint16Array(n * 3),
    q: new Int8Array(n * 3),
    uv: new Uint16Array(n * 2),
    z: new Uint8Array(n),
    l: new Uint8Array(n),
    b: new Uint8Array(n * 4),
    w: new Uint8Array(n * 4),
  };
  id.forEach((i, c) => {
    for (let e = 0; e < 3; e += 1) {
      A.p[i * 3 + e] = Math.round(((m.position[c * 3 + e] - LO[e]) / (HI[e] - LO[e])) * 65535);
      A.q[i * 3 + e] = Math.round(m.normal[c * 3 + e] * 127);
    }
    for (let e = 0; e < 2; e += 1)
      A.uv[i * 2 + e] = Math.round(Math.max(0, Math.min(1, m.uv[c * 2 + e])) * 65535);
    A.z[i] = m.zone[c] + (m.hung[c] ? 128 : 0);
    A.l[i] = Math.round(m.light[c] * 255);
    for (let e = 0; e < 4; e += 1) {
      A.b[i * 4 + e] = m.bones[c * 4 + e];
      A.w[i * 4 + e] = m.shares[c * 4 + e];
    }
  });
  const out = { n };
  Object.keys(A).forEach((k) => (out[k] = b64(A[k])));
  out.t = b64(t);
  return out;
}

/** How near (m) cloth must be over skin to cover it, and how far that skin is drawn in under it. */
const COVER = { near: 0.03, side: 0.035, by: 0.016 };
/** Thinned skin and thinned cloth no longer run side by side, so skin with cloth over it is drawn further in. */
function sinkSkin(m, first) {
  const zone = (c) => ZONES[m.zone[c]];
  const upper = (c) => c >= first && /^(top|sleeve|trim|over)$/.test(zone(c));
  sink(
    m,
    (c) => c < first && zone(c) !== "face",
    (c) => c >= first,
    COVER.by,
  );
  sink(m, (c) => c >= first && /^low2?$/.test(zone(c)), upper, COVER.by * 0.8);
}

const at = (a, i) => a.slice(i * 3, i * 3 + 3);

/** The corners of `outer` cloth by 4 cm cell, and a look-up of those round a point. */
function nearCloth(m, outer) {
  const cell = 0.04;
  const cellOf = (p) => p.map((v) => Math.floor(v / cell));
  const grid = new Map();
  new Set(m.index).forEach((c) => {
    if (!outer(c)) return;
    const k = cellOf(at(m.position, c)).join();
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(c);
  });
  return (p) => {
    const g = cellOf(p);
    const out = [];
    for (let i = 0; i < 27; i += 1) {
      const k = [
        g[0] + (i % 3) - 1,
        g[1] + (Math.floor(i / 3) % 3) - 1,
        g[2] + Math.floor(i / 9) - 1,
      ];
      out.push(...(grid.get(k.join()) || []));
    }
    return out;
  };
}

/** Draw the `under` corners in wherever an `outer` corner lies over them. */
function sink(m, under, outer, by) {
  const near = nearCloth(m, outer);
  for (let c = 0; c < m.zone.length; c += 1) {
    if (!under(c)) continue;
    const p = at(m.position, c);
    const n = at(m.normal, c);
    const covered = near(p).some((v) => {
      const d = sub(at(m.position, v), p);
      const up = dot(d, n);
      const aside = len(
        sub(
          d,
          n.map((x) => x * up),
        ),
      );
      return up > -0.002 && up < COVER.near && aside < COVER.side;
    });
    if (covered) n.forEach((x, e) => (m.position[c * 3 + e] -= x * by));
  }
}

/* Hands: five fingers do not survive thinning (they end as spikes), so each hand is taken off first and a closed
 * hand with a thumb, as long and wide as the real one, is put on after. */
const SIDES = 6;
/** Rings of the closed hand: [way from wrist to fingertips, half width, half thickness] as shares of the real one. */
const PALM = [
  [-0.12, 0.66, 0.9],
  [0.08, 0.76, 0.9],
  [0.32, 1.02, 0.78],
  [0.7, 1, 0.46],
  [0.94, 0.72, 0.32],
];
/** Rings of the thumb, from inside the palm outwards: [way along the hand, way out to the thumb's tip, half size]. */
const THUMB = [
  [0.16, -0.5, 0.34],
  [0.36, 0.55, 0.3],
];
const HAND_TRIS = 2 * ((PALM.length - 1) * SIDES * 2 + SIDES + 4 * 2 + 4);

/** The size and place of a hand: its reach along the arm, its width, its thickness and its thumb. */
function measureHand(m, bone) {
  const all = [...new Set(m.index)].filter((c) => mainBone(m, c) === bone);
  const side = Math.sign(m.position[all[0] * 3]);
  const pts = all.map((c) => at(m.position, c));
  const range = (list, e) => [Math.min(...list), Math.max(...list)].map((v) => v * (e || 1));
  const [x0, x1] = range(pts.map((q) => q[0] * side));
  const part = (a, b) =>
    pts.filter((q) => {
      const t = (q[0] * side - x0) / (x1 - x0);
      return t >= a && t <= b;
    });
  const mid = (list, e) => {
    const [a, b] = range(list.map((q) => q[e]));
    return [(a + b) / 2, (b - a) / 2];
  };
  const light = all.reduce((a, c) => a + m.light[c], 0) / all.length;
  const like = all.find((c) => ZONES[m.zone[c]] === "skin");
  const thumb = Math.max(...pts.map((q) => q[2]));
  const wrist = mid(part(0, 0.12), 1);
  const tips = mid(part(0.6, 1), 1);
  return { side, x0, x1, across: mid(part(0.55, 1), 2), wrist, tips, thumb, light, like };
}

/** Add a corner of a new hand; returns its number. */
function corner(m, h, bone, p, n) {
  const c = copy(m, h.like, m.zone[h.like]);
  const l = len(n) || 1;
  for (let e = 0; e < 3; e += 1) {
    m.position[c * 3 + e] = p[e];
    m.normal[c * 3 + e] = n[e] / l;
  }
  for (let e = 0; e < 4; e += 1) {
    m.bones[c * 4 + e] = e ? 0 : BONES.indexOf(bone);
    m.shares[c * 4 + e] = e ? 0 : 255;
  }
  m.light[c] = h.light;
  return c;
}

/** Close a row of rings (lists of corners) and a tip into triangles that face outwards. */
function skinOver(m, rings, tip, out) {
  const face = (a, b, c) => {
    const [p, q, r] = [a, b, c].map((v) => at(m.position, v));
    const facing = dot(cross(sub(q, p), sub(r, p)), at(m.normal, a)) > 0;
    out.push(facing ? [a, b, c] : [a, c, b]);
  };
  const n = rings[0].length;
  rings.forEach((ring, i) =>
    ring.forEach((a, k) => {
      const b = ring[(k + 1) % n];
      const next = rings[i + 1];
      if (!next) return face(a, b, tip);
      face(a, b, next[k]);
      face(b, next[(k + 1) % n], next[k]);
    }),
  );
}

/** The closed hand of one side as triangles over new corners of m. */
function closedHand(m, bone, h) {
  const faces = [];
  const long = h.x1 - h.x0;
  const [z, half] = h.across;
  const X = (t) => h.side * (h.x0 + long * t);
  const Y = (t) => h.wrist[0] + (h.tips[0] - h.wrist[0]) * Math.max(0, Math.min(1, t * 1.6));
  const thick = h.wrist[1];
  const ring = ([t, w, d], sides, cz, a, b) =>
    Array.from({ length: sides }, (_, k) => {
      const u = ((k + 0.5) / sides) * 2 * Math.PI;
      const [s, c] = [Math.sin(u), Math.cos(u)];
      return corner(m, h, bone, [X(t), Y(t) + s * d * b, cz + c * w * a], [0, s / b, c / a]);
    });
  const palm = PALM.map((r) => ring(r, SIDES, z, half, thick));
  const end = corner(m, h, bone, [X(1), Y(1), z], [h.side, 0, 0]);
  skinOver(m, palm, end, faces);
  const edge = z + half;
  const outward = h.thumb - edge;
  const thumb = THUMB.map(([t, o, r]) => ring([t, r, r], 4, edge + outward * o, thick, thick));
  const top = corner(m, h, bone, [X(0.52), Y(0.5), h.thumb], [h.side, 0, 1]);
  skinOver(m, thumb, top, faces);
  return faces;
}

/** Take both hands off a body; returns what puts the closed ones on. */
function takeHands(m) {
  const hands = ["handL", "handR"].map((bone) => [bone, measureHand(m, bone)]);
  const kept = [];
  for (let k = 0; k < m.index.length; k += 3) {
    const f = m.index.slice(k, k + 3);
    if (!f.every((c) => /^hand/.test(mainBone(m, c)))) kept.push(...f);
  }
  m.index = kept;
  return () => hands.flatMap(([bone, h]) => closedHand(m, bone, h));
}

/** Leave the body out of a joined mesh (a head piece is only the piece). */
function withoutBody(m, build) {
  const first = F.VillagerMesh.compose(build, []).zone.length;
  m.index = m.index.filter((c) => c >= first);
  return m;
}

const { BODIES, PIECES } = F.CrowdCast;
const out = { lo: LO, hi: HI, zones: ZONES.concat(MORE), bodies: {}, pieces: {} };
let kb = 0;
const make = (id, spec, build, group) => {
  const m = F.VillagerMesh.compose(build, spec.wear);
  if (group === "pieces") withoutBody(m, build);
  else {
    sinkSkin(m, F.VillagerMesh.compose(build, []).zone.length);
    splitLimbs(m);
  }
  const before = m.index.length / 3;
  const hands = group === "bodies" && takeHands(m);
  const faces = new Thin(m).run(spec.tris - (hands ? HAND_TRIS : 0));
  if (hands) faces.push(...hands());
  out[group][id] = pack(m, faces);
  kb = JSON.stringify(out).length / 1024;
  console.log(id.padEnd(13), before, "->", faces.length, "points", out[group][id].n);
};
Object.keys(BODIES).forEach((id) =>
  make(id, BODIES[id], F.folkBuild(BODIES[id].kind, BODIES[id].own), "bodies"),
);
const man = F.folkBuild(BODIES.tee.kind, BODIES.tee.own);
Object.keys(PIECES).forEach((id) => make(id, PIECES[id], man, "pieces"));
writeFileSync(
  join(FIG, "crowd-body-data.js"),
  "// GENERATED by features/kampung-quest-villagers/tools/crowd-lod.mjs\n(function (KQ) {\n" +
    '  "use strict";\n  const F = (KQ.Figures = KQ.Figures || {});\n  F.CrowdBodyData = ' +
    JSON.stringify(out) +
    ";\n})((window.KQ = window.KQ || {}));\n",
);
console.log("KB", Math.round(kb));
