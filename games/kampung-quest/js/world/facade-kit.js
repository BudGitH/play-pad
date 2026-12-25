/* Kampung Quest — buildings with depth (KQ.WorldParts.Facade), PLAY-033. A block used to be a box with a picture of
   windows on it; here its walls are built: window panes set back behind sills, piers, fins and floor edges, balconies,
   timber bays, arched top floors, a parapet round the roof. The light and the shadows then do the rest, from the
   street and from far away. Every quad carries its own occlusion (dark where a ledge meets the wall).
   One block = one modelled part per material (cladding, facade), written into the shared Batch like a Blender asset,
   so a street of blocks costs a few draw calls. The window pictures are in facade-art.js; the generic block of the
   holy cities is holy-city.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});

  /**
   * Quads under construction for one material, in world metres: four corners each, every number in a list of its own.
   * Typed arrays that double when full: a holy city has 300 of these buildings and all are made before Start.
   */
  function Skin() {
    const list = (Type) => new Type(4096);
    this.n = 0; // corners so far
    this.pos = [0, 1, 2].map(() => list(Float32Array));
    this.nor = [0, 1, 2].map(() => list(Float32Array));
    this.uv = [0, 1].map(() => list(Float32Array));
    this.ao = list(Float32Array);
    this.pal = list(Uint8Array);
    this.casts = list(Uint8Array); // per quad: does it throw a visible shadow?
  }
  /** Make every list twice as long. */
  Skin.prototype.grow = function () {
    const twice = function (a) {
      const b = new a.constructor(a.length * 2);
      b.set(a);
      return b;
    };
    ["pos", "nor", "uv"].forEach((k) => (this[k] = this[k].map(twice)));
    ["ao", "pal", "casts"].forEach((k) => (this[k] = twice(this[k])));
  };

  /** Is a quad big enough to throw a visible shadow: 35 cm along its longest side, 7 cm along the next? */
  function castsShadow(c) {
    const [p, q, r, s] = c;
    const side = (k) => Math.max(p[k], q[k], r[k], s[k]) - Math.min(p[k], q[k], r[k], s[k]);
    const [x, y, z] = [side(0), side(1), side(2)];
    const long = Math.max(x, y, z);
    const next = Math.max(Math.min(x, y), Math.min(Math.max(x, y), z));
    return long >= 0.35 && next >= 0.07;
  }

  /** One flat quad: four corners anticlockwise from outside, its normal, a colour index, occlusion per corner, UVs. */
  Skin.prototype.quad = function (c, n, pal, ao, uv) {
    if (this.n + 4 > this.ao.length) this.grow();
    const [px, py, pz] = this.pos;
    const [nx, ny, nz] = this.nor;
    const [u, v] = this.uv;
    const even = typeof ao === "number";
    this.casts[this.n / 4] = castsShadow(c) ? 1 : 0;
    for (let i = 0; i < 4; i += 1) {
      const at = this.n + i;
      px[at] = c[i][0];
      py[at] = c[i][1];
      pz[at] = c[i][2];
      nx[at] = n[0];
      ny[at] = n[1];
      nz[at] = n[2];
      this.ao[at] = 255 * (even ? ao : ao[i]);
      this.pal[at] = pal;
      u[at] = uv ? 65535 * uv[i][0] : 0;
      v[at] = uv ? 65535 * uv[i][1] : 0;
    }
    this.n += 4;
  };
  /** The index with the quads that throw a visible shadow first (batch-build.js), and how many entries those are. */
  Skin.prototype.castersFirst = function () {
    const quads = this.n / 4;
    const idx = new Uint32Array(quads * 6);
    let to = 0;
    let cast = 0;
    for (let big = 1; big >= 0; big -= 1) {
      for (let q = 0; q < quads; q += 1) {
        if (this.casts[q] !== big) continue;
        const at = q * 4;
        idx.set([at, at + 1, at + 2, at, at + 2, at + 3], to);
        to += 6;
      }
      if (big) cast = to;
    }
    return { cast, idx };
  };
  /** Hand the quads to the batch as one part under material `key`; `cols` = the hex palette, `foot` = its ground box. */
  Skin.prototype.flush = function (B, key, cols, foot) {
    const { n } = this;
    if (!n) return;
    /** Lists behind one another: all x, all y, all z. */
    const flat = function (lists) {
      const all = new Float32Array(n * lists.length);
      lists.forEach((a, i) => all.set(a.subarray(0, n), n * i));
      return all;
    };
    const c = new Float32Array(cols.length * 3);
    const t = new THREE.Color();
    cols.forEach((hex, i) => t.set(hex).toArray(c, i * 3));
    const part = { nv: n, ni: (n / 4) * 6, k: 1, ...this.castersFirst() };
    Object.assign(part, { pos: flat(this.pos), nor: flat(this.nor), uv: flat(this.uv) });
    Object.assign(part, { ao: this.ao.slice(0, n), pal: this.pal.slice(0, n) });
    const b = B.bucket(key);
    const pr = { part, m: new THREE.Matrix4(), cols: c, count: part.nv, scale: B.uvScales[key] };
    pr.rect = key === "facade" ? [0, 0, 1, 1] : null;
    pr.cx = (foot.x0 + foot.x1) / 2;
    pr.cz = (foot.z0 + foot.z1) / 2;
    pr.ext = Math.min(60, Math.max(foot.x1 - foot.x0, foot.z1 - foot.z0));
    b.prims.push(pr);
  };

  /**
   * One upright wall of a box as a drawing board: u runs to the right seen from outside, y up, d out of the wall.
   * `side`: 0 south (+z), 1 east (+x), 2 north, 3 west.
   */
  function wall(skins, box, side) {
    const { x0, z0, x1, z1 } = box;
    const f = [
      { o: [x0, z1], r: [1, 0], n: [0, 1], len: x1 - x0 },
      { o: [x1, z1], r: [0, -1], n: [1, 0], len: z1 - z0 },
      { o: [x1, z0], r: [-1, 0], n: [0, -1], len: x1 - x0 },
      { o: [x0, z0], r: [0, 1], n: [-1, 0], len: z1 - z0 },
    ][side];
    const at = (u, y, d) => [f.o[0] + f.r[0] * u + f.n[0] * d, y, f.o[1] + f.r[1] * u + f.n[1] * d];
    return { at, len: f.len, side, out: [f.n[0], 0, f.n[1]], right: [f.r[0], 0, f.r[1]], skins };
  }

  /** A flat panel on the wall at depth d. */
  function panel(w, key, u0, u1, y0, y1, d, pal, ao, uv) {
    const c = [w.at(u0, y0, d), w.at(u1, y0, d), w.at(u1, y1, d), w.at(u0, y1, d)];
    w.skins[key].quad(c, w.out, pal, ao === undefined ? 1 : ao, uv);
  }

  /**
   * A bar standing out of the wall from depth d0 to d1 (a sill, a pier, a floor edge, a parapet). `skip` leaves out
   * faces nobody sees: any of "t" top, "b" bottom, "l" left, "r" right.
   */
  function bar(w, u0, u1, y0, y1, d0, d1, pal, skip) {
    const S = w.skins.cladding;
    const s = skip || "";
    const q = (a, b, c, d, n, ao) =>
      S.quad(
        [a, b, c, d].map((p) => w.at(...p)),
        n,
        pal,
        ao,
      );
    const [r, o] = [w.right, w.out];
    q([u0, y0, d1], [u1, y0, d1], [u1, y1, d1], [u0, y1, d1], o, 1);
    if (!s.includes("t"))
      q([u0, y1, d1], [u1, y1, d1], [u1, y1, d0], [u0, y1, d0], [0, 1, 0], [1, 1, 0.8, 0.8]);
    if (!s.includes("b"))
      q([u0, y0, d0], [u1, y0, d0], [u1, y0, d1], [u0, y0, d1], [0, -1, 0], [0.4, 0.4, 0.66, 0.66]);
    if (!s.includes("r"))
      q([u1, y0, d1], [u1, y0, d0], [u1, y1, d0], [u1, y1, d1], r, [0.95, 0.52, 0.52, 0.95]);
    if (!s.includes("l"))
      q(
        [u0, y0, d0],
        [u0, y0, d1],
        [u0, y1, d1],
        [u0, y1, d0],
        [-r[0], 0, -r[2]],
        [0.52, 0.95, 0.95, 0.52],
      );
  }

  /** The two corner pieces that turn a square opening's head into an arch: half width a, springing `rise` below y1. */
  function archHead(w, um, a, y1, rise, d, pal) {
    const S = w.skins.cladding;
    const N = 4;
    [-1, 1].forEach((s) => {
      let last = [um + s * a, y1 - rise];
      for (let i = 1; i <= N; i += 1) {
        const t = (i / N) * (Math.PI / 2);
        const p = [um + s * a * Math.cos(t), y1 - rise + rise * Math.sin(t)];
        const cap = [um + s * a, y1];
        const c = s > 0 ? [cap, p, last] : [cap, last, p];
        S.quad(
          [c[0], c[1], c[2], c[2]].map((q) => w.at(q[0], q[1], d)),
          w.out,
          pal,
          1,
        );
        last = p;
      }
    });
  }

  /** Whole bays along a wall: { n, w } nearest to the wanted width. */
  function baysOf(len, want) {
    const n = Math.max(1, Math.round(len / want));
    return { n, w: len / n };
  }

  /** A window pane filling a bay of a floor, from the picture sheet (`row` of facade-art.js, a random variant). */
  function pane(w, row, u0, u1, y0, y1, d, r, pick) {
    const uv = P.FacadeArt.cell(row, pick === undefined ? Math.floor(r() * 8) : pick);
    panel(w, "facade", u0, u1, y0, y1, d, 0, 1, uv);
  }

  /** The flat roof of a box with a parapet round it (standing `h` high and `lip` out of the wall). */
  function roof(skins, box, y, h, lip, pal) {
    const { x0, z0, x1, z1 } = box;
    const c = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]; // prettier-ignore
    skins.cladding.quad(c, [0, 1, 0], pal.roof, 0.8);
    for (let side = 0; side < 4; side += 1) {
      const w = wall(skins, box, side);
      const e = side % 2 ? 0 : lip; // the long sides run through the corners
      bar(w, -e, w.len + e, y - 0.5, y + h, 0, lip, pal.trim, side % 2 ? "lr" : "");
      const back = [w.at(w.len, y, 0), w.at(0, y, 0), w.at(0, y + h, 0), w.at(w.len, y + h, 0)];
      skins.cladding.quad(back, [-w.out[0], 0, -w.out[2]], pal.wall, [0.6, 0.6, 1, 1]);
    }
  }

  /** Fresh skins for one building. */
  const skins = () => ({ cladding: new Skin(), facade: new Skin() });

  /** Put a finished building into the batch. */
  function commit(B, s, cols, foot) {
    s.cladding.flush(B, "cladding", cols, foot);
    s.facade.flush(B, "facade", [0xffffff], foot);
  }

  P.Facade = { Skin, wall, panel, bar, archHead, baysOf, pane, roof, skins, commit };
})((window.KQ = window.KQ || {}));
