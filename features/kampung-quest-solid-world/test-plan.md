# Test plan: a solid world and a calm prayer (PLAY-048)

| Criterion  | Test                                                                                                                                      |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1       | `kampung-quest-prayer-place`: nose to a wall (three walls); on free floor                                                                 |
| AC-2       | `kampung-quest-prayer-place`: the camera's distance at each wall; who stands in its line in the hall; `shots.test.mjs`; `-prayer` (views) |
| AC-3       | `kampung-quest-prayer-place`: forehead and hands; `-block-hero`: every pose, clipping and soles                                           |
| AC-4       | `kampung-quest-prayer-place`: three places in the full hall; `-mosque`: the rows still fill                                               |
| AC-5, AC-6 | `kampung-quest-solid-world`: everything visible and reachable against the colliders, in both worlds                                       |
| AC-7       | `-walkable`, `-haramain-world`, `-environment`, `-seating`, `-missions-go`, `-vehicles-ground`                                            |
| AC-8       | `kampung-quest-prayer-card`: height of the words, overlap in the top bar, on phones and tablets                                           |

How AC-5 is measured (`tests/kq-solid-probe.mjs`): from the hero's start the floor is flooded as far as a hero can walk. Every
triangle of the picture between 0.3 m and 1.45 m above the ground is then laid over the colliders in 10 cm squares; what no
collider covers (with 0.22 m to spare) and the hero can reach is reported with its place and material.

By eye: pose sheets of every prayer and wudu step for Pudina and Dani on an upright phone; the hall at 18:30, 18:55 and 19:17.
