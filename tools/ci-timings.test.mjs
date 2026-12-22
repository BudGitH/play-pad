// Unit tests for the CI balancing arithmetic (tools/ci-timings.mjs). Run: npm run test:tools
import assert from "node:assert/strict";
import { test } from "node:test";
import { LEGS } from "./ci-legs.mjs";
import {
  fitJobFactors,
  logProblem,
  packLegs,
  parseLegLog,
  unitOf,
  unitSeconds,
  unsuccessfulJobs,
} from "./ci-timings.mjs";

const at = (second) => new Date(Date.UTC(2026, 0, 1, 0, 0, second)).toISOString();
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`);

/** A job that timed tests: { title: seconds }. */
const job = (key, run, seconds) => ({
  key,
  run,
  scripts: [],
  tests: Object.entries(seconds).map(([title, s]) => ({
    spec: "a",
    title,
    seconds: s,
    wall: s + 1,
  })),
});

test("a leg's log gives each test its hooks, and each probe script its whole time", () => {
  const log = parseLegLog(
    [
      `\uFEFF${at(0)} == salon step 1/2: features/sparkle-salon/probe.mjs`,
      `${at(9)} == passed in 9 s (estimate 10 s at 1 worker)`,
      `${at(10)} == salon step 2/2: tests/x.spec.mjs`,
      `${at(11)} Running 3 tests using 1 worker`,
      `${at(25)}   ✓  1 [kampung-quest] › tests/x.spec.mjs:9:3 › group › slow start (900ms)`,
      `${at(85)}   ✓  2 [kampung-quest] › tests/x.spec.mjs:12:3 › group › a (b) (1.0m)`,
      `${at(85)}   -  3 [kampung-quest] › tests/x.spec.mjs:15:3 › group › skipped`,
      `${at(86)} == passed in 76 s (estimate 70 s at 1 worker)`,
    ].join("\n"),
  );
  assert.equal(log.leg, "salon");
  assert.equal(logProblem(log), null);
  assert.deepEqual(log.scripts, [{ script: "features/sparkle-salon/probe.mjs", wall: 9 }]);
  const rows = log.tests.map((t) => [t.title, t.seconds, t.wall]);
  assert.deepEqual(rows, [
    ["group › slow start", 0.9, 14],
    ["group › a (b)", 60, 60],
    ["group › skipped", 0, 0],
  ]);
});

test("a failed attempt marks the log as unusable, even when the step passed on a retry", () => {
  const line = `${at(5)}   ✘  1 [core] › tests/x.spec.mjs:9:3 › t (2.0s)`;
  assert.equal(parseLegLog(line).failed, true);
  assert.equal(parseLegLog(`${at(5)} == FAILED in 5 s`).failed, true);
});

test("a log that stops early, or used two workers, is refused with the reason", () => {
  const lines = [
    `${at(0)} == salon step 1/2: tests/x.spec.js`,
    `${at(1)} Running 1 test using 1 worker`,
    `${at(9)}   ✓  1 [core] › tests/x.spec.js:9:3 › t (8.0s)`,
    `${at(9)} == passed in 9 s (estimate 9 s at 1 worker)`,
    `${at(10)} == salon step 2/2: tests/y.spec.mjs`,
    `${at(11)} Running 2 tests using 2 workers`,
    `${at(20)}   ✓  1 [core] › tests/y.spec.mjs:9:3 › t (8.0s)`,
    `${at(20)} == passed in 10 s (estimate 9 s at 1 worker)`,
  ];
  const problem = (count) => logProblem(parseLegLog(lines.slice(0, count).join("\n")));
  assert.match(problem(4), /stops before the leg's last step ended/);
  assert.match(problem(7), /stops before the leg's last step ended/);
  assert.match(problem(8), /ran 2 workers/);
  assert.match(logProblem({ failed: true, complete: true, workers: 1 }), /failed or was retried/);
  assert.deepEqual(parseLegLog(lines.join("\n")).scripts, []); // a Playwright step, whatever the suffix
});

test("a job that did not succeed is named with its conclusion", () => {
  const jobs = ["success", "cancelled", "timed_out", null].map((conclusion, i) => ({
    name: `j${i}`,
    conclusion,
  }));
  assert.deepEqual(unsuccessfulJobs(jobs), [
    "j1 (cancelled)",
    "j2 (timed_out)",
    "j3 (not finished)",
  ]);
});

test("a unit's tests are added up per run, then the runs meet at their geometric mean", () => {
  // Factors 1 and 2. Run 1: 10 + 30 = 40 s. Run 2: (20 + 300) / 2 = 160 s. Geometric mean 80, arithmetic 100.
  const timed = (key, run, walls) => ({
    key,
    run,
    scripts: [],
    tests: walls.map((wall, i) => ({ spec: "a", title: `t${i}`, seconds: wall, wall })),
  });
  const jobs = [timed("one", "r1", [10, 30]), timed("two", "r2", [20, 300])];
  const factors = new Map([
    ["one", 1],
    ["two", 2],
  ]);
  const unit = unitSeconds(jobs, factors, ({ spec }) => spec).get("a");
  near(unit.normalised, 80);
  assert.deepEqual(unit.wall, { r1: 40, r2: 320 });
});

test("tests of a split spec go to the part the manifest gives them", () => {
  const spec = "tests/kampung-quest-ac.spec.mjs";
  const part = (title) => unitOf(LEGS, { spec, title });
  assert.equal(part("AC-1 boots with no errors"), `${spec}#boot`);
  assert.equal(part("kampung (one shared page) › walks"), `${spec}#shared`);
  assert.equal(part("AC-14 frame time @slow"), `${spec}#slow`);
  assert.equal(part("something new"), `${spec}#budget`);
  assert.equal(unitOf(LEGS, { spec: "tests/b.spec.mjs", title: "x" }), "tests/b.spec.mjs");
});

test("the fit recovers runner speeds and the weights no longer depend on the runner", () => {
  // True seconds a=10, b=20, c=40, d=80; runners 0.8 and 1.25 in run 1, 1 and 1 in run 2, with other legs.
  const jobs = [
    job("r1 x", "r1", { a: 8, b: 16 }),
    job("r1 y", "r1", { c: 50, d: 100 }),
    job("r2 x", "r2", { a: 10, c: 40 }),
    job("r2 y", "r2", { b: 20, d: 80 }),
  ];
  const { factors, unlinked } = fitJobFactors(jobs);
  assert.deepEqual(unlinked, []);
  near(factors.get("r1 x") / factors.get("r2 x"), 0.8);
  near(factors.get("r1 y") / factors.get("r2 y"), 1.25);
  const bare = jobs.map((j) => ({ ...j, tests: j.tests.map((t) => ({ ...t, wall: t.seconds })) }));
  const units = unitSeconds(bare, factors, ({ title }) => title);
  near(units.get("d").normalised / units.get("a").normalised, 8);
  assert.deepEqual(units.get("d").wall, { r1: 100, r2: 80 });
});

test("jobs that share no test with the others are named", () => {
  const { unlinked } = fitJobFactors([
    job("r1 x", "r1", { a: 8, b: 9 }),
    job("r1 y", "r1", { c: 50 }),
    job("r2 x", "r2", { a: 10 }),
    job("r2 z", "r2", { b: 10 }),
    job("r2 y", "r2", { c: 40 }),
  ]);
  assert.deepEqual(unlinked.sort(), ["r1 y", "r2 y"]);
});

test("packing keeps every unit once and beats longest-first where swaps help", () => {
  const units = [3, 3, 2, 2, 2].map((seconds, i) => [`u${i}`, seconds]);
  const legs = packLegs(units, 2);
  const totals = legs.map((leg) => leg.reduce((sum, [, s]) => sum + s, 0));
  assert.deepEqual(totals, [6, 6]); // longest-first alone gives 7 and 5
  assert.deepEqual(legs.flat().sort(), units);
});
