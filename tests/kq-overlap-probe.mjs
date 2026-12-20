// Shared in-page probe for Kampung Quest interiors (tests/kampung-quest-quality-interiors.spec.mjs and the contact-sheet
// scripts): rebuilds an interior into a throw-away Batch and measures its primitives. Dev-only; nothing here ships.
//
// What it finds (all on axis-aligned boxes of the real, baked geometry, so it measures what is on screen):
//   penetration  two props of different pieces of furniture, or a prop and a wall / floor / ceiling, overlap by more
//                than `tol` (default 2 cm) on every axis, i.e. one pokes into the other.
//   floating     a prop whose chain of touching pieces (gap <= 3 cm) never reaches a wall, floor or ceiling.
// A "piece" is the function that built the primitive (read from the call stack: `home-furn.js:F.bed`, `mosque-yard.js:stool`),
// so parts of one piece may overlap each other. Structure = the shell of the room (walls, floors, slabs: any primitive with
// two sides of 1.5 m or more, or built by home-kit.js / home-plan.js).
/* eslint-disable max-lines-per-function -- in-page measuring code reads best in one piece */

/** The page-side probe: installs `window.__op` (run through `page.evaluate`, so it must stay self-contained). */
export function installOverlapProbe() {
  const KQ = window.KQ;
  const P = KQ.WorldParts;
  const TOUCH = 0.03;
  const STRUCT_FILES = /home-kit\.js|home-plan\.js|mosque-shell\.js|mosque\.js/;
  const SKIP_FILES = /geo\.js|home-soft\.js|overlap/;
  /** Pieces that are not part of the room (the lift's sliding leaves, the sleeping duvet): they move. */
  const MOVING = /leafMesh|blanketMesh/;
  /** A wall panel's box covers its arched holes: trims set into them are not inside the wall. */
  const HOLEY = /wallRun/;

  /** The building piece named by a call stack: the outermost furniture call (`F.bed`), else the first frame outside the helpers. */
  function pieceOf(stack) {
    let first = null;
    let furn = null;
    for (const ln of stack.split("\n").slice(1)) {
      const m = /at (?:new )?([^\s(]+) \(?[^)]*?([\w.-]+\.js):\d+:\d+\)?/.exec(ln);
      if (!m) continue;
      const [, fn, file] = m;
      if (SKIP_FILES.test(file) || /^(K|B|Batch|S|P)\./.test(fn) || /^Array\./.test(fn)) continue;
      if (fn === "<anonymous>" || fn === "Object.<anonymous>") continue;
      if (!first) first = { name: file + ":" + fn, file };
      if (/^F\.\w+$/.test(fn)) furn = { name: file + ":" + fn, file };
    }
    return furn || first || { name: "?", file: "" };
  }

  /** Run `build()` with every new bucket's primitives tagged by the piece that made them. */
  function capture(build, byKey) {
    const proto = P.Batch.prototype;
    const orig = proto.bucket;
    const seen = new Set();
    const limit = Error.stackTraceLimit;
    Error.stackTraceLimit = 14;
    proto.bucket = function (key) {
      const had = this.buckets.has(key);
      const b = orig.call(this, key);
      if (!had) {
        const push = b.prims.push.bind(b.prims);
        b.prims.push = (pr) => {
          const p = pieceOf(new Error().stack);
          pr.piece = byKey ? p.name + "/" + key : p.name;
          pr.struct = STRUCT_FILES.test(p.file);
          pr.key = key;
          return push(pr);
        };
        seen.add(b);
      }
      return b;
    };
    try {
      build();
    } finally {
      proto.bucket = orig;
      Error.stackTraceLimit = limit;
    }
    return seen;
  }

  /** Every primitive of the buckets as { box: [x0,y0,z0,x1,y1,z1], piece, key, struct }. */
  function primitives(buckets) {
    const out = [];
    buckets.forEach((b) => {
      b.prims.forEach((pr) => {
        const lo = [Infinity, Infinity, Infinity];
        const hi = [-Infinity, -Infinity, -Infinity];
        for (let v = pr.first; v < pr.first + pr.count; v += 1)
          for (let a = 0; a < 3; a += 1) {
            const c = b.pos[v * 3 + a];
            if (c < lo[a]) lo[a] = c;
            if (c > hi[a]) hi[a] = c;
          }
        const size = hi.map((h, a) => h - lo[a]).sort((p, q) => q - p);
        const big = size[1] >= 1.5; // two long sides: a wall, a floor, a slab
        out.push({
          box: lo.concat(hi),
          piece: pr.piece || "?",
          key: pr.key,
          struct: pr.struct || big,
          thin: size[2] < 0.012,
        });
      });
    });
    return out;
  }

  /** How far two boxes overlap on the axis they overlap least on (0 when they do not overlap on every axis). */
  function depth(a, b) {
    let d = Infinity;
    for (let i = 0; i < 3; i += 1) {
      const o = Math.min(a[i + 3], b[i + 3]) - Math.max(a[i], b[i]);
      if (o <= 0) return 0;
      d = Math.min(d, o);
    }
    return d;
  }
  /** The gap between two boxes (0 when they touch or overlap). */
  function gap(a, b) {
    let g = 0;
    for (let i = 0; i < 3; i += 1)
      g = Math.max(g, Math.max(a[i], b[i]) - Math.min(a[i + 3], b[i + 3]));
    return g;
  }
  const inRegion = (box, r) =>
    !r ||
    (box[0] < r.x1 && box[3] > r.x0 && box[2] < r.z1 && box[5] > r.z0 && box[1] < (r.y1 || 99));
  const round = (box) => box.map((v) => Math.round(v * 100) / 100);

  /** Penetrations: [{ a, b, depth, at }] merged per pair of pieces (the deepest sample is kept). */
  function penetrations(prims, tol) {
    const pairs = new Map();
    for (let i = 0; i < prims.length; i += 1) {
      const p = prims[i];
      if (p.thin) continue;
      for (let j = i + 1; j < prims.length; j += 1) {
        const q = prims[j];
        if (q.thin || p.piece === q.piece || (p.struct && q.struct)) continue;
        if (HOLEY.test(p.piece + q.piece) && /ornament/.test(p.piece + q.piece)) continue; // trims sit in the arches of a wall panel's box
        if (!p.struct && !q.struct && (p.piece.endsWith(":?") || q.piece.endsWith(":?"))) continue;
        const d = depth(p.box, q.box);
        if (d <= tol) continue;
        const key = [p.piece, q.piece].sort().join(" x ");
        const old = pairs.get(key);
        if (!old || d > old.depth)
          pairs.set(key, { pair: key, depth: d, a: round(p.box), b: round(q.box) });
      }
    }
    return Array.from(pairs.values());
  }

  /** Pieces whose chain of touching primitives never reaches the structure: [{ piece, at }]. */
  function floating(prims) {
    const n = prims.length;
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    for (let i = 0; i < n; i += 1)
      for (let j = i + 1; j < n; j += 1)
        if (gap(prims[i].box, prims[j].box) <= TOUCH) parent[find(i)] = find(j);
    const anchored = new Set();
    prims.forEach((p, i) => p.struct && anchored.add(find(i)));
    const out = new Map();
    prims.forEach((p, i) => {
      if (!anchored.has(find(i)) && !out.has(p.piece))
        out.set(p.piece, { piece: p.piece, at: round(p.box) });
    });
    return Array.from(out.values());
  }

  /** Analyse the primitives that touch `region` ({ x0, x1, z0, z1, y1 }, optional). */
  function analyse(buckets, region, tol) {
    const prims = primitives(buckets).filter(
      (p) => !MOVING.test(p.piece) && inRegion(p.box, region),
    );
    return {
      prims: prims.length,
      penetrations: penetrations(prims, tol === undefined ? 0.02 : tol),
      floating: floating(prims),
    };
  }

  /** The hero's home of kind "hdb" | "makkah" rebuilt off to the side: its report. */
  function home(kind, tol) {
    const G = KQ.Game;
    const real = G.Home.home();
    const h = P.Home.create({
      kind,
      mats: real.mats,
      origin: { x: 4000, z: 4000 },
      scene: new window.THREE.Scene(),
      street: real.street,
      topFloor: 7,
    });
    const orig = P.Batch.prototype.build;
    const all = new Set();
    P.Batch.prototype.build = function (...a) {
      this.buckets.forEach((b) => all.add(b));
      return orig.apply(this, a);
    };
    try {
      capture(() => h.build());
    } finally {
      P.Batch.prototype.build = orig;
    }
    return analyse(all, null, tol);
  }

  /** A fake text atlas: every picture is the whole texture. */
  const atlas = new Proxy({}, { get: () => () => [0, 0, 1, 1] });

  /** The kampung mosque's hall and wudu places rebuilt into a throw-away batch: its report per area. */
  function mosque(tol) {
    const L = P.LAYOUT;
    const m = L.mosque;
    const B = new P.Batch(P.Materials.UV_SCALES, null);
    const ctx = { L, colliders: [], pools: [], lamps: [], atlas, tables: [] };
    const group = new window.THREE.Group();
    const buckets = capture(() => {
      P.MosqueInside.build(B, group, KQ.Game.Home.home().mats, ctx);
    });
    B.buckets.forEach((b) => buckets.add(b));
    const h = m.hall;
    const w = m.wudu;
    const areas = {
      hall: { x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1, y1: 6 },
      wudu: { x0: w.x0 - 1, x1: w.x1 + 1, z0: w.z0 - 1, z1: w.z1 + 2, y1: 4 },
      womenWudu: { x0: h.x0, x1: h.x0 + 8, z0: h.z1, z1: h.z1 + 6, y1: 4 },
    };
    const out = {};
    Object.keys(areas).forEach((k) => (out[k] = analyse(buckets, areas[k], tol)));
    return out;
  }

  /**
   * The bus's cabin: F.VehicleBig.bus(low) rebuilt with every Geo.merge recording its inputs' boxes. A seat is one merge of
   * plain parts (one piece); every other part is a piece of its own. Report: penetrations and floating pieces.
   */
  function bus(tol) {
    const F = KQ.Figures;
    const orig = F.Geo.merge;
    const apply = window.THREE.BufferGeometry.prototype.applyMatrix4;
    let n = 0;
    window.THREE.BufferGeometry.prototype.applyMatrix4 = function (m) {
      const leaves = this.userData.kqLeaves;
      if (leaves) leaves.forEach((l) => (l.box = moved(l.box, m)));
      return apply.call(this, m);
    };
    F.Geo.merge = function (list) {
      const out = orig.call(this, list);
      const plain = list.every((g) => !g.userData.kqLeaves);
      const id = "merge" + ++n;
      const leaves = [];
      list.forEach((g) => {
        if (g.userData.kqLeaves) return leaves.push(...g.userData.kqLeaves);
        g.computeBoundingBox();
        const b = g.boundingBox;
        const box = [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z];
        leaves.push({ box, piece: plain && list.length > 2 ? id : "part" + ++n });
      });
      out.userData.kqLeaves = leaves;
      return out;
    };
    let set;
    try {
      set = [false, true].map((low) => F.VehicleBig.bus(low)).find((b) => b.trim.userData.kqLeaves);
    } finally {
      F.Geo.merge = orig;
      window.THREE.BufferGeometry.prototype.applyMatrix4 = apply;
    }
    const leaves = (set.trim.userData.kqLeaves || []).filter(solidish).map((l) => {
      const size = [0, 1, 2].map((a) => l.box[a + 3] - l.box[a]).sort((p, q) => q - p);
      return {
        box: l.box,
        piece: l.piece,
        key: "",
        struct: size[0] >= 2.0 || size[1] >= 0.8,
        thin: size[2] < 0.012,
      };
    });
    return {
      prims: leaves.length,
      penetrations: penetrations(leaves, tol === undefined ? 0.02 : tol),
      floating: floating(leaves),
    };
  }

  /** The Haramain wudu rows (Makkah and Madinah) rebuilt into a throw-away batch; each material of the row is a piece. */
  function haramain(tol) {
    const out = {};
    ["makkah", "madinah"].forEach((city) => {
      const B = new P.Batch(P.Materials.UV_SCALES, null);
      const c = { B, colliders: [] };
      const buckets = capture(() => P.HolyWudu.build(c, city), true);
      B.buckets.forEach((b) => buckets.add(b));
      const prims = primitives(buckets);
      const xs = prims.flatMap((q) => [q.box[0], q.box[3]]);
      const zs = prims.flatMap((q) => [q.box[2], q.box[5]]);
      const floor = {
        box: [
          Math.min(...xs) - 2,
          -1,
          Math.min(...zs) - 2,
          Math.max(...xs) + 2,
          0.1,
          Math.max(...zs) + 2,
        ],
        piece: "courtyardFloor",
        struct: true,
        thin: false,
      };
      const all = prims.concat(floor);
      out[city] = {
        prims: prims.length,
        penetrations: penetrations(all, tol === undefined ? 0.02 : tol),
        floating: floating(all),
      };
    });
    return out;
  }

  /** Run `fn` with Geo.merge recording the boxes of its inputs (and following applyMatrix4); returns { result, set }. */
  function recordMerges(fn, separate) {
    const F = KQ.Figures;
    const orig = F.Geo.merge;
    const apply = window.THREE.BufferGeometry.prototype.applyMatrix4;
    let n = 0;
    window.THREE.BufferGeometry.prototype.applyMatrix4 = function (m) {
      const leaves = this.userData.kqLeaves;
      if (leaves) leaves.forEach((l) => (l.box = moved(l.box, m)));
      return apply.call(this, m);
    };
    F.Geo.merge = function (list) {
      const out = orig.call(this, list);
      const plain = list.every((g) => !g.userData.kqLeaves);
      const id = "merge" + ++n;
      const leaves = [];
      list.forEach((g, i) => {
        if (g.userData.kqLeaves) return leaves.push(...g.userData.kqLeaves);
        g.computeBoundingBox();
        const b = g.boundingBox;
        const box = [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z];
        leaves.push({
          box,
          piece: !separate && plain && list.length > 2 ? id : "part" + ++n,
          index: i,
        });
      });
      out.userData.kqLeaves = leaves;
      return out;
    };
    try {
      return fn();
    } finally {
      F.Geo.merge = orig;
      window.THREE.BufferGeometry.prototype.applyMatrix4 = apply;
    }
  }

  /**
   * The cabin of every car style (F.VehicleCarInside.pieces): floor and liner, dash, then each seat (cushion + back [+ headrest])
   * grouped as one piece. Floating = touching neither the floor liner nor a wall liner.
   */
  function car(tol) {
    const F = KQ.Figures;
    const out = {};
    F.VehicleCarShape.STYLES.forEach((name) => {
      [false, true].forEach((low) => {
        const s = F.VehicleCarShape.style(name);
        const pieces = recordMerges(() => F.VehicleCarInside.pieces(s, 0.36, low), true);
        const leaves = pieces[0].g.userData.kqLeaves;
        const seatsN = 2 + s.rows.length;
        const front = low ? 3 : 4; // base, cushion, back [, headrest]
        const grouped = leaves.map((l) => {
          const i = l.index;
          let piece = i === 5 ? "console" : "front"; // the front liner and the dash are one assembly
          if (i >= 6) {
            const k = i - 6;
            const seat =
              k < 2 * front ? Math.floor(k / front) : 2 + Math.floor((k - 2 * front) / 3);
            piece = "seat" + seat;
          }
          const size = [0, 1, 2].map((a) => l.box[a + 3] - l.box[a]).sort((p, q) => q - p);
          return { box: l.box, piece, key: "", struct: i === 0, thin: size[2] < 0.012 };
        });
        out[name + (low ? ":low" : "")] = {
          prims: grouped.length,
          seats: seatsN,
          penetrations: penetrations(grouped, tol === undefined ? 0.02 : tol),
          floating: floating(grouped),
        };
      });
    });
    return out;
  }
  /** Drop the skin shells (a body-sized box) and everything outside the cabin (cab front, rear, roof signs, wheels). */
  function solidish(l) {
    const b = l.box;
    const size = [0, 1, 2].map((a) => b[a + 3] - b[a]).sort((p, q) => q - p);
    const inside = Math.abs(b[0]) <= 1.2 && Math.abs(b[3]) <= 1.2 && b[2] >= -4.9 && b[5] <= 4.9;
    return size[2] < 1.0 && inside && b[1] >= 0.3 && b[4] <= 3.0;
  }
  /** The axis-aligned box of a box moved by the matrix. */
  function moved(b, m) {
    const e = m.elements;
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < 8; i += 1) {
      const x = b[i & 1 ? 3 : 0];
      const y = b[i & 2 ? 4 : 1];
      const z = b[i & 4 ? 5 : 2];
      const v = [
        e[0] * x + e[4] * y + e[8] * z + e[12],
        e[1] * x + e[5] * y + e[9] * z + e[13],
        e[2] * x + e[6] * y + e[10] * z + e[14],
      ];
      v.forEach((c, a) => {
        lo[a] = Math.min(lo[a], c);
        hi[a] = Math.max(hi[a], c);
      });
    }
    return lo.concat(hi);
  }

  window.__op = { home, mosque, bus, haramain, car, capture, analyse, primitives, depth, gap };
}
