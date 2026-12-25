/* ============================================================================
 * FILE: bowling.js (sim)
 * PURPOSE: The bowling lane's rules (KQ.Sim.Bowling), without any drawing: which pins fall for a ball that comes down
 *          the lane this far from its middle, and the score of a short game of three turns, two balls each.
 * BUSINESS CONTEXT: PLAY-036 (Downtown East). Every game ends with a cheer; nobody loses.
 * CONVENTIONS: metres; a pin's x is across the lane (0 = the middle), its z the way down it. Ten pins in four rows, the
 *   head pin first: the same places as pasir-east.js `pins`.
 * DEPENDENCIES: none. HOW TO TEST: node --test tests/kampung-quest/bowling.test.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const TURNS = 3;
  /** Ball and pin together (m): a pin whose middle is nearer to the ball's line than this is hit. */
  const HIT = 0.17;
  /** A falling pin knocks over what stands within this of its own line (m), and slides at most this far sideways. */
  const SWEEP = 0.14;
  const SIDE = 0.65;
  const ROW = 0.262;

  /** The ten pins' places: [{ x, z }]. */
  const PINS = [];
  for (let row = 0; row < 4; row += 1)
    for (let i = 0; i <= row; i += 1) PINS.push({ x: (i - row / 2) * 0.3, z: row * ROW });

  /**
   * One ball. `standing`: ten booleans; `at`: the ball's distance from the lane's middle.
   * @returns {Array<{ pin: number, lean: number, t: number }>} the pins that fall, in order: which way each leans
   *   across the lane (-1..1), and how many metres down the lane it happens.
   */
  function roll(standing, at) {
    const fallen = [];
    const down = (i) => fallen.some((f) => f.pin === i);
    PINS.forEach((p, i) => {
      const off = p.x - at;
      if (standing[i] && Math.abs(off) < HIT) fallen.push({ pin: i, lean: off / HIT, t: p.z });
    });
    for (let k = 0; k < fallen.length; k += 1) {
      const a = PINS[fallen[k].pin];
      PINS.forEach((p, i) => {
        const far = p.z - a.z;
        if (!standing[i] || down(i) || far <= 0 || far > ROW * 1.5) return;
        const gap = p.x - a.x - fallen[k].lean * SIDE * far;
        if (Math.abs(gap) < SWEEP) fallen.push({ pin: i, lean: fallen[k].lean, t: p.z + 0.1 });
      });
    }
    return fallen.sort((a, b) => a.t - b.t);
  }

  /** A new game. */
  const create = () => ({
    turn: 0,
    ball: 0,
    standing: PINS.map(() => true),
    total: 0,
    done: false,
  });

  /** Play one ball: changes the game and says what happened: { fallen, count, strike, spare, fresh, done }. */
  function play(g, at) {
    if (g.done) return null;
    const fallen = roll(g.standing, at);
    fallen.forEach((f) => (g.standing[f.pin] = false));
    g.total += fallen.length;
    const clear = g.standing.every((s) => !s);
    const res = {
      fallen,
      count: fallen.length,
      strike: clear && g.ball === 0,
      spare: clear && g.ball === 1,
    };
    res.fresh = clear || g.ball === 1; // the pins are set up again
    g.ball = res.fresh ? 0 : 1;
    if (res.fresh) g.turn += 1;
    g.done = g.turn >= TURNS;
    if (res.fresh && !g.done) g.standing = PINS.map(() => true);
    return Object.assign(res, { done: g.done });
  }

  KQ.Sim.Bowling = { PINS, TURNS, roll, create, play };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
