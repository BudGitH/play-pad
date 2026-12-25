/* ============================================================================
 * FILE: crowd-zones-pasir.js
 * PURPOSE: The fixed spots of the Pasir Ris crowd (G.CrowdZonesPasir.build): neighbours chatting in front of the blocks,
 *          on the plaza, in the mall and at Downtown East, people looking out to sea from the jetty and the beach, bird
 *          watchers on the boardwalk, players at the arcade and on the other lanes. Stall and shop customers belong to
 *          the shops (crowd-service.js, crowd-stores.js); children on the playgrounds to crowd-play.js.
 * BUSINESS CONTEXT: PLAY-036 ("all the towns should be populated"). No mesh here: the one instanced crowd kit draws
 *   everybody, and every spot is checked against the colliders.
 * DEPENDENCIES: crowd-zones.js (clear), crowd-zones-centre.js (chats), KQ.WorldParts.LAYOUT.pasir.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const PI = Math.PI;

  /** People who stand and look or play: [group, x, z, heading]. */
  const SPOTS = [
    ["jetty", 688.4, -270, -PI / 2],
    ["jetty", 691.6, -274, PI / 2],
    ["jetty", 691.6, -275.2, PI / 2],
    ["jetty", 688.4, -280, -PI / 2],
    ["beach", 566, -254, PI],
    ["beach", 567.2, -254.3, PI],
    ["beach", 610, -254, PI],
    ["beach", 652, -254, PI],
    ["beach", 653.1, -253.8, PI],
    ["beach", 742, -252, PI],
    ["beach", 790, -252, PI],
    ["birds", 634, -151.2, PI],
    ["birds", 635, -148.8, 0],
    ["birds", 622, -150.6, PI],
    ["arcade", 712.7, -136.4, PI / 2],
    ["arcade", 713.6, -131.9, PI / 2],
    ["bowl", 702, -125.6, PI],
    ["bowl", 705.2, -125.7, PI],
    ["bowl", 706.8, -124.9, PI],
    ["pool", 672, -146.6, PI],
    ["pool", 706, -146.6, PI],
    ["pool", 707.1, -146.4, PI],
  ];

  /** Where chat circles form: [name, x0, x1, z0, z1, groups]. */
  const CHATS = [
    ["psForecourt", 812, 832, -65.5, -60, 2],
    ["psPlay483", 803, 826, -100, -80, 2],
    ["psPlaza", 546, 594, -34, -8, 12],
    ["psMall", 496, 530, -22, -13, 4],
    ["psMallFront", 500, 530, -10, -6, 1],
    ["psHawker", 614, 639, -52, -46, 2],
    ["psWalk", 780, 806, -64, -58, 1],
    ["psBlocksW", 640, 700, -66, -52, 2],
    ["psEast", 670, 710, -127, -117, 4],
    ["psEastGate", 678, 704, -113, -110.5, 1],
    ["psResort", 668, 712, -192, -182, 2],
    ["psPark", 562, 603, -205, -196, 4],
    ["psPlayPark", 566, 604, -238, -204, 4],
    ["psLily", 562, 603, -196, -152, 4],
    ["psWater", 664, 716, -147, -142, 4],
    ["psTownPark", 601, 642, -44, -8, 3],
    ["psBeach", 566, 700, -256, -249, 4],
    ["psKitchen", 604, 620, -204, -200, 1],
    ["psStable", 526, 548, -184, -180, 1],
    ["psMosque", 866, 884, -11, -7, 1],
  ];

  /** The people of SPOTS as crowd slots, those with room to stand. */
  function lookers(world) {
    return SPOTS.filter((s) => G.CrowdZones.clear(world, s[1], s[2])).map((s, i) => ({
      id: "shop:pasir:" + i,
      kind: "shop",
      x: s[1],
      z: s[2],
      heading: s[3],
      group: "shop:pasir:" + s[0],
      index: i,
      outing: true,
    }));
  }

  G.CrowdZonesPasir = {
    build(world) {
      if (!world.pois.block_483) return [];
      const areas = CHATS.map(([name, x0, x1, z0, z1, groups]) => ({
        name,
        x0,
        x1,
        z0,
        z1,
        groups,
      }));
      return lookers(world).concat(
        G.CrowdZonesCentre.chats(world, areas).map((s) => Object.assign(s, { outing: true })),
      );
    },
  };
})((window.KQ = window.KQ || {}));
