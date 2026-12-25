# Test plan (PLAY-039)

| Criterion  | How it is checked                                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| S1, S2, S6 | `tests/kampung-quest-startup.spec.mjs`: Start before the stream ends, nothing missing within 45 m, census equal to `?stream=0`, aborted files |
| S3, S4     | Measured by hand (below). No spec: software GL on a shared runner says nothing about a phone                                                  |
| S5         | same spec: a save 150 m from the default spot                                                                                                 |
| S7         | census of `?still=1` against `main`; every other KQ spec                                                                                      |
| Generated  | `npm run kq:files:check` (in `npm run check`): the file tables fit the data files                                                             |

## Measured (Chromium, software GL, 820 x 1180, low tier; ms from navigation to an enabled Start)

| Place            | CPU       | Before | After |
| ---------------- | --------- | ------ | ----- |
| Singapore        | as it is  | 12,200 | 2,700 |
| Singapore        | 2x slower | -      | 4,400 |
| Singapore        | 4x slower | 27,500 | 7,000 |
| Makkah / Madinah | as it is  | 9,400  | 2,300 |
| Makkah / Madinah | 4x slower | -      | 6,000 |

Fetched before Start: 8.6 MB zipped before, about 3.4 MB now. The local server has no network delay; on a 10 Mbit/s line 3.4 MB alone is 2.7 s of a first visit (later visits have it in the cache). **Not measured: a real phone or tablet.**

`__kq.stream()` shows how far the stream is; `KQ.Game.BootPerf.timings` holds the marks of the start.
