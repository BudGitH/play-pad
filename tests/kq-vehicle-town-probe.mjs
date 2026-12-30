// Shared in-page probes for the traced vehicles (PLAY-032), used by tests/kampung-quest-vehicle-models.spec.mjs:
//   townFacts    every parked vehicle of the region (colour, driver's side, doors, draw calls) and which overlap
//   loosePieces  the parts of each model, both tiers, that touch no other part: nothing may float
// Each function runs through `page.evaluate`, so it must stay self-contained. Dev-only, no assertions of its own.
/* eslint-disable max-lines-per-function -- in-page measuring code reads best in one piece */

/** Browser-side: the vehicles of the region: colours, driver's side, doors, draws, and which overlap. */
export function townFacts() {
  const G = window.KQ.Game;
  const list = G.Vehicles.debug().list.map((v) => G.Vehicles.byId(v.id));
  const motor = list.filter((v) => v.kind !== "bike");
  /** The corners of a vehicle's footprint. */
  const corners = function (v) {
    const f = v.mesh.foot;
    const [s, c] = [Math.sin(v.sim.heading), Math.cos(v.sim.heading)];
    return [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ].map(function ([a, b]) {
      const lat = a * f.hw;
      const fwd = f.mid + b * f.hl;
      return [v.sim.x + c * lat + s * fwd, v.sim.z - s * lat + c * fwd];
    });
  };
  /** Do two rectangles share ground (a line that separates them is along one of their sides)? */
  const meet = function (p, q) {
    return [p, q].every((r) =>
      [0, 1].every(function (k) {
        const n = [r[k + 1][1] - r[k][1], r[k][0] - r[k + 1][0]];
        const on = (w) => w.map((c) => c[0] * n[0] + c[1] * n[1]);
        const [a, b] = [on(p), on(q)];
        return Math.max(...a) > Math.min(...b) && Math.max(...b) > Math.min(...a);
      }),
    );
  };
  const shapes = motor.map((v) => [v.id, corners(v)]);
  const overlap = [];
  shapes.forEach(([a, p], i) =>
    shapes.slice(i + 1).forEach(([b, q]) => meet(p, q) && overlap.push(a + " " + b)),
  );
  const draws = (v) => {
    let n = 0;
    v.mesh.group.traverse((o) => (n += o.isMesh && o.visible ? 1 : 0));
    return n;
  };
  return {
    overlap,
    rows: motor.map((v) => ({
      id: v.id,
      kind: v.kind,
      style: v.mesh.style,
      colour: v.mesh.colour,
      seat: v.mesh.rig.seats[0].pos.x,
      doors: v.mesh.rig.doors.map((d) => d.side),
      draws: draws(v),
    })),
  };
}

/**
 * Browser-side: groups of parts, in every model and tier, that hang apart from the vehicle: "model tier: where" (m).
 * Every surface is sampled about each centimetre into 2.5 cm cells; what shares a cell or neighbouring cells is joined.
 */
export function loosePieces() {
  const F = window.KQ.Figures;
  const T = window.THREE;
  const CELL = 0.025;
  const STEP = 0.012;
  const out = [];
  let seen = 0;
  /** The drawn triangles in the vehicle's frame, 9 numbers each. */
  const trianglesOf = function (v) {
    const list = [];
    const p = new T.Vector3();
    v.group.updateMatrixWorld(true);
    v.group.traverse(function (o) {
      if (!o.isMesh || !o.visible || o.name === "blob") return;
      const { position } = o.geometry.attributes;
      const ix = o.geometry.index;
      for (let i = 0; i < (ix ? ix.count : position.count); i += 1) {
        p.fromBufferAttribute(position, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld);
        list.push(p.x, p.y, p.z);
      }
    });
    return list;
  };
  const key = (x, y, z) => (x + 512) * 4194304 + (y + 512) * 2048 + (z + 1024);
  const inspect = function (name, t) {
    const n = t.length / 9;
    const up = Int32Array.from({ length: n }, (_, i) => i);
    const root = function (i) {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    };
    const cells = new Map();
    const visit = function (f, x, y, z) {
      const [i, j, k] = [x, y, z].map((q) => Math.floor(q / CELL));
      const me = key(i, j, k);
      if (cells.has(me)) {
        up[root(cells.get(me))] = root(f);
        return;
      }
      cells.set(me, f);
      const beside = [1, -1].flatMap((d) => [key(i + d, j, k), key(i, j + d, k), key(i, j, k + d)]);
      beside.forEach((q) => cells.has(q) && (up[root(cells.get(q))] = root(f)));
    };
    for (let f = 0; f < n; f += 1) {
      const q = t.slice(f * 9, f * 9 + 9);
      const long = Math.max(
        Math.hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2]),
        Math.hypot(q[6] - q[0], q[7] - q[1], q[8] - q[2]),
        Math.hypot(q[6] - q[3], q[7] - q[4], q[8] - q[5]),
      );
      const m = Math.max(1, Math.ceil(long / STEP));
      for (let a = 0; a <= m; a += 1)
        for (let b = 0; b <= m - a; b += 1) {
          const at = (k) => (q[k] * (m - a - b) + q[k + 3] * a + q[k + 6] * b) / m;
          visit(f, at(0), at(1), at(2));
        }
    }
    const groups = new Map();
    for (let f = 0; f < n; f += 1) {
      const r = root(f);
      groups.set(
        r,
        (groups.get(r) || []).concat(groups.has(r) && groups.get(r).length > 400 ? [] : f),
      );
    }
    seen += n;
    const main = [...groups.keys()].reduce((a, b) =>
      groups.get(a).length >= groups.get(b).length ? a : b,
    );
    groups.forEach(function (faces, r) {
      if (r === main) return;
      const mid = [0, 1, 2].map(
        (k) => faces.reduce((sum, f) => sum + t[f * 9 + k], 0) / faces.length,
      );
      out.push(`${name}: ${faces.length} triangles at ${mid.map((x) => x.toFixed(2))}`);
    });
  };
  [
    ["car", "sedan"],
    ["car", "mpv"],
    ["car", "buzz"],
    ["car", "taxi"],
    ["lorry", "lorry"],
    ["bus", "bus"],
    ["moto", "moto"],
  ].forEach(([kind, style]) =>
    [false, true].forEach((low) =>
      inspect(
        style + (low ? " low" : ""),
        trianglesOf(F.Vehicles.build(kind, 0x808080, { low, style })),
      ),
    ),
  );
  return { seen, out };
}
