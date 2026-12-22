# Test Plan: faster CI

**Feature:** ci-speed
**Ticket:** none assigned
**Created:** 2026-12-22

## Coverage map (AC → test)

| Acceptance criterion | Test                                                                          | Type            |
| -------------------- | ----------------------------------------------------------------------------- | --------------- |
| AC-1, AC-4           | Read the job times of the first PR run and of one run on `main`               | manual, in CI   |
| AC-2                 | `node features/ci-speed/proof/compare-tests.mjs`                              | one-off proof   |
| AC-3                 | `npm run ci-legs`; `tools/check-ci-legs.test.mjs`                             | check + unit    |
| AC-5                 | Workflow review and lint; a PR with one red leg must show a red `Probes gate` | review + manual |
| AC-6                 | `tools/detect-changes.test.mjs`                                               | unit            |
| AC-7                 | No change to `timeout` or `retries` in `playwright.config.mjs`                | review          |

## Test cases

- [x] The check fails on: a spec in no leg, a spec in two legs, a missing file, a repeated leg id, a leg over budget, a single test run zero times or twice, a stale exception.
- [x] Docs-only is false for one game, workflow, tool, test, package, style or script file among documents, for a script or data file in `features/`, and for an empty diff.
- [x] The split AC and phone specs pass leg by leg, so no part depends on a test in another part.

## How to run

```
npm run test:tools
npm run ci-legs
node features/ci-speed/proof/compare-tests.mjs
npm run ci:leg -- ac-shared
```

## After the merge

- [x] Compare the seconds each leg logs with its estimate and move specs if a leg passes 10 minutes. _Run 1: `proof/timings-run1.json`; legs regrouped._
- [ ] The same for run 2, which tests the prediction in `requirements.md`.
- [ ] Trial two workers: `gh workflow run probes.yml --ref <branch> -f workers=2`, three runs, then compare time and retries.
