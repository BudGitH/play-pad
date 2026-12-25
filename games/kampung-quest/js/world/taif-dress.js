/* Kampung Quest — what makes Ta'if green and pleasant (KQ.WorldParts.TaifDress), PLAY-036: shade trees, lamps, benches
   and rose beds along the street, and round rose islands on the big paved squares. Every piece looks for free ground
   itself: clear of walls, of the walk graph, of parked vehicles, of the things to do and of the mission courses.
   Run last by holy-taif.js, when all the other colliders are there. Models: env-data-{green,taif,hijaz}. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const FLOOR = 0.12;
  const PI = Math.PI;
  const ROSES = [0xffffff, 0xffe3ea, 0xffd0dc];

  /** The distance from (x, z) to the line a-b (points [x, z]). */
  function toLine(x, z, a, b) {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const len = dx * dx + dz * dz || 1;
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len));
    return Math.hypot(x - a[0] - k * dx, z - a[1] - k * dz);
  }

  /** Everything that must stay clear: the walk lines, and points with the room each needs. */
  function busyGround() {
    const points = [];
    const keep = (x, z, r) => points.push([x, z, r]);
    KQ.Holy.vehicleSpots.forEach((v) => keep(v.x, v.z, 3));
    P.TaifNav.interactables("taif").forEach((i) => keep(i.pos.x, i.pos.z, 1.6));
    Object.values(KQ.Sim.COURSES)
      .filter((q) => q.city === "taif")
      .forEach((q) => q.at.forEach(([x, z]) => keep(x, z, 2)));
    return { points, lines: P.TaifNav.lines("taif") };
  }

  /** Is there room for something of radius r at (x, z)? */
  function free(c, busy, x, z, r) {
    const wall = (o) => x > o.minX - r && x < o.maxX + r && z > o.minZ - r && z < o.maxZ + r;
    if (c.colliders.some(wall)) return false;
    if (busy.points.some(([px, pz, q]) => Math.hypot(px - x, pz - z) < r + q)) return false;
    return !busy.lines.some((ln) => ln.some((b, i) => i && toLine(x, z, ln[i - 1], b) < r + 0.75));
  }

  const solid = (c, x, z, w, d, kind) =>
    P.HolyKit.solid(c.colliders, x - w, z - d, x + w, z + d, kind);

  /** The pieces: how much room each needs and how it is set down. */
  const PIECES = {
    tree: {
      r: 1.4,
      set(c, x, z, i) {
        P.Env.put(c.B, "neem_tree", x, FLOOR - 0.02, z, i * 1.3, { s: 0.85 + (i % 3) * 0.08 });
        solid(c, x, z, 1.15, 1.15, "tree");
      },
    },
    lamp: {
      r: 0.4,
      set(c, x, z) {
        P.Env.put(c.B, "lamp_heritage", x, FLOOR - 0.02, z, 0, { s: 0.95 });
        solid(c, x, z, 0.15, 0.15, "post");
        c.lamps.push({ x, y: 3.9, z });
      },
    },
    bench: {
      r: 1.2,
      set(c, x, z) {
        P.Env.put(c.B, "merkaz_bench", x, FLOOR, z, z > 0 ? PI : 0);
        solid(c, x, z, 1.1, 0.42, "bench");
      },
    },
    roses: {
      r: 1.6,
      set(c, x, z, i) {
        c.B.aabb("limestone", x - 1.6, 0, z - 0.6, x + 1.6, 0.5, z + 0.6, 0xd9c4a0);
        c.B.aabb("soil", x - 1.45, 0.5, z - 0.45, x + 1.45, 0.52, z + 0.45, 0xffffff);
        [-1, 0, 1].forEach((d) => bush(c, x + d, z, i + d));
        solid(c, x, z, 1.6, 0.6, "planter");
      },
    },
    island: {
      r: 2.1,
      set(c, x, z, i) {
        c.B.cyl("limestone", x, 0.27, z, 1.75, 0.54, 20, 0xe2cfae);
        c.B.cyl("soil", x, 0.545, z, 1.55, 0.02, 20, 0xffffff);
        P.Env.put(c.B, i % 2 ? "tf_juniper_a" : "tf_juniper_b", x, 0.5, z, i, { s: 0.8 });
        for (let k = 0; k < 6; k += 1) {
          const a = (k * PI) / 3;
          bush(c, x + Math.sin(a) * 1.08, z + Math.cos(a) * 1.08, i + k);
        }
        solid(c, x, z, 1.5, 1.5, "planter");
      },
    },
  };

  /** One rose bush in a raised bed. */
  const bush = (c, x, z, i) =>
    P.Env.put(c.B, "tf_rose_bush", x, 0.5, z, i, { s: 1.15, c: ROSES[Math.abs(i) % 3] });

  /** Both sides of the street and of the cross street, in this order over and over. */
  const ROW = ["tree", "roses", "lamp", "tree", "bench", "roses", "lamp"];
  /** The squares that get rose islands: [x0, z0, x1, z1], and how far apart they stand. */
  const SQUARES = [
    [1068, -40, 1120, -10, 11],
    [1145, -36, 1184, -10, 11],
    [1190, -34, 1232, -9, 11],
    [1066, 50, 1120, 80, 13],
    [1144, 50, 1172, 58, 9],
  ];

  /** Set the pieces down wherever there is room. */
  function build(c) {
    const busy = busyGround();
    const place = (kind, x, z, i) => {
      const piece = PIECES[kind];
      if (free(c, busy, x, z, piece.r)) piece.set(c, x, z, i);
    };
    [-8.1, 8.1].forEach((z, side) => {
      for (let x = 1066, i = side * 3; x < 1236; x += 5.5, i += 1)
        place(ROW[i % ROW.length], x, z, i);
    });
    SQUARES.forEach(([x0, z0, x1, z1, gap], s) => {
      for (let x = x0 + 3, i = s; x < x1; x += gap)
        for (let z = z0 + 3; z < z1; z += gap, i += 1) place("island", x, z, i);
    });
  }

  P.TaifDress = { build };
})((window.KQ = window.KQ || {}));
