// Unit tests for .github/actions/setup-browser/install-system-packages.sh, with sudo, apt, Playwright and node
// replaced by stubs that log their calls. They prove which path is taken, not that apt accepts the packages.
// Run: npm run test:tools (skipped on Windows: the script only ever runs on GitHub's Linux runners)
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const SCRIPT = join(
  import.meta.dirname,
  "../.github/actions/setup-browser/install-system-packages.sh",
);
const LINUX = { skip: process.platform !== "linux" };

const STUBS = {
  "bin/sudo": 'exec "$@"',
  "bin/timeout": 'shift 3; exec "$@"', // drops "-k 10 <seconds>"
  "bin/tee": "cat >/dev/null",
  "bin/dpkg": 'echo "dpkg $*" >>"$LOG"',
  "bin/apt-get": 'echo "apt-get $*" >>"$LOG"',
  "bin/node": 'echo "launch" >>"$LOG"; exit "$LAUNCH_EXIT"',
  "node_modules/.bin/playwright":
    'echo "playwright $*" >>"$LOG"\n' +
    'case "$*" in *--dry-run*) exit "$MISSING_EXIT" ;; esac\n' +
    '[ "$NETWORK_EXIT" = 0 ] && echo downloaded >"$APT_ARCHIVES/font.deb"\nexit "$NETWORK_EXIT"',
};

/**
 * Run the script in a throw-away folder.
 * Args: cached, the text of a cached .deb (null = no cache); damaged, true to break its checksum; exits, the exit
 *   codes of the stubs. Returns: { status, output, calls: string[], cache: string[] file names }.
 */
function runScript({ cached = null, damaged = false, missing = 0, network = 0, launch = 0 }) {
  const dir = mkdtempSync(join(tmpdir(), "setup-browser-"));
  try {
    for (const folder of ["bin", "node_modules/.bin", "archives"])
      mkdirSync(join(dir, folder), { recursive: true });
    for (const [file, body] of Object.entries(STUBS))
      writeFileSync(join(dir, file), `#!/bin/bash\n${body}\n`, { mode: 0o755 });
    const cache = join(dir, "cache");
    if (cached !== null) {
      mkdirSync(cache);
      writeFileSync(join(cache, "font.deb"), damaged ? "damaged" : cached);
      const sum = createHash("sha256").update(cached).digest("hex");
      writeFileSync(join(cache, "SHA256SUMS"), `${sum}  font.deb\n`);
    }
    const env = {
      PATH: `${join(dir, "bin")}:${process.env.PATH}`,
      LOG: join(dir, "log"),
      DEB_CACHE: cache,
      APT_ARCHIVES: join(dir, "archives"),
      MISSING_EXIT: missing,
      NETWORK_EXIT: network,
      LAUNCH_EXIT: launch,
    };
    const { status, stdout, stderr } = spawnSync("bash", [SCRIPT], {
      cwd: dir,
      env,
      encoding: "utf8",
    });
    const calls = readFileSync(env.LOG, "utf8").trim().split("\n");
    const saved = readdirSync(dir).includes("cache") ? readdirSync(cache).sort() : [];
    return { status, output: stdout + stderr, calls, cache: saved };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const NETWORK = "playwright install-deps chromium";
const networkTries = ({ calls }) => calls.filter((call) => call === NETWORK).length;

test("cache hit: installs the saved files with no package source, checks, launches", LINUX, () => {
  const run = runScript({ cached: "font" });
  assert.equal(run.status, 0, run.output);
  assert.equal(networkTries(run), 0);
  assert.match(run.calls[0], /^apt-get .*SourceList=\/dev\/null .*install .*font\.deb$/);
  assert.deepEqual(run.calls.slice(1), ["playwright install-deps --dry-run chromium", "launch"]);
});

test("cache miss: installs from the network and saves the files with checksums", LINUX, () => {
  const run = runScript({});
  assert.equal(run.status, 0, run.output);
  assert.equal(networkTries(run), 1);
  assert.deepEqual(run.cache, ["SHA256SUMS", "font.deb"]);
});

test("damaged cache: nothing from it is installed; the network is used", LINUX, () => {
  const run = runScript({ cached: "font", damaged: true });
  assert.equal(run.status, 0, run.output);
  assert.equal(networkTries(run), 1);
  assert.ok(!run.calls.some((call) => /apt-get .*install/.test(call)));
});

test("a cache that lacks a package falls back to the network", LINUX, () => {
  const run = runScript({ cached: "font", missing: 1 });
  assert.equal(run.status, 0, run.output);
  assert.equal(networkTries(run), 1);
});

test(
  "the network failing twice warns, saves nothing, and goes on if Chromium starts",
  LINUX,
  () => {
    const run = runScript({ network: 1 });
    assert.equal(run.status, 0, run.output);
    assert.equal(networkTries(run), 2);
    assert.match(run.output, /::warning::apt did not finish/);
    assert.deepEqual(run.cache, []);
  },
);

test("the job fails whenever Chromium does not start, on every path", LINUX, () => {
  for (const how of [{ cached: "font" }, {}, { network: 1 }]) {
    const run = runScript({ ...how, launch: 1 });
    assert.equal(run.status, 1);
    assert.match(run.output, /::error::Chromium does not start/);
  }
});
