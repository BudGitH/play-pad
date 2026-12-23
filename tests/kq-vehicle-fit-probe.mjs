// Shared in-page probe: does the hero at the wheel (or on the motorcycle) fit the vehicle? (PLAY-032 AC-4.)
//
// How it measures: every vertex of the posed hero as drawn (kq-seating-probe.mjs `rigPoints`) and every triangle of the
// vehicle near the hero go into the vehicle's own frame. Each body part (head, torso, thigh, shin, upper arm,
// forearm, hand) is looked at from its own middle: when a triangle of the vehicle lies between the middle and a
// vertex, that vertex pokes through it, and by how much. `headroom` is the least gap straight up from the head
// to the roof (null under the open sky). Dev-only, no assertions of its own.
/* eslint-disable max-lines-per-function -- in-page measuring code reads best in one piece */

/** The page-side probe: installs `window.__vf` (after installSeatProbe; run through `page.evaluate`). */
export function installVehicleFitProbe() {
  const { KQ, THREE } = window;
  const G = KQ.Game;

  /** The record of the vehicle the hero is in. */
  function mountedMesh() {
    const { mounted } = G.Vehicles.debug();
    const at = G.Vehicles.debug().list.find((v) => v.id === mounted);
    let best = null;
    G.S.scene.traverse((o) => {
      const v = o.userData && o.userData.vehicle;
      if (v && v.occupied && Math.hypot(o.position.x - at.x, o.position.z - at.z) < 0.1) best = v;
    });
    return best;
  }

  /** The vehicle's triangles overlapping `box` (its own frame): {t: 9 numbers, layer}. */
  function triangles(v, box) {
    const out = [];
    const inv = new THREE.Matrix4().copy(v.group.matrixWorld).invert();
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    v.group.traverse((o) => {
      if (!o.isMesh || !o.visible || o.name === "blob" || o.name === "led") return;
      for (let q = o.parent; q && q !== v.group; q = q.parent) if (!q.visible) return;
      m.multiplyMatrices(inv, o.matrixWorld);
      const pos = o.geometry.attributes.position;
      const ix = o.geometry.index;
      const n = ix ? ix.count : pos.count;
      for (let i = 0; i + 2 < n; i += 3) {
        const t = [];
        for (let k = 0; k < 3; k += 1) {
          p.fromBufferAttribute(pos, ix ? ix.getX(i + k) : i + k).applyMatrix4(m);
          t.push(p.x, p.y, p.z);
        }
        const off = [0, 1, 2].some(
          (a) =>
            Math.max(t[a], t[a + 3], t[a + 6]) < box[a] ||
            Math.min(t[a], t[a + 3], t[a + 6]) > box[a + 3],
        );
        if (!off) out.push({ t, layer: o.name || o.userData.layer || "?" });
      }
    });
    return out;
  }

  /** Where the segment o -> e (0..1) first meets triangle t, or 2 when it does not. */
  function hit(o, e, t) {
    const d = [e[0] - o[0], e[1] - o[1], e[2] - o[2]];
    const a = [t[3] - t[0], t[4] - t[1], t[5] - t[2]];
    const b = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
    const h = [d[1] * b[2] - d[2] * b[1], d[2] * b[0] - d[0] * b[2], d[0] * b[1] - d[1] * b[0]];
    const det = a[0] * h[0] + a[1] * h[1] + a[2] * h[2];
    if (Math.abs(det) < 1e-12) return 2;
    const s = [o[0] - t[0], o[1] - t[1], o[2] - t[2]];
    const u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det;
    if (u < 0 || u > 1) return 2;
    const q = [s[1] * a[2] - s[2] * a[1], s[2] * a[0] - s[0] * a[2], s[0] * a[1] - s[1] * a[0]];
    const v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
    if (v < 0 || u + v > 1) return 2;
    const k = (b[0] * q[0] + b[1] * q[1] + b[2] * q[2]) / det;
    return k >= 0 && k <= 1 ? k : 2;
  }

  /** The bounding box of points, padded: [x0, y0, z0, x1, y1, z1]. */
  function boxOf(points, pad) {
    const lo = [1e9, 1e9, 1e9];
    const hi = [-1e9, -1e9, -1e9];
    points.forEach((q) => {
      for (let k = 0; k < 3; k += 1) {
        lo[k] = Math.min(lo[k], q[k] - pad);
        hi[k] = Math.max(hi[k], q[k] + pad);
      }
    });
    return lo.concat(hi);
  }

  /** One part of the body against the triangles: how far its worst vertex pokes through a surface. */
  function poke(points, tris) {
    const box = boxOf(points, 0.01);
    const mid = [0, 1, 2].map((k) => points.reduce((s, q) => s + q[k], 0) / points.length);
    const near = tris.filter(({ t }) =>
      [0, 1, 2].every(
        (a) =>
          Math.max(t[a], t[a + 3], t[a + 6]) >= box[a] &&
          Math.min(t[a], t[a + 3], t[a + 6]) <= box[a + 3],
      ),
    );
    let worst = { deep: 0 };
    points.forEach((q) => {
      near.forEach(({ t, layer }) => {
        const k = hit(mid, q, t);
        if (k > 1) return;
        const deep = (1 - k) * Math.hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]);
        if (deep > worst.deep) worst = { deep, layer, at: q.slice(0, 3).map((x) => +x.toFixed(2)) };
      });
    });
    return worst;
  }

  /** The least gap (m) straight up from the head to something of the vehicle, or null. */
  function headroom(head, tris) {
    let gap = null;
    const top = head.reduce((m, q) => Math.max(m, q[1]), -1e9);
    head
      .filter((q) => q[1] > top - 0.16)
      .forEach((q) => {
        const e = [q[0], q[1] + 1.5, q[2]];
        tris.forEach(({ t }) => {
          const k = hit(q, e, t);
          if (k <= 1 && (gap === null || k * 1.5 < gap)) gap = k * 1.5;
        });
      });
    return gap === null ? null : +gap.toFixed(3);
  }

  /** Measure the mounted hero: {headroom, parts: {part: {deep, layer, at}}} (metres). `step` = every nth vertex. */
  function measure(step) {
    const v = mountedMesh();
    const { rig } = G.S.player;
    v.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(v.group.matrixWorld).invert();
    const p = new THREE.Vector3();
    const parts = {};
    window.__sp.rigPoints(rig, step || 1).forEach((q) => {
      p.set(q[0], q[1], q[2]).applyMatrix4(inv);
      (parts[q[3]] = parts[q[3]] || []).push([p.x, p.y, p.z]);
    });
    const all = boxOf(Object.values(parts).flat(), 0.05);
    all[4] += 1.5;
    const tris = triangles(v, all);
    const out = { vehicle: v.style, headroom: headroom(parts.head, tris), parts: {} };
    Object.keys(parts).forEach((k) => {
      const w = poke(parts[k], tris);
      if (w.deep > 0.004) out.parts[k] = Object.assign(w, { deep: +w.deep.toFixed(3) });
    });
    return out;
  }

  window.__vf = { measure };
}
