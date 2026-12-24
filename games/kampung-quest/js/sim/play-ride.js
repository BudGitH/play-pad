/* ============================================================================
 * FILE: play-ride.js (sim)
 * PURPOSE: How playground equipment moves (KQ.Sim.PlayRide), without any drawing: a swing's pendulum, a see-saw's
 *          rocking, a merry-go-round that slows down by itself, a spring rider's bounce, and where a child is on the
 *          slide at each moment. A push makes each of them livelier, up to a gentle limit; nobody ever falls off.
 * BUSINESS CONTEXT: PLAY-033 ("let the user interact with playground slides and so on").
 * DEPENDENCIES: none. HOW TO TEST: node --test tests/kampung-quest/play-ride.test.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const TAU = Math.PI * 2;
  const G = 9.81;

  /**
   * Per kind: angular speed (rad/s), the size of the movement when it starts, its limit, what a push adds, and how
   * fast it follows (1/s). A swing's speed is a real pendulum's: sqrt(g / chain length), chain 1.8 m.
   */
  const KINDS = {
    swing: { w: Math.sqrt(G / 1.8), start: 0.34, max: 0.78, push: 0.13, ease: 0.5 },
    seesaw: { w: 2.1, start: 0.16, max: 0.21, push: 0.03, ease: 1.6 },
    rider: { w: 6.2, start: 0.1, max: 0.27, push: 0.06, ease: 1.4 },
    wheel: { start: 0.9, max: 2.6, push: 0.6, drag: 0.16 },
  };

  /** A piece of equipment at rest. */
  function create(kind, phase) {
    return { kind, phase: phase || 0, amp: 0, goal: 0, spin: 0, angle: 0 };
  }

  /** Someone gets on (on = true: it starts moving gently) or the last one got off (it comes to rest). */
  function occupy(st, on) {
    const k = KINDS[st.kind];
    if (st.kind === "wheel") {
      if (on) st.spin = Math.max(st.spin, k.start);
      return st;
    }
    st.goal = on ? Math.max(st.goal, k.start) : 0;
    return st;
  }

  /** One push: a bit higher or faster, never beyond the limit. Returns how lively it is now, 0..1. */
  function push(st) {
    const k = KINDS[st.kind];
    if (st.kind === "wheel") st.spin = Math.min(k.max, st.spin + k.push);
    else st.goal = Math.min(k.max, st.goal + k.push);
    return liveliness(st);
  }

  /** How close to its limit it is, 0..1. */
  function liveliness(st) {
    const k = KINDS[st.kind];
    return (st.kind === "wheel" ? st.spin : st.goal) / k.max;
  }

  /** Advance by dt seconds; returns the angle: a swing's or plank's lean, or how far a wheel has turned. */
  function step(st, dt) {
    const k = KINDS[st.kind];
    if (st.kind === "wheel") {
      st.spin *= Math.exp(-k.drag * dt);
      if (st.spin < 0.02) st.spin = 0;
      st.angle = (st.angle + st.spin * dt) % TAU;
      return st.angle;
    }
    st.amp += (st.goal - st.amp) * (1 - Math.exp(-k.ease * dt));
    if (st.goal === 0 && st.amp < 0.004) st.amp = 0;
    st.phase = (st.phase + k.w * dt) % TAU;
    st.angle = st.amp * Math.sin(st.phase);
    return st.angle;
  }

  /** Seconds a child's round on the slide takes: up the steps, sit, down, off and back round. */
  const ROUND = { up: 3.4, sit: 0.9, down: 1.5, rest: 0.6, back: 4.6 };
  const TOTAL = Object.values(ROUND).reduce((a, b) => a + b, 0);

  /**
   * A child's round at `t` seconds: { leg: "up" | "sit" | "down" | "rest" | "back", k: 0..1 of that leg }.
   * Down the slide it speeds up like a body on a slope (k grows with the square of the time).
   */
  function round(t) {
    let left = ((t % TOTAL) + TOTAL) % TOTAL;
    const legs = Object.keys(ROUND);
    for (let i = 0; i < legs.length; i += 1) {
      const d = ROUND[legs[i]];
      if (left < d || i === legs.length - 1) {
        const k = Math.min(1, left / d);
        return { leg: legs[i], k: legs[i] === "down" ? slideWay(k) : k };
      }
      left -= d;
    }
    return { leg: "back", k: 1 };
  }

  /** The share of the slide covered after 0..1 of the time: speeding up, then braking on the flat end. */
  function slideWay(k) {
    const c = Math.max(0, Math.min(1, k));
    return c < 0.8 ? 0.9 * (c / 0.8) ** 2 : 0.9 + 0.1 * (1 - ((1 - c) / 0.2) ** 2);
  }

  /** The point at 0..1 of the way along a line of points { x, y, z }, by length, with its heading. */
  function along(pts, k) {
    const len = [0];
    for (let i = 1; i < pts.length; i += 1)
      len.push(
        len[i - 1] +
          Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z),
      );
    const d = Math.max(0, Math.min(1, k)) * len[len.length - 1];
    let i = 1;
    while (i < pts.length - 1 && len[i] < d) i += 1;
    const a = pts[i - 1];
    const b = pts[i];
    const t = len[i] > len[i - 1] ? (d - len[i - 1]) / (len[i] - len[i - 1]) : 1;
    const flat = Math.hypot(b.x - a.x, b.z - a.z);
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
      heading: Math.atan2(b.x - a.x, b.z - a.z),
      slope: Math.atan2(a.y - b.y, flat),
    };
  }

  KQ.Sim.PlayRide = {
    KINDS,
    ROUND,
    TOTAL,
    create,
    occupy,
    push,
    liveliness,
    step,
    round,
    slideWay,
    along,
  };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
