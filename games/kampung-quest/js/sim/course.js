/* ============================================================================
 * FILE: course.js
 * PURPOSE: The rules of the "on the move" missions (PLAY-035): a course of checkpoints passed in order or in any
 *          order, a friendly rival who runs the same course, something that rolls or runs ahead (a trolley, a cat),
 *          and the stars for a time.
 * BUSINESS CONTEXT: the owner asked for missions with the variety of an open-world game ("ride the vehicles, you go
 *   from checkpoint to checkpoint") and nothing harsh. Nobody can lose: a slow time still earns a star, a rival who is
 *   first says "good race", a runaway trolley gets slower until it is caught.
 * CONVENTIONS: metres and seconds; a course is { id, city, mode, ride, look, r, at: [[x, z], ...] } (missions-go.js).
 *   mode "gates" = in order, "any" = any order.
 * DEPENDENCIES: none (no THREE, no DOM).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/course.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** The speeds a time is worked out from (m/s): a little under the top speeds in Sim.Vehicle and Sim.Mount, and a run. */
  const TOP = { car: 13.5, lorry: 10.1, moto: 11, bike: 8.6, camel: 9, foot: 5.2 };
  /** The share of the top speed a good driver keeps up through a course, and the seconds a checkpoint costs. */
  const PACE = 0.62;
  const PER_GATE = 0.8;
  /** Two stars up to this many times the three-star time. */
  const SILVER = 1.7;
  /** A rival this far ahead (m) looks back and slows down; this far behind, they hurry. */
  const LEAD = 9;
  /** A runaway thing loses this much speed a second, down to the slowest (m/s). */
  const TIRE = 0.045;
  const SLOWEST = 1.6;

  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  /** The length of a line of points (m). */
  function length(at) {
    let sum = 0;
    for (let i = 1; i < at.length; i += 1) sum += gap(at[i - 1], at[i]);
    return sum;
  }

  /** The point `d` metres along a line: { x, z, yaw, end } (yaw = the way it goes, 0 = +z). */
  function along(at, d) {
    let left = Math.max(0, d);
    for (let i = 1; i < at.length; i += 1) {
      const [a, b] = [at[i - 1], at[i]];
      const len = gap(a, b);
      if (left <= len || i === at.length - 1) {
        const k = len ? Math.min(1, left / len) : 1;
        const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
        const end = i === at.length - 1 && left >= len;
        return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw, end };
      }
      left -= len;
    }
    return { x: at[0][0], z: at[0][1], yaw: 0, end: true };
  }

  /** How far along the line the point nearest to (x, z) is (m). */
  function placeOn(at, x, z) {
    let best = { off: Infinity, d: 0 };
    let done = 0;
    for (let i = 1; i < at.length; i += 1) {
      const [a, b] = [at[i - 1], at[i]];
      const len = gap(a, b) || 1;
      const t = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (len * len);
      const k = Math.max(0, Math.min(1, t));
      const off = Math.hypot(a[0] + (b[0] - a[0]) * k - x, a[1] + (b[1] - a[1]) * k - z);
      if (off < best.off) best = { off, d: done + len * k };
      done += len;
    }
    return best.d;
  }

  /** The speed a time is worked out from: the slowest ride the course takes, so that no choice costs a star. */
  const paceOf = (def) => Math.min(...(def.ride || ["foot"]).map((r) => TOP[r] || TOP.foot));

  /** The three-star and two-star times of a course in seconds (from its first checkpoint to its last). */
  function times(def) {
    const three = Math.round(length(def.at) / (paceOf(def) * PACE) + def.at.length * PER_GATE);
    return { three, two: Math.round(three * SILVER) };
  }

  /** The stars for a time: 3, 2, or 1 (getting there always earns one). */
  function stars(def, secs) {
    const t = times(def);
    if (secs <= t.three) return 3;
    return secs <= t.two ? 2 : 1;
  }

  /** A course under way, with the `passed` checkpoints (indexes) behind the hero already (a loaded game). */
  function create(def, passed) {
    const seen = passed || [];
    return { def, done: def.at.map((p, i) => seen.indexOf(i) !== -1), rival: 0, rivalHome: false };
  }

  /** The checkpoints to go to now: the next one, or in a free course all that are left (as indexes). */
  function live(c) {
    const left = c.done.map((d, i) => (d ? -1 : i)).filter((i) => i >= 0);
    return c.def.mode === "any" ? left : left.slice(0, 1);
  }

  /** Does the hero move the way this course asks for (`kind` = what they ride, null on foot)? */
  function suits(def, kind) {
    return def.ride ? def.ride.indexOf(kind) !== -1 : !kind;
  }

  /** The hero is at (x, z) on `kind`: the checkpoint passed now as an index, or -1. */
  function pass(c, x, z, kind) {
    if (!suits(c.def, kind)) return -1;
    const hit = live(c).find((i) => gap(c.def.at[i], [x, z]) <= c.def.r);
    if (hit === undefined) return -1;
    c.done[hit] = true;
    return hit;
  }

  /** The rival runs on for `dt` seconds, never far from the hero (at x, z). Returns their point, as `along` does. */
  function runRival(c, dt, x, z) {
    const lead = c.rival - placeOn(c.def.at, x, z);
    const k = lead > LEAD ? 0.55 : lead < -LEAD ? 1.12 : 1;
    c.rival += c.def.rival.speed * k * dt;
    const p = along(c.def.at, c.rival);
    c.rivalHome = p.end;
    return p;
  }

  /** Something that runs ahead: { def, d, speed, t }. A trolley gets tired, a guide waits for the hero. */
  function runaway(def) {
    return { def, d: 0, speed: def.lead.speed, t: 0, caught: false };
  }

  /**
   * It goes on for `dt` seconds with the hero `near` metres away. One that is followed stops when the hero is farther
   * than its `wait`; one that is chased slows down bit by bit. Returns its point, with `moving`.
   */
  function flee(r, dt, near) {
    const lead = r.def.lead;
    const go = lead.chase || near <= lead.wait;
    if (lead.chase) r.speed = Math.max(SLOWEST, r.speed - TIRE * dt);
    if (go) r.d += r.speed * dt;
    const p = along(r.def.at, r.d);
    r.caught = near <= lead.reach && (Boolean(lead.chase) || p.end);
    return Object.assign(p, { moving: go && !p.end });
  }

  KQ.Sim.Course = {
    length,
    along,
    placeOn,
    times,
    stars,
    create,
    live,
    suits,
    pass,
    runRival,
    runaway,
    flee,
  };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
