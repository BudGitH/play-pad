/* ============================================================================
 * FILE: holy-fronts.js
 * PURPOSE: Street fronts for the hotels of Makkah and Madinah (KQ.WorldParts.HolyFronts): 6 m modules of a stone
 *          ground floor with shop windows, awnings and signs, and a hotel entrance in the middle, set
 *          against a block's face. The modules are Blender models (hotel_shop, hotel_lobby).
 * BUSINESS CONTEXT: PLAY-033 (a street you walk along should have doors and windows). Signs are generic trades,
 *   never a brand.
 * DEPENDENCIES: env-kit.js (models, boards), holy-city.js (the blocks behind).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const SIGNS = [
    ["PERFUMES", "Attar · Oud", 0x5a3a6a],
    ["DATES & NUTS", "Fresh today", 0x7a4a24],
    ["PRAYER GOODS", "Mats · Beads", 0x1f5f4a],
    ["JUICE BAR", "Mango · Orange", 0xb5602a],
    ["GIFTS", "Souvenirs", 0x2f5f8a],
    ["BAKERY", "Bread · Sweets", 0x8a5a2a],
    ["BOOKS", "Stories · Maps", 0x34607a],
    ["FABRICS", "Cotton · Silk", 0x8a3a4a],
  ];
  const AWNING = [0xb5482f, 0x2f7f6a, 0x2f5f9a, 0xa8762c, 0x7a3f6a];
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");

  /** One shop module with its sign, centred at (x, z), facing `rot`. */
  function shop(c, x, z, rot, k) {
    const s = SIGNS[k % SIGNS.length];
    const col = { sign: s[2], awning: AWNING[(k * 3 + 1) % AWNING.length] };
    P.Env.put(c.B, "hotel_shop", x, 0, z, rot, { c: col });
    P.ShopRoom.display(c, x, z, rot, s[0]);
    const f = 0.18; // the board lies on the sign panel's face
    const at = { x: x + Math.sin(rot) * f, y: 3.47, z: z + Math.cos(rot) * f };
    P.Env.board(
      c.B,
      Object.assign(at, { w: 4.6, h: 0.5, rot, text: s[0], bg: hex(s[2]), fg: "#fdf4dc" }),
    );
  }

  /**
   * Fronts along one face of a block: { x0, x1, z, rot } or { z0, z1, x, rot }, `seed` picks the shops. The middle module is
   * the hotel's entrance.
   */
  function along(c, o) {
    const onX = o.x0 !== undefined;
    const a = onX ? o.x0 : o.z0;
    const len = (onX ? o.x1 : o.z1) - a;
    const n = Math.floor(len / 6.4);
    const step = len / n;
    for (let i = 0; i < n; i += 1) {
      const t = a + step * (i + 0.5);
      const x = onX ? t : o.x;
      const z = onX ? o.z : t;
      if (i === Math.floor(n / 2)) P.Env.put(c.B, "hotel_lobby", x, 0, z, o.rot);
      else shop(c, x, z, o.rot, o.seed + i);
    }
  }

  P.HolyFronts = { along, shop, SIGNS };
})((window.KQ = window.KQ || {}));
