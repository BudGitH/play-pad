/* ============================================================================
 * FILE: vehicle-traced.js
 * PURPOSE: Kampung Quest: the traced vehicles' meshes (F.VehicleTraced), unpacked from vehicle-data-<name>.js.
 *          A vehicle comes as at most five layers, each ONE draw call:
 *            paint (the clearcoat body), trim (everything dark, bright or lit: one shader by class), glass,
 *            decal (badges and plates) and led (the bus's sign), both read from one picture.
 *          Every triangle belongs to a part ("body", "door0".."door3", "steer", "roof", "rear" ...). A layer has one
 *          set of vertices; variant(layer, mask) only picks the triangles whose part is not in `mask`, and part(layer,
 *          bits) only those that are, so a door, the roof or the bus's rear is split out without copying a vertex.
 *            F.VehicleTraced.set(name, {lhd, low}) -> { variant(layer, mask), part(layer, bits), wheel(axle, side),
 *              axle(axle), solo(layer, bits), layers }
 *              bent(key, move): the same set with its points moved (a saddle post pushed in), move(point, part's bit)
 *          Doors are numbered as everywhere in the game: 0 front right, 1 front left, 2 rear right, 3 rear left.
 * BUSINESS CONTEXT: PLAY-032, features/kampung-quest-vehicle-models/ (AC-1 to AC-3, AC-10). The models are made by
 *   models/*_model.py there, reduced by game.py and packed by pack.py (which describes the format).
 * DEPENDENCIES: KQ.Figures.VehicleData, VehicleMats; THREE.
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicle-models.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const CLS = () => F.VehicleMats.CLS;
  /** The bit of every part that can be split out of the merged body. */
  const BIT = {
    door0: 1,
    door1: 2,
    door2: 4,
    door3: 8,
    steer: 16,
    roof: 32,
    rear: 64,
    rearbadge: 64,
    rearinside: 64,
    bellows: 128,
    gate0: 256,
    gate1: 512,
    gate2: 1024,
    fork: 2048,
    stand: 4096,
    crank: 8192,
    pedalL: 16384,
    pedalR: 32768,
  };
  /** The data numbers a door from the left (its drawn half); the game numbers them from the right. */
  const RENAME = { door0: "door1", door1: "door0", door2: "door3", door3: "door2" };
  const MIRROR = {
    door0: "door1",
    door1: "door0",
    door2: "door3",
    door3: "door2",
    gate0: "gate1",
    gate1: "gate0",
  };
  /** What each colour slot of the models is in the game: [layer, class, linear r, g, b, opacity of glass]. */
  const LOOKS = {
    paint: ["paint", "matte", 1, 1, 1],
    paint2: ["trim", "paint2", 1, 1, 1],
    white: ["trim", "satin", 0.8, 0.8, 0.79],
    black: ["trim", "gloss", 0.012, 0.012, 0.014],
    matte: ["trim", "matte", 0.03, 0.03, 0.032],
    gap: ["trim", "matte", 0.004, 0.004, 0.005],
    rubber: ["trim", "rubber", 0.022, 0.022, 0.023],
    chrome: ["trim", "chrome", 0.85, 0.85, 0.87],
    silver: ["trim", "chrome", 0.62, 0.63, 0.65],
    gun: ["trim", "metal", 0.1, 0.1, 0.11],
    gold: ["trim", "chrome", 0.72, 0.48, 0.05],
    steel: ["trim", "metal", 0.3, 0.27, 0.23],
    lens: ["trim", "lens", 0.55, 0.58, 0.62],
    lampdark: ["trim", "lens", 0.02, 0.022, 0.028],
    red: ["trim", "lens", 0.62, 0.01, 0.012],
    darkred: ["trim", "lens", 0.1, 0.004, 0.008],
    amber: ["trim", "lens", 0.95, 0.28, 0.01],
    seat: ["trim", "matte", 0.05, 0.05, 0.055],
    trim: ["trim", "matte", 0.035, 0.036, 0.04],
    yellow: ["trim", "satin", 0.9, 0.55, 0.02],
    fabric: ["trim", "satin", 0.44, 0.44, 0.46],
    fold: ["trim", "matte", 0.09, 0.09, 0.1],
    blue: ["trim", "satin", 0, 0.18, 0.75],
    head: ["trim", "head", 0.85, 0.88, 0.92],
    drl: ["trim", "drl", 0.95, 0.97, 1],
    tail: ["trim", "tail", 0.62, 0.01, 0.012],
    brake: ["trim", "brake", 0.62, 0.01, 0.012],
    brakedark: ["trim", "brakeDark", 0.1, 0.004, 0.008],
    ind: ["trim", "indL", 0.95, 0.28, 0.01],
    reverse: ["trim", "reverse", 0.6, 0.62, 0.66],
    glass: ["glass", "matte", 0.03, 0.038, 0.045, 0.62],
    tint: ["glass", "matte", 0.05, 0.06, 0.07, 0.45],
    clear: ["glass", "matte", 0.6, 0.66, 0.72, 0.46],
    decal: ["decal", "matte", 1, 1, 1],
    led: ["led", "matte", 1, 1, 1],
  };
  const LAYERS = ["paint", "trim", "glass", "decal", "led"];
  const cache = {};

  /** Numbers of a base64 text as a typed array. */
  const read = (Type, text) => new Type(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);

  /** The whole of a packed piece as typed arrays. */
  function open(raw) {
    const out = {
      p: read(Int16Array, raw.p),
      n: read(Int8Array, raw.n),
      t: read(Uint16Array, raw.t),
    };
    out.u = raw.u ? read(Uint16Array, raw.u) : null;
    return out;
  }

  /** The first and last vertex used by triangles [from, to) of a piece (a group's vertices are in one run). */
  function span(t, from, to) {
    let lo = Infinity;
    let hi = -1;
    for (let i = from; i < to; i += 1) {
      if (t[i] < lo) lo = t[i];
      if (t[i] > hi) hi = t[i];
    }
    return [lo, hi + 1];
  }

  /**
   * One colour group of a piece as its own small mesh.
   * @param {object} a the piece's typed arrays @param {number} grain metres per unit
   * @param {string} slot its colour @param {number[]} tri [from, to) in the index list
   * @param {number} side 1 as drawn, -1 mirrored
   */
  function chunk(a, grain, slot, tri, side) {
    const [lo, hi] = span(a.t, tri[0], tri[1]);
    const n = hi - lo;
    const look = LOOKS[slot];
    const c = { layer: look[0], n, pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3) };
    for (let i = 0; i < n * 3; i += 1) {
      const s = i % 3 ? 1 : side;
      c.pos[i] = a.p[lo * 3 + i] * grain * s;
      c.nrm[i] = (a.n[lo * 3 + i] / 127) * s;
    }
    c.idx = Uint32Array.from(a.t.subarray(tri[0], tri[1]), (k) => k - lo);
    if (side < 0) for (let i = 0; i < c.idx.length; i += 3) c.idx.subarray(i + 1, i + 3).reverse();
    colour(c, slot, look);
    if (a.u) c.uv = Float32Array.from(a.u.subarray(lo * 2, hi * 2), uv);
    return c;
  }

  /** A picture place: the data counts the rows from the top, three.js from the bottom. */
  const uv = (v, i) => (i % 2 ? 1 - v / 65535 : v / 65535);

  /** Colour and class of a chunk's vertices; an indicator takes its side of the vehicle. */
  function colour(c, slot, look) {
    const size = c.layer === "glass" ? 4 : 3;
    c.col = new Float32Array(c.n * size);
    c.cls = new Float32Array(c.n).fill(CLS()[look[1]]);
    for (let i = 0; i < c.n; i += 1) {
      for (let k = 0; k < size; k += 1) c.col[i * size + k] = look[2 + k];
      if (slot === "ind" && c.pos[i * 3] < 0) c.cls[i] = CLS().indR;
    }
  }

  /**
   * Every colour group of a piece, once for each side it is drawn on, as chunks with their part.
   * @param {boolean} lhd the driver sits on the left @param {boolean} whole the whole body is mirrored for that (a bus:
   *   its door changes sides too; lettering would read backwards, so such a bus is built without marks)
   */
  function chunksOf(data, raw, lhd, whole) {
    const a = open(raw);
    const out = [];
    let at = 0;
    raw.g.forEach(function ([s, o, count]) {
      const tri = [at, (at += count * 3)];
      const own = data.parts[o];
      const swap = lhd && (whole || own === "driver" || own === "steer");
      (raw.twin ? [1, -1] : [swap ? -1 : 1]).forEach(function (side) {
        const c = chunk(a, data.grain, data.slots[s], tri, side);
        const name = RENAME[own] || own;
        c.part = raw.twin && side < 0 ? MIRROR[name] || name : name;
        out.push(c);
      });
    });
    return out;
  }

  /** Copy the chunks' arrays of one attribute into one. */
  function joined(list, key, size) {
    const out = new Float32Array(list.reduce((sum, c) => sum + c.n * size, 0));
    let at = 0;
    list.forEach(function (c) {
      out.set(c[key], at);
      at += c.n * size;
    });
    return new THREE.BufferAttribute(out, size);
  }

  /** The chunks of one layer as shared vertex attributes, one long index list and where each part is in it. */
  function gather(chunks, layer) {
    const list = chunks.filter((c) => c.layer === layer);
    if (!list.length) return null;
    list.sort((a, b) => (BIT[a.part] || 0) - (BIT[b.part] || 0));
    const at = { position: joined(list, "pos", 3), normal: joined(list, "nrm", 3) };
    if (layer === "decal" || layer === "led") at.uv = joined(list, "uv", 2);
    else at.color = joined(list, "col", layer === "glass" ? 4 : 3);
    if (layer === "trim") at.aSkin = joined(list, "cls", 1);
    const count = list.reduce((sum, c) => sum + c.idx.length, 0);
    const index = new (at.position.count < 65536 ? Uint16Array : Uint32Array)(count);
    const runs = [];
    let first = 0;
    let base = 0;
    list.forEach(function (c) {
      c.idx.forEach((k, i) => (index[first + i] = k + base));
      runs.push({ bit: BIT[c.part] || 0, from: first, to: first + c.idx.length });
      first += c.idx.length;
      base += c.n;
    });
    return { at, index, runs, sphere: null };
  }

  /** A geometry on a layer's shared vertices with only the runs that pass `wanted` (null when none does). */
  function pick(layer, wanted) {
    if (!layer) return null;
    const runs = layer.runs.filter(wanted);
    const count = runs.reduce((sum, r) => sum + r.to - r.from, 0);
    if (!count) return null;
    const g = new THREE.BufferGeometry();
    Object.keys(layer.at).forEach((k) => g.setAttribute(k, layer.at[k]));
    const index = new layer.index.constructor(count);
    let at = 0;
    runs.forEach(function (r) {
      index.set(layer.index.subarray(r.from, r.to), at);
      at += r.to - r.from;
    });
    g.setIndex(new THREE.BufferAttribute(index, 1));
    if (!layer.sphere) {
      g.computeBoundingSphere();
      layer.sphere = g.boundingSphere;
    }
    g.boundingSphere = layer.sphere.clone();
    return g;
  }

  /** The triangles of some parts of a layer with vertices of their own, for a part whose shape changes. */
  function alone(layer, bits) {
    const g = pick(layer, (r) => (r.bit & bits) !== 0);
    const old = g.index.array;
    const place = new Map();
    const index = Uint16Array.from(old, function (k) {
      if (!place.has(k)) place.set(k, place.size);
      return place.get(k);
    });
    const out = new THREE.BufferGeometry();
    Object.keys(g.attributes).forEach(function (name) {
      const { array, itemSize } = g.attributes[name];
      const own = new Float32Array(place.size * itemSize);
      place.forEach((to, from) =>
        own.set(array.subarray(from * itemSize, (from + 1) * itemSize), to * itemSize),
      );
      out.setAttribute(name, new THREE.BufferAttribute(own, itemSize));
    });
    return out.setIndex(new THREE.BufferAttribute(index, 1));
  }

  /** One geometry of wheel chunks (all in the trim shader), each moved by its place. */
  function wheelGeo(chunks) {
    const layer = gather(chunks, "trim");
    return pick(layer, () => true);
  }

  /** The wheel pieces of a tier: { F: {raw, at}, R: ... }; a car's four are one drawing. */
  function wheelsOf(data, tier) {
    const out = {};
    data.tiers[tier]
      .filter((q) => q.kind === "wheel")
      .forEach(function (raw) {
        const axle = data.parts[raw.g[0][1]].slice(-1);
        out[axle] = { raw, at: raw.at.filter((p) => axle === "R" || p[2] > 0) };
        if (raw.at.length > 2) out.R = { raw, at: raw.at.filter((p) => p[2] < 0) };
      });
    return out;
  }

  /** The chunks of one wheel, show face toward `side`, moved by `dx`. Its painted rim goes through the trim shader. */
  function wheelChunks(data, raw, side, dx) {
    const a = open(raw);
    let at = 0;
    return raw.g.map(function ([s, , count]) {
      const c = chunk(a, data.grain, data.slots[s], [at, (at += count * 3)], side);
      if (c.layer === "paint") c.cls.fill(CLS().paint1);
      c.layer = "trim";
      for (let i = 0; i < c.n; i += 1) c.pos[i * 3] += dx;
      return c;
    });
  }

  /** Remember the result of `make` in a set under a key. */
  function kept(set, key, make) {
    if (!(key in set.made)) set.made[key] = make();
    return set.made[key];
  }

  /** Unpack a vehicle for a tier and a driver's side. */
  function make(name, low, lhd) {
    const data = F.VehicleData[name];
    const tier = low ? "low" : "hi";
    const chunks = data.tiers[tier]
      .filter((q) => q.kind !== "wheel")
      .flatMap((raw) => chunksOf(data, raw, lhd, name === "bus"));
    const layers = {};
    LAYERS.forEach((k) => (layers[k] = gather(chunks, k)));
    const wheels = wheelsOf(data, tier);
    const set = views({ name, layers, wheels, made: {} });
    set.wheel = (axle, side) =>
      kept(set, "w" + axle + side, () => wheelGeo(wheelChunks(data, wheels[axle].raw, side, 0)));
    set.axle = (axle) =>
      kept(set, "a" + axle, () =>
        wheelGeo(wheels[axle].at.flatMap((p) => wheelChunks(data, wheels[axle].raw, p[3], p[0]))),
      );
    return set;
  }

  /** A layer with every point moved by `move(point, bit of its part)`; all else is shared with the old one. */
  function moved(layer, move) {
    const array = layer.at.position.array.slice();
    const done = new Set();
    layer.runs.forEach(function (run) {
      for (let i = run.from; i < run.to; i += 1) {
        const k = layer.index[i] * 3;
        if (done.has(k)) continue;
        done.add(k);
        array.set(move([array[k], array[k + 1], array[k + 2]], run.bit), k);
      }
    });
    const position = new THREE.BufferAttribute(array, 3);
    return Object.assign({}, layer, {
      at: Object.assign({}, layer.at, { position }),
      sphere: null,
    });
  }

  /** The ways to take geometries out of a set's layers. */
  function views(set) {
    const { layers } = set;
    set.variant = (layer, mask) =>
      kept(set, layer + "-" + (mask || 0), () =>
        pick(layers[layer], (r) => !(r.bit & (mask || 0))),
      );
    set.part = (layer, bits) =>
      kept(set, layer + "+" + bits, () => pick(layers[layer], (r) => (r.bit & bits) !== 0));
    set.solo = (layer, bits) => alone(layers[layer], bits);
    set.bent = (key, move) =>
      kept(set, "bent-" + key, function () {
        const own = {};
        LAYERS.forEach((k) => (own[k] = layers[k] && moved(layers[k], move)));
        return views(Object.assign({}, set, { layers: own, made: {} }));
      });
    return set;
  }

  /**
   * The meshes of a traced vehicle, unpacked once and shared by every copy in the game.
   * @param {"seal"|"alphard"|"dyna"|"bus"|"buzz"|"vstrom"|"mobot"} name
   * @param {{lhd?:boolean, low?:boolean}} [opts] the driver's side (left in Makkah and Madinah), the light tier
   */
  function set(name, opts) {
    const o = opts || {};
    const key = [name, o.low ? "low" : "hi", o.lhd ? "l" : "r"].join("-");
    return cache[key] || (cache[key] = make(name, Boolean(o.low), Boolean(o.lhd)));
  }

  /**
   * Show the makers' badges and the plates? The one switch for all of them (AC-10): set it false before the vehicles
   * are built and every vehicle goes without.
   */
  F.VehicleTraced = { set, BIT, LAYERS, decals: true };
})((window.KQ = window.KQ || {}));
