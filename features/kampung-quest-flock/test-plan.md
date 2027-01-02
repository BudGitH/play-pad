# Test plan (PLAY-049)

| What                                                                                                                                | Where                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| AC-F1, F2, F3, F8, F9, F11, F13: when they come, wait, come back and go                                                             | `tests/kampung-quest/flock.test.mjs` (pure)           |
| AC-F4, F7, F11: ring, open way ahead, distance to the hero, zones, going off                                                        | `tests/kampung-quest/flock-move.test.mjs` (pure)      |
| AC-F1 to F13 and F15 in the real game: chase, panic pose per hero, mosque yard, both porches, lift, prayer, sound gates, draw calls | `tests/kampung-quest-flock.spec.mjs`                  |
| AC-F14: silhouette against the sheet; planted feet in the walk; pictures of a run                                                   | `models/flock_model.py`, `tools/shoot.mjs`, by eye    |
| Nothing else broke                                                                                                                  | the whole CI: smoke, probes, every Kampung Quest spec |
