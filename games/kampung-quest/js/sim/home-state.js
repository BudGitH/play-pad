/* ============================================================================
 * FILE: home-state.js
 * PURPOSE: What the hero did at home and what stays (KQ.Sim.HomeState): how far the plant has grown, whether the fish
 *          had their food today, where the washing is, the fan and the lamps, and the picture on the fridge.
 * BUSINESS CONTEXT: PLAY-037 H3 / H4 ("make it more like a home"). Nothing here can go wrong: a plant that gets no water
 *   just waits, the fish are never hungry, and nothing is asked for or paid for.
 * DEPENDENCIES: none (days come in as the clock's day number).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/home-state.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const Sim = (KQ.Sim = KQ.Sim || {});
  /** The plant grows one step on every day it gets water, up to this one. */
  const FULL_GROWN = 5;
  /** Where the washing is: worn clothes in the basket, clean and wet in the machine, on the rack. */
  const WASH = ["dirty", "clean", "hung"];
  /** The drawing: eight crayons, three widths, points on a sheet of 100 x 75; small enough for any save. */
  const PAPER = { w: 100, h: 75, colors: 8, widths: 3, strokes: 120, points: 3000 };

  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

  /** One stroke [crayon, width, x, y, x, y, ...] if every number is in range, else null. */
  function cleanStroke(s) {
    if (!Array.isArray(s) || s.length < 4 || s.length % 2) return null;
    if (s.length > PAPER.points * 2 + 2) return null;
    if (!isInt(s[0], 0, PAPER.colors - 1) || !isInt(s[1], 0, PAPER.widths - 1)) return null;
    const ok = s.every((v, i) => i < 2 || isInt(v, 0, i % 2 ? PAPER.h : PAPER.w));
    return ok ? s.slice() : null;
  }

  /** A drawing of good strokes only, no longer than the paper takes. TRUST_BOUNDARY: localStorage -> strokes. */
  function cleanArt(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    let points = 0;
    raw.slice(0, PAPER.strokes).forEach(function (s) {
      const c = cleanStroke(s);
      if (!c || points + c.length / 2 - 1 > PAPER.points) return;
      points += c.length / 2 - 1;
      out.push(c);
    });
    return out;
  }

  /** The state of a new home. */
  const fresh = () => ({ grown: 0, watered: 0, fed: 0, wash: 0, fan: true, lamps: true, art: [] });

  /** A saved home, every field checked. TRUST_BOUNDARY: localStorage -> home state. */
  function sanitize(raw) {
    const o = raw && typeof raw === "object" ? raw : {};
    const day = (v) => (isInt(v, 0, 99999) ? v : 0);
    return {
      grown: isInt(o.grown, 0, FULL_GROWN) ? o.grown : 0,
      watered: day(o.watered),
      fed: day(o.fed),
      wash: isInt(o.wash, 0, WASH.length - 1) ? o.wash : 0,
      fan: o.fan !== false,
      lamps: o.lamps !== false,
      art: cleanArt(o.art),
    };
  }

  /** The living state of the home. */
  function create() {
    let s = fresh();
    return {
      get: () => s,
      wash: () => WASH[s.wash],
      /** Water the plant: true when that made it grow (the first water of a day). */
      water(day) {
        const grew = s.watered !== day && s.grown < FULL_GROWN;
        if (grew) s.grown += 1;
        s.watered = day;
        return grew;
      },
      /** Feed the fish: true for the first food of the day. */
      feed(day) {
        const first = s.fed !== day;
        s.fed = day;
        return first;
      },
      /** The washing goes one step on: machine, rack, and back into the basket. Returns the new place. */
      launder() {
        s.wash = (s.wash + 1) % WASH.length;
        return WASH[s.wash];
      },
      toggle(what) {
        s[what] = !s[what];
        return s[what];
      },
      draw(strokes) {
        s.art = cleanArt(strokes);
        return s.art;
      },
      snapshot: () => sanitize(s),
      restore(raw) {
        s = sanitize(raw);
      },
    };
  }

  /** The size of the plant (1 = full grown), for a step of growth. */
  const plantSize = (grown) => 0.5 + (0.5 * grown) / FULL_GROWN;

  Sim.HomeState = { PAPER, FULL_GROWN, create, sanitize, cleanArt, plantSize };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
