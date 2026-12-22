// Unit tests for tools/ac14-harvest.mjs: which log lines count, and the numbers made of them. Run: npm run test:tools
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  correlation,
  jobCalMs,
  judge,
  median,
  parseSamples,
  summarise,
  variation,
} from "./ac14-harvest.mjs";

const T = "2026-12-22T10:00:00.0000000Z ";
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

/** A row as measureRow logs it. */
const row = (calMs, ratio, more = {}) => ({
  tier: "low",
  scene: "hawker",
  ms: calMs * ratio,
  calMs,
  ratio,
  refMs: ratio * 5.8,
  verdict: "pass",
  ...more,
});
const slowed = (calMs, ratio) => row(calMs, ratio, { proof: "slowed", verdict: "slow" });
const sample = (r) => `${T}AC14-CAL ${JSON.stringify(r)}`;
/** The line Playwright's `list` reporter prints when a test ends (copied from 1.65 with CI=1). */
const end = (mark, title) =>
  `${T}  ${mark}  7 [kampung-quest] › tests/kampung-quest-ac.spec.mjs:1129:1 › ${title} (1.4m)`;

test("rows of a retry are left out; the first attempt counts although it failed", () => {
  const log = [
    `\uFEFF${T}== stride step 2/3: tests/kampung-quest-ac.spec.mjs`,
    sample(row(6, 4)),
    sample(row(6, 5, { scene: "mosque (Maghrib prayer)", verdict: "slow" })),
    end("✘", "AC-14 @slow main-thread frame"),
    sample(row(9, 4)),
    end("✓", "AC-14 @slow main-thread frame (retry #1)"),
    `${T}::error file=x::    > 5 |  console.log("AC14-CAL " + JSON.stringify(row));`,
    sample(slowed(6, 5.5)),
    end("✓", "AC-14 @slow self-check"),
    sample(row(7, 4)), // the job was cancelled here
  ].join("\r\n");
  const { rows, retried, unfinished } = parseSamples(log);
  assert.deepEqual(
    rows.map((r) => [r.calMs, r.ratio, r.proof]),
    [
      [6, 4, undefined],
      [6, 5, undefined],
      [6, 5.5, "slowed"],
    ],
  );
  assert.deepEqual([retried, unfinished], [1, 1]);
  assert.deepEqual(parseSamples(end("✓", "another leg")).rows, []);
});

test("median, variation and correlation", () => {
  assert.equal(median([9, 1, 3]), 3);
  assert.equal(median([4, 1, 3, 9]), 3.5);
  near(variation([2, 4, 6]), 0.5);
  assert.ok(Number.isNaN(variation([2])));
  near(
    correlation([
      [1, 2],
      [2, 4],
      [3, 6],
    ]),
    1,
  );
  near(
    correlation([
      [1, 1],
      [2, 0],
      [3, 1],
    ]),
    0,
  );
});

test("the reference is the median of the job means, and slowed rows take no part in it", () => {
  const jobs = [
    { rows: [row(4, 4), row(6, 4), slowed(50, 6)] },
    { rows: [row(6, 4.2), row(6, 4.1)] },
    { rows: [row(9, 3.9, { verdict: "out-of-range" })] },
    { rows: [slowed(1, 5.5)] },
  ];
  assert.equal(jobCalMs(jobs[0]), 5);
  assert.equal(jobCalMs(jobs[3]), null);
  const summary = summarise(jobs);
  assert.equal(summary.jobs, 3);
  assert.equal(summary.reference, 6);
  near(summary.plainMaxMs, 4.2 * 6); // by the proposed reference, not the logged refMs
  near(summary.slowedMinMs, 5.5 * 6);
  assert.equal(summary.outOfRange, 1);
  assert.deepEqual(
    summary.scenes.map(({ scene, proof, count }) => [scene, proof, count]),
    [
      ["low hawker", false, 5],
      ["low hawker (slowed)", true, 2],
    ],
  );
  assert.throws(() => summarise([jobs[3]]), /no AC14-CAL line of a plain/);
});

test("each threshold of the requirements passes and fails by itself", () => {
  const scene = (cv, proof = false) => ({ scene: "s", proof, count: 10, cv, r: 0 });
  const good = {
    jobs: 10,
    scenes: [scene(0.08), scene(0.2, true)], // a slowed scene's spread is not judged
    plainMaxMs: 24.5,
    slowedMinMs: 29.5,
  };
  const failed = (change) => judge({ ...good, ...change }).map(({ ok }) => ok);
  assert.deepEqual(failed({}), [true, true, true, true]);
  assert.deepEqual(failed({ jobs: 9 }), [false, true, true, true]);
  assert.deepEqual(failed({ scenes: [scene(0.081)] }), [true, false, true, true]);
  assert.deepEqual(failed({ scenes: [scene(0.01), scene(NaN)] }), [true, false, true, true]);
  assert.deepEqual(failed({ plainMaxMs: 24.6 }), [true, true, false, true]);
  assert.deepEqual(failed({ slowedMinMs: 29.4 }), [true, true, true, false]);
  assert.deepEqual(failed({ slowedMinMs: null }), [true, true, true, false]);
});
