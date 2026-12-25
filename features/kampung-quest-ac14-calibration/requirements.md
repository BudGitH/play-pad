# Feature: AC-14 frame time judged relative to the machine

**Status:** DONE. Confirmed by a second ten-runner CI run; relative limit accepted by the owner on 2026-12-22
**Owner:** @BudGitH
**Ticket:** none assigned
**Created:** 2026-12-22
**Feature tier:** Standard

---

## What & why

- **What:** the AC-14 `@slow` test times the game's 4x-throttled main-thread frame and a fixed calibration frame in the same page. A straight line turns the calibration time into the frame time the unchanged game should take on that machine; the test fails when a scene is more than **20 % slower than that**.
- **Why:** the limit was absolute and CI runners are not. Unchanged code read 22.3 to 29.9 ms on its slowest row over five runs on 2026-12-22, and two of the five failed. A fast runner could equally hide a real slowdown.

## Business requirements & success metrics

- **Business outcome:** a red AC-14 means the game got slower, not that the runner was slow.
- **Success metric:** no false red over 10 CI runs; the self-check red-flags its added work in every run.
- **Must-have business rules:** same scenes, tiers, throttle and sample counts; the 20 ms goal and the old 27 ms limit stay in the log; no added retry or longer timeout; no game code changed.

## Target personas & success bar

- **Personas served:** You, "The Builder-Owner". **Baseline:** the test can still fail. **Value:** a failure can be believed.

## Design routing

- UI surface? **no** · Path: **none** · Crosses FE/BE seam? **no**

## Acceptance criteria

- [x] AC-1: the measured frame divided by the expected frame (`rel`) does not follow machine speed.
- [x] AC-2: a frame with a fixed amount of added work is judged too slow (automated, in the same CI step).
- [x] AC-3: every row leaves one `AC14-CAL {json}` line in the log and an attachment: raw ms, calibration ms, expected ms, `rel`, budget, the nominal 20 and 27 ms, verdict.
- [x] AC-4: a machine outside the sampled speed range fails with "machine out of range", never passes silently.
- [x] AC-5: the line is set from CI data (run 51117725630) and confirmed by a second, independent run (51124237765, commit dfca788).

## The rule

`expected = 5.92 + 2.67 x calMs`, `rel = ms / expected`, and a scene is "slow" when `rel > 1.20`. The constants are `BASELINE`, `REL_LIMIT` and `CAL_RANGE_MS` in `tests/kq-frame-calibration.mjs`.

- **Range:** the sample covers a calibration of 3.16 to 8.97 ms; the line is used from 2.8 to 9.9 ms (10 % added at each end). Outside it the test fails. Off CI the message says to use a quieter machine; on CI it says that the constants must be re-derived for this runner class.
- **Self-check:** it still adds work worth 1.63 calibration frames, as in the sample. By the line that is 36 % of the expected frame on the fastest sampled runner, about 46 % on a median one and 49 % on the slowest. It was called "35 %" before; that was 35 % of 27 ms, not of the frame. It was not re-sized: the limit was chosen from rows slowed by this much, and by projection a true 35 % would put the weakest row at about 1.21.
- **Self-check repaired (2026-12-25, PLAY-045):** the added work was sized once, before measuring, and ran faster afterwards: 20 CI runners added 0.35 to 2.4 calibration frames instead of 1.63, and about one in seven turned red for that alone. It now works for 1.63 times the calibration frame just drawn. Limit, baseline and the 1.63 are unchanged.
- **What it can see:** scaling the plain rows of both samples, a slowdown of all four scenes by 5 / 10 / 15 / 20 % turns 1 / 5 / 15 / 20 of the twenty runners red. A slowdown in one scene only needs more: low mosque sits about 6 % under the line and low hawker 7 % over it, so they trip at about 27 % and 12 %.
- **When the game gets faster:** the self-check's fixed extra work then no longer reaches the limit. By projection a 5 % cheaper frame turns it red on 0 of 20 runners, 10 % on 5 of 20. A red self-check beside a green main test therefore means: re-derive the baseline (step 4 below).

## Setting the baseline

1. Collect a run of at least 10 jobs (below).
2. **Confirm:** `node tools/ac14-harvest.mjs --judge <new run id>` judges it by the committed constants. All must hold:

   | Threshold                              | Wanted       | Run 51117725630 (the fit itself) | Leave one job out | **Run 51124237765 (confirmation)** |
   | -------------------------------------- | ------------ | -------------------------------- | ----------------- | ---------------------------------- |
   | jobs with samples                      | >= 10        | 10                               |                   | 10                                 |
   | rows outside the calibration range     | 0            | 0                                |                   | 0                                  |
   | median `rel` of the plain rows         | 0.95 to 1.05 | 1.01                             |                   | 0.996                              |
   | highest `rel` of a plain row           | <= 1.17      | 1.14                             | 1.14              | 1.148                              |
   | lowest `rel` of a slowed (`proof`) row | >= 1.23      | 1.26                             | 1.25              | 1.281                              |

   Confirmed on 2026-12-22: every threshold held, verdict PASS.

3. **If it fails,** do not move `REL_LIMIT` to fit. Fit both runs together (`node tools/ac14-harvest.mjs <run 1> <run 2>`), which prints new constants, and confirm those with a third run.
4. **Re-derive later** only for a new runner class or an accepted change of the game's cost. A line fitted on slower code hides that slowness, so fit on code whose cost the owner accepts, and update the date and run id beside the constants.

## Owner decision (closed, 2026-12-22)

The owner (@BudGitH) accepted the limit as "about 20 % slower than the game of 2026-12-22" in place of an absolute 27 ms, and asked for the change to be merged. The reason: by the line, a median runner (calibration 7.4 ms) reads 25.7 ms with unchanged code, 5 % under 27 ms, while unchanged code scatters by up to 15 %, so no absolute 27 ms limit can be reliable there. The 20 ms goal still needs a real phone, as before.

### How to collect CI samples

One manual run starts only the leg that holds AC-14, ten times side by side, each copy on its own runner (an estimated 10 to 15 minutes). The branch must be pushed. One such run at a time per commit: a second waits for the first.

```
gh workflow run probes.yml --ref <branch> -f leg=stride -f repeat=10
# or, where only the REST API works:
gh api -X POST repos/budgith/play-pad/actions/workflows/probes.yml/dispatches \
  -f ref=<branch> -f 'inputs[leg]=stride' -f 'inputs[repeat]=10'
# the run id:
gh api 'repos/budgith/play-pad/actions/workflows/probes.yml/runs?event=workflow_dispatch&per_page=5' \
  --jq '.workflow_runs[] | [.id, .head_branch, .status] | @tsv'
# when it has finished, judge it by the committed constants, with PASS or FAIL:
node tools/ac14-harvest.mjs --judge <run id>
# or by a line fitted on another run:
node tools/ac14-harvest.mjs --fit 51117725630 --judge <run id>
```

A red copy still counts: its first attempt is a sample. Do not re-run failed jobs (GitHub then lists only the new attempt); start another run.

Do not use the speed factor of `npm run ci:rebalance` for this. It is wall time, mostly software rasterising: over the five runs it ranged 0.66 to 1.15 while the slowest row ranged only 22.3 to 28.8 ms.

## Edge cases & error states

- **The machine changes speed during a scene:** both sides are averaged over the same neighbouring pairs, so both slow alike. `drift` in the line reports it; it is not judged.
- **One long hiccup:** the 10 % highest and lowest pairs are dropped.
- **A page-wide slowdown** (constant garbage collection, a changed three.js) slows the calibration too and is partly hidden. `calMs` rising on all runners at once is the sign.

## Out of scope

- GPU time and real-phone frame rate (still an owner check, `features/kampung-quest/requirements.md` AC-14).

## Tech Lead feasibility

- **Verdict:** PROCEED_WITH_NOTES: twenty runners in two samples, and only one of them was fast (calibration under 5.4 ms on plain rows), so the fast end of the line still rests on one machine. The slope is loosely known: the second run alone would give `10.96 + 1.97 x calMs`, both together `7.82 + 2.40 x calMs`. Over the sampled range the committed line still judges both runs correctly.
