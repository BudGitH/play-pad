/* Kampung Quest — the streets of Pasir Ris beside Jalan Raya (KQ.WorldParts.PasirRoads), PLAY-036: asphalt, pavements
   with their kerbs round every corner, lane lines, zebra crossings, lamps, street name plates, the bridges over the
   canal and the park's footpaths. The plan is LAYOUT.pasir.roads. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const PI = Math.PI;
  const LINE = 0xf2f2ee;
  const PATH = 1.5; // half the width of a footpath

  /** A strip along a street: from..to along it, a..b across it (off its middle), as { x0, z0, x1, z1 }. */
  const strip = (r, from, to, a, b) =>
    r.axis === "x"
      ? { x0: from, x1: to, z0: r.at + a, z1: r.at + b }
      : { x0: r.at + a, x1: r.at + b, z0: from, z1: to };

  /** What is left of rectangle r without rectangle c: up to four rectangles. */
  function minus(r, c) {
    if (c.x0 >= r.x1 || c.x1 <= r.x0 || c.z0 >= r.z1 || c.z1 <= r.z0) return [r];
    const [x0, x1] = [Math.max(r.x0, c.x0), Math.min(r.x1, c.x1)];
    return [
      { x0: r.x0, x1: r.x1, z0: r.z0, z1: c.z0 },
      { x0: r.x0, x1: r.x1, z0: c.z1, z1: r.z1 },
      { x0: r.x0, x1: x0, z0: Math.max(r.z0, c.z0), z1: Math.min(r.z1, c.z1) },
      { x0: x1, x1: r.x1, z0: Math.max(r.z0, c.z0), z1: Math.min(r.z1, c.z1) },
    ].filter((q) => q.x1 - q.x0 > 0.001 && q.z1 - q.z0 > 0.001);
  }
  const without = (r, cuts) => cuts.reduce((list, c) => list.flatMap((q) => minus(q, c)), [r]);

  /** The carriageways as rectangles, Drive 1's among them; the streets run into the middle of the one they meet. */
  function lanes(L) {
    const h = L.road.half;
    const own = L.pasir.roads.map((r) => strip(r, r.from - h, r.to + (r.to < 0 || r.axis === "x" ? h : 0), -h, h));
    return { own, all: own.concat({ x0: L.pasir.zone.x0, x1: L.road.x1, z0: -h, z1: h }) };
  } // prettier-ignore

  /** Asphalt, pavements and kerbs. Each strip leaves out the carriageways and what is laid already. */
  function surfaces(B, L) {
    const { own, all } = lanes(L);
    const { half: h, walk: w, kerb: k } = L.road;
    const laid = [];
    own.forEach((r, i) => without(r, own.slice(0, i).concat(all[all.length - 1])).forEach((q) => B.aabb("asphalt", q.x0, -0.2, q.z0, q.x1, 0.012, q.z1, 0x707070))); // prettier-ignore
    const lay = (key, a, b, y, tint) =>
      L.pasir.roads.forEach((r) =>
        [-1, 1].forEach((s) => {
          const end = r.to === 0 ? -w : r.to + b;
          const from = r.from - b;
          const [lo, hi] = s < 0 ? [-b, -a] : [a, b];
          without(strip(r, from, end, lo, hi), all.concat(laid)).forEach((q) => {
            B.aabb(key, q.x0, 0, q.z0, q.x1, y, q.z1, tint);
            laid.push(q);
          });
        }),
      );
    lay("concrete", h, h + 0.2, k + 0.015);
    lay("paving", h + 0.2, w, k);
  }

  /** Is a place along street r within d metres of a zebra crossing of another street or of a park path? */
  function busy(L, r, t, d) {
    const { roads, zebras } = L.pasir;
    if (zebras.some(([id, at]) => id === r.id && Math.abs(at - t) < d)) return true;
    if (r.to === 0 && t > -d - 4) return true;
    const path = (q) =>
      q.axis !== r.axis && q.from < r.at && q.to > r.at - 8 && Math.abs(q.at - t) < 2;
    if (L.pasir.paths.some(path)) return true;
    return roads.some((q) => {
      const meets = q.axis !== r.axis && r.at >= q.from - 1 && r.at <= q.to + 1;
      return meets && Math.abs(q.at - t) < d + 4;
    });
  }

  /** The dashed white middle lines. */
  function lines(B, L) {
    L.pasir.roads.forEach((r) => {
      for (let t = r.from + 3; t < r.to - 3; t += 6) {
        if (busy(L, r, t + 1.5, 5)) continue;
        const q = strip(r, t, t + 3, -0.06, 0.06);
        B.aabb("marking", q.x0, 0.013, q.z0, q.x1, 0.022, q.z1, LINE);
      }
    });
  }

  /** A zebra crossing over street r at `at` along it, with its two beacons. */
  function zebra(B, L, r, at, colliders) {
    const h = L.road.half;
    for (let s = -h + 0.35; s < h - 0.3; s += 1) {
      const q = strip(r, at - 1.6, at + 1.6, s, s + 0.5);
      B.aabb("marking", q.x0, 0.013, q.z0, q.x1, 0.024, q.z1, 0xf6f6f2);
    }
    [-1, 1].forEach((s) => {
      const q = strip(r, at - 2.2, at - 2.2, s * (h + 0.75), s * (h + 0.75));
      P.Roads.beacon(B, q.x0, q.z0, colliders);
    });
  }

  /** Street lamps on both pavements, never at a crossing, a corner or on the bridge. */
  function lamps(B, L, ctx) {
    const e = L.road.walk - 0.35;
    L.pasir.roads.forEach((r) => {
      for (let t = r.from + 9; t < r.to - 6; t += 18) {
        if (busy(L, r, t, 4)) continue;
        [-1, 1].forEach((s) => {
          const q = strip(r, t, t, s * e, s * e);
          const ry = r.axis === "x" ? (s < 0 ? 0 : PI) : s < 0 ? PI / 2 : -PI / 2;
          ctx.lamps.push(P.Roads.lamp(B, q.x0, q.z0, ry));
          P.collide(ctx.colliders, q.x0 - 0.2, q.x0 + 0.2, q.z0 - 0.2, q.z0 + 0.2, "lamp");
        });
      }
    });
  }

  /** The green name plates at the corners: [text, x, z, rot]. */
  const PLATES = [
    ["PASIR RIS DRIVE 1", 611.5, -7, 0],
    ["PASIR RIS CENTRAL", 611, -9, PI / 2],
    ["PASIR RIS DRIVE 6", 732, -9, PI / 2],
    ["PASIR RIS DRIVE 4", 845, -9, -PI / 2],
    ["PASIR RIS DRIVE 3", 566, -99.2, PI],
    ["PASIR RIS CLOSE", 732, -113.6, 0],
  ];

  /** A street name plate on its two posts. */
  function plate(B, ctx, [text, x, z, rot]) {
    P.CentreKit.sign(B, ctx, { x, y: 1.05, z, w: 2.6, h: 0.46, rot, text, bg: "#0d6b46", posts: true }); // prettier-ignore
    const back = P.compose(x - Math.sin(rot) * 0.012, 1.05, z - Math.cos(rot) * 0.012, rot, 1, 1, 1); // prettier-ignore
    B.geo("metal", P.cached("plateBack", () => new THREE.PlaneGeometry(2.6, 0.46).rotateY(PI)), back, 0x0d6b46); // prettier-ignore
    const [c, s] = [Math.abs(Math.cos(rot)) * 1.3 + 0.12, Math.abs(Math.sin(rot)) * 1.3 + 0.12];
    P.collide(ctx.colliders, x - c, x + c, z - s, z + s, "sign");
  }

  /** The bridges over the canal: a deck under the road on two walls, a rail on each side. */
  function bridges(B, ctx, L) {
    const { canal: C } = L.pasir;
    const w = L.road.walk;
    [0, -106].forEach((z) => {
      B.aabb("concrete", C.x0 - 1, -1, z - w - 0.3, C.x1 + 1, -0.21, z + w + 0.3, 0xd6d0c4);
      B.aabb("concrete", C.x0 - 0.5, -0.21, z - w, C.x1 + 0.5, 0, z + w, 0xd9d4c8);
      [-1, 1].forEach((s) => rail(B, ctx, C.x0 - 0.8, C.x1 + 0.8, z + s * (w - 0.1)));
    });
    const y = 0.12;
    B.aabb("wood", C.x0 - 0.6, -0.5, C.foot - 1.7, C.x1 + 0.6, y, C.foot + 1.7, 0xb98a55);
    B.floors.push({
      minX: C.x0 - 0.6,
      maxX: C.x1 + 0.6,
      minZ: C.foot - 1.7,
      maxZ: C.foot + 1.7,
      y,
    });
    [-1, 1].forEach((s) => rail(B, ctx, C.x0 - 0.6, C.x1 + 0.6, C.foot + s * 1.6));
  }

  /** A white railing along x with its collider. */
  function rail(B, ctx, x0, x1, z) {
    const n = Math.round((x1 - x0) / 3);
    const s = (x1 - x0) / n;
    for (let i = 0; i < n; i += 1)
      P.Env.put(B, "bay_rail", x0 + s * (i + 0.5), 0.1, z, 0, { s: [s / 3, 1, 1] });
    P.CentreKit.col(ctx, x0, x1, z - 0.15, z + 0.15, "rail");
  }

  /** The footpaths of the park: red-brown paving, cut at the canal and where two meet. */
  function paths(B, L) {
    const { canal: C } = L.pasir;
    const done = [{ x0: C.x0 - 0.6, x1: C.x1 + 0.6, z0: -300, z1: 0 }];
    L.pasir.paths.forEach((r) => {
      without(strip(r, r.from - PATH, r.to + PATH, -PATH, PATH), done).forEach((q) => {
        B.aabb("paving", q.x0, 0, q.z0, q.x1, 0.05, q.z1, 0xe0b89c);
        done.push(q);
      });
    });
  }

  /** Lay all of it. */
  function build(B, ctx) {
    const L = ctx.L;
    surfaces(B, L);
    lines(B, L);
    L.pasir.zebras.forEach(([id, at]) => zebra(B, L, L.pasir.roads.find((r) => r.id === id), at, ctx.colliders)); // prettier-ignore
    lamps(B, L, ctx);
    PLATES.forEach((p) => plate(B, ctx, p));
    bridges(B, ctx, L);
    paths(B, L);
  }

  P.PasirRoads = { build, strip };
})((window.KQ = window.KQ || {}));
