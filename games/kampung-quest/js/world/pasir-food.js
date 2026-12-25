/* Kampung Quest — eating in Pasir Ris (KQ.WorldParts.PasirFood), PLAY-036: the canopied stalls of the hawker centre by
   Pasir Ris Central and of the food court in Downtown East, their tables, and the hawker centre's roof. Every stall is
   a real counter (cook.js, services.js); its dishes are in sim/economy.js under `stall_<id>`. All of it is halal. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const PI = Math.PI;
  const FLOOR = 0.115;

  /** The stalls: { id, place, x, z (front), trade (cook.js), board, second line, colour }; all face south. */
  const STALLS = [
    { id: "pasir_ikan", place: "hawker", x: 616.4, z: -58.6, trade: "t_satay", text: "IKAN BAKAR", sub: "Grilled fish", bg: "#c43b2f" },
    { id: "pasir_mee", place: "hawker", x: 622.8, z: -58.6, trade: "t_wok", text: "MEE GORENG", sub: "Fried noodles", bg: "#b5602c" },
    { id: "pasir_lekor", place: "hawker", x: 629.2, z: -58.6, trade: "t_fry", text: "KEROPOK LEKOR", sub: "Fish crackers", bg: "#2f7f6a" },
    { id: "pasir_kelapa", place: "hawker", x: 635.6, z: -58.6, trade: "drinks_cold", text: "AIR KELAPA", sub: "Coconut water", bg: "#1f5fa8" },
    { id: "east_burger", place: "east", x: 670.4, z: -134.6, trade: "t_griddle", text: "BURGER BAKAR", sub: "Grilled burger", bg: "#c8553a" },
    { id: "east_jus", place: "east", x: 678.4, z: -134.6, trade: "drinks_cold", text: "JUS BUAH", sub: "Fruit juice", bg: "#d9669a" },
  ]; // prettier-ignore

  /** The canopy, the board and the solid parts of one stall, and its counter. */
  function stall(B, ctx, o) {
    const colour = parseInt(o.bg.slice(1), 16);
    P.Env.put(B, "stall_tent", o.x, FLOOR, o.z, 0, { c: { a: colour } });
    P.Cook.tent(B, ctx, { ...o, region: "kampung", s: 1, floor: FLOOR, uniform: o.bg });
    P.Env.board(B, { x: o.x, y: 2.945, z: o.z + 0.68, w: 2.9, h: 0.52, rot: 0, text: o.text, sub: o.sub, bg: o.bg }); // prettier-ignore
    const back = o.z - 4.3;
    const c = (x0, x1, z0, z1) => K().col(ctx, x0, x1, z0, z1, "stalls");
    c(o.x - 1.75, o.x + 1.75, o.z - 1.55, o.z - 0.45);
    c(o.x - 1.75, o.x + 1.75, back - 0.15, back + 0.15);
    [-1.72, 1.72].forEach((d) => c(o.x + d - 0.06, o.x + d + 0.06, back, o.z - 1));
    ctx.pools.push({ x: o.x, z: o.z + 1.4, s: 0.9, y: 2.5, warm: true });
    ctx.pasirStalls.push({ id: o.id, x: o.x, z: o.z + 1, facing: PI, text: o.text });
  }

  /** The stalls of one place, and its tables at [x, z]. */
  function serve(B, ctx, place, tables) {
    ctx.pasirStalls = ctx.pasirStalls || [];
    STALLS.filter((o) => o.place === place).forEach((o) => stall(B, ctx, o));
    tables.forEach(([x, z], i) => {
      const t = { x, z, stool: i % 3 === 2 ? 0xe8742c : 0x2f9fb5 };
      ctx.tables.push(t);
      P.HawkerDress.stoolFrame(B, t);
    });
  }

  /** The roof of the hawker centre: two slopes on columns, its board over the entrance. */
  function roof(B, ctx, H) {
    const mid = (H.z0 + H.z1) / 2;
    P.Hawker.slope(B, H.x0 - 0.8, H.x1 + 0.8, H.z0 - 1, 4.3, mid, 6.3);
    P.Hawker.slope(B, H.x0 - 0.8, H.x1 + 0.8, H.z1 + 1, 4.3, mid, 6.3);
    for (let x = H.x0 + 0.5; x < H.x1; x += 6.5)
      [H.z0 + 0.4, H.z1 - 0.4].forEach((z) => {
        B.aabb("paint", x - 0.17, 0, z - 0.17, x + 0.17, 4.5, z + 0.17, 0xf3efe4);
        B.aabb("paint", x - 0.19, 0, z - 0.19, x + 0.19, 0.9, z + 0.19, 0x2f8f7a);
        K().col(ctx, x - 0.2, x + 0.2, z - 0.2, z + 0.2, "column");
      });
    [H.x0 + 0.3, H.x1 - 0.3].forEach((x) =>
      B.aabb("paint", x - 0.08, 4.2, H.z0, x + 0.08, 4.4, H.z1, 0xf3efe4),
    );
    K().sign(B, ctx, { x: (H.x0 + H.x1) / 2, y: 4.95, z: H.z1 + 1.1, w: 9, h: 0.95, text: "PASIR RIS CENTRAL", sub: "Hawker Centre", bg: "#2f8f7a" }); // prettier-ignore
    B.box("paint", (H.x0 + H.x1) / 2, 4.95, H.z1 + 1.03, 9.2, 1.1, 0.1, 0xf3efe4);
  }

  /** The hawker centre by Pasir Ris Central. */
  function hawker(B, ctx) {
    const H = ctx.L.pasir.hawker;
    B.aabb("terrazzo", H.x0, 0, H.z0, H.x1, FLOOR, H.z1, 0xe9dcc6);
    B.floors.push({ minX: H.x0, maxX: H.x1, minZ: H.z0, maxZ: H.z1, y: FLOOR });
    roof(B, ctx, H);
    const tables = [617, 622, 627, 632, 636.6].flatMap((x) => [[x, -53.6], [x, -49]]); // prettier-ignore
    serve(B, ctx, "hawker", tables);
    for (let x = 617; x < 640; x += 6) {
      K().lampStrip(B, ctx, x, 4.1, -52, 2.6, 0.16, 1);
      [-1.1, 1.1].forEach((o) => B.box("metal", x + o, 4.92, -52, 0.03, 1.62, 0.03, 0x8a9096)); // hung from the roof
    }
  }

  P.PasirFood = { hawker, serve, STALLS, FLOOR };
})((window.KQ = window.KQ || {}));
