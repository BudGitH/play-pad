// Playwright config for PlayPad's browser tests (dev-only; see tests/smoke.spec.mjs).
//
// Two projects with their own settings (R2-Q-01):
//   core          the hub, every game's smoke test and the other games' specs (fast)
//   kampung-quest the Kampung Quest acceptance and phone specs (software-GL 3D, several minutes)
// `npm run smoke` runs both (everything except @slow); see package.json for the
// per-project scripts. CI runs them as the balanced legs of tools/ci-legs.mjs.
import { defineConfig, devices } from "@playwright/test";

// PW_PORT lets parallel checkouts (git worktrees) each run their own server instead of reusing another tree's.
const PORT = Number(process.env.PW_PORT) || 5599;
const KQ_SPECS = /kampung-quest-.*\.spec\.mjs$/;

export default defineConfig({
  testDir: "tests",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  // One worker on CI: two browsers sharing a runner's CPU for software-GL 3D lost tests to timeouts (PLAY-015).
  // PW_WORKERS is a trial switch, set per leg or per manual run of probes.yml (features/ci-speed/requirements.md).
  workers: Number(process.env.PW_WORKERS) || (process.env.CI ? 1 : undefined),
  // `list` prints each test as it ends, so the log of a leg that hits its time limit shows where it hung;
  // `github` adds the failure annotations.
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices["Desktop Chrome"],
    // Evidence for a red CI run: kept only for failures, uploaded as an artifact by the workflows (PLAY-015).
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Optional: point at a pre-installed Chromium (e.g. cloud dev boxes) instead
    // of the one `npx playwright install` downloads.
    // `--disable-dev-shm-usage`: CI runners give a container a small /dev/shm, and software-GL
    // (SwiftShader) 3D fills it with framebuffers, so the renderer is killed mid-test and Playwright
    // reports "Target page, context or browser has been closed" instead of an assertion. Writing the
    // shared memory to /tmp instead costs nothing locally (16 GB /dev/shm here) and stops the crash.
    launchOptions: {
      args: ["--disable-dev-shm-usage"],
      ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
    },
  },
  projects: [
    { name: "core", testIgnore: KQ_SPECS },
    // Kampung Quest (PLAY-015):
    // - timeout: every test drives a software-GL 3D world, and one `evaluate` of 20-40 s of sim (a teleport
    //   plus a scenario) is normal on a 2-core runner. The 30 s default turned that into "Target page ...
    //   closed" (Playwright closes the page at the timeout), which read like a crash. 120 s is the floor;
    //   files that need more still set their own.
    // - trace off: its specs share one heavy page per file, and starting a trace on it timed out the
    //   "trace recording" fixture on 2 CPUs. Failure screenshots are still kept.
    { name: "kampung-quest", testMatch: KQ_SPECS, timeout: 120_000, use: { trace: "off" } },
  ],
  webServer: {
    command: `node tools/serve.mjs ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
});
