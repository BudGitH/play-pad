// "Every browser test runs in CI exactly once" (part of `npm run check`). Dev-only; never shipped.
//
// Fails when tools/ci-legs.mjs
//   1. leaves out a file in which Playwright finds a test (whatever its name: Playwright is asked, under
//      playwright.config.mjs, all projects) or a probe script (tests/probes/*.mjs, features/*/probe.mjs), unless
//      the file is in its NOT_IN_CI list;
//   2. runs a whole spec, a probe script or a leg id twice, names a missing file, or misspells `when`;
//   3. gives a leg more than MAX_LEG_SECONDS of estimated tests;
//   4. runs any single TEST zero times or twice, PR and nightly legs together. This asks Playwright itself (`--list`,
//      no browser needed) what each step selects, so a wrong `grep` on a split file, or a new @slow test no step
//      runs, is caught;
//   5. runs anything nightly-only that is not named below (NIGHTLY_LEG_IDS, NIGHTLY_TESTS), so tests cannot leave
//      the PR checks by a `when: "nightly"` or a `@slow` alone. With 4, every other test runs on every PR.
//
// NODE UNIT TESTS: Playwright's name pattern also matches the node:test files (*.test.mjs) and loads them, but finds no
//   Playwright test in them. They need no leg, but must match UNIT_TESTS, which `npm run test:kq` runs in the `check`
//   job; a matching file with no Playwright test anywhere else runs nowhere, so it fails too.
//
// RECURRENCE(PLAY-015, count=3): browser specs ran in no CI job, because each list of them was kept by hand.
//   Systemic fix: this check. Codebase scan: the check itself, on every test Playwright lists.
//
// Usage: node tools/check-ci-legs.mjs    Unit tests: npm run test:tools
import { execFile } from "node:child_process";
import { existsSync, globSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  ALL_LEGS,
  MAX_LEG_SECONDS,
  NOT_IN_CI,
  TESTS_NOT_IN_CI,
  isNightly,
  legSeconds,
  playwrightArgs,
} from "./ci-legs.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLAYWRIGHT = join(ROOT, "node_modules", "@playwright", "test", "cli.js");
const UNIT_TESTS = "tests/kampung-quest/*.test.mjs";
const PROBES = ["tests/probes/*.mjs", "features/*/probe.mjs"];
const run = promisify(execFile);

/** The legs that may be nightly-only. Adding one takes tests off every PR: the owner decides. */
const NIGHTLY_LEG_IDS = ["nightly"];

/** The only tests that may run nightly and not on a PR (owner decision, 2026-12-22). Same rule for additions. */
const NIGHTLY_TESTS = [
  "kampung-quest-ipad.spec.mjs › iPad at a 4x CPU throttle › AC-P22 @slow boot to Start enabled, then the deferred work finishes behind the pause menu",
  "kampung-quest-quality-family.spec.mjs › kampung › a parent cooks for a hungry hero with no coins, then the family eats together @slow",
  "kampung-quest-quality-family.spec.mjs › makkah › a parent cooks for a hungry hero with no coins, then the family eats together @slow",
  "kampung-quest-quality-grounding.spec.mjs › AC1 @slow no prop floats in Makkah and Madinah",
  "kampung-quest-quality-grounding.spec.mjs › AC1 @slow no prop floats in the kampung and the town centre",
  "kampung-quest-quality-humanoid.spec.mjs › a hero stays inside the cast triangle budget @slow",
  "kampung-quest-quality-humanoid.spec.mjs › in the game the boy hero boots as a humanoid kid @slow",
  "kampung-quest-quality-humanoid.spec.mjs › in the game the girl hero boots as a humanoid kid @slow",
  "kampung-quest-world-makkah.spec.mjs › M1/W2: a walk Haram -> Jamarat -> Mina -> Muzdalifah -> Arafah meets no wall",
  "kampung-quest-world-makkah.spec.mjs › M1: Holy.goTo(site) lands on the site (rituals and the tawaf guide use these keys)",
  "kampung-quest-world-makkah.spec.mjs › M1: the sites are east of the Haram in the true order along one road, and the area is 2x",
  "kampung-quest-world-makkah.spec.mjs › M2: the map is a true top view: +x is right, north (-z) is up; Arafat sits below and right of the Haram",
  "kampung-quest-world-makkah.spec.mjs › M3: inside the bus the camera frames the seated hero from the aisle: on screen, nothing in front of him",
  "kampung-quest-world-makkah.spec.mjs › M3: the fountains, the oasis pond and the Zamzam streams flow: time-driven shaders, three draw calls in all",
  "kampung-quest-world-makkah.spec.mjs › M3: the shuttle chooser offers the other three stops; a trip stays under the draw-call budget",
  "kampung-quest-world-makkah.spec.mjs › M3: the shuttle runs every way, Skip jumps to the stop, and the wheels are real, visible meshes",
  "kampung-quest-world-makkah.spec.mjs › M3: the shuttle: board at the Haram, sit inside among pilgrims, ride, get off at Mina (stops, doors)",
  "kampung-quest-world-makkah.spec.mjs › W2: no wall at the old east edge; the new outer edge stops the hero; the old west ground is open desert",
  "kampung-quest-world-makkah.spec.mjs › W3: the map lists the four sites on the east road",
  "kampung-quest-world-makkah.spec.mjs › W4/Q1: each site loads with < 450 draw calls and no errors; the sites' STAND spots are walkable",
];

/** A path relative to the repo root, with forward slashes on every system. */
const fromRoot = (path) => relative(ROOT, path).replaceAll("\\", "/");

/** The files that match glob patterns, relative to the repo root. */
const filesMatching = (patterns) =>
  globSync(patterns, { cwd: ROOT }).map((file) => fromRoot(join(ROOT, file)));

/** How often each value occurs: Map(value -> count). */
function tally(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

/** The values that occur more than once. */
const repeated = (values) => [...tally(values)].filter(([, n]) => n > 1).map(([value]) => value);

/** True when a step runs only some of a spec's tests (step 4 of the check proves the parts add up). */
const isPart = (step) => Boolean(step.slow || step.grep || step.grepInvert);

/**
 * Compare the manifest with the files on disk (checks 1 to 3). Pure.
 * Args: legs, the manifest; notInCi, { spec: reason }; files, the spec and probe paths that exist; maxSeconds.
 * Returns: string[], one line per problem; empty when the manifest is sound.
 */
export function fileProblems({ legs, notInCi, files, maxSeconds }) {
  const steps = legs.flatMap((leg) => leg.steps);
  const named = steps.flatMap((step) => step.specs ?? [step.script]);
  const whole = steps.flatMap((step) => (isPart(step) ? [] : (step.specs ?? [step.script])));
  // A `slow` step may stand beside a whole run of its spec: every other step leaves the @slow tests out.
  const split = steps.flatMap((step) => (isPart(step) && !step.slow ? step.specs : []));
  const listed = new Set(named);
  const allowed = Object.keys(notInCi);
  const known = new Set(files);
  return [
    ...files
      .filter((f) => !listed.has(f) && !allowed.includes(f))
      .map(
        (f) => `${f} is in no CI leg (add it to the leg with the most room in tools/ci-legs.mjs)`,
      ),
    ...repeated(whole).map((f) => `${f} is in more than one CI leg`),
    ...whole.filter((f) => split.includes(f)).map((f) => `${f} runs whole and also in parts`),
    ...[...listed, ...allowed]
      .filter((f) => !known.has(f))
      .map((f) => `${f} is named in the manifest but does not exist`),
    ...allowed.filter((f) => listed.has(f)).map((f) => `${f} is in a leg and in NOT_IN_CI`),
    ...repeated(legs.map(({ id }) => id)).map((id) => `leg id "${id}" is used twice`),
    ...legs
      .filter((leg) => leg.when !== undefined && !isNightly(leg))
      .map((leg) => `leg "${leg.id}" has an unknown when: "${leg.when}" (only "nightly" is known)`),
    ...legs
      .filter((leg) => legSeconds(leg) > maxSeconds)
      .map((leg) => `leg "${leg.id}" is ${legSeconds(leg)} s, over the ${maxSeconds} s budget`),
  ];
}

/** What to do about a test that no step selects. */
const howToSelect = (test) =>
  test.includes("@slow")
    ? "a @slow test runs only in a step for slow tests: add its spec to a `kqSlow` entry"
    : "no step's `grep` / `grepInvert` for its spec selects it: correct them";

/**
 * Compare the tests CI selects with all the tests there are (check 4). Pure.
 * Args: every, string[] of all test names; selected, string[] of the names each step runs, concatenated;
 *   notInCi, string[] of tests left out on purpose.
 * Returns: string[], one line per problem.
 */
export function testProblems(every, selected, notInCi = []) {
  const runs = tally(selected);
  const all = new Set(every);
  const allowed = new Set(notInCi);
  return [
    ...[...all]
      .filter((t) => !runs.has(t) && !allowed.has(t))
      .map((t) => `test never runs in CI: ${t}\n    (${howToSelect(t)} in tools/ci-legs.mjs)`),
    ...notInCi.filter((t) => !all.has(t)).map((t) => `TESTS_NOT_IN_CI names no test: ${t}`),
    ...notInCi.filter((t) => runs.has(t)).map((t) => `test runs but is in TESTS_NOT_IN_CI: ${t}`),
    ...repeated(selected).map((t) => `test runs ${runs.get(t)} times in CI: ${t}`),
    ...[...runs.keys()].filter((t) => !all.has(t)).map((t) => `unexpected test: ${t}`),
  ];
}

/**
 * Keep tests from leaving the PR checks unnoticed (check 5). Pure.
 * Args: legs, the manifest; allowedLegs, ids that may be nightly; ran, string[] of the tests and scripts the
 *   nightly legs run; allowedTests, string[] of the tests that may be nightly-only.
 * Returns: string[], one line per problem.
 */
export function nightlyProblems({ legs, allowedLegs, ran, allowedTests }) {
  const where = "in tools/check-ci-legs.mjs";
  return [
    ...legs
      .filter((leg) => isNightly(leg) && !allowedLegs.includes(leg.id))
      .map(({ id }) => `leg "${id}" is nightly but not in NIGHTLY_LEG_IDS ${where}`),
    ...ran
      .filter((test) => !allowedTests.includes(test))
      .map((test) => `runs only at night but is not in NIGHTLY_TESTS ${where}: ${test}`),
    ...allowedTests
      .filter((test) => !ran.includes(test))
      .map((test) => `NIGHTLY_TESTS ${where} names a test that no nightly leg runs: ${test}`),
  ];
}

/**
 * Find files that look like tests to Playwright but hold none, and that the unit test run leaves out. Pure.
 * Args: matching, files whose names match the config; withTests, files in which Playwright found a test;
 *   unitTests, files `npm run test:kq` runs. Returns: string[], one line per problem.
 */
export function strayFileProblems({ matching, withTests, unitTests }) {
  const accounted = new Set([...withTests, ...unitTests]);
  return matching
    .filter((file) => !accounted.has(file))
    .map(
      (file) =>
        `${file} holds no Playwright test and is not a ${UNIT_TESTS} unit test: it runs nowhere`,
    );
}

/** Flatten Playwright's JSON suites into "file › describe › title" names. */
function testNames(suites, parents = []) {
  return suites.flatMap((suite) => {
    const path = [...parents, suite.title];
    return [
      ...(suite.specs ?? []).map((spec) => [...path, spec.title].join(" › ")),
      ...testNames(suite.suites ?? [], path),
    ];
  });
}

/** Playwright's own error text: from its report when it wrote one, else from stderr. */
function playwrightError(error, report) {
  if (!existsSync(report)) return error.stderr?.trim() || error.message;
  const { errors } = JSON.parse(readFileSync(report, "utf8"));
  return errors.map(({ message }) => message).join("\n") || error.stderr?.trim() || error.message;
}

/**
 * Playwright's JSON report on the tests it would run, without running them.
 * Args: args, string[] as for `playwright test`.
 * Throws: when Playwright cannot load a file or selects nothing, with its own message.
 */
async function listReport(args) {
  const dir = mkdtempSync(join(tmpdir(), "ci-legs-"));
  const report = join(dir, "list.json");
  try {
    // Through a file, not stdout: some files Playwright loads (node:test units) print to stdout themselves.
    await run(process.execPath, [PLAYWRIGHT, ...args, "--list", "--reporter=json"], {
      cwd: ROOT,
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: report },
      maxBuffer: 64 * 1024 * 1024,
    });
    return JSON.parse(readFileSync(report, "utf8"));
  } catch (error) {
    throw new Error(playwrightError(error, report), { cause: error });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The tests Playwright would run for these arguments, by name. Args and throws: as listReport. */
export async function listTests(args) {
  return testNames((await listReport(args)).suites);
}

/** The tests one step runs, by name. Throws an error that names the leg and says where to look. */
async function listStepTests({ leg, step }) {
  try {
    return await listTests(playwrightArgs(step));
  } catch (error) {
    const what = `leg "${leg.id}": Playwright cannot list the tests of ${step.specs.join(" ")}`;
    const next =
      "Correct the spec, or the step's `grep` / `grepInvert` / `slow` in tools/ci-legs.mjs.";
    throw new Error(`${what}\n${error.message}\n${next}`, { cause: error });
  }
}

/** The names of every test the manifest's legs run (a test run twice appears twice). */
export async function listLegTests(legs) {
  const names = [];
  // One at a time per step would take ~30 s; four at once matches the CI runner's four cores.
  const queue = legs.flatMap((leg) => leg.steps.map((step) => ({ leg, step })));
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift())
      if (next.step.specs) names.push(...(await listStepTests(next)));
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return names;
}

/**
 * The files whose names Playwright takes for tests, by the `testMatch` of every project.
 * Args: projects, `config.projects` of a JSON report (a regular expression is written "/.../flags" there).
 * `testIgnore` is not applied: a file every project ignores runs nowhere, which is what the check looks for.
 * Returns: absolute paths.
 */
export function filesPlaywrightMatches(projects) {
  const matches = projects.flatMap(({ testDir, testMatch }) =>
    testMatch.flatMap((pattern) => {
      const regex = /^\/(.*)\/([a-z]*)$/s.exec(pattern);
      if (!regex) return globSync(pattern, { cwd: testDir }).map((file) => join(testDir, file));
      const all = globSync("**/*.*", { cwd: testDir }).map((file) => join(testDir, file));
      return all.filter((file) => new RegExp(regex[1], regex[2]).test(file));
    }),
  );
  return [...new Set(matches)];
}

/** Checks 4 and 5 on the real repo: what the legs select against `every`, the names of all tests. */
async function realTestProblems(legs, every) {
  const left = Object.keys(NOT_IN_CI).map((file) => file.replace(/^tests\//, "") + " ");
  const expected = every.filter((name) => !left.some((file) => name.startsWith(file)));
  const [onPr, atNight] = [legs.filter((leg) => !isNightly(leg)), legs.filter(isNightly)];
  const [prTests, nightTests] = [await listLegTests(onPr), await listLegTests(atNight)];
  const scripts = atNight.flatMap((leg) => leg.steps).flatMap((step) => step.script ?? []);
  return [
    ...testProblems(expected, [...prTests, ...nightTests], TESTS_NOT_IN_CI),
    ...nightlyProblems({
      legs,
      allowedLegs: NIGHTLY_LEG_IDS,
      ran: [...nightTests, ...scripts],
      allowedTests: NIGHTLY_TESTS,
    }),
  ];
}

/** Every problem of a manifest in this checkout, one line each. Throws when Playwright cannot list the tests. */
async function findProblems(legs) {
  const { config, suites } = await listReport(["test"]);
  const withTests = [...new Set(suites.map(({ file }) => fromRoot(join(config.rootDir, file))))];
  const problems = [
    ...fileProblems({
      legs,
      notInCi: NOT_IN_CI,
      files: [...withTests, ...filesMatching(PROBES)],
      maxSeconds: MAX_LEG_SECONDS,
    }),
    ...strayFileProblems({
      matching: filesPlaywrightMatches(config.projects).map(fromRoot),
      withTests,
      unitTests: filesMatching(UNIT_TESTS),
    }),
  ];
  // Listing what the legs select needs a manifest whose files exist, so it waits until the cheap checks pass.
  return problems.length ? problems : realTestProblems(legs, testNames(suites));
}

/** Run all the checks; print the outcome and set the exit code. */
async function main() {
  const problems = await findProblems(ALL_LEGS).catch((error) => [error.message]);
  if (problems.length) {
    console.error("CI leg check failed (tools/ci-legs.mjs):\n  " + problems.join("\n  "));
    process.exitCode = 1;
    return;
  }
  const nightly = ALL_LEGS.filter(isNightly).length;
  const counts = `${ALL_LEGS.length - nightly} PR legs with smoke, ${nightly} nightly`;
  console.log(`CI legs: ok (${counts}, every test in exactly one)`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
