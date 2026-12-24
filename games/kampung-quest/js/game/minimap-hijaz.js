/* Kampung Quest — the Hijaz quarter and the two railway stations on the radar and the full map (G.MinimapHijaz.paint):
   the street and the roundabout, the square with its fountain, the rows of houses, the souq roof, the mosque, the garden,
   the vaulted halls and the line. World units; the plan is KQ.WorldParts.HIJAZ and RAIL (layout-hijaz.js). PLAY-033. */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const C = {
    street: "#e9dcbc",
    road: "#6b7078",
    house: "#c79a6c",
    souq: "#8a5a34",
    garden: "#7fb069",
    hall: "#7f97a8",
    rail: "#4f5a63",
    fountain: "#7fb8d9",
    pot: "#d9a930",
  };

  /** The houses' rows as boxes: the fronts' line and 9 m back. */
  function rows(box, L) {
    L.rows.forEach((r) => {
      const len = r.kinds.split("").reduce((s, k) => s + L.WIDTH[k], 0);
      const back = r.at - r.face * L.DEPTH;
      const [a, b] = [Math.min(r.at, back), Math.max(r.at, back)];
      if (r.axis === "x") box(r.from, a, r.from + len, b, C.house);
      else box(a, r.from, b, r.from + len, C.house);
    });
  }

  /** One station: the hall and its line to the tunnel. */
  function station(box, r) {
    const [a, b] = [Math.min(r.at(0), r.at(24)), Math.max(r.at(0), r.at(24))];
    box(r.x0 - 5, a - 4, r.x1 + 5, b + 4, C.hall);
    box(r.stop, r.track - 1.2, r.portal, r.track + 1.2, C.rail);
  }

  /** Paint the quarter and the stations. */
  function paint(ctx, PAL, rect, disc) {
    const L = KQ.WorldParts.HIJAZ;
    const R = KQ.WorldParts.RAIL;
    const box = (x0, z0, x1, z1, c) => rect(ctx, { x0, x1, z0, z1 }, c);
    const s = L.square;
    box(L.road.from, L.road.at - 5, L.road.to, L.road.at + 5, C.road);
    box(73, 92, 87, 190, C.road);
    disc(ctx, L.circle.x, L.circle.z, L.circle.walk, C.street);
    disc(ctx, L.circle.x, L.circle.z, L.circle.r, C.road);
    disc(ctx, L.circle.x, L.circle.z, 4, C.pot);
    box(L.lane.x0 - 40, L.lane.z0, 60, L.lane.z1, C.street);
    box(s.x0, s.z0, s.x1, s.z1, C.street);
    disc(ctx, L.fountain.x, L.fountain.z, 3.7, C.fountain);
    box(L.garden.x0, L.garden.z0, L.garden.x1, L.garden.z1, C.garden);
    rows(box, L);
    box(L.souq.x0, L.souq.z0, L.souq.x0 + L.souq.bays * L.souq.bay, L.souq.z1, C.souq);
    box(L.workshop.x - 12, L.workshop.z - 12, L.workshop.x + 12, L.workshop.z, C.house);
    box(L.mosque.x - 9, L.mosque.z - 15, L.mosque.x + 9, L.mosque.z, PAL.mosque);
    box(L.bayt.x - 9.5, L.bayt.z, L.bayt.x + 9.5, L.bayt.z + 14, C.house);
    station(box, R.makkah);
    station(box, R.madinah);
  }

  G.MinimapHijaz = { paint };
})((window.KQ = window.KQ || {}));
