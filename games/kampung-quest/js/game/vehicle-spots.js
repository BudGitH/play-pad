/* ============================================================================
 * FILE: vehicle-spots.js
 * PURPOSE: Where the cars, the lorry, the bus, the motorcycles and the bicycles are parked, in each region, in
 *          which colours, and where they may not go (the no-drive zones: mosques, the mataf, the hawker centre,
 *          the flats' void decks...).
 * BUSINESS CONTEXT: AC-H6, PLAY-032 AC-6 (many colours). In the kampung the spots are chosen here (the kerbside and
 *   carpark cars, the bicycles and motorcycles by the paths); in Makkah / Madinah they come from the world code (KQ.Holy.vehicleSpots,
 *   KQ.Holy.noDrive) with the anchors in KQ.HOLY as the fallback for the zones.
 * DEPENDENCIES: KQ.VehicleColours, KQ.WorldParts.LAYOUT (the kampung plan), KQ.HOLY / KQ.Holy (optional: the
 *   Haramain data and world), KQ.Sim.Vehicle (zone shapes). Everything is read lazily and
 *   defensively: a missing module simply means no spots / no zones.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const PI = Math.PI;
  const MASJID = "Let's walk inside the masjid";
  /**
   * The look of each parked car, in the order of the spots: [body style, which of its colours] (KQ.VehicleColours:
   * "sedan" the BYD Seal, "mpv" the Toyota Alphard, "buzz" the VW ID. Buzz, "taxi" a Seal in a taxi colour with a roof sign). The kampung
   * is bright, no two parked cars the same; Makkah and Madinah keep the white, silver and black their streets are
   * known for between the colours.
   */
  const KAMPUNG_LOOKS = [
    ["sedan", 0], // sheet blue
    ["mpv", 0], // pearl white
    ["sedan", 5], // red
    ["taxi", 0], // teal
    ["sedan", 13], // lemon
    ["mpv", 8], // sky
    ["sedan", 10], // orange
    ["mpv", 12], // lavender
    ["taxi", 1], // yellow
    ["buzz", 2], // blue and white
    ["mpv", 4], // wine
    ["sedan", 14], // pink
    ["buzz", 0], // lime and white: by Block 483
    ["mpv", 2],
    ["sedan", 3],
    ["mpv", 6],
    ["buzz", 3], // orange and white
    ["taxi", 2],
    ["mpv", 10],
    ["sedan", 7],
  ];
  const HOLY_LOOKS = [
    ["sedan", 1], // white
    ["mpv", 0], // pearl white
    ["sedan", 15], // turquoise
    ["mpv", 1], // black
    ["sedan", 4], // silver
    ["taxi", 1], // yellow
    ["buzz", 11], // white
    ["sedan", 9], // sand
    ["mpv", 5], // midnight blue
    ["sedan", 5], // red
    ["mpv", 6], // champagne
    ["sedan", 0], // sheet blue
    ["sedan", 2], // black
    ["mpv", 13], // teal
    ["sedan", 11], // mint
    ["buzz", 1], // beige and white
    ["sedan", 12], // coral
  ];
  /** Bicycle colours (the kampung's, which the Haramain streets share). */
  const BIKE_COLOURS = [
    0x2f6fb0, 0xd94f4f, 0x2b2b2b, 0xf2c230, 0x3f9a5a, 0xe8e8e8, 0x8a4fbf, 0xd9773a,
  ];

  /** The region this page runs: "haramain" or "kampung" (the default). */
  function region() {
    let r = KQ.region;
    if (!r) {
      try {
        r = new URLSearchParams(location.search).get("region");
      } catch (err) {
        r = null;
      }
    }
    return r === "haramain" ? "haramain" : "kampung";
  }

  /**
   * Parked in the kampung: every car, bicycle and motorcycle the town shows. The cars stand along the E-W road and
   * in the carpark (with an empty bay beside each, so that its doors open), the bicycles and motorcycles by the
   * paths, the shops and the flats. Heading PI / 2 faces +x.
   */
  const KAMPUNG_CARS = [
    [-22, 2.66, PI / 2],
    [-17.5, 34.25, PI / 2],
    [-17.5, 29.25, PI / 2],
    [-17.5, 39.25, PI / 2],
    [-10.5, 31.75, -PI / 2],
    [-10.5, 41.75, -PI / 2],
    [60, 2.66, PI / 2],
    [-62, -2.66, -PI / 2],
    [84, -2.66, PI / 2],
    [140, 2.66, -PI / 2],
    [186, -2.66, PI / 2],
    // Pasir Ris: by Block 483, along its streets, at the mall and in front of Downtown East
    [849.3, -44, PI],
    [854.7, -30, 0],
    [854.7, -78, 0],
    [780, -103.4, PI / 2],
    [712, -103.4, PI / 2],
    [668, -108.6, -PI / 2],
    [601.3, -76, PI],
    [727.7, -48, 0],
    [486.7, -52, 0],
  ];
  const KAMPUNG_BIKES = [
    [-33, 8.4, PI / 2],
    [40, 8.6, PI / 2],
    [-31, 12, PI],
    [-29.8, 12, PI],
    [-28.6, 12, PI],
    [13.2, -8.4, PI],
    [13.2, -7.6, PI],
    [36.5, 43.2, PI / 2],
    [37.3, 43.2, PI / 2],
    [25.4, 7.6, PI / 2],
    // Pasir Ris: under Block 483's trees, at the hawker centre, the station, Downtown East and the park
    [806.9, -63.2, PI / 2],
    [806.9, -62.2, PI / 2],
    [806.9, -61.2, PI / 2],
    [642.2, -52, 0],
    [643.2, -52, 0],
    [728.4, -158.6, 0],
    [729.4, -158.6, 0],
    [680.4, -112.4, PI],
    [681.4, -112.4, PI],
    [563, -243.6, PI / 2],
  ];
  const KAMPUNG_MOTOS = [
    [-19.2, 41.3, PI / 2],
    [-19.2, 42.3, PI / 2],
    [-19.2, 43.3, PI / 2],
    [61, -7.3, PI / 2],
    [63, -7.3, PI / 2],
    [-21.5, 50.5, PI / 2],
    [830.4, -61.6, -PI / 2],
    [642.6, -58, PI / 2],
  ];

  /**
   * The delivery lorry: kerbside on the E-W road's north side, in front of the hawker centre and the minimart
   * (between the zebra crossing at x 30 and the shops), facing east. Kerbside cars and the lorry stand 2.6 m or
   * more from the road's middle so the bus (bus.js, lanes at z = +-0.25) passes them.
   */
  const KAMPUNG_LORRY = [[36.5, -2.66, PI / 2]];
  /** The bus that stands ready for the hero, in the bus park. */
  function busRows() {
    const L = KQ.WorldParts && KQ.WorldParts.LAYOUT;
    const b = L && L.centre && L.centre.busPark.bus;
    return b ? [[b.x, b.z, b.heading]] : [];
  }

  /** Where the e-bikes stand among the bicycles: [number in the list, colour]; the first of Block 483's rack. */
  const EBIKES = { 1: 1, 6: 3, 10: 0, 15: 6 };

  /** The nth bicycle: an e-bike here and there, city bicycles in their colours otherwise. */
  function bikeLook(n) {
    if (!(n in EBIKES)) return { color: BIKE_COLOURS[n % BIKE_COLOURS.length] };
    return Object.assign({ style: "mobot" }, KQ.VehicleColours.pick("bike", "mobot", EBIKES[n]));
  }

  /** The nth look of a kind of vehicle: its style and its paint (KQ.VehicleColours). */
  function lookOf(kind, looks, n) {
    if (kind === "bike") return bikeLook(n);
    if (kind === "bus") return KQ.VehicleColours.pick(kind, kind, n + 1); // the town's own bus has the first livery
    if (kind !== "car") return KQ.VehicleColours.pick(kind, kind, n);
    const [style, colour] = looks[n % looks.length];
    // the next time round the list, the next colour of the same body
    const paint = colour + Math.floor(n / looks.length);
    return Object.assign({ style }, KQ.VehicleColours.pick(kind, style, paint));
  }

  /** Rows of [x, z, heading] into kampung spots of one kind with colours / looks taken round the pool. */
  function kampungOf(kind, rows, look) {
    return rows.map((r, i) => Object.assign({ kind, x: r[0], z: r[1], heading: r[2] }, look(i)));
  }

  /** The spots of the kampung. */
  function kampungSpots() {
    const of = (kind, rows) => kampungOf(kind, rows, (i) => lookOf(kind, KAMPUNG_LOOKS, i));
    return of("car", KAMPUNG_CARS)
      .concat(of("bike", KAMPUNG_BIKES), of("moto", KAMPUNG_MOTOS))
      .concat(of("lorry", KAMPUNG_LORRY), of("bus", busRows()));
  }

  /** The look of the nth spot of a kind in Makkah and Madinah (the spot's own `style` / `color` win). */
  function holyLook(s, n) {
    return Object.assign(lookOf(s.kind, HOLY_LOOKS, n), pick(s));
  }

  /** A spot's own look overrides, if it has any. */
  function pick(s) {
    const o = {};
    if (typeof s.style === "string") o.style = s.style;
    if (Number.isFinite(s.color)) o.color = s.color;
    return o;
  }

  /** The spots the Haramain world lists ({x, z, heading, kind}), given looks; [] when it lists none. */
  function haramainSpots() {
    const list = KQ.Holy && Array.isArray(KQ.Holy.vehicleSpots) ? KQ.Holy.vehicleSpots : [];
    const count = { car: 0, bike: 0, moto: 0 };
    return list
      .filter(
        (s) =>
          s && Number.isFinite(s.x) && Number.isFinite(s.z) && /^(car|bike|moto)$/.test(s.kind),
      )
      .map(function (s) {
        const look = holyLook(s, count[s.kind]++);
        return Object.assign(
          { kind: s.kind, x: s.x, z: s.z, heading: s.heading || 0, lhd: true },
          look,
        );
      });
  }

  /** The parking spots of this page's region. */
  function spots() {
    return region() === "haramain" ? haramainSpots() : kampungSpots();
  }

  /** A rectangle zone with its friendly line. */
  function rect(r, say, grow) {
    const g = grow || 0;
    return { x0: r.x0 - g, x1: r.x1 + g, z0: r.z0 - g, z1: r.z1 + g, say };
  }

  /** The kampung places a car never drives into: the mosque compound, hawker centre, shops, library, flats, playground. */
  function kampungZones() {
    const L = KQ.WorldParts && KQ.WorldParts.LAYOUT;
    if (!L) return [];
    const zones = [rect(L.mosque, MASJID), rect(L.hawker, "Let's walk in the hawker centre")];
    zones.push(rect(L.shops, "Let's walk along the shops", 2.5));
    zones.push(rect(L.library, "Let's walk into the library"));
    zones.push(rect(L.playground, "Let's walk to the playground"));
    L.blocks.forEach((b) => zones.push(rect(b, "Let's walk under the flats", 1)));
    return zones.concat(pasirZones(L.pasir));
  }

  /** Pasir Ris: where one walks. The open sides are named here; walls and fences stop a car by themselves. */
  function pasirZones(S) {
    if (!S) return [];
    return [
      rect(S.play483, "Let's walk to the playground", 1),
      rect(S.mall, "Let's walk in the mall", 1),
      rect(S.plaza, "Let's walk on the plaza"),
      rect(S.hawker, "Let's walk in the hawker centre", 1),
      rect(S.east, "Let's walk in Downtown East", 1),
      rect(S.water, "Let's walk to the water park", 1),
      rect(S.playground, "Let's walk to the playground"),
      rect(S.maze, "Let's walk into the maze", 1),
    ];
  }

  /** Fallback Haramain zones from the anchors in KQ.HOLY: the mataf, the Masjid al-Haram's mas'a, Nabawi and its courtyard. */
  function haramainZones() {
    const H = KQ.HOLY;
    if (!H) return [];
    const zones = [];
    if (H.makkah) {
      zones.push({
        x: H.makkah.mataf.x,
        z: H.makkah.mataf.z,
        r: H.makkah.mataf.r + 4,
        say: MASJID,
      });
      const m = H.makkah.masaLane;
      zones.push({ x0: m.x - m.w, x1: m.x + m.w, z0: m.z0 - 6, z1: m.z1 + 6, say: MASJID });
    }
    if (H.madinah) {
      const n = H.madinah.nabawi;
      zones.push({ x: n.x, z: n.z, w: n.w + 8, d: n.d + 8, say: MASJID });
      zones.push({
        x: H.madinah.umbrellas.x,
        z: H.madinah.umbrellas.z,
        r: H.madinah.umbrellas.r,
        say: MASJID,
      });
    }
    return zones;
  }

  /**
   * Every no-drive zone in force, in the shapes KQ.Sim.Vehicle.normalizeZones accepts: the
   * world's own (KQ.Holy.noDrive) plus the region's built-in ones. Read afresh each call so a
   * world that builds its list late still counts.
   */
  function zones() {
    const haram = region() === "haramain";
    const own = haram && KQ.Holy && Array.isArray(KQ.Holy.noDrive) ? KQ.Holy.noDrive : [];
    const base = haram ? haramainZones() : kampungZones();
    return KQ.Sim.Vehicle.normalizeZones(own.map(named).concat(base, extra));
  }

  /** A world zone with its friendly line: its own `say`, else from its name (mosques and the mataf are the masjid). */
  function named(z) {
    if (!z || typeof z.say === "string") return z;
    const mosque = /masjid|mataf|mas'a|haram|nabawi|quba|baqi/i.test(String(z.name || ""));
    return Object.assign({}, z, { say: mosque ? MASJID : "Let's walk here" });
  }

  /** Zones added at run time (tests, future regions): the same shapes as KQ.Holy.noDrive. */
  const extra = [];
  /**
   * Register an extra no-drive zone.
   * @param {object} z zone in the same shape as KQ.Holy.noDrive entries
   * @returns {function(): void} call it to remove the zone again
   */
  function addZone(z) {
    extra.push(z);
    return () => extra.splice(extra.indexOf(z), 1);
  }

  G.VehicleSpots = { region, spots, zones, addZone, MASJID };
})((window.KQ = window.KQ || {}));
