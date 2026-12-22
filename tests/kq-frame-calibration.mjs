// AC-14's yardstick: judges the Kampung Quest frame time relative to the speed of the machine it ran on.
//
// The 4x-throttled frame is wall-clock time and CI runners differ, so the same game code read 19 to 30 ms against a
// 27 ms limit. A fixed calibration frame (its own small three.js scene, never the game's) is therefore drawn before
// and after every game frame, in the same page and under the same throttle, and the limit is scaled by its cost.
// Why a three.js scene and not plain arithmetic: features/kampung-quest-ac14-calibration/test-plan.md (measured).
//
// Browser side (passed to page.evaluate): installCalibration, sampleFrames, slowFrames.
// Node side (pure, tests/kampung-quest/frame-calibration.test.mjs): judgeFrames.

/** The AC-14 target is 50 fps (20 ms); 35 % on top for noise makes the limit 27 ms (37 fps) on the reference machine. */
export const FRAME_LIMIT_MS = (1000 / 50) * 1.35;

/**
 * PROVISIONAL: what the calibration frame costs at 4x throttle on the machine where 27 ms is the limit.
 * Derivation: the median CI run of 2026-12-22 read 23.1 ms on its slowest row (five runs: 22.3, 22.6, 23.1, 28.1,
 * 28.8), and on a dev container the slowest row costs 4.0 calibration frames: 23.1 / 4.0 = 5.8 ms.
 * The 4.0 is from ONE machine type. Replace this from CI's AC14-CAL lines: requirements.md of the feature says how.
 */
export const CAL_REFERENCE_MS = 5.8;

/**
 * How much slower (or faster) than the reference a machine may be. Outside this the run proves nothing, so the test
 * fails and says so. Wider off CI: a busy dev container reads 1.5 to 3, and the ratio was measured to hold there.
 */
export const SPEED_RANGE = { min: 0.6, max: process.env.CI ? 1.6 : 2.5 };

/** Game frames timed per scene: rounds x frames, as before the calibration. */
export const SAMPLES = { rounds: 3, frames: 25 };

/** The size of the slowdown the self-check adds: 35 % of the limit, in calibration frames. */
export const PROOF_SLOWDOWN = (0.35 * FRAME_LIMIT_MS) / CAL_REFERENCE_MS;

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

/**
 * Judge one scene's samples (from sampleFrames) against the limit scaled to this machine.
 * Business rule: game and calibration are averaged over the SAME pairs. A machine that changes speed half-way then
 * slows both alike; two separate medians can each land on a different speed (that gave a false alarm).
 * Returns: { ms, calMs, ratio, speed, budgetMs, refMs, bestRoundMs, drift, verdict }
 *   speed        calibration / reference: 1.2 = this machine is 20 % slower than the reference
 *   refMs        the frame time as the reference machine would read it: what to compare between runs
 *   bestRoundMs  the lowest round median, the number AC-14 judged before the calibration (for old logs)
 *   drift        slowest / fastest round of the calibration, minus 1. Reported, not judged.
 *   verdict      "pass" | "slow" | "out-of-range"
 */
export function judgeFrames(rounds) {
  const pairs = steadyPairs(rounds);
  const mean = (key) => pairs.reduce((sum, pair) => sum + pair[key], 0) / pairs.length;
  const ms = mean("frame");
  const calMs = mean("cal");
  const calRounds = rounds.map(({ cal }) => median(cal));
  const speed = calMs / CAL_REFERENCE_MS;
  const budgetMs = FRAME_LIMIT_MS * speed;
  const inRange = speed >= SPEED_RANGE.min && speed <= SPEED_RANGE.max;
  return {
    ms: round(ms),
    calMs: round(calMs),
    ratio: round(ms / calMs, 3),
    speed: round(speed),
    budgetMs: round(budgetMs),
    refMs: round(ms / speed),
    bestRoundMs: round(Math.min(...rounds.map(({ frame }) => median(frame)))),
    drift: round(Math.max(...calRounds) / Math.min(...calRounds) - 1),
    verdict: !inRange ? "out-of-range" : ms <= budgetMs ? "pass" : "slow",
  };
}

/** One sentence for a failed assertion. */
export function explain(row) {
  if (row.verdict === "out-of-range")
    return `machine out of range: calibration ${row.calMs} ms is ${row.speed}x the reference (allowed ${SPEED_RANGE.min}-${SPEED_RANGE.max}), so this run says nothing about the game`;
  return `frame ${row.ms} ms, budget on this machine ${row.budgetMs} ms (${row.refMs} ms against ${FRAME_LIMIT_MS} ms on the reference machine)`;
}
