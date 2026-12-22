// Run one CI leg from tools/ci-legs.mjs, in CI or locally. Dev-only; never shipped.
//
// Usage: npm run ci:leg -- <id>              run the leg (every step runs even if an earlier one failed,
//                                   or if the static server a probe needs did not start: that step fails)
//        node tools/run-ci-leg.mjs --table   the legs with their estimated minutes
//        node tools/run-ci-leg.mjs --matrix <event> [leg] [repeat]   the job matrix probes.yml uses for a GitHub
//                                   event, as one line of JSON (only `schedule` and `workflow_dispatch` include the
//                                   nightly legs). With a leg id: only that leg, `repeat` times (a manual run's inputs)
// Env:   PW_WORKERS (Playwright workers), PW_PORT, PW_CHROMIUM_PATH: see playwright.config.mjs.
// Exit:  1 when any step failed, 2 on an unknown leg, a missing event or a bad `repeat`.   Unit tests: npm run test:tools
import { spawn, spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ALL_LEGS, isNightly, legSeconds, legsFor, playwrightArgs } from "./ci-legs.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLAYWRIGHT = join(ROOT, "node_modules", "@playwright", "test", "cli.js");

/** Run a Node script to the end with its output shown; true when it exits 0. */
function runNode(args, env = process.env) {
  return spawnSync(process.execPath, args, { cwd: ROOT, env, stdio: "inherit" }).status === 0;
}

/**
 * Start the static server and wait until it answers.
 * Throws when it exits (port taken, perhaps by another checkout whose files must not be tested) or after 10 s.
 */
async function startServer(port) {
  const child = spawn(process.execPath, ["tools/serve.mjs", String(port)], {
    cwd: ROOT,
    stdio: "ignore",
  });
  for (let tries = 0; tries < 50 && child.exitCode === null; tries += 1) {
    await new Promise((done) => setTimeout(done, 200)); // first, so a server that cannot bind has exited
    const up = await fetch(`http://localhost:${port}/`).then(
      (r) => r.ok,
      () => false,
    );
    if (up && child.exitCode === null) return child;
  }
  child.kill();
  throw new Error(`tools/serve.mjs did not start on port ${port} (is the port in use?)`);
}

/** Stop a server and wait for it to exit: Playwright's own server may need the same port in the next step. */
function stopServer(child) {
  if (child.exitCode !== null) return Promise.resolve();
  return new Promise((done) => {
    child.once("exit", done);
    child.kill();
  });
}

/** Run a probe script, with the static server up around it when the step asks for one. True when it passed;
 *  a server that does not start fails this step only, so the leg's other steps still report. */
async function runProbe(step) {
  if (!step.needsServer) return runNode([step.script]);
  const port = Number(process.env.PW_PORT) || 5599;
  const server = await startServer(port).catch((error) => console.error(error.message));
  if (!server) return false;
  try {
    return runNode([step.script], { ...process.env, BASE_URL: `http://localhost:${port}` });
  } finally {
    await stopServer(server);
  }
}

/** Run one step; true when it passed. Each Playwright step has its own output folder, because Playwright
 *  empties the folder at the start of a run and would delete an earlier step's failure evidence. */
function runStep(leg, step, index) {
  if (step.script) return runProbe(step);
  return runNode([
    PLAYWRIGHT,
    ...playwrightArgs(step),
    `--output=test-results/${leg.id}-${index + 1}`,
  ]);
}

/** Run every step of a leg and report how long each took. Returns the number of failed steps. */
export async function runLeg(leg) {
  let failed = 0;
  for (const [index, step] of leg.steps.entries()) {
    const label = step.script ?? step.specs.join(" ");
    console.log(`\n== ${leg.id} step ${index + 1}/${leg.steps.length}: ${label}`);
    const started = Date.now();
    const passed = await runStep(leg, step, index);
    if (!passed) failed += 1;
    const seconds = Math.round((Date.now() - started) / 1000);
    console.log(
      `== ${passed ? "passed" : "FAILED"} in ${seconds} s (estimate ${step.seconds} s at 1 worker)`,
    );
  }
  return failed;
}

/** The legs as aligned text, longest first. */
function table() {
  return [...ALL_LEGS]
    .sort((a, b) => legSeconds(b) - legSeconds(a))
    .map((leg) => {
      const minutes = (legSeconds(leg) / 60).toFixed(1).padStart(5);
      return `${minutes} min  ${leg.id}  (${leg.name})${isNightly(leg) ? "  [nightly only]" : ""}`;
    })
    .join("\n");
}

/** The most copies of one leg a manual run may start: GitHub runs about 20 jobs of an account at once. */
const MAX_REPEAT = 20;

/** A manual run's `repeat` input as a number; empty means 1. Throws when it is not a whole number in range. */
function parseRepeat(text) {
  const repeat = /^\d+$/.test(text || "1") ? Number(text || "1") : NaN;
  if (repeat >= 1 && repeat <= MAX_REPEAT) return repeat;
  throw new Error(
    `repeat must be a whole number from 1 to ${MAX_REPEAT}, not ${JSON.stringify(text)}`,
  );
}

/**
 * The `include` list GitHub Actions turns into one job per entry. Pure.
 * Args: event, `github.event_name`; only, a leg id (empty: every leg of the event); repeatText, how many copies of
 *   that leg to run side by side, as typed (empty: 1).
 * Returns: [{ id, name, workers }]. Copies also have `suffix` ("-3"), which keeps their artifact names apart.
 * Throws: on a leg the event does not run, a `repeat` out of range, or a `repeat` above 1 without a leg.
 */
export function jobMatrix(event, only = "", repeatText = "") {
  const jobs = legsFor(event).map(({ id, name, workers = 1 }) => ({ id, name, workers }));
  const repeat = parseRepeat(repeatText);
  if (!only) {
    if (repeat > 1) throw new Error("repeat needs a leg: set `leg` to the id of the one to repeat");
    return jobs;
  }
  const job = jobs.find(({ id }) => id === only);
  if (!job) {
    const ids = jobs.map(({ id }) => id).join(", ");
    throw new Error(`Unknown leg ${JSON.stringify(only)}. Legs: ${ids}`);
  }
  if (repeat === 1) return [job];
  return Array.from({ length: repeat }, (_, i) => ({
    ...job,
    name: `${job.name} (${i + 1}/${repeat})`,
    suffix: `-${i + 1}`,
  }));
}

/** Print the job matrix, or why there is none. Args: as jobMatrix. Returns: exit code. */
function printMatrix(event, only, repeatText) {
  try {
    console.log(JSON.stringify(jobMatrix(event, only, repeatText)));
    return 0;
  } catch (error) {
    console.error(error.message);
    return 2;
  }
}

/**
 * Do what the command line asks.
 * Args: wanted, a leg id, --table or --matrix; event, only, repeatText, for --matrix (jobMatrix). Returns: exit code.
 */
async function main(wanted, event, only, repeatText) {
  if (wanted === "--table") {
    console.log(table());
    return 0;
  }
  if (wanted === "--matrix" && event) return printMatrix(event, only, repeatText);
  if (wanted === "--matrix") {
    console.error("--matrix needs the GitHub event name, e.g. pull_request");
    return 2;
  }
  const leg = ALL_LEGS.find(({ id }) => id === wanted);
  if (leg) return (await runLeg(leg)) ? 1 : 0;
  const ids = ALL_LEGS.map(({ id }) => id).join(", ");
  console.error(`Unknown leg "${wanted ?? ""}". Legs: ${ids}`);
  return 2;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exit(await main(...process.argv.slice(2)));
