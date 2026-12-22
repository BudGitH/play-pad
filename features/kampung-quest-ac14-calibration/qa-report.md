# QA Report (Post-Run Findings): AC-14 frame time judged relative to the machine

**Ticket:** none assigned · **Date:** 2026-12-22 · **Reviewed:** branch `claude/zen-gates-6yvq0h` at dfca788 against `main` · **Lenses:** ACCURACY, QUALITY, COMPLIANCE, RISK (one independent reviewer covered all four, round 1)

## Verdict

**Overall result = PASS.** No CRITICAL or HIGH finding. The MEDIUM findings were fixed after the review by the same reviewer; nobody else has reviewed those fixes. The gate's new name (R1) can only be proved by GitHub.

## Findings: accuracy, risk

| ID  | Sev    | Finding                                                                                                                                                                                                                                   | Resolution                                                                                                                                                                |
| --- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | MEDIUM | A manual run of one leg reported its gate as `Probes gate` on the same commit as the PR's. A green one-leg run could pass for the full gate, or satisfy a ruleset that requires it (today the ruleset requires only `check` and `smoke`). | Fixed: such a run reports as `Probes gate (one leg only)`.                                                                                                                |
| A1  | MEDIUM | If the game gets cheaper, the self-check's fixed extra work no longer reaches the limit. By projection a 10 % cheaper frame turns it red on 5 of 20 runners, and nothing said why.                                                        | Documented in `requirements.md` and beside the test: re-derive the baseline. It fails closed.                                                                             |
| A2  | LOW    | The line's slope is loosely known: the second run alone fits `10.96 + 1.97 x calMs`, the committed line is `5.92 + 2.67 x calMs`. One runner supports the fast end.                                                                       | Accepted: the committed line judges both runs correctly, and a fit on all 20 jobs meets every threshold with one job left out (highest plain 1.155, lowest slowed 1.269). |
| A3  | LOW    | `tools/ac14-harvest.mjs` checks the lowest slowed row, not that every job has one, and only warns when a job's log cannot be read.                                                                                                        | Accepted: a person reads the output, and at least 10 jobs with plain rows are required. Both runs had 10 slowed rows.                                                     |
| A4  | LOW    | The harvest's per-row verdict says "pass" or "slow" even for a row outside the calibration range.                                                                                                                                         | Accepted: the summary counts such rows and fails on any.                                                                                                                  |
| A5  | LOW    | A slowdown in one scene only is seen late: about 27 % at the low mosque.                                                                                                                                                                  | Accepted; recorded in `requirements.md`.                                                                                                                                  |

## Findings: quality, compliance

| ID  | Sev    | Finding                                                                                                                                                   | Resolution                                                                      |
| --- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Q1  | MEDIUM | The performance note in `tests/kampung-quest-ac.spec.mjs` still described the replaced rule: a median, and a 27 ms limit scaled from a reference machine. | Fixed.                                                                          |
| Q2  | LOW    | The leg's seconds for the AC-14 step were marked as an estimate although 20 CI jobs had measured them.                                                    | Fixed: 195 s kept (measured mean 197 s).                                        |
| Q3  | LOW    | `burn` in `slowFrames` is called a 4x4 matrix product but adds three terms of four.                                                                       | Accepted: it only has to cost time, and changing it would need a new CI sample. |
| C1  | MEDIUM | No QA report or product validation; ledger, decisions, map and backlog still described the work as open.                                                  | Fixed: this file, `product-validation.md` and the brain docs.                   |

## Found beside the change

- **PLAY-029 (MEDIUM, open, not caused by this change):** Sunset Stride's footfall check failed on 1 of 10 runners in each sampling run. It was first taken for another time budget that depends on the runner. It is not: the probe counts cues at the edge of its window that it cannot match (ledger `sample-window-edge-miscount`). It can turn this change's own `Probes gate` red about once in ten runs.

## Verified clean

- **The tests can still fail.** All 20 slowed samples were judged slow by the committed line. By projection, scaling the plain rows by 20 % turns 20 of 20 runners red, 15 % turns 15.
- **No vacuous pass.** Empty samples give no number and count as out of range, which fails. If the game's frame did nothing, the main test would pass, but the self-check would then read far under the limit and fail.
- **Confirmation re-run by the reviewer:** `node tools/ac14-harvest.mjs --judge 51124237765`: 10 jobs, 0 rows out of range, median plain 0.996, highest plain 1.148, lowest slowed 1.281, PASS.
- **Workflow inputs:** `leg` and `repeat` reach the shell only as quoted environment variables and are checked against the manifest and 1 to 20; error text is JSON-escaped, so it cannot start a workflow command. Permissions are still `contents: read`, with no secrets.
- **Matrix unchanged:** the output for `pull_request`, `push`, `schedule` and `workflow_dispatch` without inputs is byte-identical to `main`'s. The gate needs `success` from the whole matrix; run 51124237765 had one failed copy and its gate failed.
- **Published site:** new files are under `tests/`, `tools/`, `features/` and `docs/`, which `_redirects` already sends to the hub. No game file changed.
