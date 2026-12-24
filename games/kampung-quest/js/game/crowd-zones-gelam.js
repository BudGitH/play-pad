/* ============================================================================
 * FILE: crowd-zones-gelam.js
 * PURPOSE: The fixed spots of the Gelam Bay crowd (G.CrowdZonesGelam.build): people at the painted walls of Lorong
 *          Warna, people at the railing looking over the water, chat circles in the street, the
 *          mosque yard, the garden and on the promenade. Shoppers and diners belong to the shops (crowd-service.js).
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
      return [].concat(railing(world), G.CrowdZonesCentre.chats(world, chatAreas()));
    },
  };
})((window.KQ = window.KQ || {}));
