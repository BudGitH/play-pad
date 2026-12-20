/* ============================================================================
 * FILE: home-life.js
 * PURPOSE: The pure rules of a family's day at home (KQ.Sim.HomeLife): when the meals are (breakfast
 *          07:00-08:00, lunch just after Zohor, dinner just after Maghrib) and what each family member is
 *          doing the rest of the time (cooking, on the sofa, on a cushion, reading the Qur'an), plus the
 *          rules of the two things a child can ask for: "watch TV together" (who sits where) and "ask a
 *          parent to cook" (how long it takes, when the Action control offers it, and that it is free).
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
  /**
   * How long one routine lasts before the family moves on to the next, in game minutes (2 real seconds each, so
   * three real minutes): people who walk to a new place every minute read as pacing back and forth.
   */
  const BUCKET = 90;
  /** A parent cooks this many real seconds once at the stove (the asker waits ~12 s; steam and a stirring arm). */
  const COOK_SECONDS = 12;
  /** A parent who cannot reach the stove in this long starts cooking where they stand (never a dead end). */
  const COOK_PATIENCE = 9;
  /** A home meal asked for by a child costs nothing: no coin check anywhere on the way. */
  const COST = { coins: 0 };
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

  /** Is this a child (sits on the floor when there is a floor spot, never cooks)? */
  const isKid = (role) => role === "adik";

  /** The roles of a home who cook when asked: the mother first. */
  const COOKS = ["ibu", "umm"];

  /** Which family member cooks (the first cook present), or null. */
  function cookOf(roles) {
    return COOKS.find((r) => roles.indexOf(r) !== -1) || null;
  }

  /**
   * Where cooking is: "walk" until the cook reaches the stove, "cooking" for COOK_SECONDS after, then "ready".
   * @param {number} cooked real seconds spent cooking at the stove (0 before arrival)
   * @param {boolean} atStove whether the cook has reached the stove
   * @param {number} [waited] real seconds since the ask (the patience rule)
   */
  function cookStage(cooked, atStove, waited) {
    const here = atStove || (waited || 0) >= COOK_PATIENCE;
    if (!here) return "walk";
    return cooked >= COOK_SECONDS ? "ready" : "cooking";
  }

  /** The strength of the steam, 0 (none) to 1: it builds over the first 2 s and dies in the last second. */
  function steam(cooked) {
    if (cooked <= 0 || cooked >= COOK_SECONDS + 1) return 0;
    return Math.min(1, cooked / 2, (COOK_SECONDS + 1 - cooked) / 1);
  }

  /**
   * Should the Action control offer "ask for a meal" everywhere in the flat: the hero is inside, hungry, and
   * nothing else holds them (a scene, a card, the prayer gate, a meal already being cooked).
   */
  function offerCook(s) {
    return Boolean(s.inside && s.hungry && !s.busy && !s.blocked && !s.cooking);
  }

  /** The seat places of a gathering ("sofa" and the floor in front of it, or the majlis "cushion"s). */
  function placesOf(room) {
    const main = [];
    for (let i = 0; i < (room.sofa || 0); i += 1) main.push({ kind: "sofa", i });
    if (!main.length)
      for (let i = 0; i < (room.cushion || 0); i += 1) main.push({ kind: "cushion", i });
    const floor = [];
    for (let i = 0; i < (room.floor || 0); i += 1) floor.push({ kind: "floor", i });
    return { main, floor };
  }

  const same = (a, b) => Boolean(a && b && a.kind === b.kind && a.i === b.i);

  /** Take the first place of `list` nobody holds; null when all are held. */
  function firstFree(list, taken) {
    return list.find((p) => !taken.some((t) => same(t, p))) || null;
  }

  /**
   * Who sits where when the family gathers to watch TV (or sit together in the majlis) with the hero. Nobody is
   * given a place another person holds; grown-ups keep the place they already sit on when it is free, the
   * hero takes the free place nearest to them (never one a grown-up is sitting on while another is free),
   * the child takes the floor when there is a spot for them.
   * @param {string[]} roles the family members present
   * @param {{sofa?:number, cushion?:number, floor?:number}} room how many places of each kind
   * @param {{[role:string]:{kind:string,i:number}}} now the place each member holds at the moment
   * @param {number[]} heroOrder the main places' indices, nearest to the hero first
   * @returns {{hero:object|null, members:{[role:string]:object|null}}}
   */
  function gatherPlan(roles, room, now, heroOrder) {
    const { main, floor } = placesOf(room);
    const taken = [];
    const out = { hero: null, members: {} };
    const grab = (p) => (p ? (taken.push(p), p) : null);
    roles.filter(isKid).forEach((r) => (out.members[r] = grab(firstFree(floor, taken))));
    const adults = roles.filter((r) => !isKid(r));
    const held = adults.map((r) => now && now[r]).filter((p) => p && main.some((q) => same(p, q)));
    const order = (heroOrder || []).map((i) => main[i]).filter(Boolean);
    const rank = order.concat(main.filter((p) => order.indexOf(p) === -1));
    out.hero = grab(
      firstFree(
        rank.filter((p) => !held.some((h) => same(h, p))),
        taken,
      ) || firstFree(rank, taken),
    );
    adults.forEach((r) => {
      const keep = now && now[r] && main.some((q) => same(q, now[r])) ? now[r] : null;
      const own = keep && !taken.some((t) => same(t, keep)) ? keep : firstFree(main, taken);
      out.members[r] = grab(own || firstFree(floor, taken));
    });
    roles.filter(isKid).forEach((r) => {
      out.members[r] = out.members[r] || grab(firstFree(main, taken));
    });
    return out;
  }

  /**
   * How restless a person was over a run of positions: the path they walked, the distance between the first and
   * the last point, and how many times they turned right round (a step that undoes the one before).
   * @param {{x:number,z:number}[]} points
   */
  function wander(points) {
    let length = 0;
    let turns = 0;
    let last = null;
    for (let i = 1; i < points.length; i += 1) {
      const dx = points[i].x - points[i - 1].x;
      const dz = points[i].z - points[i - 1].z;
      const d = Math.hypot(dx, dz);
      length += d;
      if (d < 0.005) continue;
      if (last && (dx * last.x + dz * last.z) / (d * Math.hypot(last.x, last.z)) < -0.5) turns += 1;
      last = { x: dx, z: dz };
    }
    const net = points.length
      ? Math.hypot(
          points[points.length - 1].x - points[0].x,
          points[points.length - 1].z - points[0].z,
        )
      : 0;
    return { length, net, turns };
  }

  Sim.HomeLife = {
    mealAt,
    activity,
    ROLES,
    BREAKFAST,
    MEAL_MINUTES,
    BUCKET,
    COOK_SECONDS,
    COOK_PATIENCE,
    COST,
    cookOf,
    cookStage,
    steam,
    offerCook,
    gatherPlan,
    wander,
  };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
