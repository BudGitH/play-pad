/* Kampung Quest — the town centre on the radar and the full map (G.MinimapCentre.paint): Jalan Pasar, the MRT line
   and its two stations, the mall, library, shophouses, bazaar, plaza and the park connector. Called by minimap.js
   paintTown with its palette and rect helper; world units (x east, z south). */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});

  const TOWN = {
    track: "#8f8aa0",
    station: "#6f6a9a",
    mall: "#b78bc9",
    plaza: "#d8cfb8",
    bazaar: "#e07a3a",
    conn: "#c9d6a0",
  };

  /** Jalan Pasar: pavements, kerbs, carriageway and the dashed centre line. */
  function road(ctx, lay, PAL) {
    const b = lay.bounds;
    const cx = lay.centre.ns.x;
    const w = lay.road.walk;
    const r = lay.road.half;
    const h = b.z1 - b.z0;
    ctx.fillStyle = PAL.walk;
    ctx.fillRect(cx - w, b.z0, w * 2, h);
    ctx.fillStyle = PAL.edge;
    ctx.fillRect(cx - r - 0.5, b.z0, r * 2 + 1, h);
    ctx.fillStyle = PAL.road;
    ctx.fillRect(cx - r, b.z0, r * 2, h);
    ctx.strokeStyle = PAL.dash;
    ctx.lineWidth = 0.45;
    ctx.setLineDash([2.4, 2.4]);
    ctx.beginPath();
    ctx.moveTo(cx, b.z0);
    ctx.lineTo(cx, b.z1);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** The park connector as a thick pale line. */
  function connector(ctx, pts) {
    ctx.strokeStyle = TOWN.conn;
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
  }

  /** Paint the whole district. */
  function paint(ctx, lay, PAL, rect) {
    const c = lay.centre;
    road(ctx, lay, PAL);
    if (G.MinimapGelam) G.MinimapGelam.paint(ctx, lay, PAL, rect);
    if (G.MinimapPasir) G.MinimapPasir.paint(ctx, lay, PAL, rect);
    rect(ctx, c.plaza, TOWN.plaza);
    connector(ctx, c.connector);
    rect(
      ctx,
      { x0: c.mrt.x0, x1: Math.min(c.mrt.x1, lay.extent.x1), z0: c.mrt.z0, z1: c.mrt.z1 },
      TOWN.track,
    );
    c.mrt.stations.forEach((s) => rect(ctx, s.platform, TOWN.station));
    rect(ctx, c.mall, TOWN.mall);
    rect(ctx, c.library, PAL.lib);
    rect(ctx, c.shophouses, PAL.shop);
    rect(ctx, c.bazaar, TOWN.bazaar);
  }

  G.MinimapCentre = { paint };
})((window.KQ = window.KQ || {}));
