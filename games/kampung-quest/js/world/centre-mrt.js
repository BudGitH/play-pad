/* Kampung Quest — the MRT line (KQ.WorldParts.CentreMrt): a viaduct on pillars along z = -54..-49 with two stations,
   Kampung (x 80..116) and Town Centre (x 158..194), modelled on a Singapore elevated station. Under the platform slab:
   the concourse (centre-mrt-hall.js) with the escalators (escalator.js) rising through an opening in the slab.
   On top: a side platform level with the carriage floor, a yellow tactile strip, half-height platform screen doors
   that line up with the train doors (their sliding leaves live in centre-train.js), a long curved canopy on steel
   columns with the station name boards, benches, and end rails. The gate line is the "MRT" action spot. Colliders of
   the concourse are tagged "low", those of the platform "high" (Escalator.setLevel switches them with the hero).
   Generic, unbranded. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const E = () => P.Escalator;
  const CONC = 0xd4cfc6;
  const BLUE = "#1f5fa8";
  const BLUE_HEX = 0x1f5fa8;
  /** Half-width of a carriage (centre-train-car.js WALL), platform-edge gap, the half-height screen door height. */
  const CAR_WALL = 1.45;
  const PSD_H = 1.45;

  /** The platform top (tile surface), the platform edge z and the screen-door line z for a line plan `M`. */
  const platY = (M) => M.deckY + E().PLAT_RISE;
  const edgeZ = (M) => M.trackZ + CAR_WALL + 0.2;
  const psdZ = (M) => edgeZ(M) + 0.1;

  /** The viaduct: deck, parapets, track bed, rails, pillars (never on Jalan Pasar), a buffer stop at the west end. */
  function viaduct(B, ctx, M) {
    const { x0, x1, z0, z1, deckY } = M;
    B.aabb("concrete", x0, deckY - 0.7, z0, x1, deckY, z1, CONC);
    parapets(B, M);
    B.aabb("dark", x0, deckY, M.trackZ - 1.1, x1, deckY + 0.1, M.trackZ + 1.1, 0x4a4b4e);
    [-0.72, 0.72].forEach((o) =>
      B.aabb(
        "metal",
        x0,
        deckY + 0.1,
        M.trackZ + o - 0.05,
        x1,
        deckY + 0.2,
        M.trackZ + o + 0.05,
        0x9a9ea3,
      ),
    );
    B.aabb("paint", x0, deckY, M.trackZ - 1.2, x0 + 0.5, deckY + 0.9, M.trackZ + 1.2, 0xc0392b);
    const cx = ctx.L.centre.ns.x;
    for (let x = x0 + 12; x < x1; x += 18) {
      if (Math.abs(x - cx) < 9) continue;
      pillar(B, ctx, x, M);
    }
  }

  /** The viaduct's parapets; the south one stops at each platform (the train's doors face it). */
  function parapets(B, M) {
    const { x0, x1, z0, z1, deckY } = M;
    B.aabb("concrete", x0, deckY, z0, x1, deckY + 0.95, z0 + 0.25, 0xe0dcd3);
    let from = x0;
    M.stations.forEach((s) => {
      const a = s.platform.x0 - 0.3;
      B.aabb("concrete", from, deckY, z1 - 0.25, a, deckY + 0.95, z1, 0xe0dcd3);
      from = s.platform.x1 + 0.3;
    });
    B.aabb("concrete", from, deckY, z1 - 0.25, x1, deckY + 0.95, z1, 0xe0dcd3);
  }

  /** One pillar with its cap beam and collider. */
  function pillar(B, ctx, x, M) {
    B.aabb("concrete", x - 0.8, 0, M.trackZ - 0.8, x + 0.8, M.deckY - 0.7, M.trackZ + 0.8, CONC);
    B.aabb("concrete", x - 1.4, M.deckY - 1.3, M.z0, x + 1.4, M.deckY - 0.7, M.z1, 0xc9c4ba);
    K().col(ctx, x - 0.9, x + 0.9, M.trackZ - 0.9, M.trackZ + 0.9, "pillar");
  }

  /* ------------------------------------------------------------------ the platform deck */

  /** The platform slab (concrete, tiled top) in four pieces around the escalator opening. */
  function slab(B, M, S) {
    const p = S.platform;
    const h = E().holeRect(S, M);
    const y = platY(M);
    const z0 = edgeZ(M);
    const pieces = [
      [p.x0, z0, p.x1, h.z0],
      [p.x0, h.z1, p.x1, p.z1],
      [p.x0, h.z0, h.x0, h.z1],
      [h.x1, h.z0, p.x1, h.z1],
    ];
    pieces.forEach(([a, c, b, d]) => {
      B.aabb("concrete", a, y - 1.35, c, b, y - 0.04, d, CONC);
      B.aabb("tiles", a, y - 0.04, c, b, y, d, 0xe6e2da);
    });
  }

  /** The yellow tactile strip along the edge: a band with raised-bar lines. */
  function tactile(B, M, S) {
    const p = S.platform;
    const y = platY(M);
    const z = psdZ(M) + 0.12;
    B.aabb("marking", p.x0 + 0.3, y, z, p.x1 - 0.3, y + 0.003, z + 0.5, 0xe8c020);
    for (let i = 0; i < 5; i += 1) {
      const zz = z + 0.06 + i * 0.1;
      B.aabb("marking", p.x0 + 0.3, y + 0.003, zz, p.x1 - 0.3, y + 0.006, zz + 0.025, 0xb8960f);
    }
  }

  /** One fixed screen-door panel from x a to b: solid lower part with a yellow foot, glass above, a dark top rail. */
  function psdPanel(B, y, z, a, b) {
    B.aabb("plastic", a, y, z - 0.05, b, y + 0.8, z + 0.05, 0xe9ecef);
    B.aabb("plastic", a, y, z - 0.055, b, y + 0.1, z + 0.055, 0xf2c230);
    B.plane("glass", (a + b) / 2, y + 1.12, z, b - a, 0.6, 0);
    B.aabb("dark", a, y + PSD_H - 0.06, z - 0.06, b, y + PSD_H, z + 0.06, 0x2f3338);
  }

  /** Half-height platform screen doors: fixed panels between the door openings, posts and a header lamp at each opening. */
  function screens(B, ctx, M, S) {
    const p = S.platform;
    const y = platY(M);
    const z = psdZ(M);
    const gaps = P.CentreTrain.DOORS.map((d) => S.gate.x + d).sort((a, b) => a - b);
    let from = p.x0 + 0.3;
    gaps.forEach((g) => {
      if (g - 0.75 - from > 0.2) psdPanel(B, y, z, from, g - 0.75);
      [g - 0.75, g + 0.75].forEach((x) =>
        B.aabb("metal", x - 0.05, y, z - 0.07, x + 0.05, y + PSD_H, z + 0.07, 0x7a7f85),
      );
      B.aabb("lamp", g - 0.7, y + PSD_H, z - 0.04, g + 0.7, y + PSD_H + 0.05, z + 0.04, 0x39d98a);
      from = g + 0.75;
    });
    psdPanel(B, y, z, from, p.x1 - 0.3);
    K().col(ctx, p.x0, p.x1, z - 0.12, z + 0.12, "screen");
  }

  /** The platform's south edge parapet with a rail, and a rail at each end (the platform is 5.65 m up). */
  function edges(B, ctx, M, S) {
    const p = S.platform;
    const y = platY(M);
    B.aabb("concrete", p.x0, y, p.z1 - 0.25, p.x1, y + 1.05, p.z1, 0xe0dcd3);
    B.aabb("metal", p.x0, y + 1.05, p.z1 - 0.2, p.x1, y + 1.12, p.z1 - 0.05, 0x8a9096);
    K().col(ctx, p.x0, p.x1, p.z1 - 0.3, p.z1 + 0.2, "screen");
    [p.x0, p.x1].forEach((x, i) => {
      const s = i ? -1 : 1;
      B.aabb("metal", x, y, edgeZ(M), x + s * 0.08, y + 1.1, p.z1, 0x8a9096);
      B.plane(
        "glass",
        x + s * 0.04,
        y + 0.7,
        (edgeZ(M) + p.z1) / 2,
        p.z1 - edgeZ(M),
        1.0,
        Math.PI / 2,
      );
      K().col(ctx, Math.min(x, x + s * 0.3), Math.max(x, x + s * 0.3), edgeZ(M), p.z1, "screen");
    });
  }

  /** Concrete columns and a cross beam under each overhang of the slab, so no part of the platform floats. */
  function supports(B, ctx, M, S) {
    const p = S.platform;
    const top = platY(M) - 1.35;
    [-1, 1].forEach((s) => {
      const x = S.gate.x + s * 16;
      B.aabb("concrete", x - 0.4, top - 0.7, edgeZ(M), x + 0.4, top, p.z1, 0xc9c4ba);
      [edgeZ(M) + 0.9, p.z1 - 0.9].forEach((z) => {
        B.aabb("concrete", x - 0.35, 0, z - 0.35, x + 0.35, top - 0.7, z + 0.35, CONC);
        K().col(ctx, x - 0.4, x + 0.4, z - 0.4, z + 0.4, "pillar");
      });
    });
  }

  /* ------------------------------------------------------------------ the canopy */

  /** The roof's height at z: a circular-ish arch over the platform and track. */
  function arcY(c, z) {
    return c.edge + c.rise * Math.sin((Math.PI * (z - c.zN)) / (c.zS - c.zN));
  }

  /** The canopy numbers for one station. */
  function canopyOf(M, S) {
    return { zN: M.trackZ - 2.6, zS: S.platform.z1 + 0.6, edge: platY(M) + 4.0, rise: 1.8 };
  }

  /** One arch strip: boxes along the arch from zN to zS (n segments), `drop` below the roof surface. */
  function arch(B, c, x0, x1, o) {
    const n = 12;
    for (let i = 0; i < n; i += 1) {
      const za = c.zN + ((c.zS - c.zN) * i) / n;
      const zb = c.zN + ((c.zS - c.zN) * (i + 1)) / n;
      const ya = arcY(c, za) - o.drop;
      const yb = arcY(c, zb) - o.drop;
      const a = Math.atan2(yb - ya, zb - za);
      const len = Math.hypot(yb - ya, zb - za) + 0.08;
      B.box("paint", (x0 + x1) / 2, (ya + yb) / 2, (za + zb) / 2, x1 - x0, o.t, len, o.color, [
        -a,
        0,
        0,
      ]);
    }
  }

  const ROD = 0x6d7277;

  /** One thin hanging rod from `y0` up to `y1`. */
  function rod(B, x, z, y0, y1) {
    B.aabb("metal", x - 0.015, y0, z - 0.015, x + 0.015, y1, z + 0.015, ROD);
  }

  /** A platform name board hung on rods, readable from both directions. */
  function hungName(B, ctx, S, c, x, y) {
    const z = -46.2;
    [-Math.PI / 2, Math.PI / 2].forEach((rot, i) =>
      K().sign(B, ctx, {
        ...{ x: x + (i ? 0.02 : -0.02), y: y + 3.1, z, w: 2.4, h: 0.7, rot },
        ...{ text: S.name, sub: "Platform 1", bg: BLUE },
      }),
    );
    [-0.8, 0.8].forEach((d) => rod(B, x, z + d, y + 3.4, arcY(c, z) - 0.04));
  }

  /** The "next train" display hung over the south half of the platform. */
  function nextTrain(B, ctx, S, c, y) {
    const n = { x: S.gate.x - 5, y: y + 3.2, z: -41.8, w: 2.6, h: 0.5, rot: 0 };
    const text = { text: "NEXT TRAIN", sub: "Arriving soon", bg: "#222a33", bg2: "#10161c" };
    K().sign(B, ctx, Object.assign(n, text));
    [-1, 1].forEach((d) => rod(B, n.x + d * 1.1, n.z, n.y + 0.25, arcY(c, n.z) - 0.04));
  }

  /** Station name boards: a big one on the street-side fascia, two hung over the platform (both ways), the next-train display. */
  function signs(B, ctx, S, c, y) {
    const cx = S.gate.x;
    const big = { x: cx, y: c.edge - 0.3, z: c.zS + 0.01, w: 9, h: 0.75, rot: 0 };
    K().sign(
      B,
      ctx,
      Object.assign(big, { text: S.name, sub: "MRT STATION", bg: BLUE, bg2: "#164a85" }),
    );
    [-9, 9].forEach((o) => hungName(B, ctx, S, c, cx + o, y));
    nextTrain(B, ctx, S, c, y);
  }

  /** The curved roof, its arch ribs, blue fascia beams, steel columns on both sides and the roof lamps. */
  function canopy(B, ctx, M, S) {
    const c = canopyOf(M, S);
    const cx = S.gate.x;
    arch(B, c, cx - 16.5, cx + 16.5, { drop: 0, t: 0.14, color: 0xf1efe9 });
    for (let o = -15; o <= 15; o += 6)
      arch(B, c, cx + o - 0.12, cx + o + 0.12, { drop: 0.2, t: 0.12, color: 0x6a7279 });
    [c.zN, c.zS].forEach((z, i) =>
      B.aabb(
        "paint",
        cx - 16.5,
        c.edge - 0.7,
        z - (i ? 0.2 : 0),
        cx + 16.5,
        c.edge + 0.12,
        z + (i ? 0 : 0.2),
        BLUE_HEX,
      ),
    );
    columns(B, ctx, M, S, c);
    roofLamps(B, ctx, M, S, c);
    signs(B, ctx, S, c, platY(M));
  }

  /** Steel columns every 6 m: north ones stand on the viaduct deck, south ones on the platform. */
  function columns(B, ctx, M, S, c) {
    const cx = S.gate.x;
    for (let o = -15; o <= 15; o += 6) {
      B.cyl(
        "metal",
        cx + o,
        (M.deckY + c.edge) / 2,
        c.zN + 0.1,
        0.14,
        c.edge - M.deckY,
        10,
        0x6a7279,
      );
      const zs = S.platform.z1 - 0.6;
      B.cyl("metal", cx + o, (platY(M) + c.edge) / 2, zs, 0.14, c.edge - platY(M), 10, 0x6a7279);
      B.aabb(
        "metal",
        cx + o - 0.25,
        platY(M),
        zs - 0.25,
        cx + o + 0.25,
        platY(M) + 0.08,
        zs + 0.25,
        0x8a9096,
      );
      K().col(ctx, cx + o - 0.2, cx + o + 0.2, zs - 0.2, zs + 0.2, "column");
    }
  }

  /** Light strips hung just under the roof over the walking area, each with a soft pool on the platform. */
  function roofLamps(B, ctx, M, S, c) {
    const cx = S.gate.x;
    [-44.5, -40].forEach((z) => {
      for (let o = -12; o <= 12; o += 6) {
        B.box("lamp", cx + o, arcY(c, z) - 0.2, z, 2.2, 0.05, 0.25, 0xffffff);
        ctx.pools.push({ x: cx + o, z, s: 0.8, y: platY(M) + 3.4, warm: false });
      }
    });
  }

  /** A simple platform bench (a collider for the walker up here). */
  function bench(B, ctx, x, z, y) {
    B.box("metal", x, y + 0.45, z, 1.8, 0.08, 0.45, 0x8a9096);
    B.box("metal", x, y + 0.22, z, 1.5, 0.4, 0.1, 0x6d7277);
    K().col(ctx, x - 0.95, x + 0.95, z - 0.3, z + 0.3, "bench");
  }

  /** The whole platform level of one station (its colliders are tagged "high" by `station`). */
  function platform(B, ctx, M, S) {
    slab(B, M, S);
    tactile(B, M, S);
    screens(B, ctx, M, S);
    edges(B, ctx, M, S);
    canopy(B, ctx, M, S);
    [-9, 3].forEach((o) => bench(B, ctx, S.gate.x + o, -41.2, platY(M)));
  }

  /** Run `fn`, then tag every collider it added with level `lv`. */
  function tagged(ctx, lv, fn) {
    const n = ctx.colliders.length;
    fn();
    E().tagFrom(ctx.colliders, n, lv);
  }

  /** Everything of one station: platform (high), columns under it and the concourse (low), the escalators. */
  function station(B, ctx, M, S) {
    tagged(ctx, "high", () => platform(B, ctx, M, S));
    tagged(ctx, "low", () => supports(B, ctx, M, S));
    tagged(ctx, "low", () => P.CentreMrtHall.build(B, ctx, M, S));
    E().build(B, ctx, M, S);
    P.Props.linkway(B, S.walkway, ctx);
    const w = S.walkway;
    B.aabb("paving", w.x0 - 3, 0, w.z1 - 0.2, w.x1 + 3, 0.12, w.z1 + 0.6, 0xf2eee8);
  }

  /** Build the line and both stations. */
  function build(B, ctx) {
    const M = ctx.L.centre.mrt;
    viaduct(B, ctx, M);
    M.stations.forEach((S) => station(B, ctx, M, S));
    E().setLevel(ctx.colliders, "low");
  }

  P.CentreMrt = { build, platY, edgeZ, psdZ, PSD_H, canopyOf, arcY };
})((window.KQ = window.KQ || {}));
