# Feature: faster CI (every PR green in under 15 minutes)

**Status:** IMPLEMENTED, waiting for its first CI run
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

- [ ] AC-1: a PR that runs everything is all green in under 15 minutes. _Needs CI: estimated 11-13 min, see below._
- [x] AC-2: CI selects the same set of tests as before; only the missions spec's second run is gone (`proof/`).
- [x] AC-3: every spec and probe is in exactly one leg, or named with a reason as not in CI; `npm run check` enforces it.
- [ ] AC-4: at most 20 jobs at once at the default setting. **Stated exception:** at one worker a PR starts 25 jobs (27 before) and wants about 22 at once for the first minute or two, so about two legs start late.
- [x] AC-5: `check`, `smoke` and `Probes gate` keep their names and report on every PR; the gate fails when any leg fails.
- [x] AC-6: only a PR whose every file is documentation skips the browser legs; pushes to `main`, nightly and manual runs never do.
- [x] AC-7: per-test timeouts and retries are unchanged; a hung leg stops after 15 minutes.

## Out of scope

- Fixing flaky specs (separate work), per-game filtering, two workers by default.
- Adding `kampung-quest-world-makkah.spec.mjs` and the 8 `@slow` tests that ran in no leg before. They are listed in `tools/ci-legs.mjs` for the owner to decide.

## The legs

Minutes of tests at one worker, from median CI timings of December 2026. "Measured" is the part read straight from CI logs; the rest is inferred (a measured leg shared out by local proportions; for the AC and phone specs the file total is measured and the split is inferred). Add about 0.6 min of setup.

| Leg               | What runs                                                                   | Est. min | Of which measured |
| ----------------- | --------------------------------------------------------------------------- | -------- | ----------------- |
| `smoke`           | brick-buddies-help, brick-buddies-v2, smoke, sparkle-salon-v2, viewport-fit | 6.5      | 6.5               |
| `ac-budget`       | ac (part), vehicle-life, quality-family                                     | 9.7      | 0.0               |
| `ac-boot`         | ac (part), hud-move, vehicles, haramain-outskirts                           | 9.6      | 0.0               |
| `ac-shared`       | ac (part), camera, dani-v2                                                  | 9.6      | 0.0               |
| `phone-landscape` | mobile (part), prayer-mat, wudu-water, npc-model                            | 9.5      | 0.0               |
| `phone-portrait`  | mobile (part), cards, quality-phone, quality-interiors                      | 9.7      | 0.0               |
| `phone-touch`     | mobile (part), haramain-world, mounts, life-holy                            | 9.6      | 0.0               |
| `stride`          | `probes/stride-probe.mjs`, ac (`@slow`), vehicles-ground, looks             | 9.7      | 8.2               |
| `salon`           | `sparkle-salon/probe.mjs`, rituals, hero-body, crowd-model                  | 9.6      | 2.8               |
| `buddies`         | `brick-buddies/probe.mjs`, greetings, hero, quality-wardrobe                | 9.7      | 3.2               |
| `homes`           | homes, interactions, ambience                                               | 9.7      | 0.0               |
| `collision`       | collision, stores, bus-model, seating                                       | 9.7      | 0.0               |
| `tawaf`           | tawaf-guide, life, voice, vehicle-rig                                       | 9.7      | 5.4               |
| `wardrobe`        | wardrobe, dani-default, quality-grounding, quality-mrt                      | 9.6      | 6.2               |
| `actions`         | actions, walkable, quality-scale, figures                                   | 9.6      | 5.9               |
| `prayer`          | prayer, missions, characters, quality-humanoid                              | 9.6      | 0.0               |
| `map`             | map, crowd, ipad                                                            | 9.6      | 0.0               |
| `hud-clutter`     | hud-clutter, vehicles-all, world-sg                                         | 9.5      | 6.8               |
| **Total**         | 18 legs                                                                     | **170**  |                   |

## Expected time

|                         | Before       | 1 worker (default) | 2 workers (trial) |
| ----------------------- | ------------ | ------------------ | ----------------- |
| Jobs a PR starts        | 27           | 25                 | 25                |
| Longest leg, with setup | 21-22 min    | about 10.3 min     | about 9 min       |
| Push to all green       | about 22 min | 11-13 min          | 10-12 min         |

All "after" numbers are estimates until this runs in CI. On a slow day legs have taken up to about 25 % longer than their median, which would put a PR near 14-15 minutes.

Two workers run two files at once, so a leg cannot be shorter than its longest file: `ac-budget` (8.1 min in one file) sets the floor until it is split further. One local trial of leg `homes` on a shared 4-core machine took 355 s with two workers and 528 s with one (the one-worker run had one failure that did not repeat). That is a hint of about 1.5 times faster, not proof. GitHub lists 4 cores for `ubuntu-latest` on public repositories, not the 2 the old config comment assumed.
