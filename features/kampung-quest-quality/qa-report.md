# QA Report (Post-Run Findings): Kampung Quest quality & realism pass

> **Phase 4 output.** Merged from the multi-lens QA panel (ACCURACY · QUALITY · COMPLIANCE · RISK), code review of `git diff e20c7b3...HEAD`. Product validation (Phase 5) was skipped at the owner's request.

**Feature:** Kampung Quest quality & realism pass
**Ticket:** PLAY-018
**Run at:** 2026-12-20 (round 1)
**Overall result:** see Tests row (filled after the full browser run)

## Gate summary

| Lens (dimension) | Agent verdict | Findings              | Blocking?                   |
| ---------------- | ------------- | --------------------- | --------------------------- |
| ACCURACY         | FAIL → fixed  | 1 HIGH, 2 MED, 5 LOW  | A1 HIGH, fixed              |
| QUALITY          | PASS          | 2 MED, 3 LOW          | n                           |
| COMPLIANCE       | PASS          | 1 MED, 3 LOW          | n                           |
| RISK (security)  | PASS          | 5 LOW                 | n                           |
| **Tests**        | pending       | full suite, 672 tests | STOP_SHIP gate: phone / HUD |

## Findings

| ID  | Sev  | Lens       | Where                                                        | What                                                                                     | Status                                                   |
| --- | ---- | ---------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| A1  | HIGH | accuracy   | `js/game/seats.js` `FOLIAGE_MESH`                            | Anchored regex missed chunked `batch:<key>@<cell>` hedge / leaf / soil meshes (AC6 hole) | FIXED (`/^batch:(hedge\|leaf\|soil)(@\|$)/`)             |
| A2  | MED  | accuracy   | `tests/kampung-quest-interactions.spec.mjs` floor-sit hips   | Ceiling loosened 0.3 → 0.6 m, near standing hip height                                   | OPEN → re-measure and tighten with the scale-aware value |
| A3  | MED  | accuracy   | `js/game/wake.js` `acquire`                                  | A refused wake lock was retried every second                                             | FIXED (10 s back-off)                                    |
| A4  | LOW  | accuracy   | `escalator-ride.js` / crowd                                  | Level swap waits for the first free frame after the scripted ride; crowd never swaps     | ACCEPTED (follow-up in IDEAS)                            |
| A5  | LOW  | accuracy   | `js/game/home-cook.js` pointer height                        | 1.4 m, inside the mother's head                                                          | FIXED (1.9 m)                                            |
| A6  | LOW  | accuracy   | `services.js` / `sit.js` hero rest fallback                  | The hero (not NPCs) can still rest cross-legged on grass                                 | ACCEPTED (AC6 covers NPCs; IDEAS)                        |
| A7  | LOW  | accuracy   | `home-cook.js` cook stage                                    | Pot appears after 9 s even if the parent is still walking (no-dead-end rule)             | ACCEPTED                                                 |
| A8  | LOW  | accuracy   | `home-tv.js` gather phase                                    | Prayer gate checked only once seated                                                     | ACCEPTED (cosmetic)                                      |
| Q1  | MED  | quality    | `games/kampung-quest/CLAUDE.md`                              | `centre-mrt-hall.js` missing from the module notes                                       | FIXED                                                    |
| Q2  | MED  | quality    | `tests/kampung-quest-quality-grounding.spec.mjs`             | Foliage test passed when the probe skipped                                               | FIXED (asserts not skipped)                              |
| Q3  | LOW  | quality    | `tests/kampung-quest-quality-phone.spec.mjs`                 | Unexplained `waitForTimeout(1500)`                                                       | FIXED (commented as an intentional soak)                 |
| Q4  | LOW  | quality    | `world/escalator.js`, `centre-mrt-hall.js`, `tests/kq-*.mjs` | Prose headers without the four fields (matches older world files)                        | ACCEPTED                                                 |
| Q5  | LOW  | quality    | new files                                                    | New jsdoc warnings; ratchet passes                                                       | ACCEPTED                                                 |
| C1  | MED  | compliance | root `CLAUDE.md` file map                                    | New specs, probes, modules not listed                                                    | FIXED                                                    |
| C2  | LOW  | compliance | this file                                                    | Was the template                                                                         | FIXED                                                    |
| C3  | LOW  | compliance | `test-plan.md`                                               | AC11-15 rows outside the table                                                           | FIXED                                                    |
| R5  | LOW  | risk       | `js/game/home-tv.js` `ensureScreen`                          | Old TV texture / material / geometry never disposed when entering another home           | FIXED (`disposeScreen`)                                  |
| R7  | LOW  | risk       | `js/game/home-route.js`                                      | Dijkstra with a linear scan per move request                                             | ACCEPTED (bounded, not per frame)                        |
| H1  | HIGH | compliance | `js/figures/humanoid-npc.js` hero                            | The humanoid hero dropped the boy's white gloves, a hard rule in the game CLAUDE.md      | FIXED (gloves kept; AC-4 asserts `#f6f5f0`)              |

Ledger: `hud-element-overlap` reached its 4th recurrence (STOP_SHIP) and `hair-and-body-clip` its 2nd (TICKET_REQUIRED, PLAY-018); 4 new rows. See `docs/findings-ledger.md`.
