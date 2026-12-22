// Unit tests for tools/check-ci-legs.mjs (the pure checks) and the manifest's argument builder. Run: npm run test:tools
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  fileProblems,
  filesPlaywrightMatches,
  listLegTests,
  nightlyProblems,
  strayFileProblems,
  testProblems,
} from "./check-ci-legs.mjs";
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
  assert.match(found[0], /^new\.spec\.mjs is in no CI leg .*tools\/ci-legs\.mjs/);
});

test("test files are found by Playwright's own patterns, not by one suffix", () => {
  const dir = mkdtempSync(join(tmpdir(), "ci-legs-test-"));
  try {
    mkdirSync(join(dir, "sub"));
    const names = [
      "a.spec.mjs",
      "b.spec.js",
      "c.test.mjs",
      "sub/d.test.ts",
      "helper.mjs",
      "game-x.js",
    ];
    for (const name of names) writeFileSync(join(dir, name), "");
    const projects = [
      { testDir: dir, testMatch: ["**/*.@(spec|test).?(c|m)[jt]s?(x)"] },
      { testDir: dir, testMatch: ["/game-.*\\.js$/", "/a\\.spec\\.mjs$/"] },
    ];
    const found = filesPlaywrightMatches(projects).sort();
    const expected = ["a.spec.mjs", "b.spec.js", "c.test.mjs", "game-x.js", "sub/d.test.ts"];
    assert.deepEqual(found, expected.map((name) => join(dir, name)).sort());
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a file with a test name must hold a Playwright test or be a unit test that npm runs", () => {
  const files = { withTests: ["a.spec.js"], unitTests: ["unit.test.mjs"] };
  const matching = ["a.spec.js", "unit.test.mjs"];
  assert.deepEqual(strayFileProblems({ ...files, matching }), []);
  const found = strayFileProblems({ ...files, matching: [...matching, "lost.test.mjs"] });
  assert.equal(found.length, 1);
  assert.match(found[0], /^lost\.test\.mjs holds no Playwright test .* runs nowhere$/);
});

test("a leg or a test becomes nightly-only only when it is named as such", () => {
  const night = { ...leg("night", ["a"]), when: "nightly" };
  const sound = { legs: [leg("one", ["b"]), night], allowedLegs: ["night"] };
  assert.deepEqual(nightlyProblems({ ...sound, ran: ["x"], allowedTests: ["x"] }), []);
  const moved = { ...leg("one", ["b"]), when: "nightly" };
  const found = nightlyProblems({
    legs: [moved, night],
    allowedLegs: ["night"],
    ran: ["x", "y"],
    allowedTests: ["x", "z"],
  });
  assert.equal(found.length, 3);
  assert.match(found[0], /^leg "one" is nightly but not in NIGHTLY_LEG_IDS/);
  assert.match(found[1], /^runs only at night but is not in NIGHTLY_TESTS .*: y$/);
  assert.match(found[2], /^NIGHTLY_TESTS .* names a test that no nightly leg runs: z$/);
});

test("a step that selects nothing is reported with its leg, Playwright's message and what to edit", async () => {
  const step = { project: "core", specs: ["tests/smoke.spec.mjs"], grep: "no such title" };
  await assert.rejects(listLegTests([{ id: "broken", steps: [step] }]), (error) => {
    assert.match(error.message, /^leg "broken": .*tests\/smoke\.spec\.mjs/);
    assert.match(error.message, /No tests found/);
    assert.match(error.message, /in tools\/ci-legs\.mjs/);
    return true;
  });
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
  const [never, twice] = testProblems(["x", "y"], ["y", "y"]);
  assert.match(never, /^test never runs in CI: x\n.*`grep`.* in tools\/ci-legs\.mjs\)$/);
  assert.equal(twice, "test runs 2 times in CI: y");
});

test("a new @slow test that no step runs is told to use a kqSlow entry", () => {
  assert.match(testProblems(["x @slow"], [])[0], /add its spec to a `kqSlow` entry/);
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
