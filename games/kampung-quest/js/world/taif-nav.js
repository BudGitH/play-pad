/* Kampung Quest — Ta'if for the game's systems (KQ.WorldParts.TaifNav), PLAY-036: its walk graph with the places of
   interest, the stand spots, the things to act on (cable car, cards, playground), the vehicle spots and the no-drive
   zones, plus the Makkah end of the cable car. holy-nav.js calls lines() / poiIds() / interactables() for each city;
   the spots and zones join KQ.Holy's lists here. The plan is layout-taif.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Holy = KQ.Holy;
  const L = P.TAIF;
  const PI = Math.PI;
  const E = PI / 2;

  /** Places of interest: id -> [x, z, facing, how near counts (metres)]. */
  const SPOTS = {
    taif: {
      taif_station: [1043.2, -21, 0, 7],
      viewpoint: [1034, 19, -E, 8],
      rose_terraces: [1093, -55.5, PI, 8],
      rose_house: [1082, -19, PI, 6],
      flower_market: [1112.5, -25, 0, 7],
      taif_souq: [1094, 29.6, E, 10],
      miqat_stop: [1093, 60, 0, 8],
      shubra_palace: [1164, -43, PI, 6],
      palace_museum: [1164, -56, PI, 8],
      palace_garden: [1211, -50, PI, 9],
      arched_mansion: [1162, -9.5, PI, 5],
      fruit_market: [1208, -20, E, 12],
      taif_hall: [1174, 27, -E, 5],
      taif_hall_w: [1176, 34, -E, 3],
      taif_wudu: [1178, 16.5, PI, 5],
      taif_garden: [1210, 16, 0, 7],
      taif_homes: [1155, 54, 0, 7],
      taif_horses: [1189, 55, 0, 6],
      taif_camels: [1222, 55, 0, 6],
    },
    makkah: { cable_makkah: [104.8, 5.8, PI, 6] },
    madinah: {},
  };
  /** A spot as a walk point [x, z, id, facing]. */
  const poi = (city, id) => {
    const s = SPOTS[city][id];
    return [s[0], s[1], id, s[2]];
  };
  const at = (id) => poi("taif", id);
  const N = -5.25;
  const S = 5.25;

  /** The two footways of the street, the crossings and the footways of the cross street. */
  function streets() {
    const xs = [1052, 1060, 1082, 1093, 1100, 1112.5, 1125.75, 1136.25, 1147, 1162, 1170, 1174, 1188, 1210, 1232]; // prettier-ignore
    const out = [xs.map((x) => [x, N]), xs.map((x) => [x, S])];
    [1060, 1125.75, 1136.25, 1174, 1210].forEach((x) =>
      out.push([
        [x, N],
        [x, S],
      ]),
    );
    [1125.75, 1136.25].forEach((x) =>
      out.push([-84, -62, -33, N, S, 29.6, 54, 80].map((z) => [x, z])),
    );
    return out;
  }

  /** North of the street: the station, the roses, the flower market, the palace, its garden and the fruit market. */
  function north() {
    return [
      [[1052, N], [1052, -23], [1043.2, -23], at("taif_station")],
      [[1082, N], [1082, -12], at("rose_house")],
      [[1100, N], [1100, -42.4], [1093, -42.4], at("rose_terraces"), [1093, -64], [1093, -74]],
      [[1112.5, N], at("flower_market")],
      [[1162, N], at("arched_mansion")],
      [[1147, N], [1147, -33], [1164, -33], at("shubra_palace"), [1164, -50], at("palace_museum"), [1164, -62], [1164, -64.4]],
      [[1156.4, -64], [1164, -62], [1171.6, -64]],
      [[1156.4, -54], at("palace_museum"), [1171.6, -54]],
      [[1188, N], [1188, -20], [1188, -44], at("palace_garden")],
      [[1188, -20], at("fruit_market"), [1232, -20]],
    ]; // prettier-ignore
  }

  /** South of the street: the viewpoint, the souq, the miqat stop, the mosque, the garden, the homes and the yards. */
  function south() {
    return [
      [[1060, S], [1056, 12], [1046, 19], at("viewpoint")],
      [[1060, S], [1060, 27], [1065.4, 27], [1070, 29.6], at("taif_souq"), [1122, 29.6], [1125.75, 29.6]],
      [[1125.75, 54], at("taif_homes")].reverse(),
      [[1125.75, 54], [1093, 54], at("miqat_stop")],
      [[1174, S], [1170, 12], [1170, 17], [1170, 27], at("taif_hall"), at("taif_hall_w")],
      [[1170, 17], at("taif_wudu")],
      [[1210, S], at("taif_garden")],
      [[1136.25, 54], at("taif_homes"), at("taif_horses"), at("taif_camels")],
    ]; // prettier-ignore
  }

  /** The walk lines of one city, in holy-nav.js's format. */
  function lines(city) {
    if (city === "taif") return streets().concat(north(), south());
    if (city === "makkah")
      return [[[71.25, -20], [90, 4], [104.8, 8], poi("makkah", "cable_makkah")]];
    return [];
  }

  const poiIds = (city) => Object.keys(SPOTS[city]);

  /** The rides of the garden's playground. */
  function games(V) {
    const { use, poi: p } = P.Playground.ways("taif");
    return Object.keys(use).map((id) => ({
      id: "play_" + id,
      poi: p,
      pos: V(use[id].x, use[id].z),
      label: "Play",
    }));
  }

  /** The things to read and look through: the palace's showcases, the telescopes and the miqat stop. */
  function cards(V) {
    const spot = (key, x, z, poiId, label, range) => ({ id: "taif_card_" + key, poi: poiId, pos: V(x, z), label, range }); // prettier-ignore
    const museum = L.cases.map(([, x, z, key]) => {
      const sx = x < L.palace.x - 1 ? x + 1.9 : x > L.palace.x + 1 ? x - 1.9 : x;
      return spot(key, sx, x === L.palace.x ? z + 1.6 : z, "palace_museum", "Look at it", 2);
    });
    return museum.concat(
      [13, 19, 25].map((z, i) => spot("telescope" + i, 1032.4, z, "viewpoint", "Look through", 2)),
      [spot("miqat", 1093, 62, "miqat_stop", "Read about it", 2.6)],
      [spot("miqatsign", 1093, 51.8, "miqat_stop", "Read the sign", 2.4)],
    );
  }

  /** The things to act on in one city. */
  function interactables(city) {
    const V = (x, z) => new THREE.Vector3(x, 0, z);
    const cable = { id: "cable_" + city, pos: null, label: "Take the cable car", range: 3.5 };
    if (city === "makkah")
      return [Object.assign(cable, { poi: "cable_makkah", pos: V(104.8, 5.6) })];
    if (city !== "taif") return [];
    Object.assign(cable, { poi: "taif_station", pos: V(1043.2, -19.8) });
    return [cable].concat(games(V), cards(V));
  }

  /* ---- what holy-nav.js already holds: stand spots, zones and vehicles ---- */

  Object.keys(SPOTS).forEach((city) =>
    Object.keys(SPOTS[city]).forEach((id) => {
      const [x, z, yaw] = SPOTS[city][id];
      Holy.STAND[id] = { x, z, yaw };
    }),
  );

  const rect = (name, x0, z0, x1, z1) => ({ kind: "rect", name, x0, z0, x1, z1 });
  Holy.noDrive.push(
    rect("Viewpoint ledge", 1028, -26, 1054, 33),
    rect("Old souq", 1063, 13, 1122, 42),
    rect("Miqat stop", 1063, 44, 1123, 84),
    rect("Mosque and court", 1151, 11, 1185, 44),
    rect("Palace grounds", 1150, -70, 1178, -37),
    rect("Playground garden", 1185, 11, 1234, 47),
    rect("Rose terraces", 1063, -86, 1122, -42),
    rect("Cable station", 94, -44, 116, -26),
    rect("Ta'if cable station", 1028, -26, 1053, -8),
  );

  const spot = (kind, list) => list.map(([x, z, heading]) => ({ x, z, heading, kind }));
  Holy.vehicleSpots.push(
    ...spot("car", [[1072, -1.8, -E], [1108, 1.8, E], [1180, -1.8, -E], [1214, 1.8, E], [1129.4, -68, 0], [1132.6, 68, PI]]), // prettier-ignore
    ...spot("bike", [
      [1076, 5.9, E],
      [1196, -5.9, -E],
    ]),
    ...spot("moto", [[1152, 5.9, E]]),
  );

  P.TaifNav = { lines, poiIds, interactables, SPOTS };
})((window.KQ = window.KQ || {}));
