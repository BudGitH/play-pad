/* ============================================================================
 * FILE: service.js (sim)
 * PURPOSE: The rhythm of a counter (KQ.Sim.Service), without any drawing: customers move up one place every STEP
 *          seconds (queue, order, away with the food, eat, queue again), what the one at the counter does second by
 *          second, and what the cook and the person at the till do to match. Everything follows from the clock, so
 *          people can come and go from the screen without anybody losing their place.
 * BUSINESS CONTEXT: PLAY-033 ("people viewing, buying food; stalls cooking, serving").
 * DEPENDENCIES: none. HOW TO TEST: node --test tests/kampung-quest/service.test.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  /** Seconds between two customers. */
  const STEP = 13;
  /** Walking speed of customers and of the cook behind the counter (m/s). */
  const WALK = 1.25;

  /** What the customer at the counter does: [from second, what]. The walk up takes the first two seconds. */
  const ORDER = [
    [0, "wait"],
    [1.6, "order"],
    [5, "pay"],
    [7, "watch"],
    [10.9, "take"],
  ];
  /** What the person at the till does meanwhile. */
  const TILL = [
    [0, "wait"],
    [1.4, "nod"],
    [5, "cashier"],
    [7.2, "wait"],
    [9.8, "bring"],
    [10.9, "serve"],
    [12.5, "nod"],
  ];
  /** When one person does both jobs, the seconds they are at the till; the rest of the time they cook. */
  const SOLO = [
    [1.2, 7],
    [9.5, 12.8],
  ];
  /** With two people the cook only steps over to hand the plate to the one at the till. */
  const DUO = [[8.4, 10.6]];
  /** What somebody looking round a shop does: [from second, what]. */
  const LOOK = [
    [0, "look"],
    [3.6, "browse"],
    [7.4, "look"],
    [9.2, "pick"],
    [11.6, "look"],
  ];

  /** The entry of a [from second, what] list at second t. */
  function at(list, t) {
    let v = list[0][1];
    list.forEach((e) => (v = t >= e[0] ? e[1] : v));
    return v;
  }

  /**
   * Where customer `k` of `n` is in the round.
   * @returns {{i: number, t: number, round: number}} the place in the round, the seconds since moving up to it, and
   *   how many whole rounds they have done
   */
  function place(clock, k, n) {
    const u = clock / STEP + k;
    const whole = Math.floor(u);
    return { i: ((whole % n) + n) % n, t: (u - whole) * STEP, round: Math.floor(u / n) };
  }

  /** The length of a walk through points. */
  function length(path) {
    let d = 0;
    for (let i = 1; i < path.length; i += 1)
      d += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    return d;
  }

  /** Where someone is after walking `d` metres along the points: { x, z, heading, done }. */
  function along(path, d) {
    let left = Math.max(0, d);
    let heading = 0;
    for (let i = 1; i < path.length; i += 1) {
      const [a, b] = [path[i - 1], path[i]];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1e-6) continue;
      heading = Math.atan2(b.x - a.x, b.z - a.z);
      if (left < len) {
        const f = left / len;
        return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, heading, done: false };
      }
      left -= len;
    }
    const e = path[path.length - 1];
    return { x: e.x, z: e.z, heading, done: true };
  }

  /** What the customer at the counter does at second t. */
  const customer = (t) => at(ORDER, t);
  /** What the person at the till does at second t; with nobody in front of them they tidy and look about. */
  const till = (t, someone) => (someone ? at(TILL, t) : t % 6 < 3.4 ? "wait" : "wipe");

  /** What a customer among the shelves does at second t. */
  const browser = (t) => at(LOOK, t);

  /**
   * The person at the stove: cooking, and on the way to the till and back.
   * @param {number} t second of the round
   * @param {boolean} someone is there a customer at the counter?
   * @param {number} far metres between the stove and the till
   * @param {boolean} alone do they also take the order and serve?
   * @returns {{u: number, walk: number, what: string}} u 0 (stove) to 1 (till); walk -1 / +1 while going; what they do
   */
  function cook(t, someone, far, alone) {
    if (!someone) return { u: 0, walk: 0, what: "cook" };
    const go = Math.max(0.35, far / WALK);
    const list = alone ? SOLO : DUO;
    const last = list[list.length - 1][1] + go;
    if (t + STEP < last) return { u: (last - t - STEP) / go, walk: -1, what: "walk" }; // still on the way back
    for (let i = 0; i < list.length; i += 1) {
      const [a, b] = list[i];
      if (t < a || t > b + go) continue;
      const full = !alone || i > 0; // on the way with a full plate
      if (t < a + go) return { u: (t - a) / go, walk: 1, what: full ? "bring" : "walk" };
      if (t < b) return { u: 1, walk: 0, what: alone ? at(TILL, t) : "hand" };
      return { u: 1 - (t - b) / go, walk: -1, what: "walk" };
    }
    return { u: 0, walk: 0, what: "cook" };
  }

  KQ.Sim.Service = { STEP, WALK, place, length, along, customer, browser, till, cook };
})(
  typeof window !== "undefined"
    ? (window.KQ = window.KQ || {})
    : (globalThis.KQ = globalThis.KQ || {}),
);
