/* Kampung Quest — the modelled environment (KQ.WorldParts.Env): puts the Blender-made assets of
   js/world/env-data-<set>.js (features/kampung-quest-environment/models) into the shared static Batch, so a station,
   a shophouse or a lamp adds triangles but no draw calls. An asset's parts name the world's own materials; colours are
   per vertex (a palette, some entries recolourable by name) with ambient occlusion baked in Blender.
   Small parts carry a "near" flag: they go to their own meshes, hidden on the low tier and beyond NEAR metres. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const NEAR = { low: 0, med: 34, high: 52 };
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
    if (!index.size)
      Object.keys(KQ.EnvData || {}).forEach((set) =>
        Object.keys(KQ.EnvData[set].t).forEach((n) =>
          index.set(n, { e: KQ.EnvData[set].t[n], set }),
        ),
      );
    if (!index.has(name)) throw new Error("Env: no asset named " + name);
    return index.get(name);
  }

  /** The typed views of one packed part (kept on the table entry). */
  function viewsOf(it, p) {
    if (p.view) return p.view;
    const [, slot, , nv, ni, off] = p;
    const buf = blobOf(it.set);
    let at = it.e.o + off;
    const take = (T, n) => {
      const v = new T(buf, at, n);
      at += v.byteLength;
      return v;
    };
    const v = { nv, ni, k: it.e.k };
    v.pos = take(Int16Array, nv * 3);
    v.idx = take(Uint16Array, ni);
    v.uv = slot ? take(Uint16Array, nv * 2) : null;
    v.nor = take(Int8Array, nv * 3);
    v.ao = take(Uint8Array, nv);
    v.pal = take(Uint8Array, nv);
    p.view = v;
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

  /** Queue one asset's parts under a matrix, then the assets it reuses (their places are in the table's `u`). */
  function place(B, name, m, opt) {
    const it = find(name);
    const cols = palette(it.e, opt.c);
    const foot = footprint(it.e.b, m);
    it.e.p.forEach((p) => {
      const [key, slot, near, , ni] = p;
      const bucket = B.bucket(near ? key + "~near" : key);
      const rect = slot ? rectOf(slot, opt.art) : null;
      bucket.modelled = true;
      const pr = { part: viewsOf(it, p), m, cols, count: ni, scale: B.uvScales[key], rect };
      bucket.prims.push(Object.assign(pr, foot));
    });
    (it.e.u || []).forEach(([child, x, y, z, turn, sx, sy, sz]) =>
      place(B, child, P.compose(x, y, z, turn, sx, sy, sz).clone().premultiply(m), opt),
    );
  }

  /**
   * Place an asset. o: { c: {colour name: hex}, art: {card name: art slot or uv rect}, s: scale or [x, y, z] }.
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

  /** The UV rectangle of an art card: a fixed slot, or the caller's choice for a named card. */
  function rectOf(slot, art) {
    const name = slot[0] === "@" ? slot.slice(1) : slot;
    const pick = (art && art[name]) || name;
    return Array.isArray(pick) ? pick : P.EnvArt.rect(pick);
  }

  const mn = new THREE.Matrix3();
  const uv2 = [0, 0];
  /** Write one placed part into the merged arrays at vertex `at` (called by Batch.build). */
  function write(pr, out, at) {
    const v = pr.part;
    const e = pr.m.elements;
    const n = mn.getNormalMatrix(pr.m).elements;
    const flip = pr.m.determinant() < 0;
    for (let i = 0; i < v.ni; i += 1) {
      // a mirrored asset needs its triangles wound the other way round
      const j = v.idx[flip ? i - (i % 3) + ((3 - (i % 3)) % 3) : i];
      vertex(pr, v, e, n, j, out, at + i);
    }
  }

  /** One vertex: position, normal, colour x occlusion, and UVs (art card, or world-projected). */
  function vertex(pr, v, e, n, j, out, q) {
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
    out.nor[k] = nx;
    out.nor[k + 1] = ny;
    out.nor[k + 2] = nz;
    const ao = v.ao[j] / 255;
    const p = v.pal[j] * 3;
    out.col[k] = pr.cols[p] * ao;
    out.col[k + 1] = pr.cols[p + 1] * ao;
    out.col[k + 2] = pr.cols[p + 2] * ao;
    if (pr.rect) {
      const r = pr.rect;
      uv2[0] = r[0] + (v.uv[j] / 65535) * (r[2] - r[0]);
      uv2[1] = r[1] + (v.uv[j + nv] / 65535) * (r[3] - r[1]);
    } else if (pr.scale) P.worldUV(px, py, pz, nx, ny, nz, pr.scale, uv2);
    else uv2[0] = uv2[1] = 0;
    out.uv[q * 2] = uv2[0];
    out.uv[q * 2 + 1] = uv2[1];
  }

  /**
   * An asset as one BufferGeometry (position, normal, colour) for instancing: use it with a single vertex-coloured
   * material, whatever materials its parts name. opt.c recolours like `put`.
   */
  function geometry(name, opt) {
    const it = find(name);
    placed[name] = (placed[name] || 0) + 1;
    const cols = palette(it.e, opt && opt.c);
    const n = it.e.p.reduce((sum, p) => sum + p[4], 0);
    const out = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3) };
    Object.assign(out, { col: new Float32Array(n * 3), uv: new Float32Array(n * 2) });
    let at = 0;
    it.e.p.forEach((p) => {
      write({ part: viewsOf(it, p), m: new THREE.Matrix4(), cols }, out, at);
      at += p[4];
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(out.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(out.nor, 3));
    g.setAttribute("color", new THREE.BufferAttribute(out.col, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(out.uv, 2));
    return g;
  }

  /** A named point of a placed asset in world space (a seat, a lamp): { x, y, z }. */
  function anchor(name, key, x, y, z, rot) {
    const a = find(name).e.a[key];
    const v = new THREE.Vector3(a[0], a[1], a[2]).applyMatrix4(
      P.compose(x, y, z, rot || 0, 1, 1, 1),
    );
    return { x: v.x, y: v.y, z: v.z };
  }

  /** Small-part materials: a ground cell of them is a few pixels beyond this many metres, but still a draw call. */
  const SMALL = /^batch:(metal|gold|lamp|pane|plastic|chrome|neon|storePlastic|wood)@-?\d/;
  const FAR = { low: 150, med: 230, high: 360 };

  /** The meshes shown by distance: the near-only parts, and the far cells of small parts. */
  function nearSet(group) {
    const list = group.children.filter((m) => m.userData.near);
    list.forEach((m) => (m.visible = false));
    const small = group.children.filter((m) => !m.userData.near && SMALL.test(m.name));
    return { list, small, tier: "high", x: 1e9, z: 1e9 };
  }
  /** Show what is within the tier's distance of (x, z); cheap enough to call every frame. */
  function updateNear(s, x, z, tier) {
    if (tier === s.tier && Math.abs(x - s.x) + Math.abs(z - s.z) < 2) return;
    Object.assign(s, { tier, x, z });
    const within = (m, d) => {
      const c = m.geometry.boundingSphere;
      return d > 0 && Math.hypot(c.center.x - x, c.center.z - z) < d + c.radius * 0.7;
    };
    const near = NEAR[tier] === undefined ? NEAR.med : NEAR[tier];
    s.list.forEach((m) => (m.visible = within(m, near)));
    s.small.forEach((m) => (m.visible = within(m, FAR[tier] || FAR.med)));
  }

  /** Release the decoded blobs once the world is built (the merged meshes hold their own copies). */
  function release() {
    index.forEach((it) => it.e.p.forEach((p) => delete p.view));
    Object.keys(bytes).forEach((k) => delete bytes[k]);
  }

  P.Env = {
    board,
    put,
    geometry,
    write,
    anchor,
    nearSet,
    updateNear,
    release,
    count: (n) => placed[n] || 0,
    has: (n) => Boolean(find(n)),
    box: (n) => find(n).e.b,
  };
})((window.KQ = window.KQ || {}));
