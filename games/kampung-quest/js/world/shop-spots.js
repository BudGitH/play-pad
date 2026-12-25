/* ============================================================================
 * FILE: shop-spots.js
 * PURPOSE: Where a visitor stands in a furnished shop (KQ.ShopSpots, a register by counter id): one place in front of
 *          each thing to look at, facing it, and the place where something is made. Filled while the rooms are built.
 * BUSINESS CONTEXT: PLAY-033 ("every shop has an experience"): js/game/shop-visit.js walks the hero from one to the next.
 * DEPENDENCIES: the shop's own axes and furniture (shop-room.js, shop-trades.js).
 * HOW TO TEST: tests/kampung-quest-visits.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const T = P.ShopTrades;
  const all = new Map();
  /** How far from the front of a thing one stands (m). */
  const ARM = 0.62;
  /** The height one looks at, for pieces that are not a tall shelf. */
  const LOW = { sofa: 0.55, bicycle: 0.75, case_gold: 1.05, plants_steps: 0.85, mats_stack: 0.65 };
  const SHELF = 1.4;

  /**
   * A place at (a, d) of a shop, looking at (ta, td), `y` up from its floor. Everything in world axes: { x, z, heading, look }.
   */
  function spot(F, a, d, ta, td, y) {
    const p = F.at(a, d);
    const q = F.at(ta, td);
    return {
      ...p,
      heading: Math.atan2(q.x - p.x, q.z - p.z),
      look: { x: q.x, y: y + 0.12, z: q.z },
    };
  }

  /** In front of the furniture along one side wall (s = -1 left, 1 right); `d` deep into the shop. */
  function side(R, s, d) {
    const name = (s < 0 ? R.trade.left : R.trade.right)[0];
    const deep = name ? T.SIZE[name][1] : 0;
    return spot(
      R.F,
      s * (R.half - deep - ARM),
      d,
      s * (R.half - deep * 0.6),
      d,
      LOW[name] || SHELF,
    );
  }

  /** The table of goods in the middle, or the easel of a painter. */
  function middle(R) {
    if (R.trade.table) return spot(R.F, -R.flip * 0.12, 2.4, -R.flip * 0.12, 3.18, 0.92);
    const [, a, d] = (R.trade.mid || [["", 0, 4.4]])[0];
    return spot(R.F, a * 0.7, d - 1.35, a, d - 0.4, 1.15);
  }

  /** The places of a shophouse. o: { door, back, counter (its front edge), a (its middle) } in the shop's axes. */
  function room(R, o) {
    const cafe = Boolean(R.trade.cafe);
    const { F, half, trade } = R;
    const lane = o.counter - (cafe ? 0.44 : 0.48);
    const behind = cafe ? 0.9 : -0.95;
    const wide = trade.left.length ? T.SIZE[trade.left[0]][1] : 0;
    const spots = {
      left: side(R, -1, 3.95),
      right: side(R, 1, 3.75),
      back: spot(F, behind, lane, behind * 1.15, o.back - 0.2, 1.62),
      table: middle(R),
      wall: spot(F, -(half - wide - ARM), 3.93, -half, 3.93, 1.72),
      up: spot(F, 0, o.door + 0.25, 0, 3.6, 2.55),
      till: spot(F, o.a - 0.3, lane, o.a - 0.3, o.counter + 0.3, cafe ? 1.1 : 0.98),
    };
    // before the cafe's kitchen, facing the street; elsewhere at one end of the lane before the counter, facing along it
    const end = -(half - wide - 0.55);
    const make = cafe ? spot(F, 0, lane, 0, o.door, 1) : spot(F, end, lane, half, lane, 1);
    add({ id: R.id, sign: R.sign, region: "kampung", spots, make, at: F.at(-0.5, 3.75) });
  }

  /**
   * The places before an open souq shop whose middle is `u` along the house. `screens`: what one cannot look through
   * there, though it is no collider.
   */
  function niche(F, u, id, sign) {
    const d = -0.74;
    const spots = {
      front: spot(F, u - 0.55, d, u - 0.55, 0.4, 0.8),
      back: spot(F, u + 0.2, d, u + 0.25, 1.7, 1.75),
      till: spot(F, u + 0.55, d, u + 0.55, 0.35, 0.95),
      up: spot(F, u, d, u, 0.5, 2.45),
    };
    const make = spot(F, u - 0.1, -0.95, u - 0.1, -3, 1);
    const screens = [-1, 1].flatMap((s) => [
      box(F, u + s * 1.36, -0.1, u + s * 1.68, -0.68), // a shutter, folded out into the street
      box(F, u + s * 1.36, 0, u + s * 1.56, 1.9), // the side wall
    ]);
    add({ id, sign, region: "haramain", spots, make, at: F.at(u - 0.5, -0.8), screens });
  }

  /** A box of the shop's axes in world axes: { minX, maxX, minZ, maxZ }. */
  function box(F, a0, d0, a1, d1) {
    const [p, q] = [F.at(a0, d0), F.at(a1, d1)];
    return {
      ...{ minX: Math.min(p.x, q.x), maxX: Math.max(p.x, q.x) },
      ...{ minZ: Math.min(p.z, q.z), maxZ: Math.max(p.z, q.z) },
    };
  }

  /** The mini-mart of the kampung, in the axes of its unit (corner-shops.js). */
  function mart(F) {
    const spots = {
      left: spot(F, -2.95, 7.68, -3.7, 7.68, 1.2),
      right: spot(F, 0.2, 4.95, 0.2, 5.85, 1.05),
      front: spot(F, 0.95, -1.6, 0.95, -0.6, 0.72),
    };
    const make = spot(F, -1.1, 0.95, -1.1, -2, 1);
    add({
      id: "minimart",
      sign: "MINI MART",
      region: "kampung",
      spots,
      make,
      at: F.at(-1.6, 0.45),
    });
  }

  /** Put a shop into the register. */
  function add(rec) {
    all.set(rec.id, rec);
  }

  KQ.ShopSpots = {
    get: (id) => all.get(id) || null,
    list: (region) => [...all.values()].filter((r) => r.region === region),
  };
  P.ShopSpots = { room, niche, mart, add, spot, box };
})((window.KQ = window.KQ || {}));
