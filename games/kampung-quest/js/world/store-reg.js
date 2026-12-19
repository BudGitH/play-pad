/* ============================================================================
 * FILE: store-reg.js
 * PURPOSE: The register of every store and stall (KQ.Stores): where it is, its type, opening hours, the
 *          furniture pieces its fit-out drew (kind + footprint), and where its staff and customers
 *          stand. World builders add entries while they build; the crowd (game/crowd-stores.js) reads
 *          them to place shopkeepers and customers, and tests/kampung-quest-stores.spec.mjs audits them.
 * BUSINESS CONTEXT: owner feedback "stores must be populated with actual furniture and people depending
 *   on the stalls". One list keeps the furniture, the people, the shutters and the test in step.
 * DEPENDENCIES: none (pure data; classic script, loads before the world builders).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  /** Opening hours (clock hours, [open, close)): ordinary shops, and long-hours stalls / souq. */
  const HOURS = { day: [8, 21], long: [6.5, 22.5] };
  const byId = new Map();

  /** One store record with its builder helpers. */
  function make(spec) {
    const rec = Object.assign(
      { pieces: [], staff: [], guests: [], hours: HOURS.day, shutter: null, door: null },
      spec,
    );
    rec.piece = function (kind, x0, x1, z0, z1) {
      rec.pieces.push({
        kind,
        x0: Math.min(x0, x1),
        x1: Math.max(x0, x1),
        z0: Math.min(z0, z1),
        z1: Math.max(z0, z1),
      });
      return rec;
    };
    /** A shopkeeper spot: pose (or poses to alternate), prop, who (role), facing and optional seat height. */
    rec.worker = function (o) {
      rec.staff.push(Object.assign({ heading: 0 }, o));
      return rec;
    };
    /** A customer spot; `p` (0..1) is how often someone is there when the shop is busy. */
    rec.guest = function (o) {
      rec.guests.push(Object.assign({ heading: 0, p: 0.7 }, o));
      return rec;
    };
    return rec;
  }

  /** Start (or restart) a store record. */
  function add(spec) {
    const rec = make(spec);
    byId.set(rec.id, rec);
    return rec;
  }

  KQ.Stores = {
    HOURS,
    add,
    get: (id) => byId.get(id),
    /** All stores of a region: "kampung", or "haramain" (Makkah + Madinah). */
    list(region) {
      const all = Array.from(byId.values());
      if (!region) return all;
      return all.filter((s) =>
        region === "haramain" ? s.region !== "kampung" : s.region === region,
      );
    },
    /** Is the clock hour inside the opening hours? */
    isOpen(rec, minute) {
      const h = (((minute % 1440) + 1440) % 1440) / 60;
      return h >= rec.hours[0] && h < rec.hours[1];
    },
  };
})((window.KQ = window.KQ || {}));
