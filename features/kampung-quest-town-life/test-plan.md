# Test plan: Town life (PLAY-044)

| AC        | Test                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------ |
| AC-S1..S4 | `tests/kampung-quest-shop-hours.spec.mjs`                                                        |
| AC-H1..H4 | `tests/kampung-quest-road-help.spec.mjs`; pure rules in `npm run test:kq`                        |
| AC-N1..N4 | `tests/kampung-quest-night-life.spec.mjs`; `crowd.test.mjs`, `mosque-day.test.mjs`               |
| AC-M1..M4 | `tests/kampung-quest-mosque.spec.mjs`; `mosque-day.test.mjs`                                     |
| AC-V1     | `vehicles`, `mounts`, `collision`, `walkable`, `missions-go` (star times are worked out from it) |
| AC-D1     | `dani-v2`, `dani-default`, `wardrobe`, `helmets`; by eye, every outfit front and back            |

By eye before the pull request: phone sideways and upright, 1366 x 768; the mosque at Maghrib, the streets at 22:30.
