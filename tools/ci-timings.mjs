// The arithmetic behind balancing the CI legs: read job logs, fit how fast each runner was, weigh each spec, pack.
// Pure functions, no I/O; the command that uses them is tools/ci-rebalance.mjs. Dev-only; never shipped.
//
// WHY: GitHub's runners differ in speed by a factor of 0.72 to 1.35, per job. Seconds from one run therefore say as
//   much about the machine as about the spec, and legs balanced on them come out uneven (features/ci-speed/).
//   The same tests timed on different runners separate the two:  log(seconds) = test + job.
//
// TERMS: a "unit" is the smallest thing that moves between legs: a whole spec, a named part of a split spec
//   (`<spec>#<part>`) or a probe script. A "job" is one leg in one run.   Unit tests: npm run test:tools

const STAMP = String.raw`^\uFEFF?(\S+Z)`;
const STEP_START = new RegExp(`${STAMP} == ([\\w-]+) step (\\d+)/(\\d+): (.*)`);
const STEP_END = new RegExp(`${STAMP} == (passed|FAILED) in (\\d+) s`);
const TESTS_START = new RegExp(`${STAMP} Running \\d+ tests? using (\\d+) workers?`);
const TEST = new RegExp(
  `${STAMP}\\s+([✓✘-])\\s+\\d+ \\[[\\w-]+\\] › (\\S+?):\\d+:\\d+ › (.*?)(?: \\(([\\d.]+)(ms|s|m)\\))?$`,
);
const SECONDS_PER = { ms: 0.001, s: 1, m: 60 };

/** Shorter tests are mostly start-up noise and rounding, so they do not take part in the fit. */
const MIN_FIT_SECONDS = 3;
const FIT_ROUNDS = 60;

const secondsAt = (stamp) => Date.parse(stamp) / 1000;

/** The middle value of a list (the mean of the two middle ones when the count is even). */
function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** Group items by a key: Map(key -> items). */
function groupBy(items, keyOf) {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

/**
 * Read one leg's job log.
 * Args: text, the raw log from GitHub (every line starts with a timestamp).
 * Returns: { leg, failed, complete, workers, scripts: [{ script, wall }], tests: [{ spec, title, seconds, wall }] }.
 *   `leg` is null when the log is not a leg's. `complete` is true when the leg's last step reported its end (a
 *   cancelled job's log stops before that). `workers` is the most any step used. `seconds` is what Playwright reports; `wall` is the time since the previous line, so
 *   it also holds the hooks that ran before the test (a page boot is 10-15 s that no test reports).
 */
export function parseLegLog(text) {
  const log = { leg: null, failed: false, complete: false, workers: 1, scripts: [], tests: [] };
  let step = {};
  let previous = 0;
  for (const line of text.split(/\r?\n/)) {
    const start = STEP_START.exec(line);
    const end = STEP_END.exec(line);
    const running = TESTS_START.exec(line);
    const test = TEST.exec(line);
    if (start) {
      log.leg = start[2];
      step = { isLast: start[3] === start[4], label: start[5], isPlaywright: false };
    } else if (running) {
      previous = secondsAt(running[1]);
      step.isPlaywright = true;
      log.workers = Math.max(log.workers, Number(running[2]));
    } else if (test) {
      const [, stamp, mark, spec, title, value, unit] = test;
      const seconds = value ? Number(value) * SECONDS_PER[unit] : 0;
      log.tests.push({ spec, title, seconds, wall: secondsAt(stamp) - previous });
      previous = secondsAt(stamp);
      if (mark === "✘") log.failed = true;
    } else if (end) {
      if (end[2] === "FAILED") log.failed = true;
      if (step.isLast) log.complete = true;
      if (!step.isPlaywright) log.scripts.push({ script: step.label, wall: Number(end[3]) });
    }
  }
  return log;
}

/**
 * Why a leg's timings cannot be used, or null when they can. Pure.
 * Args: log, from parseLegLog. Business rule: only a complete, first-try-green leg at one worker measures a spec.
 */
export function logProblem({ failed, complete, workers }) {
  if (failed) return "a test failed or was retried";
  if (!complete) return "the log stops before the leg's last step ended (cancelled or timed out?)";
  if (workers > 1)
    return `it ran ${workers} workers, so a test's wall time includes its neighbours`;
  return null;
}

/** The jobs of a run (from GitHub's jobs API) that did not succeed, as "name (conclusion)". Pure. */
export function unsuccessfulJobs(jobs) {
  return jobs
    .filter(({ conclusion }) => conclusion !== "success")
    .map(({ name, conclusion }) => `${name} (${conclusion ?? "not finished"})`);
}

/** True when a split step's filters select this test, by Playwright's own rules (case-insensitive, on the title). */
function selects(step, title) {
  const words = title.replaceAll(" › ", " ");
  const matches = (pattern) => new RegExp(pattern, "i").test(words);
  if (/@slow/.test(words) !== Boolean(step.slow)) return false;
  return (!step.grep || matches(step.grep)) && !(step.grepInvert && matches(step.grepInvert));
}

/**
 * The unit a test belongs to under the manifest as it is now, whatever the split was when the log was written.
 * Args: legs, the manifest; test, { spec, title }. Returns: "<spec>" or "<spec>#<part>".
 */
export function unitOf(legs, { spec, title }) {
  const parts = legs.flatMap((leg) => leg.steps).filter((s) => s.part && s.specs.includes(spec));
  const step = parts.find((candidate) => selects(candidate, title));
  return step ? `${spec}#${step.part}` : spec;
}

/**
 * Fit log(seconds) = test + job by alternating means and medians (a median, so one odd test cannot shift a job).
 * Args: jobs, [{ key, tests }] from parseLegLog, two runs or more.
 * Returns: { factors: Map(job key -> speed factor; 1 = the median job, 1.2 = 20 % slower),
 *   unlinked: job keys that share no test, directly or through other jobs, with the main group. Their factors are
 *   only relative to each other, on the assumption that they were average runners }.
 */
export function fitJobFactors(jobs) {
  const samples = jobs.flatMap(({ key, tests }) =>
    tests
      .filter(({ seconds }) => seconds >= MIN_FIT_SECONDS)
      .map((t) => ({ job: key, test: `${t.spec} ${t.title}`, log: Math.log(t.seconds) })),
  );
  const byTest = groupBy(samples, ({ test }) => test);
  const byJob = groupBy(samples, ({ job }) => job);
  const effect = new Map([...byJob.keys()].map((job) => [job, 0]));
  for (let round = 0; round < FIT_ROUNDS; round += 1) {
    const testEffect = new Map();
    for (const [test, s] of byTest)
      testEffect.set(test, mean(s.map((x) => x.log - effect.get(x.job))));
    for (const [job, s] of byJob)
      effect.set(job, median(s.map((x) => x.log - testEffect.get(x.test))));
  }
  const middle = median([...effect.values()]);
  const factors = new Map([...effect].map(([job, e]) => [job, Math.exp(e - middle)]));
  return { factors, unlinked: unlinkedJobs(byTest, byJob) };
}

/** The jobs outside the largest set of jobs that are linked by tests they both timed. */
function unlinkedJobs(byTest, byJob) {
  const parent = new Map([...byJob.keys()].map((job) => [job, job]));
  const root = (job) => (parent.get(job) === job ? job : root(parent.get(job)));
  for (const samples of byTest.values())
    for (const { job } of samples) parent.set(root(job), root(samples[0].job));
  const groups = [...groupBy(parent.keys(), root).values()].sort((a, b) => b.length - a.length);
  return groups.slice(1).flat();
}

/**
 * Each unit's seconds on a runner of factor 1: the geometric mean over the runs of (wall seconds / job factor).
 * Args: jobs, [{ key, run, tests, scripts }]; factors, from fitJobFactors; toUnit, (test) => unit name.
 * Returns: Map(unit -> { normalised, wall: { run: seconds } }).
 */
export function unitSeconds(jobs, factors, toUnit) {
  const pieces = jobs.flatMap((job) => [
    ...job.tests.map((t) => ({ unit: toUnit(t), job, wall: t.wall })),
    ...job.scripts.map((s) => ({ unit: s.script, job, wall: s.wall })),
  ]);
  const result = new Map();
  for (const [unit, ofUnit] of groupBy(pieces, (p) => p.unit)) {
    const wall = {};
    const logs = [];
    for (const [run, ofRun] of groupBy(ofUnit, (p) => p.job.run)) {
      const sum = (weigh) => ofRun.reduce((total, p) => total + weigh(p), 0);
      wall[run] = sum((p) => p.wall);
      logs.push(Math.log(sum((p) => p.wall / factors.get(p.job.key))));
    }
    result.set(unit, { normalised: Math.exp(mean(logs)), wall });
  }
  return result;
}

/** Total seconds of a list of [unit, seconds]. */
const load = (bin) => bin.reduce((sum, [, seconds]) => sum + seconds, 0);

/** Every way to take nothing or one unit from a leg. */
const choices = (bin) => [null, ...bin];

/** The best single move or swap between two legs, or null when none makes them more even. */
function bestExchange(a, b) {
  const [loadA, loadB] = [load(a), load(b)];
  let best = null;
  let gap = Math.abs(loadA - loadB) - 1e-9;
  for (const fromA of choices(a))
    for (const fromB of choices(b)) {
      const shift = (fromA?.[1] ?? 0) - (fromB?.[1] ?? 0);
      const newGap = Math.abs(loadA - loadB - 2 * shift);
      if (newGap < gap) [best, gap] = [{ fromA, fromB }, newGap];
    }
  return best;
}

/**
 * Pack units into legs so that the longest leg is short: longest first into the emptiest leg, then moves and swaps
 * between pairs of legs until none helps.
 * Args: units, [[name, seconds]]; count, how many legs.
 * Returns: [[name, seconds]][], longest leg first. Same input, same answer.
 */
export function packLegs(units, count) {
  const bins = Array.from({ length: count }, () => []);
  const longestFirst = [...units].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
  for (const unit of longestFirst) bins.reduce((a, b) => (load(b) < load(a) ? b : a)).push(unit);
  const pairs = bins.flatMap((_, i) => bins.slice(i + 1).map((_b, k) => [i, i + 1 + k]));
  const improve = ([i, j]) => {
    const found = bestExchange(bins[i], bins[j]);
    if (!found) return false;
    const { fromA, fromB } = found;
    const without = (bin, unit) => bin.filter((u) => u !== unit);
    const [a, b] = [without(bins[i], fromA), without(bins[j], fromB)];
    bins[i] = fromB ? [...a, fromB] : a;
    bins[j] = fromA ? [...b, fromA] : b;
    return true;
  };
  // Every exchange lowers the sum of squared leg lengths, so this ends. `filter`, not `some`: try every pair.
  while (pairs.filter(improve).length);
  return bins.sort((a, b) => load(b) - load(a));
}
