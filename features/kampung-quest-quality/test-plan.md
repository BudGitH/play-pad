# Test plan — PLAY-018 quality & realism

| AC   | Test                                                                                   | Where                                                                                   |
| ---- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| AC1  | In-page probe: raycast below every static prop, gap ≤ 3 cm (hanging items excluded)    | `tests/kampung-quest-quality-grounding.spec.mjs`                                        |
| AC2  | AABB overlap probe per interior (mosque, wudu, homes, bus) = 0                         | `tests/kampung-quest-quality-interiors.spec.mjs`                                        |
| AC3  | Screenshots of concourse / escalator / platform / train reviewed; geometry present     | `tests/kampung-quest-quality-mrt.spec.mjs`                                              |
| AC4  | Tread offset changes over time; idle hero on up lane gains height                      | `tests/kampung-quest-quality-mrt.spec.mjs`                                              |
| AC5  | Close-up screenshots; seating spec still passes                                        | `tests/kampung-quest-quality-humanoid.spec.mjs`, `tests/kampung-quest-seating.spec.mjs` |
| AC6  | Every sit target validates against a seat surface (0 invalid)                          | `tests/kampung-quest-quality-grounding.spec.mjs`                                        |
| AC7  | No foliage in HDB walk-in paths                                                        | `tests/kampung-quest-quality-interiors.spec.mjs`                                        |
| AC8  | Card width ≤ 560 px at 915×412 and 844×390; portrait unchanged                         | `tests/kampung-quest-quality-phone.spec.mjs`                                            |
| AC9  | Viewport portrait↔landscape re-fits HUD, no lock calls                                | `tests/kampung-quest-quality-phone.spec.mjs`                                            |
| AC10 | Stubbed wakeLock: request on play, release at 60 s idle, re-request on input / visible | `tests/kampung-quest-quality-phone.spec.mjs`                                            |

| AC11 | Family member net displacement vs path length over 20 s with an unchanged activity | `tests/kampung-quest-quality-family.spec.mjs` |
| AC12 | Watch TV / Sit together: family seats via SeatFit, Get up, no clipping | `tests/kampung-quest-quality-family.spec.mjs` |
| AC13 | Cook flow end to end at 0 coins, offered when Hungry; sim unit tests | `tests/kampung-quest-quality-family.spec.mjs`, `tests/kampung-quest/*.test.mjs` |
| AC14 | 10 fast character switches leave exactly one rig with the expected mesh count | `tests/kampung-quest-quality-wardrobe.spec.mjs` |
| AC15 | Measured heights of figures and key props within ±10 % of the reference table | `tests/kampung-quest-quality-scale.spec.mjs` |
Regression: `npm run check`, `npm run secrets`, `npm run test:kq`, `npm run smoke`, `tests/kampung-quest-ac.spec.mjs`, `-mobile`.
