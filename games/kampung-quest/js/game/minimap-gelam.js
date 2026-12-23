/* Kampung Quest — Gelam Bay on the radar and the full map (G.MinimapGelam.paint): the bay with the road over it, the
   promenade and jetty, the walking street and the lane, the shophouse rows, the mosque, the heritage house, the garden.
   Called by minimap-centre.js before it draws the railway; world units (x east, z south). */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const C = {
    water: "#3f8fb0",
    quay: "#d8cfb8",
    street: "#dcc9a0",
    lane: "#e6a8b8",
    house: "#c98a82",
    heritage: "#e8c04a",
    garden: "#5b9a5a",
    jetty: "#b07a45",
    dome: "#d9a930",
  };

  /** Paint the district. */
  function paint(ctx, lay, PAL, rect) {
    const g = lay.gelam;
    const b = lay.bounds;
    const w = lay.road.walk;
    const box = (x0, z0, x1, z1, c) => rect(ctx, { x0, x1, z0, z1 }, c);
    box(g.quay, b.z0, b.x1, -w, C.water);
    box(g.quay, w, b.x1, b.z1, C.water);
    box(g.promenade.x0, b.z0, g.quay, -w, C.quay);
    box(g.promenade.x0, w, g.quay, b.z1, C.quay);
    box(222, 10, g.street.x0, 50, C.quay);
    box(g.street.x0, g.street.z0, g.street.x1, g.street.z1, C.street);
    box(g.alley.x0, w, g.alley.x1, 68, C.street);
    box(g.lane.x0, g.lane.z0, g.lane.x1, g.lane.z1, C.lane);
    box(g.garden.x0, g.garden.z0, g.garden.x1, g.garden.z1, C.garden);
    g.blocks.forEach(([x0, x1]) => {
      box(x0, g.street.z0 - 10, x1, g.street.z0, C.house);
      box(x0, g.street.z1, x1, g.street.z1 + 10, C.house);
    });
    box(g.lane.x0 + 6, g.lane.z1, g.alley.x0, g.lane.z1 + 10, C.house);
    box(g.mosque.x0, g.mosque.z0, g.mosque.x1, g.mosque.z1, PAL.mosque);
    ctx.fillStyle = C.dome;
    ctx.beginPath();
    ctx.arc(g.mosque.x + 8, g.mosque.z, 4, 0, Math.PI * 2);
    ctx.fill();
    box(g.heritage.x - 9, g.heritage.z - 6, g.heritage.x + 9, g.heritage.z + 6, C.heritage);
    box(g.jetty.x, g.jetty.z - 1.8, g.jetty.x + 12, g.jetty.z + 1.8, C.jetty);
  }

  G.MinimapGelam = { paint };
})((window.KQ = window.KQ || {}));
