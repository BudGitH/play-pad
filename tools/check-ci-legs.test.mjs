// Unit tests for tools/check-ci-legs.mjs (the pure checks) and the manifest's argument builder. Run: npm run test:tools
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileProblems, testProblems } from "./check-ci-legs.mjs";
import { LEGS, isNightly, legsFor, playwrightArgs } from "./ci-legs.mjs";

/** A leg that runs whole specs. */
const leg = (id, specs, seconds = 10) => ({ id, steps: [{ specs, seconds }] });
/** Check legs against files, with a 100 s budget. */
const check = (legs, files, notInCi = {}) =>
  fileProblems({ legs, notInCi, files, maxSeconds: 100 });

test("a sound manifest has no problems", () => {
  const legs = [
    leg("one", ["a", "b"]),
    { id: "two", steps: [{ script: "probe", seconds: 5 }] },
    { id: "three", steps: [{ specs: ["c"], grep: "X", seconds: 5 }] },
    { id: "four", steps: [{ specs: ["c"], grepInvert: "X", seconds: 5 }] },
  ];
  assert.deepEqual(check(legs, ["a", "b", "c", "probe"]), []);
});

test("a spec or probe script in no leg fails", () => {
  const found = check([leg("one", ["a"])], ["a", "new.spec.mjs"]);
  assert.equal(found.length, 1);
  assert.match(found[0], /^new\.spec\.mjs is in no CI leg/);
});

test("a spec on the NOT_IN_CI list may be left out, but not also run", () => {
  assert.deepEqual(check([leg("one", ["a"])], ["a", "b"], { b: "why" }), []);
  assert.deepEqual(check([leg("one", ["a"])], ["a"], { a: "why" }), [
    "a is in a leg and in NOT_IN_CI",
  ]);
});

test("the same spec in two legs fails", () => {
  assert.deepEqual(check([leg("one", ["a"]), leg("two", ["a"])], ["a"]), [
    "a is in more than one CI leg",
  ]);
});

test("a spec run whole and again in part fails", () => {
  const legs = [leg("one", ["a"]), { id: "two", steps: [{ specs: ["a"], grep: "X", seconds: 1 }] }];
  assert.deepEqual(check(legs, ["a"]), ["a runs whole and also in parts"]);
});

test("a nightly leg may run the @slow tests of a spec whose other tests run in a PR leg", () => {
  const slow = { id: "two", when: "nightly", steps: [{ specs: ["a"], slow: true, seconds: 1 }] };
  assert.deepEqual(check([leg("one", ["a"]), slow], ["a"]), []);
});

test("a spec whole in a nightly leg and in a PR leg fails, and so does an unknown `when`", () => {
  const nightly = { ...leg("two", ["a"]), when: "nightly" };
  assert.deepEqual(check([leg("one", ["a"]), nightly], ["a"]), ["a is in more than one CI leg"]);
  assert.deepEqual(check([{ ...leg("one", ["a"]), when: "weekly" }], ["a"]), [
    'leg "one" has an unknown when: "weekly" (only "nightly" is known)',
  ]);
});

test("nightly legs run on the schedule and on manual runs, never on a PR or a push", () => {
  const nightly = LEGS.filter(isNightly);
  assert.ok(nightly.length > 0);
  for (const event of ["pull_request", "push", undefined])
    assert.deepEqual(
      legsFor(event),
      LEGS.filter((l) => !nightly.includes(l)),
    );
  for (const event of ["schedule", "workflow_dispatch"]) assert.deepEqual(legsFor(event), LEGS);
});

test("a file that does not exist fails, in a leg or on the NOT_IN_CI list", () => {
  assert.deepEqual(check([leg("one", ["gone"])], [], { old: "why" }), [
    "gone is named in the manifest but does not exist",
    "old is named in the manifest but does not exist",
  ]);
});

test("a repeated leg id and an over-budget leg fail", () => {
  assert.deepEqual(check([leg("one", ["a"], 101), leg("one", ["b"], 100)], ["a", "b"]), [
    'leg id "one" is used twice',
    'leg "one" is 101 s, over the 100 s budget',
  ]);
});

test("a test that runs zero times or twice is named", () => {
  assert.deepEqual(testProblems(["x", "y"], ["y", "x"]), []);
  assert.deepEqual(testProblems(["x", "y"], ["y", "y"]), [
    "test never runs in CI: x",
    "test runs 2 times in CI: y",
  ]);
});

test("a test left out on purpose must exist and must not run", () => {
  assert.deepEqual(testProblems(["x", "y"], ["x"], ["y"]), []);
  assert.deepEqual(testProblems(["x"], ["x"], ["x", "z"]), [
    "TESTS_NOT_IN_CI names no test: z",
    "test runs but is in TESTS_NOT_IN_CI: x",
  ]);
});

test("@slow tests are skipped everywhere except in a slow step", () => {
  const base = { project: "p", specs: ["s"] };
  assert.deepEqual(playwrightArgs(base).slice(2), ["--project=p", "--grep-invert", "@slow"]);
  assert.deepEqual(playwrightArgs({ ...base, grep: "A", grepInvert: "B" }).slice(3), [
    "--grep",
    "A",
    "--grep-invert",
    "@slow|B",
  ]);
  assert.deepEqual(playwrightArgs({ ...base, slow: true }).slice(3), ["--grep", "@slow"]);
});
