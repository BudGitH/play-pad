// "Every browser test runs in CI exactly once" (part of `npm run check`). Dev-only; never shipped.
//
// Fails when tools/ci-legs.mjs
//   1. leaves out a tests/**/*.spec.mjs or a probe script (tests/probes/*.mjs, features/*/probe.mjs), unless the
//      spec is in its NOT_IN_CI list;
//   2. runs a whole spec, a probe script or a leg id twice, names a missing file, or misspells `when`;
//   3. gives a leg more than MAX_LEG_SECONDS of estimated tests;
//   4. runs any single TEST zero times or twice, PR and nightly legs together. This asks Playwright itself (`--list`,
//      no browser needed) what each step selects, so a wrong `grep` on a split file, or a new @slow test no step
//      runs, is caught.
//
// Usage: node tools/check-ci-legs.mjs    Unit tests: npm run test:tools
import { execFile } from "node:child_process";
import { globSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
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
const run = promisify(execFile);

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
      .map((f) => `${f} is in no CI leg (add it to the leg with the most room)`),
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
      .map((t) => `test never runs in CI: ${t}`),
    ...notInCi.filter((t) => !all.has(t)).map((t) => `TESTS_NOT_IN_CI names no test: ${t}`),
    ...notInCi.filter((t) => runs.has(t)).map((t) => `test runs but is in TESTS_NOT_IN_CI: ${t}`),
    ...repeated(selected).map((t) => `test runs ${runs.get(t)} times in CI: ${t}`),
    ...[...runs.keys()].filter((t) => !all.has(t)).map((t) => `unexpected test: ${t}`),
  ];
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

/**
 * The tests Playwright would run for these arguments, by name.
 * Args: args, string[] as for `playwright test`. Returns: Promise<string[]>.
 * Throws: when Playwright cannot load a spec or selects nothing (its own message is in the error).
 */
export async function listTests(args) {
  const dir = mkdtempSync(join(tmpdir(), "ci-legs-"));
  const report = join(dir, "list.json");
  try {
    // Through a file, not stdout: some files Playwright loads (node:test units) print to stdout themselves.
    await run(process.execPath, [PLAYWRIGHT, ...args, "--list", "--reporter=json"], {
      cwd: ROOT,
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: report },
      maxBuffer: 64 * 1024 * 1024,
    });
    return testNames(JSON.parse(readFileSync(report, "utf8")).suites);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The names of every test the manifest's legs run (a test run twice appears twice). */
export async function listLegTests(legs) {
  const names = [];
  // One at a time per step would take ~30 s; four at once matches the CI runner's four cores.
  const queue = legs.flatMap((leg) => leg.steps).filter((step) => step.specs);
  const worker = async () => {
    for (let step = queue.shift(); step; step = queue.shift())
      names.push(...(await listTests(playwrightArgs(step))));
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return names;
}

/** Every spec and probe script in the repo, as forward-slash paths. */
function filesOnDisk() {
  const patterns = ["tests/**/*.spec.mjs", "tests/probes/*.mjs", "features/*/probe.mjs"];
  return globSync(patterns, { cwd: ROOT }).map((f) => f.replaceAll("\\", "/"));
}

/** Check 4 on the real repo: list every test, list what the legs select, compare. */
async function realTestProblems(legs) {
  const files = Object.keys(NOT_IN_CI).map((f) => f.replace(/^tests\//, "") + " ");
  const every = await listTests(["test", "\\.spec\\.mjs$"]);
  const expected = every.filter((name) => !files.some((file) => name.startsWith(file)));
  return testProblems(expected, await listLegTests(legs), TESTS_NOT_IN_CI);
}

/** Run all the checks; print the outcome and set the exit code. */
async function main() {
  const legs = ALL_LEGS;
  const problems = fileProblems({
    legs,
    notInCi: NOT_IN_CI,
    files: filesOnDisk(),
    maxSeconds: MAX_LEG_SECONDS,
  });
  // Listing tests needs a manifest whose files exist, so it only runs once the cheap checks pass.
  if (!problems.length) problems.push(...(await realTestProblems(legs)));
  if (problems.length) {
    console.error("CI leg check failed (tools/ci-legs.mjs):\n  " + problems.join("\n  "));
    process.exitCode = 1;
  } else {
    const nightly = legs.filter(isNightly).length;
    const counts = `${legs.length - nightly} PR legs with smoke, ${nightly} nightly`;
    console.log(`CI legs: ok (${counts}, every test in exactly one)`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
