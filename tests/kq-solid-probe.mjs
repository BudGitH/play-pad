// Shared in-page probe for Kampung Quest (tests/kampung-quest-solid-world.spec.mjs): what can be seen, reached and walked
// through? Dev-only, no assertions of its own.
//
// Method (no list of props): 1. from the hero's start the ground is flooded in 20 cm squares as far as a hero can walk.
// 2. Every triangle of the scene between LOW and HIGH above the ground is laid on a 10 cm grid. 3. A square that no
// collider covers (with SPARE metres to spare: a wall may stand that far outside its box) is open; open squares that touch
// form a thing. 4. Things the flood reaches are reported with their place and material.
/* eslint-disable max-lines-per-function, max-depth -- in-page measuring code (triangle loops) reads best in one piece */

/** The page-side probe: installs `window.__solid` (run through `page.evaluate`, so it must stay self-contained). */
export function installSolidProbe() {
  const G = window.KQ.Game;
  const world = G.S.world;
  const LOW = 0.3;
  const HIGH = 1.45;
  const CELL = 0.1;
  const SPARE = 0.22;
  const STEP = 0.2;
  const HERO = 0.28;
  const MOVING = /^(npc-|hero|crowd|vehicle|traffic|mount|cableCabin|railTrain|mrtTrain|bumboat)/i;
  const NOT_THERE = /crowd|shadow|trail|sky/i;
  // the whole list but the far-away boxes of rooms that are parked outside the world
  const solids = world.colliders.filter((c) => c.minX > -1e4 && c.maxX < 1e4);

  /** A grid over x0..x1, z0..z1: its size and the number of the square at (x, z). */
  const gridOf = (x0, x1, z0, z1, size) => {
    const nx = Math.ceil((x1 - x0) / size);
    const nz = Math.ceil((z1 - z0) / size);
    const at = (x, z) => Math.floor((z - z0) / size) * nx + Math.floor((x - x0) / size);
    return { x0, z0, nx, nz, size, at, cells: new Uint8Array(nx * nz) };
  };
  /** Mark every square whose middle is within r of a collider. */
  const stamp = (g, list, r) => {
    const clampTo = (v, most) => Math.max(0, Math.min(most, v));
    for (const c of list) {
      const i0 = clampTo(Math.floor((c.minX - r - g.x0) / g.size), g.nx - 1);
      const i1 = clampTo(Math.ceil((c.maxX + r - g.x0) / g.size), g.nx - 1);
      const j0 = clampTo(Math.floor((c.minZ - r - g.z0) / g.size), g.nz - 1);
      const j1 = clampTo(Math.ceil((c.maxZ + r - g.z0) / g.size), g.nz - 1);
      for (let j = j0; j <= j1; j += 1)
        for (let i = i0; i <= i1; i += 1) {
          const k = j * g.nx + i;
          if (g.cells[k]) continue;
          if (G.Collide.hits(c, g.x0 + (i + 0.5) * g.size, g.z0 + (j + 0.5) * g.size, r))
            g.cells[k] = 1;
        }
    }
  };

  // ------------------------------------------------------------------ 1. how far the hero gets
  const edge = (key, pick) => pick(...solids.map((c) => c[key]));
  const box = {
    x0: edge("minX", Math.min) - 1,
    x1: edge("maxX", Math.max) + 1,
    z0: edge("minZ", Math.min) - 1,
    z1: edge("maxZ", Math.max) + 1,
  };
  const walk = gridOf(box.x0, box.x1, box.z0, box.z1, STEP);
  const flood = (x, z) => {
    stamp(walk, solids, HERO);
    const queue = [walk.at(x, z)];
    walk.cells[queue[0]] = 2;
    for (let n = 0; n < queue.length; n += 1) {
      const k = queue[n];
      const i = k % walk.nx;
      for (const [next, ok] of [
        [k - 1, i > 0],
        [k + 1, i < walk.nx - 1],
        [k - walk.nx, k >= walk.nx],
        [k + walk.nx, k < walk.cells.length - walk.nx],
      ])
        if (ok && walk.cells[next] === 0) {
          walk.cells[next] = 2;
          queue.push(next);
        }
    }
    return queue.length * STEP * STEP;
  };
  /** Can the hero stand at (x, z), or a step of the grid beside it? */
  const besideWalk = (x, z) =>
    [-STEP, 0, STEP].some((dx) =>
      [-STEP, 0, STEP].some((dz) => walk.cells[walk.at(x + dx, z + dz)] === 2),
    );

  // ------------------------------------------------------------------ 2. the picture in a tile
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const C = new THREE.Vector3();
  const M = new THREE.Matrix4();
  const P = new THREE.Vector3();
  let g = null; // the tile's grid: 1 = covered by a collider, 2 = something open is there
  let what = null;
  let high = null; // how high above the ground the open thing in a square gets (m)
  let names = [];
  let looked = 0;

  /** Lay one triangle on the grid: points no further apart than a square. */
  const lay = (name) => {
    const x1 = g.x0 + g.nx * CELL;
    const z1 = g.z0 + g.nz * CELL;
    if (Math.max(A.x, B.x, C.x) < g.x0 || Math.min(A.x, B.x, C.x) > x1) return;
    if (Math.max(A.z, B.z, C.z) < g.z0 || Math.min(A.z, B.z, C.z) > z1) return;
    const ground = world.heightAt((A.x + B.x + C.x) / 3, (A.z + B.z + C.z) / 3);
    if (Math.max(A.y, B.y, C.y) < ground + LOW || Math.min(A.y, B.y, C.y) > ground + HIGH) return;
    const side = Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A));
    const n = Math.min(1200, Math.max(1, Math.ceil(side / (CELL * 0.9))));
    for (let s = 0; s <= n; s += 1)
      for (let t = 0; t <= n - s; t += 1) {
        P.copy(A).multiplyScalar(1 - (s + t) / n);
        P.addScaledVector(B, s / n).addScaledVector(C, t / n);
        if (P.y < ground + LOW || P.y > ground + HIGH) continue;
        if (P.x < g.x0 || P.z < g.z0 || P.x >= x1 || P.z >= z1) continue;
        const k = g.at(P.x, P.z);
        looked += 1;
        if (g.cells[k] === 1) continue;
        g.cells[k] = 2;
        what[k] = name;
        high[k] = Math.max(high[k], P.y - ground);
      }
  };
  const layMesh = (mesh, matrix, name) => {
    const pos = mesh.geometry.attributes.position;
    const { index } = mesh.geometry;
    const count = index ? index.count : pos.count;
    for (let i = 0; i + 2 < count; i += 3) {
      [A, B, C].forEach((v, j) =>
        v.fromBufferAttribute(pos, index ? index.getX(i + j) : i + j).applyMatrix4(matrix),
      );
      lay(name);
    }
  };
  /** Is this one of the town's meshes that are shown by distance (env-kit.js nearSet)? It is there when the hero comes. */
  const byDistance = (o) =>
    Boolean(o.userData.near || o.userData.span) || /^batch:.*@-?\d/.test(o.name);
  /** Every mesh that is there and stays where it is, near the hero or not. */
  const visit = (o, each) => {
    if (!(o.visible || byDistance(o)) || MOVING.test(o.name) || o.isSkinnedMesh) return;
    const mat = [].concat(o.material || [])[0];
    const faint = mat && mat.transparent && mat.depthWrite === false && mat.opacity < 0.3;
    if (o.isMesh && !NOT_THERE.test(o.name) && !faint) each(o);
    o.children.forEach((c) => visit(c, each));
  };
  const near = (e, m) =>
    e[12] > g.x0 - m && e[12] < g.x0 + g.nx * CELL + m && e[14] > g.z0 - m && e[14] < g.z0 + g.nz * CELL + m; // prettier-ignore
  const layScene = () =>
    visit(G.S.scene, (o) => {
      const label = o.name || "no name";
      if (names.indexOf(label) < 0) names.push(label);
      const name = names.indexOf(label);
      if (!o.isInstancedMesh) return layMesh(o, o.matrixWorld, name);
      for (let i = 0; i < o.count; i += 1) {
        o.getMatrixAt(i, M);
        M.premultiply(o.matrixWorld);
        if (near(M.elements, 8)) layMesh(o, M, name);
      }
      return undefined;
    });

  // ------------------------------------------------------------------ 3. and 4. open things
  /** The thing that starts at square k: its box, its size in squares and what it is made of. */
  const thing = (k) => {
    const stack = [k];
    g.cells[k] = 0;
    const b = { i0: 1e9, i1: -1, j0: 1e9, j1: -1 };
    let n = 0;
    let top = 0;
    let met = false; // does the hero get to it?
    while (stack.length) {
      const q = stack.pop();
      const i = q % g.nx;
      const j = (q - i) / g.nx;
      n += 1;
      top = Math.max(top, high[q]);
      met = met || besideWalk(g.x0 + (i + 0.5) * CELL, g.z0 + (j + 0.5) * CELL);
      Object.assign(b, { i0: Math.min(b.i0, i), i1: Math.max(b.i1, i) });
      Object.assign(b, { j0: Math.min(b.j0, j), j1: Math.max(b.j1, j) });
      for (let dj = -1; dj <= 1; dj += 1)
        for (let di = -1; di <= 1; di += 1) {
          const at = q + dj * g.nx + di;
          if (i + di < 0 || i + di >= g.nx || g.cells[at] !== 2) continue;
          g.cells[at] = 0;
          stack.push(at);
        }
    }
    const round = (v) => Math.round(v * 10) / 10;
    return {
      n,
      met,
      top: Math.round(top * 100) / 100,
      name: names[what[k]],
      x0: round(g.x0 + b.i0 * CELL),
      x1: round(g.x0 + (b.i1 + 1) * CELL),
      z0: round(g.z0 + b.j0 * CELL),
      z1: round(g.z0 + (b.j1 + 1) * CELL),
    };
  };
  /** What is open in one tile of the world. */
  const tile = (x0, x1, z0, z1) => {
    g = gridOf(x0, x1, z0, z1, CELL);
    what = new Uint16Array(g.cells.length);
    high = new Float32Array(g.cells.length);
    stamp(g, solids.filter((c) => c.maxX > x0 - 1 && c.minX < x1 + 1 && c.maxZ > z0 - 1 && c.minZ < z1 + 1), SPARE); // prettier-ignore
    layScene();
    const out = [];
    for (let k = 0; k < g.cells.length; k += 1) {
      if (g.cells[k] !== 2) continue;
      const t = thing(k);
      if (t.met) out.push(t);
    }
    return out;
  };

  window.__solid = { box, flood, reachedAt: (x, z) => walk.cells[walk.at(x, z)] === 2, tile, looked: () => looked, cells: () => names.filter((n) => n.includes("@")).length }; // prettier-ignore
}
