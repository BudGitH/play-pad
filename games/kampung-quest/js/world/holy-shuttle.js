/* ============================================================================
 * FILE: holy-shuttle.js
 * PURPOSE: The pilgrims' shuttle stops of Makkah's Hajj road (PLAY-018): where each stop is, where the hero
 *          waits, where the bus pulls in and which door he steps through. Builds the two new shelters
 *          (the Haram stop and Muzdalifah's); Mina's and Arafat's shelters come from holy-mina.js.
 * BUSINESS CONTEXT: owner request "we should be able to go into the bus, which will go to the other town":
 *   a boardable shuttle Haram -> Mina -> Muzdalifah -> Arafat and back (game/shuttle.js plays the ride).
 * HOW IT FITS: holy-makkah.js calls build(c); holy-nav.js adds one interactable `shuttle_<id>` per stop;
 *   game/shuttle.js reads STOPS for the bus pose and the doors.
 * DEPENDENCIES: holy-kit.js (solid colliders), holy-mina.js (busStop).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  /** The bus's one door, front right in a left-hand-drive country (bus frame, + = left): out from the middle, along z. */
  const DOOR_LAT = -1.25;
  const DOOR_Z = 4.47;

  /** A stop on the east leg: the bus drives east (+x), so its right door opens to the shelter on the south footway. */
  function eastStop(id, name, sx) {
    const bus = { x: sx - DOOR_Z, z: -102.4, heading: Math.PI / 2 };
    return stopOf(id, name, { x: sx, z: -96 }, { x: sx, z: -98.6, heading: 0 }, bus, {
      x: sx,
      z: -102.4 - DOOR_LAT,
    });
  }

  /** A stop on the south leg (east footway): the bus drives north (-z), so its right door opens to the east. */
  function legStop(id, name, sz, shelter) {
    const bus = { x: 318.6, z: sz + DOOR_Z, heading: Math.PI };
    return stopOf(id, name, shelter, { x: 323.4, z: sz, heading: -Math.PI / 2 }, bus, {
      x: 318.6 - DOOR_LAT,
      z: sz,
    });
  }

  /** One stop record. `stand` is where the hero waits and steps off; `door` is the bus door's threshold. */
  function stopOf(id, name, shelter, stand, bus, door) {
    return { id, name, shelter, stand, bus, door };
  }

  const STOPS = [
    eastStop("haram", "The Haram", 140),
    eastStop("mina", "Mina", 252),
    legStop("muzdalifah", "Muzdalifah", 240, { x: 326.8, z: 240 }),
    // the road ends just behind this stop: the bus has only `pull` metres to come in
    Object.assign(legStop("arafah", "Arafat", 435, { x: 327.5, z: 435 }), { pull: 8 }),
  ];

  const byId = (id) => STOPS.find((s) => s.id === id) || null;

  /** A shelter on the south leg: the roof runs along z, open to the footway on its west side (the bus side). */
  function legShelter(c, x, z) {
    const B = c.B;
    B.aabb("whitePlaster", x - 1.4, 0, z - 3, x + 1.4, 0.12, z + 3, 0xf4efe2);
    [-2.6, 2.6].forEach((dz) => B.cyl("metal", x - 1.1, 1.4, z + dz, 0.07, 2.8, 6, 0x8e959b));
    B.aabb("paint", x - 1.5, 2.8, z - 3.2, x + 1.5, 3, z + 3.2, 0x1f7a4d);
    P.HolyKit.bench(B, x + 0.7, z - 2.2, x + 1.3, z + 2.2, 0.55, 0.12);
  }

  /** Build the shelters that are not part of another site (the Haram stop and Muzdalifah's). */
  function build(c) {
    P.HolyMina.busStop(c, 140, -96);
    legShelter(c, STOPS[2].shelter.x, STOPS[2].shelter.z);
  }

  P.HolyShuttle = { STOPS, byId, build, DOOR_LAT, DOOR_Z };
})((window.KQ = window.KQ || {}));
