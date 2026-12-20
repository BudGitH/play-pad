/* Kampung Quest — the concourse of an MRT station (KQ.WorldParts.CentreMrtHall.build): the ground-floor hall under the
   platform slab, as in a Singapore elevated station. Free area (south) with ticket machines, a passenger service
   centre and the station name over the glass front; a line of fare gates (eight pedestals, seven aisles, one wide
   accessible aisle that stays open); the paid area (north) with the escalators' lower landing. Every collider built
   here is tagged "low" by the caller (centre-mrt.js): they stop working while the hero is up on the platform.
   Generic, unbranded. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const E = () => P.Escalator;
  const BLUE_HEX = 0x1f5fa8;
  const BLUE = "#1f5fa8";
  const STEEL = 0xb9bec3;

  /** The concourse floor: marble everywhere except the pit under the escalators' lower landing; a yellow guide strip. */
  function floor(B, M, S) {
    const h = S.hall;
    const pit = E().pitRect(S, M);
    const z1 = h.z1 + 0.4;
    const c = 0xeeeae2;
    B.aabb("marble", h.x0, 0, h.z0, pit.x0, 0.12, z1, c);
    B.aabb("marble", pit.x1, 0, h.z0, h.x1, 0.12, z1, c);
    B.aabb("marble", pit.x0, 0, h.z0, pit.x1, 0.12, pit.z0, c);
    B.aabb("marble", pit.x0, 0, pit.z1, pit.x1, 0.12, z1, c);
    B.aabb(
      "marking",
      S.gate.x - 0.15,
      0.12,
      S.gate.z + 0.6,
      S.gate.x + 0.15,
      0.125,
      h.z1,
      0xe8c020,
    );
  }

  /** Side and back walls (tiled to shoulder height at the back), the glass front, the ceiling lights, the front columns. */
  function shell(B, ctx, M, S) {
    const h = S.hall;
    const cx = S.gate.x;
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

  /** The glass front with a 5 m door gap, its frame, the blue header band and the station name over the door. */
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
    K().sign(B, ctx, {
      x: cx,
      y: wallH - 0.525,
      z: z + 0.11,
      w: 4.8,
      h: 0.4,
      text: S.name + " MRT",
      bg: BLUE,
      bg2: "#164a85",
    });
  }

  /** One fare-gate pedestal: steel body, dark reader top, a green arrow lamp. */
  function pedestal(B, x, z) {
    B.aabb("metal", x - 0.15, 0.12, z - 0.55, x + 0.15, 1.02, z + 0.55, STEEL);
    B.aabb("dark", x - 0.15, 1.02, z - 0.55, x + 0.15, 1.06, z + 0.55, 0x2f3338);
    B.aabb("dark", x - 0.12, 1.06, z - 0.3, x + 0.12, 1.12, z - 0.05, 0x20262b);
    B.aabb("lamp", x - 0.06, 1.12, z - 0.22, x + 0.06, 1.125, z - 0.1, 0x39d98a);
    B.aabb("lamp", x - 0.06, 0.8, z + 0.52, x + 0.06, 0.86, z + 0.551, 0x39d98a);
  }

  /** The fare-gate line: eight pedestals, steel barriers out to the walls, one wide aisle left open. */
  function gates(B, ctx, S) {
    const h = S.hall;
    const z = S.gate.z;
    const cx = S.gate.x;
    for (let i = 0; i < 8; i += 1) pedestal(B, cx + (i - 3.5) * 1.4, z);
    [-8.05, -6.35].forEach((o) => pedestal(B, cx + o, z));
    [
      [h.x0 + 0.18, cx - 8.2],
      [cx - 6.2, cx - 5.05],
      [cx + 5.05, h.x1 - 0.18],
    ].forEach(([a, b]) => {
      B.aabb("metal", a, 0.12, z - 0.05, b, 1.05, z + 0.05, STEEL);
      B.aabb("dark", a, 1.05, z - 0.06, b, 1.09, z + 0.06, 0x2f3338);
    });
    K().col(ctx, h.x0, cx - 7.9, z - 0.6, z + 0.6, "gate");
    K().col(ctx, cx - 6.5, h.x1, z - 0.6, z + 0.6, "gate");
    gateSigns(B, ctx, S);
  }

  /** Two rods hold a hung board up to the ceiling. */
  function hang(B, x, z, y, w) {
    [-1, 1].forEach((s) =>
      B.aabb(
        "metal",
        x + s * (w / 2 - 0.3) - 0.02,
        y,
        z - 0.02,
        x + s * (w / 2 - 0.3) + 0.02,
        4.3,
        z + 0.02,
        0x6d7277,
      ),
    );
  }

  /** The "tap in here" board hung from the ceiling on two rods, the route board and the platform board. */
  function gateSigns(B, ctx, S) {
    const cx = S.gate.x;
    const other = S.id === "mrt_town" ? "KAMPUNG" : "TOWN CENTRE";
    const tap = { x: cx, y: 3.4, z: S.gate.z + 0.7, w: 7, h: 0.8, rot: 0 };
    K().sign(
      B,
      ctx,
      Object.assign(tap, { text: "TAP IN HERE", sub: "Masuk · Fare gates", bg: "#164a85" }),
    );
    hang(B, tap.x, tap.z, tap.y + tap.h / 2, tap.w);
    const plat = { x: cx - 3.6, y: 3.45, z: S.gate.z - 2.4, w: 2.8, h: 0.55, rot: 0 };
    K().sign(
      B,
      ctx,
      Object.assign(plat, { text: "PLATFORM 1", sub: "Train to " + other, bg: BLUE }),
    );
    hang(B, plat.x, plat.z, plat.y + plat.h / 2, plat.w);
    routeBoard(B, ctx, S, other);
  }

  /** The line diagram board on the back wall. */
  function routeBoard(B, ctx, S, other) {
    const line = { x: S.gate.x - 8, y: 2.3, z: S.hall.z0 + 0.36, w: 3.4, h: 1.6, rot: 0 };
    const text = {
      text: "MRT LINE",
      sub: S.name + " - " + other,
      bg: "#f4f1e8",
      bg2: "#e4e0d4",
      fg: BLUE,
    };
    K().sign(B, ctx, Object.assign(line, text));
  }

  /** A ticket machine against the west wall, facing east: blue cabinet, lit screen, keypad ledge, card slot. */
  function ticketMachine(B, ctx, S, z) {
    const x0 = S.hall.x0 + 0.18;
    B.aabb("paint", x0, 0.12, z - 0.45, x0 + 0.55, 1.85, z + 0.45, BLUE_HEX);
    B.aabb("lamp", x0 + 0.55, 1.2, z - 0.3, x0 + 0.57, 1.62, z + 0.3, 0xcfe8ff);
    B.aabb("dark", x0 + 0.55, 1.0, z - 0.3, x0 + 0.68, 1.08, z + 0.3, 0x20262b);
    B.aabb("dark", x0 + 0.55, 0.7, z - 0.2, x0 + 0.58, 0.8, z + 0.2, 0x111316);
    B.aabb("paint", x0 + 0.55, 1.65, z - 0.45, x0 + 0.58, 1.85, z + 0.45, 0xf4f1e8);
    K().col(ctx, x0 - 0.05, x0 + 0.7, z - 0.5, z + 0.5, "till");
  }

  /** The passenger service centre: a glass-fronted booth against the east wall with a counter and its sign. */
  function serviceCentre(B, ctx, S) {
    const h = S.hall;
    const x0 = S.gate.x + 8.6;
    const z0 = -42.7;
    const z1 = -39.7;
    B.aabb("paint", x0, 0.12, z0, x0 + 0.5, 1.05, z1, 0xf4f1e8);
    B.aabb("wood", x0 - 0.1, 1.05, z0, x0 + 0.6, 1.1, z1, 0xa0714a);
    B.plane("glass", x0 + 0.3, 1.8, (z0 + z1) / 2, z1 - z0, 1.4, Math.PI / 2);
    B.aabb("metal", x0 + 0.28, 1.1, z0, x0 + 0.32, 2.5, z0 + 0.06, 0x6d7277);
    B.aabb("metal", x0 + 0.28, 1.1, z1 - 0.06, x0 + 0.32, 2.5, z1, 0x6d7277);
    B.aabb("paint", x0, 2.5, z0, x0 + 0.1, 3.3, z1, BLUE_HEX);
    B.aabb("paint", x0, 2.5, z0, h.x1 - 0.18, 2.6, z1, 0xf4f1e8);
    [z0, z1].forEach((z) =>
      B.aabb("paint", x0 + 0.3, 1.1, z - 0.05, h.x1 - 0.18, 2.5, z + 0.05, 0xe8e4da),
    );
    B.aabb("wood", h.x1 - 1.4, 0.12, z0 + 0.4, h.x1 - 0.18, 0.8, z1 - 0.4, 0x8a6a4a);
    K().sign(B, ctx, {
      x: x0 - 0.01,
      y: 2.9,
      z: (z0 + z1) / 2,
      w: 2.7,
      h: 0.55,
      rot: -Math.PI / 2,
      text: "PASSENGER SERVICE",
      sub: "Pusat Perkhidmatan",
      bg: BLUE,
    });
    K().col(ctx, x0 - 0.1, h.x1, z0, z1, "till");
  }

  /** The whole concourse. Colliders added here are tagged "low" by the caller. */
  function build(B, ctx, M, S) {
    floor(B, M, S);
    shell(B, ctx, M, S);
    gates(B, ctx, S);
    ticketMachine(B, ctx, S, S.hall.z1 - 4.2);
    ticketMachine(B, ctx, S, S.hall.z1 - 2.6);
    serviceCentre(B, ctx, S);
  }

  P.CentreMrtHall = { build };
})((window.KQ = window.KQ || {}));
