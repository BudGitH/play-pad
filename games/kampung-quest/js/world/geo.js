/* Kampung Quest — world geometry helpers (KQ.WorldParts.Batch).
   Static scenery is merged per material into a few big meshes so the whole town draws in a
   handful of calls. Geometry pushed into a Batch is transformed to world space and, for "world UV"
   materials, re-projected so texel density is the same on every wall/floor (box projection by face
   normal). batch-build.js turns the buckets into meshes. Classic script: attaches to window.KQ. */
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
   * Per-material buckets. `prims` = the primitives, each with its XZ centre and longest side (for chunking). What a prim
   * looks like is worked out when its mesh is made (batch-build.js), so a street that is built after Start costs next to
   * nothing before it (PLAY-041). Three kinds:
   *   { geo, m, rgb, scale } a geometry with its matrix and tint (`shapeOf`), written by `writeShape`;
   *   { part, m, ... }       a modelled asset's piece (env-kit.js) or a block's walls (facade-kit.js);
   *   { first }              corners that their maker has put into pos / nor / uv / col (home-soft.js).
   * So a geometry given to a Batch must not be changed afterwards (to dispose of it is fine: the arrays stay).
   */
  function Bucket() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.prims = [];
  }

  /** The box round a geometry's corners after `m`: [x0, x1, y0, y1, z0, z1], in the precision of the mesh. */
  function reach(g, m) {
    const p = g.attributes.position.array;
    const e = m.elements;
    const r = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) {
      for (let a = 0; a < 3; a += 1) {
        const v = Math.fround(e[a] * p[i] + e[a + 4] * p[i + 1] + e[a + 8] * p[i + 2] + e[a + 12]);
        if (v < r[a * 2]) r[a * 2] = v;
        if (v > r[a * 2 + 1]) r[a * 2 + 1] = v;
      }
    }
    return r;
  }

  /** A geometry in its place, as a prim. `ix` = its triangles (null = corners in order), `size` = its three sides. */
  function shapeOf(geo, m, color, scale) {
    const [x0, x1, y0, y1, z0, z1] = reach(geo, m);
    const c = tmpC.set(color === undefined ? 0xffffff : color);
    return {
      geo,
      m: m.elements.slice(),
      rgb: [c.r, c.g, c.b],
      scale,
      count: geo.attributes.position.count,
      ix: geo.index ? geo.index.array : null,
      size: [x1 - x0, y1 - y0, z1 - z0],
      cx: (x0 + x1) / 2,
      cz: (z0 + z1) / 2,
      ext: Math.max(x1 - x0, z1 - z0),
    };
  }

  const tmpN = new THREE.Matrix3();
  const place = { p: [0, 0, 0], n: [0, 0, 0], uv: [0, 0] };
  /** One corner in its place: position by `e`, normal by the normal matrix `ne` (normalised), like applyMatrix4. */
  function cornerAt(sp, sn, i, e, ne) {
    const { p, n } = place;
    const f = Math.fround;
    for (let a = 0; a < 3; a += 1) {
      p[a] = f(e[a] * sp[i] + e[a + 4] * sp[i + 1] + e[a + 8] * sp[i + 2] + e[a + 12]);
      n[a] = ne[a] * sn[i] + ne[a + 3] * sn[i + 1] + ne[a + 6] * sn[i + 2];
    }
    const len = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
    for (let a = 0; a < 3; a += 1) n[a] = f(n[a] / len);
  }

  /** Write the corners of a `shapeOf` prim into packed arrays (batch-build.js) from corner `at` on. */
  function writeShape(pr, out, at) {
    const { position, normal, uv, color } = pr.geo.attributes;
    const ne = tmpN.getNormalMatrix(tmpM.fromArray(pr.m)).elements;
    const own = color ? color.array : null; // baked light: tints the colour
    const [r, g, b] = pr.rgb;
    const { p, n, uv: t } = place;
    t[0] = t[1] = 0;
    for (let k = 0; k < pr.count; k += 1) {
      const i = k * 3;
      cornerAt(position.array, normal.array, i, pr.m, ne);
      out.pos.set(p, (at + k) * 3);
      if (own) out.put(at + k, n[0], n[1], n[2], r * own[i], g * own[i + 1], b * own[i + 2]);
      else out.put(at + k, n[0], n[1], n[2], r, g, b);
      if (!out.uv) continue;
      if (pr.scale) worldUV(p[0], p[1], p[2], n[0], n[1], n[2], pr.scale, t);
      else if (uv) (t[0] = uv.array[k * 2]), (t[1] = uv.array[k * 2 + 1]);
      out.uv.set(t, (at + k) * 2);
    }
  }

  /** Geometry cache so repeated primitives are only built once. */
  const geoCache = new Map();
  /** Build a primitive geometry once per key and reuse it everywhere it is needed. */
  function cached(key, make) {
    if (!geoCache.has(key)) {
      geoCache.set(key, make());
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
    this.rest = null; // a list, for a town whose far shapes may come after Start (`later`)
  }
  /** Get (or create) the merge bucket for a material key. */
  Batch.prototype.bucket = function (key) {
    if (!this.buckets.has(key)) this.buckets.set(key, new Bucket());
    return this.buckets.get(key);
  };
  /** Add any geometry with a ready matrix. */
  Batch.prototype.geo = function (key, geo, matrix, color) {
    this.bucket(key).prims.push(shapeOf(geo, matrix, color, this.uvScales[key]));
  };
  /**
   * Shapes that change nothing but this batch, all of them within `box` ({ x0, z0, x1, z1 }; null = shapes that are
   * shown only from close by): `fn(batch)` puts them in at once, or after Start when they are far from it (stream.js).
   */
  Batch.prototype.later = function (box, fn) {
    if (this.rest && P.Stream.waits(box)) this.rest.push(fn);
    else fn(this);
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
  P.writeShape = writeShape;
  P.compose = compose;
  P.Batch = Batch;
  P.rng = rng;
  P.instanced = instanced;
  P.rectPlane = rectPlane;
  P.cached = cached;
})((window.KQ = window.KQ || {}));
