/* Kampung Quest — the town centre orchestrator (KQ.WorldParts.Centre), PLAY-018. build() lays the district out in
   one go (the builders are in centre-*.js and edge.js, the plan is LAYOUT.centre) and returns what the game needs:
   the train, and the interactables. `Centre.ctx` is the build context, read by the walk graph (centre-nav.js). */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});

  /** The things to act on in the district (ids are stable, `word` is the Action word key). */
  function interactables(ctx) {
    const list = [];
    const add = (id, poi, x, z, label, extra) =>
      list.push(Object.assign({ id, poi, pos: new THREE.Vector3(x, 0, z), label }, extra || {}));
    ctx.L.centre.mrt.stations.forEach((s) =>
      add("mrt_gate_" + s.id.replace("mrt_", ""), s.id, s.gate.x, s.gate.stand.z, "Tap the gate", {
        range: 2.2,
      }),
    );
    (ctx.bazaarStalls || []).forEach((s) =>
      add("counter_" + s.id, "stall_" + s.id, s.x, s.z + (s.facing ? -0.6 : 0.6), "Order food"),
    );
    (ctx.mallCounters || []).forEach((c) => add(c.id, c.poi, c.x, c.z + 0.6, "Order food"));
    if (ctx.mallKiosk)
      add(
        "mall_kiosk_till",
        "mall_kiosk",
        ctx.mallKiosk.x,
        ctx.mallKiosk.z - 0.6,
        "Pay at the till",
      );
    if (ctx.libraryDesk)
      add(
        "town_library_desk",
        "town_library",
        ctx.libraryDesk.x,
        ctx.libraryDesk.z - 0.5,
        "Borrow a story",
      );
    add("bus_town_bench", "bus_town", 114, 7.4, "Sit and wait");
    return list;
  }

  /** Build the district into the shared batch; returns { train, interactables }. */
  function build(B, ctx, kit) {
    const L = ctx.L;
    P.CentreKit.TREES.length = 0;
    P.Centre.ctx = ctx;
    const before = ctx.atlas.y + ctx.atlas.rowH;
    P.CentreRoads.build(B, ctx);
    P.CentreMrt.build(B, ctx);
    P.CentreMall.build(B, ctx);
    P.CentreLibrary.build(B, ctx);
    P.CentreBazaar.build(B, ctx);
    P.CentrePark.build(B, ctx);
    P.Edge.build(B, ctx);
    const train = P.CentreTrain.create(kit, L.centre.mrt);
    P.Centre.fill = {
      before,
      y: ctx.atlas.y + ctx.atlas.rowH,
      size: ctx.atlas.size,
      signs2: ctx.atlas2.y + ctx.atlas2.rowH,
      h2: ctx.atlas2.h,
      overflow: Boolean(ctx.atlas.overflow || ctx.atlas2.overflow),
    }; // the sign atlas must stay under its size
    return { train, list: interactables(ctx) };
  }

  P.Centre = { build, interactables, ctx: null };
})((window.KQ = window.KQ || {}));
