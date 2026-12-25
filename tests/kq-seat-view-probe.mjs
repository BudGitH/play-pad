/* ============================================================================
 * FILE: kq-seat-view-probe.mjs
 * PURPOSE: Page side: from the camera of a seat in a bus, how much of a child sitting there can be seen, and which view of
 *          each seat is the best one. `seatViews({ carrier, best })` gives a row per seat; with `best` the best view is
 *          looked for (some seconds), which is how the table SEAT_VIEWS in js/game/camera-scene.js was made:
 *          node features/kampung-quest-camera/tools/seat-views.mjs
 * DEPENDENCIES: A running game page (window.KQ).
 * ========================================================================== */

/* eslint-disable max-lines-per-function -- one function, because the page gets its source text */
/** Runs in the page. `carrier` = "bus" or "shuttle". */
export function seatViews({ carrier, best }) {
  const { KQ, THREE } = window;
  const G = KQ.Game;
  const mirror = carrier === "shuttle"; // it is the bus in a mirror
  const mesh = KQ.Figures.Vehicles.build("bus", undefined, { lhd: mirror });
  const { group } = mesh;
  group.updateMatrixWorld(true);
  const { pitch, lift } = G.CamScene.SEAT;
  const FIG = G.Camera.FIG;
  const PIXELS = [];
  for (const up of [0.2, 0.35, 0.5]) for (let x = -0.2; x < 0.21; x += 0.025) PIXELS.push([x, up]);
  for (const x of [-0.18, 0, 0.18]) PIXELS.push([x, 0], [x, -0.15]);
  const SEATED = 0.6; // a seated child's own zero above the road, as in the ride

  /** Every triangle of the bus that is drawn: nine numbers each. */
  const all = [];
  group.traverse((m) => {
    for (let o = m; o; o = o.parent) if (!o.visible) return;
    if (!m.isMesh || m.isInstancedMesh) return;
    const { index, attributes } = m.geometry;
    const v = new THREE.Vector3();
    const n = index ? index.count : attributes.position.count;
    for (let i = 0; i < n; i += 1) {
      const k = index ? index.getX(i) : i;
      v.fromBufferAttribute(attributes.position, k);
      if (m.isSkinnedMesh) m.boneTransform(k, v);
      v.applyMatrix4(m.matrixWorld);
      all.push(v.x, v.y, v.z);
    }
  });

  /** Does one of these triangles cross the way from `o`, direction `d` (length 1), between 0.02 and `far` m? */
  function crossed(T, o, d, far) {
    for (let i = 0; i < T.length; i += 9) {
      const [ax, ay, az] = [T[i], T[i + 1], T[i + 2]];
      const [ex, ey, ez] = [T[i + 3] - ax, T[i + 4] - ay, T[i + 5] - az];
      const [fx, fy, fz] = [T[i + 6] - ax, T[i + 7] - ay, T[i + 8] - az];
      const px = d.y * fz - d.z * fy;
      const py = d.z * fx - d.x * fz;
      const pz = d.x * fy - d.y * fx;
      const det = ex * px + ey * py + ez * pz;
      if (Math.abs(det) < 1e-12) continue;
      const [tx, ty, tz] = [o.x - ax, o.y - ay, o.z - az];
      const u = (tx * px + ty * py + tz * pz) / det;
      if (u < 0 || u > 1) continue;
      const qx = ty * ez - tz * ey;
      const qy = tz * ex - tx * ez;
      const qz = tx * ey - ty * ex;
      const w = (d.x * qx + d.y * qy + d.z * qz) / det;
      if (w < 0 || u + w > 1) continue;
      const t = (fx * qx + fy * qy + fz * qz) / det;
      if (t > 0.02 && t < far) return true;
    }
    return false;
  }

  /** The triangles between a child at P and any camera of that seat. */
  function around(P) {
    const out = [];
    for (let i = 0; i < all.length; i += 9) {
      const z = [all[i + 2], all[i + 5], all[i + 8]];
      const y = [all[i + 1], all[i + 4], all[i + 7]];
      if (Math.min(...z) < P.z + 2.9 && Math.max(...z) > P.z - 2.9 && Math.max(...y) > P.y + 0.25)
        for (let k = 0; k < 9; k += 1) out.push(all[i + k]);
    }
    return new Float32Array(out);
  }

  /** How much of him nothing hides from there (0..1). */
  function seen(T, P, yaw, dist) {
    const flat = Math.cos(pitch) * dist * FIG;
    const eye = P.y + lift * FIG;
    const y = eye + Math.sin(pitch) * dist * FIG;
    const cam = new THREE.Vector3(P.x - Math.sin(yaw) * flat, y, P.z - Math.cos(yaw) * flat);
    const free = PIXELS.filter(([side, up]) => {
      const to = new THREE.Vector3(P.x + Math.cos(yaw) * side, eye + up, P.z - Math.sin(yaw) * side); // prettier-ignore
      to.sub(cam);
      const far = to.length() - 0.3; // his own seat may touch him
      return !crossed(T, cam, to.normalize(), far);
    });
    return free.length / PIXELS.length;
  }

  /** How far from the middle of the bus that camera stands (m). */
  const aside = (x, yaw, dist) => Math.abs(x - Math.sin(yaw) * Math.cos(pitch) * dist * FIG);

  const rows = G.Occupants.seatsOf({ mesh, kind: "bus", style: "bus", occ: [] }).map((s, index) => {
    if (s.kind === "driver") return null;
    const P = group.localToWorld(new THREE.Vector3(s.x, SEATED, s.z));
    const T = around(P);
    const { side, turn, dist } = G.CamScene.seatView({ x: s.x, index, mirror });
    const yawOf = (turn) => side * (Math.PI / 2 + turn);
    const row = { index, x: s.x, z: s.z, turn, dist, seen: seen(T, P, yawOf(turn), dist) };
    row.aside = aside(s.x, yawOf(turn), dist);
    if (!best) return row;
    let top = null;
    for (const d of [1.75, 1.5, 1.3])
      for (let t = -1.2; t < 1.25; t += 0.1) {
        const face = -Math.cos(yawOf(t) - s.heading); // 1 = the camera looks him in the face
        if (aside(s.x, yawOf(t), d) > 1.1) continue; // too near the wall
        const share = seen(T, P, yawOf(t), d);
        const score = share - 0.1 * Math.abs(t - 0.9) - 0.3 * (1.75 - d) - (face < 0.15 ? 0.4 : 0);
        if (!top || score > top.score) top = { score, share, view: [Number(t.toFixed(1)), d] };
      }
    return Object.assign(row, { best: top.view, bestSeen: top.share });
  });
  return rows.filter(Boolean);
}
