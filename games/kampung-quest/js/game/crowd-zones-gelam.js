/* ============================================================================
 * FILE: crowd-zones-gelam.js
 * PURPOSE: The fixed spots of the Gelam Bay crowd (G.CrowdZonesGelam.build): the two stall-holders and the boatman's
 *          mate at the ticket hut, people looking into the shop windows of the heritage street and at the painted
 *          walls of Lorong Warna, people at the railing looking over the water, chat circles in the street, the
 *          mosque yard, the garden and on the promenade. Diners sit at the cafe tables (world seat spots).
 * BUSINESS CONTEXT: PLAY-033 (a district that feels lived in). No mesh here: the one instanced crowd kit draws
 *   everybody, and every spot is checked against the colliders.
 * DEPENDENCIES: crowd-zones.js (clear), crowd-zones-centre.js (chats), KQ.WorldParts.LAYOUT.gelam.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const PI = Math.PI;
  const plan = () => KQ.WorldParts.LAYOUT.gelam;

  /** One spot, dropped when something solid stands on it. */
  function put(out, world, slot) {
    if (G.CrowdZones.clear(world, slot.x, slot.z)) out.push(slot);
  }

  /** The people who work here: behind each food stall, and in the ticket hut. */
  function keepers(world) {
    const out = [];
    ["gelam_satay", "gelam_teh"].forEach((id, i) => {
      const p = world.pois["stall_" + id];
      if (!p) return;
      const s = p.facing ? 1 : -1; // the counter is on the customer's far side
      put(out, world, {
        id: "keeper:" + id,
        kind: "keeper",
        x: p.pos.x,
        z: p.pos.z - s * 2.9,
        heading: s > 0 ? 0 : PI,
        group: "keeper:gelam",
        uniform: i ? "#1f5fa8" : "#c43b2f",
        cap: true,
      });
    });
    return out;
  }

  /** People standing before the shop windows of the street and the lane, looking in. */
  function windows(world) {
    const g = plan();
    const out = [];
    const rows = [
      [g.street.z0 + 0.9, PI],
      [g.street.z1 - 0.9, 0],
      [g.lane.z1 - 0.9, 0],
    ];
    rows.forEach(([z, heading], r) => {
      const [from, to] = r === 2 ? [g.lane.x0 + 8, g.alley.x0] : [g.blocks[0][0], g.blocks[1][1]];
      for (let x = from + 2.2, i = 0; x < to - 1; x += 5.1, i += 1)
        put(out, world, {
          id: "shop:gelam:" + r + ":" + i,
          kind: "shop",
          x,
          z,
          heading,
          group: "shop:gelam:" + r + ":" + Math.floor(i / 2),
          index: i % 2,
        });
    });
    return out;
  }

  /** People leaning at the railing, looking out over the bay. */
  function railing(world) {
    const g = plan();
    const out = [];
    for (let z = -58, i = 0; z < 62; z += 4.7, i += 1) {
      if (Math.abs(z) < 9 || Math.abs(z - g.jetty.z) < 3) continue;
      put(out, world, {
        id: "shop:bay:" + i,
        kind: "shop",
        x: g.quay - 1.15,
        z,
        heading: PI / 2,
        group: "shop:bay:" + Math.floor(i / 2),
        index: i % 2,
      });
    }
    return out;
  }

  /** Where chat circles form. */
  function chatAreas() {
    const g = plan();
    const area = (name, x0, x1, z0, z1, groups) => ({ name, x0, x1, z0, z1, groups });
    return [
      area("gelamStreet", 262, 322, g.street.z0 + 4, g.street.z1 - 4, 4),
      area("gelamYard", 252, 257, 16, 44, 2),
      area("gelamLane", 260, 284, g.lane.z0 + 1, g.lane.z1 - 1, 2),
      area("gelamGarden", 300, 326, 54, 64, 2),
      area("bayNorth", 329, 339, -58, -14, 3),
      area("baySouth", 329, 336, 24, 62, 3),
      area("gelamHouse", 285, 299, -13, -8, 1),
    ];
  }

  G.CrowdZonesGelam = {
    build(world) {
      if (!plan() || !world.pois.masjid_gelam) return [];
      return [].concat(
        keepers(world),
        windows(world),
        railing(world),
        G.CrowdZonesCentre.chats(world, chatAreas()),
      );
    },
  };
})((window.KQ = window.KQ || {}));
