/* Kampung Quest — the MRT line (KQ.WorldParts.CentreMrt): a viaduct on flared piers along z = -54..-49 with its stations
   (LAYOUT.centre.mrt), modelled on Singapore's elevated stations. Under the platform slab: the concourse
   (centre-mrt-hall.js) with the escalators (escalator.js) rising through an opening in the slab. On top: a side
   platform level with the carriage floor, a yellow tactile strip, half-height platform screen doors that line up with
   the train doors (their sliding leaves live in centre-train.js), and each station's own roof: a terracotta gable
   (Kampung), a steel barrel (Town Centre) a glass and timber wave (Gelam Bay) or a pink ribbed dome (Pasir Ris). The buildings are Blender models
   (features/kampung-quest-environment) set through env-kit.js; floors, colliders and signs are made here.
   The gate line is the "MRT" action spot. Colliders of the concourse are tagged "low", those of the platform "high"
   (Escalator.setLevel switches them with the hero). Generic, unbranded. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const E = () => P.Escalator;
  const put = (...a) => P.Env.put(...a);
  const CONC = 0xd4cfc6;
  const BLUE = "#1f5fa8";
  /** Half-width of a carriage (centre-train-car.js WALL), platform-edge gap, the half-height screen door height. */
  const CAR_WALL = 1.45;
  const PSD_H = 1.45;
  /** Where the platform columns stand, from the station's centre (the roofs' tie beams span over them). */
  const BAYS = [-15, -9, -3, 3, 9, 15];

  /** The platform top (tile surface), the platform edge z and the screen-door line z for a line plan `M`. */
  const platY = (M) => M.deckY + E().PLAT_RISE;
  const edgeZ = (M) => M.trackZ + CAR_WALL + 0.2;
  const psdZ = (M) => edgeZ(M) + 0.1;
  /** The roofs' eaves height, and the middle line of a roof (it spans platform and track). */
  const eavesY = (M) => platY(M) + 4.0;
  const roofZ = (M, S) => (M.trackZ - 2.6 + S.platform.z1 + 0.6) / 2;

  /** The viaduct: girders and track in 6 m spans, parapets, piers (never on a road), a buffer stop at each end. */
  function viaduct(B, ctx, M) {
    const { x0, x1, z0, z1, deckY } = M;
    const zc = (z0 + z1) / 2;
    for (let x = x0 + 3; x < x1; x += 6) {
      put(B, "viaduct_span", x, deckY, zc);
      put(B, "viaduct_track", x, deckY, M.trackZ);
    }
    parapets(B, M);
    [x0, x1 - 0.5].forEach((x) =>
      B.aabb("paint", x, deckY, M.trackZ - 1.2, x + 0.5, deckY + 0.9, M.trackZ + 1.2, 0xc0392b),
    );
    for (let at = x0 + 12; at < x1; at += 18) {
      const x = at === 480 ? 477.4 : at; // not on the pavement of the street into Pasir Ris
      if (Math.abs(x - ctx.L.centre.ns.x) < 9) continue;
      put(B, "viaduct_pier", x, 0, zc);
      K().col(ctx, x - 0.9, x + 0.9, zc - 0.95, zc + 0.95, "pillar");
    }
  }

  /** The viaduct's parapets; the south one stops at each platform (the train's doors face it). */
  function parapets(B, M) {
    const { x0, x1, z0, z1, deckY } = M;
    for (let x = x0 + 1.5; x < x1; x += 3) put(B, "viaduct_parapet", x, deckY, z0 + 0.1, Math.PI);
    let from = x0;
    M.stations
      .map((s) => [s.platform.x0 - 0.3, s.platform.x1 + 0.3])
      .concat([[x1, x1]])
      .forEach(([a, b]) => {
        const n = Math.max(1, Math.round((a - from) / 3));
        const w = (a - from) / n;
        for (let i = 0; i < n; i += 1)
          put(B, "viaduct_parapet", from + w * (i + 0.5), deckY, z1 - 0.1, 0, { s: [w / 3, 1, 1] });
        from = b;
      });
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

  /** Half-height platform screen doors: fixed panels between the door openings, a post at each side of an opening. */
  function screens(B, ctx, M, S) {
    const p = S.platform;
    const y = platY(M);
    const z = psdZ(M);
    const panel = (a, b) =>
      b - a > 0.2 && put(B, "mrt_psd", (a + b) / 2, y, z, 0, { s: [b - a, 1, 1] });
    let from = p.x0 + 0.3;
    P.CentreTrain.DOORS.map((d) => S.gate.x + d)
      .sort((a, b) => a - b)
      .forEach((g) => {
        panel(from, g - 0.75);
        [g - 0.8, g + 0.8].forEach((x) => put(B, "mrt_psd_post", x, y, z));
        from = g + 0.75;
      });
    panel(from, p.x1 - 0.3);
    K().col(ctx, p.x0, p.x1, z - 0.12, z + 0.12, "screen");
  }

  /** The platform's south edge parapet, and a glazed rail at each end (the platform is 5.65 m up). */
  function edges(B, ctx, M, S) {
    const p = S.platform;
    const y = platY(M);
    for (let x = p.x0 + 1.5; x < p.x1; x += 3) put(B, "viaduct_parapet", x, y, p.z1 - 0.12);
    K().col(ctx, p.x0, p.x1, p.z1 - 0.3, p.z1 + 0.2, "screen");
    const mid = (edgeZ(M) + p.z1) / 2;
    [p.x0, p.x1].forEach((x, i) => {
      const s = i ? -1 : 1;
      put(B, "mrt_gate_wing", x + s * 0.06, y, mid, Math.PI / 2, { s: [p.z1 - edgeZ(M), 1.05, 1] });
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
        B.cyl("concrete", x, (top - 0.7) / 2, z, 0.38, top - 0.7, 16, CONC);
        K().col(ctx, x - 0.4, x + 0.4, z - 0.4, z + 0.4, "pillar");
      });
    });
  }

  /* ------------------------------------------------------------------ the roof and what hangs from it */

  /** Pasir Ris: ribbed arches in a row under a domed skin, like a caterpillar, open at both ends. */
  function ribs(B, M, S) {
    const n = 8;
    const step = 36 / n;
    const side = (S.platform.z1 + 0.5 - (M.trackZ - 2.6)) / 14;
    for (let i = 0; i < n; i += 1)
      put(B, "pr_station_rib", S.gate.x - 18 + step * (i + 0.5), eavesY(M), roofZ(M, S), 0, {
        s: [step / 4.2, 0.7, side],
      });
    [-1, 1].forEach((s) =>
      put(B, "pr_station_end", S.gate.x + s * 18, eavesY(M), roofZ(M, S), (s * Math.PI) / 2, {
        s: [side, 0.7, 1],
      }),
    );
    // slim tie beams from column to column: they carry the lamps and the next-train displays
    const [z0, z1] = [M.trackZ - 2.5, S.platform.z1 - 0.6];
    BAYS.forEach((o) =>
      B.box("metal", S.gate.x + o, eavesY(M) - 0.2, (z0 + z1) / 2, 0.14, 0.2, z1 - z0, 0xe6e9eb),
    );
  }

  /** The station's own roof on its two rows of columns (north ones on the viaduct deck, south ones on the platform). */
  function roof(B, ctx, M, S) {
    const cx = S.gate.x;
    const top = eavesY(M);
    if (S.look.roof === "ribs") ribs(B, M, S);
    else put(B, "station_roof_" + S.look.roof, cx, top, roofZ(M, S), 0, { c: S.look.c });
    const zs = S.platform.z1 - 0.6;
    const zn = M.trackZ - 2.5;
    BAYS.forEach((o) => {
      put(B, "station_col", cx + o, platY(M), zs, 0, { c: S.look.c });
      put(B, "station_col", cx + o, M.deckY, zn, 0, {
        c: S.look.c,
        s: [1, (top - M.deckY) / 4, 1],
      });
      K().col(ctx, cx + o - 0.2, cx + o + 0.2, zs - 0.2, zs + 0.2, "column");
    });
  }

  /** Two lines of lamps slung under the tie beams along the platform, each lamp with a soft pool on the floor. */
  function roofLamps(B, ctx, M, S) {
    const cx = S.gate.x;
    const y = eavesY(M) - 0.3;
    [-44.5, -40].forEach((z) => {
      B.aabb("plastic", cx - 15.1, y - 0.12, z - 0.09, cx + 15.1, y, z + 0.09, 0xe6e9eb);
      for (let o = -12; o <= 12; o += 6) {
        B.box("lamp", cx + o, y - 0.135, z, 3.6, 0.03, 0.13, 0xffffff);
        ctx.pools.push({ x: cx + o, z, s: 0.8, y: platY(M) + 3.4, warm: false });
      }
    });
  }

  /** Name boards on the platform (both faces), next-train displays under the tie beams, the name on the street side. */
  function signs(B, ctx, M, S) {
    const cx = S.gate.x;
    const y = platY(M);
    const name = "label|" + S.name + "|MRT|#1b2a38|#ffffff|384|120";
    [-6, 6].forEach((o) => put(B, "mrt_nameboard", cx + o, y, -38.35, 0, { art: { name } }));
    [-3, 9].forEach((o) => put(B, "mrt_display", cx + o, eavesY(M) - 0.3, -42.2));
    put(B, "mrt_mapstand", cx + 14, y, -37.62, Math.PI);
    const z = S.platform.z1 + 0.62;
    const board = { x: cx, y: eavesY(M) - 0.95, z: z + 0.07, w: 8.4, h: 0.9, rot: 0 };
    B.aabb(
      "plastic",
      cx - 4.3,
      eavesY(M) - 1.45,
      z - 0.06,
      cx + 4.3,
      eavesY(M) - 0.45,
      z + 0.06,
      0x1b2a38,
    );
    [-3, 3].forEach((o) =>
      B.box("metal", cx + o, eavesY(M) - 0.3, z - 0.1, 0.1, 0.5, 0.3, 0x6d7277),
    );
    K().sign(
      B,
      ctx,
      Object.assign(board, { text: S.name, sub: "MRT STATION", bg: BLUE, bg2: "#164a85" }),
    );
  }

  /** Seats, a lean bar and planters on the platform (colliders for the walker up here). */
  function furniture(B, ctx, M, S) {
    const y = platY(M);
    [-12, -9.4, 2.2].forEach((o) => {
      put(B, "mrt_seat", S.gate.x + o, y, -39.2, 0, { c: { seat: S.look.seat } });
      K().col(ctx, S.gate.x + o - 1.05, S.gate.x + o + 1.05, -39.5, -38.9, "bench");
    });
    put(B, "mrt_lean", S.gate.x + 11.4, y, -38.4, 0, { c: { seat: S.look.seat } });
    K().col(ctx, S.gate.x + 10.6, S.gate.x + 12.2, -38.7, -38.1, "bench");
  }

  /** The whole platform level of one station (its colliders are tagged "high" by `station`). */
  function platform(B, ctx, M, S) {
    slab(B, M, S);
    tactile(B, M, S);
    screens(B, ctx, M, S);
    edges(B, ctx, M, S);
    roof(B, ctx, M, S);
    roofLamps(B, ctx, M, S);
    signs(B, ctx, M, S);
    furniture(B, ctx, M, S);
    P.CentreMrtHall.lift(B, ctx, S, platY(M), 0.86);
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

  /** Build the line and its stations. */
  function build(B, ctx) {
    const M = ctx.L.centre.mrt;
    viaduct(B, ctx, M);
    M.stations.forEach((S) => station(B, ctx, M, S));
    E().setLevel(ctx.colliders, "low");
  }

  P.CentreMrt = { build, platY, edgeZ, psdZ, PSD_H };
})((window.KQ = window.KQ || {}));
