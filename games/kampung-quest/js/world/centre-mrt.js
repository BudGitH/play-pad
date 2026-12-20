/* Kampung Quest — the MRT line (KQ.WorldParts.CentreMrt): a viaduct on pillars along z = -54..-49 with two stations,
   Kampung (x 80..116) and Town Centre (x 158..194). Each station is an open concourse on the ground (fare-gate
   line, escalators up, ticket machines, route board) under an elevated platform with a canopy, screen doors and
   a name board. The gate line is the "MRT" action spot; the part behind it is closed. Generic, unbranded. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const CONC = 0xd4cfc6;
  const BLUE = "#1f5fa8";
  const FLOOR = 0.6; // carriage floor above the rails' deck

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

  /** The platform deck, its floor, safety strip, screen doors, canopy, lamps, benches and name boards. */
  function platform(B, ctx, M, S) {
    const p = S.platform;
    const y = M.deckY + FLOOR; // the platform is level with the carriage floor
    B.aabb("concrete", p.x0, y - 1.3, p.z0, p.x1, y, p.z1, CONC);
    B.aabb("tiles", p.x0, y, p.z0, p.x1, y + 0.04, p.z1, 0xe6e2da);
    B.aabb("marking", p.x0, y + 0.04, p.z0 + 0.2, p.x1, y + 0.05, p.z0 + 0.6, 0xe8c020);
    screens(B, S, p, y);
    B.aabb("concrete", p.x0, y, p.z1 - 0.25, p.x1, y + 1.05, p.z1, 0xe0dcd3);
    const roofY = y + 4.3;
    B.aabb("paint", p.x0 + 2, roofY, p.z0 - 0.5, p.x1 - 2, roofY + 0.18, p.z1 + 0.6, 0xf1efe9);
    B.aabb(
      "paint",
      p.x0 + 2,
      roofY + 0.18,
      p.z0 - 0.5,
      p.x1 - 2,
      roofY + 0.34,
      p.z0 - 0.3,
      BLUE_HEX,
    );
    for (let x = p.x0 + 4; x < p.x1 - 3; x += 7) {
      B.box("paint", x, y + 2.15, p.z1 - 0.6, 0.22, 4.3, 0.22, 0x6a7279);
      B.box("lamp", x + 3.5, roofY - 0.05, (p.z0 + p.z1) / 2, 1.8, 0.05, 0.2, 0xffffff);
      ctx.pools.push({ x: x + 3.5, z: (p.z0 + p.z1) / 2, s: 0.7, y: roofY - 0.3, warm: false });
    }
    [-6, 6].forEach((o) => bench(B, ctx, (p.x0 + p.x1) / 2 + o, (p.z0 + p.z1) / 2 + 1.5, y + 0.04));
    boards(B, ctx, S, p, roofY);
  }
  const BLUE_HEX = 0x1f5fa8;
  /** Platform screen doors: glass panels with a 1.5 m opening in front of every train door. */
  function screens(B, S, p, y) {
    const cx = S.gate.x;
    const gaps = P.CentreTrain.DOORS.map((d) => cx + d).sort((a, b) => a - b);
    let from = p.x0 + 0.5;
    gaps.concat([p.x1 - 0.5 + 0.75]).forEach((g) => {
      const a = from;
      const b = g - 0.75;
      if (b - a > 0.3) {
        B.plane("glass", (a + b) / 2, y + 1.2, p.z0 + 0.05, b - a, 2.2, 0);
        B.aabb("metal", b, y, p.z0, b + 0.06, y + 2.3, p.z0 + 0.1, 0x7a7f85);
      }
      from = g + 0.75;
    });
  }
  /** A simple platform bench (not a collider: nobody walks up here). */
  function bench(B, ctx, x, z, y) {
    B.box("metal", x, y + 0.45, z, 1.8, 0.08, 0.45, 0x8a9096);
    B.box("metal", x, y + 0.22, z, 1.5, 0.4, 0.1, 0x6d7277);
  }
  /** The station name boards: one over the street side, one over the platform, and the next-train display. */
  function boards(B, ctx, S, p, roofY) {
    const cx = (p.x0 + p.x1) / 2;
    K().sign(B, ctx, {
      x: cx,
      y: roofY + 1.1,
      z: p.z1 + 0.62,
      w: 9,
      h: 1.3,
      rot: 0,
      text: S.name,
      sub: "MRT STATION",
      bg: BLUE,
      bg2: "#164a85",
    });
    K().sign(B, ctx, {
      x: cx,
      y: roofY - 0.9,
      z: p.z0 + 0.5,
      w: 4.5,
      h: 0.7,
      rot: Math.PI,
      text: S.name,
      sub: "Platform 1",
      bg: BLUE,
    });
    K().sign(B, ctx, {
      x: cx - 8,
      y: roofY - 0.9,
      z: p.z1 - 1.2,
      w: 2.6,
      h: 0.5,
      rot: Math.PI,
      text: "NEXT TRAIN",
      sub: "Arriving soon",
      bg: "#222a33",
      bg2: "#10161c",
    });
  }

  /** The concourse: floor, side and back walls, glass front with a door, ceiling lights, columns. */
  function hall(B, ctx, M, S) {
    const h = S.hall;
    const cx = S.gate.x;
    B.aabb("marble", h.x0, 0, h.z0, h.x1, 0.12, h.z1 + 0.4, 0xeeeae2);
    const wallH = M.deckY - 0.7;
    [h.x0, h.x1].forEach((x) =>
      K().wall(B, ctx, { axis: "z", at: x, a: h.z0, b: h.z1, t: 0.35, h: wallH, color: 0xe6e0d4 }),
    );
    K().wall(B, ctx, { axis: "x", at: h.z0, a: h.x0, b: h.x1, t: 0.35, h: wallH, color: 0xdcd6c8 });
    B.aabb("wallTile", h.x0 + 0.2, 0.12, h.z0 + 0.18, h.x1 - 0.2, 1.6, h.z0 + 0.2, 0xffffff);
    front(B, ctx, S, wallH);
    for (let x = h.x0 + 3; x < h.x1 - 2; x += 5) {
      K().lampStrip(B, ctx, x, wallH - 0.1, (h.z0 + h.z1) / 2, 0.25, 6, 0.9);
    }
    [-15, -9, -3, 3, 9, 15].forEach((o) => {
      B.box("concrete", cx + o, wallH / 2, h.z1 + 0.15, 0.5, wallH, 0.5, 0xe0dcd3);
      K().col(ctx, cx + o - 0.3, cx + o + 0.3, h.z1 - 0.1, h.z1 + 0.4, "column");
    });
  }
  /** The glass front of the concourse with a 5 m door gap in the middle. */
  function front(B, ctx, S, wallH) {
    const h = S.hall;
    const cx = S.gate.x;
    const z = h.z1 + 0.1;
    [
      [h.x0, cx - 2.5],
      [cx + 2.5, h.x1],
    ].forEach(([a, b]) => {
      B.plane("glass", (a + b) / 2, wallH / 2 + 0.3, z, b - a, wallH - 0.6, 0);
      B.aabb("metal", a, 0.1, z - 0.05, b, 0.5, z + 0.05, 0x6d7277);
      K().col(ctx, a, b, z - 0.2, z + 0.2, "lib-glass");
    });
    B.aabb("metal", cx - 2.55, 0.12, z - 0.06, cx - 2.45, wallH - 0.3, z + 0.06, 0x6d7277);
    B.aabb("metal", cx + 2.45, 0.12, z - 0.06, cx + 2.55, wallH - 0.3, z + 0.06, 0x6d7277);
    B.aabb("paint", cx - 2.6, wallH - 0.75, z - 0.1, cx + 2.6, wallH - 0.3, z + 0.1, BLUE_HEX);
  }

  /** The fare-gate line (closed to the part behind it), ticket machines, the route board. */
  function gates(B, ctx, S) {
    const h = S.hall;
    const z = S.gate.z;
    const cx = S.gate.x;
    for (let i = -3; i <= 3; i++) {
      B.aabb("metal", cx + i * 2 - 0.3, 0.12, z - 0.5, cx + i * 2 + 0.3, 1.1, z + 0.5, 0xb9bec3);
      B.aabb(
        "lamp",
        cx + i * 2 - 0.1,
        1.1,
        z - 0.1,
        cx + i * 2 + 0.1,
        1.14,
        z + 0.1,
        i === 0 ? 0xffffff : 0xffffff,
      );
    }
    [-1, 1].forEach((s) =>
      B.aabb("metal", cx + s * 8.2, 0.12, z - 0.1, cx + s * 11.6, 1.0, z + 0.1, 0xb9bec3),
    );
    K().col(ctx, h.x0, h.x1, z - 0.6, z + 0.6, "gate");
    machines(B, ctx, S);
    gateSigns(B, ctx, S);
  }

  /** Four ticket machines against the hall's back wall. */
  function machines(B, ctx, S) {
    const h = S.hall;
    const cx = S.gate.x;
    [-9, -7.5, 7.5, 9].forEach((o) => {
      B.aabb("paint", cx + o - 0.45, 0.12, h.z1 - 3.1, cx + o + 0.45, 1.8, h.z1 - 2.5, 0x1f5fa8);
      B.aabb("lamp", cx + o - 0.35, 1.2, h.z1 - 2.5, cx + o + 0.35, 1.6, h.z1 - 2.48, 0xcfe8ff);
      K().col(ctx, cx + o - 0.5, cx + o + 0.5, h.z1 - 3.2, h.z1 - 2.4, "till");
    });
  }

  /** The "tap in here" board and the route board. */
  function gateSigns(B, ctx, S) {
    const h = S.hall;
    const cx = S.gate.x;
    const tap = { x: cx, y: 3.4, z: S.gate.z + 0.7, w: 7, h: 0.8, rot: 0 };
    K().sign(
      B,
      ctx,
      Object.assign(tap, { text: "TAP IN HERE", sub: "Masuk · Fare gates", bg: "#164a85" }),
    );
    const line = { x: cx - 8, y: 2.3, z: h.z0 + 0.36, w: 3.4, h: 1.6, rot: 0 };
    K().sign(
      B,
      ctx,
      Object.assign(line, {
        text: "MRT LINE",
        sub: S.name + " - " + (S.id === "mrt_town" ? "KAMPUNG" : "TOWN CENTRE"),
        bg: "#f4f1e8",
        bg2: "#e4e0d4",
        fg: "#1f5fa8",
      }),
    );
  }

  /** The 14 dark treads of one escalator lane. */
  function escalatorSteps(B, x0, run, top, z, k) {
    for (let i = 0; i < 14; i++) {
      const t = (i + 0.5) / 14;
      B.box(
        "dark",
        x0 + t * run,
        0.3 + t * (top - 0.3) + 0.14,
        z,
        0.5,
        0.05,
        1.0,
        k ? 0x3a3d41 : 0x2a2c2e,
      );
    }
  }

  /** Two escalators (one up, one down) behind the gates, running east up to the platform deck. */
  function escalators(B, ctx, M, S) {
    const h = S.hall;
    const top = M.deckY + FLOOR;
    const x0 = S.gate.x + 1.5;
    const run = 10;
    const ang = Math.atan2(top - 0.3, run);
    [h.z0 + 1.4, h.z0 + 3.0].forEach((z, k) => {
      B.box("metal", x0 + run / 2, (top + 0.3) / 2, z, Math.hypot(run, top), 0.22, 1.1, 0x6d7277, [
        0,
        0,
        ang,
      ]);
      escalatorSteps(B, x0, run, top, z, k);
      [-0.62, 0.62].forEach((o) =>
        B.box(
          "paint",
          x0 + run / 2,
          (top + 0.3) / 2 + 0.55,
          z + o,
          Math.hypot(run, top),
          0.1,
          0.08,
          0x2f3338,
          [0, 0, ang],
        ),
      );
    });
    K().col(ctx, x0, x0 + run, h.z0 + 0.6, h.z0 + 3.8, "escalator");
  }

  /** Everything of one station. */
  function station(B, ctx, M, S) {
    platform(B, ctx, M, S);
    hall(B, ctx, M, S);
    gates(B, ctx, S);
    escalators(B, ctx, M, S);
    P.Props.linkway(B, S.walkway, ctx);
    const w = S.walkway;
    B.aabb("paving", w.x0 - 3, 0, w.z1 - 0.2, w.x1 + 3, 0.12, w.z1 + 0.6, 0xf2eee8);
  }

  /** Build the line and both stations. */
  function build(B, ctx) {
    const M = ctx.L.centre.mrt;
    viaduct(B, ctx, M);
    M.stations.forEach((S) => station(B, ctx, M, S));
  }

  P.CentreMrt = { build };
})((window.KQ = window.KQ || {}));
