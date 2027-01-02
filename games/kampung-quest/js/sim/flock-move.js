/* ============================================================================
 * FILE: flock-move.js
 * PURPOSE: Where each rooster and goose of the flock runs (KQ.Sim.FlockMove). No THREE, no DOM.
 * BUSINESS CONTEXT: features/kampung-quest-flock/requirements.md (AC-F4, F7, F8, F11, F14): they come round the hero
 *   without ever being in the way, stop at a mosque's gate and at the lift, and wander off in the end.
 * HOW IT WORKS: each bird has a place it wants to be (behind a running hero, on a ring round one who stands, in a row at a
 *   gate), turns toward it no faster than a bird can and runs where it looks, so its path is always a curve. One that cannot
 *   see its place follows the hero's own trail; one that is lost says so (`lost`) and the game sets it down anew.
 * DEPENDENCIES: flock-fits.js (their mad moments); the walls come in as functions. HOW TO TEST: npm run test:kq (flock-move.test.mjs).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const TAU = Math.PI * 2;

  /** What a kind can do: walk and run (m/s), how fast it gathers speed (m/s2), how wide it is (m, at size 1). */
  const KIND = {
    rooster: { walk: 1.5, run: 6.5, rush: 13, wide: 0.24 },
    goose: { walk: 1.1, run: 5.9, rush: 9, wide: 0.3 },
  };
  /** Nobody comes nearer to the hero than this (m). */
  const ROOM = 0.72;
  /** A hero faster than this (m/s) is running away: they follow; one slower is circled. */
  const FLEES = 1;
  /** A hero faster than this (m/s) rides or drives: nobody overtakes. */
  const FAST = 6.5;
  /** The lane (m) that stays open ahead of a hero who runs: to each side, and how far. */
  const LANE = { half: 0.85, long: 4.5 };
  /** Metres between the crumbs of the hero's trail, and how many are kept. */
  const CRUMB = 1.1;
  const TRAIL = 60;
  /** Seconds between two looks for a free line; seconds without one, or metres away, until a bird is lost. */
  const LOOK = 0.35;
  const LOST_S = 4;
  const LOST_M = 42;

  const Fits = () => KQ.Sim.FlockFits;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** An angle brought to -PI..PI. */
  const wrap = (a) => a - TAU * Math.round(a / TAU);

  /** A bird of a kind and size at a place. `seed` 0..1 gives it its own habits. */
  function bird(id, kind, size, at, seed) {
    const own = { id, kind, size, seed, x: at.x, z: at.z, h: at.h || 0, v: 0, turn: 0, acc: 0 };
    return Object.assign(own, {
      look: 0,
      at: null,
      sees: true,
      blind: 0,
      wait: seed * LOOK,
      gone: false,
      lost: false,
    });
  }

  /** A new flock: the birds and the hero's trail. */
  const create = () => ({ birds: [], trail: [], t: 0, left: 0 });

  /** Remember where the hero went. */
  function lay(W, hero) {
    const last = W.trail[W.trail.length - 1];
    if (last && Math.hypot(last.x - hero.x, last.z - hero.z) < CRUMB) return;
    W.trail.push({ x: hero.x, z: hero.z });
    if (W.trail.length > TRAIL) W.trail.shift();
  }

  /** The place beside and behind a hero who runs: a fan that leaves the way ahead open. */
  function chasing(b, i, n, hero) {
    const side = i % 2 ? 1 : -1;
    const k = n > 1 ? Math.floor(i / 2) / Math.max(1, Math.ceil(n / 2) - 1 || 1) : 0;
    const rows = Math.max(3, Math.ceil(n / 5)); // a big gang is a deep one
    const a = hero.h + Math.PI + side * (0.28 + 1.0 * k);
    const r = 1.35 + 0.55 * (i % rows) + 0.35 * b.seed;
    const lead = 0.22 * hero.v;
    return {
      x: hero.x + Math.sin(a) * r + Math.sin(hero.h) * lead,
      z: hero.z + Math.cos(a) * r + Math.cos(hero.h) * lead,
      v: hero.v,
    };
  }

  /** The place on the ring round a hero who stands; now and then one darts in. `hold`: they keep off and wait. */
  function circling(W, b, i, n, hero, hold) {
    const way = b.kind === "goose" ? -1 : 1;
    const ring =
      (b.kind === "goose" ? 2.05 : 1.5) +
      0.3 * b.seed +
      (hold ? 2.4 : 0) +
      0.55 * Math.floor(i / 8);
    const spin = hold ? 0 : 0.42;
    const a = (i / n) * TAU + way * W.t * spin + 0.5 * Math.sin(W.t * 0.7 + b.seed * 9);
    const dart = hold ? 0 : Math.max(0, Math.sin(W.t * 1.3 + b.seed * 40) - 0.8) * 2.4;
    const r = ring - dart;
    return { x: hero.x + Math.sin(a) * r, z: hero.z + Math.cos(a) * r, v: ring * spin };
  }

  /** The place before a gate {x, z, h: the way out, w: its width}: a loose row that paces and peeks. */
  function pacing(W, b, i, n, gate) {
    const per = Math.max(2, Math.round(gate.w / 0.75));
    const row = Math.floor(i / per);
    const here = Math.min(per, n - row * per);
    const slow = Math.sin(W.t * (0.25 + 0.2 * b.seed) + b.seed * 20);
    const along = ((i % per) - (here - 1) / 2) * 0.8 + clamp(slow * 1.6, -0.9, 0.9);
    const out = 0.75 + row * 0.95 + 0.25 * b.seed;
    const [s, c] = [Math.sin(gate.h), Math.cos(gate.h)];
    return { x: gate.x + s * out + c * along, z: gate.z + c * out - s * along, v: 0 };
  }

  /** Seconds they stand and look at one another before they go: the first one turns away first. */
  const puzzled = (W, b) => W.left < 1.1 + 1.4 * b.seed;

  /** Where the bird wants to be now. */
  function wanted(W, b, i, now) {
    const n = W.birds.length;
    if (now.mode === "warn" || (now.mode === "leave" && puzzled(W, b)))
      return { x: b.x, z: b.z, v: 0 };
    if (now.mode === "leave")
      return { x: b.x + Math.sin(b.off) * 6, z: b.z + Math.cos(b.off) * 6, v: 1 };
    if (now.mode === "wait" && now.gate) return pacing(W, b, i, n, now.gate);
    if (now.hold || now.hero.v < FLEES) return circling(W, b, i, n, now.hero, now.hold);
    return chasing(b, i, n, now.hero);
  }

  /** Look for a free line to the place now and then; without one, the newest crumb in sight, else the next one known. */
  function findWay(W, b, to, now, dt) {
    b.wait -= dt;
    if (b.wait <= 0) {
      b.wait = LOOK;
      b.sees = now.clear(b, to);
      b.at = null;
      for (let i = W.trail.length - 1; !b.sees && !b.at && i >= 0; i -= 1)
        if (now.clear(b, W.trail[i])) b.at = W.trail[i];
    }
    b.blind = b.sees || b.at ? 0 : b.blind + dt;
    return b.sees || !b.at ? to : { x: b.at.x, z: b.at.z, v: 4 };
  }

  /** Where it looks (from straight ahead): at the hero; when it is over at its neighbour, then wherever it goes. */
  function lookOf(W, b, i, now) {
    const leaves = now.mode === "leave";
    if (leaves && !puzzled(W, b)) return 0.5 * Math.sin(W.t + b.seed * 20);
    const at = leaves ? W.birds[i % 2 ? i - 1 : (i + 1) % W.birds.length] : now.hero;
    return clamp(wrap(Math.atan2(at.x - b.x, at.z - b.z) - b.h), -1.5, 1.5);
  }

  /** How fast it wants to go, `d` metres from a place that moves at to.v. */
  function paceFor(b, d, to, now) {
    const K = KIND[b.kind];
    if (now.mode === "warn") return 0;
    if (now.mode === "leave") return to.v === 0 ? 0 : K.walk * (0.8 + 0.5 * b.seed);
    const most =
      now.hero.v > FAST ? Math.min(now.hero.v * 1.18, 11.5) : K.run * (0.95 + 0.1 * b.seed);
    return clamp(to.v + (d - 0.22) * 2.4, 0, most);
  }

  /** What a bird may do in its mad moments now (flock-fits.js); null: it behaves. */
  function madness(now) {
    if (now.calm || now.hold) return null;
    if (now.mode === "wait") return now.gate ? "gate" : null;
    if (now.mode !== "chase") return null;
    return now.hero.v < FLEES ? "stand" : "flee";
  }

  /** Turn and run: a fast bird turns in a wide curve, one that has arrived turns on the spot to the hero. */
  function run(b, to, now, dt) {
    const d = Math.hypot(to.x - b.x, to.z - b.z);
    const still = d < 0.25 && to.v < 0.3;
    const goal = still
      ? Math.atan2(now.hero.x - b.x, now.hero.z - b.z)
      : Math.atan2(to.x - b.x, to.z - b.z);
    const off = wrap(goal - b.h);
    const most = b.v > 3 ? 5.2 : 7.5;
    const quick = Fits().haste(b);
    const turn = clamp(off * 7 * quick, -most * quick, most * quick);
    b.turn += (turn - b.turn) * Math.min(1, dt * 12);
    b.h = wrap(b.h + b.turn * dt);
    const ahead = clamp(Math.cos(off) * 1.25, 0.12, 1); // slows down to come round
    const want = still ? 0 : paceFor(b, d, to, now) * (now.hero.v > FAST ? 1 : quick) * ahead;
    const K = KIND[b.kind];
    const was = b.v;
    b.v = clamp(want, b.v - K.rush * 1.5 * dt, b.v + K.rush * dt);
    b.acc = dt > 0 ? (b.v - was) / dt : 0;
    b.x += Math.sin(b.h) * b.v * dt;
    b.z += Math.cos(b.h) * b.v * dt;
  }

  /** Away from a point, when nearer than r. */
  function keepOff(b, x, z, r, k) {
    const dx = b.x - x;
    const dz = b.z - z;
    const d = Math.hypot(dx, dz);
    if (d >= r || d < 1e-6) return;
    b.x += (dx / d) * (r - d) * k;
    b.z += (dz / d) * (r - d) * k;
  }

  /** Aside from the way of a hero who runs: a lane ahead of him stays open. */
  function giveWay(b, hero) {
    const [s, c] = [Math.sin(hero.h), Math.cos(hero.h)];
    const [dx, dz] = [b.x - hero.x, b.z - hero.z];
    const ahead = dx * s + dz * c;
    const aside = dx * c - dz * s;
    if (ahead < 0 || ahead > LANE.long || Math.abs(aside) > LANE.half) return;
    const k = (aside < 0 ? -LANE.half : LANE.half) - aside;
    b.x += c * k * 0.5;
    b.z -= s * k * 0.5;
  }

  /** Room between them, round the hero and round people; out of walls and of the places that are not theirs. */
  function makeRoom(W, b, now) {
    const mine = KIND[b.kind].wide * b.size;
    W.birds.forEach(
      (o) => o !== b && keepOff(b, o.x, o.z, (mine + KIND[o.kind].wide * o.size) * 1.15, 0.3),
    );
    now.people.forEach((p) => keepOff(b, p.x, p.z, mine + 0.3, 0.5));
    if (!now.hidden) keepOff(b, now.hero.x, now.hero.z, ROOM, 1);
    if (!now.hidden && now.hero.v >= FLEES) giveWay(b, now.hero);
    now.solid(b, mine);
    now.zones.forEach((q) => outOf(b, q, mine + 0.12));
  }

  /** Out of a box {minX, maxX, minZ, maxZ} by the nearest side. */
  function outOf(b, q, r) {
    const gaps = [b.x - q.minX + r, q.maxX - b.x + r, b.z - q.minZ + r, q.maxZ - b.z + r];
    if (Math.min(...gaps) <= 0) return;
    const k = gaps.indexOf(Math.min(...gaps));
    if (k === 0) b.x = q.minX - r;
    else if (k === 1) b.x = q.maxX + r;
    else if (k === 2) b.z = q.minZ - r;
    else b.z = q.maxZ + r;
  }

  /** Off it goes: every bird its own way, away from the hero, wandering a little. */
  function wander(W, b, i, now, dt) {
    if (b.off === undefined)
      b.off = Math.atan2(b.x - now.hero.x, b.z - now.hero.z) + (b.seed - 0.5) * 1.6 + 0.3 * (i % 3);
    b.off += Math.sin(W.t * 0.6 + b.seed * 30) * 0.5 * dt;
    if (b.wait <= 0 && !b.sees) b.off += 1.9; // a wall: try another way
    b.gone = Math.hypot(b.x - now.hero.x, b.z - now.hero.z) > 24;
  }

  /**
   * One step of the flock.
   * @param {object} W from create()
   * @param {number} dt seconds
   * @param {object} now { mode, hero: {x, z, h, v}, hold (a scene has the hero: keep off), hidden (the hero is not in the
   *   street), calm (less motion: no mad moments), gate | null, zones: [box], people: [{x, z}], clear(a, b), solid(pos, r) }
   */
  function step(W, dt, now) {
    W.t += dt;
    W.left = now.mode === "leave" ? W.left + dt : 0;
    if (!now.hidden) lay(W, now.hero);
    const menu = madness(now);
    W.birds.forEach(function (b, i) {
      if (now.mode === "leave") wander(W, b, i, now, dt);
      else b.off = undefined;
      const place = wanted(W, b, i, now);
      const way = findWay(W, b, place, now, dt);
      const to = Fits().step(b, way, { birds: W.birds, hero: now.hero, menu }, dt);
      run(b, to, now, dt);
      makeRoom(W, b, now);
      b.look = lookOf(W, b, i, now);
      const far = Math.hypot(place.x - b.x, place.z - b.z);
      b.lost = now.mode !== "leave" && now.mode !== "warn" && (b.blind > LOST_S || far > LOST_M);
    });
    W.birds = W.birds.filter((b) => !b.gone);
  }

  /**
   * A place to come from: 15 to 22 m off on the side `i` of n, free, and with a free line to the hero or the trail.
   * @param {(x, z) => boolean} free is there room, @param {object} now as in step, @returns {{x, z, h}|null}
   */
  function entrance(W, i, n, now, free) {
    const tries = 36;
    for (let k = 0; k < tries; k += 1) {
      const r = 21 - (k / tries) * 13;
      const a = now.hero.h + Math.PI + (i % 2 ? 1 : -1) * (0.35 + 0.5 * (i / n)) + k * 2.399;
      const at = { x: now.hero.x + Math.sin(a) * r, z: now.hero.z + Math.cos(a) * r };
      const h = a + Math.PI;
      if (free(at.x, at.z) && now.clear(at, now.hero)) return Object.assign(at, { h });
    }
    const crumb = W.trail[Math.max(0, W.trail.length - 14)];
    return crumb && free(crumb.x, crumb.z) ? { x: crumb.x, z: crumb.z, h: now.hero.h } : null;
  }

  KQ.Sim.FlockMove = { KIND, ROOM, LOST_M, create, bird, step, entrance, wrap };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
