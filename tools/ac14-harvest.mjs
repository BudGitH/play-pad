// Read AC-14's calibration samples from finished CI runs, fit the baseline line and judge the rows by it. Dev-only;
// never shipped. Changes nothing.
//
// Usage (needs gh, signed in):
//   node tools/ac14-harvest.mjs <run id> [<run id> ...]                   fit a line on these runs and test it on them
//   node tools/ac14-harvest.mjs --judge <run id> [...]                    judge runs by the committed BASELINE
//   node tools/ac14-harvest.mjs --fit <run id> [...] --judge <run id> [...]   fit on some runs, judge the others
// WHY: the line and REL_LIMIT in tests/kq-frame-calibration.mjs come from CI samples, and a sample cannot confirm
//   itself: a second run must. The steps and thresholds are "Setting the baseline" in
//   features/kampung-quest-ac14-calibration/requirements.md.
// READS: the `AC14-CAL {json}` lines that measureRow (tests/kampung-quest-ac.spec.mjs) prints, from every job of the
//   run, passed or failed. Only `ms` and `calMs` are used, so rows logged under an older rule count too. First
//   attempts only: Playwright runs a failed test again, and counting those rows would give a slow runner more weight.
//   GitHub lists a job's latest attempt only, so start a new run instead of re-running failed jobs.
// Exit: 0 every threshold met, 1 not, 2 bad arguments or the logs could not be read.   Tests: npm run test:tools
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BASELINE, CAL_RANGE_MS, REL_LIMIT, expectedMs } from "../tests/kq-frame-calibration.mjs";

const REPO = "repos/budgith/play-pad/actions";

/**
 * The acceptance thresholds of the feature's requirements.md. `rel` is ms / expected ms.
 * The plain and slowed limits keep 0.03 clear of REL_LIMIT (1.20) on each side.
 */
export const WANTED = {
  jobs: 10,
  plainMax: 1.17,
  slowedMin: 1.23,
  medianMin: 0.95,
  medianMax: 1.05,
};

const STAMP = String.raw`^\uFEFF?\S+Z\s+`;
const SAMPLE = new RegExp(`${STAMP}AC14-CAL (\\{.*\\})\\s*$`);
const TEST_END = new RegExp(`${STAMP}[✓✘-]\\s+\\d+ \\[[\\w-]+\\] › `);
const RETRY = /\(retry #\d+\)/;

const sum = (values) => values.reduce((total, v) => total + v, 0);
const mean = (values) => sum(values) / values.length;

/** The middle value (the mean of the two middle ones when the count is even). */
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/**
 * The least-squares line ms = base + perCal x calMs through the rows. Pure.
 * Throws: when the rows do not hold two different calibration times.
 */
export function fitLine(rows) {
  const [mx, my] = [mean(rows.map(({ calMs }) => calMs)), mean(rows.map(({ ms }) => ms))];
  const spread = sum(rows.map(({ calMs }) => (calMs - mx) ** 2));
  if (!(spread > 0)) throw new Error("a line needs plain rows with different calibration times");
  const perCal = sum(rows.map(({ calMs, ms }) => (calMs - mx) * (ms - my))) / spread;
  return { base: my - perCal * mx, perCal };
}

/**
 * The AC-14 rows of one job log. Pure.
 * A row is printed while its test runs and Playwright names the attempt only on the line that ends the test, so rows
 * wait for that line.
 * Args: text, the raw log from GitHub (every line starts with a timestamp).
 * Returns: { rows, retried, unfinished }: first-attempt rows as the test logged them; how many rows were left out
 *   because they came from a retry, or because the log stops before their test ended (attempt unknown).
 */
export function parseSamples(text) {
  const result = { rows: [], retried: 0, unfinished: 0 };
  let waiting = [];
  for (const line of text.split(/\r?\n/)) {
    const sample = SAMPLE.exec(line);
    if (sample) waiting.push(JSON.parse(sample[1]));
    if (!TEST_END.test(line)) continue;
    if (RETRY.test(line)) result.retried += waiting.length;
    else result.rows.push(...waiting);
    waiting = [];
  }
  result.unfinished = waiting.length;
  return result;
}

const isPlain = (row) => !row.proof;
const sceneOf = (row) => `${row.tier} ${row.scene}${row.proof ? ` (${row.proof})` : ""}`;

const relTo = (line) => (row) => row.ms / expectedMs(row.calMs, line);
const plainRows = (jobs) => jobs.flatMap(({ rows }) => rows.filter(isPlain));

/** Fit the line on the plain rows of the jobs. Slowed rows take no part. */
export const fitJobs = (jobs) => fitLine(plainRows(jobs));

/** { count, min, median, max } of the values, or null without any. */
const spreadOf = (values) =>
  values.length
    ? {
        count: values.length,
        min: Math.min(...values),
        median: median(values),
        max: Math.max(...values),
      }
    : null;

/**
 * Judge the jobs' rows by a line. Pure.
 * Args: jobs, [{ rows }] from parseSamples, at least one with a plain row; line, { base, perCal }.
 * Returns: { jobs, scenes: [{ scene, count, min, median, max }], plain, slowed, outside }. `jobs` counts those with a
 *   plain row; plain and slowed are the spread of `rel` (slowed is null without a slowed row); `outside` counts the
 *   rows whose calibration is outside CAL_RANGE_MS.
 * Throws: when no job has a plain row.
 */
export function summarise(jobs, line) {
  const rows = jobs.flatMap((job) => job.rows);
  const plain = plainRows(jobs);
  if (!plain.length) throw new Error("no AC14-CAL line of a plain (not slowed) row in these jobs");
  const spread = (list) => spreadOf(list.map(relTo(line)));
  return {
    jobs: jobs.filter((job) => job.rows.some(isPlain)).length,
    scenes: [...new Set(rows.map(sceneOf))].map((scene) => ({
      scene,
      ...spread(rows.filter((row) => sceneOf(row) === scene)),
    })),
    plain: spread(plain),
    slowed: spread(rows.filter((row) => !isPlain(row))),
    outside: rows.filter(({ calMs }) => calMs < CAL_RANGE_MS.min || calMs > CAL_RANGE_MS.max)
      .length,
  };
}

/**
 * Judge every job by a line fitted on the other jobs only: what the rule would have said of a runner it never saw.
 * Pure. Returns: { plain, slowed }, the spread of `rel` as in summarise.
 */
export function leaveOneOut(jobs) {
  const rels = jobs.flatMap((job) => {
    const rel = relTo(fitJobs(jobs.filter((other) => other !== job)));
    return job.rows.map((row) => ({ plain: isPlain(row), rel: rel(row) }));
  });
  const spread = (wanted) =>
    spreadOf(rels.filter(({ plain }) => plain === wanted).map(({ rel }) => rel));
  return { plain: spread(true), slowed: spread(false) };
}

/** The two checks that noise and self-check stay clear of REL_LIMIT. Returns: [{ what, ok }]. */
function checkMargins({ plain, slowed }, label) {
  const lowest = slowed ? slowed.min.toFixed(3) : "no slowed row";
  return [
    {
      what: `${label}highest plain row: ${plain.max.toFixed(3)} (wanted <= ${WANTED.plainMax})`,
      ok: plain.max <= WANTED.plainMax,
    },
    {
      what: `${label}lowest slowed row: ${lowest} (wanted >= ${WANTED.slowedMin})`,
      ok: slowed !== null && slowed.min >= WANTED.slowedMin,
    },
  ];
}

/**
 * Hold a summary against WANTED. Pure.
 * Args: summary; leftOut, the result of leaveOneOut when the line was fitted on these same jobs, else undefined.
 * Returns: [{ what, ok }], one per threshold.
 */
export function judge(summary, leftOut) {
  const { jobs, plain, outside } = summary;
  const { medianMin, medianMax } = WANTED;
  return [
    { what: `jobs with samples: ${jobs} (wanted >= ${WANTED.jobs})`, ok: jobs >= WANTED.jobs },
    {
      what: `rows outside ${CAL_RANGE_MS.min}-${CAL_RANGE_MS.max} ms calibration: ${outside} (wanted 0)`,
      ok: outside === 0,
    },
    {
      what: `median plain row: ${plain.median.toFixed(3)} (wanted ${medianMin}-${medianMax})`,
      ok: plain.median >= medianMin && plain.median <= medianMax,
    },
    ...checkMargins(summary, ""),
    ...(leftOut ? checkMargins(leftOut, "leave-one-job-out, ") : []),
  ];
}

/** Print one job: a line per row, judged by `line`. */
function printJob(job, line) {
  console.log(`\n${job.name} [job ${job.id}, ${job.conclusion}]`);
  for (const row of job.rows) {
    const expected = expectedMs(row.calMs, line).toFixed(1);
    const rel = relTo(line)(row);
    const verdict = rel > REL_LIMIT ? "slow" : "pass";
    const numbers = `${row.ms} ms, cal ${row.calMs} ms, expected ${expected} ms, rel ${rel.toFixed(3)}`;
    console.log(`  ${sceneOf(row)}: ${numbers}, ${verdict} (logged: ${row.verdict})`);
  }
  if (job.retried) console.log(`  left out: ${job.retried} rows from a retry`);
  if (job.unfinished) console.log(`  left out: ${job.unfinished} rows of a test that never ended`);
}

/** Print the summary and the verdict. Returns: true when every threshold is met. */
function printSummary(summary, leftOut) {
  console.log(`\nrel per scene (limit ${REL_LIMIT}):`);
  for (const { scene, count, min, median: middle, max } of summary.scenes) {
    const range = [min, middle, max].map((rel) => rel.toFixed(3)).join(" / ");
    console.log(`  ${scene}: ${count} rows, min / median / max ${range}`);
  }
  console.log("\nAgainst the requirements:");
  const checks = judge(summary, leftOut);
  for (const { what, ok } of checks) console.log(`  ${ok ? "PASS" : "FAIL"}  ${what}`);
  const passed = checks.every(({ ok }) => ok);
  console.log(`\n${passed ? "PASS" : "FAIL"}`);
  return passed;
}

/** A GitHub API answer as text. Throws with gh's message. */
const api = (path) =>
  execFileSync("gh", ["api", path], { encoding: "utf8", maxBuffer: 1 << 28, stdio: "pipe" });

/** A run's finished jobs with their rows; jobs without rows (other legs) are dropped. Warns about unread jobs. */
function readRun(run) {
  const { jobs } = JSON.parse(api(`${REPO}/runs/${run}/jobs?per_page=100`));
  const open = jobs.filter(({ status }) => status !== "completed").length;
  if (open) console.error(`WARNING: run ${run} has ${open} unfinished jobs; they are left out`);
  return jobs
    .filter(({ status, conclusion }) => status === "completed" && conclusion !== "skipped")
    .flatMap(({ id, name, conclusion }) => {
      try {
        return [{ id, name, conclusion, ...parseSamples(api(`${REPO}/jobs/${id}/logs`)) }];
      } catch (error) {
        console.error(`WARNING: job ${id} (${name}) left out: ${error.stderr || error.message}`);
        return [];
      }
    })
    .filter(({ rows, retried, unfinished }) => rows.length + retried + unfinished > 0);
}

/**
 * Sort the arguments into runs to fit on and runs to judge. Pure.
 * Returns: { fit, judge }, lists of run ids; `fit` is empty for the committed BASELINE, `judge` is empty to test the
 *   fit on its own runs. null when the arguments are wrong, or a run is in both lists (it cannot confirm itself).
 */
export function parseArguments(args) {
  const lists = { fit: [], judge: [] };
  let list = "fit";
  for (const arg of args) {
    if (arg === "--fit" || arg === "--judge") list = arg.slice(2);
    else if (/^\d+$/.test(arg)) lists[list].push(arg);
    else return null;
  }
  const fit = [...new Set(lists.fit)];
  const judged = [...new Set(lists.judge)];
  const empty = (flag, runs) => args.includes(flag) && !runs.length;
  if (empty("--fit", fit) || empty("--judge", judged) || !(fit.length + judged.length)) return null;
  return judged.some((run) => fit.includes(run)) ? null : { fit, judge: judged };
}

/** Read the runs, print every job and the verdict. Returns: exit code. */
function main(args) {
  const runs = parseArguments(args);
  if (!runs) {
    console.error(
      "Usage: node tools/ac14-harvest.mjs <run id> ... | --judge <run id> ... | --fit <run id> ... --judge <run id> ...",
    );
    return 2;
  }
  try {
    const fitted = runs.fit.flatMap(readRun);
    const line = runs.fit.length ? fitJobs(fitted) : BASELINE;
    const jobs = runs.judge.length ? runs.judge.flatMap(readRun) : fitted;
    jobs.forEach((job) => printJob(job, line));
    const source = runs.fit.length ? `fitted on run ${runs.fit.join(", ")}` : "committed BASELINE";
    console.log(
      `\nLine: expected ms = ${line.base.toFixed(2)} + ${line.perCal.toFixed(2)} x calMs (${source})`,
    );
    const leftOut = runs.judge.length ? undefined : leaveOneOut(jobs);
    return printSummary(summarise(jobs, line), leftOut) ? 0 : 1;
  } catch (error) {
    console.error(`ac14-harvest: ${error.stderr || error.message}`);
    return 2;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = main(process.argv.slice(2));
