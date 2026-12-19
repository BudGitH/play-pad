/* ============================================================================
 * FILE: home-life.js
 * PURPOSE: The pure rules of a family's day at home (KQ.Sim.HomeLife): when the meals are (breakfast
 *          07:00-08:00, lunch just after Zohor, dinner just after Maghrib) and what each family member is
 *          doing the rest of the time (cooking, on the sofa, on a cushion, reading the Qur'an).
 * BUSINESS CONTEXT: "make NPCs eat at home too" (features/kampung-quest-homes/notes-interactions.md). No
 *   THREE, no DOM; the game layer (game/home-family.js) turns an activity into a seat and a pose.
 * DEPENDENCIES: none (the prayer times are passed in as minutes since midnight).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const Sim = (KQ.Sim = KQ.Sim || {});
  /** Breakfast runs 07:00 to 08:00; lunch and dinner last this long after Zohor / Maghrib. */
  const BREAKFAST = { from: 420, to: 480 };
  const MEAL_MINUTES = 45;
  /** How long one routine lasts before the family moves on to the next. */
  const BUCKET = 40;
  /** Each role's routines in turn (the ids are places the game layer knows for that home). */
  const ROLES = {
    ibu: ["kitchen", "sofa", "kitchen", "sofa"],
    ayah: ["sofa", "quran", "sofa", "sofa"],
    adik: ["sofa", "sofa", "sofa", "sofa"],
    umm: ["kitchen", "cushion", "quran", "cushion"],
    abu: ["quran", "cushion", "cushion", "quran"],
  };

  /** Is minute `m` inside [from, from + len) on a 24 h clock? */
  function within(m, from, len) {
    const d = (((m - from) % 1440) + 1440) % 1440;
    return d < len;
  }

  /**
   * The meal being eaten at clock minute `m`, or "" between meals.
   * @param {number} m minutes since midnight
   * @param {{zohor:number, maghrib:number}} times prayer times in minutes
   * @returns {"breakfast"|"lunch"|"dinner"|""}
   */
  function mealAt(m, times) {
    if (within(m, BREAKFAST.from, BREAKFAST.to - BREAKFAST.from)) return "breakfast";
    if (within(m, times.zohor, MEAL_MINUTES)) return "lunch";
    if (within(m, times.maghrib, MEAL_MINUTES)) return "dinner";
    return "";
  }

  /**
   * What a family member does at minute `m`: "eat" at a meal, else one of the role's routines.
   * @param {string} role "ibu" | "ayah" | "adik" | "umm" | "abu"
   */
  function activity(role, m, times) {
    if (mealAt(m, times)) return "eat";
    const list = ROLES[role] || ROLES.adik;
    return list[Math.floor((((m % 1440) + 1440) % 1440) / BUCKET) % list.length];
  }

  Sim.HomeLife = { mealAt, activity, ROLES, BREAKFAST, MEAL_MINUTES };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
