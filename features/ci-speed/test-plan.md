# Test Plan: faster CI

**Feature:** ci-speed
**Ticket:** none assigned
**Created:** 2026-12-22

## Coverage map (AC → test)

| Acceptance criterion | Test                                                                                             | Type            |
| -------------------- | ------------------------------------------------------------------------------------------------ | --------------- |
| AC-1, AC-4           | Read the job times of the first PR run and of one run on `main`                                  | manual, in CI   |
| AC-2                 | `node features/ci-speed/proof/compare-tests.mjs`                                                 | one-off proof   |
| AC-3                 | `npm run ci-legs`; `tools/check-ci-legs.test.mjs`                                                | check + unit    |
| AC-5                 | Workflow review and lint; a PR with one red leg must show a red `Probes gate`                    | review + manual |
| AC-6                 | `tools/detect-changes.test.mjs`; the first docs-only PR on GitHub                                | unit + manual   |
| AC-7                 | No change to `timeout` or `retries` in `playwright.config.mjs`                                   | review          |
| AC-8                 | `npm run ci-legs`; `legsFor`, `nightlyProblems` in `tools/check-ci-legs.test.mjs`; first nightly | check + manual  |

## Test cases

- [x] The check fails on: a spec in no leg, a spec in two legs, a missing file, a repeated leg id, a leg over budget, a single test run zero times or twice, a stale exception.
- [x] Docs-only is false for one game, workflow, tool, test, package, style or script file among documents, for a script or data file in `features/`, and for an empty diff.
- [x] A nightly leg may hold the `@slow` tests of a spec whose other tests run on PRs, but no test may be in both; only `schedule` and `workflow_dispatch` include it.
- [x] Test files are found by Playwright's own patterns (a `.spec.js` or `.test.mjs` cannot hide), and a file with a test name that nothing runs fails. Tried with temporary files in `tests/`.
- [x] A leg or test becomes nightly-only only when `tools/check-ci-legs.mjs` names it.
- [x] A document that a spec or probe names is never "docs only"; other events, no base, an unknown base and a rename out of `games/` run everything.
- [x] A cancelled, timed-out, retried or two-worker run is refused for balancing.
- [x] A server that does not start fails its step, and the leg's later steps still run (`tools/run-ci-leg.test.mjs`).
- [x] The split AC and phone specs pass leg by leg, so no part depends on a test in another part.
- [x] Runner factors are recovered from made-up timings, jobs with nothing in common are named, packing keeps every unit once (`tools/ci-timings.test.mjs`).
- [x] The package script takes the right path on a hit, a miss, a damaged, incomplete or unlisted cache file, a refused install, a dead mirror (the job fails) and a Chromium that does not start (`tools/setup-browser.test.mjs`, stubbed; also run once with real apt on Ubuntu 26.04).

## How to run

```
npm run test:tools
npm run ci-legs
node features/ci-speed/proof/compare-tests.mjs
npm run ci:leg -- ac-shared
npm run ci:leg -- nightly
```

## Runs and follow-ups

- [x] Compare the seconds each leg logs with its estimate and move specs if a leg passes 10 minutes. _Run 1: `proof/timings-run1.json`; legs regrouped._
- [x] The same for run 2. _15.1 min, prediction missed: runner speed; see `requirements.md`._
- [x] Runs 3 to 5. _Run 3 red (~15.7 min), run 4 14.5 min, run 5 14.8 min; see `requirements.md`._
- [x] System packages from the cache on GitHub. _Run 4: about 9 s._
- [ ] First docs-only PR after the merge: the legs are skipped and `Probes gate` passes (AC-6).
- [ ] Next rebalance: use recent runs (logs expire); the warning about the phone portrait jobs should be gone.
- [ ] First nightly run after the merge: the leg `nightly` ran, and its seconds replace the estimates in `tools/ci-legs.mjs`.
- [x] Trial two workers. _One run, 51074360668: slower (17.3 min) and two tests failed; not adopted._
