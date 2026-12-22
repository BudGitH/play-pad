// Weigh every spec from finished CI runs and propose balanced legs. Dev-only; never shipped. Changes no manifest.
//
// Usage: npm run ci:rebalance -- <probes run id> <probes run id> [...] [--logs <dir>] [--json <file>]
//   run ids   two or more GREEN runs of probes.yml, best with different legs (`gh run list --workflow probes.yml`)
//   --logs    keep the downloaded logs here and reuse them (default: a new temporary folder)
//   --json    also write the weights and runner factors to this file
// Needs: gh, signed in. Prints the weights, how fast each job's runner was, and a packing to copy into
//   tools/ci-legs.mjs by hand (then `npm run ci-legs`). How it works: tools/ci-timings.mjs.
// Exit: 1 when a run cannot be used (a job that did not succeed, failed or retried tests, an incomplete log, more
//   than one worker, a job that timed nothing).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { LEGS, isNightly } from "./ci-legs.mjs";
import {
  fitJobFactors,
  logProblem,
  packLegs,
  parseLegLog,
  unitOf,
  unitSeconds,
  unsuccessfulJobs,
} from "./ci-timings.mjs";

const PR_LEGS = LEGS.filter((leg) => !isNightly(leg));
const NIGHTLY_IDS = LEGS.filter(isNightly).map(({ id }) => id);
const REPO = "repos/budgith/play-pad/actions";
const round = (value, digits = 0) => Number(value.toFixed(digits));
const shortName = (unit) => unit.replace(/^tests\/(kampung-quest-)?|\.spec\.mjs/g, "");

/** A GitHub API answer as text, read from `file` when an earlier run saved it there. */
function fetched(file, path) {
  if (!existsSync(file)) {
    const text = execFileSync("gh", ["api", path], { encoding: "utf8", maxBuffer: 1 << 28 });
    writeFileSync(file, text);
  }
  return readFileSync(file, "utf8");
}

/**
 * The PR legs one run ran, with their timings; nightly legs take no part in the balance.
 * Throws when a job did not succeed or a leg's log is not usable (logProblem): its times would mislead.
 */
function readRun(run, dir) {
  const listing = fetched(join(dir, `jobs-${run}.json`), `${REPO}/runs/${run}/jobs?per_page=100`);
  const { jobs } = JSON.parse(listing);
  const bad = unsuccessfulJobs(jobs);
  if (bad.length) throw new Error(`run ${run} is not green: ${bad.join(", ")}`);
  const legs = jobs
    .map(({ id, name }) => {
      const text = fetched(join(dir, `log-${run}-${id}.txt`), `${REPO}/jobs/${id}/logs`);
      return { key: `${run} ${name}`, run, name, ...parseLegLog(text) };
    })
    .filter(({ leg }) => leg && !NIGHTLY_IDS.includes(leg));
  for (const leg of legs) {
    const problem = logProblem(leg);
    if (problem) throw new Error(`run ${run}, job "${leg.name}" cannot be used: ${problem}`);
  }
  if (!legs.length) throw new Error(`run ${run} has no leg logs (a docs-only run?)`);
  return legs;
}

/** Print the runner factors, the weights and the proposed legs. */
function report({ factors, unlinked, units, bins }) {
  console.log("Runner factor per job (1 = the median job; higher = slower):");
  for (const [job, factor] of [...factors].sort((a, b) => a[1] - b[1]))
    console.log(`  ${factor.toFixed(2)}  ${job}`);
  if (unlinked.length)
    console.log(
      "WARNING: no test links these jobs to the others (the leg was the same in every run), so their factors" +
        ` assume average runners. Add a run with other legs:\n  ${unlinked.join("\n  ")}`,
    );
  console.log("\nNormalised seconds:");
  for (const [unit, { normalised }] of [...units].sort((a, b) => b[1].normalised - a[1].normalised))
    console.log(`  ${normalised.toFixed(0).padStart(4)}  ${shortName(unit)}`);
  console.log("\nProposed legs:");
  for (const bin of bins) {
    const total = bin.reduce((sum, [, seconds]) => sum + seconds, 0);
    console.log(
      `  ${String(total).padStart(4)}  ${bin.map(([u, s]) => `${shortName(u)} ${s}`).join(", ")}`,
    );
  }
}

/** The weights and factors as the JSON kept in features/ci-speed/proof/. */
function asJson(runs, { factors, unlinked, units }) {
  const jobs = [...factors].map(([job, factor]) => [job, round(factor, 3)]);
  const seconds = [...units].sort().map(([unit, { normalised, wall }]) => {
    const walls = Object.entries(wall).map(([run, value]) => [run, round(value, 1)]);
    return [unit, { normalised: round(normalised, 1), wall: Object.fromEntries(walls) }];
  });
  const about =
    "Written by `npm run ci:rebalance`. normalised = geometric mean over the runs of (wall seconds / the job's" +
    " runner factor); wall includes hooks between tests; factor 1 = the median job.";
  const [jobFactors, weights] = [Object.fromEntries(jobs), Object.fromEntries(seconds)];
  return { about, runs, jobFactors, unlinkedJobs: unlinked, units: weights };
}

/** Read the runs, fit, pack, report. */
function main() {
  const { values, positionals: runs } = parseArgs({
    allowPositionals: true,
    options: { logs: { type: "string" }, json: { type: "string" } },
  });
  if (runs.length < 2 || runs.some((run) => !/^\d+$/.test(run)))
    throw new Error("give two or more run ids: one run cannot tell a slow spec from a slow runner");
  const dir = values.logs ?? mkdtempSync(join(tmpdir(), "ci-rebalance-"));
  mkdirSync(dir, { recursive: true });
  const jobs = runs.flatMap((run) => readRun(run, dir));
  const { factors, unlinked } = fitJobFactors(jobs);
  const unknown = jobs.filter(({ key }) => !factors.has(key)).map(({ key }) => key);
  if (unknown.length) throw new Error(`no test of 3 s or more to judge the runner by: ${unknown}`);
  const units = unitSeconds(jobs, factors, (test) => unitOf(PR_LEGS, test));
  const weights = [...units].map(([unit, { normalised }]) => [unit, round(normalised)]);
  report({ factors, unlinked, units, bins: packLegs(weights, PR_LEGS.length) });
  if (values.json)
    writeFileSync(
      values.json,
      JSON.stringify(asJson(runs, { factors, unlinked, units }), null, 2) + "\n",
    );
}

try {
  main();
} catch (error) {
  console.error(`ci:rebalance: ${error.message}`);
  process.exitCode = 1;
}
