# Feature: AC-14 frame time judged relative to the machine

**Status:** IMPLEMENTED with a provisional reference; the final value needs CI data (below)
**Owner:** @BudGitH
**Ticket:** none assigned
**Created:** 2026-12-22
**Feature tier:** Standard

---

## What & why

- **What:** the AC-14 `@slow` test still limits the game's 4x-throttled main-thread frame to 27 ms, but on a reference machine. On any other machine the limit is scaled by a fixed calibration frame timed in the same page, under the same throttle, before and after every game frame.
- **Why:** the limit was absolute and CI runners are not. Unchanged code read 22.3 to 29.9 ms on its slowest row over five runs on 2026-12-22, and two of the five failed. A fast runner could equally hide a real slowdown.

## Business requirements & success metrics

- **Business outcome:** a red AC-14 means the game got slower, not that the runner was slow.
- **Success metric:** no false red over 10 CI runs; the self-check red-flags a 35 % slowdown in every run.
- **Must-have business rules:** same scenes, tiers, throttle and sample counts; the limit stays 27 ms; no added retry or longer timeout; no game code changed.

## Target personas & success bar

- **Personas served:** You, "The Builder-Owner". **Baseline:** the test can still fail. **Value:** a failure can be believed.

## Design routing

- UI surface? **no** · Path: **none** · Crosses FE/BE seam? **no**

## Acceptance criteria

- [x] AC-1: the frame / calibration ratio varies much less between runs than the raw frame time.
- [x] AC-2: a frame made dearer by 35 % of the limit is judged too slow (automated, in the same CI step).
- [x] AC-3: every row leaves one `AC14-CAL {json}` line in the log and an attachment: raw ms, calibration ms, ratio, scaled budget, verdict.
- [x] AC-4: a machine outside the allowed speed range fails with "machine out of range", never passes silently.
- [ ] AC-5: `CAL_REFERENCE_MS` is set from CI data. **Open: today's 5.8 ms is provisional.**

## Setting the final reference

1. Collect the `AC14-CAL` lines of **at least 10 CI jobs** (job "Sunset Stride; KQ frame time, looks"), both outcomes, first attempts only: `gh api repos/budgith/play-pad/actions/jobs/<id>/logs | grep -o 'AC14-CAL {.*'`. Ignore rows with `proof` until step 4.
2. Per job, average `calMs` over its four rows. **`CAL_REFERENCE_MS` = the median of those job averages**: the reference is then the median CI runner. Change the constant and its comment in `tests/kq-frame-calibration.mjs`.
3. Check that the yardstick works across runner types: per scene, `ratio` should vary by at most about 8 % (CV) between jobs and not rise or fall with `calMs`. If it does, the calibration scene does not match the game on that hardware; change the scene, not the limit.
4. Recompute `refMs = ratio x CAL_REFERENCE_MS`. Wanted: the slowest plain row at most about 24.5 ms and every `proof: "slowed"` row at least about 29.5 ms, so noise crosses the 27 ms line from neither side.
5. If plain rows sit above 24.5 ms, the game has too little head-room on a median runner. That is a decision for the owner (make the frame cheaper, or accept a stated limit), not a reason to pick another reference.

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
# when it has finished, steps 1 to 4 above, with PASS or FAIL (several run ids are pooled):
node tools/ac14-harvest.mjs <run id>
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

- **Verdict:** PROCEED_WITH_NOTES: stability across CI's processor types is inferred from one machine type until step 3 is done.
