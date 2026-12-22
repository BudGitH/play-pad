// Unit tests for .github/actions/setup-browser/install-system-packages.sh, with sudo, apt, Playwright and node
// replaced by stubs that log their calls. They prove which path is taken, not that apt accepts the packages.
// Run: npm run test:tools (skipped on Windows: the script only ever runs on GitHub's Linux runners)
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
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
  "bin/apt-get": 'echo "apt-get $*" >>"$LOG"\ncase "$*" in *" install "*) exit "$APT_EXIT" ;; esac',
  "bin/node": 'echo "launch" >>"$LOG"; exit "$LAUNCH_EXIT"',
  "node_modules/.bin/playwright":
    'echo "playwright $*" >>"$LOG"\n' +
    'case "$*" in *--dry-run*) exit "$MISSING_EXIT" ;; esac\n' +
    '[ "$NETWORK_EXIT" = 0 ] && echo downloaded >"$APT_ARCHIVES/font.deb"\nexit "$NETWORK_EXIT"',
};

/** Fill the throw-away folder with the stubs and, unless `cached` is null, a cache. Returns: the cache's path. */
function prepareFolder(dir, cached, extra) {
  for (const folder of ["bin", "node_modules/.bin", "archives"])
    mkdirSync(join(dir, folder), { recursive: true });
  for (const [file, body] of Object.entries(STUBS))
    writeFileSync(join(dir, file), `#!/bin/bash\n${body}\n`, { mode: 0o755 });
  const cache = join(dir, "cache");
  if (cached !== null) {
    mkdirSync(cache);
    writeFileSync(join(cache, "font.deb"), cached);
    const sum = createHash("sha256").update(cached).digest("hex");
    writeFileSync(join(cache, "SHA256SUMS"), `${sum}  font.deb\n`);
  }
  for (const [file, text] of Object.entries(extra))
    if (text === null) rmSync(join(cache, file));
    else writeFileSync(join(cache, file), text);
  return cache;
}

/**
 * Run the script in a throw-away folder.
 * Args: cached, the text of a cached font.deb (null = no cache); extra, { file: text } to put in the cache folder
 *   afterwards (null deletes the file); refused, missing, network, launch, the exit codes of the stubs for the cached
 *   install, Playwright's dry run, its network install and Chromium.
 * Returns: { status, output, calls: string[], cache: { file: text } }.
 */
function runScript({
  cached = null,
  extra = {},
  refused = 0,
  missing = 0,
  network = 0,
  launch = 0,
}) {
  const dir = mkdtempSync(join(tmpdir(), "setup-browser-"));
  try {
    const cache = prepareFolder(dir, cached, extra);
    const env = {
      PATH: `${join(dir, "bin")}:${process.env.PATH}`,
      LOG: join(dir, "log"),
      DEB_CACHE: cache,
      APT_ARCHIVES: join(dir, "archives"),
      APT_EXIT: refused,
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
    const files = existsSync(cache) ? readdirSync(cache).sort() : [];
    const saved = files.map((file) => [file, readFileSync(join(cache, file), "utf8")]);
    return { status, output: stdout + stderr, calls, cache: Object.fromEntries(saved) };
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
  assert.deepEqual(Object.keys(run.cache), ["SHA256SUMS", "font.deb"]);
  assert.equal(run.cache["font.deb"], "downloaded\n");
});

test(
  "a cache that is not exactly its list: nothing from it is installed; network used",
  LINUX,
  () => {
    const sum = createHash("sha256").update("font").digest("hex");
    const cases = {
      "a damaged file": { "font.deb": "damaged" },
      "a listed file is missing": { "font.deb": null },
      "an unlisted package": { "other.deb": "x" },
      "an empty list": { SHA256SUMS: "" },
      "a path outside the folder": { SHA256SUMS: `${sum}  ../cache/font.deb\n` },
    };
    for (const [name, extra] of Object.entries(cases)) {
      const run = runScript({ cached: "font", extra });
      assert.equal(run.status, 0, `${name}: ${run.output}`);
      assert.equal(networkTries(run), 1, name);
      assert.ok(!run.calls.some((call) => /apt-get .*install/.test(call)), name);
      assert.equal(run.cache["font.deb"], "downloaded\n", `${name}: a complete set replaces it`);
    }
  },
);

test(
  "a cached install that apt refuses, or that lacks a package: network, cache kept",
  LINUX,
  () => {
    for (const how of [{ refused: 1 }, { missing: 1 }]) {
      const run = runScript({ cached: "font", ...how });
      assert.equal(run.status, 0, run.output);
      assert.equal(networkTries(run), 1);
      // apt then downloaded only the rest, which is not a complete set: it must not replace the cache.
      assert.equal(run.cache["font.deb"], "font");
    }
  },
);

test("the network failing twice fails the job, even if Chromium would start", LINUX, () => {
  for (const how of [{}, { cached: "font", missing: 1 }]) {
    const run = runScript({ ...how, network: 1 });
    assert.equal(run.status, 1);
    assert.equal(networkTries(run), 2);
    assert.match(run.output, /::error::the system packages could not be installed/);
    assert.ok(!run.calls.includes("launch"));
  }
  assert.deepEqual(runScript({ network: 1 }).cache, {});
});

test("the job fails when Chromium does not start after either install", LINUX, () => {
  for (const how of [{ cached: "font" }, {}]) {
    const run = runScript({ ...how, launch: 1 });
    assert.equal(run.status, 1);
    assert.match(run.output, /::error::Chromium does not start/);
  }
});
