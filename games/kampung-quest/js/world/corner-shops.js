/* ============================================================================
 * FILE: corner-shops.js
 * PURPOSE: The insides of the kampung's shop row (KQ.WorldParts.CornerShops): the mini-mart (shelving, fridges, the
 *          till, rice, fruit out on the five-foot way) and the barber (three places at the mirrors, the waiting bench).
 *          `unit` gives a unit its axes, its place in the register of stores and its finishes; the clinic next door
 *          (clinic.js) uses it too.
 * BUSINESS CONTEXT: PLAY-033 ("the shops should be fully furnished", "the inside of the shophouses, please improve it").
 *   Generic goods, no brands; every shop keeps its doorway and its lanes clear.
 * DEPENDENCIES: shop-room.js (axes), shop-finish.js (floor, walls, light), env-data-corner.js / -clinic.js (models),
 *   store-reg.js, shop-spots.js. HOW TO TEST: tests/kampung-quest-stores.spec.mjs, tests/kampung-quest-shops.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const PI = Math.PI;
  const FLOOR = 0.14;
  const CEILING = 3.32;
  /** The finishes stand this far off the shell's walls (its plaster is 0.15 thick), so the two never flicker. */
  const LINING = 0.17;

  /* ------------------------------------------------------------------------------- a unit of the row ------------------------------------------------------------------------------- */

  /**
   * Unit `u` of the row `S`: its axes F (a across from its middle, d in from its open front), its half width, its depth and
   * its record in KQ.Stores. o: { id, type, name, door (a), hours }.
   */
  function unit(B, ctx, u, S, o) {
    const zf = S.z1 - S.arcade;
    const mid = (u.x0 + u.x1) / 2;
    const F = P.ShopRoom.frame(B, (...a) => P.collide(ctx.colliders, ...a), mid, zf, 0, FLOOR);
    const rec = KQ.Stores.add({
      ...{
        id: o.id,
        type: o.type,
        region: "kampung",
        name: o.name,
        hours: o.hours || KQ.Stores.HOURS.day,
      },
      rect: { x0: u.x0, x1: u.x1, z0: S.z0, z1: zf },
      door: F.at(o.door, 0),
      shutter: { x0: u.x0 + LINING, x1: u.x1 - LINING, z: zf + 0.02, y1: S.h - 0.5 },
    });
    const half = (u.x1 - u.x0) / 2 - LINING;
    return { B, ctx, u, F, rec, half, deep: zf - S.z0 - 0.32, lamps: [] };
  }

  /** A piece of furniture w wide and l deep that stands at (a, d) with its front to `turn`; it is solid and in the register. */
  function stand(R, name, a, d, turn, [w, l], o) {
    const side = Math.abs(Math.sin(turn || 0)) > 0.5;
    const out = Math.cos(turn || 0) > 0 ? -1 : 1; // toward the street, or away from it
    const box = side
      ? [turn > 0 ? a : a - l, turn > 0 ? a + l : a, d - w / 2, d + w / 2]
      : [a - w / 2, a + w / 2, Math.min(d, d + out * l), Math.max(d, d + out * l)];
    R.F.put(name, a, d, FLOOR, turn, o);
    if (!(o && o.free)) R.F.box(...box, "shelf");
    const r = R.F.rect(...box);
    R.rec.piece(name, r.x0, r.x1, r.z0, r.z1);
  }

  /** A light panel in the ceiling; the finishes of the room are lit by it. */
  function lamp(R, a, d, name) {
    R.F.put(name || "clinic_light", a, d, CEILING);
    R.lamps.push({ a, d, h: CEILING - (name ? 0.72 : 0.12), k: name ? 1.5 : 1.9 });
  }

  /** Floor, walls and ceiling (shop-finish.js), once everything stands in its place. */
  function finish(R, look) {
    const box = { a0: -R.half, a1: R.half, d0: 0, d1: R.deep, y0: FLOOR + 0.004, y1: CEILING };
    P.ShopFinish.room(R.B, { ...box, F: R.F, lamps: R.lamps, things: R.F.things }, look);
  }

  /** A row of seats on a beam (clinic_set.py): `n` seats 0.55 m apart whose backs are to `wall` (-1 the left one, 1 the right). */
  function seats(R, wall, d, n, group, colours) {
    const a = wall * (R.half - 0.3);
    const turn = (-wall * PI) / 2;
    const list = (R.ctx.seatSpots = R.ctx.seatSpots || []);
    R.F.put("clinic_seats" + n, a, d, FLOOR, turn, { c: colours });
    const w = n * 0.55;
    R.F.box(a - 0.3, a + 0.3, d - w / 2, d + w / 2, "waiting");
    R.rec.piece("seats", ...Object.values(R.F.rect(a - 0.3, a + 0.3, d - w / 2, d + w / 2)));
    return Array.from({ length: n }, function (_, i) {
      const p = R.F.at(a, d - w / 2 + 0.275 + i * 0.55);
      const front = R.F.at(a - wall * 0.75, d - w / 2 + 0.275 + i * 0.55);
      const seat = { ...p, y: FLOOR + 0.45, heading: turn, front: 0.24, back: 0.2, group, approach: front }; // prettier-ignore
      list.push(seat);
      return seat;
    });
  }

  /** A sign on a wall: words on the sheet of signs, at (a, d) and `y`, facing `turn`. */
  function poster(R, a, d, y, turn, o) {
    const { atlas } = R.ctx;
    if (!atlas) return;
    const uv = atlas.panel({ w: o.w * 1.2, h: o.h * 1.2, text: o.text, sub: o.sub, bg: o.bg, bg2: o.bg2 || o.bg }); // prettier-ignore
    atlas.texture.needsUpdate = true;
    const p = R.F.at(a, d);
    R.B.plane("decal", p.x, y, p.z, o.w, o.h, turn || 0, uv);
  }

  /* ------------------------------------------------------------------------------- the mini-mart ------------------------------------------------------------------------------- */

  const RACK = [1, 0.42];
  const GOODS = ["mart_dry", "mart_tins", "mart_drinks", "mart_snacks"];
  const MART = { floor: "floor|plain|#f4f0ea", floorTint: 0xe9e4da, border: 0xd8a49a, tile: 0.58, dado: 0xffffff, dadoArt: "wtile|#f3f4f0", wallArt: "paper|stripe|#fbf3e0|#f7ebcf|#f1e0bd", wood: 0xc9463c, trim: 0xf6f3ec, ceil: 0xffffff, ceilArt: "wtile|#f4f2ea", beams: 0 }; // prettier-ignore

  /** Fridges and shelves along the walls, an island of shelves back to back, a short one before the window. */
  function racks(R) {
    const { half, deep } = R;
    [8.7, 7.68, 6.66].forEach((d) => stand(R, "mart_fridge", -half, d, PI / 2, [1, 0.72]));
    for (let i = 0; i < 7; i += 1) stand(R, GOODS[i % 4], -2.75 + i, deep, 0, RACK);
    [4.9, 5.9, 6.9].forEach((d, i) => stand(R, GOODS[(i + 3) % 4], half, d, -PI / 2, RACK));
    for (let i = 0; i < 4; i += 1) {
      stand(R, GOODS[(i + 3) % 4], -1.3 + i, 6.05, 0, RACK);
      stand(R, GOODS[(i + 1) % 4], -1.3 + i, 6.05, PI, RACK);
    }
    [2.35, 3.35].forEach(function (d, i) {
      stand(R, GOODS[3 - i], 1.5, d, -PI / 2, RACK);
      stand(R, GOODS[i], 1.5, d, PI / 2, RACK);
    });
  }

  /** The till, rice by the door, baskets, and the crates on the five-foot way. */
  function martFront(R) {
    stand(R, "mart_till", -3.1, 1.8, 0, [2.16, 0.84]);
    stand(R, "mart_baskets", -3.95, 0.48, 0, [0.44, 0.32], { free: true });
    stand(R, "mart_sacks", R.half, 1.95, -PI / 2, [1.1, 0.7]);
    const c = (fruit, ripe) => ({ c: { fruit, ripe } });
    const out = [["mart_fruit", c(0xe8862a, 0xf0a040)], ["mart_bananas"], ["mart_greens"], ["mart_fruit", c(0xc9302a, 0x8fb040)]]; // prettier-ignore
    out.forEach(([name, o], i) => R.F.put(name, 0 + i * 0.95, -0.3, FLOOR, 0, o));
    R.F.box(-0.5, 3.3, -0.95, -0.25, "fruit");
    poster(R, -1.2, R.deep - 0.01, 2.52, 0, { w: 2.6, h: 0.5, text: "SEGAR", sub: "Susu - roti - buah", bg: "#e23b3b" }); // prettier-ignore
    poster(R, 2.2, R.deep - 0.01, 2.52, 0, { w: 1.6, h: 0.5, text: "MINUMAN", sub: "Cold drinks", bg: "#2a7fc4" }); // prettier-ignore
  }

  /** The clerks and the customers of the mini-mart. */
  function martPeople({ F, rec }) {
    rec.worker({ ...F.at(-3.1, 2.45), heading: 0, role: "clerk", poses: ["cashier", "serve"], every: 11 }); // prettier-ignore
    rec.worker({ ...F.at(3.2, 8.25), heading: PI, role: "clerk", poses: ["stack"] });
    rec.guest({ ...F.at(0.7, 8.2), heading: PI, poses: ["browse", "wait"], p: 0.9 });
    rec.guest({ ...F.at(0.2, 4.95), heading: PI, poses: ["browse", "phone"], p: 0.6 });
    rec.guest({ ...F.at(-1.6, 0.75), heading: PI, poses: ["order", "wait"], p: 0.7 });
  }

  /** The mini-mart. Returns where one pays. */
  function mart(B, u, S, ctx) {
    const R = unit(B, ctx, u, S, { id: "minimart", type: "minimart", name: "Mini mart", door: 2 });
    racks(R);
    martFront(R);
    martPeople(R);
    [-2.2, 2.2].forEach((a) => [2, 4.6, 7.5].forEach((d) => lamp(R, a, d)));
    finish(R, MART);
    P.ShopSpots.mart(R.F);
    const pay = R.F.at(-3.1, 0.7);
    return { till: { x: pay.x, z: pay.z + 0.4, facing: PI } };
  }

  /* ------------------------------------------------------------------------------- the barber ------------------------------------------------------------------------------- */

  const BARBER = { floor: "floor|diamond|#22345c|#b3353a|#f1ece0", border: 0x22345c, dado: 0x2a3f6a, wallArt: "paper|stripe|#f0ead8|#dcd6c4|#b8564e", wood: 0x6a4024, ceil: 0xf0e8d8, beams: 3 }; // prettier-ignore
  const NAVY = { seat: 0x24406f, seatd: 0x1a2f54 };
  const PLACES = [-1.8, 0, 1.8];

  /** How far before the mirror a chair stands, and where the barber who has time waits (`d` in from the front). */
  const CHAIR = 1;
  const FREE = { a: 0.9, d: 3.7 };

  /** Three places at the mirrors: a barber at work at the outer two; the middle chair is free, turned to the room. */
  function chairs(R) {
    const o = { c: { chair: 0xb3303a, shelf: 0x6a4024 } };
    const { F, deep, rec } = R;
    PLACES.forEach(function (a, i) {
      const free = i === 1;
      F.put(free ? "salon_mirror" : "salon_place", a, deep, FLOOR, 0, o);
      F.box(a - 0.55, a + 0.55, deep - 0.32, deep, "shelf");
      F.box(a - 0.33, a + 0.33, deep - (free ? 1.62 : 1.3), deep - 0.72, "barber-chair");
      rec.piece("mirror", ...Object.values(F.rect(a - 0.5, a + 0.5, deep - 0.32, deep)));
      if (free) return F.put("salon_chair", a, deep - CHAIR, FLOOR, 0, o);
      const p = i ? 0.8 : 1;
      rec.worker({ ...F.at(a, deep - 1.75), heading: PI, role: "barber", poses: ["cut"], p });
      rec.guest({ ...F.at(a, deep - CHAIR), heading: PI, poses: ["sit"], sit: true, y: FLOOR + 0.54, p }); // prettier-ignore
      return undefined;
    });
    rec.worker({ ...F.at(FREE.a, FREE.d), heading: 0.4, role: "barber", poses: ["wait", "wipe"], every: 13, p: 1 }); // prettier-ignore
  }

  /**
   * The places of a visit (shop-spots.js): the pole outside, the bottles, the mirror, the free chair; who cuts the hair
   * and where that person stands then (Barber Raju comes from the left, the one on duty from the right).
   */
  function barberPlaces(R) {
    const { F, deep, half } = R;
    const spot = (a, d, ta, td, y) => P.ShopSpots.spot(F, a, d, ta, td, y);
    const at = F.at(0, deep - CHAIR);
    const seat = { ...at, y: FLOOR + 0.54, heading: 0, front: 0.27, back: 0.19, approach: F.at(0, deep - 2), pose: "sit", bare: true }; // prettier-ignore
    const beside = (s) => ({ ...spot(s * 0.86, deep - 0.76, 0, deep - 0.94, 1), pose: "cut" });
    P.ShopSpots.add({
      ...{ id: "barber", sign: "BARBER", region: "kampung", at: F.at(-0.6, 3), middle: F.at(0, 4) },
      spots: {
        front: spot(-1.5, -1.5, -2.5, -2.2, 1.95),
        left: spot(-(half - 1), 5.7, -half + 0.2, 5.7, 1.4),
        back: spot(0.1, deep - 2.4, 0, deep - 0.04, 1.4),
        chair: { ...spot(0, deep - 2, 0, 2, 1.1), seats: [seat] },
      },
      make: spot(0.9, 5.2, 0.9, 1, 1),
      beside: { chair: { ...beside(1), cast: beside(-1) } },
      crew: { duty: F.at(FREE.a, FREE.d), cast: "barber_raju", room: F.at(-0.8, 6.6) },
    }); // prettier-ignore
  }

  /** Bottles and towels on the left, the waiting bench and pictures on the right. */
  function barberWalls(R) {
    const wood = { c: { shelf: 0x6a4024 } };
    [5.2, 6.2].forEach((d) => stand(R, "shelf_bottles", -R.half, d, PI / 2, [1, 0.36], wood));
    R.F.put("frames_wall", R.half, 3.1, FLOOR + 1.12, -PI / 2, { s: 0.9 });
    seats(R, 1, 3.1, 3, "waiting", NAVY).slice(0, 2).forEach((s, i) =>
      R.rec.guest({ x: s.x, z: s.z, heading: s.heading, poses: ["sitphone", "sit"], sit: true, y: s.y, p: i ? 0.4 : 0.6 }),
    ); // prettier-ignore
    stand(R, "plants_steps", -R.half, 1.1, PI / 2, [1.28, 0.95]);
    poster(R, -R.half + 0.02, 2.6, 1.9, PI / 2, { w: 1.2, h: 0.55, text: "GUNTING", sub: "Cukur - trim", bg: "#1d4fa8" }); // prettier-ignore
    poster(R, -R.half + 0.02, 3.95, 1.9, PI / 2, { w: 1.2, h: 0.55, text: "HARGA", sub: "Kids $6  Adult $10", bg: "#b3242b" }); // prettier-ignore
  }

  /** The barber's shop. Returns the chair kept for the hero. */
  function barber(B, u, S, ctx) {
    const R = unit(B, ctx, u, S, { id: "barber", type: "barber", name: "Barber", door: -1.5 });
    chairs(R);
    barberWalls(R);
    PLACES.forEach((a) => [2.6, 6.6].forEach((d) => lamp(R, a, d, "lamp_globe")));
    finish(R, BARBER);
    barberPlaces(R);
    return { ...R.F.at(0, R.deep - 2.6), facing: PI };
  }

  P.CornerShops = { unit, stand, lamp, finish, seats, poster, mart, barber, FLOOR, CEILING };
})((window.KQ = window.KQ || {}));
