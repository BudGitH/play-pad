/* Kampung Quest — the concourse of an MRT station (KQ.WorldParts.CentreMrtHall.build): the ground-floor hall under the
   platform slab, as in a Singapore elevated station. Free area (south) with ticket machines and kiosks, the passenger
   service booth and the entrance portal; a row of steel fare gates with red flaps (seven aisles and one wide accessible
   aisle that stays open); the paid area (north) with the escalators' lower landing. The objects are Blender models
   (mrt_set / station_set in features/kampung-quest-environment) placed through env-kit.js. Every collider built here
   is tagged "low" by the caller (centre-mrt.js): they stop working while the hero is up on the platform.
   Generic, unbranded. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const E = () => P.Escalator;
  const put = (...a) => P.Env.put(...a);
  const BLUE = "#1f5fa8";
  const EAST = Math.PI / 2; // turn a model's front from +Z to +X
  /** Wall thickness, ceiling height, and how deep the wall lining is. */
  const T = 0.35;
  const CEIL = 4.2;
  const LINING = 0.05;

  /** The concourse floor: speckled granite everywhere except the pit under the escalators' lower landing. */
  function floor(B, M, S) {
    const h = S.hall;
    const pit = E().pitRect(S, M);
    const z1 = h.z1 + 0.4;
    const c = 0xf3ede2;
    B.aabb("terrazzo", h.x0, 0, h.z0, pit.x0, 0.12, z1, c);
    B.aabb("terrazzo", pit.x1, 0, h.z0, h.x1, 0.12, z1, c);
    B.aabb("terrazzo", pit.x0, 0, h.z0, pit.x1, 0.12, pit.z0, c);
    B.aabb("terrazzo", pit.x0, 0, pit.z1, pit.x1, 0.12, z1, c);
    inlay(B, S);
  }

  /** The brown granite inlay of the free area (a stepped border and scattered fields) and the yellow guide strip. */
  function inlay(B, S) {
    const h = S.hall;
    const cx = S.gate.x;
    const tile = (x, z, w, d) =>
      B.aabb("terrazzo", x, 0.12, z, x + w, 0.1235, z + d, S.look.c.stone || 0xa9705c);
    for (let i = 0; i < 40; i += 1) {
      const x = h.x0 + 0.6 * i;
      tile(x, S.gate.z + 1.2, 0.59, 0.3);
      if (i % 5 < 3 && Math.abs(x - cx + 0.3) > 1.2) tile(x, -39.6 + (i % 3) * 0.6, 0.59, 0.59);
    }
    B.aabb("marking", cx - 0.15, 0.12, S.gate.z + 1.5, cx + 0.15, 0.125, h.z1, 0xe8c020);
    for (let i = 0; i < 3; i += 1)
      B.aabb(
        "marking",
        cx - 0.1 + i * 0.08,
        0.125,
        S.gate.z + 1.5,
        cx - 0.06 + i * 0.08,
        0.13,
        h.z1,
        0xb8960f,
      );
  }

  /** The solid walls, lined inside with granite and enamel panels in 3 m modules. */
  function walls(B, ctx, S, wallH) {
    const h = S.hall;
    const o = { t: T, h: wallH, color: S.look.wall || 0xe6e0d4 };
    [h.x0, h.x1].forEach((x) =>
      K().wall(B, ctx, Object.assign({ axis: "z", at: x, a: h.z0, b: h.z1 }, o)),
    );
    K().wall(B, ctx, Object.assign({ axis: "x", at: h.z0, a: h.x0, b: h.x1 }, o));
    const c = { c: S.look.c };
    const inset = T / 2 + LINING;
    for (let x = h.x0 + 1.5; x < h.x1; x += 3) put(B, "station_wall", x, 0.02, h.z0 + inset, 0, c);
    const n = 4;
    const d = (h.z1 - h.z0) / n;
    for (let i = 0; i < n; i += 1) {
      const z = h.z0 + d * (i + 0.5);
      const side = Object.assign({ s: [d / 3, 1, 1] }, c);
      put(B, "station_wall", h.x0 + inset, 0.02, z, EAST, side);
      put(B, "station_wall", h.x1 - inset, 0.02, z, -EAST, side);
    }
  }

  /** The panelled ceiling with its light troughs, left out where the escalators rise through the slab. */
  function ceiling(B, ctx, M, S) {
    const h = S.hall;
    const hole = E().holeRect(S, M);
    const n = 4;
    const d = (h.z1 - h.z0) / n;
    for (let x = h.x0 + 1.5; x < h.x1; x += 3)
      for (let i = 0; i < n; i += 1) {
        const z = h.z0 + d * (i + 0.5);
        const open =
          x + 1.4 > hole.x0 &&
          x - 1.4 < hole.x1 &&
          z + d / 2 - 0.1 > hole.z0 &&
          z - d / 2 + 0.1 < hole.z1;
        if (!open) put(B, "station_ceiling", x, CEIL, z, 0, { s: [1, 1, d / 3] });
      }
    for (let x = h.x0 + 3; x < h.x1 - 2; x += 5)
      ctx.pools.push({ x, z: (h.z0 + h.z1) / 2, s: 0.9, y: CEIL - 0.2, warm: true });
  }

  /** The glazed front with its door gap, the entrance portal, the front columns and the planters outside. */
  function front(B, ctx, S, wallH) {
    const h = S.hall;
    const cx = S.gate.x;
    const z = h.z1 + 0.1;
    [-1, 1].forEach((s) => {
      put(B, "station_front", cx, 0.02, z, 0, { c: S.look.c, s: [s, 1, 1] });
      const [a, b] = s < 0 ? [h.x0, cx - 2.55] : [cx + 2.55, h.x1];
      K().col(ctx, a, b, z - 0.2, z + 0.2, "lib-glass");
      K().col(ctx, cx + s * 3.75 - 0.3, cx + s * 3.75 + 0.3, z + 2.05, z + 2.65, "column");
      put(B, "mrt_planter", cx + s * 7.4, 0, z + 1.1);
      K().col(ctx, cx + s * 7.4 - 1.65, cx + s * 7.4 + 1.65, z + 0.65, z + 1.55, "planter");
    });
    const name = `label|${S.name} MRT||${BLUE}|#ffffff|512|40`;
    put(B, "station_portal", cx, 0.0, z + 0.05, 0, { art: { name }, c: S.look.c });
    [-15, -9, -3, 3, 9, 15].forEach((o) => {
      B.box("concrete", cx + o, wallH / 2, h.z1 + 0.15, 0.5, wallH, 0.5, 0xe0dcd3);
      B.box("terrazzo", cx + o, 0.6, h.z1 + 0.15, 0.54, 1.2, 0.54, S.look.c.stone || 0xa98672);
      K().col(ctx, cx + o - 0.3, cx + o + 0.3, h.z1 - 0.1, h.z1 + 0.4, "column");
    });
    put(B, "mrt_totem", cx + 5.2, 0, z + 4.4, 0);
    K().col(ctx, cx + 4.6, cx + 5.8, z + 4.05, z + 4.75, "column");
  }

  /** The fare-gate row: eight pods, the wide accessible aisle, glass barriers out to the walls. */
  function gates(B, ctx, S) {
    const h = S.hall;
    const z = S.gate.z;
    const cx = S.gate.x;
    const y = 0.12;
    for (let i = 0; i < 8; i += 1) {
      const end = i === 0 || i === 7;
      put(B, end ? "mrt_gate_end" : "mrt_gate", cx + (i - 3.5) * 1.4, y, z, 0, {
        s: [i === 7 ? -1 : 1, 1, 1],
      });
    }
    put(B, "mrt_gate_wide", cx - 7.2, y, z);
    [
      [h.x0 + 0.25, cx - 8.2],
      [cx - 6.2, cx - 5.05],
      [cx + 5.05, h.x1 - 0.25],
    ].forEach(([a, b]) => put(B, "mrt_gate_wing", (a + b) / 2, y, z, 0, { s: [b - a, 1, 1] }));
    K().col(ctx, h.x0, cx - 7.9, z - 0.9, z + 0.9, "gate");
    K().col(ctx, cx - 6.5, h.x1, z - 0.9, z + 0.9, "gate");
    gateSigns(B, ctx, S);
  }

  /** Two rods hold a hung board up to the ceiling. */
  function hang(B, o) {
    [-1, 1].forEach((s) => {
      const x = o.x + s * (o.w / 2 - 0.3);
      B.aabb(
        "metal",
        x - 0.02,
        o.y + o.h / 2,
        o.z - 0.02,
        x + 0.02,
        CEIL + 0.1,
        o.z + 0.02,
        0x6d7277,
      );
    });
    B.aabb(
      "plastic",
      o.x - o.w / 2 - 0.05,
      o.y - o.h / 2 - 0.05,
      o.z - 0.09,
      o.x + o.w / 2 + 0.05,
      o.y + o.h / 2 + 0.05,
      o.z - 0.01,
      0x1b2a38,
    );
  }

  /** The train boards over the gates hang here (what they say: centre-train.js): [{ x, y, z, ahead }]. */
  const boards = (S) =>
    [-7.2, 5.6].map((o) => ({ x: S.gate.x + o, y: CEIL, z: S.gate.z + 0.2, ahead: true }));

  /** Where one can go from here: the names of the line's two ends, less this station. */
  function ends(S) {
    const all = P.LAYOUT.centre.mrt.stations;
    return [all[0], all[all.length - 1]]
      .filter((e) => e !== S)
      .map(P.CentreMrt.title)
      .join(" and ");
  }

  /** The "tap in here" board and the platform board hung from the ceiling, next-train displays, the maps. */
  function gateSigns(B, ctx, S) {
    const cx = S.gate.x;
    const board = (o) => (K().sign(B, ctx, o), hang(B, o));
    board({
      x: cx,
      y: 3.62,
      z: S.gate.z + 1.0,
      w: 6,
      h: 0.62,
      rot: 0,
      text: "TAP IN HERE",
      sub: "Masuk · Fare gates",
      bg: "#1b2a38",
    });
    board({
      x: cx - 3.6,
      y: 3.45,
      z: S.gate.z - 2.0,
      w: 2.8,
      h: 0.55,
      rot: 0,
      text: "PLATFORM 1",
      sub: "Trains to " + ends(S),
      bg: BLUE,
    });
    boards(S).forEach((b) => put(B, "ew_info", b.x, b.y, b.z));
    put(B, "mrt_mapstand", cx - 8.4, 0.12, S.hall.z0 + T / 2 + LINING + 0.02);
  }

  /** Ticket machines and the self-service kiosk against the west wall, facing east, under a "Tickets" fascia. */
  function tickets(B, ctx, S) {
    const x = S.hall.x0 + T / 2 + LINING + 0.33;
    [-40.9, -39.85].forEach((z) => put(B, "mrt_ticket", x, 0.12, z, EAST));
    put(B, "mrt_kiosk", x - 0.02, 0.12, -38.7, EAST);
    put(B, "mrt_kiosk", x - 0.02, 0.12, -37.85, EAST);
    K().col(ctx, S.hall.x0, x + 0.45, -41.45, -37.45, "till");
    const o = {
      x: S.hall.x0 + T / 2 + LINING + 0.1,
      y: 2.75,
      z: -39.6,
      w: 3.6,
      h: 0.42,
      rot: EAST,
    };
    B.aabb(
      "plastic",
      o.x - 0.1,
      o.y - 0.24,
      o.z - 1.85,
      o.x - 0.01,
      o.y + 0.24,
      o.z + 1.85,
      0x1f6f7c,
    );
    K().sign(B, ctx, Object.assign(o, { text: "TICKETS · TOP UP", bg: "#1f6f7c", bg2: "#1a5e69" }));
  }

  /** The passenger service booth at the east end of the gate row, its counter facing the free area. */
  function booth(B, ctx, S) {
    const cx = S.gate.x + 10.3;
    put(B, "mrt_booth", cx, 0.12, -41.0, -EAST);
    K().col(ctx, cx - 1.6, S.hall.x1, -42.6, -39.4, "till");
  }

  /** The glass lift (a steel frame, sliding doors, a call panel) on floor level y; both levels have it. */
  function lift(B, ctx, S, y, tall) {
    const x = S.gate.x - 10.3;
    const z = -46.38;
    put(B, "mrt_lift", x, y, z, 0, { s: [1, tall || 1, 1] });
    K().col(ctx, x - 1.12, x + 1.12, z - 1.12, z + 1.12, "lib-glass");
  }

  /** The whole concourse. Colliders added here are tagged "low" by the caller. */
  function build(B, ctx, M, S) {
    const wallH = M.deckY - 0.7;
    floor(B, M, S);
    walls(B, ctx, S, wallH);
    ceiling(B, ctx, M, S);
    front(B, ctx, S, wallH);
    gates(B, ctx, S);
    tickets(B, ctx, S);
    booth(B, ctx, S);
    lift(B, ctx, S, 0.12, 0.97);
  }

  P.CentreMrtHall = { boards, build, lift };
})((window.KQ = window.KQ || {}));
