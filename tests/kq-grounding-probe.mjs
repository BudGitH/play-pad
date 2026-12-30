// Shared in-page probe for Kampung Quest grounding (tests/kampung-quest-quality-grounding.spec.mjs and the
// before / after report script): walks every static mesh of the world (merged batches and instanced meshes),
// welds the triangles into pieces, joins touching pieces into props, and reports every prop that hangs in the
// air: its lowest points rest on nothing within 3 cm and it is not fixed to a wall, a ceiling or another solid.
// Dev-only, no assertions of its own.
//
// Method (no guessed prop list): the scene triangles are the truth. Triangles that share a corner (1-2 cm grid)
// form one piece; pieces whose boxes touch (2 cm) form one prop; a prop longer than 25 m is a structure (a fence,
// a building shell), not a prop. A prop is GROUNDED when one of its lowest points lies within 3 cm above an
// upward-facing triangle of something else (ground, floor, table top, step). It is MOUNTED when any of its points
// lies within 12 cm of another solid (a wall lamp, a sign on a wall, a ceiling light, a hook): that is hanging by
// design. Anything else is FLOATING.
/* eslint-disable max-lines-per-function, max-depth -- in-page measuring code (triangle loops) reads best in one piece */

/** The page-side probe: installs `window.__gp` (run through `page.evaluate`, so it must stay self-contained). */
export function installGroundingProbe() {
  const KQ = window.KQ;
  const G = KQ.Game;
  const GAP = 0.03; // the most a grounded prop may hang above what it rests on
  const NEAR = 0.12; // how close to another solid counts as fixed to it
  const SUNK = 0.15; // a foot this far under a surface is bedded in it (a trunk base in the grass), not floating
  const JOIN = 0.02; // boxes this close belong to one prop
  const SKIP_NAME =
    /^(treeLeafCards|treeLeafCardsStreet|skyline|lampPools|lampHalos|contactShadows|steam|sataySmoke|pigeons|hawkerFans|grassTufts|mrtTrain)/;
  // painted or flat ground layers: they are support only, never a prop
  const GROUND =
    /^batch:(grass|asphalt|paving|marking|streak|decal|grime|beacon|wetTiles|terrazzo|tilework)/;
  const SKIP_ANCESTOR =
    /^(figure-|crowd|prop-|home-home_|vehicle|traffic|train|mrtTrain|bus|animal|mount)/i;

  // ------------------------------------------------------------------ triangles of the scene
  let buf = new Float32Array(9 * 4096);
  let tagOf = new Int32Array(4096);
  let n = 0;
  const tags = [];
  const grow = () => {
    const b = new Float32Array(buf.length * 2);
    b.set(buf);
    buf = b;
    const t = new Int32Array(tagOf.length * 2);
    t.set(tagOf);
    tagOf = t;
  };
  const pushTri = (e, pos, ia, ib, ic, tag) => {
    if ((n + 1) * 9 > buf.length) grow();
    [ia, ib, ic].forEach((i, k) => {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const o = n * 9 + k * 3;
      buf[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
      buf[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      buf[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    });
    tagOf[n] = tag;
    n += 1;
  };
  const skippedChain = (o) => {
    for (let p = o; p; p = p.parent) {
      if (!p.visible) return true;
      if (SKIP_ANCESTOR.test(p.name || "") && p !== G.S.world.group) return true;
    }
    return false;
  };
  const addMesh = (o) => {
    const name = o.name || o.material?.name || "mesh";
    if (SKIP_NAME.test(name) || skippedChain(o)) return;
    const m = o.material;
    if (m && (m.opacity < 0.5 || m.transparent) && !/glass/i.test(name)) return; // decals, halos, shadows
    const g = o.geometry;
    const pos = g.attributes.position;
    const ix = g.index;
    const count = ix ? ix.count : pos.count;
    const tag = tags.length;
    tags.push(name);
    o.updateWorldMatrix(true, false);
    const mats = [];
    if (o.isInstancedMesh) {
      const tmp = new window.THREE.Matrix4();
      for (let k = 0; k < o.count; k += 1) {
        o.getMatrixAt(k, tmp);
        mats.push(tmp.clone().premultiply(o.matrixWorld));
      }
    } else mats.push(o.matrixWorld);
    mats.forEach((mw) => {
      const e = mw.elements;
      for (let t = 0; t + 2 < count; t += 3) {
        const a = ix ? ix.getX(t) : t;
        const b = ix ? ix.getX(t + 1) : t + 1;
        const c = ix ? ix.getX(t + 2) : t + 2;
        pushTri(e, pos, a, b, c, tag);
      }
    });
  };

  // ------------------------------------------------------------------ weld, join, support
  const find = (p, i) => {
    let r = i;
    while (p[r] !== r) r = p[r];
    let j = i;
    while (p[j] !== r) {
      const nx = p[j];
      p[j] = r;
      j = nx;
    }
    return r;
  };

  /** Triangles that share a corner (to 2 cm) are one piece. Returns the piece number of every triangle. */
  function weld() {
    const p = new Int32Array(n);
    for (let i = 0; i < n; i += 1) p[i] = i;
    const seen = new Map();
    for (let t = 0; t < n; t += 1) {
      for (let k = 0; k < 3; k += 1) {
        const o = t * 9 + k * 3;
        const qx = Math.round(buf[o] * 50) + 100000;
        const qz = Math.round(buf[o + 2] * 50) + 100000;
        const qy = Math.round(buf[o + 1] * 100) + 5000;
        const key = (qx * 262144 + qz) * 65536 + qy;
        const o2 = seen.get(key);
        if (o2 === undefined) seen.set(key, t);
        else {
          const a = find(p, t);
          const b = find(p, o2);
          if (a !== b) p[a] = b;
        }
      }
    }
    const piece = new Int32Array(n);
    for (let t = 0; t < n; t += 1) piece[t] = find(p, t);
    return piece;
  }

  /** Box of every piece. */
  function pieceBoxes(piece) {
    const boxes = new Map();
    for (let t = 0; t < n; t += 1) {
      let b = boxes.get(piece[t]);
      if (!b) {
        b = { id: piece[t], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], tris: [], ground: true };
        boxes.set(piece[t], b);
      }
      for (let k = 0; k < 3; k += 1)
        for (let a = 0; a < 3; a += 1) {
          const v = buf[t * 9 + k * 3 + a];
          if (v < b.lo[a]) b.lo[a] = v;
          if (v > b.hi[a]) b.hi[a] = v;
        }
      b.tris.push(t);
      if (!GROUND.test(tags[tagOf[t]])) b.ground = false;
    }
    return [...boxes.values()];
  }

  const ext = (b) => Math.max(b.hi[0] - b.lo[0], b.hi[1] - b.lo[1], b.hi[2] - b.lo[2]);
  const touch = (a, b) =>
    a.lo[0] <= b.hi[0] + JOIN &&
    b.lo[0] <= a.hi[0] + JOIN &&
    a.lo[1] <= b.hi[1] + JOIN &&
    b.lo[1] <= a.hi[1] + JOIN &&
    a.lo[2] <= b.hi[2] + JOIN &&
    b.lo[2] <= a.hi[2] + JOIN;

  /** Join touching pieces into props (pieces over 14 m or painted ground stay out). */
  function props(boxes) {
    const cand = boxes.filter((b) => !b.ground && ext(b) <= 14).sort((a, b) => a.lo[0] - b.lo[0]);
    const par = cand.map((_, i) => i);
    let active = [];
    cand.forEach((b, i) => {
      active = active.filter((j) => cand[j].hi[0] + JOIN >= b.lo[0]);
      active.forEach((j) => {
        if (touch(cand[j], b)) {
          const ra = find(par, i);
          const rb = find(par, j);
          if (ra !== rb) par[ra] = rb;
        }
      });
      active.push(i);
    });
    const groups = new Map();
    cand.forEach((b, i) => {
      const r = find(par, i);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(b);
    });
    return [...groups.values()].map((list, k) => {
      const lo = [1e9, 1e9, 1e9];
      const hi = [-1e9, -1e9, -1e9];
      const tris = [];
      list.forEach((b) => {
        for (let a = 0; a < 3; a += 1) {
          lo[a] = Math.min(lo[a], b.lo[a]);
          hi[a] = Math.max(hi[a], b.hi[a]);
        }
        b.tris.forEach((t) => tris.push(t));
      });
      return { id: k, lo, hi, tris };
    });
  }

  // ------------------------------------------------------------------ spatial grid of triangles
  const CELL = 3;
  const grid = new Map();
  const big = [];
  function indexTriangles(owner) {
    for (let t = 0; t < n; t += 1) {
      const o = t * 9;
      const xs = [buf[o], buf[o + 3], buf[o + 6]];
      const zs = [buf[o + 2], buf[o + 5], buf[o + 8]];
      const x0 = Math.floor((Math.min(...xs) - 0.1) / CELL);
      const x1 = Math.floor((Math.max(...xs) + 0.1) / CELL);
      const z0 = Math.floor((Math.min(...zs) - 0.1) / CELL);
      const z1 = Math.floor((Math.max(...zs) + 0.1) / CELL);
      if ((x1 - x0 + 1) * (z1 - z0 + 1) > 40) {
        big.push(t);
        continue;
      }
      for (let cx = x0; cx <= x1; cx += 1)
        for (let cz = z0; cz <= z1; cz += 1) {
          const key = cx * 100003 + cz;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(t);
        }
    }
    return owner;
  }
  const near = (x, z) => {
    const list = grid.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || [];
    return big.length ? list.concat(big) : list;
  };

  /** The y of triangle t at (x, z) when it faces up and covers that point, else null. */
  function topAt(t, x, z) {
    const o = t * 9;
    const ax = buf[o];
    const ay = buf[o + 1];
    const az = buf[o + 2];
    const bx = buf[o + 3] - ax;
    const by = buf[o + 4] - ay;
    const bz = buf[o + 5] - az;
    const cx = buf[o + 6] - ax;
    const cy = buf[o + 7] - ay;
    const cz = buf[o + 8] - az;
    const ny = bz * cx - bx * cz; // y of (b x c): the face's up-ness, either winding
    const nrm = Math.hypot(by * cz - bz * cy, ny, bx * cy - by * cx);
    if (Math.abs(ny) / (nrm || 1) < 0.3) return null;
    const px = x - ax;
    const pz = z - az;
    const det = bx * cz - cx * bz;
    if (Math.abs(det) < 1e-12) return null;
    const u = (px * cz - cx * pz) / det;
    const v = (bx * pz - px * bz) / det;
    const m = 0.02;
    if (u < -m || v < -m || u + v > 1 + m) return null;
    return ay + u * by + v * cy;
  }

  /** Distance from point p to triangle t (Ericson, closest point on a triangle). */
  function dist(t, px, py, pz) {
    const o = t * 9;
    const a = [buf[o], buf[o + 1], buf[o + 2]];
    const b = [buf[o + 3], buf[o + 4], buf[o + 5]];
    const c = [buf[o + 6], buf[o + 7], buf[o + 8]];
    const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
    const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const ab = sub(b, a);
    const ac = sub(c, a);
    const ap = sub([px, py, pz], a);
    const d1 = dot(ab, ap);
    const d2 = dot(ac, ap);
    const lenOf = (q) => Math.hypot(q[0], q[1], q[2]);
    const at = (u, k) => [a[0] + u[0] * k, a[1] + u[1] * k, a[2] + u[2] * k];
    let q;
    if (d1 <= 0 && d2 <= 0) q = a;
    else {
      const bp = sub([px, py, pz], b);
      const d3 = dot(ab, bp);
      const d4 = dot(ac, bp);
      if (d3 >= 0 && d4 <= d3) q = b;
      else {
        const vc = d1 * d4 - d3 * d2;
        if (vc <= 0 && d1 >= 0 && d3 <= 0) q = at(ab, d1 / (d1 - d3));
        else {
          const cp = sub([px, py, pz], c);
          const d5 = dot(ab, cp);
          const d6 = dot(ac, cp);
          if (d6 >= 0 && d5 <= d6) q = c;
          else {
            const vb = d5 * d2 - d1 * d6;
            if (vb <= 0 && d2 >= 0 && d6 <= 0) q = at(ac, d2 / (d2 - d6));
            else {
              const va = d3 * d6 - d5 * d4;
              if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
                const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
                q = [b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w];
              } else {
                const den = 1 / (va + vb + vc);
                const v = vb * den;
                const w = vc * den;
                q = [
                  a[0] + ab[0] * v + ac[0] * w,
                  a[1] + ab[1] * v + ac[1] * w,
                  a[2] + ab[2] * v + ac[2] * w,
                ];
              }
            }
          }
        }
      }
    }
    return lenOf(sub([px, py, pz], q));
  }

  // ------------------------------------------------------------------ judge
  const NATURAL = /^(holy(Boulders|Scrub|Rocks)|treeTrunks)/;
  const names0 = (pr) => tags[tagOf[pr.tris[0]]] || "";
  /** The gap under the middle of a prop, counting a surface up to 0.6 m above its bottom as bedding it in. */
  function centreGap(pr, own) {
    const x = (pr.lo[0] + pr.hi[0]) / 2;
    const z = (pr.lo[2] + pr.hi[2]) / 2;
    let best = Infinity;
    near(x, z).forEach((t) => {
      if (own.has(t)) return;
      const y = topAt(t, x, z);
      if (y !== null && y <= pr.lo[1] + 0.6) best = Math.min(best, Math.max(0, pr.lo[1] - y));
    });
    return best;
  }

  /** The gap to the terrain height under the middle of a prop (for props over ground that has no mesh). */
  function terrainGap(pr) {
    const h = G.S.world.heightAt((pr.lo[0] + pr.hi[0]) / 2, (pr.lo[2] + pr.hi[2]) / 2);
    return Math.max(0, pr.lo[1] - h - 0.1);
  }

  /** Lowest points of a prop (within 4 cm of its bottom: corners, plus the middle of each bottom face), at most 40. */
  function feet(pr) {
    const seen = new Set();
    const out = [];
    pr.tris.forEach((t) => {
      for (let k = 0; k < 3; k += 1) {
        const o = t * 9 + k * 3;
        if (buf[o + 1] > pr.lo[1] + 0.04) continue;
        const key = Math.round(buf[o] * 20) + "," + Math.round(buf[o + 2] * 20);
        if (seen.has(key) || out.length >= 40) continue;
        seen.add(key);
        out.push([buf[o], buf[o + 1], buf[o + 2]]);
      }
      const o = t * 9;
      const flat = [1, 4, 7].every((k) => buf[o + k] <= pr.lo[1] + 0.04);
      if (flat && out.length < 40)
        out.push([
          (buf[o] + buf[o + 3] + buf[o + 6]) / 3,
          buf[o + 1],
          (buf[o + 2] + buf[o + 5] + buf[o + 8]) / 3,
        ]);
    });
    return out;
  }

  /** The smallest gap between a foot point and an upward face under it that belongs to something else. */
  function footGap(pr, own, p) {
    let best = Infinity;
    near(p[0], p[2]).forEach((t) => {
      if (own.has(t)) return;
      const y = topAt(t, p[0], p[2]);
      if (y === null || y > p[1] + SUNK) return; // a surface a hand above the foot: the prop is bedded in it
      best = Math.min(best, Math.max(0, p[1] - y));
    });
    return best;
  }

  /** Is triangle t farther than `d` from a point on some axis (a quick no before the exact distance)? */
  function beyond(t, x, y, z, d) {
    const o = t * 9;
    const off = (a, v) => {
      const [p, q, r] = [buf[o + a], buf[o + 3 + a], buf[o + 6 + a]];
      return Math.min(p, q, r) > v + d || Math.max(p, q, r) < v - d;
    };
    return off(0, x) || off(1, y) || off(2, z);
  }

  /**
   * How close (m, capped at 1) is any point of the prop to a solid that is not part of it nor painted ground? Stops at
   * the first one that is near enough to hold it.
   */
  function nearestSolid(pr, own, ground) {
    let best = 1;
    const step = Math.max(1, Math.floor(pr.tris.length / 60));
    for (let i = 0; i < pr.tris.length; i += step) {
      const o = pr.tris[i] * 9;
      for (let k = 0; k < 3; k += 1) {
        const x = buf[o + k * 3];
        const y = buf[o + k * 3 + 1];
        const z = buf[o + k * 3 + 2];
        for (const t of near(x, z)) {
          if (beyond(t, x, y, z, best) || own.has(t) || ground.has(t)) continue;
          const d = dist(t, x, y, z);
          if (d < best) best = d; // a degenerate triangle gives NaN: ignored
          if (best < NEAR) return best;
        }
      }
    }
    return best;
  }

  /** Does an edge of some other solid run through the prop's box (a shaft through a gallery, a spire on a drum)? */
  function pierced(pr, own, ground) {
    const m = 0.04;
    const lo = pr.lo.map((v, a) => v + (pr.hi[a] - v) * m);
    const hi = pr.hi.map((v, a) => v - (v - pr.lo[a]) * m);
    const seen = new Set();
    const list = [...big];
    const cx0 = Math.floor(pr.lo[0] / CELL);
    const cx1 = Math.floor(pr.hi[0] / CELL);
    const cz0 = Math.floor(pr.lo[2] / CELL);
    const cz1 = Math.floor(pr.hi[2] / CELL);
    for (let cx = cx0; cx <= cx1; cx += 1)
      for (let cz = cz0; cz <= cz1; cz += 1) list.push(...(grid.get(cx * 100003 + cz) || []));
    for (const t of list) {
      if (seen.has(t) || own.has(t) || ground.has(t)) continue;
      seen.add(t);
      const o = t * 9;
      for (let k = 0; k < 3; k += 1) {
        const a = o + k * 3;
        const b = o + ((k + 1) % 3) * 3;
        const len = Math.hypot(buf[b] - buf[a], buf[b + 1] - buf[a + 1], buf[b + 2] - buf[a + 2]);
        const steps = Math.min(120, Math.max(1, Math.ceil(len / 0.2)));
        for (let i = 0; i <= steps; i += 1) {
          const f = i / steps;
          const x = buf[a] + (buf[b] - buf[a]) * f;
          const y = buf[a + 1] + (buf[b + 1] - buf[a + 1]) * f;
          const z = buf[a + 2] + (buf[b + 2] - buf[a + 2]) * f;
          if (x > lo[0] && x < hi[0] && y > lo[1] && y < hi[1] && z > lo[2] && z < hi[2])
            return true;
        }
      }
    }
    return false;
  }

  function judge(list, boxes) {
    const ground = new Set();
    boxes.filter((b) => b.ground).forEach((b) => b.tris.forEach((t) => ground.add(t)));
    const out = { floating: [], mounted: [], grounded: 0, skipped: 0 };
    list.forEach((pr) => {
      const size = [pr.hi[0] - pr.lo[0], pr.hi[1] - pr.lo[1], pr.hi[2] - pr.lo[2]];
      if (Math.max(...size) > 25 || (size[0] < 0.04 && size[1] < 0.04 && size[2] < 0.04)) {
        out.skipped += 1;
        return;
      }
      const own = new Set(pr.tris);
      let gap = Math.min(...feet(pr).map((p) => footGap(pr, own, p)));
      if (gap > GAP && NATURAL.test(names0(pr))) gap = Math.min(gap, centreGap(pr, own)); // a rock bedded in a slope
      if (gap === Infinity) gap = terrainGap(pr); // no mesh under it (the far outskirts): the terrain function decides
      const names = [...new Set(pr.tris.map((t) => tags[tagOf[t]]))].slice(0, 4);
      const rec = {
        x: +((pr.lo[0] + pr.hi[0]) / 2).toFixed(2),
        z: +((pr.lo[2] + pr.hi[2]) / 2).toFixed(2),
        y0: +pr.lo[1].toFixed(3),
        y1: +pr.hi[1].toFixed(3),
        size: size.map((v) => +v.toFixed(2)),
        gap: gap === Infinity ? null : +gap.toFixed(3),
        tris: pr.tris.length,
        names,
      };
      if (gap <= GAP) out.grounded += 1;
      else {
        let link = nearestSolid(pr, own, ground);
        if (link >= NEAR && pierced(pr, own, ground)) link = 0; // another solid runs through it: it is fixed to that
        rec.link = +link.toFixed(3);
        // a flat sign board (one quad) within 30 cm of its wall or frame is fixed to it by design
        const board = pr.tris.length <= 4 && Math.min(...size) < 0.005 && link <= 0.3;
        (link < NEAR || board ? out.mounted : out.floating).push(rec);
      }
    });
    return out;
  }

  /** Scan the world: { floating[], mounted[], grounded, skipped, tris }. */
  function scan(area) {
    n = 0;
    tags.length = 0;
    grid.clear();
    big.length = 0;
    G.S.world.group.traverse((o) => {
      if (o.isMesh) addMesh(o);
    });
    const piece = weld();
    const boxes = pieceBoxes(piece);
    indexTriangles();
    const res = judge(props(boxes), boxes);
    const inside = (r) =>
      !area || (r.x >= area[0] && r.x <= area[1] && r.z >= area[2] && r.z <= area[3]);
    return {
      tris: n,
      grounded: res.grounded,
      skipped: res.skipped,
      floating: res.floating.filter(inside),
      mounted: res.mounted.filter(inside),
    };
  }

  window.__gp = { scan };
}

/** Page side: show the cells of small parts that the world hides away from the hero (env-kit.js updateNear); no frame runs after. */
function showAllCells() {
  window.KQ.Game.S.world.group.children.forEach((m) => {
    if (/^batch:/.test(m.name) || m.userData.span) m.visible = true;
  });
}

/** Boot a game url to the playing state and install the probe. */
export async function bootGrounding(page, url) {
  await page.goto(url, { timeout: 120_000 });
  await page.waitForFunction(() => window.__kq && window.__kq.loaded, null, { timeout: 120_000 });
  await page.locator("#kqStart").click({ timeout: 120_000 });
  await page.waitForFunction(() => window.__kq.ready, null, { timeout: 60_000 });
  await page.evaluate(() => window.__kq.step(200));
  await page.evaluate(showAllCells);
  await page.evaluate(installGroundingProbe);
}
