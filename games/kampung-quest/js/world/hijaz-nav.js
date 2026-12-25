/* Kampung Quest — the Hijaz quarter and the railway for the game's systems (KQ.WorldParts.HijazNav), PLAY-033: their part
   of the walk graph with the places of interest, the stand spots, the things to act on (the train, two food carts), the
   vehicle spots and the no-drive zones. holy-nav.js calls lines() / poiIds() / interactables() for each city; the spots
   and zones join KQ.Holy's lists here. The plan is layout-hijaz.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Holy = KQ.Holy;
  const L = P.HIJAZ;
  const R = P.RAIL;
  const PI = Math.PI;
  const E = PI / 2;
  const Z = L.axis;
  const C = L.circle;

  /** Places of interest: id -> [x, z, facing, how near counts (metres)]. */
  const SPOTS = {
    makkah: {
      hijaz_square: [0, 197, 0, 9],
      souq_hijaz: [39, Z, E, 9],
      zuqaq_rawashin: [-42, Z, -E, 9],
      masjid_hijaz: [0, 183.4, PI, 6],
      bayt_hijaz: [0, 227.4, 0, 5],
      kiswah_workshop: [-92, 193.6, PI, 6],
      hijaz_garden: [-88, 221, 0, 9],
      dallah_circle: [59.9, Z, E, 7],
      makkah_station: [R.makkah.cx, R.makkah.at(4), 0, 12],
    },
    madinah: { madinah_station: [R.madinah.cx, R.madinah.at(4), PI, 12] },
    taif: {},
  };
  /** A spot as a walk point [x, z, id, facing]. */
  const poi = (city, id) => {
    const s = SPOTS[city][id];
    return [s[0], s[1], id, s[2]];
  };

  /** The footway round the roundabout: eight points, the first due west. */
  function ringLine() {
    const r = C.walk - 1.4;
    const at = (deg) => [
      C.x + Math.cos(deg * (PI / 180)) * r,
      C.z + Math.sin(deg * (PI / 180)) * r,
    ];
    return [
      at(240),
      at(210),
      at(180),
      at(150),
      at(120),
      at(90),
      at(60),
      at(30),
      at(0),
      at(330),
      at(300),
    ];
  }

  /** From the old city: down the street's two footways and through the two passages, to the north street. */
  function fromOldCity(ring) {
    const north = 158.75;
    return [
      [[71.25, 76.25], [71.25, 93.75], [71.25, 145.25], [71.25, north], ring[0]],
      [[88.75, 93.75], [88.75, 145.25], [88.75, 180], ring[10]],
      [[71.25, 93.75], [88.75, 93.75]],
      [[-33, 76.25], [-33, 93.75], [-33, 145.25], [-33, north]],
      [[34, 76.25], [34, 93.75], [34, 145.25], [34, north]],
      [[71.25, north], [34, north], [15.4, north], [-15.4, north], [-33, north], [-62, north], [-100, north]],
      [[-62, north], [-62, 206]],
    ]; // prettier-ignore
  }

  /** Round the square's fountain, to the mosque, the great house, the souq, the lane, the workshop and the garden. */
  function quarter(ring) {
    const m = (id) => poi("makkah", id);
    return [
      [[15.4, 158.75], [15.4, 186], [7, 197], m("hijaz_square"), [-7, 197], [-15.4, 186], [-15.4, 158.75]],
      [[7, 197], [7, Z], [7, 216], [0, 216], [-7, 216], [-7, Z], [-7, 197]],
      [m("hijaz_square"), [0, 190], m("masjid_hijaz")],
      [[0, 216], m("bayt_hijaz")],
      [[7, Z], [15, 203.4], [26, Z], m("souq_hijaz"), [52, Z], m("dallah_circle"), ring[2]],
      [[-7, Z], [-15, 203.4], [-26, Z], m("zuqaq_rawashin"), [-62, Z], [-72, 203], [-88, 203], [-92, 199], m("kiswah_workshop")],
      [[-88, 203], [-88, 212], m("hijaz_garden"), [-88, 234], [-88, 246]],
      [[-62, Z], [-62, 234], [-44, 234], [-16.5, 234], [-16.5, 216], [-7, 216]],
      ...L.carts.map((c) => [[Math.sign(c.x) * 7, 216], [c.x, c.z - 1.15, "stall_" + c.id, 0]]),
    ]; // prettier-ignore
  }

  /** A station: in at the middle door, across the hall and out to the platform. */
  function station(r, from) {
    return [
      [...from, [r.cx, r.at(-3)], poi(r.city, r.id), [r.cx, r.at(12)], [r.cx, r.at(21)], [r.cx, r.at(26.4)]],
      [[r.x0 + 6, r.at(26.4)], [r.cx, r.at(26.4)], [r.x1 - 6, r.at(26.4)]],
    ]; // prettier-ignore
  }

  /** The walk lines of one city, in holy-nav.js's format. */
  function lines(city) {
    if (city === "madinah")
      return station(R.madinah, [[600, -169], [628, -169], [R.madinah.cx, -169]]); // prettier-ignore
    const ring = ringLine();
    return [ring].concat(fromOldCity(ring), quarter(ring), station(R.makkah, [ring[5]]));
  }

  const poiIds = (city) =>
    Object.keys(SPOTS[city]).concat(city === "makkah" ? L.carts.map((c) => "stall_" + c.id) : []);

  /** The rides of the garden's playground. */
  function games(V) {
    const { use, poi } = P.Playground.ways("hijaz");
    return Object.keys(use).map((id) => ({
      id: "play_" + id,
      poi,
      pos: V(use[id].x, use[id].z),
      label: "Play",
    }));
  }

  /** The things to act on in one city: the train at the station's desk line, and the carts. */
  function interactables(city) {
    const r = R[city];
    if (!r) return []; // Ta'if has no station and no carts
    const V = (x, z) => new THREE.Vector3(x, 0, z);
    const out = [
      { id: "rail_" + city, poi: r.id, pos: V(r.cx, r.at(20.6)), label: "Take the train to " + r.to, range: 4 }, // prettier-ignore
    ];
    if (city === "makkah") out.push(...games(V));
    if (city === "makkah")
      L.carts.forEach((c) => {
        const q = KQ.WorldParts.Cook.tillSpot(c.id, 0.6);
        out.push({ id: "counter_" + c.id, poi: "stall_" + c.id, pos: V(q.x, q.z), label: "Order food" }); // prettier-ignore
      });
    return out;
  }

  /* ---- what holy-nav.js already holds: stand spots, zones and vehicles ---- */

  Object.keys(SPOTS).forEach((city) =>
    Object.keys(SPOTS[city]).forEach((id) => {
      const [x, z, yaw] = SPOTS[city][id];
      Holy.STAND[id] = { x, z, yaw };
    }),
  );

  const rect = (name, x0, z0, x1, z1) => ({ kind: "rect", name, x0, z0, x1, z1 });
  const hall = (r) =>
    rect(
      r.name + " station",
      r.x0 - 7,
      Math.min(r.at(-8), r.edge),
      r.x1 + 7,
      Math.max(r.at(-8), r.edge),
    );
  Holy.noDrive.push(
    rect("Hijaz quarter", -122, 163, 58, 250),
    rect("Hijaz east row", 92, 139, 125, 174),
    { kind: "circle", name: "Coffee-pot island", x: C.x, z: C.z, r: C.island },
    hall(R.makkah),
    hall(R.madinah),
  );

  const spot = (kind, list) => list.map(([x, z, heading]) => ({ x, z, heading, kind }));
  Holy.vehicleSpots.push(
    ...spot("car", [[-90, 149.4, E], [-50, 154.6, -E], [20, 149.4, E], [83.4, 160, PI], [76.6, 176, 0]]), // prettier-ignore
    ...spot("bike", [
      [-70, 160.6, E],
      [48, 160.6, -E],
    ]),
    ...spot("moto", [[-104, 160.4, E]]),
  );

  P.HijazNav = { lines, poiIds, interactables, SPOTS };
})((window.KQ = window.KQ || {}));
