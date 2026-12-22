# Feature: faster CI (every PR green in under 15 minutes)

**Status:** IMPLEMENTED; run 1 green in 13.9 min, rebalanced from its timings, waiting for run 2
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

- [x] AC-1: a PR that runs everything is all green in under 15 minutes. _Run 1: 13.9 min. Predicted after the rebalance: 11-13 min, see below._
- [x] AC-2: CI selects the same set of tests as before; only the missions spec's second run is gone (`proof/`).
- [x] AC-3: every spec and probe is in exactly one leg, or named with a reason as not in CI; `npm run check` enforces it.
- [ ] AC-4: at most 20 jobs at once at the default setting. **Stated exception:** at one worker a PR starts 25 jobs (27 before) and wants about 22 at once for the first minute or two, so a few legs start late (run 1: the longest wait was 1.5 min).
- [x] AC-5: `check`, `smoke` and `Probes gate` keep their names and report on every PR; the gate fails when any leg fails.
- [x] AC-6: only a PR whose every file is documentation skips the browser legs; pushes to `main`, nightly and manual runs never do.
- [x] AC-7: per-test timeouts and retries are unchanged; a hung leg stops after 15 minutes.

## Out of scope

- Fixing flaky specs (separate work), per-game filtering, two workers by default.
- Adding `kampung-quest-world-makkah.spec.mjs` and the 8 `@slow` tests that ran in no leg before. They are listed in `tools/ci-legs.mjs` for the owner to decide.

## Run 1, measured (2026-12-22)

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

Seconds per file: `proof/timings-run1.json`.

## The legs now

Still 18 legs, regrouped by a bin-packing pass (longest first, then swaps). `smoke` is unchanged. In the AC spec, two tests moved from the "rest" part to the boot part (RISK2-02 and AC-16).

Run 1 is one sample per file, and each leg ran on a different machine. Balanced on run 1 alone, two legs came out at about 12 min by the medians of earlier runs. So the grouping is even by **both** sets of numbers. Predicted job minutes, with 0.7 min for setup and clean-up (the average of run 1):

| Leg               | What runs                                                                                         | By run 1 | By earlier medians |
| ----------------- | ------------------------------------------------------------------------------------------------- | -------- | ------------------ |
| `smoke`           | brick-buddies-help, brick-buddies-v2, smoke, sparkle-salon-v2, viewport-fit                       | 8.7      | 7.2                |
| `ac-budget`       | ac (part), bus-model                                                                              | 10.3     | 10.2               |
| `ac-boot`         | ac (part), life, vehicles, ambience                                                               | 10.3     | 10.4               |
| `ac-shared`       | ac (part), dani-v2, dani-default, quality-family, looks, world-sg                                 | 10.2     | 10.5               |
| `phone-landscape` | mobile (part), stores, ipad                                                                       | 10.3     | 10.0               |
| `phone-portrait`  | mobile (part), cards, quality-phone, quality-interiors                                            | 9.4      | 10.4               |
| `phone-touch`     | mobile (part), missions, haramain-world, vehicles-ground, life-holy, npc-model                    | 10.3     | 9.6                |
| `stride`          | `probes/stride-probe.mjs`, ac (`@slow`), characters                                               | 9.9      | 10.4               |
| `salon`           | `sparkle-salon/probe.mjs`, camera, map                                                            | 10.3     | 10.7               |
| `buddies`         | `brick-buddies/probe.mjs`, greetings, figures                                                     | 9.7      | 10.6               |
| `homes`           | vehicles-all, interactions, homes                                                                 | 10.3     | 10.0               |
| `collision`       | collision, mounts, crowd, seating, haramain-outskirts                                             | 10.2     | 10.4               |
| `tawaf`           | tawaf-guide, vehicle-life, quality-scale, voice, quality-grounding, quality-wardrobe, vehicle-rig | 9.0      | 10.6               |
| `wardrobe`        | wardrobe, hero, hero-body, quality-mrt                                                            | 10.2     | 10.6               |
| `actions`         | actions, hud-move                                                                                 | 10.2     | 9.0                |
| `prayer`          | prayer, prayer-mat, quality-humanoid                                                              | 10.3     | 9.8                |
| `rituals`         | rituals, wudu-water, crowd-model                                                                  | 10.2     | 9.4                |
| `hud-clutter`     | hud-clutter, walkable                                                                             | 10.3     | 10.5               |
| **Total**         | 18 legs                                                                                           | **180**  | **180**            |

## Expected time

|                         | Before       | Run 1, measured | Now, predicted |
| ----------------------- | ------------ | --------------- | -------------- |
| Jobs a PR starts        | 27           | 25              | 25             |
| Longest leg, with setup | 21-22 min    | 12.9 min        | 10.3-10.7 min  |
| Push to all green       | about 22 min | 13.9 min        | 11-13 min      |

- **Basis:** the longest leg, plus about 0.5 min before the legs start, up to 1.5 min of queue and about 0.5 min for the gate.
- **Runner speed is now the limit, not the grouping.** The same leg has varied by 5-30 % between runs, so one slow runner can still make a leg 11-13 min and the PR about 14 min.
- **Indivisible test:** AC-14 (phone draw calls) is one test of 5.7 min. It fits in a leg, but it cannot be spread. No other single test is over 3.5 min.
- **Two workers** stay an untried switch in CI. A leg cannot be shorter than its longest file; the `ac-budget` part (8.8 min in one file) would set the floor.
