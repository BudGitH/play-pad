/* Fit each villager's build tables to the traced outlines (models/traces.json) and write villager-builds.js.
 * Run: node features/kampung-quest-villagers/tools/fit.mjs [out-dir for overlay .ppm files]
 * The model that is measured is the one the game draws (villager-mesh.js run in Node), front and side view. */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const HERE = dirname(fileURLToPath(import.meta.url));
const FIG = join(HERE, "../../../games/kampung-quest/js/figures");
const window = {};
const box = vm.createContext({ window, atob, console });
for (const f of ["villager-kit-data.js", "villager-mesh.js"])
  vm.runInContext(readFileSync(join(FIG, f), "utf8"), box);
const M = window.KQ.Figures.VillagerMesh;
const { trunk: TY, head: HY, y: KY } = M.KNOTS;
const TR = JSON.parse(readFileSync(join(HERE, "../models/traces.json"), "utf8"));

/* Read off the sheet: height (m), the rows (px over the ground) of the y knots, rows where ears or plaits
 * widen the head, and what the drawn character wears. */
const PEOPLE = {
  ling: {
    faceUp: 0.01,
    t: "mei",
    cheek: 0.95,
    lobeSize: 0.92,
    lobe: 155,
    h: 1.22,
    y: [0, 42, 73, 111, 128, 134],
    ear: [112, 170],
    wear: ["kurung", "sarong", "slippers", "braids"],
    back: [100, 175],
  },
  samad: {
    faceUp: 0.075,
    t: "tok",
    cheek: 0.92,
    lobeSize: 0.95,
    lobe: 170,
    h: 1.5,
    y: [0, 45, 79, 117, 137, 142],
    ear: [157, 181],
    wear: ["jacket", "inner", "sarong", "slippers", "underhat", "kopiah"],
  },
  adi: {
    faceUp: 0.02,
    t: "adi",
    cheek: 0.94,
    lobeSize: 0.95,
    lobe: 155,
    h: 1.25,
    y: [0, 42, 69, 111, 123, 127],
    ear: [143, 166],
    wear: ["tee", "shorthem", "slippers", "spiky"],
  },
  tokwan: {
    faceUp: 0.045,
    t: "wan",
    cheek: 0.86,
    lobeSize: 0.92,
    lobe: 164,
    h: 1.46,
    y: [0, 48, 83, 114, 134, 139],
    ear: [153, 176],
    wear: ["baju", "sarong", "slippers", "underhat", "kopiah"],
  },
  veer: {
    faceUp: 0.045,
    t: "jeet",
    cheek: 0.95,
    lobe: 135,
    h: 1.32,
    y: [0, 33, 59, 98, 108, 111],
    ear: [123, 146],
    top: 185,
    wear: ["raglan", "shorthem", "slippers", "slick"],
  },
  faiz: {
    faceUp: 0.025,
    t: "faiz",
    cheek: 0.95,
    lobeSize: 0.9,
    lobe: 145,
    h: 1.25,
    y: [0, 25, 53, 100, 113, 117],
    ear: [133, 156],
    wear: ["tee", "shorthem", "slippers", "mop"],
  },
  suri: {
    faceUp: 0.03,
    t: "suri",
    cheek: 0.94,
    lobe: 112,
    h: 1.12,
    y: [0, 22, 36, 76, 84, 86],
    ear: [84, 121],
    wear: ["tee", "sarong", "slippers", "bob"],
    back: [84, 112],
  },
  hadi: {
    faceUp: 0.012,
    t: "hadi",
    cheek: 0.97,
    lobeSize: 0.85,
    lobe: 110,
    h: 1.2,
    y: [0, 22, 39, 72, 84, 88],
    ear: [98, 121],
    wear: ["raglan", "trousers", "slippers", "sidepart"],
  },
  bakri: {
    faceUp: 0.08,
    t: "bobo",
    cheek: 1.13,
    jawFrom: 98,
    lobeSize: 0.82,
    lobe: 114,
    h: 1.25,
    y: [0, 15, 40, 80, 88, 90],
    ear: [103, 126],
    wear: ["vest", "shorthem", "slippers", "curly"],
  },
  zaki: {
    faceUp: 0.03,
    t: "zul",
    cheek: 0.96,
    lobeSize: 0.9,
    lobe: 112,
    h: 1.15,
    y: [0, 17, 38, 79, 88, 91],
    ear: [103, 121],
    wear: ["tee", "shorthem", "slippers", "underhat", "kopiah"],
  },
};
/* Set by eye after the fit, by the owner's word: a big child is round, fullest at the belly, with soft shoulders,
 * arms that taper and legs that carry him. (The outline of the sheet's open vest had read as his shoulders.) */
const SHAPE = {
  bakri: {
    wide: [0.55, 0.55, 0.92, 1.36, 1.5, 1.7, 1.6, 1.3, 1.1],
    front: [0.55, 0.55, 0.85, 1.4, 1.8, 2.25, 2.0, 1.5, 1.2],
    back: [0.6, 0.65, 0.95, 1.45, 1.4, 1.42, 1.4, 1.3, 1.2],
    armFat: [1.35, 1.55, 1.3, 1.25],
    leg: 1.5,
    stance: 1.25,
    tip: 0.665,
  },
};
/* The sheet's children have a rounder jaw than the shared skull: the lowest knots of the head come in. */
const JAW = [0.8, 0.88, 0.95, 0.99, 1];
const SS = 2;

/** Where the triangle q crosses pixel row y: [from, to]. */
function rowSpan(q, y) {
  let [a, b] = [Infinity, -Infinity];
  for (let e = 0; e < 3; e += 1) {
    const [p, r] = [q[e], q[(e + 1) % 3]];
    const yy = Math.max(Math.min(p[1], r[1]), Math.min(Math.max(p[1], r[1]), y + 0.5));
    if (Math.abs(yy - y - 0.5) > 0.5) continue;
    const t = Math.abs(r[1] - p[1]) < 1e-9 ? 0 : (yy - p[1]) / (r[1] - p[1]);
    const x = p[0] + (r[0] - p[0]) * t;
    a = Math.min(a, x);
    b = Math.max(b, x);
  }
  return [a, b];
}

/** Fill the mesh's triangles into a bitmap seen along an axis; rows run up from the ground. */
function raster(m, axis, px, w, h, cx) {
  const bits = new Uint8Array(w * h);
  const at = (i) => [m.position[i * 3 + axis] * px + cx, m.position[i * 3 + 1] * px];
  for (let k = 0; k < m.index.length; k += 3) {
    const q = [0, 1, 2].map((e) => at(m.index[k + e]));
    const lo = Math.max(0, Math.floor(Math.min(...q.map((p) => p[1])) - 0.5));
    const hi = Math.min(h - 1, Math.ceil(Math.max(...q.map((p) => p[1])) + 0.5));
    for (let y = lo; y <= hi; y += 1) {
      const [a, b] = rowSpan(q, y);
      const from = Math.max(0, Math.round(a));
      const to = Math.min(w, Math.round(b));
      if (to > from) bits.fill(1, y * w + from, y * w + to);
    }
  }
  return bits;
}

/** The traced outline as the same kind of bitmap. */
function traced(rows, x0, w, h, flip) {
  const bits = new Uint8Array(w * h);
  const put = (x, y) => {
    const d = x + 0.5 - x0 * SS;
    const at = Math.round(flip ? w / 2 - d : w / 2 + d - 0.5);
    if (at >= 0 && at < w) bits[y * w + at] = 1;
  };
  for (let y = 0; y < h; y += 1)
    for (const [a, b] of rows[Math.floor(y / SS)] || [])
      for (let x = a * SS; x < b * SS; x += 1) put(x, y);
  return bits;
}

function extent(bits, w, y) {
  let a = -1,
    b = -1;
  for (let x = 0; x < w; x += 1)
    if (bits[y * w + x]) {
      if (a < 0) a = x;
      b = x + 1;
    }
  return a < 0 ? null : [a - w / 2, b - w / 2];
}
const mean = (l) => l.reduce((s, v) => s + v, 0) / l.length;
const rowsNear = (bits, w, y, pick) => {
  const l = [-2, -1, 0, 1, 2]
    .map((d) => extent(bits, w, Math.round(y) + d))
    .filter(Boolean)
    .map(pick);
  return l.length ? mean(l) : null;
};
const column = (bits, w, h, x, lo, hi) => {
  let n = 0;
  for (let y = Math.round(lo); y < Math.min(h, hi); y += 1)
    n += bits[y * w + Math.round(x + w / 2)];
  return n;
};

const middle = (bits, w, x, lo, hi) => {
  const l = [];
  for (let y = Math.round(lo); y < hi; y += 1) if (bits[y * w + Math.round(x + w / 2)]) l.push(y);
  return mean(l);
};

const fresh = (p, px) => {
  const y = p.y.map((v) => v / px);
  const top = TR[p.t].front.length;
  y.push((p.top || top) / px - 0.03);
  const tip =
    Math.max(...TR[p.t].front.flat().map(([a, b]) => Math.max(b - TR[p.t].cx, TR[p.t].cx - a))) /
    px;
  const one = (n) => Array(n).fill(1);
  return {
    y,
    tip,
    wide: one(9),
    front: one(9),
    back: one(9),
    headWide: one(11),
    headFront: one(11),
    headBack: one(11),
    arm: [0, 0, 0],
    armFat: one(4),
    leg: 1,
    foot: 1,
    stance: 1,
    ear: p.lobeSize || 1,
    faceUp: p.faceUp, // read off the sheet: how far the eyes sit above the shared ones (m)
  };
};
const setArm = (b) => {
  const from = 0.122 * b.wide[7];
  const hand = Math.min(0.124, (b.tip - from) * 0.34);
  const wrist = b.tip - hand;
  b.arm = [from + (wrist - from) * 0.51, wrist, b.tip];
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Scale one table's knots by traced / modelled, bridging the knots whose rows do not count. */
function correct(tab, ratios, lo, hi) {
  const good = ratios.map((r, i) => [i, r]).filter((q) => q[1]);
  if (!good.length) return;
  const f = ratios.map(
    (r, i) =>
      r ||
      M.table(
        good.map((q) => q[0]),
        good.map((q) => q[1]),
        i,
      ),
  );
  tab.forEach((v, i) => (tab[i] = clamp(v * (1 + (clamp(f[i], 0.6, 1.6) - 1) * 0.8), lo, hi)));
}
/** The best cubic through the counted knots, so a head keeps one smooth shape. */
function parabola(tab, ratios, lo, hi) {
  const N = 4,
    A = Array.from({ length: N }, () => Array(N).fill(0)),
    B = Array(N).fill(0);
  const pw = (x) => [1, x, x * x, x * x * x];
  tab.forEach((v, i) => {
    const [aim, w] = ratios[i]
      ? [v * (1 + (clamp(ratios[i], 0.6, 1.6) - 1) * 0.8), HY[i] < 1 ? 2 : 1]
      : [v, 0.05];
    const p = pw(i / 10 - 0.5);
    p.forEach((a, r) => {
      B[r] += w * a * aim;
      p.forEach((c, j) => (A[r][j] += w * a * c));
    });
  });
  for (let i = 0; i < N; i += 1)
    for (let j = i + 1; j < N; j += 1) {
      const m = A[j][i] / A[i][i];
      for (let k = 0; k < N; k += 1) A[j][k] -= m * A[i][k];
      B[j] -= m * B[i];
    }
  const q = Array(N).fill(0);
  for (let i = N - 1; i >= 0; i -= 1)
    q[i] = (B[i] - A[i].reduce((s, a, k) => s + (k > i ? a * q[k] : 0), 0)) / A[i][i];
  tab.forEach(
    (v, i) =>
      (tab[i] = clamp(
        pw(i / 10 - 0.5).reduce((s, p, k) => s + p * q[k], 0),
        lo,
        hi,
      )),
  );
}
const even = (tab) => {
  const c = tab.slice();
  for (let i = 1; i < tab.length - 1; i += 1) tab[i] = c[i] * 0.7 + (c[i - 1] + c[i + 1]) * 0.15;
};

function measure(p, b, px) {
  const m = M.compose(b, p.wear);
  const [w, h] = [300 * SS, 240 * SS];
  return { w, h, f: raster(m, 0, px * SS, w, h, w / 2), s: raster(m, 2, px * SS, w, h, w / 2) };
}

/** Everything one person's fit works on: the traced bitmaps, the build so far and the last measured model. */
function start(p) {
  const T = TR[p.t];
  const px = (p.top || T.front.length) / p.h;
  const b = fresh(p, px);
  setArm(b);
  const [w, h] = [300 * SS, 240 * SS];
  const tf = traced(T.front, T.cx, w, h, false);
  const mid = T.side.slice(p.y[1], p.y[2]).map((r) => (r[0][0] + r[r.length - 1][1]) / 2);
  const ts = traced(T.side, mean(mid) + 0.03 * px, w, h, true);
  const c = { p, T, px, b, w, h, tf, ts, q: null };
  c.rowOf = (y) =>
    (y <= 0.885 ? M.table(KY, b.y, y) : b.y[5] + ((y - 0.885) * (b.y[6] - b.y[5])) / 0.495) * px;
  /** Traced over modelled, for one reading of the row at a kit height. */
  c.pair = (y, A, B, pick) => {
    const [t, m] = [A, B].map((bits) => rowsNear(bits, w, c.rowOf(y) * SS, pick));
    return t && m ? t / m : 0;
  };
  return c;
}

const width = (e) => e[1] - e[0];

/** The trunk: width, front and back at the rows the arms leave free. */
function fitTrunk({ p, px, b, tf, ts, q, rowOf, pair }) {
  const front = (e) => Math.max(1, e[1] - 0.03 * px * SS);
  const back = (e) => Math.max(1, 0.03 * px * SS - e[0]);
  const free = (y) => rowOf(y) < p.y[3] - 15 && y > 0.2;
  const each = (A, B, pick) => TY.map((y) => (free(y) ? pair(y, A, B, pick) : 0));
  correct(b.wide, each(tf, q.f, width), 0.55, 2.2);
  correct(b.front, each(ts, q.s, front), 0.55, 2.6);
  correct(b.back, each(ts, q.s, back), 0.55, 2.2);
}

/** The head from the front: traced above the ears, the person's own cheek below them. */
function fitHeadWide({ p, b, tf, q, rowOf, pair }) {
  const inEar = (r) => r > p.ear[0] && r < p.ear[1];
  const counts = (y) => y > 1.1 && y < 1.36 && !inEar(rowOf(y));
  const seen = HY.map((y) => (counts(y) ? pair(y, tf, q.f, width) : 0));
  correct(b.headWide, seen, 0.6, 1.35);
  b.headWide[5] = Math.max(b.headWide[5], 0.985 * Math.min(b.headWide[6], p.cheek)); // no waist at the ears
  b.headWide.forEach((v, i) => {
    if (HY[i] < 1.1)
      b.headWide[i] =
        (p.cheek + (b.headWide[5] - p.cheek) * clamp((HY[i] - 0.95) / 0.18, 0, 1)) *
        (p.cheek > 1 ? 1 : JAW[i]);
  });
}

/** The head from the side: face and back of the skull. */
function fitHeadSide({ p, b, ts, q, rowOf, pair }) {
  const front = (e) => Math.max(1, e[1]);
  const back = (e) => Math.max(1, -e[0]);
  const free = (y) => y < 1.36 && rowOf(y) > (p.jawFrom || p.y[5] + 5);
  const plaits = p.back || [0, 0];
  const bare = (y) => free(y) && y > 0.95 && !(rowOf(y) > plaits[0] && rowOf(y) < plaits[1]);
  const face = (y) => free(y) && (y < 0.99 || y > 1.12);
  const faces = HY.map((y) => (face(y) ? pair(y, ts, q.s, front) : 0));
  parabola(b.headFront, faces, 0.6, 1.5);
  [0.66, 0.84].forEach((k, i) => (b.headFront[i] = Math.max(b.headFront[i], k * b.headFront[3])));
  const backs = HY.map((y) => (bare(y) ? pair(y, ts, q.s, back) : 0));
  parabola(b.headBack, backs, 0.6, 1.5);
}

/** The crown's height, the arms' thickness and the height they are held at. */
function fitTopAndArms({ p, T, px, b, w, h, tf, q }) {
  let top = h - 1;
  while (top && !extent(q.f, w, top)) top -= 1;
  b.y[6] += (((p.top || T.front.length) - (top + 1) / SS) / px) * 0.8;
  const row = p.y[3];
  const from = 0.122 * b.wide[7];
  const both = (f) => mean([1, -1].map(f));
  const marks = [from + 0.03, b.arm[0], b.arm[0] + (b.arm[1] - b.arm[0]) * 0.58, b.arm[1] + 0.03];
  marks.forEach((x, i) => {
    const col = (A) =>
      both((s) => column(A, w, h, s * x * px * SS, (row - 22) * SS, (row + 14) * SS));
    const [a, c] = [col(tf), col(q.f)];
    if (a && c) b.armFat[i] = clamp(b.armFat[i] * (1 + (a / c - 1) * 0.7), 0.7, 2.2);
  });
  const midOf = (A) =>
    both((s) => middle(A, w, s * b.arm[0] * px * SS, (row - 24) * SS, (row + 16) * SS));
  const lift = (midOf(tf) - midOf(q.f)) / SS / px;
  if (Number.isFinite(lift)) b.y[3] = clamp(b.y[3] + lift * 0.7, b.y[2] + 0.1, b.y[4] - 0.045);
}

/** Fit one person: measure the model, correct every table a little, again and again. */
function fit(p) {
  const c = start(p);
  const b = c.b;
  for (let round = 0; round < 14; round += 1) {
    c.q = measure(p, b, c.px);
    fitTrunk(c);
    fitHeadWide(c);
    fitHeadSide(c);
    if (round < 11) [b.wide, b.front, b.back, b.headWide].forEach(even);
    fitTopAndArms(c);
    b.earUp = p.lobe / c.px - c.rowOf(1.005) / c.px;
    if (p.wear.includes("sarong")) b.skirt = true;
    else [b.front, b.back].forEach((t) => [0, 1, 2].forEach((i) => (t[i] = Math.min(t[i], t[4]))));
    legs(b, p, c.T, c.q);
    setArm(b);
  }
  return c;
}

/** The rows of the lower legs where both the trace and the model show two of them: [traced, modelled] spans. */
function legRows(p, T, q) {
  const mine = (y) => {
    const r = [];
    let on = false;
    for (let x = 0; x < q.w; x += 1) {
      const v = q.f[y * SS * q.w + x];
      if (v && !on) r.push([x, x]);
      if (v) r[r.length - 1][1] = x + 1;
      on = Boolean(v);
    }
    return r.length === 2 ? r.map((s) => s.map((x) => x / SS - q.w / SS / 2)) : null;
  };
  const L = [];
  for (let y = 9; y < Math.max(9, p.y[1] - 4); y += 1) {
    const r = T.front[y];
    const m = r && r.length === 2 && mine(y);
    if (m) L.push([r.map((s) => s.map((x) => x - T.cx)), m]);
  }
  return L;
}

/** How much wider the traced pair of feet is than the modelled one. */
function feetRatio(T, q) {
  const F = [];
  for (let y = 1; y < 6; y += 1) {
    const r = T.front[y];
    const m = extent(q.f, q.w, y * SS);
    if (r.length && m) F.push([r[r.length - 1][1] - r[0][0], (m[1] - m[0]) / SS]);
  }
  return mean(F.map((v) => v[0])) / mean(F.map((v) => v[1]));
}

/** Lower legs and feet: thickness, distance apart and foot size, where the trace shows two of them. */
function legs(b, p, T, q) {
  const L = legRows(p, T, q);
  const thick = (r) => (r[0][1] - r[0][0] + r[1][1] - r[1][0]) / 2;
  const apart = (r) => (r[1][0] + r[1][1] - r[0][0] - r[0][1]) / 2;
  const by = (f) => 1 + (mean(L.map((r) => f(r[0]))) / mean(L.map((r) => f(r[1]))) - 1) * 0.7;
  if (L.length) {
    b.leg = clamp(b.leg * by(thick), 0.6, p.wear.includes("sarong") ? b.foot * 0.95 : 1.9);
    b.stance = clamp(b.stance * by(apart), 0.6, 2);
  }
  const r = feetRatio(T, q);
  b.foot = clamp(b.foot * (1 + (r - 1) * (L.length ? 1 : 0.6)), 0.7, 1.28);
  if (!L.length) {
    b.stance = clamp(b.stance * (1 + (r - 1) * 0.5), 0.7, 1.5);
    b.leg = b.foot;
  }
}

function score(a, b) {
  let both = 0,
    any = 0;
  for (let i = 0; i < a.length; i += 1) {
    both += a[i] & b[i];
    any += a[i] | b[i];
  }
  return both / any;
}

const out = {},
  dir = process.argv[2];
for (const [id, p] of Object.entries(PEOPLE)) {
  const { b, q, tf, ts } = fit(p);
  if (SHAPE[id]) setArm(Object.assign(b, SHAPE[id]));
  delete b.tip;
  const r = (v) => (Array.isArray(v) ? v.map(r) : Math.round(v * 1000) / 1000);
  out[id] = Object.fromEntries(Object.entries(b).map(([k, v]) => [k, r(v)]));
  console.log(
    id.padEnd(7),
    "front IoU",
    score(tf, q.f).toFixed(3),
    "side IoU",
    score(ts, q.s).toFixed(3),
    "leg",
    b.leg.toFixed(2),
    "foot",
    b.foot.toFixed(2),
    "stance",
    b.stance.toFixed(2),
    "tris",
    M.compose(b, p.wear).index.length / 3,
  );
  if (dir) overlay(join(dir, id + ".ppm"), q, tf, ts);
}
/** Red = only the sheet, blue = only the model, grey = both; front then side. */
function overlay(path, q, tf, ts) {
  const { w, h } = q,
    buf = Buffer.alloc(w * 2 * h * 3, 255);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w * 2; x += 1) {
      const j = y * w + (x % w);
      const [a, b] = x < w ? [tf[j], q.f[j]] : [ts[j], q.s[j]];
      if (a || b)
        buf.set(
          a && b ? [170, 170, 170] : a ? [230, 40, 40] : [40, 70, 230],
          ((h - 1 - y) * w * 2 + x) * 3,
        );
    }
  writeFileSync(path, Buffer.concat([Buffer.from(`P6 ${w * 2} ${h} 255\n`), buf]));
}
const head = `/* ============================================================================
 * FILE: villager-builds.js
 * PURPOSE: The build of each villager: small tables that bend the shared kit to that person (villager-mesh.js).
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-1).
 * HOW IT WORKS: GENERATED by features/kampung-quest-villagers/tools/fit.mjs from the traced outlines. Heights
 *   and arm marks are metres; the rest are factors at the knots in VillagerMesh.KNOTS. Do not edit by hand.
 * DEPENDENCIES: none. Classic script.
 * ========================================================================== */
`;
const { format } = await import("prettier").catch(() => ({ format: null }));
const body = `(function (KQ) {\n  "use strict";\n  const F = (KQ.Figures = KQ.Figures || {});\n  F.VillagerBuilds = ${JSON.stringify(out)};\n})((window.KQ = window.KQ || {}));\n`;
const to = join(FIG, "villager-builds.js");
writeFileSync(
  to,
  format ? await format(head + body, { parser: "babel", printWidth: 100 }) : head + body,
);
