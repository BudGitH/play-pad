/* Kampung Quest — the MRT line (KQ.WorldParts.CentreMrt): a viaduct on flared piers along z = -54..-49 with its stations
   (LAYOUT.centre.mrt), modelled on Singapore's elevated stations. Under the platform slab: the concourse
   (centre-mrt-hall.js) with the escalators (escalator.js) rising through an opening in the slab. On top: a side
   platform level with the carriage floor, a yellow tactile strip, half-height platform screen doors that line up with
   the train doors (their sliding leaves, the turning fans and what the boards say live in centre-train.js), and each
   station's own roof: a terracotta gable as at Eunos (Kampung), a steel barrel (Town Centre), a glass and timber wave
   (Gelam Bay) or, as at Pasir Ris today, a ribbed barrel over a cream vault with a red duct down its middle. The
   platform's furniture follows today's East-West Line (features/kampung-quest-mrt/). The buildings are Blender models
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

  /** "PASIR RIS" as people write it. */
  const title = (S) => S.name.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  /** The middle line of the platform (z), where the vault of Pasir Ris is highest. */
  const midZ = (M, S) => (edgeZ(M) + S.platform.z1) / 2;
  const vaulted = (S) => S.look.roof === "ribs";

  /** Where things hang over a platform, as offsets from the station's centre: station signs, train boards, fans. */
  const HANG = { signs: [-9, 9], boards: [-3, 15], fans: [-15, 3] };
  /** A plain roof's tie beams carry them; under the vault they hang from its duct. */
  const hookY = (M, S) => (vaulted(S) ? platY(M) + 4.35 : eavesY(M) - 0.3);
  const FAN = 0.95; // from a fan's hook down to its blades

  /** The hooks of the moving or changing things: { boards: [{ x, y, z, i, ahead? }], fans: [{ x, y, z }] } (i = the station). */
  function hung(M) {
    const boards = M.stations.flatMap((S, i) =>
      HANG.boards
        .map((o) => ({ x: S.gate.x + o, y: hookY(M, S), z: midZ(M, S), i }))
        .concat(P.CentreMrtHall.boards(S).map((b) => Object.assign(b, { i }))),
    );
    return { boards, fans: M.stations.flatMap((S) => fansOf(M, S)) };
  }

  /** The blades of one platform's fans: two by two on each side of its middle. */
  function fansOf(M, S) {
    const y = vaulted(S) ? platY(M) + 4.885 : eavesY(M) - 0.3;
    return HANG.fans.flatMap((o) =>
      [-3.2, 3.2].map((z) => ({ x: S.gate.x + o, y: y - FAN, z: midZ(M, S) + z })),
    );
  }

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

  /** Half-height platform screen doors: fixed glass panels with a green top rail between the door openings. */
  function screens(B, ctx, M, S) {
    const p = S.platform;
    const y = platY(M);
    const z = psdZ(M);
    const panel = (a, b) =>
      b - a > 0.2 && put(B, "ew_psd", (a + b) / 2, y, z, 0, { s: [b - a, 1, 1] });
    let from = p.x0 + 0.3;
    P.CentreTrain.DOORS.map((d) => S.gate.x + d)
      .sort((a, b) => a - b)
      .forEach((g) => {
        panel(from, g - 0.75);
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

  /** Pasir Ris: ribbed arches in a row, like a caterpillar, open at both ends; under them the cream vault. */
  function ribs(B, M, S) {
    const n = 8;
    const step = 36 / n;
    const side = (S.platform.z1 + 0.5 - (M.trackZ - 2.6)) / 14;
    const c = { hump: S.look.c.roof };
    for (let i = 0; i < n; i += 1) {
      const x = S.gate.x - 18 + step * (i + 0.5);
      put(B, "pr_station_rib", x, eavesY(M), roofZ(M, S), 0, { s: [step / 4.2, 0.7, side], c });
      put(B, "ew_vault", x, platY(M), midZ(M, S), 0, { s: [step / 4.2, 1, 1] });
    }
    [-1, 1].forEach((s) =>
      put(B, "pr_station_end", S.gate.x + s * 18, eavesY(M), roofZ(M, S), (s * Math.PI) / 2, {
        s: [side, 0.7, 1],
        c,
      }),
    );
    // brackets from the north columns over the track to the vault's edge beam
    const [z0, z1] = [M.trackZ - 2.5, edgeZ(M) + 0.1];
    BAYS.forEach((o) =>
      B.box("metal", S.gate.x + o, eavesY(M) - 0.42, (z0 + z1) / 2, 0.14, 0.2, z1 - z0, 0xe6e9eb),
    );
  }

  /** The station's own roof on its two rows of columns (north ones on the viaduct deck, south ones on the platform). */
  function roof(B, ctx, M, S) {
    const cx = S.gate.x;
    const top = eavesY(M);
    if (vaulted(S)) ribs(B, M, S);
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
    if (vaulted(S)) {
      // its lamps are in the duct
      [-12, -4, 4, 12].forEach((o) =>
        ctx.pools.push({ x: cx + o, z: midZ(M, S), s: 1, y: platY(M) + 4.8, warm: false }),
      );
      return;
    }
    [-44.5, -40].forEach((z) => {
      B.aabb("plastic", cx - 15.1, y - 0.12, z - 0.09, cx + 15.1, y, z + 0.09, 0xe6e9eb);
      for (let o = -12; o <= 12; o += 6) {
        B.box("lamp", cx + o, y - 0.135, z, 3.6, 0.03, 0.13, 0xffffff);
        ctx.pools.push({ x: cx + o, z, s: 0.8, y: platY(M) + 3.4, warm: false });
      }
    });
  }

  /** The words of a station sign: its code on the green plate, its name; both faces. at: middle of the board, its turn. */
  function lettered(B, S, at) {
    [0, 1].forEach(function (back) {
      const rot = at.rot + back * Math.PI;
      const [c, n] = [Math.cos(rot), Math.sin(rot)];
      const on = (u, w, text, bg) =>
        P.Env.board(B, {
          x: at.x + u * c + 0.076 * n,
          y: at.y,
          z: at.z - u * n + 0.076 * c,
          w,
          h: 0.27,
          rot,
          text,
          bg,
          fg: "#ffffff",
        });
      on(-at.half + 0.56, 0.6, S.code, "#1fa84c");
      on(0.24, 2.1, title(S), "#10242a");
    });
  }

  /** What hangs over the platform: station signs across it, the boards with the next train, the rods of the fans. */
  function hanging(B, M, S) {
    const cx = S.gate.x;
    const y = hookY(M, S);
    const z = midZ(M, S);
    const rod = (x, zz, h) => h > 0 && B.cyl("metal", x, y + h / 2, zz, 0.022, h, 8, 0x8f959b);
    const up = vaulted(S) ? 1.0 : 0; // the longer rods up into the vault
    HANG.signs.forEach(function (o) {
      put(B, "ew_sign", cx + o, y, z, Math.PI / 2);
      lettered(B, S, { x: cx + o, y: y - 0.64, z, rot: Math.PI / 2, half: 1.7 });
      [-1.45, 1.45].forEach((d) => rod(cx + o, z + d, up));
    });
    HANG.boards.forEach(function (o) {
      put(B, "ew_info", cx + o, y, z, Math.PI / 2);
      [-0.4, 0.4].forEach((d) => rod(cx + o, z + d, up ? 0.5 : 0));
    });
    fansOf(M, S).forEach((f) => put(B, "ew_fan_rod", f.x, f.y, f.z));
  }

  /** The station's name on the street side of the platform, and the map of the line. */
  function signs(B, ctx, M, S) {
    const cx = S.gate.x;
    const y = platY(M);
    hanging(B, M, S);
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

  /** Granite benches and a lean bar on the platform (colliders for the walker up here). */
  function furniture(B, ctx, M, S) {
    const y = platY(M);
    [-12, -9.4, 2.2].forEach((o) => {
      put(B, "ew_seat", S.gate.x + o, y, -39.2, 0);
      K().col(ctx, S.gate.x + o - 0.95, S.gate.x + o + 0.95, -39.45, -38.95, "bench");
    });
    put(B, "mrt_lean", S.gate.x + 11.4, y, -38.4, 0, { c: { seat: S.look.seat } });
    K().col(ctx, S.gate.x + 10.6, S.gate.x + 12.2, -38.7, -38.1, "bench");
  }

  /** The sign on two posts beside the way in. */
  function entrance(B, ctx, S) {
    const at = { x: S.gate.x - 5.4, y: 2.85, z: S.hall.z1 + 4.4, rot: 0, half: 1.72 };
    put(B, "ew_entry_sign", at.x, 0, at.z);
    lettered(B, S, at);
    [-1.76, 1.76].forEach((o) =>
      K().col(ctx, at.x + o - 0.15, at.x + o + 0.15, at.z - 0.15, at.z + 0.15, "pillar"),
    );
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
    tagged(ctx, "low", () => entrance(B, ctx, S));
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

  P.CentreMrt = { build, title, hung, platY, edgeZ, psdZ, PSD_H };
})((window.KQ = window.KQ || {}));
