// Read AC-14's calibration samples from finished CI runs and say what CAL_REFERENCE_MS should be. Dev-only; never
// shipped. Changes nothing.
//
// Usage: node tools/ac14-harvest.mjs <probes run id> [<run id> ...]        Needs: gh, signed in.
// WHY: the AC-14 frame limit holds on a reference machine, which must be the median CI runner. The steps and the
//   thresholds below are "Setting the final reference" in features/kampung-quest-ac14-calibration/requirements.md.
// READS: the `AC14-CAL {json}` lines that measureRow (tests/kampung-quest-ac.spec.mjs) prints, from every job of the
//   run, passed or failed. First attempts only: Playwright runs a failed test again, and counting those rows would
//   give a slow runner more weight. GitHub lists a job's latest attempt only, so start a new run instead of
//   re-running failed jobs.
// Exit: 0 every threshold met, 1 not, 2 bad arguments or the logs could not be read.   Tests: npm run test:tools
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = "repos/budgith/play-pad/actions";

/** The acceptance thresholds of the feature's requirements.md (steps 1, 3 and 4). */
export const WANTED = { jobs: 10, ratioCv: 0.08, plainMaxMs: 24.5, slowedMinMs: 29.5 };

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

/** Coefficient of variation: sample standard deviation / mean. NaN for fewer than two values. */
export function variation(values) {
  const m = mean(values);
  return Math.sqrt(sum(values.map((v) => (v - m) ** 2)) / (values.length - 1)) / m;
}

/** Pearson's correlation of [x, y] pairs. NaN for fewer than two pairs, or when x or y never changes. */
export function correlation(pairs) {
  const [mx, my] = [mean(pairs.map(([x]) => x)), mean(pairs.map(([, y]) => y))];
  const total = (of) => sum(pairs.map(([x, y]) => of(x - mx, y - my)));
  return total((x, y) => x * y) / Math.sqrt(total((x) => x * x) * total((_x, y) => y * y));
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

/** The mean calibration of a job's plain rows, or null without any. Rows with `proof` do not count (step 2). */
export function jobCalMs({ rows }) {
  const plain = rows.filter(isPlain);
  return plain.length ? mean(plain.map(({ calMs }) => calMs)) : null;
}

/**
 * Turn the jobs' rows into the proposed reference and the numbers it is accepted by. Pure.
 * Args: jobs, [{ rows }] from parseSamples, at least one with a plain row.
 * Returns: { jobs, reference, scenes: [{ scene, proof, count, cv, r }], plainMaxMs, slowedMinMs, outOfRange }.
 *   `reference` has the two decimals the constant would get. `r` is the correlation of ratio with calMs.
 *   The two limits are ratio x `reference`, not the logged refMs, which used the reference of the day.
 *   `slowedMinMs` is null without a slowed row.
 * Throws: when no job has a plain row.
 */
export function summarise(jobs) {
  const calMs = jobs.map(jobCalMs).filter((ms) => ms !== null);
  if (!calMs.length) throw new Error("no AC14-CAL line of a plain (not slowed) row in these jobs");
  const reference = Number(median(calMs).toFixed(2));
  const rows = jobs.flatMap((job) => job.rows);
  const refMs = (row) => row.ratio * reference;
  const slowed = rows.filter((row) => !isPlain(row));
  const scenes = [...new Set(rows.map(sceneOf))].map((scene) => {
    const own = rows.filter((row) => sceneOf(row) === scene);
    const cv = variation(own.map(({ ratio }) => ratio));
    const r = correlation(own.map(({ calMs: cal, ratio }) => [cal, ratio]));
    return { scene, proof: !isPlain(own[0]), count: own.length, cv, r };
  });
  return {
    jobs: calMs.length,
    reference,
    scenes,
    plainMaxMs: Math.max(...rows.filter(isPlain).map(refMs)),
    slowedMinMs: slowed.length ? Math.min(...slowed.map(refMs)) : null,
    outOfRange: rows.filter(({ verdict }) => verdict === "out-of-range").length,
  };
}

/**
 * Hold a summary against WANTED. Pure.
 * The correlation is not here: the requirements ask that the ratio does not follow calMs but give no number.
 * Returns: [{ what, ok }], one per threshold.
 */
export function judge({ jobs, scenes, plainMaxMs, slowedMinMs }) {
  const worst = Math.max(...scenes.filter(({ proof }) => !proof).map(({ cv }) => cv));
  const percent = (share) => (Number.isNaN(share) ? "unknown" : `${(share * 100).toFixed(1)} %`);
  const slowedText = slowedMinMs === null ? "no slowed row" : `${slowedMinMs.toFixed(1)} ms`;
  return [
    { what: `jobs with samples: ${jobs} (wanted >= ${WANTED.jobs})`, ok: jobs >= WANTED.jobs },
    {
      what: `largest ratio CV of a plain scene: ${percent(worst)} (wanted <= ${percent(WANTED.ratioCv)})`,
      ok: worst <= WANTED.ratioCv, // false for NaN: one sample proves nothing
    },
    {
      what: `slowest plain row: ${plainMaxMs.toFixed(1)} ms (wanted <= ${WANTED.plainMaxMs})`,
      ok: plainMaxMs <= WANTED.plainMaxMs,
    },
    {
      what: `fastest slowed row: ${slowedText} (wanted >= ${WANTED.slowedMinMs})`,
      ok: slowedMinMs !== null && slowedMinMs >= WANTED.slowedMinMs,
    },
  ];
}

/** Print one job: its mean calibration, then a line per row. */
function printJob(job) {
  const cal = jobCalMs(job)?.toFixed(2) ?? "none";
  console.log(`\n${job.name} [job ${job.id}, ${job.conclusion}]: mean calMs ${cal}`);
  for (const row of job.rows) {
    const numbers = `raw ${row.ms} ms, cal ${row.calMs} ms, ratio ${row.ratio}, refMs ${row.refMs}`;
    console.log(`  ${sceneOf(row)}: ${numbers}, ${row.verdict}${row.proof ? ", proof" : ""}`);
  }
  if (job.retried) console.log(`  left out: ${job.retried} rows from a retry`);
  if (job.unfinished) console.log(`  left out: ${job.unfinished} rows of a test that never ended`);
}

/** Print the summary and the verdict. Returns: true when every threshold is met. */
function printSummary(summary) {
  const { jobs, reference, scenes, outOfRange } = summary;
  console.log(`\nProposed CAL_REFERENCE_MS: ${reference} (median of ${jobs} job means)`);
  console.log("Ratio per scene (r = correlation with calMs; wanted near 0, not judged here):");
  for (const { scene, count, cv, r } of scenes)
    console.log(`  ${scene}: ${count} rows, CV ${(cv * 100).toFixed(1)} %, r ${r.toFixed(2)}`);
  console.log(`Rows judged "out of range" in the runs: ${outOfRange}`);
  console.log(`\nAgainst the requirements, refMs = ratio x ${reference}:`);
  const checks = judge(summary);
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

/** Read the runs, print every job and the verdict. Returns: exit code. */
function main(runs) {
  if (!runs.length || runs.some((run) => !/^\d+$/.test(run))) {
    console.error("Usage: node tools/ac14-harvest.mjs <probes run id> [<run id> ...]");
    return 2;
  }
  try {
    const jobs = [...new Set(runs)].flatMap(readRun);
    jobs.forEach(printJob);
    return printSummary(summarise(jobs)) ? 0 : 1;
  } catch (error) {
    console.error(`ac14-harvest: ${error.stderr || error.message}`);
    return 2;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = main(process.argv.slice(2));
