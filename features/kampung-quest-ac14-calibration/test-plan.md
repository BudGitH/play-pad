# Test Plan: AC-14 frame time judged relative to the machine

**Feature:** kampung-quest-ac14-calibration
**Ticket:** none assigned
**Created:** 2026-12-22

## Coverage map (AC → test)

| Acceptance criterion | Test                                                                                                           | Type          |
| -------------------- | -------------------------------------------------------------------------------------------------------------- | ------------- |
| AC-1                 | twenty CI runners, below                                                                                       | measured      |
| AC-2                 | `kampung-quest-ac.spec.mjs` › "AC-14 @slow self-check: a frame with 1.63 calibration frames of added work ..." | e2e           |
| AC-3                 | the same spec's `AC14-CAL` lines                                                                               | e2e           |
| AC-4                 | `tests/kampung-quest/frame-calibration.test.mjs` (range, limit, real CI rows, drift, hiccup, two speeds)       | unit          |
| AC-5                 | `requirements.md`, "Setting the baseline"; `tools/ac14-harvest.test.mjs`                                       | manual, in CI |

## Evidence: ten CI runners (Probes run 51117725630, 2026-12-22)

First attempts only: 40 plain rows and 10 slowed. Times in ms; `rel` by the fitted line, `expected = 5.92 + 2.67 x calMs`.

| Job (last 3 digits) | Calibration, mean | Plain frame  | Plain ratio | Highest plain `rel` | Slowed ratio | Slowed `rel` |
| ------------------- | ----------------- | ------------ | ----------- | ------------------- | ------------ | ------------ |
| 558                 | 4.22              | 16.1 to 16.5 | 3.46 - 4.77 | 1.084               | 6.77         | 1.491        |
| 839                 | 5.78              | 19.8 to 23.1 | 3.42 - 4.06 | 1.080               | 4.73         | 1.287        |
| 543                 | 6.57              | 21.5 to 24.6 | 3.18 - 3.85 | 1.071               | 4.75         | 1.289        |
| 738                 | 7.02              | 22.7 to 26.0 | 3.25 - 3.76 | 1.065               | 5.36         | 1.516        |
| 790                 | 7.33              | 25.8 to 27.8 | 3.48 - 4.00 | 1.136               | 5.21         | 1.453        |
| 779                 | 7.48              | 23.1 to 25.4 | 2.99 - 3.63 | 1.025               | 4.68         | 1.337        |
| 767                 | 7.60              | 25.6 to 28.4 | 3.26 - 3.76 | 1.087               | 4.82         | 1.405        |
| 961                 | 7.74              | 24.4 to 28.4 | 2.99 - 3.75 | 1.085               | 5.80         | 1.638        |
| 010                 | 8.30              | 28.2 to 31.1 | 3.46 - 3.77 | 1.089               | 5.26         | 1.532        |
| 888                 | 8.39              | 26.1 to 28.9 | 3.11 - 3.71 | 1.082               | 4.27         | 1.264        |

**Why the plain ratio failed.** The first rule divided the frame by the calibration and scaled 27 ms by it. But the frame has a part that does not grow with the calibration (5.92 ms), so the ratio falls as the machine gets slower: correlation with the calibration -0.90 at the low hawker. The fastest runner's normal low hawker (4.77) read higher than the slowest runner's slowed row (4.27): no single ratio limit can separate them. That fastest runner was refused, and one slowed row passed.

**Models compared** (gap = lowest slowed / highest plain; above 1 means they can be told apart):

| Model (fitted on `ms` unless stated)    | Highest plain | Lowest slowed | Gap  | Leave one job out: plain / slowed |
| --------------------------------------- | ------------- | ------------- | ---- | --------------------------------- |
| plain ratio ms / calMs (the first rule) | 4.772         | 4.268         | 0.89 | 4.772 / 4.268                     |
| **one line for all scenes (chosen)**    | 1.136         | 1.264         | 1.11 | 1.142 / 1.251                     |
| one line per scene                      | 1.086         | 1.173         | 1.08 | 1.177 / 1.174                     |
| one line, on `bestRoundMs`              | 1.182         | 1.310         | 1.11 | 1.190 / 1.120                     |
| one line per scene, on `bestRoundMs`    | 1.117         | 1.241         | 1.11 | 1.132 / 1.160                     |
| one power curve                         | 1.135         | 1.272         | 1.12 | 1.141 / 1.263                     |

The pooled line is the simplest model that keeps a clear gap on runners it was not fitted on. One line per scene fits its own rows closer, but with only ten points each the lines overlap once a job is left out. `bestRoundMs` separates as well in the fit, but overlaps (one line) or nearly does (per scene) once a job is left out. A power curve is only 0.01 better. `drift` hardly follows `rel` (r = 0.3), so it is still only reported.

**Limits of the sample.** One runner gives all the calibrations under 5.4 ms; without it the line is 8.70 + 2.31 x calMs. The self-check's effect varies more than its size: `rel` rose by 0.18 to 0.55 over the same runner's plain low hawker. The line does not carry over to the slow dev container: one run there (calibration 10.1 to 15.9 ms, refused as out of range) read `rel` 1.06 to 1.31 on plain rows.

## Confirmation: ten other CI jobs (Probes run 51124237765, commit dfca788, 2026-12-22)

`node tools/ac14-harvest.mjs --judge 51124237765`, judged by the committed constants, no refit. Calibration 4.58 to 9.15 ms, 40 plain and 10 slowed rows, no retry. **PASS.**

| Row                | `rel` min / median / max |
| ------------------ | ------------------------ |
| low hawker         | 1.006 / 1.066 / 1.148    |
| low mosque         | 0.892 / 0.947 / 1.044    |
| med hawker         | 0.906 / 0.976 / 1.069    |
| med mosque         | 0.936 / 0.967 / 1.136    |
| **all plain rows** | 0.892 / 0.996 / 1.148    |
| low hawker, slowed | 1.281 / 1.372 / 1.506    |

The run itself is red for another reason: one of the ten copies failed a Sunset Stride check in the same leg (PLAY-029, `docs/IDEAS.md`). Both AC-14 tests passed on all ten.

## Earlier evidence for the plain ratio (one 4-core dev container, other jobs running on it, 2026-12-22)

Kept for the choice of the calibration scene. "Reference ms" and the 27 ms limit belong to the replaced rule. One machine type could not show that the ratio depends on the machine.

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
