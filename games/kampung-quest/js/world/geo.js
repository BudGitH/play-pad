/* Kampung Quest — world geometry helpers (KQ.WorldParts.Batch).
   Static scenery is merged per material into a few big meshes so the whole town draws in a
   handful of calls. Geometry pushed into a Batch is transformed to world space, flattened
   (non-indexed) and, for "world UV" materials, re-projected so texel density is the same on
   every wall/floor (box projection by face normal). Classic script: attaches to window.KQ. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  // Linear colour pipeline (docs/LEARNINGS.md 2026-11-21): hex colours are sRGB and get linearised.
  THREE.ColorManagement.legacyMode = false;
  if (KQ.CAN_FETCH === undefined) KQ.CAN_FETCH = location.protocol !== "file:";
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpE = new THREE.Euler();
  const tmpV = new THREE.Vector3();
  const tmpC = new THREE.Color();

  /** Box-project a world position to UVs, by the dominant axis of the face normal. */
  function worldUV(px, py, pz, nx, ny, nz, scale, out) {
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);
    if (ay >= ax && ay >= az) {
      out[0] = px / scale;
      out[1] = -pz / scale;
    } else if (ax >= az) {
      out[0] = (nx > 0 ? -pz : pz) / scale;
      out[1] = py / scale;
    } else {
      out[0] = (nz > 0 ? px : -px) / scale;
      out[1] = py / scale;
    }
    return out;
  }

  /** Compose a matrix from position, Y-rotation (or full Euler array) and scale. */
  function compose(x, y, z, rot, sx, sy, sz) {
    if (Array.isArray(rot)) tmpE.set(rot[0], rot[1], rot[2]);
    else tmpE.set(0, rot || 0, 0);
    tmpQ.setFromEuler(tmpE);
    return tmpM.compose(tmpV.set(x, y, z), tmpQ, new THREE.Vector3(sx, sy, sz));
  }

  /**
   * Per-material vertex buckets (`prims` remembers each primitive's slice and XZ footprint). A prim with a `part` is a
   * modelled asset's piece (env-kit.js): only its matrix is kept until `build`, so big models never sit in JS arrays.
   */
  function Bucket() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.prims = [];
  }

  /** Record where a primitive's vertices start and its XZ centre / longest side (for chunking). */
  function noteFootprint(bucket, p, first) {
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < p.length; i += 3) {
      x0 = Math.min(x0, p[i]);
      x1 = Math.max(x1, p[i]);
      z0 = Math.min(z0, p[i + 2]);
      z1 = Math.max(z1, p[i + 2]);
    }
    bucket.prims.push({
      first,
      count: p.length / 3,
      cx: (x0 + x1) / 2,
      cz: (z0 + z1) / 2,
      ext: Math.max(x1 - x0, z1 - z0),
    });
  }

  /** Non-indexed copies of the shared primitives (unit box / plane / cylinders), made once each. */
  const flatShared = new Map();
  /** The geometry as plain triangles: shared primitives from the cache, anything else freshly. */
  function flatOf(geo) {
    if (!geo.index) return { g: geo, temp: false };
    if (geo.userData.kqShared) {
      if (!flatShared.has(geo)) flatShared.set(geo, geo.toNonIndexed());
      return { g: flatShared.get(geo), temp: false };
    }
    return { g: geo.toNonIndexed(), temp: true };
  }

  const tmpN = new THREE.Matrix3();
  /**
   * Transform positions by `m` and normals by its normal matrix (normalised), like
   * BufferGeometry.applyMatrix4, into new arrays, without cloning the geometry per primitive (the
   * clone + toNonIndexed per box was a large share of the boot; notes-ipad.md).
   */
  function transformed(g, m) {
    const sp = g.attributes.position.array;
    const sn = g.attributes.normal.array;
    const e = m.elements;
    const ne = tmpN.getNormalMatrix(m).elements;
    const p = new Float32Array(sp.length);
    const n = new Float32Array(sn.length);
    for (let i = 0; i < sp.length; i += 3) {
      const x = sp[i];
      const y = sp[i + 1];
      const z = sp[i + 2];
      const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
      p[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
      p[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
      p[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
      const a = sn[i];
      const b = sn[i + 1];
      const c = sn[i + 2];
      const nx = ne[0] * a + ne[3] * b + ne[6] * c;
      const ny = ne[1] * a + ne[4] * b + ne[7] * c;
      const nz = ne[2] * a + ne[5] * b + ne[8] * c;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      n[i] = nx / len;
      n[i + 1] = ny / len;
      n[i + 2] = nz / len;
    }
    return { p, n };
  }

  /** Append a transformed geometry's triangles into a bucket. */
  function appendGeo(bucket, geo, matrix, color, uvScale) {
    const flat = flatOf(geo);
    const { p, n } = transformed(flat.g, matrix);
    const uv = flat.g.attributes.uv ? flat.g.attributes.uv.array : null;
    const c = tmpC.set(color === undefined ? 0xffffff : color);
    const out = [0, 0];
    const first = bucket.pos.length / 3;
    noteFootprint(bucket, p, first);
    for (let i = 0, v = 0; i < p.length; i += 3, v += 2) {
      bucket.pos.push(p[i], p[i + 1], p[i + 2]);
      bucket.nor.push(n[i], n[i + 1], n[i + 2]);
      if (uvScale) worldUV(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2], uvScale, out);
      else if (uv) (out[0] = uv[v]), (out[1] = uv[v + 1]);
      bucket.uv.push(out[0], out[1]);
      bucket.col.push(c.r, c.g, c.b);
    }
    if (flat.temp) flat.g.dispose();
  }

  /** Geometry cache so repeated primitives are only built once. */
  const geoCache = new Map();
  /** Build a primitive geometry once per key and reuse it everywhere it is needed. */
  function cached(key, make) {
    if (!geoCache.has(key)) {
      const g = make();
      // A cached geometry never changes after creation, so appendGeo may cache its triangles
      // (P.cached also holds materials and other shared things: only geometries are marked).
      if (g && g.isBufferGeometry) g.userData.kqShared = true;
      geoCache.set(key, g);
    }
    return geoCache.get(key);
  }
  const unitBox = () => cached("box", () => new THREE.BoxGeometry(1, 1, 1));
  const unitPlane = () => cached("plane", () => new THREE.PlaneGeometry(1, 1));
  const cyl = (seg) => cached("cyl" + seg, () => new THREE.CylinderGeometry(0.5, 0.5, 1, seg));

  /** Walkable surface materials: low wide boxes of these keys are recorded as floors. */
  const FLOOR_KEYS = new Set([
    "paving",
    "tiles",
    "terrazzo",
    "wetTiles",
    "marble",
    "asphalt",
    "grass",
    "rubber",
    "concrete",
    "limestone",
  ]);

  /**
   * A merge builder. `uvScales[key]` (metres per texture repeat) switches a material to world
   * UVs; keys without a scale keep the primitive's own UVs (signs, windows).
   */
  function Batch(uvScales, chunk) {
    this.buckets = new Map();
    this.uvScales = uvScales || {};
    this.chunk = chunk || null;
  }
  /** Get (or create) the merge bucket for a material key. */
  Batch.prototype.bucket = function (key) {
    if (!this.buckets.has(key)) this.buckets.set(key, new Bucket());
    return this.buckets.get(key);
  };
  /** Add any geometry with a ready matrix. */
  Batch.prototype.geo = function (key, geo, matrix, color) {
    appendGeo(this.bucket(key), geo, matrix, color, this.uvScales[key]);
  };
  /** Axis-aligned (or Y-rotated) box by centre and size. */
  Batch.prototype.box = function (key, x, y, z, sx, sy, sz, color, rot) {
    this.geo(key, unitBox(), compose(x, y, z, rot, sx, sy, sz), color);
  };
  /** Box by min/max corners (axis-aligned). */
  Batch.prototype.aabb = function (key, x0, y0, z0, x1, y1, z1, color) {
    this.box(key, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, color);
    if (this.floors && FLOOR_KEYS.has(key) && y1 <= 0.31 && (x1 - x0) * (z1 - z0) > 0.5) {
      this.floors.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, y: y1 });
    }
  };
  /** Vertical cylinder. */
  Batch.prototype.cyl = function (key, x, y, z, r, h, seg, color) {
    this.geo(key, cyl(seg || 12), compose(x, y, z, 0, r * 2, h, r * 2), color);
  };
  /** A plane facing +Z after `rot`; uv rect [u0,v0,u1,v1] remaps the plane's UVs. */
  Batch.prototype.plane = function (key, x, y, z, w, h, rot, uvRect, color) {
    const g = uvRect ? rectPlane(uvRect) : unitPlane();
    this.geo(key, g, compose(x, y, z, rot, w, h, 1), color);
    if (uvRect) g.dispose();
  };

  /** A flat ground decal (w along X before `yaw`, d along Z) lying at height y. */
  Batch.prototype.decal = function (key, x, y, z, w, d, yaw, color) {
    this.plane(
      key,
      x,
      y,
      z,
      w,
      d,
      [-Math.PI / 2, 0, yaw || 0],
      null,
      color === undefined ? 0xffffff : color,
    );
  };

  /** A unit plane whose UVs cover only `r` = [u0, v0, u1, v1] of an atlas. */
  function rectPlane(r) {
    const g = new THREE.PlaneGeometry(1, 1);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, r[0] + uv.getX(i) * (r[2] - r[0]), r[1] + uv.getY(i) * (r[3] - r[1]));
    }
    return g;
  }

  /** Group a heavy bucket's primitives into square ground cells (big slabs share one "L" cell). */
  function chunkPrims(bucket, chunk, cell) {
    const cells = new Map();
    bucket.prims.forEach((pr) => {
      const key =
        pr.ext > chunk.cell * 0.9 ? "L" : Math.floor(pr.cx / cell) + "," + Math.floor(pr.cz / cell);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(pr);
    });
    return cells;
  }

  /** Copy `src[from .. from + n)` into the typed array `dst` at `at`. */
  function copyInto(dst, at, src, from, n) {
    for (let i = 0; i < n; i++) dst[at + i] = src[from + i];
  }

  /**
   * The bucket's vertex arrays restricted to the given primitives, as typed arrays sized once.
   * (It used to `concat` per primitive, which is quadratic: about 3 s of a 14 s boot, 12 s at a
   * 4x CPU throttle; features/kampung-quest-playability/notes-ipad.md.)
   */
  function slice(bucket, prims) {
    const verts = prims.reduce((n, pr) => n + pr.count, 0);
    const out = {
      pos: new Float32Array(verts * 3),
      nor: new Float32Array(verts * 3),
      col: new Float32Array(verts * 3),
      uv: new Float32Array(verts * 2),
    };
    let at = 0;
    prims.forEach((pr) => {
      if (pr.part) P.Env.write(pr, out, at);
      else {
        ["pos", "nor", "col"].forEach((k) =>
          copyInto(out[k], at * 3, bucket[k], pr.first * 3, pr.count * 3),
        );
        copyInto(out.uv, at * 2, bucket.uv, pr.first * 2, pr.count * 2);
      }
      at += pr.count;
    });
    return out;
  }

  /**
   * Bucket keys whose meshes never cast a shadow. Small store props: the shadow pass re-drew every
   * shelf, cup and mannequin in the shadow frustum, about 2-4 ms a frame at a 4x CPU throttle, AC-14.
   * Then the thin and flat buckets (floors, decals, window panes, rails, signs, tiny trim): each is
   * one more shadow-pass draw call (about 0.1 ms at that throttle) for a shadow nobody can see.
   * The key shares its material with the plain one, so only the shadow flag differs.
   */
  const NO_SHADOW_KEYS = new Set([
    "storePlastic",
    "paving",
    "decal",
    "tiles",
    "wallTile",
    "tilework",
    "terrazzo",
    "wetTiles",
    "marble",
    "soil",
    "rubber",
    "window",
    "windowLit",
    "railing",
    "lattice",
    "frieze",
    "sign",
    "csign",
    "leaf",
    "books",
    "pane", // panes, light bulbs and painted cards lie on or in a wall that casts for them (PLAY-033)
    "lamp",
    "neon",
    "art",
    "artLit",
  ]);

  /** One Mesh from a bucket's arrays. */
  function meshFrom(b, mat, name, noShadow) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = name;
    mesh.castShadow = mat.userData.cast !== false && !noShadow;
    mesh.receiveShadow = mat.userData.receive !== false;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }

  /** The metres of one cell of the near-only parts. */
  const NEAR_CELL = 24;
  /** A bucket's arrays, whole or per ground cell: [[cell name or null, arrays], ...]. */
  function cellsOf(b, key, near, chunk) {
    const fine = near ? NEAR_CELL : chunk && chunk.fine && chunk.fine[key];
    const tris = b.prims.reduce((n, pr) => n + pr.count, 0) / 3;
    if (near || (chunk && (fine || tris > chunk.minTris))) {
      const c = chunk || { cell: NEAR_CELL };
      return Array.from(chunkPrims(b, c, fine || c.cell), ([cell, prims]) => [
        cell,
        slice(b, prims),
      ]);
    }
    return [[null, b.modelled ? slice(b, b.prims) : b]];
  }

  /**
   * Turn every bucket into a Mesh using `materials[key]`; returns the meshes. With a `chunk`
   * ({ cell, minTris, fine }) a bucket heavier than `minTris` triangles is split into cell-sized
   * meshes so frustum and shadow culling can reject the parts that are off screen; light buckets
   * stay one draw call. `fine[key]` = a smaller cell (metres) for a bucket the crowded town piles
   * tens of thousands of triangles into (a 72 m cell drew the whole street's shop fronts and
   * shelves to show one corner of it; AC-14 at 4x CPU throttle).
   */
  Batch.prototype.build = function (materials, group) {
    const meshes = [];
    this.buckets.forEach((b, key) => {
      const [base, near] = key.split("~"); // "metal~near" = the small parts of the modelled assets (env-kit.js)
      const mat = materials[base];
      if (!mat || !b.prims.length) return;
      cellsOf(b, key, near, this.chunk).forEach(([cell, part]) => {
        const name = "batch:" + key + (cell === null ? "" : "@" + cell);
        const mesh = meshFrom(part, mat, name, near || NO_SHADOW_KEYS.has(base));
        mesh.userData.near = Boolean(near);
        meshes.push(mesh);
      });
    });
    if (group) meshes.forEach((m) => group.add(m));
    this.buckets.clear();
    return meshes;
  };

  /** Seeded PRNG (mulberry32) so the town is identical on every load. */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** An InstancedMesh from a list of {x,y,z,ry,sx,sy,sz,color}. */
  function instanced(geo, mat, list, opts) {
    if (mat.vertexColors && !geo.attributes.color) {
      const n = geo.attributes.position.count;
      geo.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3),
      );
    }
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    list.forEach((t, i) => {
      im.setMatrixAt(
        i,
        compose(
          t.x,
          t.y,
          t.z,
          t.rot !== undefined ? t.rot : t.ry || 0,
          t.sx || 1,
          t.sy || 1,
          t.sz || 1,
        ),
      );
      if (t.color !== undefined) im.setColorAt(i, tmpC.set(t.color));
    });
    im.count = list.length;
    im.userData.fullCount = list.length;
    im.castShadow = !opts || opts.cast !== false;
    im.receiveShadow = !opts || opts.receive !== false;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    return im;
  }

  /** Push an XZ collider box. */
  P.collide = (list, minX, maxX, minZ, maxZ, kind) => list.push({ minX, maxX, minZ, maxZ, kind });

  P.worldUV = worldUV;
  P.compose = compose;
  P.Batch = Batch;
  P.rng = rng;
  P.instanced = instanced;
  P.rectPlane = rectPlane;
  P.cached = cached;
})((window.KQ = window.KQ || {}));
