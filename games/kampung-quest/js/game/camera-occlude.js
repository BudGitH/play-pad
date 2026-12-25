/* ============================================================================
 * FILE: camera-occlude.js
 * PURPOSE: Camera occlusion (G.CamOcclude). An index of the static scenery the camera can be hidden
 *          behind. Every opaque triangle of the static meshes (and of the flagged static instanced
 *          scenery: trunks, canopies, leaf cards) is grouped by the 2 m grid cell of its centre, and each
 *          cell becomes one tight box. `firstHit` walks the cells a sight line crosses and returns the
 *          nearest box, so walls, railings, pillars and trunks that have no collider still pull the camera
 *          in. A triangle-exact raycast over the whole street costs ~8 ms a frame (far over the 0.3 ms
 *          budget); this costs tens of microseconds.
 *          Ground (triangles whose top is below LOW_Y: paths, grass, roads) and transparent materials are
 *          not indexed; moving objects are not static, so they are not indexed either.
 * BUSINESS CONTEXT: The owner reported "the wall camera clips" (PLAY-018 follow-up): the camera must not
 *   sit behind a wall or railing, and the hero's head must stay on screen.
 * DEPENDENCIES: THREE. Used by camera.js (pullIn) and loop.js (which root to index); boot.js builds the
 *   street index behind the loading bar.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  /** Cell size of the grid, in metres. */
  const CELL = 2;
  /** Sample spacing along a sight line; every cell it crosses is visited (boxes span their cells). */
  const STEP = 0.4;
  /** Triangles whose top is lower than this (metres) are ground, not occluders. */
  const LOW_Y = 0.25;
  /**
   * Triangles are also grouped by height band (metres): one box per cell and band, so an open void deck
   * (ground pillars) is not boxed in with the flats above it and the camera is not pulled in to the hero.
   */
  const BAND_H = 2;
  /** Thin occluders (under THIN metres across) fade to FADE_OPACITY while they block; they hold it FADE_HOLD s. */
  const THIN = 0.6;
  const FADE_OPACITY = 0.75;
  const FADE_HOLD = 0.3;
  const SKY = /sky|dome|backdrop/i;
  /** Per-root indexes, built once (the street, each home part). */
  const CACHE = new WeakMap();
  const STATS = { builds: 0, buildMs: 0, boxes: 0, casts: 0, castMs: 0, castMax: 0 };
  const FADE = new Map();
  const tmpM = new THREE.Matrix4();
  const inst = new THREE.Matrix4();
  let stamp = 1;

  const cellOf = (v) => Math.floor(v / CELL);
  const keyOf = (ix, iz) => ix * 100003 + iz;
  const newBox = (mesh) => ({
    minX: 1e9,
    minY: 1e9,
    minZ: 1e9,
    maxX: -1e9,
    maxY: -1e9,
    maxZ: -1e9,
    mesh,
  });

  /** Grow a box so it contains the point at place `i` of a list of numbers. */
  function growBox(box, at, i) {
    const x = at[i];
    const y = at[i + 1];
    const z = at[i + 2];
    if (x < box.minX) box.minX = x;
    if (y < box.minY) box.minY = y;
    if (z < box.minZ) box.minZ = z;
    if (x > box.maxX) box.maxX = x;
    if (y > box.maxY) box.maxY = y;
    if (z > box.maxZ) box.maxZ = z;
  }

  /** Add a box to every grid cell it overlaps. */
  function pushBox(idx, box) {
    idx.boxes.push(box);
    for (let ix = cellOf(box.minX); ix <= cellOf(box.maxX); ix += 1) {
      for (let iz = cellOf(box.minZ); iz <= cellOf(box.maxZ); iz += 1) {
        const k = keyOf(ix, iz);
        let list = idx.grid.get(k);
        if (!list) idx.grid.set(k, (list = []));
        list.push(box);
      }
    }
  }

  /** Is this object static scenery the camera can be hidden behind (not sky, not glass, not moving)? */
  function isOccluder(o) {
    if (!o.isMesh || !o.geometry || !o.material) return false;
    if (o.matrixAutoUpdate !== false) return false; // moving things are colliders, not static scenery
    if (SKY.test(o.name || "") || Array.isArray(o.material) || o.material.transparent) return false;
    return o.isInstancedMesh ? Boolean(o.userData.occluder) : true;
  }

  const AT_ORIGIN = new THREE.Matrix4();
  /** The corners of a geometry as the matrix `m` places them, three numbers each. */
  function placedCorners(geo, m) {
    const pos = geo.attributes.position;
    const plain =
      pos.array && pos.itemSize === 3 && !pos.normalized && !pos.isInterleavedBufferAttribute;
    if (plain && m.equals(AT_ORIGIN)) return pos.array; // the town's merged meshes are in world coordinates already
    const e = m.elements;
    const out = new Float64Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 1) {
      const x = plain ? pos.array[i * 3] : pos.getX(i);
      const y = plain ? pos.array[i * 3 + 1] : pos.getY(i);
      const z = plain ? pos.array[i * 3 + 2] : pos.getZ(i);
      out[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      out[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      out[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
    return out;
  }

  /**
   * Bucket the triangles of `mesh.geometry`, placed by matrix `m`, into per-cell boxes. Ground triangles
   * (top below LOW_Y) are skipped. Plain numbers, no vectors: a town has over a million triangles.
   */
  function addTriangles(idx, mesh, m) {
    const at = placedCorners(mesh.geometry, m);
    const index = mesh.geometry.index;
    const count = index ? index.count : at.length / 3;
    const cells = new Map();
    let box = null;
    let last = NaN; // neighbours in the list mostly share a cell
    for (let t = 0; t + 2 < count; t += 3) {
      const a = 3 * (index ? index.array[t] : t);
      const b = 3 * (index ? index.array[t + 1] : t + 1);
      const c = 3 * (index ? index.array[t + 2] : t + 2);
      if (Math.max(at[a + 1], at[b + 1], at[c + 1]) <= LOW_Y) continue;
      const cell = keyOf(cellOf((at[a] + at[b] + at[c]) / 3), cellOf((at[a + 2] + at[b + 2] + at[c + 2]) / 3)); // prettier-ignore
      const k = cell * 1024 + Math.floor((at[a + 1] + at[b + 1] + at[c + 1]) / 3 / BAND_H);
      if (k !== last) {
        box = cells.get(k);
        if (!box) cells.set(k, (box = newBox(mesh)));
        last = k;
      }
      growBox(box, at, a);
      growBox(box, at, b);
      growBox(box, at, c);
    }
    cells.forEach((it) => pushBox(idx, it));
  }

  /** Index one static mesh: its triangles once, or each instance's triangles for instanced scenery. */
  function addMesh(idx, mesh) {
    if (!mesh.isInstancedMesh) {
      addTriangles(idx, mesh, mesh.matrixWorld);
      return;
    }
    for (let i = 0; i < mesh.count; i += 1) {
      mesh.getMatrixAt(i, inst);
      addTriangles(idx, mesh, tmpM.multiplyMatrices(mesh.matrixWorld, inst));
    }
  }

  /**
   * Index everything under `root` (a THREE.Object3D). Cached per root: the street's static scenery does not
   * move after boot, so the index is built once (boot.js warms it behind the loading bar).
   */
  function indexFor(root) {
    let idx = CACHE.get(root);
    if (idx) return idx;
    const t0 = performance.now();
    idx = { grid: new Map(), boxes: [] };
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (isOccluder(o)) addMesh(idx, o);
    });
    CACHE.set(root, idx);
    STATS.builds += 1;
    STATS.buildMs += performance.now() - t0;
    STATS.boxes += idx.boxes.length;
    return idx;
  }

  /** A mesh has joined (or taken the place of `old` in) scenery that is already indexed: index it too. */
  function grow(root, mesh, old) {
    const idx = CACHE.get(root);
    if (!idx) return;
    if (old) idx.boxes.forEach((b) => b.mesh === old && (b.mesh = mesh));
    if (isOccluder(mesh)) addMesh(idx, mesh);
  }

  /** Slab test: entry distance of the ray (origin o, unit dir d) into a box, or -1 if it misses or starts inside. */
  function enter(box, o, d, len) {
    let t0 = 0;
    let t1 = len;
    const lo = [box.minX, box.minY, box.minZ];
    const hi = [box.maxX, box.maxY, box.maxZ];
    const og = [o.x, o.y, o.z];
    const dir = [d.x, d.y, d.z];
    for (let a = 0; a < 3; a += 1) {
      if (Math.abs(dir[a]) < 1e-9) {
        if (og[a] < lo[a] || og[a] > hi[a]) return -1;
        continue;
      }
      let ta = (lo[a] - og[a]) / dir[a];
      let tb = (hi[a] - og[a]) / dir[a];
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      if (t0 > t1) return -1;
    }
    return t0 > 0 ? t0 : -1; // a box the ray starts inside is not an occluder for this ray
  }

  /**
   * The nearest indexed box along the segment from `o` in unit direction `d` for `len` metres.
   * Returns { t, box } (t = distance along the ray) or null.
   */
  function firstHit(idx, o, d, len) {
    let best = null;
    stamp += 1;
    const steps = Math.max(1, Math.ceil(len / STEP));
    for (let i = 0; i <= steps; i += 1) {
      const s = Math.min(len, i * STEP);
      const list = idx.grid.get(keyOf(cellOf(o.x + d.x * s), cellOf(o.z + d.z * s)));
      if (!list) continue;
      for (const box of list) {
        if (box.stamp === stamp) continue;
        box.stamp = stamp;
        const t = enter(box, o, d, len);
        if (t >= 0 && (!best || t < best.t)) best = { t, box };
      }
    }
    return best;
  }

  /** A thin piece of scenery that is one mesh of its own (not a batch, not instanced) can fade. */
  function fadable(box) {
    const m = box.mesh;
    if (!m || m.isInstancedMesh || Array.isArray(m.material) || /^batch:/.test(m.name || ""))
      return false;
    return Math.min(box.maxX - box.minX, box.maxZ - box.minZ) < THIN && box.maxY - box.minY > 0.5;
  }

  /**
   * Mark a thin occluder that still blocks the sight line: it goes FADE_OPACITY transparent (a clone of its
   * material, so other meshes sharing the material are untouched) until it has not blocked for FADE_HOLD s.
   */
  function blocking(box) {
    if (!fadable(box)) return;
    const mesh = box.mesh;
    let f = FADE.get(mesh);
    if (!f) {
      const mat = mesh.material.clone();
      mat.transparent = true;
      mat.opacity = FADE_OPACITY;
      f = { orig: mesh.material, mat, left: 0 };
      FADE.set(mesh, f);
    }
    f.left = FADE_HOLD;
    mesh.material = f.mat;
  }

  /** Once a frame: restore each faded mesh that has stopped blocking. */
  function tick(dt) {
    FADE.forEach((f, mesh) => {
      f.left -= dt;
      if (f.left > 0) return;
      mesh.material = f.orig;
      FADE.delete(mesh);
    });
  }

  G.CamOcclude = {
    indexFor,
    grow,
    firstHit,
    blocking,
    tick,
    /** Record one camera cast (ms). */
    record(ms) {
      STATS.casts += 1;
      STATS.castMs += ms;
      STATS.castMax = Math.max(STATS.castMax, ms);
    },
    /** Build count and time (ms), boxes indexed, and the casts' count, total and worst time (ms). */
    stats: () => Object.assign({}, STATS),
  };
})((window.KQ = window.KQ || {}));
