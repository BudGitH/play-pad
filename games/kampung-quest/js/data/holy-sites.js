/* ============================================================================
 * FILE: holy-sites.js
 * PURPOSE: Shared anchors for the Haramain region (Makkah, Madinah and Ta'if): where each
 *          site sits in world metres, so world, crowd, ritual and vehicle code agree.
 * BUSINESS CONTEXT: features/kampung-quest-haramain/requirements.md (the region contract).
 *   Distances are scaled down for play (the real mas'a is ~450 m; here it is 80 m).
 * DEPENDENCIES: none (data only, loads before js/sim).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const p = (x, z, r) => Object.freeze({ x, z, r: r || 4 });
  /** Region ids. "kampung" = the original Singapore neighbourhood (default). */
  KQ.REGIONS = Object.freeze(["kampung", "haramain"]);
  KQ.HOLY = Object.freeze({
    spawn: p(0, -95), // hotel forecourt south of the Haram, Makkah
    makkah: Object.freeze({
      kaaba: Object.freeze({ x: 0, z: 0, w: 10, d: 12, h: 13, blackStoneCorner: "SE" }),
      mataf: p(0, 0, 26), // open marble ring for tawaf
      maqamIbrahim: p(4, -9, 1.5),
      hijrIsmail: p(-8, 0, 5), // semicircle on the NW side
      zamzam: p(-22, -24, 3),
      safa: p(42, -40, 4),
      marwa: p(42, 40, 4),
      masaLane: Object.freeze({ x: 42, z0: -40, z1: 40, w: 10 }), // sa'i corridor
      greenLights: Object.freeze({ z0: -8, z1: 8 }), // men walk briskly between these
      gate: p(0, -55, 5), // King Abdul Aziz gate
      hairSalon: p(20, -80, 3), // tahallul (shave / trim)
      tailor: p(-50, -80, 3), // the tailor's stall on the west side street, outside the no-drive plaza
      clockTower: p(0, -130, 12),
      miqat: p(-60, -150, 5), // bus stop "Miqat (Masjid Aisyah, Tan'im)"
    }),
    /**
     * The Hajj road runs EAST of the Haram along the street z = -106 (true order Haram -> Jamarat / Mina ->
     * Muzdalifah -> Arafah, scaled for play: Mina about 210 m, Muzdalifah about 400 m, Arafah about 600 m from the
     * Haram's edge). It turns south (+z) at x = 315, so Arafah lies south-east of the Haram (north = -z, east = +x, as on the map). js/world/holy-hajj.js builds them; STAND spots are in holy-nav.js.
     */
    hajj: Object.freeze({
      road: Object.freeze({ z: -106, x0: 125, x1: 315, south: 440 }), // the east leg, then the south leg at x = 315
      jamarat: p(186, -148, 36), // the three walls, on the Makkah-side end of Mina
      mina: p(270, -106, 48), // the tent city on both sides of the road
      muzdalifah: p(315, 240, 55), // open pebbly ground on both sides of the south leg
      arafah: p(265, 380, 45), // Jabal Rahmah at its centre (the plain around it)
    }),
    /** x where Makkah's ground ends and Madinah's begins (the two cities share one scene, 70 m of hills apart). */
    citySplit: 445,
    /** x beyond which lies Ta'if (PLAY-036), the hill town east of Makkah in the mountains. */
    taifSplit: 900,
    taif: Object.freeze({
      origin: p(1120, 0, 0),
      cableStation: p(1043, -21, 6),
      viewpoint: p(1034, 19, 8),
      roseHouse: p(1082, -26, 10),
      shubra: p(1164, -58, 14),
      miqatStop: p(1093, 68, 10),
      mosque: p(1167, 27, 10),
    }),
    madinah: Object.freeze({
      origin: p(600, 0, 0),
      nabawi: Object.freeze({ x: 600, z: 0, w: 70, d: 60 }), // prayer hall footprint
      greenDome: p(612, 22, 6), // over the south-east corner (qibla side = +z here)
      rawdah: Object.freeze({ x: 606, z: 18, w: 12, d: 8 }), // green carpet zone
      mihrab: p(604, 29, 1.5),
      minbar: p(598, 27, 1.5),
      salamWall: p(612, 26, 2), // where visitors give salam (ziarah)
      umbrellas: p(600, -50, 30), // courtyard umbrellas
      quba: p(560, 120, 8),
      uhud: p(600, -220, 40),
      baqi: p(660, 10, 15),
      busStop: p(600, -90, 4),
      tailor: p(610, -101, 3), // the tailor's stall by the bus stop street
    }),
    /** Qibla in Makkah points at the Kaaba; in Madinah it is +z (south) by our layout. */
    madinahQibla: Object.freeze({ x: 0, z: 1 }),
  });
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
