/* Kampung Quest — the modelled environment (KQ.WorldParts.Env): puts the Blender-made assets of
   js/world/env-data-<set>.js (features/kampung-quest-environment/models) into the shared static Batch, so a station,
   a shophouse or a lamp adds triangles but no draw calls. An asset's parts name the world's own materials; colours are
   per vertex (a palette, some entries recolourable by name) with ambient occlusion baked in Blender.
   Small parts carry a "near" flag: they go to their own meshes, hidden on the low tier and beyond NEAR metres. What stands
   inside a shop (put with { near: "shop" }) is hidden beyond SHOP metres, on every tier. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const NEAR = { low: 0, med: 34, high: 52 };
  const SHOP = { low: 30, med: 40, high: 56 };
  const index = new Map(); // asset name -> { e, set }
  const placed = {}; // how often each asset was put into the world (for the browser tests)
  const bytes = {}; // set -> ArrayBuffer (decoded on first use)
  const tmp = new THREE.Color();

  /** Decode a set's base64 blob. */
  function blobOf(set) {
    if (!bytes[set]) {
      const s = atob(KQ.EnvData[set].b);
      const u = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i += 1) u[i] = s.charCodeAt(i);
      bytes[set] = u.buffer;
    }
    return bytes[set];
  }

  /** The table entry of an asset (throws on an unknown name: a typo must not ship as a hole in the town). */
  function find(name) {
    // (looked through again for a set that was loaded later: js/game/visit-show.js)
    if (!index.has(name))
      Object.keys(KQ.EnvData || {}).forEach((set) =>
        Object.keys(KQ.EnvData[set].t).forEach((n) =>
          index.set(n, index.get(n) || { e: KQ.EnvData[set].t[n], set }),
        ),
      );
    if (!index.has(name)) throw new Error("Env: no asset named " + name);
    return index.get(name);
  }

  /** One packed part (kept on the table entry): its sizes; `opened` adds its points when a mesh is made of it. */
  function viewsOf(it, p) {
    const [, , , nv, ni, , cast] = p;
    // cast: the first entries of the index throw shadows
    if (!p.view) p.view = { nv, ni, cast, k: it.e.k, set: it.set, it, p };
    return p.view;
  }

  /** The typed views of a part, read from its set's blob the first time. */
  function opened(v) {
    if (v.pos) return v;
    const [, slot, , nv, ni, off] = v.p;
    const buf = blobOf(v.set);
    let at = v.it.e.o + off;
    const take = (T, n) => {
      const view = new T(buf, at, n);
      at += view.byteLength;
      return view;
    };
    v.pos = take(Int16Array, nv * 3);
    v.idx = take(Uint16Array, ni);
    v.uv = slot ? take(Uint16Array, nv * 2) : null;
    v.nor = take(Int8Array, nv * 3);
    v.ao = take(Uint8Array, nv);
    v.pal = take(Uint8Array, nv);
    return v;
  }

  /** The palette as linear colours, with the caller's colours for the named entries ("@wall=f4ead6"). */
  function palette(e, over) {
    const out = new Float32Array(e.c.length * 3);
    e.c.forEach((c, i) => {
      const [name, hex] = c[0] === "@" ? c.slice(1).split("=") : ["", c];
      const set = over && name && over[name] !== undefined;
      tmp.set(set ? over[name] : parseInt(hex, 16));
      out.set([tmp.r, tmp.g, tmp.b], i * 3);
    });
    return out;
  }

  /** The ground footprint of an asset under a matrix (for chunking). */
  function footprint(b, m) {
    const e = m.elements;
    const cx = (b[0] + b[3]) / 2;
    const cz = (b[2] + b[5]) / 2;
    const hx = (b[3] - b[0]) / 2;
    const hz = (b[5] - b[2]) / 2;
    return {
      cx: e[0] * cx + e[8] * cz + e[12],
      cz: e[2] * cx + e[10] * cz + e[14],
      ext:
        2 *
        Math.max(
          Math.abs(e[0]) * hx + Math.abs(e[8]) * hz,
          Math.abs(e[2]) * hx + Math.abs(e[10]) * hz,
        ),
    };
  }

  /** Material keys that a room's own light falls on (steel too: outside it mirrors the sky, in here a pole would be blue). */
  const ROOM_KEYS = new Set(["plastic", "dark", "metal", "chrome"]);

  /** The material of a part: the lamps of a shop are on by day too, and a `lit` room (a train's inside) has its own light. */
  function litKey(key, opt) {
    if (key === "lamp" && opt.near === "shop") return "bulb";
    return opt.lit && ROOM_KEYS.has(key) ? "shop" : key;
  }

  /** Queue one asset's parts under a matrix, then the assets it reuses (their places are in the table's `u`). */
  function place(B, name, m, opt) {
    const it = find(name);
    const cols = palette(it.e, opt.c);
    const foot = footprint(it.e.b, m);
    it.e.p.forEach((p) => {
      const [, slot, near, nv] = p;
      const key = litKey(p[0], opt);
      const group = opt.whole ? "" : opt.near || (near ? "near" : "");
      const bucket = B.bucket(group ? key + "~" + group : key);
      const rect = slot ? rectOf(slot, opt.art, key === "shop" ? P.ShopArt : P.EnvArt) : null;
      const pr = { part: viewsOf(it, p), m, cols, count: nv, scale: B.uvScales[key], rect };
      bucket.prims.push(Object.assign(pr, foot));
    });
    (it.e.u || []).forEach(([child, x, y, z, turn, sx, sy, sz]) =>
      place(B, child, P.compose(x, y, z, turn, sx, sy, sz).clone().premultiply(m), opt),
    );
  }

  /**
   * Place an asset. o: { c: {colour name: hex}, art: {card name: art slot or uv rect}, s: scale or [x, y, z],
   * near: "shop" for things inside a shop, drawn only from close by; whole: its small parts stay with the rest;
   * lit: a room with its own light }.
   * @returns the asset's box { x0, y0, z0, x1, y1, z1 } in its own axes, scaled (for colliders).
   */
  function put(B, name, x, y, z, rot, o) {
    const opt = o || {};
    const s = Array.isArray(opt.s) ? opt.s : [opt.s || 1, opt.s || 1, opt.s || 1];
    placed[name] = (placed[name] || 0) + 1;
    place(B, name, P.compose(x, y, z, rot || 0, s[0], s[1], s[2]).clone(), opt);
    const b = find(name).e.b;
    return {
      x0: b[0] * s[0],
      y0: b[1] * s[1],
      z0: b[2] * s[2],
      x1: b[3] * s[0],
      y1: b[4] * s[1],
      z1: b[5] * s[2],
    };
  }

  /**
   * A flat signboard drawn on the art atlas. o: { x, y, z, w, h, rot, text, sub, bg, fg, matt }. Self-lit unless matt.
   */
  function board(B, o) {
    const tall = Math.max(48, Math.min(96, Math.round((o.h * 130) / 8) * 8)); // about 130 px a metre
    const wide = Math.min(560, Math.round((tall * o.w) / o.h));
    const slot = ["label", o.text, o.sub || "", o.bg || "", o.fg || "", wide, tall].join("|");
    B.plane(o.matt ? "art" : "artLit", o.x, o.y, o.z, o.w, o.h, o.rot || 0, P.EnvArt.rect(slot));
  }

  /** The UV rectangle of an art card on its sheet: a fixed slot, or the caller's choice for a named card ("@name=slot"). */
  function rectOf(slot, art, sheet) {
    const [name, own] = slot[0] === "@" ? slot.slice(1).split("=") : [slot];
    const pick = (art && art[name]) || own || name;
    return Array.isArray(pick) ? pick : sheet.rect(pick);
  }

  const mn = new THREE.Matrix3();
  const uv2 = [0, 0];
  /**
   * Write one placed part into merged arrays: its corners from corner `at` on, the triangles that throw a shadow from
   * index entry `ai` on, the others from `bi` on.
   * `out` has pos, ix, uv (or null) and `put(corner, normal xyz, colour rgb)` (batch-build.js, `floats`).
   */
  function write(pr, out, at, ai, bi) {
    const v = opened(pr.part);
    const n = mn.getNormalMatrix(pr.m).elements;
    const flip = pr.m.determinant() < 0;
    for (let i = 0; i < v.ni; i += 1) {
      // a mirrored asset needs its triangles wound the other way round
      out.ix[i < v.cast ? ai + i : bi + i - v.cast] =
        at + v.idx[flip ? i - (i % 3) + ((3 - (i % 3)) % 3) : i];
    }
    for (let j = 0; j < v.nv; j += 1) corner(pr, n, j, out, at + j);
  }

  /** One corner: position, normal, colour x occlusion, and UVs (art card, or world-projected). */
  function corner(pr, n, j, out, q) {
    const v = pr.part;
    const e = pr.m.elements;
    const nv = v.nv;
    const x = v.pos[j] * v.k;
    const y = v.pos[j + nv] * v.k;
    const z = v.pos[j + nv * 2] * v.k;
    const a = v.nor[j];
    const b = v.nor[j + nv];
    const c = v.nor[j + nv * 2];
    const px = e[0] * x + e[4] * y + e[8] * z + e[12];
    const py = e[1] * x + e[5] * y + e[9] * z + e[13];
    const pz = e[2] * x + e[6] * y + e[10] * z + e[14];
    let nx = n[0] * a + n[3] * b + n[6] * c;
    let ny = n[1] * a + n[4] * b + n[7] * c;
    let nz = n[2] * a + n[5] * b + n[8] * c;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const k = q * 3;
    out.pos[k] = px;
    out.pos[k + 1] = py;
    out.pos[k + 2] = pz;
    const ao = v.ao[j] / 255;
    const p = v.pal[j] * 3;
    out.put(q, nx, ny, nz, pr.cols[p] * ao, pr.cols[p + 1] * ao, pr.cols[p + 2] * ao);
    if (!out.uv) return;
    if (pr.rect) {
      const r = pr.rect;
      uv2[0] = r[0] + (v.uv[j] / 65535) * (r[2] - r[0]);
      uv2[1] = r[1] + (v.uv[j + nv] / 65535) * (r[3] - r[1]);
    } else if (pr.scale) P.worldUV(px, py, pz, nx, ny, nz, pr.scale, uv2);
    else uv2[0] = uv2[1] = 0;
    out.uv[q * 2] = uv2[0];
    out.uv[q * 2 + 1] = uv2[1];
  }

  /** Plain float arrays for `nv` corners and `ni` index entries (what `write` fills for `geometry`). */
  function floats(nv, ni) {
    const nor = new Float32Array(nv * 3);
    const col = new Float32Array(nv * 3);
    const out = { pos: new Float32Array(nv * 3), nor, col, uv: new Float32Array(nv * 2) };
    out.ix = new Uint32Array(ni);
    out.put = (q, x, y, z, r, g, b) => {
      nor.set([x, y, z], q * 3);
      col.set([r, g, b], q * 3);
    };
    return out;
  }

  /** Some parts of an asset merged into one BufferGeometry in its own axes. */
  function merged(it, parts, cols) {
    const sum = (k) => parts.reduce((n, p) => n + p[k], 0);
    const out = floats(sum(3), sum(4));
    let at = 0;
    let ai = 0;
    parts.forEach((p) => {
      const part = viewsOf(it, p);
      write({ part, m: new THREE.Matrix4(), cols }, out, at, ai, ai + part.cast);
      at += p[3];
      ai += p[4];
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(out.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(out.nor, 3));
    g.setAttribute("color", new THREE.BufferAttribute(out.col, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(out.uv, 2));
    g.setIndex(new THREE.BufferAttribute(out.ix, 1));
    return g;
  }

  /** A geometry with no triangles, with every list that a merged one has. */
  function nothing() {
    const g = new THREE.BufferGeometry();
    const list = (n) => new THREE.BufferAttribute(new Float32Array(0), n);
    Object.entries({ position: 3, normal: 3, color: 3, uv: 2 }).forEach(([k, n]) =>
      g.setAttribute(k, list(n)),
    );
    return g;
  }

  /**
   * An asset as one BufferGeometry (position, normal, colour; plain triangles) for instancing: use it with a single
   * vertex-coloured material, whatever materials its parts name. opt.c recolours like `put`.
   */
  function geometry(name, opt) {
    const it = find(name);
    placed[name] = (placed[name] || 0) + 1;
    if (!KQ.EnvData[it.set].b) return nothing(); // its file could not be loaded: the town does without
    return merged(it, it.e.p, palette(it.e, opt && opt.c)).toNonIndexed();
  }

  /**
   * An asset for a mesh of its own, that comes and goes (a thing held in the hands): [{ key, geometry }], one for each
   * material it names. c recolours like `put`. The caller disposes of the geometries.
   */
  function pieces(name, c) {
    const it = find(name);
    const cols = palette(it.e, c);
    const keys = [...new Set(it.e.p.map((p) => p[0]))];
    return keys.map((key) => ({
      key,
      geometry: merged(
        it,
        it.e.p.filter((p) => p[0] === key),
        cols,
      ),
    }));
  }

  /** Small-part materials: a ground cell of them is a few pixels beyond this many metres, but still a draw call. */
  const SMALL =
    /^batch:(metal|gold|lamp|bulb|pane|plastic|chrome|neon|storePlastic|wood|marking|dark|beacon|terrazzo|wallTile|leaf)@-?\d/;
  const FAR = { low: 150, med: 230, high: 360 };
  /**
   * Streets of low houses: this far away they are a line of haze behind the nearer ones. What stands taller than TALL
   * (blocks of flats, minarets, the clock tower, the skyline over the bay) is always drawn.
   */
  const HOUSES = { low: 190, med: 380, high: 1000 };
  const TALL = 26;
  const CELL = /^batch:.*@(-?\d.*)$/;
  /** The cells of low houses, one entry for each square of ground, so that a house is shown or hidden whole: [{ meshes, box }]. */
  function houseCells(cells) {
    const by = {};
    cells.forEach(function (m) {
      const at = CELL.exec(m.name)[1];
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      by[at] = by[at] || { meshes: [], box: new THREE.Box3() };
      by[at].meshes.push(m);
      by[at].box.union(m.geometry.boundingBox);
    });
    return Object.values(by).filter((h) => h.box.max.y < TALL);
  }

  /** The meshes shown by distance: the near-only parts, and the far cells of small parts and of low houses. */
  function nearSet(group) {
    P.FarInstances.split(group);
    const list = group.children.filter((m) => m.userData.near);
    list.forEach((m) => (m.visible = false));
    const cells = group.children.filter((m) => !m.userData.near && CELL.test(m.name));
    const small = cells.filter((m) => SMALL.test(m.name));
    const houses = houseCells(cells.filter((m) => !SMALL.test(m.name)));
    const halves = group.children.filter((m) => m.userData.span);
    return { group, list, small, houses, halves, tier: "high", x: 1e9, z: 1e9, stale: false };
  }

  /** Show what is within the tier's distance of (x, z); cheap enough to call every frame. */
  function updateNear(s, x, z, tier) {
    if (s.stale) Object.assign(s, nearSet(s.group)); // the town has grown (stream.js)
    if (tier === s.tier && Math.abs(x - s.x) + Math.abs(z - s.z) < 2) return;
    Object.assign(s, { tier, x, z });
    const within = (m, d) => {
      const c = m.geometry.boundingSphere;
      return d > 0 && Math.hypot(c.center.x - x, c.center.z - z) < d + c.radius * 0.7;
    };
    const t = NEAR[tier] === undefined ? "med" : tier;
    s.list.forEach((m) => (m.visible = within(m, (m.userData.near === "shop" ? SHOP : NEAR)[t])));
    s.small.forEach((m) => (m.visible = within(m, FAR[t])));
    P.FarInstances.show(s.halves, x, z);
    s.houses.forEach(function (h) {
      const dx = Math.max(h.box.min.x - x, x - h.box.max.x, 0);
      const dz = Math.max(h.box.min.z - z, z - h.box.max.z, 0);
      const show = Math.hypot(dx, dz) < HOUSES[t];
      h.meshes.forEach((m) => (m.visible = show));
    });
  }

  /** Release the decoded blobs once the world is built (the merged meshes hold their own copies). */
  function release() {
    index.forEach((it) => it.e.p.forEach((p) => delete p.view));
    Object.keys(bytes).forEach((k) => delete bytes[k]);
  }

  /** Set a mesh of the town that moves now and then to its new place (the town's meshes do not look by themselves). */
  function moved(m) {
    m.updateMatrix();
    m.matrixWorldNeedsUpdate = true;
  }

  P.Env = {
    board,
    moved,
    /** The model set an asset comes in (for P.Stream.whenSet). */
    setOf: (name) => find(name).set,
    put,
    geometry,
    pieces,
    write,
    nearSet,
    updateNear,
    release,
    count: (n) => placed[n] || 0,
  };
})((window.KQ = window.KQ || {}));
