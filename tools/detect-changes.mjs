// Decide whether a CI run may skip the browser legs (the `Detect changes` job of probes.yml). Dev-only; never shipped.
//
// RULE: only a pull request may skip them, and only when EVERY changed file is documentation by the short list
//   below. Pushes to main, nightly and manual runs always run everything, and so does any doubt: no usable base,
//   a git error, an empty diff, a file nobody thought of.
// Not on the list on purpose: anything in games/ (even a .md is served and read by a probe), scripts and data in
//   features/ (specs import features/**/*.mjs), .github/, tools/, tests/, package files.
//
// Usage (in Actions): EVENT=<event name> PR_BASE=<base sha> node tools/detect-changes.mjs   (needs full git history)
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DOCS_ONLY = [
  /^docs\/.+\.md$/,
  /^[^/]+\.md$/, // README.md, CLAUDE.md ... in the repo root
  /^features\/.+\.(md|html|png|jpg|mp4)$/, // feature records: notes, mockups, screenshots
];

/**
 * True when nothing a browser test exercises can have changed. Pure.
 * Args: files, string[] of changed paths, both sides of a rename included.
 * Returns: boolean; false for an empty list, which means the diff was not understood.
 */
export function isDocsOnly(files) {
  return files.length > 0 && files.every((file) => DOCS_ONLY.some((rule) => rule.test(file)));
}

/**
 * The files a PR changes; none when git cannot say, which means "run everything".
 * `--no-renames`: a game file moved into docs/ must still show as a change to games/.
 */
function changedFiles(base) {
  try {
    const args = ["diff", "--name-only", "--no-renames", "-z", base, "HEAD"];
    const out = execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    return out.split("\0").filter(Boolean);
  } catch (error) {
    console.log(`git diff against ${base} failed: ${error.message}`);
    return [];
  }
}

/** Whether the legs must run, with the reason in the log. */
function decide({ EVENT, PR_BASE }) {
  if (EVENT !== "pull_request" || !PR_BASE) {
    console.log(`${EVENT || "no event"}: running every leg`);
    return true;
  }
  const files = changedFiles(PR_BASE);
  const docsOnly = isDocsOnly(files);
  console.log(`${files.length} changed files, docs only: ${docsOnly}`);
  return !docsOnly;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const line = `run=${decide(process.env)}`;
  console.log(line);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, line + "\n");
}
