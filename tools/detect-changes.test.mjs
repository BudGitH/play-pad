// Unit tests for tools/detect-changes.mjs: the browser legs are skipped for documentation and nothing else. Run: npm run test:tools
import assert from "node:assert/strict";
import { test } from "node:test";
import { isDocsOnly } from "./detect-changes.mjs";

test("documentation alone skips the legs", () => {
  assert.equal(isDocsOnly(["docs/DECISIONS.md", "README.md", "features/x/shots/a.png"]), true);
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
  ])
    assert.equal(isDocsOnly(["docs/DECISIONS.md", file]), false, file);
});

test("an empty diff runs them", () => {
  assert.equal(isDocsOnly([]), false);
});
