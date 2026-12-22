# Test Plan: AC-14 frame time judged relative to the machine

**Feature:** kampung-quest-ac14-calibration
**Ticket:** none assigned
**Created:** 2026-12-22

## Coverage map (AC → test)

| Acceptance criterion | Test                                                                                              | Type          |
| -------------------- | ------------------------------------------------------------------------------------------------- | ------------- |
| AC-1                 | 18 repeated runs, table below                                                                     | measured      |
| AC-2                 | `kampung-quest-ac.spec.mjs` › "AC-14 @slow self-check: a frame dearer by 35 % of the budget ..."  | e2e           |
| AC-3                 | the same spec's `AC14-CAL` lines                                                                  | e2e           |
| AC-4                 | `tests/kampung-quest/frame-calibration.test.mjs` (range, limit, speed, drift, hiccup, two speeds) | unit          |
| AC-5                 | `requirements.md`, "Setting the final reference"                                                  | manual, in CI |

## Evidence (one 4-core dev container, other jobs running on it, 2026-12-22)

18 full runs of both tests: 12 as the box was, 3 beside three busy loops, 3 beside two memory-heavy loops. "Raw" is the number the old test judged (lowest round median). CV = standard deviation / mean.

| Row                        | Raw ms       | Raw CV | Calibration ms | Ratio     | Ratio CV  | Reference ms (limit 27) |
| -------------------------- | ------------ | ------ | -------------- | --------- | --------- | ----------------------- |
| low hawker                 | 32.5 to 63.3 | 21.1 % | 8.5 to 18.1    | 3.6 - 4.3 | **4.6 %** | 20.9 to 24.8            |
| low mosque                 | 28.1 to 58.0 | 23.1 % | 7.8 to 17.0    | 3.2 - 4.0 | **6.2 %** | 18.4 to 22.9            |
| med hawker                 | 31.8 to 55.5 | 19.5 % | 9.4 to 15.8    | 3.4 - 4.3 | **5.4 %** | 19.8 to 24.7            |
| med mosque                 | 34.2 to 55.2 | 15.4 % | 10.0 to 16.1   | 3.6 - 4.2 | **5.5 %** | 20.7 to 24.3            |
| low hawker, slowed by 35 % | 45.8 to 73.3 | 14.2 % | 9.9 to 15.8    | 4.8 - 6.5 | 8.8 %     | 28.0 to 37.8            |

- **Plain rows:** 72 measured, none over the limit. 55 were in the speed range and passed; 17 were refused as out of range (this container was over 2.5x slower than the reference). By run: the main test was green in 11 of 18 and red in 7, every time only for range. The old test would have been red in all 18.
- **Slowed rows:** 18 of 18 over the limit. 16 judged "slow", 2 refused as out of range.
- **Throttle 3x and 6x instead of 4x** (2 runs each): median low hawker raw 31.5 and 61.2 ms, ratio 3.86 and 4.08.

### Yardsticks compared (13 blocks per scene; idle, CPU load, memory load, throttle 3x / 4x / 6x)

| Calibration workload                      | Ratio CV per scene | Raw CV per scene |
| ----------------------------------------- | ------------------ | ---------------- |
| fixed three.js scene, 240 meshes (chosen) | 5 to 11 %          | 23 to 29 %       |
| 4x4 matrix products in typed arrays       | 8 to 23 %          | 23 to 29 %       |
| object tree walk plus sort                | 51 to 57 %         | 23 to 29 %       |

The tree walk ran at one of two speeds per page load (most likely how the JIT compiled it). With every WebGL call stubbed out, the game frame still cost about 80 % of its time, so it is mostly three.js and game JS; a small three.js scene has the same mix.

A first version divided two separate medians. It gave one false "slow" in 12 runs, when the machine flipped between two speeds inside a scene; averaging both sides over the same pairs replaced it, and the 18 runs above are with the final version.

### Duration

Main test: 1.4 / 1.5 / 1.4 min against 1.5 / 1.6 / 1.5 min for the old one, alternated: no measurable change. The self-check boots its own page and adds 28 to 40 s here.

## How to run

```
npm run perf:kq                                            # both @slow tests
node --test tests/kampung-quest/frame-calibration.test.mjs # the judgement
```
