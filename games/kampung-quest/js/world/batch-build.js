/* ============================================================================
 * FILE: batch-build.js
 * PURPOSE: Turns the buckets of a Batch (geo.js) into meshes: one per material, or one per ground cell where a bucket
 *          is heavy or holds near-only parts.
 * WHY IT IS PACKED: the modelled towns are over a million triangles. Corners are shared through an index, normals are
 *          bytes, colours 16-bit, and a material without a picture gets no UVs: 24 to 32 bytes a corner instead of 44,
 *          and about half the corners, which is what lets both cities fit an iPad (docs/LEARNINGS.md 2026-12-24).
 * DEPENDENCIES: geo.js (Batch, worldUV), env-kit.js (Env.write for the modelled parts), shadow-cast.js. THREE r147.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const { Batch } = P;

  /** How many entries a primitive adds to the index: a modelled part's own, a geometry's, or its corners in order. */
  const cornersOf = (pr) => (pr.part ? pr.part.ni : pr.ix ? pr.ix.length : pr.count);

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

  /** Empty packed arrays for `nv` corners and `ni` index entries. `put` writes the normal and colour of corner `q`. */
  function packed(nv, ni, withUv) {
    const nor = new Int8Array(nv * 4);
    const col = new Uint16Array(nv * 4);
    const to16 = (c) => Math.round(Math.min(1, c) * 65535);
    return {
      ...{ pos: new Float32Array(nv * 3), nor, col, uv: withUv ? new Float32Array(nv * 2) : null },
      ix: nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni),
      put(q, x, y, z, r, g, b) {
        const k = q * 4;
        nor[k] = Math.round(x * 127);
        nor[k + 1] = Math.round(y * 127);
        nor[k + 2] = Math.round(z * 127);
        col[k] = to16(r);
        col[k + 1] = to16(g);
        col[k + 2] = to16(b);
      },
    };
  }

  /** How many of a primitive's index entries throw a shadow: a small or thin plain one none (as in models/pack.py). */
  function castOf(b, pr) {
    if (pr.part) return pr.part.cast;
    const size = pr.size
      ? pr.size.slice()
      : [0, 1, 2].map((a) => {
          let lo = Infinity;
          let hi = -Infinity;
          for (let i = pr.first; i < pr.first + pr.count; i += 1) {
            lo = Math.min(lo, b.pos[i * 3 + a]);
            hi = Math.max(hi, b.pos[i * 3 + a]);
          }
          return hi - lo;
        });
    size.sort((x, y) => y - x);
    return size[0] >= 0.35 && size[1] >= 0.07 ? cornersOf(pr) : 0;
  }

  /** The box round the corners of the first `n` index entries. */
  function boxOf(out, n) {
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i += 1) box.expandByPoint(v.fromArray(out.pos, out.ix[i] * 3));
    return box;
  }

  /** Write a plain primitive (a geometry, or corners in the bucket's arrays) at corner `at`, index entry `ai`. */
  function writePlain(b, pr, out, at, ai) {
    if (pr.geo) P.writeShape(pr, out, at);
    for (let i = 0; !pr.geo && i < pr.count; i += 1) {
      const s = (pr.first + i) * 3;
      for (let a = 0; a < 3; a += 1) out.pos[(at + i) * 3 + a] = b.pos[s + a];
      out.put(at + i, b.nor[s], b.nor[s + 1], b.nor[s + 2], b.col[s], b.col[s + 1], b.col[s + 2]);
      if (!out.uv) continue;
      out.uv[(at + i) * 2] = b.uv[(pr.first + i) * 2];
      out.uv[(at + i) * 2 + 1] = b.uv[(pr.first + i) * 2 + 1];
    }
    const n = cornersOf(pr);
    for (let i = 0; i < n; i += 1) out.ix[ai + i] = at + (pr.ix ? pr.ix[i] : i);
  }

  /** The packed arrays of the given primitives of a bucket; `cast` = what throws shadows, first in the index. */
  function slice(bucket, prims, withUv) {
    const total = (f) => prims.reduce((n, pr) => n + f(pr), 0);
    const out = packed(
      total((pr) => pr.count),
      total(cornersOf),
      withUv,
    );
    const cast = prims.map((pr) => castOf(bucket, pr));
    const n = cast.reduce((a, c) => a + c, 0);
    let at = 0;
    let ai = 0;
    let bi = n;
    prims.forEach((pr, i) => {
      if (pr.part) P.Env.write(pr, out, at, ai, bi);
      else writePlain(bucket, pr, out, at, cast[i] ? ai : bi);
      at += pr.count;
      ai += cast[i];
      bi += cornersOf(pr) - cast[i];
    });
    out.cast = { n, box: boxOf(out, n) };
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
    "bulb",
    "neon",
    "shop",
    "art",
    "artLit",
  ]);

  /** One Mesh from packed arrays. */
  function meshFrom(b, mat, name, noShadow) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(b.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(b.nor, 4, true));
    const col = new THREE.InterleavedBuffer(b.col, 4); // rgb and two spare bytes: corners stay 4-byte aligned (Metal)
    g.setAttribute("color", new THREE.InterleavedBufferAttribute(col, 3, 0, true));
    if (b.uv) g.setAttribute("uv", new THREE.BufferAttribute(b.uv, 2));
    g.setIndex(new THREE.BufferAttribute(b.ix, 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = name;
    mesh.castShadow = mat.userData.cast !== false && !noShadow;
    mesh.receiveShadow = mat.userData.receive !== false;
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false; // stands still (three does move it with a parent that moves)
    if (mesh.castShadow) P.ShadowCast.add(mesh, b.cast);
    return mesh;
  }

  /** The metres of one cell of the near-only parts. */
  const NEAR_CELL = 24;
  /** A bucket's primitives, whole or per ground cell: [[cell name or null, primitives], ...]. */
  function cellsOf(b, key, near, chunk) {
    const fine = near ? NEAR_CELL : chunk && chunk.fine && chunk.fine[key];
    const tris = b.prims.reduce((n, pr) => n + cornersOf(pr), 0) / 3;
    if (near || (chunk && (fine || tris > chunk.minTris))) {
      const c = chunk || { cell: NEAR_CELL };
      return Array.from(chunkPrims(b, c, fine || c.cell));
    }
    return [[null, b.prims]];
  }

  const PICTURES = ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "alphaMap", "bumpMap", "aoMap"]; // prettier-ignore
  /** Does a material read UVs (a picture of any kind, or a photo that may still arrive: a key with a texture scale)? */
  const usesUv = (mat, scale) => Boolean(scale) || PICTURES.some((k) => mat[k]);

  /** The meshes a batch will become, nothing made yet: [{ name, mat, bucket, prims, near, plain, withUv }]. */
  function plan(batch, materials) {
    const jobs = [];
    batch.buckets.forEach((bucket, key) => {
      const [base, near] = key.split("~"); // "metal~near" = the small parts of the modelled assets (env-kit.js)
      const mat = materials[base];
      if (!mat || !bucket.prims.length) return;
      const withUv = usesUv(mat, batch.uvScales[key]);
      const plain = Boolean(near) || NO_SHADOW_KEYS.has(base);
      cellsOf(bucket, key, near, batch.chunk).forEach(([cell, prims]) => {
        const name = "batch:" + key + (cell === null ? "" : "@" + cell);
        jobs.push({ name, mat, bucket, prims, near: near || "", plain, withUv });
      });
    });
    return jobs;
  }

  /** Make one planned mesh from all or some of its primitives. */
  function make(job, prims) {
    const mesh = meshFrom(slice(job.bucket, prims, job.withUv), job.mat, job.name, job.plain);
    mesh.userData.near = job.near;
    return mesh;
  }

  /**
   * Turn every bucket into a Mesh using `materials[key]`; returns the meshes. With a `chunk`
   * ({ cell, minTris, fine }) a bucket heavier than `minTris` triangles is split into cell-sized
   * meshes so frustum and shadow culling can reject the parts that are off screen; light buckets
   * stay one draw call. `fine[key]` = a smaller cell (metres) for a bucket the crowded town piles
   * tens of thousands of triangles into (a 72 m cell drew the whole street's shop fronts and
   * shelves to show one corner of it; AC-14 at 4x CPU throttle).
   * `town` = the big batch in world coordinates: far meshes may be made after Start (stream.js), and so may the shapes
   * that were put off (`later`): then the meshes are planned again when all shapes are there.
   */
  Batch.prototype.build = function (materials, group, town) {
    const jobs = plan(this, materials);
    const { rest } = this;
    if (rest && rest.length)
      return P.Stream.sortEarly(jobs, make, group, {
        rest: rest.splice(0).map((fn) => () => fn(this)),
        plan: () => plan(this, materials),
        clear: () => this.buckets.clear(),
      });
    this.buckets.clear();
    return P.Stream.sort(jobs, make, group, town);
  };
})((window.KQ = window.KQ || {}));
