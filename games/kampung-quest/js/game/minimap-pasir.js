/* Kampung Quest — Pasir Ris on the radar and the full map (G.MinimapPasir.paint), PLAY-036: the sea with the beach and
   the jetty, the canal, the streets, the mall, the parks with their ponds and the mangroves, Downtown East. Called by
   minimap-centre.js before it draws the railway; the flats come with all blocks. World units (x east, z south). */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const C = {
    water: "#3f8fb0",
    pond: "#5fb0c9",
    sand: "#efdcae",
    park: "#8fc47a",
    mangrove: "#5b9a6a",
    path: "#e6c4a4",
    plaza: "#e2dccb",
    mall: "#4fa08e",
    hall: "#e0a34f",
    track: "#cf7a62",
    play: "#e9a8c0",
    jetty: "#b07a45",
  };

  /** A street or a path r = { axis, at, from, to } as a band of half width w. */
  function band(ctx, r, w, end) {
    const [len, wide] = [r.to - r.from + end * 2, w * 2];
    if (r.axis === "x") ctx.fillRect(r.from - end, r.at - w, len, wide);
    else ctx.fillRect(r.at - w, r.from - end, wide, len);
  }

  /** The streets: pavements, then the asphalt of all of them, then the middle lines. */
  function streets(ctx, lay, PAL) {
    const { roads } = lay.pasir;
    const { half, walk } = lay.road;
    [
      [PAL.walk, walk],
      [PAL.edge, half + 0.5],
      [PAL.road, half],
    ].forEach(([colour, w]) => {
      ctx.fillStyle = colour;
      roads.forEach((r) => band(ctx, r, w, w));
    });
    ctx.strokeStyle = PAL.dash;
    ctx.lineWidth = 0.45;
    ctx.setLineDash([2.4, 2.4]);
    ctx.beginPath();
    roads.forEach((r) => {
      if (r.axis === "x") ctx.moveTo(r.from, r.at), ctx.lineTo(r.to, r.at);
      else ctx.moveTo(r.at, r.from), ctx.lineTo(r.at, r.to);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** Water, sand and the parks. */
  function ground(ctx, S, lay, box) {
    const e = lay.extent;
    const { zone: Z, shore, edge, canal, jetty } = S;
    box({ x0: lay.gelam.quay, x1: Z.x0, z0: e.z0, z1: -lay.road.walk }, C.water);
    box({ x0: lay.gelam.quay, x1: Z.x0, z0: lay.road.walk, z1: e.z1 }, C.water);
    box({ x0: Z.x0, x1: e.x1, z0: e.z0, z1: edge.north }, C.water);
    box({ x0: Z.x0, x1: e.x1, z0: edge.north, z1: shore.north }, C.sand);
    box({ x0: Z.x0, x1: canal.x0, z0: shore.north, z1: -112 }, C.park);
    box({ x0: canal.x0, x1: canal.x1, z0: edge.north, z1: e.z1 }, C.water);
    box({ x0: jetty.x - 1.5, x1: jetty.x + 1.5, z0: jetty.z - 20, z1: jetty.z }, C.jetty);
    box(S.mangrove, C.mangrove);
    [S.pond, S.atlantis, S.stable].forEach((r) => box(r, C.park));
    ctx.fillStyle = C.pond;
    [S.pond, S.lily].forEach((r) => {
      ctx.beginPath();
      ctx.ellipse((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, (r.x1 - r.x0) / 3, (r.z1 - r.z0) / 3, 0, 0, 7);
      ctx.fill();
    }); // prettier-ignore
  }

  /** Paint the district. */
  function paint(ctx, lay, PAL, rect) {
    const S = lay.pasir;
    const box = (r, c) => rect(ctx, r, c);
    ground(ctx, S, lay, box);
    ctx.fillStyle = C.path;
    S.paths.forEach((r) => band(ctx, r, 1.5, 1.5));
    streets(ctx, lay, PAL);
    [
      [S.plaza, C.plaza],
      [S.mall, C.mall],
      [S.hawker, PAL.hawker],
      [S.sports, C.track],
      [S.east, C.hall],
      [S.water, C.pond],
      [S.resort, C.plaza],
      [S.playground, C.play],
      [S.play483.rubber, C.play],
      [S.kitchen, C.mangrove],
      [S.maze, C.hall],
    ].forEach(([r, c]) => box(r, c));
    const M = S.mosque;
    box({ x0: M.x - 9, x1: M.x + 9, z0: M.z - 15, z1: M.z }, PAL.mosque);
  }

  G.MinimapPasir = { paint };
})((window.KQ = window.KQ || {}));
