/* ============================================================================
 * FILE: cameras.mjs
 * PURPOSE: The table of cameras of shoot.mjs: where each picture is taken from and what is put in
 *          front of the camera. Places are world metres [x, y, z], as in the game's layout files.
 *          view(eye, look, fov, more): more = { near: [x, z] where the unseen hero stands to have the
 *          town built, hide: the start of scene names to leave out, exposure (the game's is 0.95),
 *          prop: [a builder of props.mjs, ...its arguments] }.
 *          The order of a sheet's keys is the order of its cells: add new ones at the end.
 * ========================================================================== */

/** Neighbours and the crowd: out of the picture. */
const NOBODY = ["npc-", "crowd", "villager"];
/** The same, keeping the neighbours who belong to the place. */
const STAFF = ["crowd", "villager"];

const view = (eye, look, fov, more) => ({ eye, look, fov, hide: NOBODY, ...more });
const staffed = (eye, look, fov, more) => view(eye, look, fov, { hide: STAFF, ...more });
const withProp = (eye, look, fov, ...prop) => view(eye, look, fov, { prop });

/** A neighbour's head and shoulders, outdoors at `at` [x, z], facing `yaw`. */
const face = (id, at, yaw) =>
  staffed([at[0], 3, at[1] + 5], [at[0], 1, at[1]], 16, {
    prop: ["portrait", id, { at, yaw, dist: 2.9, rise: 0.17 }],
  });

/** A figure: which hero, from how far round him (rad; below 0 he walks to the picture's right). */
const stand = (hero, yaw = 0.32) => ({ hero, yaw, pose: "wave", t: 1 });
const walk = (hero) => ({ hero, yaw: -0.95, pose: "walk", t: 0.25 });

/** The MRT platform of Pasir Ris with the train at the open screen doors. */
const mrt = (eye, look, fov, size) =>
  view(eye, look, fov, { prop: ["mrt", "mrt_pasir"], view: size });
/** The fast train's platform in Makkah. */
const hijaz = (eye, look, fov, size) => view(eye, look, fov, { region: "haramain", view: size });

/* --------------------------- places (a line takes some of them too) --------------------------- */

const KAMPUNG = {
  prata: staffed([15.9, 2.2, -26.0], [16.55, 1.42, -28.4], 29, { exposure: 1.4 }),
  mosque: view([-12.5, 3.6, -31], [-55, 10.5, -33.8], 40, { near: [-6, -33] }),
  cat: view([128.55, 0.55, 36.95], [127.9, 0.22, 36.03], 38, {
    prop: ["cat", [128, 36], -0.4],
    exposure: 0.6,
  }),
  recycling: view([19, 2.6, -4.3], [19, 0.75, -9.6], 34),
  minimart: staffed([45.8, 2.1, -13.5], [46.4, 1.35, -18], 40),
  library: view([55, 1.75, -45.5], [53, 1.15, -50], 45, { exposure: 2.2 }),
  playground: view([22, 2.6, 11.5], [17.6, 1.25, 15.9], 42),
  clinic: face("dr_nurul", [62.6, -18.6], 0.1),
  pony: view([60, 1.8, 38], [63.2, 0.95, 41.2], 25, { near: [60, 39] }),
  train: mrt([551, 7.6, -42.5], [560, 6.8, -50], 42),
  mall: view([128, 5, 4], [128, 6, -18], 44),
  bus: view([82, 3, 0], [91.5, 1.7, 7.9], 40),
  bazaar: view([150, 4, 31], [175, 2.3, 31], 45),
  murals: view([263.4, 2.3, 51.5], [263, 2.15, 46], 48),
  gelam: view([297, 3, 34], [299, 4.3, 21], 55),
  car: view([845.4, 1.9, -48.6], [849.2, 0.75, -44], 36),
  bike: view([41.0, 1.3, 11.2], [40, 0.55, 8.6], 29),
  moto: view([644.6, 1.35, -55.6], [642.6, 0.65, -58], 38),
  lorry: view([43, 2.6, 4], [36.5, 1.4, -2.7], 34),
  balloons: withProp([128, 2.6, 27], [128, 1.7, 34], 36, "balloons", [
    [127, 34],
    [128.3, 34.3],
    [129.2, 33.6],
    [127.8, 33],
    [128.9, 35],
    [126.6, 35],
  ]),
  trolley: withProp([130.2, 1.7, 31], [128, 0.62, 34], 30, "trolley", [128, 34], 1.1),
  beach: view([600, 3, -240], [611, 1.6, -261], 40),
  block483: view([822, 3, -38], [822, 14, -72], 60),
  slide: view([813.8, 2.4, -81], [812.0, 1.8, -91], 32),
  raft: view([718, 9, -140], [692, 5, -160], 44),
  maze: view([630, 12, -190], [630, 0, -216], 40),
  bowling: view([703.6, 2.5, -117], [703.6, 1.6, -128], 32),
  park: view([40, 2.5, 10], [40, 2.8, 24], 50),
  pond: view([54, 6, 20], [54, 0, 28], 40),
  kopitiam: staffed([30.8, 2.0, -26.2], [30.8, 1.35, -28.6], 30, { exposure: 1.4 }),
  sea: view([336, 3, 40], [372, 13, 40], 50),
  nenek: face("nenek", [38, 26], 3.14),
  atuk: face("atuk", [38, 27], 3.14),
  uncle_lim: face("uncle_lim", [34, 27], 1.57),
  kid_aisyah: face("kid_aisyah", [296, 34], 1.57),
  kid_wei: face("kid_wei", [294, 32], 1.57),
  kid_irfan: face("kid_irfan", [128, 36], 0),
  postman_dan: face("postman_dan", [128, 33], 0),
  aunty_rose: face("aunty_rose", [294, 34], 1.57),
  pakcik_ghani: face("pakcik_ghani", [160, 29], 1.57),
  cik_melati: face("cik_melati", [296, 28], 1.57),
  pakcik_rahman: face("pakcik_rahman", [600, -240], 0),
  fountain: view([128, 2.8, -10], [128, 1.7, -19], 30),
  satay: staffed([35.3, 2.3, -25.5], [35.3, 1.45, -28.5], 36, { exposure: 1.3 }),
  boat: view([345, 3.6, 21], [353, 1.8, 12], 36),
  mangrove: view([636, 6, -170], [624, 0, -150], 50),
  jetty: staffed([694, 2.8, -251], [690.3, 1.0, -259], 30),
};

const HARAMAIN = {
  camel: view([-192, 1.7, -134.8], [-195.7, 1.3, -137.7], 40),
  dates: view([-24, 2.4, -77.5], [-24, 2.1, -70], 45),
  train: view([128, 3.2, 268], [100, 2.4, 279], 45),
  station: view([80, 7, 224], [80, 6, 246], 50),
  bread: view([-13.5, 2.2, 217.5], [-13.5, 1.8, 224], 48),
  balconies: view([-44, 5, 204], [-44, 6.8, 215], 40),
  water: view([-20.4, 1.6, -22], [-22.8, 1.05, -24.6], 42),
  tower: view([-190, 45, -190], [0, 88, -130], 34, { near: [-100, -140] }),
  shuttle: withProp([149, 2.2, -94], [141.5, 1.6, -103], 45, "shuttle", [141, -102.6], 1.5708),
  pebbles: withProp([296, 2.1, 234.6], [296, 0, 237], 40, "pebbles", [296, 237]),
  watercar: view([-145, 2.0, -97.5], [-150, 0.8, -102.7], 38),
  bike: view([51.6, 1.5, -96.8], [50, 0.6, -99.6], 30),
  coffeepot: view([53, 3, 206], [66, 3.2, 206], 38),
  palms: view([537, 6, 6], [541, 6, 30], 40),
  quba: view([560, 9, 72], [560, 10, 120], 42),
  desert: view([-152, 3.2, 92], [-168, 3, 106], 36),
  guide_makkah: face("guide_makkah", [0, -90], 3.14),
  guide_madinah: face("guide_madinah", [585, -95], 0),
  pakcik_hamzah: face("pakcik_hamzah", [270, -95], 0),
  brother_yusuf: face("brother_yusuf", [-24, 206], -1.57),
  hajjah_ruqayyah: face("hajjah_ruqayyah", [50, 206], 1.57),
  uncle_idris: face("uncle_idris", [38, 206], 1.57),
  roses: view([1085, 2.2, -61.5], [1085, 0.95, -68], 30),
  cablecar: withProp([1036, 7, 1], [1030, 5.55, -16.2], 16, "cabin", [1030, 4.3, -16.2], 3.14),
  honey: view([1084, 2.0, 25.4], [1084.7, 0.75, 27.6], 30, { exposure: 1.8 }),
  horse: view([-184.6, 1.7, -145.8], [-187.5, 1.05, -150.2], 27),
  viewpoint: view([1034.8, 2.1, 16.5], [1029, 1.45, 20], 34),
};

/* ------------------------------ the groups shoot.mjs knows ------------------------------ */

const sheet = (region, file, kb, shots) => ({
  kind: "sheet",
  region,
  file,
  size: 160,
  cols: 7,
  kb,
  view: [480, 480],
  shots,
});

const line = (region, file, shots) => ({ ...sheet(region, file, 31, shots), size: 200, cols: 5 });

export const GROUPS = {
  kampung: sheet("kampung", "places-kampung.webp", 166, KAMPUNG),
  haramain: sheet("haramain", "places-haramain.webp", 97, HARAMAIN),
  "line-kampung": line("kampung", "line-kampung.webp", {
    town: view([96, 3.2, 4], [150, 4, -8], 55),
    mosque: KAMPUNG.mosque,
    beach: KAMPUNG.beach,
    playground: KAMPUNG.playground,
    block483: KAMPUNG.block483,
  }),
  "line-haramain": line("haramain", "line-haramain.webp", {
    palms: HARAMAIN.palms,
    souq: view([33, 2.8, 206], [70, 3, 206], 55),
    camel: HARAMAIN.camel,
    train: HARAMAIN.train,
    hotels: view([80, 3, -104], [10, 18, -116], 60),
  }),
  start: {
    kind: "photos",
    kb: 58,
    shots: {
      "kampung-wide": mrt([554.5, 7.05, -43.5], [566.5, 7.05, -49], 52, [1280, 720]),
      "kampung-tall": mrt([559.5, 7.05, -42.5], [568.5, 7.05, -49], 75, [720, 1280]),
      "haramain-wide": hijaz([118, 1.95, 265], [98, 1.95, 274], 55, [1280, 720]),
      "haramain-tall": hijaz([117, 2, 266], [101, 2, 274], 75, [720, 1280]),
    },
  },
  figures: {
    kind: "figures",
    view: [600, 900],
    height: 420,
    kb: 23,
    shots: {
      "stand-dani": stand("dani", -0.4),
      "stand-boy": stand("boy"),
      "stand-girl": stand("girl"),
      "stand-block": stand("block"),
      "walk-dani": walk("dani"),
      "walk-boy": walk("boy"),
      "walk-girl": walk("girl"),
      "walk-block": walk("block"),
    },
  },
};
