# Test plan: a lighter hawker centre (PLAY-044)

| #   | Test                                                                                                                                                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H1  | `tests/kampung-quest-ac.spec.mjs`, AC-14 `@slow` (CI), and a sample of the `stride` leg on several runners. By hand: old and new page side by side, ten frames each in turns.                                  |
| H2  | `tests/kampung-quest-draw-list.spec.mjs`: 24 views, pixel for pixel. It also takes the room around people and vehicles away and must notice. Makkah: one colour step is let pass, its light eases in for long. |
| H3  | the same file, "a frame leaves everything switched on".                                                                                                                                                        |
| H4  | `tests/kampung-quest/collide.test.mjs`, "settle in a whole town": 400 spots among 1,500 boxes against the plain search.                                                                                        |

## Results on the development machine (2026-12-25)

- Low tier, hawker, 4x slower CPU, twelve turns of ten frames: median 42.9 ms before, 39.3 ms after (0.915). Single turns scatter by a third, so the CI sample counts.
- 48 views in Singapore on the low and medium tier: no pixel differs, up to 55 draw calls fewer.
