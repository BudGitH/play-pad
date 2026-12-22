// Unit tests for tools/detect-changes.mjs: the browser legs are skipped for documentation and nothing else. Run: npm run test:tools
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { changedFiles, decide, isDocsOnly } from "./detect-changes.mjs";

const ROOT = join(import.meta.dirname, "..");

/**
 * Give `use` a throw-away git repository with one commit (a game page and a document) and that commit's id.
 * Args: use, ({ dir, base, commit }) => void; `commit()` commits whatever changed in `dir`.
 */
function withRepo(use) {
  const dir = mkdtempSync(join(tmpdir(), "detect-changes-"));
  const git = (...args) => {
    const who = [
      "-c",
      "user.name=t",
      "-c",
      "user.email=t@example.com",
      "-c",
      "commit.gpgsign=false",
    ];
    return execFileSync("git", [...who, ...args], { cwd: dir, encoding: "utf8" }).trim();
  };
  const commit = () => {
    git("add", "-A");
    git("commit", "-q", "--no-verify", "-m", "x");
    return git("rev-parse", "HEAD");
  };
  try {
    git("init", "-q");
    for (const folder of ["games", "docs"]) mkdirSync(join(dir, folder));
    writeFileSync(join(dir, "games/guide.md"), "a page of a game\n".repeat(20));
    writeFileSync(join(dir, "docs/note.md"), "a note\n");
    use({ dir, base: commit(), commit });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("documentation alone skips the legs", () => {
  assert.equal(isDocsOnly(["docs/DECISIONS.md", "SECURITY.md", "features/x/shots/a.png"]), true);
});

test("one other file is enough to run them", () => {
  for (const file of [
    "games/kampung-quest/CLAUDE.md",
    "games/snap/index.html",
    "features/sparkle-salon/probe.mjs",
    "features/kampung-quest-playability/figures/audit-lib.mjs",
    "features/x/data.json",
    ".github/workflows/ci.yml",
    "tools/ci-legs.mjs",
    "tests/smoke.spec.mjs",
    "package-lock.json",
    "styles/tokens.css",
    "scripts/theme.js",
    "index.html",
    "_headers",
    "docs/tool.js",
    // Read by the static checks of tests/probes/stride-probe.mjs:
    "README.md",
    "CLAUDE.md",
    "docs/ARCHITECTURE.md",
    "docs/CONVENTIONS.md",
  ])
    assert.equal(isDocsOnly(["docs/DECISIONS.md", file]), false, file);
});

test("no document that a spec or probe names counts as documentation", () => {
  const readers = globSync(["tests/**/*.{js,mjs}", "features/*/probe.mjs"], { cwd: ROOT });
  const quoted = /["'`]\/?([\w./-]+\.(?:md|html|png|jpg|mp4))["'`]/g;
  const named = readers.flatMap((file) =>
    [...readFileSync(join(ROOT, file), "utf8").matchAll(quoted)].map(([, path]) => path),
  );
  assert.ok(named.includes("docs/ARCHITECTURE.md")); // the scan works
  const missed = named.filter((path) => existsSync(join(ROOT, path)) && isDocsOnly([path]));
  assert.deepEqual(missed, [], "add these to READ_BY_PROBES in tools/detect-changes.mjs");
});

test("a pull request that changes only a document skips the legs", () => {
  withRepo(({ dir, base, commit }) => {
    writeFileSync(join(dir, "docs/note.md"), "changed\n");
    commit();
    assert.equal(decide({ EVENT: "pull_request", PR_BASE: base }, dir), false);
  });
});

test("any other event, no base, or a base git does not know runs them", () => {
  withRepo(({ dir, base, commit }) => {
    writeFileSync(join(dir, "docs/note.md"), "changed\n");
    commit();
    for (const EVENT of ["push", "schedule", "workflow_dispatch", undefined])
      assert.equal(decide({ EVENT, PR_BASE: base }, dir), true, EVENT);
    assert.equal(decide({ EVENT: "pull_request", PR_BASE: "" }, dir), true);
    assert.deepEqual(changedFiles("0".repeat(40), dir), []);
    assert.equal(decide({ EVENT: "pull_request", PR_BASE: "0".repeat(40) }, dir), true);
  });
});

test("a game file moved into docs/ is still a change to games/", () => {
  withRepo(({ dir, base, commit }) => {
    renameSync(join(dir, "games/guide.md"), join(dir, "docs/guide.md"));
    commit();
    assert.deepEqual(changedFiles(base, dir), ["docs/guide.md", "games/guide.md"]);
    assert.equal(decide({ EVENT: "pull_request", PR_BASE: base }, dir), true);
  });
});

test("an empty diff runs them", () => {
  assert.equal(isDocsOnly([]), false);
});
