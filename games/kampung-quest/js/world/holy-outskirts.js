/* ============================================================================
 * FILE: holy-outskirts.js
 * PURPOSE: The western desert outskirts of Makkah (KQ.WorldParts.HolyOutskirts): the ground where
 *          Mina and Arafah used to be, now open desert with the camel yard, the oasis and the
 *          caravan route (those live in holy-camels.js). Adds a small Bedouin camp (three goat-hair
 *          tents round a fire ring, a well) and a few palms, so the open ground has a landmark.
 * BUSINESS CONTEXT: PLAY-018 M2 (no orphaned walls: nothing here is bigger than a tent).
 * DEPENDENCIES: holy-kit.js (solid), geo.js (rng).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  /** The camp's centre, on the old Mina ground (west of the Haram). */
  const CAMP = { x: -185, z: -40 };

  /** One low goat-hair tent: dark cloth over two poles, open on the east side. */
  function tent(c, x, z) {
    const B = c.B;
    B.aabb("dark", x - 3, 0, z - 2.2, x + 3, 0.15, z + 2.2, 0x3a3128);
    B.aabb("dark", x - 3, 1.5, z - 2.4, x + 3, 1.8, z + 2.4, 0x2d2620);
    [-2.8, 2.8].forEach((dx) => B.cyl("wood", x + dx, 0.9, z, 0.08, 1.8, 6, 0x6e5a3e));
    B.aabb("dark", x - 3, 0, z - 2.4, x + 3, 1.6, z - 2.2, 0x2d2620);
    B.aabb("dark", x - 3, 0, z + 2.2, x + 3, 1.6, z + 2.4, 0x2d2620);
    P.HolyKit.solid(c.colliders, x - 3, z - 2.4, x + 3, z + 2.4, "tent");
  }

  /** A fire ring of stones and a stone well. */
  function props(c) {
    const B = c.B;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      B.box(
        "sandstone",
        CAMP.x + Math.cos(a) * 1.2,
        0.2,
        CAMP.z + 8 + Math.sin(a) * 1.2,
        0.5,
        0.4,
        0.5,
        0xb9ad94,
      );
    }
    B.cyl("sandstone", CAMP.x + 12, 0.6, CAMP.z + 4, 1.1, 1.2, 12, 0xd8c9a6);
    P.HolyKit.solid(c.colliders, CAMP.x + 10.9, CAMP.z + 2.9, CAMP.x + 13.1, CAMP.z + 5.1, "well");
  }

  /** Build the camp. Returns { palms }. */
  function build(c) {
    tent(c, CAMP.x - 8, CAMP.z);
    tent(c, CAMP.x + 6, CAMP.z - 4);
    tent(c, CAMP.x, CAMP.z + 14);
    props(c);
    const palms = [];
    for (let i = 0; i < 5; i += 1) {
      palms.push({
        x: CAMP.x + 16 + (i % 3) * 3,
        z: CAMP.z - 2 + i * 3.5,
        s: 0.9 + (i % 2) * 0.15,
      });
    }
    return { palms };
  }

  P.HolyOutskirts = { build, CAMP };
})((window.KQ = window.KQ || {}));
