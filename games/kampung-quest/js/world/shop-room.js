/* ============================================================================
 * FILE: shop-room.js
 * PURPOSE: Furnishes the shops of both cities (KQ.WorldParts.ShopRoom): `room` a shophouse one can walk into, `niche`
 *          an open souq shop, `display` a hotel street's shop window. Puts up the shelves, counter, tables and goods of
 *          the trade (shop-trades.js), their colliders and seats, the opening hours, and the counter people buy at.
 * BUSINESS CONTEXT: PLAY-033 ("fully furnished, people viewing, buying").
 * DEPENDENCIES: env-kit.js (models; drawn only from close by: near "shop"), cook.js (kitchens, KQ.Counters),
 *   store-reg.js (KQ.Stores), shop-finish.js (floor, walls, ceiling, light). The people come from game/crowd-service.js.
 * HOW TO TEST: tests/kampung-quest-shops.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const T = P.ShopTrades;
  const PI = Math.PI;
  const FLOOR = 0.12;
  /** A shophouse: the folding doors' line, the back wall and the lining of the side walls (street_set.py body()). */
  const DOOR = 2.2;
  const BACK = 6.1;
  const LINING = 0.12;
  const CEILING = 3.36;
  /** Where the counter's front edge and its middle are. */
  const COUNTER_D = 4.5;
  const COUNTER_A = 0.25;

  /**
   * The axes of a shop front at (x, z) facing `rot`: `a` runs along it (to the right seen from inside), `d` into the house.
   * put = a model at (a, d), `y` up (the `floor` if not given), turned by `turn` from facing the street; box = a collider over a0..a1, d0..d1.
   */
  function frame(B, solid, x, z, rot, floor) {
    const [s, c] = [Math.sin(rot), Math.cos(rot)];
    const at = (a, d) => ({ x: x + c * a - s * d, z: z - s * a - c * d });
    const rect = (a0, a1, d0, d1) => {
      const p = [at(a0, d0), at(a1, d1)];
      const xs = p.map((q) => q.x);
      const zs = p.map((q) => q.z);
      return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    };
    const things = []; // what stands on the floor, in the shop's own axes: the floor is darker round it
    return {
      rot,
      at,
      rect,
      things,
      dir: ([a, , d]) => ({ x: c * a - s * d, z: -s * a - c * d }),
      put(name, a, d, y, turn, o) {
        const p = at(a, d);
        const h = y === undefined ? floor || FLOOR : y;
        P.Env.put(B, name, p.x, h, p.z, rot + (turn || 0), Object.assign({ near: "shop" }, o));
      },
      box(a0, a1, d0, d1, kind) {
        const r = rect(a0, a1, d0, d1);
        solid(r.x0, r.x1, r.z0, r.z1, kind);
        if (kind !== "shop-wall") this.stands(a0, a1, d0, d1);
      },
      stands(a0, a1, d0, d1) {
        things.push({ a0: Math.min(a0, a1), a1: Math.max(a0, a1), d0, d1 });
      },
    };
  }

  /** The shutter of an opening from a0 to a1, `d` deep, up to y1; its slats face the street. */
  function shutter(F, a0, a1, d, y1) {
    const r = F.rect(a0, a1, d, d);
    const [s, c] = [Math.sin(F.rot), Math.cos(F.rot)];
    if (Math.abs(c) > 0.5) return { x0: r.x0, x1: r.x1, z: r.z0, y1, y0: FLOOR, out: Math.sign(c) };
    return { z0: r.z0, z1: r.z1, x: r.x0, y1, y0: FLOOR, out: Math.sign(s) };
  }

  /** "KEDAI KOPI" at x 108.5 becomes "kedai-kopi:109:46". */
  const idOf = (text, p) =>
    text
      .toLowerCase()
      .replace(/[^a-z]+/g, "-")
      .concat(":", Math.round(p.x), ":", Math.round(p.z));

  /** What a shopkeeper does between customers, and what the customer goes away with. */
  const KEEPER = { cook: ["stack", "wipe", "stack"], give: "bag" };

  /* ------------------------------------------------------------------------------- a shophouse ------------------------------------------------------------------------------- */

  /** The top of a tall shelf unit, and the pieces that are one (shops_set.py frame()). */
  const TOP = 2.76;
  const TALL = /^(shelf_|drawers)/;
  /** Pieces in the shop's own wood; every second unit of a kind is turned over, so neighbours differ. */
  function dress(R, name, a, d, turn, i) {
    const o = { c: { shelf: R.look.wood } };
    if (TALL.test(name) && i % 2) o.s = [-1, 1, 1];
    R.F.put(name, a, d, FLOOR + (T.SIZE[name][2] || 0), turn, o);
    const top = R.trade.top;
    if (top && TALL.test(name)) R.F.put(top[i % top.length], a, d, FLOOR + TOP, turn, o);
  }

  /** Furniture along one side wall (s = -1 left, 1 right), from the door in. */
  function side(R, s, list) {
    let d = DOOR + 0.78;
    list.forEach((name, i) => {
      const [w, deep, hang] = T.SIZE[name];
      dress(R, name, s * R.half, d + w / 2, (-s * PI) / 2, i + (s > 0 ? 1 : 0));
      const [a0, a1] = [s * (R.half - deep), s * R.half];
      R.rec.piece(name, ...edges(R.F.rect(a0, a1, d, d + w)));
      if (!hang) R.F.box(a0, a1, d, d + w, "shelf");
      if (name === "sofa") sofaSeats(R, s, d + w / 2);
      d += w + 0.08;
    });
  }
  const edges = (r) => [r.x0, r.x1, r.z0, r.z1];

  /** The two places on a sofa that stands against a side wall. */
  function sofaSeats(R, s, d) {
    [-0.3, 0.3].forEach((o) => {
      const p = R.F.at(s * (R.half - 0.42), d + o);
      seat(R, { ...p, y: FLOOR + 0.43, heading: R.F.rot - (s * PI) / 2, front: 0.29, back: 0.24 });
    });
  }
  const seat = (R, s) => (R.ctx.seatSpots = R.ctx.seatSpots || []).push({ group: R.id, ...s });

  /** What stands or hangs behind the counter, filling the back wall. */
  function backWall(R, list) {
    const [w, deep] = T.SIZE[list[0]];
    const n = Math.max(1, Math.min(4, Math.floor((2 * R.half - 0.75) / w)));
    for (let i = 0; i < n; i += 1) {
      const a = (i - (n - 1) / 2) * w;
      dress(R, list[i % list.length], a, BACK, 0, i);
      R.rec.piece(list[0], ...edges(R.F.rect(a - w / 2, a + w / 2, BACK - deep, BACK)));
    }
    if (deep > 0.2) R.F.box((-n * w) / 2, (n * w) / 2, BACK - deep, BACK, "shelf");
  }

  /** The counter people buy at, with its place in the register. Customers look at both sides, buy, look at the window. */
  function counter(R, name) {
    const c = T.COUNTER[name];
    R.F.put(name, COUNTER_A, COUNTER_D + c.depth);
    if (name === "counter_shop") R.F.put("counter_bits", COUNTER_A + 0.72, COUNTER_D + 0.14, FLOOR + c.top); // prettier-ignore
    R.F.box(COUNTER_A - 0.9, COUNTER_A + 0.9, COUNTER_D, COUNTER_D + c.depth, "till");
    R.rec.piece("counter", ...edges(R.F.rect(COUNTER_A - 0.85, COUNTER_A + 0.85, COUNTER_D, COUNTER_D + c.depth))); // prettier-ignore
    const deepest = (list) => Math.max(0, ...list.map((n) => T.SIZE[n][1]));
    const look = (s, d, list) => ({ ...R.F.at(s * (R.half - deepest(list) - 0.55), d), heading: R.F.rot + (s * PI) / 2 }); // prettier-ignore
    const looks = R.trade.salon ? [] : [look(-1, 4, R.trade.left)];
    looks.push(look(1, 3.2, R.trade.right));
    looks.push({ ...R.F.at(R.flip * 1.25, 1.1), heading: R.F.rot + PI });
    KQ.Counters.add({
      kind: "shop",
      id: R.id,
      region: "kampung",
      ...R.F.at(COUNTER_A, COUNTER_D),
      rot: R.F.rot,
      top: FLOOR + c.top,
      depth: c.depth,
      floor: FLOOR,
      store: R.id,
      uniform: R.uniform,
      looks,
      t: { ...KEEPER, at: -0.45, till: c.till },
    });
  }

  /** A cafe: the kitchen on its worktop at the back, tables with two chairs in front of it. */
  function cafe(R) {
    const c = T.COUNTER.counter_plain;
    const front = BACK - 1.72;
    const s = Math.cos(R.F.rot) > 0 ? 1 : -1;
    const ice = R.trade.counter;
    R.F.put(ice || "counter_plain", 0, front + (ice ? T.COUNTER[ice].depth : c.depth));
    R.F.box(-1.34, 1.34, front, front + c.depth, "till");
    R.rec.piece("counter", ...edges(R.F.rect(-1.3, 1.3, front, front + c.depth)));
    P.Cook.counter(R.B, R.ctx, {
      ...{ id: R.id, region: "kampung", trade: R.trade.cafe, s, store: R.id, floor: FLOOR },
      ...{ ...R.F.at(0, front), top: FLOOR + c.top, depth: c.depth, near: "shop" },
      uniform: R.uniform,
    });
    const spots = [-(R.half - 0.6), R.half - 0.6];
    if (R.half > 2.9) spots.push(-(R.half - 2));
    spots.forEach((a) => table(R, a, 3.05));
  }

  /** A marble table at (a, d) with a chair on the door side and one toward the middle of the room. */
  function table(R, a, d) {
    const p = R.F.at(a, d);
    R.F.put("kopi_table", a, d);
    R.F.box(a - 0.3, a + 0.3, d - 0.3, d + 0.3, "cafe");
    R.rec.piece("table", ...edges(R.F.rect(a - 0.35, a + 0.35, d - 0.35, d + 0.35)));
    const chair = (da, dd) => {
      const q = R.F.at(a + da, d + dd);
      const heading = Math.atan2(p.x - q.x, p.z - q.z);
      R.F.put("kopi_chair", a + da, d + dd, FLOOR, heading - R.F.rot);
      R.F.stands(a + da - 0.12, a + da + 0.12, d + dd - 0.12, d + dd + 0.12);
      const top = { ...p, top: FLOOR + 0.755, r: 0.36 };
      seat(R, { ...q, y: FLOOR + 0.46, heading, front: 0.2, back: 0.17, table: top });
    };
    chair(0, -0.62);
    chair(-Math.sign(a) * 0.62, 0);
  }

  /** The barbers behind the two chairs of a salon and the customers in them. */
  function salon(R) {
    [0, 1].forEach((i) => {
      const d = DOOR + 0.78 + 0.575 + i * 1.23;
      const heading = R.F.rot - PI / 2; // to the mirror on the left wall
      const work = { heading, role: "barber", poses: ["cut"] };
      R.rec.worker({ ...R.F.at(-R.half + 1.75, d), ...work, p: i ? 0.8 : 1 });
      const sit = { heading, poses: ["sit"], sit: true, y: FLOOR + 0.54, p: i ? 0.7 : 1 };
      R.rec.guest({ ...R.F.at(-R.half + 1, d), ...sit });
    });
  }

  /** Pictures over the cafe tables or a sofa, lanterns from the ceiling, things in the middle and out on the walk. */
  function extras(R) {
    const { wall, hang, mid, front } = R.trade;
    if (wall) {
      const y = FLOOR + 1.15;
      [-1, 1].forEach((s) => R.F.put(wall, s * R.half, 3.9, y, (-s * PI) / 2, { s: 0.9 }));
    }
    if (hang) [3.3, 4.2].forEach((d) => R.F.put("hang_lanterns", 0, d, CEILING));
    if (R.trade.table) goods(R, R.trade.table);
    if (R.trade.ladder) R.F.put("ladder", R.flip * R.half, 4.9, FLOOR, (-R.flip * PI) / 2);
    (mid || []).forEach(([name, a, d, turn]) => {
      R.F.put(name, a, d, FLOOR, turn);
      const p = R.F.rect(a - 0.4, a + 0.4, d - 0.65, d - 0.05);
      R.rec.piece(name, ...edges(p));
      R.F.box(a - 0.4, a + 0.4, d - 0.65, d - 0.05, "shelf");
    });
    if (!front) return;
    const [w, deep] = T.SIZE[front];
    const a = -R.flip * (R.half - 0.12 - w / 2);
    R.F.put(front, a, DOOR - 0.1, FLOOR);
    R.F.box(a - w / 2, a + w / 2, DOOR - 0.1 - deep, DOOR - 0.1, "shelf");
  }

  /** The table of goods in the middle of a shop, with room to walk round it. */
  function goods(R, name) {
    const [a, d] = [-R.flip * 0.12, 3.18];
    R.F.put(name, a, d, FLOOR, 0, { c: { shelf: R.look.wood } });
    R.F.box(a - 0.52, a + 0.52, d - 0.35, d + 0.35, "shelf");
    R.rec.piece(name, ...edges(R.F.rect(a - 0.52, a + 0.52, d - 0.35, d + 0.35)));
  }

  /** The lamps over a shop, and the fan of a cafe; returns them for the light of the room. */
  function lamps(R) {
    const { lamp, fan, shade } = R.look;
    const a = R.half * 0.46;
    const spots = fan ? [[-a, 3.5], [a, 3.5]] : [[-a, 3.5], [a, 3.5], [0, 4.82]]; // prettier-ignore
    if (!R.trade.hang) {
      const o = shade ? { c: { shade } } : {};
      spots.forEach(([x, d]) => R.F.put(lamp, x, d, CEILING, 0, o));
    }
    if (fan) R.F.put("fan_ceiling", 0, 3.5, CEILING);
    return spots.map(([x, d]) => ({ a: x, d, h: CEILING - 0.72, k: fan ? 1.2 : 1 }));
  }

  /** Floor, walls and ceiling (shop-finish.js), once everything stands. */
  function finish(R) {
    const { half, F, look, trade } = R;
    const box = { a0: -half, a1: half, d0: DOOR, d1: BACK, y0: FLOOR, y1: CEILING };
    const k = trade.carpet === undefined ? look.carpet : trade.carpet;
    const rug = k === undefined ? null : [0, 3.3, 2.1, 1.35, k];
    P.ShopFinish.room(
      R.B,
      { ...box, F, lamps: lamps(R), things: F.things },
      { ...look, carpet: rug },
    );
  }

  /** The walls and folding doors one cannot walk through, and the floor one walks on. */
  function shell(R, w, deep) {
    const h = w / 2;
    [-1, 1].forEach((s) => {
      R.F.box(s * (h - LINING), s * h, DOOR - 0.1, deep, "shop-wall");
      R.F.box(s * (h - 0.36), s * (h - LINING), DOOR - 0.05, DOOR + 0.64, "shelf");
    });
    R.F.box(-h, h, BACK, deep, "shop-wall");
    const f = R.F.rect(-h, h, 0, BACK);
    R.B.floors.push({ minX: f.x0, maxX: f.x1, minZ: f.z0, maxZ: f.z1, y: FLOOR });
  }

  /**
   * Furnish and finish a shophouse. o: { x, z (its arcade front), rot, w, text (its board), bg (the board's colour),
   * deep (how far its walls go back, 10 m if not given) }.
   */
  function room(B, ctx, o) {
    const trade = T.SHOPS[o.text];
    const F = frame(B, (...a) => P.CentreKit.col(ctx, ...a), o.x, o.z, o.rot);
    const id = idOf(o.text, o);
    const half = o.w / 2 - LINING;
    const door = F.at(0, DOOR);
    const rec = KQ.Stores.add({
      ...{ id, type: trade.cafe ? "cafe" : "shophouse", region: "kampung", name: o.text },
      ...{ rect: F.rect(-o.w / 2, o.w / 2, DOOR, BACK), door, hours: [8.5, 21.75] },
      shutter: shutter(F, -(half - 0.24), half - 0.24, DOOR + 0.1, 2.62),
    });
    const flip = Math.round(o.x) % 2 ? 1 : -1;
    const R = { B, ctx, F, id, sign: o.text, rec, trade, half, flip, uniform: o.bg, look: T.LOOKS[trade.look] }; // prettier-ignore
    shell(R, o.w, o.deep || 10);
    side(R, -1, trade.left);
    side(R, 1, trade.right);
    backWall(R, trade.back);
    if (trade.cafe) cafe(R);
    else counter(R, trade.counter);
    if (trade.salon) salon(R);
    extras(R);
    finish(R);
    const counterD = trade.cafe ? BACK - 1.72 : COUNTER_D;
    P.ShopSpots.room(R, { door: DOOR, back: BACK, counter: counterD, a: COUNTER_A });
  }

  /* ------------------------------------------------------------------------------- the holy cities ------------------------------------------------------------------------------- */

  /** What a souq shop sells: goods on the bench at the front, shelves along the back. */
  function souqGoods(F, u, trade) {
    const n = trade.front.length;
    trade.front.forEach((name, i) => F.put(name, u + (i - (n - 1) / 2) * 1.3, 0.82, FLOOR));
    const m = trade.back.length;
    trade.back.forEach((name, i) => {
      const k = m > 1 ? 1.28 : 1.3;
      const o = { s: [i % 2 ? -k : k, 0.92, 1], c: { shelf: T.SOUQ_LOOK.wood } };
      F.put(name, u + (i - (m - 1) / 2) * 1.32, 1.86, FLOOR, 0, o);
    });
    [-1, 1].forEach((s) => F.put("wall_goods", u + s * 1.34, 0.86, 1.3, (-s * PI) / 2));
    if (trade.hang) F.put("hang_lanterns", u, 0.5, 2.76);
    else F.put("bulb_string", u, 0.42, 2.9);
  }

  /** The plaster, beams and floor of a souq shop, lit by its bulbs. */
  function souqRoom(c, F, u) {
    const box = { a0: u - 1.34, a1: u + 1.34, d0: 0, d1: 1.88, y0: FLOOR + 0.004, y1: 2.9 };
    const lit = [-0.75, 0.75].map((a) => ({ a: u + a, d: 0.55, h: 2.55, k: 1.05 }));
    F.stands(u - 1.25, u + 1.25, 0.06, 0.82);
    F.stands(u - 1.3, u + 1.3, 1.5, 1.88);
    P.ShopFinish.room(c.B, { ...box, F, lamps: lit, things: F.things }, T.SOUQ_LOOK);
  }

  /**
   * Furnish an open souq shop in a house of the Hijaz quarter. c: the holy world's build context; o: { x, z (the house front),
   * rot, u (the shop's middle along it), text (its board), color, busy (are there customers?) }.
   */
  function niche(c, o) {
    const trade = T.SOUQ[o.text];
    const F = frame(c.B, () => undefined, o.x, o.z, o.rot);
    souqGoods(F, o.u, trade);
    souqRoom(c, F, o.u);
    if (!o.busy) return;
    const p = F.at(o.u, 0);
    const id = idOf(o.text, p);
    const rec = KQ.Stores.add({
      ...{ id, type: "niche", region: "makkah", name: o.text, hours: KQ.Stores.HOURS.long },
      ...{ rect: F.rect(o.u - 1.36, o.u + 1.36, 0, 1.9), door: F.at(o.u, 0) },
      shutter: shutter(F, o.u - 1.36, o.u + 1.36, 0.02, 2.86),
    });
    rec.piece("bench", ...edges(F.rect(o.u - 1.2, o.u + 1.2, 0.05, 0.8)));
    trade.front.forEach((name, i) =>
      rec.piece(name, ...edges(F.rect(o.u - 1.2 + i * 1.2, o.u + i * 1.2, 0.1, 0.75))),
    );
    trade.back.forEach((name) =>
      rec.piece(name, ...edges(F.rect(o.u - 1.3, o.u + 1.3, 1.5, 1.86))),
    );
    const look = (a, d) => ({ ...F.at(o.u + a, d), heading: o.rot + PI });
    KQ.Counters.add({
      ...{ kind: "shop", id, region: "haramain", ...p, rot: o.rot, top: 0.9, depth: 0.82 },
      ...{ floor: FLOOR, store: id, uniform: o.color },
      looks: [look(-0.75, -0.7), look(-0.2, -1.75)],
      t: { ...KEEPER, at: -0.5, till: 0.5 },
    });
    P.ShopSpots.niche(F, o.u, id, o.text);
  }

  /** The goods behind the glass of a hotel street's shop window (hotel_shop, its face at (x, z), facing `rot`). */
  function display(c, x, z, rot, text) {
    const F = frame(c.B, () => undefined, x, z, rot);
    T.WINDOWS[text].forEach((name, i) =>
      F.put(name, -1.9 + i * 1.125, -0.045, 0.58, 0, { s: [1.05, 0.83, 1] }),
    );
  }

  /**
   * The till of every furnished shop as a thing to act on: `add(id, x, z, label)`. A shop that sells something to eat is
   * a "cafe_<counter>", any other a "shop_<counter>" (game/shop-buy.js); "look_<counter>" is the visit
   * (game/shop-visit.js).
   */
  function tills(region, add) {
    KQ.Counters.list(region).forEach((c) => {
      const goods = KQ.Sim.Goods.sells(KQ.Stores.get(c.store).name);
      if (!goods.length) return;
      const eats = goods.some((g) => !g.keep);
      const { x, z } = P.Cook.tillSpot(c.id, 0.75);
      add((eats ? "cafe_" : "shop_") + c.id, x, z, eats ? "Order food" : "See what the shop sells");
    });
    KQ.ShopSpots.list(region).forEach((s) =>
      add("look_" + s.id, s.at.x, s.at.z, "Explore the shop"),
    );
  }

  P.ShopRoom = { room, niche, display, tills, frame };
})((window.KQ = window.KQ || {}));
