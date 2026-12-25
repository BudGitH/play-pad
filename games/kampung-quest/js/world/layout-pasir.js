/* Kampung Quest — the Pasir Ris plan (KQ.WorldParts.LAYOUT.pasir), PLAY-036. The fourth district, across the bay from
   Gelam Bay (x 478..892, z -262..30), laid out after the real map (OpenStreetMap, and HDB's building footprints on
   data.gov.sg): directions, order, the road net and the block numbers are the real ones, distances are about 1 : 5. The
   overlay is features/kampung-quest-towns/reference/pasir-ris-plan.png, its script is in tools/ there.
     along Jalan Raya (here Pasir Ris Drive 1), from west to east: the mall with the bus hall and the homes on its roof,
       the station with the town plaza, the hawker centre and the town park with its pond, the canal, the flats, the
       neighbourhood mosque
     block 483 with its shops and the hero's home by Drive 4, its playground on its north side
     north of Drive 3 and Drive 6: the big park with the stable, the mangroves, the maze and the playground west of the
       canal; Downtown East with the water park and the resort east of it
     all along the north: the beach, with the palms and the fishing jetty.
   One thing is not as in the real town: there the MRT line comes in from the south; here it is the game's own line from
   the west. Units: metres, north = -Z, east = +X. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const L = P.LAYOUT;
  const C = L.centre;

  /** The look of the Pasir Ris blocks (hdb-faces.js): white tiles, lilac-grey parapets, rose panels. */
  const LOOK = {
    diamond: true,
    band: "#d3d5df",
    wall: "#eeeef0",
    dado: "#c98394",
    core: "#e9eaee",
    sign: "#1f2a4d",
  };

  /** A block of flats: its real number, where it stands, floors above the void deck. */
  const flats = (num, x0, x1, z0, floors, corridor) =>
    Object.assign({ id: "block_" + num, num, x0, x1, z0, z1: z0 + 9, floors, corridor }, LOOK);

  /** Block 483, Pasir Ris Drive 4: 12 storeys of 1989 with shops under it (HDB property data). */
  const B483 = Object.assign(flats("483", 809, 835, -76, 11, "+z"), {
    home: true, // the hero's home (home.js)
    liftClear: true, // no pillar right in front of the lift (hdb.js)
    shops: [
      ["KEDAI RUNCIT", "Provision shop", "#c8553a"],
      ["KEDAI KOPI", "Kopi · Teh · Roti", "#2f7f6a"],
    ],
  });

  L.pasir = {
    zone: { x0: 478, x1: 892, z0: -262, z1: 30 },
    shore: { north: -250 }, // where the grass ends and the sand begins
    edge: { north: -262 }, // where the sand slopes into the water
    slope: 9, // how far (m) the sand runs down under the water
    canal: { x0: 645, x1: 655, foot: -246 }, // Sungei Tampines, and the z of the footbridge at its mouth
    /** Its streets beside Drive 1: the middle line `at`, and from where to where along it. */
    roads: [
      { id: "west", name: "Pasir Ris Drive 3", axis: "z", at: 484, from: -106, to: 0 },
      { id: "drive3", name: "Pasir Ris Drive 3", axis: "x", at: -106, from: 484, to: 852 },
      { id: "central", name: "Pasir Ris Central", axis: "z", at: 604, from: -106, to: 0 },
      { id: "drive6", name: "Pasir Ris Drive 6", axis: "z", at: 725, from: -106, to: 0 },
      { id: "close", name: "Pasir Ris Close", axis: "z", at: 725, from: -152, to: -106 },
      { id: "drive4", name: "Pasir Ris Drive 4", axis: "z", at: 852, from: -106, to: 0 },
    ],
    /** Zebra crossings over those streets: the street, and where along it. */
    zebras: [
      ["west", -13], ["west", -94], ["central", -13], ["central", -56], ["central", -94], ["drive6", -13], ["drive6", -94],
      ["drive4", -13], ["drive4", -60], ["drive4", -94], ["close", -121],
      ["drive3", 560], ["drive3", 632], ["drive3", 690], ["drive3", 746], ["drive3", 803.5],
    ], // prettier-ignore
    block: B483,
    homes: [
      flats("481", 779, 799, -76, 11, "+z"),
      flats("478", 775, 795, -97, 11, "-z"),
      flats("482", 806, 834, -54, 11, "+z"),
      flats("458", 808, 836, -28, 11, "-z"),
      flats("454", 764, 792, -40, 9, "+z"),
      flats("473", 739, 769, -97, 11, "+z"),
      flats("467", 735, 755, -66, 11, "-z"),
      flats("452", 735, 757, -28, 11, "+z"),
      flats("412", 688, 716, -64, 12, "+z"),
      flats("411", 662, 690, -44, 10, "-z"),
      flats("421", 684, 712, -22, 10, "+z"),
      flats("31", 660, 688, -92, 11, "-z"),
      flats("16", 516, 546, -92, 10, "-z"),
      flats("230", 864, 888, -52, 12, "+z"),
      flats("233", 864, 888, -90, 12, "-z"),
    ],
    play483: {
      rubber: { x0: 806.4, x1: 819.6, z0: -96.2, z1: -86 },
      court: { x0: 824.6, x1: 831, z0: -96.2, z1: -86 },
    },
    walk: { x0: 801.6, x1: 805.4 }, // the covered way beside block 483, up to Drive 3 and on to Downtown East
    plaza: { x0: 543.5, x1: 597, z0: -36, z1: -6 },
    mall: { x: 513, z: -24, x0: 492, x1: 534, z0: -37, z1: -11, inner: -19.5 }, // inner: the shops' side ends here
    busHall: { x0: 501, x1: 534, z0: -46, z1: -19.5, lane: { x0: 535.5, x1: 542.5 } },
    hawker: { x0: 613, x1: 640, z0: -64, z1: -46 },
    sports: { x0: 613, x1: 640, z0: -97, z1: -71 },
    pond: { x0: 612, x1: 641, z0: -41, z1: -9 },
    atlantis: { x0: 760, x1: 776, z0: -84, z1: -50 },
    mosque: { x: 875, z: -14 },
    east: { x0: 664, x1: 716, z0: -140, z1: -115, gate: 690 }, // Downtown East: an open hall
    water: { x0: 662, x1: 718, z0: -172, z1: -145 },
    resort: { x0: 662, x1: 718, z0: -200, z1: -178 },
    stable: { x0: 522, x1: 552, z0: -212, z1: -186 },
    playground: { x0: 572, x1: 602, z0: -231, z1: -206 },
    kitchen: { x0: 606, x1: 618, z0: -231, z1: -206 },
    maze: { x0: 622, x1: 638, z0: -231, z1: -206 },
    lily: { x0: 572, x1: 598, z0: -194, z1: -172 }, // the lily pond
    mangrove: { x0: 604, x1: 640, z0: -184, z1: -122 },
    jetty: { x: 690, z: -262 },
    /** The park's footpaths: axis, middle line, from, to. */
    paths: [
      { axis: "x", at: -246, from: 484, to: 884 }, // along the beach
      { axis: "x", at: -200, from: 556, to: 641 },
      { axis: "z", at: 560, from: -246, to: -112 },
      { axis: "z", at: 659, from: -246, to: -112 }, // the river walk
      { axis: "z", at: 725, from: -246, to: -157 },
      { axis: "x", at: -150, from: 560, to: 604 }, // to the boardwalk and the bird tower
      { axis: "x", at: -182, from: 537, to: 560 }, // to the ponies
      { axis: "x", at: -142.5, from: 659, to: 725 }, // between Downtown East and the water park
    ],
    crossings: [
      { axis: "x", at: 520 },
      { axis: "x", at: 560 },
      { axis: "x", at: 632 },
      { axis: "x", at: 745 },
      { axis: "x", at: 838 },
    ],
  };

  const S = L.pasir;
  L.blocks.push(S.block, ...S.homes);
  L.linkways.push({ x0: S.walk.x0, x1: S.walk.x1, z0: -99.5, z1: S.block.z1 + 2 });
  L.bounds.x1 = S.zone.x0;
  /** The whole kampung region, for the maps and the save: L.bounds and Pasir Ris. */
  L.extent = { x0: L.bounds.x0, x1: S.zone.x1, z0: S.zone.z0 - 14, z1: L.bounds.z1 };
  L.road.x1 = 890; // Drive 1 ends at the road works
  C.busStops.push(
    { id: "bus_pasir", side: "S", dir: -1, x0: 572, x1: 580, z0: 6.2, z1: 8.6 },
    { id: "bus_pasir_n", side: "N", dir: 1, x0: 572, x1: 580, z0: -8.6, z1: -6.2 },
    { id: "bus_483", side: "S", dir: -1, x0: 820, x1: 828, z0: 6.2, z1: 8.6 },
    { id: "bus_483_n", side: "N", dir: 1, x0: 820, x1: 828, z0: -8.6, z1: -6.2 },
  );
  C.crossings.push(...S.crossings);
  C.mrt.x1 = 582; // the end of the line
  C.mrt.stations.push(P.station("mrt_pasir", "PASIR RIS", 560, P.STATION_LOOK.pasir, "KAMPUNG"));

  /** Where a street joins the E-W road on side `s` (-1 north, 1 south): the x of its middle line. */
  L.mouths = (s) => [C.ns.x].concat(
    s > 0 ? [] : S.roads.filter((r) => r.axis === "z" && r.to === 0).map((r) => r.at),
  ); // prettier-ignore
})((window.KQ = window.KQ || {}));
