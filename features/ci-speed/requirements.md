# Feature: faster CI (every PR green in under 15 minutes)

**Status:** IMPLEMENTED, reviewed (`qa-report.md`). About 7 min faster: 14.5-15 min when nothing fails. "Under 15" was met in 3 of 4 green runs and is not guaranteed
**Owner:** @BudGitH
**Ticket:** none assigned
**Created:** 2026-12-22
**Feature tier:** Standard

---

## What & why

- **What:** the same browser tests, regrouped into balanced CI jobs from one list, with a check that no test is lost or run twice.
- **Why:** a PR waited about 22 minutes, because a PR is as slow as its slowest job, and job lengths ranged from 3 to 21 minutes. One job also hit its 25-minute limit on `main`.

## Business requirements & success metrics

- **Business outcome:** a change can be live within 15 minutes of the push, with the same tests in front of it.
- **Success metric:** push to all checks green: about 22 min before, under 15 min after.
- **Must-have business rules:** no test skipped, removed or loosened; no per-game filtering; the run on `main` after a merge stays (owner decisions, 2026-12-22).

## Target personas & success bar

- **Personas served:** You — "The Builder-Owner".
- **Baseline (hard gate):** a PR shows the same required checks and goes green in under 15 minutes.
- **Value (hard gate):** a red job still names the part of the product that broke.

## Design routing

- UI surface? **no** · Path: **none** · Crosses FE/BE seam? **no**

## Acceptance criteria

- [ ] AC-1: a PR that runs everything is all green in under 15 minutes. _Not ticked: met in 3 of 4 green runs (13.9, 15.1, 14.5, 14.8 min), so usual but not guaranteed. See "All five PR runs"._
- [x] AC-2: CI selects the same set of tests as before; only the missions spec's second run is gone (`proof/`).
- [x] AC-3: every spec and probe is in exactly one leg, or named with a reason as not in CI (none today); `npm run check` enforces it.
- [x] AC-4: at most 20 jobs at once at the default setting. _A PR has 22 jobs: 19 in Probes (`Detect changes`, 17 legs, `Probes gate`), `check` and `smoke` in CI, and `PR title`. The first ends before the legs start and the gate starts after them, so one PR never wants more than 20. A second PR or a push to `main` at the same time shares the limit, and legs then queue (run 1: up to 1.5 min)._
- [x] AC-5: `check`, `smoke` and `Probes gate` keep their names and report on every PR; the gate fails when any leg fails.
- [x] AC-6: only a PR whose every file is documentation skips the browser legs; pushes to `main`, nightly and manual runs never do. _Proven by unit tests only, until a docs-only PR has run on GitHub. `README.md`, `CLAUDE.md`, `docs/ARCHITECTURE.md` and `docs/CONVENTIONS.md` count as code, because the Sunset Stride probe reads them._
- [x] AC-7: per-test timeouts and retries are unchanged; a hung leg stops after 20 minutes (15 was too tight: run 3 cancelled a slow but healthy leg as its last test finished).
- [ ] AC-8: the 20 tests that ran in no leg run in the nightly-only leg, on the schedule and on manual runs; a PR and a push to `main` start the same jobs as before. _Checked locally; the first nightly run confirms it._

## Tech Lead feasibility

- **Verdict:** PROCEED_WITH_NOTES. No test needs to go to reach the target; regrouping is enough on average. The constraint found while building it: GitHub's runners differ in speed by **0.72x to 1.35x** per job and about **20 jobs** run at once, so a PR waits for the slowest of 17 machines, and more legs would only queue. Grouping cannot guarantee a time under 15 minutes.

## Out of scope

- Fixing flaky specs (separate work), per-game filtering, two workers by default.

## All five PR runs (2026-12-22)

Push to all green; about 22 min before this change.

| Run | Commit  | Min   | Result | Notes                                                                                                                                                                                                                                                                            |
| --- | ------- | ----- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | a477890 | 13.9  | green  | Legs balanced on estimates.                                                                                                                                                                                                                                                      |
| 2   | 5cbb0e9 | 15.1  | green  | Balanced on run 1's raw seconds.                                                                                                                                                                                                                                                 |
| 3   | a4c04fe | ~15.7 | red    | Balanced on normalised seconds. AC-14 read 28.8 ms, then 27.5 ms on the retry, against its limit of 27 ms. The greetings leg was cancelled at the 15 min cap of that time as its last test finished, after a package download of about 3 min at 115 kB/s; the cap is now 20 min. |
| 4   | 28d6949 | 14.5  | green  | First run with the package cache: system packages in about 9 s.                                                                                                                                                                                                                  |
| 5   | 0e827cc | 14.8  | green  | 22 jobs.                                                                                                                                                                                                                                                                         |

**Outcome:** about 7 minutes faster, 14.5-15 min when nothing fails. "Under 15" held in 3 of 4 green runs; it is not guaranteed.

**AC-14 is the test most likely to turn a PR red.** It measures the median main-thread frame at a 4x CPU throttle. The nominal budget is 20 ms (50 fps); the assertion allows 35 % on top, so it fails above **27 ms** (37 fps). An absolute time depends on the runner's speed. Since replaced: the test is now judged relative to the runner (`features/kampung-quest-ac14-calibration/`).

## Run 1, measured

Commit a477890, Probes run 51036933950 and CI run 51036934017: all green, no retries, **13.9 min** from push to green, longest queue wait 1.5 min. The legs had been balanced from estimates and came out uneven. Job minutes, setup included:

| Leg (run 1 name)                      | Min  | Leg (run 1 name)                     | Min |
| ------------------------------------- | ---- | ------------------------------------ | --- |
| KQ actions, walkable, scale, figures  | 12.9 | KQ Phone: touch; Haramain, mounts    | 9.3 |
| Sparkle Salon; KQ rituals, hero body  | 12.9 | KQ Phone: portrait HUD; cards        | 9.3 |
| KQ AC: draw budget, errands, sound    | 12.6 | KQ wardrobe, Dani default, grounding | 9.2 |
| KQ Phone: landscape HUD; prayer mat   | 12.2 | smoke                                | 8.7 |
| Brick Buddies; KQ greetings, hero     | 12.2 | KQ guided tawaf, town life, voices   | 8.2 |
| KQ prayer, missions, characters       | 11.6 | KQ AC: boot, saves, a11y; HUD move   | 7.7 |
| KQ HUD clutter, vehicles, town centre | 11.6 | KQ collision, stores, bus, seating   | 7.5 |
| KQ AC: world and play; camera, Dani   | 11.1 | KQ homes, interactions, ambience     | 7.3 |
| Sunset Stride; KQ frame time, looks   | 9.3  | KQ map, crowd, iPad                  | 6.5 |

Seconds per file: `proof/timings-run1.json` (superseded, see "How the proof files were made").

## Run 2, measured

Commit 5cbb0e9, Probes run 51048044861, after a rebalance on run 1's raw seconds: all green, no retries, **15.1 min** from push to green against a prediction of 11-13. The slowest legs:

| Leg (run 2)  | Min  | Runner factor | Also                                       |
| ------------ | ---- | ------------- | ------------------------------------------ |
| guided tawaf | 14.3 | 1.18          | apt stalled on a slow mirror: about +165 s |
| AC boot      | 13.8 | 1.23          |                                            |
| collision    | 13.1 | 1.20          |                                            |

**Why the prediction missed: runners differ in speed.** Over 801 test timings from both runs, `log(seconds) = test + job` fits with a median error of 1.3 %. The job part, which is the machine, explains 92 % of the variation left between the two runs of a test. It ranges from **0.72 to 1.35** per job. Where a spec stands in its leg makes no difference. Run 1's raw seconds were therefore biased by whichever machine each spec had, and specs measured on fast machines had been put together.

## Normalised times

`npm run ci:rebalance -- <run id> <run id>` reads finished runs, fits the runner factors, and prints each spec's seconds on an average runner and a packing (longest first, then moves and swaps). Copy the result into `tools/ci-legs.mjs` by hand. The output for runs 1 and 2 is `proof/timings-normalised.json`. Three limits:

- **At least two runs, with different legs.** One run cannot tell a slow spec from a slow runner. The phone portrait leg (portrait, cards, quality-phone, quality-interiors: 442 s) was the same in both runs, so its numbers assume that its two runners were average. The command names such jobs. These specs are now in four different legs, so adding run 4 or 5 settles it (run 3 was red and is refused).
- **The probe scripts** are scaled by their job's factor like the rest, but may not scale with it: Sparkle Salon took 169 and 167 s at factors 1.33 and 1.10. Its leg and the Brick Buddies leg could be 30-40 s longer than stated on an average runner.
- **`smoke`** is in the CI workflow, not in these runs. It keeps its run 1 number.

- **Only green, complete, one-worker runs.** The command refuses a run with a job that did not succeed, a retried test, a log that stops early or more than one worker.

## How the proof files were made

| File                                                       | Command                                                                                                                                                                                                                      |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests-before.txt`, `tests-after.txt`, `tests-nightly.txt` | `node features/ci-speed/proof/compare-tests.mjs`                                                                                                                                                                             |
| `timings-normalised.json`                                  | `npm run ci:rebalance -- 51036933950 51048044861 --json features/ci-speed/proof/timings-normalised.json`, then `npx prettier --write` on it. Repeated on 2026-12-22 from saved logs: same content.                           |
| `timings-run1.json`                                        | A one-off script over the logs of Probes run 51036933950 and CI run 51036934017, **not kept**. Superseded by the normalised file for every weight; still the only source of the `smoke` weight and of the per-test AC times. |

**Actions logs and artifacts expire** (artifacts after 1 day here, logs after the repo's retention period), so these run ids will stop working. Rebalance from recent runs.

## The legs now

Still 18 legs with `smoke`, which is unchanged. The total is 8961 s, so 527 s a leg is the ideal; the heaviest is **531 s**. Job minutes include 0.7 min for setup and clean-up.

| Leg               | What runs                                                                       | Normalised s | Min at 1.0 | Min at 1.35 |
| ----------------- | ------------------------------------------------------------------------------- | ------------ | ---------- | ----------- |
| `hud-clutter`     | hud-clutter, ipad, quality-mrt                                                  | 531          | 9.5        | 12.6        |
| `ac-boot`         | ac (boot), homes, hero-body, bus-model                                          | 530          | 9.5        | 12.6        |
| `vehicles`        | vehicles-all, crowd, hero, quality-wardrobe                                     | 530          | 9.5        | 12.6        |
| `wardrobe`        | wardrobe, missions, quality-phone, seating                                      | 529          | 9.5        | 12.6        |
| `tawaf`           | tawaf-guide, walkable, vehicle-life, life-holy                                  | 529          | 9.5        | 12.6        |
| `phone-portrait`  | mobile (portrait), interactions, wudu-water, quality-family                     | 529          | 9.5        | 12.6        |
| `salon`           | `sparkle-salon/probe.mjs`, rituals, vehicles-ground                             | 528          | 9.5        | 12.6        |
| `stride`          | `probes/stride-probe.mjs`, ac (slow), looks                                     | 528          | 9.5        | 12.6        |
| `phone-landscape` | mobile (landscape), dani-v2, voice, haramain-outskirts                          | 528          | 9.5        | 12.6        |
| `buddies`         | `brick-buddies/probe.mjs`, collision, dani-default, figures                     | 528          | 9.5        | 12.6        |
| `prayer`          | prayer, prayer-mat, ambience, world-sg                                          | 527          | 9.5        | 12.6        |
| `ac-budget`       | ac (budget), quality-scale, vehicle-rig                                         | 526          | 9.5        | 12.5        |
| `actions`         | actions, haramain-world, quality-interiors                                      | 524          | 9.4        | 12.5        |
| `greetings`       | greetings, mounts, characters, quality-grounding                                | 524          | 9.4        | 12.5        |
| `life`            | life, cards, stores                                                             | 524          | 9.4        | 12.5        |
| `camera`          | camera, map, hud-move                                                           | 523          | 9.4        | 12.5        |
| `ac-shared`       | ac (shared), mobile (touch), vehicles, crowd-model, quality-humanoid, npc-model | 523          | 9.4        | 12.5        |

## The nightly-only leg

Owner decision, 2026-12-22: `kampung-quest-world-makkah.spec.mjs` (12 tests) and the 8 `@slow` tests of the ipad, quality-family, quality-grounding and quality-humanoid specs had never run in CI. They now run in the leg `nightly` (`when: "nightly"` in the manifest), only on the 03:23 UTC run and on manual runs of `probes.yml`. The list is `proof/tests-nightly.txt`; `proof/tests-after.txt` is what a PR runs.

- **Time:** 3.2 min of tests locally, all 20 passed; estimated 286 s in CI (local x 1.5), about 5.5 min with setup.
- **Watch AC-P22** (iPad boot at a 4x throttle): 18.4 s locally against a 30 s limit, so a slow runner could miss it.
- **Gate:** `Probes gate` counts the leg when it runs. A manual run on a PR's branch reports its own `Probes gate` on the same commit, nightly leg included.

## System packages

In run 2 one job spent 181 s instead of about 20 in setup, because apt fetched the fonts at 300 kB/s, hit the 90 s limit and started again. The `.deb` files are now cached per runner image and Playwright version, and installed without any package source (`.github/actions/setup-browser/`):

- **Miss, damaged cache, a file missing from or not on its checksum list, refused install or any missing package:** the earlier behaviour, `playwright install-deps` with 90 s, twice. A cached install counts only when Playwright's own dry run finds nothing missing.
- **Both network attempts fail:** the job fails, as it did before this feature. Going on could run layout tests on the wrong fonts.
- **After either install** Chromium is started once; the job fails if it does not start.
- **The checksums** guard against corruption, not tampering; the scope of GitHub's caches (a PR's cache never reaches `main`) limits that. The cached browser itself is not checked again until the Playwright version changes (accepted risk).
- **When it helps:** a cache made on a PR serves only later runs of that PR. Once a run on `main` has made one, every PR can read it. So the first run of this PR gains nothing, and other PRs gain after the merge. Each new runner image (about weekly) starts with one miss; the nightly run on `main` usually takes it.
- **npm cache:** all 17 legs of both runs logged "Cache service responded with 400", not just one. `setup-node` v4.1.0 talks to the retired cache service; it is now v4.4.0. This never failed a job and cost about 2 s.

Proved in an Ubuntu 26.04 root filesystem with real apt: hit with no network, miss, damaged and incomplete cache all ended with the same package versions. Only GitHub can prove saving and restoring the cache, and the runner image itself.

## Expected time

- **Plan for 14.5-15 min.** The prediction from two runs was 12.5-13.5; runs 4 and 5 took 14.5 and 14.8. A leg of 9.5 min on an average runner took up to 13.9 min (run 4), because a PR waits for the slowest of 17 runners.
- **Runner speed is now the limit, not the grouping.** Better balance can gain a few seconds at most.
- **Indivisible:** the `ac-budget` part is 452 s in one file, 5.7 min of it (run 1) in the single test AC-14.

## Two workers: tried, not adopted

Manual Probes run 51074360668 on 28d6949, `workers=2`, one run:

|                                   | One worker (run 4) | Two workers                            |
| --------------------------------- | ------------------ | -------------------------------------- |
| Whole run                         | 14.5 min           | 17.3 min                               |
| HUD clutter leg                   | 11.8 min           | 16.6 min                               |
| AMB-1 (ambience)                  | passed             | failed both attempts, on a 5 s wait    |
| "HUD stays clear on desktop-1440" | passed             | flaky ("one pill at a time")           |
| AC-14                             | passed             | failed both attempts: 28.1 and 27.5 ms |

Two software-rendered 3D pages on one runner slow each other more than running side by side gains. The switch stays for a future trial.
