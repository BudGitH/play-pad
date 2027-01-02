/* ============================================================================
 * FILE: flock-fits.js
 * PURPOSE: The mad moments of the roosters and geese (KQ.Sim.FlockFits): dashing past the hero, spinning after the own
 *          tail, jumping with beating wings, screaming, chasing one another, zigzag. No THREE, no DOM.
 * BUSINESS CONTEXT: features/kampung-quest-flock/requirements.md (AC-F16): the owner wants them hysterical, and the more
 *   of them there are, the madder they get.
 * HOW IT WORKS: between two fits a bird runs as flock-move.js says. A fit gives it another place to run to for a second or
 *   two, or makes it jump; `rage` (0..1, from the size of the gang) shortens the calm between fits. Each bird draws its
 *   own numbers from its seed, so a test sees the same every time.
 * DEPENDENCIES: none; called by flock-move.js. HOW TO TEST: npm run test:kq (flock-fits.test.mjs).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  /** The gang at which the rage is full. */
  const FULL = 16;
  /** Seconds of calm between two fits: [least, most] at no rage and at full rage. */
  const CALM = { low: [1.2, 3], high: [0.1, 0.7] };
  /** A jump: pulled down softly (m/s2), since the wings beat. */
  const FALL = 7.5;
  /** Round a hero who stands, after one who runs, and before a gate: what they may do there. */
  const MENU = {
    stand: ["dash", "spin", "hop", "scream", "pester", "dash", "hop"],
    flee: ["zigzag", "leap", "zigzag", "pester", "leap"],
    gate: ["hop", "scream", "hop", "spin"],
  };
  /** Seconds each lasts. */
  const LASTS = {
    dash: 1.5,
    spin: 1.7,
    hop: 1.5,
    scream: 1.1,
    pester: 1.8,
    zigzag: 1.7,
    leap: 0.9,
  };

  /** The bird's next number, 0..1. */
  function draw(b) {
    b.luck = ((b.luck === undefined ? b.seed * 7.13 + b.id * 0.37 : b.luck) * 9.31 + 0.137) % 1;
    return b.luck;
  }

  /** How mad a gang of n is. */
  const rage = (n) => Math.min(1, 0.25 + (0.75 * Math.max(0, n - 2)) / (FULL - 2));

  /** Seconds until the next fit. */
  function calm(b, mad) {
    const [lo, hi] = [0, 1].map((k) => CALM.low[k] + (CALM.high[k] - CALM.low[k]) * mad);
    return lo + (hi - lo) * draw(b);
  }

  /** Where a dash ends: past the hero on one side, well out on the far one. */
  function farSide(b, hero) {
    const a = Math.atan2(hero.x - b.x, hero.z - b.z) + (draw(b) < 0.5 ? 1 : -1) * 0.45;
    const r = Math.hypot(hero.x - b.x, hero.z - b.z) + 2.6 + 1.6 * draw(b);
    return { x: b.x + Math.sin(a) * r, z: b.z + Math.cos(a) * r, v: 7 };
  }

  /** Begin a fit. */
  function begin(b, name, hero) {
    b.fit = { name, t: 0, way: draw(b) < 0.5 ? 1 : -1, x: b.x, z: b.z, h: b.h };
    if (name === "dash") b.fit.to = farSide(b, hero);
    if (name === "scream") b.call = LASTS.scream;
  }

  /** Off the ground with this speed (m/s), if it stands on it. */
  function jump(b, v) {
    if (!b.up) b.rise = v;
  }

  /** Up and down again. */
  function fly(b, dt) {
    if (!b.up && !(b.rise > 0)) return;
    b.rise -= FALL * dt;
    b.up = Math.max(0, (b.up || 0) + b.rise * dt);
    if (b.up === 0) b.rise = 0;
  }

  /** The place a bird in a fit wants, from the place `to` it would have; birds = the whole gang. */
  const GO = {
    dash: (b) => b.fit.to,
    spin(b) {
      const a = b.fit.h + b.fit.way * (b.fit.t * 5.2 + 0.9);
      return { x: b.fit.x + Math.sin(a) * 0.6, z: b.fit.z + Math.cos(a) * 0.6, v: 2.6 };
    },
    hop(b) {
      jump(b, 2.1 + 0.9 * b.seed);
      return { x: b.x, z: b.z, v: 0 };
    },
    scream: (b) => ({ x: b.x, z: b.z, v: 0 }),
    pester(b, to, birds) {
      const o = birds[(birds.indexOf(b) + 1) % birds.length];
      return o === b ? to : { x: o.x - Math.sin(o.h) * 0.5, z: o.z - Math.cos(o.h) * 0.5, v: o.v };
    },
    zigzag(b, to, birds, hero) {
      const s = Math.sin(b.fit.t * 7) * 0.9 * b.fit.way;
      return { x: to.x + Math.cos(hero.h) * s, z: to.z - Math.sin(hero.h) * s, v: to.v };
    },
    leap(b, to) {
      jump(b, 2.5 + 0.9 * b.seed);
      return to;
    },
  };

  /**
   * One step of a bird's madness.
   * @param {object} b the bird, @param {{x, z, v}} to the place it would run to
   * @param {{birds: object[], hero: {x, z, h, v}, menu: string|null}} now menu = a key of MENU, null: it behaves
   * @returns {{x, z, v}} where it runs now; sets b.mad (0..1, for the body) and b.up (m over the ground)
   */
  function step(b, to, now, dt) {
    fly(b, dt);
    if (!now.menu) {
      b.fit = null;
      b.mad = 0;
      return to;
    }
    const mad = rage(now.birds.length);
    b.mad = mad;
    b.calm = (b.calm === undefined ? calm(b, mad) : b.calm) - (b.fit ? 0 : dt);
    if (!b.fit && b.calm <= 0) {
      const menu = MENU[now.menu];
      begin(b, menu[Math.floor(draw(b) * menu.length)], now.hero);
    }
    if (!b.fit) return to;
    b.fit.t += dt;
    if (b.fit.t > LASTS[b.fit.name] || !MENU[now.menu].includes(b.fit.name)) {
      b.fit = null;
      b.calm = calm(b, mad);
      return to;
    }
    return GO[b.fit.name](b, to, now.birds, now.hero);
  }

  /** How much faster than usual it runs and turns now. */
  const haste = (b) => 1 + 0.35 * (b.mad || 0) * (b.fit ? 1 : 0.4);

  KQ.Sim.FlockFits = { FULL, MENU, LASTS, rage, step, haste };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
