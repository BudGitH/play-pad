/* ============================================================================
 * FILE: holy-makkah.js
 * PURPOSE: Makkah outside the Haram (KQ.WorldParts.HolyMakkah): the photo desert sand, streets
 *          (holy-ground.js), the gate plaza and hotel forecourt, the clock-tower hotel and the
 *          hotel skyline, the filled city blocks and backdrop skyline (holy-city.js), palms, the
 *          miqat bus stop, the Hajj road east (holy-hajj.js / holy-mina.js / holy-arafah.js: Jamarat,
 *          Mina, Muzdalifah, Arafah), the western desert outskirts (holy-outskirts.js), camel yard
 *          (holy-camels.js), desert scrub and the hills.
 * BUSINESS CONTEXT: AC-H1 (scenery), AC-H4 (Hajj highlights places). Simplified, play-scale.
 * DEPENDENCIES: holy-kit.js, geo.js (Batch, instanced), KQ.HOLY anchors.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  /** The box round Makkah's play area (an L: the old city, the east strip, the south leg; see holy-hajj.js). */
  const BOUNDS = { x0: -310, x1: 410, z0: -225, z1: 450 };
  /** Streets: centre line, width, extent. axis "x" runs east-west at z = at. */
  const ROADS = [
    { axis: "x", at: -106, from: -310, to: 125, w: 12 },
    { axis: "x", at: -175, from: -130, to: 125, w: 12 },
    { axis: "x", at: 85, from: -130, to: 125, w: 14 },
    { axis: "x", at: 10, from: -310, to: -85, w: 12 },
    { axis: "z", at: -60, from: -215, to: -106, w: 12 },
    { axis: "z", at: 80, from: -215, to: 190, w: 14 }, // on to the Hijaz quarter's roundabout
    { axis: "z", at: -85, from: -106, to: 85, w: 12 },
    { axis: "z", at: -120, from: -106, to: 10, w: 10 },
    { axis: "x", at: -106, from: 125, to: 321, w: 12 }, // the Hajj road, east (Jamarat, Mina)
    { axis: "z", at: 315, from: -106, to: 440, w: 12 }, // ... and south (Muzdalifah, Arafah)
  ];

  /** One street (see holy-ground.js); kept here because Madinah builds its streets through it. */
  function road(c, r) {
    P.HolyGround.road(c, r);
  }

  /** The sand under everything, the zebra crossings on the main street and the paved plazas. */
  function ground(c) {
    const B = c.B;
    P.HolyGround.sand(c, { x0: -560, z0: -700, x1: 470, z1: 640 });
    [0, -60, 71.25, -77.25].forEach((t) => P.HolyGround.zebra(c, ROADS[0], t));
    [-30, 34, 71.25].forEach((t) => P.HolyGround.zebra(c, ROADS[2], t)); // the ways to the Hijaz quarter
    B.aabb("marble", -34, 0, -96.5, 34, 0.1, -58, 0xe6e0d0);
    B.aabb("marble", -8, 0, -116, 8, 0.08, -96, 0xf4efe2);
    B.aabb("tiles", -34, 0.1, -96.5, 34, 0.12, -95.9, 0xb8aa84);
    B.aabb("tiles", -34, 0.1, -58.6, 34, 0.12, -58, 0xb8aa84);
  }

  /** The clock-tower hotel: a podium with shop fronts, a ribbed shaft, the modelled crown with its four dials. */
  function clockTower(c) {
    const B = c.B;
    const t = KQ.HOLY.makkah.clockTower;
    towerWalls(B, t);
    towerTrim(B, t);
    P.Env.put(B, "clock_crown", t.x, 102.2, t.z, 0);
    const dial = new THREE.CircleGeometry(8.6, 48);
    [
      [0, 13.6, 0],
      [0, -13.6, Math.PI],
      [13.6, 0, Math.PI / 2],
      [-13.6, 0, -Math.PI / 2],
    ].forEach((f) =>
      B.geo("clock", dial, P.compose(t.x + f[0], 113, t.z + f[1], f[2], 1, 1, 1), 0xffffff),
    );
    const base = { x0: t.x - 17, z0: t.z - 15, x1: t.x + 17, z1: t.z + 15 };
    P.HolyCity.solidWalls(c, base, [0]);
    P.HolyFronts.along(c, { x0: t.x - 17, x1: t.x + 17, z: t.z + 15, rot: 0, seed: 3 });
  }

  /** The clock tower's walls: a hotel block on an arcade, the slim tower rising from it. */
  function towerWalls(B, t) {
    const F = P.Facade;
    const r = P.rng(606);
    const s = F.skins();
    const { I } = P.HolyCity;
    const base = { x0: t.x - 17, z0: t.z - 15, x1: t.x + 17, z1: t.z + 15 };
    const slim = { x0: t.x - 11, z0: t.z - 11, x1: t.x + 11, z1: t.z + 11 };
    const look = { style: "stoneHotel", seed: 604, fronts: [0] };
    for (let side = 0; side < 4; side += 1) {
      P.HolyWalls.street(F.wall(s, base, side), 43.2, look, r);
      P.HolyWalls.tower(F.wall(s, slim, side), 43.2, 100.8, look, r);
    }
    F.roof(s, base, 43.2, 1.1, 0.8, I);
    F.commit(B, s, [0xf3ead6, 0xfbf5e6, 0x5a5148, 0x1f5f4a, 0x4f2f1c, 0xcfc3aa], base);
    B.aabb("cladding", t.x - 11, 100.8, t.z - 11, t.x + 11, 103, t.z + 11, 0xf6efe0);
  }

  /** Stone piers up the tower's corners and faces, and string courses, so the tall walls are not flat. */
  function towerTrim(B, t) {
    const pier = (x, z, w, d, y0, y1) =>
      B.aabb("plaster", t.x + x - w, y0, t.z + z - d, t.x + x + w, y1, t.z + z + d, 0xf7efdc);
    [-1, 1].forEach((a) => {
      [-1, 1].forEach((b) => {
        pier(a * 17, b * 15, 0.7, 0.7, 7.2, 45);
        pier(a * 11, b * 11, 0.9, 0.9, 43, 102);
      });
      [-3.6, 3.6].forEach((q) => {
        pier(q, a * 11.1, 0.35, 0.35, 43.2, 102);
        pier(a * 11.1, q, 0.35, 0.35, 43.2, 102);
      });
    });
    [43.2, 61, 79, 97].forEach((y) => {
      const w = y < 50 ? [17.8, 15.8] : [11.7, 11.7];
      B.aabb("plaster", t.x - w[0], y, t.z - w[1], t.x + w[0], y + 0.9, t.z + w[1], 0xeadfc4);
    });
  }

  /** Hotel blocks: [x0, z0, x1, z1, height]; each becomes a podium plus a slimmer tower. */
  const HOTELS = [
    [-122, -160, -72, -118, 70],
    [-48, -150, -22, -118, 56],
    [22, -150, 68, -118, 84],
    [92, -160, 124, -118, 64],
    [-120, -214, -70, -188, 92],
    [-46, -214, 20, -188, 76],
    [40, -214, 116, -188, 98],
    [-72, 100, -34, 140, 80],
    [-26, 100, 30, 134, 110],
    [38, 102, 70, 132, 74],
    [-124, 26, -96, 74, 60],
    [96, -70, 124, -20, 66],
    [96, 14, 124, 72, 78],
  ];

  /** The sides of the listed blocks that carry the modelled street fronts (0 south, 2 north, 3 west). */
  const FRONTS = { 1: [0], 2: [0], 7: [2], 8: [2], 9: [2], 11: [3], 12: [3] };

  /** The hotel skyline: every listed block becomes a podium and a tower (glass and stone alternate). */
  function hotels(c, free) {
    HOTELS.forEach((h, i) => {
      P.HolyCity.block(c, {
        x0: h[0],
        z0: h[1],
        x1: h[2],
        z1: h[3],
        h: P.HolyCity.floors(h[4]),
        style: i % 3 === 1 ? "stoneHotel" : "hotel",
        seed: 100 + i * 9,
        fronts: FRONTS[i],
        solid: true,
      });
      free.addBuilt(h[0] - 3, h[1] - 3, h[2] + 3, h[3] + 3);
    });
    // street fronts on the sides the player walks past: the plaza row and the two blocks east of the Haram
    [HOTELS[1], HOTELS[2]].forEach((h, i) =>
      P.HolyFronts.along(c, { x0: h[0], x1: h[2], z: h[3], rot: 0, seed: 11 + i }),
    );
    [HOTELS[11], HOTELS[12]].forEach((h, i) =>
      P.HolyFronts.along(c, { z0: h[1], z1: h[3], x: h[0], rot: -Math.PI / 2, seed: 21 + i }),
    );
    [HOTELS[7], HOTELS[8], HOTELS[9]].forEach((h, i) =>
      P.HolyFronts.along(c, { x0: h[0], x1: h[2], z: h[1], rot: Math.PI, seed: 31 + i }),
    );
  }

  /** Palm spots: rows in the plaza and forecourt, along the main streets. */
  function palmSpots() {
    const out = [];
    for (let x = -30; x <= 30; x += 10) {
      [-92, -62].forEach(
        (z) => x !== 0 && x !== 20 && out.push({ x, z, s: 0.9 + ((x * 7) % 5) / 25 }),
      );
    }
    for (let x = -100; x <= 120; x += 22) {
      out.push({ x, z: -117.5, s: 1.1 });
      if (Math.abs(x) > 40) out.push({ x, z: -94.5, s: 1 });
    }
    for (let z = -100; z <= 120; z += 24) out.push({ x: 92, z, s: 1 }, { x: 68, z, s: 1.05 });
    return out.filter((p) => Math.abs(p.x) > 1 || p.z > -60 || p.z < -118);
  }

  /** The miqat bus stop (Masjid Aisha, Tan'im): a shelter, a bench, a sign board and a parked bus. */
  function busStop(c) {
    const B = c.B;
    const m = KQ.HOLY.makkah.miqat;
    B.aabb("whitePlaster", m.x - 1.9, 0, m.z - 1, m.x + 4.9, 0.12, m.z + 1.4, 0xf4efe2);
    P.Env.put(B, "shuttle_stop", m.x + 1.5, 0.12, m.z, Math.PI);
    K().bench(B, m.x - 1.4, m.z + 0.4, m.x + 2.2, m.z + 0.94, 0.55, 0.12);
    B.aabb("whitePlaster", m.x - 5.2, 0.4, m.z - 5.8, m.x - 2.2, 3.4, m.z + 5.2, 0xf6f4ee);
    B.aabb("paint", m.x - 5.25, 1.3, m.z - 5.8, m.x - 2.15, 1.8, m.z + 5.2, 0x1f7a4d);
    B.aabb("glass", m.x - 5.3, 1.9, m.z - 5.4, m.x - 2.1, 3, m.z + 4.8, 0xffffff);
    [-3.5, 3.5].forEach((dz) => B.cyl("dark", m.x - 3.7, 0.4, m.z + dz, 0.5, 0.8, 10, 0x222226));
    K().solid(c.colliders, m.x - 5.4, m.z - 5.9, m.x - 2, m.z + 5.3, "bus");
    K().solid(c.colliders, m.x - 1.9, m.z + 0.4, m.x + 4.9, m.z + 1.2, "bench"); // and the shelter's back
  }

  /** The hair salon kiosk on the plaza (tahallul: shave or trim after Umrah), now hollow with two chairs (souq.js). */
  function salon(c) {
    P.Souq.salon(c, KQ.HOLY.makkah.hairSalon);
  }

  /** The souq kiosks on the plaza's south edge, either side of the gate spine (each sells one thing). */
  function souq(c) {
    [
      ["attar", -32],
      ["dates", -24],
      ["mats", -16],
      ["books", -8],
      ["zamzam", 8],
      ["clothes", 16],
      ["gold", 24],
    ].forEach((k) =>
      P.Souq.kiosk(c, {
        id: "souq_makkah_" + k[0],
        type: k[0],
        city: "makkah",
        x: k[1],
        z: -69.5,
        face: -1,
      }),
    );
  }

  /** The tailor's stall (KQ.HOLY.makkah.tailor): clothes to choose from, outside the no-drive plaza. */
  function tailor(c) {
    const t = KQ.HOLY.makkah.tailor;
    const s = { x: t.x, z: t.z, face: 1 };
    P.Tailor.build(c.B, c, s, { title: "TAILOR", sub: "Thobes · Kufis · Clothes" }, "makkah");
  }

  /** The lift of the hero's home (centre x, door plane z, doors face north, opening, cavity depth). */
  const HOME = {
    x: -99,
    face: 101.6,
    s: -1,
    y: 0.06,
    half: 0.87,
    depth: 1.95,
    top: 2.5,
    name: "AL-NOOR",
    floors: 9,
    color: 0x9a7b4a,
    wall: ["whitePlaster", 0xf1e8d4],
  };

  /** The two gold posts at the door of the home's lobby. */
  function lobbyPosts(c, cx) {
    [-3.2, 3.2].forEach((dx) => {
      c.B.cyl("gold", cx + dx, 0.5, 98.6, 0.18, 1, 8, 0xd9b04a);
      P.HolyKit.solid(c.colliders, cx + dx - 0.2, 98.4, cx + dx + 0.2, 98.8, "post");
    });
  }

  /**
   * The hero's home: Al-Noor Residence, a mid-rise apartment block south-west of the Haram strip,
   * off every street and plaza. A lobby alcove opens north onto the footway; its lift core stands at the
   * back with a real cavity (the hero walks in), and the flats rise behind it. The lift doors are made
   * by HomeStreet (`HOME`), the rest is static scenery here.
   */
  function homeBlock(c, free) {
    const B = c.B;
    const cx = HOME.x;
    const z0 = HOME.face;
    const w = HOME.half;
    const z1 = z0 + 2.4;
    B.aabb("marble", cx - 4.2, 0, 97.8, cx + 4.2, 0.06, z1, 0xe8dfc8);
    B.aabb("whitePlaster", cx - 1.9, 0.06, z0, cx - w, 3.6, z1, 0xf1e8d4);
    B.aabb("whitePlaster", cx + w, 0.06, z0, cx + 1.9, 3.6, z1, 0xf1e8d4);
    B.aabb("whitePlaster", cx - w, 0.06, z0 + HOME.depth, cx + w, 3.6, z1, 0xf1e8d4);
    B.aabb("whitePlaster", cx - w, HOME.top, z0, cx + w, 3.6, z0 + HOME.depth, 0xf1e8d4);
    P.HomeStreet.shaft(B, HOME);
    B.aabb("gold", cx - 1.95, 3.3, z0 - 0.05, cx + 1.95, 3.45, z0 + 0.05, 0xd9b04a);
    [-4.2, 4.0].forEach((dx) =>
      B.aabb("cladding", cx + dx, 0.06, 97.8, cx + dx + 0.2, 3.6, z0, 0xe8dcc4),
    );
    B.aabb("cladding", cx - 4.2, 3.6, 97.8, cx + 4.2, 3.9, z1, 0xdcccaa);
    B.aabb("gold", cx - 4.2, 3.9, 97.8, cx + 4.2, 4.0, z1, 0xd9b04a);
    const K = P.HolyKit;
    lobbyPosts(c, cx);
    K.solid(c.colliders, cx - 1.9, z0, cx + 1.9, z1, "shop-wall");
    K.solid(c.colliders, cx - 4.2, 97.8, cx - 4.0, z0, "shop-wall");
    K.solid(c.colliders, cx + 4.0, 97.8, cx + 4.2, z0, "shop-wall");
    P.HolyCity.block(c, {
      x0: cx - 9,
      z0: z1,
      x1: cx + 9,
      z1: z1 + 14,
      h: 27,
      style: "apartment",
      seed: 777,
      solid: true,
      flush: [2], // the lobby stands against the north face; the arcade either side of it has its own boxes
    });
    [-9, 1.9].forEach((dx) =>
      K.solid(c.colliders, cx + dx, z1 - 0.6, cx + dx + 7.1, z1, "shop-wall"),
    );
    free.addBuilt(cx - 12, 96, cx + 12, z1 + 17);
  }

  /** The inner city (west and around the Haram, out to x = 215) and the backdrop ring of taller blocks outside the play area. */
  function cityFill(c, free) {
    const cfg = {
      seed: 311,
      cell: [34, 30],
      density: 0.95,
      origin: [0, 0],
      hBase: 105,
      hFall: 0.2,
      hMax: 100,
      solid: true,
      pads: true,
    };
    const west = { x0: -310, z0: -225, x1: 125, z1: 135 };
    const east = { x0: 125, z0: -225, x1: 215, z1: 150 }; // the first blocks along the Hajj road
    const inner =
      P.HolyCity.fill(c, cfg, free, west) +
      P.HolyCity.fill(c, Object.assign({}, cfg, { seed: 313 }), free, east);
    const ring = Object.assign({}, cfg, {
      seed: 312,
      solid: false,
      pads: false,
      density: 0.95,
      cell: [48, 44],
      hBase: 125,
    });
    const inEllipse = (x, z) => ((x + 70) / 310) ** 2 + ((z + 55) / 215) ** 2 < 1;
    const back = P.HolyCity.fill(
      c,
      ring,
      free,
      { x0: -380, z0: -280, x1: 260, z1: 190 },
      (x, z) => !P.HolyHajj.playable(x, z) && inEllipse(x, z),
    );
    P.HolyCity.stats = { inner, back };
    return { inner, back };
  }

  /** The camel and horse rides (AC-P5, AC-P6), and boxes for the stable's stall dividers (drawn by stables.js). */
  function stables(c, free) {
    if (!P.Stables) return;
    P.Stables.makkah.build(c, free);
    for (let x = -191; x <= -174; x += 4.25)
      K().solid(c.colliders, x - 0.06, -157.7, x + 0.06, -154.1, "stable");
  }

  /** Build all of Makkah outside the Haram, in steps. Returns what the world needs (palms, hills, lot test). */
  function* build(c) {
    const hills = [];
    const free = P.HolyLots.make("makkah");
    ground(c);
    ROADS.forEach((r) => road(c, r));
    clockTower(c);
    hotels(c, free);
    yield;
    busStop(c);
    homeBlock(c, free);
    salon(c);
    tailor(c);
    souq(c);
    const mina = P.HolyMina.build(c);
    const araf = P.HolyArafah.build(c, hills);
    P.HolyHajj.promenade(c);
    P.HolyHajj.hillRing().forEach((h) => hills.push(h));
    yield;
    const outskirts = P.HolyOutskirts.build(c);
    P.HolyShuttle.build(c);
    yield;
    const quarter = P.HolyHijaz.build(c, free);
    yield;
    P.HolyRail.station(c, P.RAIL.makkah);
    P.HolyRail.desert(c);
    P.HolyWater.basins(c);
    P.HolyCamels.yard(c);
    P.HolyCamels.AREAS.forEach((a) => free.addBuilt(a[0], a[1], a[2], a[3]));
    stables(c, free);
    yield;
    cityFill(c, free);
    for (let x = -100; x <= 110; x += 30) K().lamp(c.B, c, x, -96, 8);
    return {
      palms: palmSpots().concat(oasisPalms(), araf.palms, outskirts.palms, quarter.palms),
      hills,
      free,
      tents: mina.tents.concat(araf.tents),
      pebbles: araf.pebbles,
    };
  }

  /** A ring of date palms round the oasis pond (the camels rest in their shade). */
  function oasisPalms() {
    const o = P.HolyCamels.OASIS;
    const out = [];
    for (let i = 0; i < 11; i += 1) {
      const a = (i / 11) * Math.PI * 2 + 0.3;
      const r = 10.5 + (i % 3) * 1.8;
      out.push({ x: o.x + Math.cos(a) * r, z: o.z + Math.sin(a) * r, s: 0.9 + (i % 4) * 0.1 });
    }
    return out;
  }

  P.HolyMakkah = { build, HOME, BOUNDS, ROADS, HOTELS, road };
})((window.KQ = window.KQ || {}));
