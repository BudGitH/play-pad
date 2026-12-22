# QA Report (Post-Run Findings): faster CI

**Ticket:** none assigned · **Date:** 2026-12-22 · **Reviewed:** PR #45 at 0e827cc · **Panel:** ACCURACY, QUALITY, COMPLIANCE, RISK (independent, round 1)

## Verdict

**No CRITICAL or HIGH finding in the code.** One HIGH in the records (C1), closed by this file, the waiver and the feasibility note. The code findings were fixed after the review; the panel has not reviewed the fixes. Each fix has a unit test.

## Findings: accuracy, risk

| ID  | Sev    | Finding                                                                                                                                        | Resolution                                                                                              |
| --- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| A1  | MEDIUM | The leg check knew only `*.spec.mjs`: a `tests/x.spec.js` or `tests/x.test.mjs` with a Playwright test ran in no leg, and the check said "ok". | Fixed: Playwright is asked which files hold tests. A file with a test name that nothing runs fails too. |
| A2  | LOW    | Marking PR legs `when: "nightly"` passed `check`, `smoke` and the gate.                                                                        | Fixed: nightly legs and nightly-only tests must be named in `tools/check-ci-legs.mjs`.                  |
| A3  | MEDIUM | With no cache and a dead mirror the job went on with a warning, possibly without the fonts. The cached install took any `.deb` in the folder.  | Fixed: the job fails after two attempts; only the files on the checksum list are installed.             |
| A4  | MEDIUM | A docs-only PR could change a document that the Sunset Stride probe reads, and break `main`.                                                   | Fixed: those four documents count as code; a test finds new ones.                                       |
| A5  | LOW    | `ci:rebalance` accepted cancelled, timed-out and two-worker runs.                                                                              | Fixed: refused, with the reason.                                                                        |
| A6  | LOW    | A probe server that did not start ended the leg, against the header comment.                                                                   | Fixed: that step fails, later steps run, the leg fails.                                                 |
| R1  | LOW    | The cached browser is not checked again until the Playwright version changes.                                                                  | Accepted; recorded in `requirements.md`.                                                                |
| R2  | MEDIUM | Older than this PR: the `main` ruleset requires only `check` and `smoke`, so a red `Probes gate` does not block a merge.                       | Open, owner action: require it once AC-14 is stable (`docs/IDEAS.md`).                                  |

## Findings: quality

| ID  | Sev    | Finding                                                                                                         | Resolution                                                                        |
| --- | ------ | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Q1  | MEDIUM | The fail-safes of `tools/detect-changes.mjs` had no test; removing `--no-renames` failed nothing.               | Fixed: tested in a temporary git repository.                                      |
| Q2  | MEDIUM | A `grep` that selects nothing, or a spec that does not load, ended the check in a stack dump.                   | Fixed: the message names the leg, gives Playwright's error and says what to edit. |
| Q3  | LOW    | The header of `tests/kampung-quest-ac.spec.mjs` says "three legs"; there are four (boot, shared, budget, slow). | Deferred to the AC-14 change, which edits that file.                              |
| Q4  | LOW    | Three documents described `npm run check` without `test:tools` and `ci-legs`.                                   | Fixed.                                                                            |
| Q5  | LOW    | `requirements.md` and `test-plan.md` still waited for run 3 and counted 25 jobs.                                | Fixed: 22 jobs.                                                                   |
| Q6  | LOW    | Same as A6.                                                                                                     | Fixed.                                                                            |
| Q7  | LOW    | No test that a partly used cache is kept, nor for a refused install.                                            | Fixed.                                                                            |
| Q8  | LOW    | The timing tests did not pin the geometric mean or the sum over a spec's tests.                                 | Fixed.                                                                            |
| Q9  | LOW    | The manifest did not say that split parts depend on test titles.                                                | Fixed in its header.                                                              |

## Findings: compliance

| ID  | Sev    | Finding                                                                                           | Resolution                                                                      |
| --- | ------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| C1  | HIGH   | The record had no QA report, product validation or feasibility note.                              | Fixed: this file, `product-validation.md` (owner's waiver), `requirements.md`.  |
| C2  | MEDIUM | Product validation neither done nor waived in writing.                                            | Waiver recorded.                                                                |
| C3  | MEDIUM | Runs 3 to 5 and the two-worker trial were not recorded.                                           | Fixed in `requirements.md`.                                                     |
| C4  | MEDIUM | Findings ledger: a ticket was missing, one finding had two rows, the AC-14 reds were not entered. | Fixed: PLAY-028, rows merged, new row.                                          |
| C5  | MEDIUM | No command recorded for the timing files.                                                         | Fixed in `requirements.md`; the script behind `timings-run1.json` was not kept. |
| C6  | MEDIUM | Stale lines in the brain docs; follow-ups not listed.                                             | Fixed.                                                                          |

## Verified clean

- **Coverage, checked independently by the accuracy reviewer.** The old scripts on `origin/main` make 700 test executions, 690 different; the 10 extra are the missions spec's second run. The PR legs with `smoke` run exactly those 690, none twice. With the nightly leg: 710, which is every test. (`proof/` shows 3 more on each side: it also lists the probe scripts.)
- **Quality reviewer:** `npm run check` and `npm run secrets` clean, no new lint warning, lint baseline unchanged, the gate fails closed.

## Open (proved only by GitHub)

- The first docs-only PR (AC-6), the first nightly run (AC-8), and this fix pass in CI.
