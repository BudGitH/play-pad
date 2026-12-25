# Test plan: Camera and scenes (PLAY-043)

Run: `npx playwright test tests/kampung-quest-camera-scenes.spec.mjs --project=kampung-quest`

| AC  | Test in `-camera-scenes`                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------- |
| AC1 | "every slide, climb and tower" (upright, sideways); "the MRT's escalator and the boat"; "the bus"; "buying in a small shop" |
| AC2 | "a finger looks round during a ride, up as well"; "in his seat a finger looks out of the window"                            |
| AC3 | "on foot a swipe up shows the sky"                                                                                          |
| AC4 | "desktop: a click on the scene lets the mouse look round"                                                                   |
| AC5 | "the lift: the hero walks in"; "the bus: one sees him get in"                                                               |
| AC6 | "nobody who walks between the camera and the hero is drawn there"                                                           |
| AC7 | "scenic view of the bus"; "scenic view of the train"; "scenic view of the shuttle"                                          |

By eye before the pull request: the same scenes at 844 x 390, 390 x 844 and 1366 x 768, in both regions.

Also in the spec: with reduced motion a scripted view cuts; a touch never takes the pointer; the scenic button keeps the keyboard focus. By eye only: the pinch in the scenic view, and an angle that is skipped because something blocks it.
