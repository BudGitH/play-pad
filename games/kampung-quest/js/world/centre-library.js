/* Kampung Quest — the town library (KQ.WorldParts.CentreLibrary): the kampung library's building (Services.library:
   glass front, two banks of shelves, front desk) made bigger, plus a reading room in the middle (long tables with
   chairs and lamps), a children's corner with a rug and cushions, and a "Reading room" sign. Enterable; its desk is
   the "Story" action. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;

  /** Four chair legs from the library floor (0.14 m) up to the seat underside (0.45 m), round (cx, cz). */
  function legs(B, cx, cz) {
    [-1, 1].forEach((sx) =>
      [-1, 1].forEach((sz) =>
        B.aabb(
          "metal",
          cx + sx * 0.2 - 0.02,
          0.14,
          cz + sz * 0.2 - 0.02,
          cx + sx * 0.2 + 0.02,
          0.45,
          cz + sz * 0.2 + 0.02,
          0x4a4f55,
        ),
      ),
    );
  }

  /** One chair on side `s` (-1 or 1) of a table at (x, z), and the spot a reader sits in. */
  function chair(B, ctx, cx, z, s, group) {
    B.aabb(
      "plastic",
      cx - 0.25,
      0.45,
      z + s * 0.95 - 0.25,
      cx + 0.25,
      0.5,
      z + s * 0.95 + 0.25,
      0x3a86c8,
    );
    B.aabb(
      "plastic",
      cx - 0.25,
      0.5,
      z + s * 1.15 - 0.03,
      cx + 0.25,
      1.0,
      z + s * 1.15 + 0.03,
      0x3a86c8,
    );
    legs(B, cx, z + s * 0.95);
    (ctx.seatSpots = ctx.seatSpots || []).push({
      x: cx,
      z: z + s * 0.95,
      y: 0.5,
      heading: s > 0 ? Math.PI : 0,
      group,
    });
  }

  /** A long reading table with six chairs and two lamps. */
  function table(B, ctx, x, z) {
    B.aabb("wood", x - 2.2, 0.72, z - 0.55, x + 2.2, 0.8, z + 0.55, 0xb98a55);
    [-2.0, 2.0].forEach((o) =>
      B.aabb("wood", x + o - 0.08, 0.14, z - 0.4, x + o + 0.08, 0.72, z + 0.4, 0x8a5a3a),
    );
    [-1.4, 0, 1.4].forEach((o) =>
      [-1, 1].forEach((s) => chair(B, ctx, x + o, z, s, "lib:" + x + ":" + z)),
    );
    [-1.1, 1.1].forEach((o) => {
      B.box("metal", x + o, 0.95, z, 0.06, 0.3, 0.06, 0x3a3f44);
      B.box("lamp", x + o, 1.14, z, 0.34, 0.1, 0.34, 0xffffff);
    });
    K().col(ctx, x - 2.4, x + 2.4, z - 1.3, z + 1.3, "lib-table");
  }

  /** The children's corner: a round rug, three cushions and a low book trough. */
  function corner(B, ctx, x, z) {
    B.cyl("plastic", x, 0.16, z, 2.2, 0.04, 24, 0xf2a33a);
    B.cyl("plastic", x, 0.19, z, 1.4, 0.04, 24, 0x2fa05a);
    [
      [-0.9, -0.4, 0xd9392b],
      [0.8, -0.7, 0x3f86c8],
      [0.1, 0.9, 0xf2c230],
    ].forEach(([dx, dz, c]) =>
      B.geo(
        "plastic",
        P.cached("cushion", () => new THREE.SphereGeometry(0.4, 12, 8)),
        P.compose(x + dx, 0.4, z + dz, 0, 1, 0.55, 1),
        c,
      ),
    );
    [[-0.9, -0.4], [0.8, -0.7], [0.1, 0.9]].forEach(([dx, dz]) => K().col(ctx, x + dx - 0.4, x + dx + 0.4, z + dz - 0.4, z + dz + 0.4, "stool")); // prettier-ignore
    B.aabb("wood", x - 1.0, 0.14, z - 2.6, x + 1.0, 0.55, z - 2.1, 0xb98a55);
    B.aabb("books", x - 0.95, 0.5, z - 2.55, x + 0.95, 0.85, z - 2.15, 0xffffff);
    K().col(ctx, x - 1.1, x + 1.1, z - 2.7, z + 0.0 - 2.0, "shelf");
    K().sign(B, ctx, {
      x,
      y: 2.6,
      z: z - 3.1,
      w: 3.2,
      h: 0.6,
      text: "KORNER KANAK-KANAK",
      sub: "Children's corner",
      bg: "#f2a33a",
    });
  }

  /** Build the library, its reading room and the forecourt. */
  function build(B, ctx) {
    const Lb = ctx.L.centre.library;
    const lib = P.Services.library(
      B,
      Object.assign(
        { csign: true, text: "PERPUSTAKAAN", sub: "Town Library · Baca & Belajar" },
        Lb,
      ),
      ctx,
    );
    const cx = (Lb.x0 + Lb.x1) / 2;
    [Lb.x0, cx + 1.6].forEach((a) => {
      const w = (cx - 1.6 - Lb.x0) / 3;
      for (let i = 0; i < 3; i++)
        P.Env.put(B, "library_fin", a + w * (i + 0.5), 0, Lb.z1, 0, { s: [w / 3, Lb.h / 6.45, 1] });
    });
    table(B, ctx, cx, Lb.z0 + 6);
    table(B, ctx, cx, Lb.z0 + 10.5);
    corner(B, ctx, Lb.x1 - 4.5, Lb.z1 - 5);
    K().sign(B, ctx, {
      x: cx,
      y: 3.4,
      z: Lb.z0 + 0.35,
      w: 6,
      h: 0.7,
      rot: 0,
      text: "BILIK BACAAN",
      sub: "Reading room · Quiet please",
      bg: "#3b4a8a",
    });
    for (let x = Lb.x0 + 3; x < Lb.x1 - 2; x += 5) {
      const zm = (Lb.z0 + Lb.z1) / 2;
      K().lampStrip(B, ctx, x, Lb.h - 0.15, zm, 0.2, 8, 0.9);
      [-3.5, 3.5].forEach((dz) =>
        B.box("metal", x, Lb.h - 0.0625, zm + dz, 0.03, 0.125, 0.03, 0x6a7279),
      ); // hangers to the ceiling
    }
    B.aabb("paving", Lb.x0 - 1, 0, Lb.z1 + 0.5, Lb.x1 + 1, 0.12, -6, 0xf2eee8);
    ctx.libraryDesk = lib.desk;
  }

  P.CentreLibrary = { build };
})((window.KQ = window.KQ || {}));
