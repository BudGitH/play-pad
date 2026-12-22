// Unit tests for tools/ac14-harvest.mjs: which log lines count, and the numbers made of them. Run: npm run test:tools
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  WANTED,
  fitJobs,
  fitLine,
  judge,
  leaveOneOut,
  median,
  parseArguments,
  parseSamples,
  summarise,
} from "./ac14-harvest.mjs";

const T = "2026-12-22T10:00:00.0000000Z ";
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

/** A row as measureRow logs it (the fields the tool reads). */
const row = (calMs, ms, more = {}) => ({
  tier: "low",
  scene: "hawker",
  ms,
  calMs,
  verdict: "pass",
  ...more,
});
const slowed = (calMs, ms) => row(calMs, ms, { proof: "slowed", verdict: "slow" });
/** A row on the line 5 + 3 x calMs, times `rel`. */
const onLine = (calMs, rel = 1) => row(calMs, (5 + 3 * calMs) * rel);
const sample = (r) => `${T}AC14-CAL ${JSON.stringify(r)}`;
/** The line Playwright's `list` reporter prints when a test ends (copied from 1.65 with CI=1). */
const end = (mark, title) =>
  `${T}  ${mark}  7 [kampung-quest] › tests/kampung-quest-ac.spec.mjs:1129:1 › ${title} (1.4m)`;

test("rows of a retry are left out; the first attempt counts although it failed", () => {
  const log = [
    `\uFEFF${T}== stride step 2/3: tests/kampung-quest-ac.spec.mjs`,
    sample(row(6, 24)),
    sample(row(6, 30, { scene: "mosque (Maghrib prayer)", verdict: "slow" })),
    end("✘", "AC-14 @slow main-thread frame"),
    sample(row(9, 36)),
    end("✓", "AC-14 @slow main-thread frame (retry #1)"),
    `${T}::error file=x::    > 5 |  console.log("AC14-CAL " + JSON.stringify(row));`,
    sample(slowed(6, 33)),
    end("✓", "AC-14 @slow self-check"),
    sample(row(7, 28)), // the job was cancelled here
  ].join("\r\n");
  const { rows, retried, unfinished } = parseSamples(log);
  assert.deepEqual(
    rows.map((r) => [r.calMs, r.ms, r.proof]),
    [
      [6, 24, undefined],
      [6, 30, undefined],
      [6, 33, "slowed"],
    ],
  );
  assert.deepEqual([retried, unfinished], [1, 1]);
  assert.deepEqual(parseSamples(end("✓", "another leg")).rows, []);
});

test("median and the least-squares line", () => {
  assert.equal(median([9, 1, 3]), 3);
  assert.equal(median([4, 1, 3, 9]), 3.5);
  const line = fitLine([row(1, 1), row(2, 3), row(3, 2)]);
  near(line.base, 1);
  near(line.perCal, 0.5);
  assert.throws(() => fitLine([row(6, 20), row(6, 21)]), /different calibration times/);
  assert.throws(() => fitLine([]), /different calibration times/);
});

test("the line is fitted on plain rows only; both kinds are judged by it", () => {
  const jobs = [
    { rows: [onLine(4), onLine(6), slowed(6, 23 * 1.4)] },
    { rows: [onLine(8), onLine(20)] }, // 20 ms is outside the calibration range
    { rows: [slowed(5, 20 * 1.3)] },
  ];
  const line = fitJobs(jobs);
  near(line.base, 5);
  near(line.perCal, 3);
  const summary = summarise(jobs, line);
  assert.equal(summary.jobs, 2); // the third job has no plain row
  assert.equal(summary.outside, 1);
  near(summary.plain.max, 1);
  near(summary.slowed.min, 1.3);
  near(summary.slowed.max, 1.4);
  assert.deepEqual(
    summary.scenes.map(({ scene, count }) => [scene, count]),
    [
      ["low hawker", 4],
      ["low hawker (slowed)", 2],
    ],
  );
  assert.equal(summarise([jobs[1]], line).slowed, null);
  assert.throws(() => summarise([jobs[2]], line), /no AC14-CAL line of a plain/);
});

test("leave-one-job-out judges a job by the other jobs' line, not by its own rows", () => {
  const steady = [{ rows: [onLine(4), onLine(6)] }, { rows: [onLine(5), onLine(8)] }];
  const odd = { rows: [onLine(7, 1.3), slowed(7, 26 * 1.5)] };
  const { plain, slowed: dear } = leaveOneOut([...steady, odd]);
  near(plain.max, 1.3); // a fit that included the odd job would hide part of it
  near(dear.min, 1.5);
  assert.ok(summarise([...steady, odd], fitJobs([...steady, odd])).plain.max < 1.25);
});

test("each threshold of the requirements passes and fails by itself", () => {
  const good = {
    jobs: WANTED.jobs,
    outside: 0,
    plain: { median: 1, max: WANTED.plainMax },
    slowed: { min: WANTED.slowedMin },
  };
  const results = (change, leftOut) => judge({ ...good, ...change }, leftOut).map(({ ok }) => ok);
  assert.deepEqual(results({}), [true, true, true, true, true]);
  assert.deepEqual(results({ jobs: 9 }), [false, true, true, true, true]);
  assert.deepEqual(results({ outside: 1 }), [true, false, true, true, true]);
  for (const middle of [0.94, 1.06])
    assert.deepEqual(results({ plain: { median: middle, max: 1.1 } }), [
      true,
      true,
      false,
      true,
      true,
    ]);
  assert.deepEqual(results({ plain: { median: 1, max: 1.171 } }), [true, true, true, false, true]);
  assert.deepEqual(results({ slowed: { min: 1.229 } }), [true, true, true, true, false]);
  assert.deepEqual(results({ slowed: null }), [true, true, true, true, false]);
  const leftOut = { plain: { max: 1.2 }, slowed: { min: 1.2 } };
  assert.deepEqual(results({}, leftOut), [true, true, true, true, true, false, false]);
});

test("run ids are sorted into fit and judge; a run cannot confirm itself", () => {
  assert.deepEqual(parseArguments(["1", "2", "2"]), { fit: ["1", "2"], judge: [] });
  assert.deepEqual(parseArguments(["--judge", "3"]), { fit: [], judge: ["3"] });
  assert.deepEqual(parseArguments(["--fit", "1", "2", "--judge", "3"]), {
    fit: ["1", "2"],
    judge: ["3"],
  });
  const wrong = [[], ["x"], ["--judge"], ["--fit", "--judge", "3"], ["--fit", "1", "--judge", "1"]];
  for (const args of wrong) assert.equal(parseArguments(args), null, args.join(" "));
});
