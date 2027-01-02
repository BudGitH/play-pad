# Test plan (PLAY-050)

| AC     | Test                                                                                                                              |
| ------ | --------------------------------------------------------------------------------------------------------------------------------- |
| C1, C5 | `tests/kampung-quest/pace.test.mjs`: even turns at 60, 90 and 120 Hz, late pictures, every rule of `rate` and `slow`              |
| C1-C5  | `tests/kampung-quest-cool-phone.spec.mjs`: pictures counted in play and paused, left alone, the switch, its memory, a computer    |
| C6     | same spec, "glows come to rest"                                                                                                   |
| C7     | `features/kampung-quest-cool-phone/stutter.mjs` against the old and the new copy; the spec checks that no big piece has come back |
| C8     | `tests/kampung-quest-startup.spec.mjs` (streamed town = full build, both regions)                                                 |
| Work   | `features/kampung-quest-cool-phone/measure.mjs` against the old and the new copy                                                  |

Both measuring scripts are for developers. They count the pictures instead of painting them, because software GL is no phone.
Regression: every other Kampung Quest spec, in CI.
