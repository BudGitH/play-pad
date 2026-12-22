// AC-14's yardstick: judges the Kampung Quest frame time relative to the speed of the machine it ran on.
//
// The 4x-throttled frame is wall-clock time and CI runners differ: the same game code read 16 to 31 ms on ten runners.
// A fixed calibration frame (its own small three.js scene, never the game's) is therefore drawn before and after every
// game frame, in the same page and under the same throttle. A straight line turns its cost into the frame time the
// unchanged game is expected to take on this machine, and the measured frame is judged against that.
// Why a line and not a plain ratio, and how the numbers were found: features/kampung-quest-ac14-calibration/.
//
// Browser side (passed to page.evaluate): installCalibration, sampleFrames, slowFrames.
// Node side (pure, tests/kampung-quest/frame-calibration.test.mjs): expectedMs, judgeFrames, explain.

/** The AC-14 goal, 50 fps (20 ms), and the 27 ms limit judged until 2026-12-22. Logged for the record, not judged. */
export const NOMINAL = { targetMs: 20, limitMs: 27 };

/**
 * What the game's frame cost at 4x throttle on 2026-12-22, in ms: base + perCal x calibration frame.
 * Least-squares line over the 40 plain first-attempt rows of ten CI runners, Probes run 51117725630.
 * To re-derive: `node tools/ac14-harvest.mjs <run id>` prints both numbers; requirements.md says when that is allowed.
 */
export const BASELINE = { base: 5.92, perCal: 2.67 };

/**
 * A frame is too slow above this multiple of the expected time.
 * It lies midway between the noise and the self-check when each runner is judged by a line fitted on the other nine:
 * highest plain row 1.14, lowest slowed row 1.25.
 */
export const REL_LIMIT = 1.2;

/**
 * Calibration times the line may be used for: the sampled 3.16 to 8.97 ms with 10 % added at each end.
 * Outside it the line is a guess, so the test fails and says so.
 */
export const CAL_RANGE_MS = { min: 2.8, max: 9.9 };

/** Game frames timed per scene: rounds x frames, as before the calibration. */
export const SAMPLES = { rounds: 3, frames: 25 };

/**
 * The work the self-check adds to every game frame, in calibration frames. By the line above that is 36 % of the
 * expected frame on the fastest sampled runner and 49 % on the slowest.
 * Do not change it without a new CI sample: REL_LIMIT was chosen from rows slowed by exactly this much.
 */
export const PROOF_SLOWDOWN = 1.63;

/** Browser side: build the calibration scene and warm it up (compile its shader, let the JIT settle). Unthrottled. */
export function installCalibration(warmUp = 80) {
  const T = window.THREE;
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // same scene every time
  const renderer = new T.WebGLRenderer({ antialias: false });
  renderer.setSize(8, 8, false);
  const gl = renderer.getContext();
  const px = new Uint8Array(4);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 500);
  camera.position.z = 60;
  scene.add(new T.DirectionalLight(0xffffff, 1));
  let group = scene;
  for (let i = 0; i < 240; i += 1) {
    if (i % 8 === 0) scene.add((group = new T.Group()));
    const material = new T.MeshLambertMaterial({ color: (i * 7919) & 0xffffff });
    const mesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), material);
    mesh.position.set(rnd() * 20 - 10, rnd() * 20 - 10, rnd() * 20 - 10);
    group.add(mesh);
  }
  /** Milliseconds of main-thread time to draw the scene once; the GPU is drained untimed, as for a game frame. */
  window.__calFrame = () => {
    const t0 = performance.now();
    renderer.render(scene, camera);
    const ms = performance.now() - t0;
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return ms;
  };
  for (let i = 0; i < warmUp; i += 1) window.__calFrame();
}

/**
 * Browser side: time the game's CPU frame (sim + render submit) at the current scene, with a calibration frame
 * before the first and after every one. Returns: rounds of { frame: ms[n], cal: ms[n + 1] }.
 */
export function sampleFrames({ rounds, frames }) {
  const G = window.KQ.Game;
  const gl = G.S.renderer.getContext();
  const px = new Uint8Array(4);
  const out = [];
  for (let round = 0; round < rounds; round += 1) {
    const frame = [];
    const cal = [window.__calFrame()];
    for (let i = 0; i < frames; i += 1) {
      const t0 = performance.now();
      G.Loop.frame(1 / 30, false);
      frame.push(performance.now() - t0);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // drain the GPU, untimed
      cal.push(window.__calFrame());
    }
    out.push({ frame, cal });
  }
  return out;
}

/**
 * Browser side: make every game frame dearer by plain JS work worth `calFrames` calibration frames, as a real
 * main-thread regression would. Wraps Loop.frame from outside; the game's code is untouched.
 * Sized on the spot, under the throttle in force, because the work must cost the same share on any machine.
 */
export function slowFrames(calFrames) {
  const m = new Float32Array(16).fill(0.25);
  const out = new Float32Array(16);
  /** Multiply 4x4 matrices `n` times. */
  const burn = (n) => {
    for (let k = 0; k < n; k += 1) {
      for (let i = 0; i < 16; i += 1) {
        const row = i & 12;
        const col = i & 3;
        out[i] = m[row] * m[col] + m[row + 1] * m[col + 4] + m[row + 2] * m[col + 8];
      }
    }
  };
  const BLOCK = 20_000;
  const timed = (fn) => {
    const t0 = performance.now();
    fn();
    return performance.now() - t0;
  };
  for (let i = 0; i < 20; i += 1) burn(BLOCK); // let the JIT settle before sizing
  const cal = [];
  const block = [];
  for (let i = 0; i < 25; i += 1) {
    cal.push(window.__calFrame());
    block.push(timed(() => burn(BLOCK)));
  }
  const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];
  const size = Math.round((BLOCK * calFrames * median(cal)) / median(block));
  const Loop = window.KQ.Game.Loop;
  const real = Loop.frame;
  Loop.frame = (dt, skipRender) => {
    real(dt, skipRender);
    burn(size);
  };
}

const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const round = (value, digits = 2) => Number(value.toFixed(digits));

/** Share of the frame / calibration pairs dropped at each end, so a hiccup inside one frame does not count. */
const TRIM = 0.1;

/**
 * Pair each game frame with the mean of the calibration frames before and after it, and drop the odd pairs.
 * Returns: { frame, cal }[] without the TRIM lowest and highest frame / cal.
 */
function steadyPairs(rounds) {
  const pairs = rounds.flatMap(({ frame, cal }) =>
    frame.map((ms, i) => ({ frame: ms, cal: (cal[i] + cal[i + 1]) / 2 })),
  );
  pairs.sort((a, b) => a.frame / a.cal - b.frame / b.cal);
  const cut = Math.floor(pairs.length * TRIM);
  return pairs.slice(cut, pairs.length - cut);
}

/** The frame time the baseline line gives for a machine whose calibration frame costs `calMs`. */
export const expectedMs = (calMs, { base, perCal } = BASELINE) => base + perCal * calMs;

/**
 * Judge one scene's samples (from sampleFrames) against the frame time expected on this machine.
 * Business rule: game and calibration are averaged over the SAME pairs. A machine that changes speed half-way then
 * slows both alike; two separate medians can each land on a different speed (that gave a false alarm).
 * Returns: { ms, calMs, ratio, expectedMs, rel, budgetMs, bestRoundMs, drift, targetMs, limitMs, verdict }
 *   rel          ms / expectedMs: 1.1 = 10 % slower than the baseline. The number to compare between runs.
 *   budgetMs     the slowest frame that passes on this machine
 *   bestRoundMs  the lowest round median, the number AC-14 judged before the calibration (for old logs)
 *   drift        slowest / fastest round of the calibration, minus 1. Reported, not judged.
 *   targetMs, limitMs  NOMINAL, for the record
 *   verdict      "pass" | "slow" | "out-of-range"
 */
export function judgeFrames(rounds) {
  const pairs = steadyPairs(rounds);
  const mean = (key) => pairs.reduce((sum, pair) => sum + pair[key], 0) / pairs.length;
  const ms = mean("frame");
  const calMs = mean("cal");
  const calRounds = rounds.map(({ cal }) => median(cal));
  const expected = expectedMs(calMs);
  const rel = ms / expected;
  const inRange = calMs >= CAL_RANGE_MS.min && calMs <= CAL_RANGE_MS.max;
  return {
    ms: round(ms),
    calMs: round(calMs),
    ratio: round(ms / calMs, 3),
    expectedMs: round(expected),
    rel: round(rel, 3),
    budgetMs: round(expected * REL_LIMIT),
    bestRoundMs: round(Math.min(...rounds.map(({ frame }) => median(frame)))),
    drift: round(Math.max(...calRounds) / Math.min(...calRounds) - 1),
    ...NOMINAL,
    verdict: !inRange ? "out-of-range" : rel > REL_LIMIT ? "slow" : "pass",
  };
}

/** One sentence for a failed assertion. `onCi` picks the advice for a machine outside the range. */
export function explain(row, onCi = Boolean(process.env.CI)) {
  if (row.verdict === "out-of-range") {
    const what = `machine out of range: calibration ${row.calMs} ms, sampled range ${CAL_RANGE_MS.min}-${CAL_RANGE_MS.max} ms, so this run says nothing about the game`;
    return onCi
      ? `${what}. BASELINE in tests/kq-frame-calibration.mjs must be re-derived for this runner class: features/kampung-quest-ac14-calibration/requirements.md`
      : `${what}. Run it on a quieter machine or in CI`;
  }
  return `frame ${row.ms} ms is ${row.rel}x the ${row.expectedMs} ms expected on this machine (allowed ${REL_LIMIT}x = ${row.budgetMs} ms)`;
}
