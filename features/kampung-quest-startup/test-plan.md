# Test plan (PLAY-039)

| Criterion  | How it is checked                                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| S1, S2, S6 | `tests/kampung-quest-startup.spec.mjs`: Start before the stream ends, nothing missing within 40 m, census equal to `?stream=0`, aborted files |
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

## Second round (PLAY-041)

| Criterion | How it is checked                                                                                                                                        |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S8        | Measured by hand: `main` and the branch in turns, local HTTP/2 server with 60 ms delay, Brotli, 10 Mbit/s, 3x slower CPU (below)                         |
| S9        | Measured by hand: a hash of every attribute of every mesh of a full build against `main`: 2,231 (Singapore) and 2,686 (Makkah / Madinah), none different |
| S10       | startup spec: "what comes before Start stays within its budget"                                                                                          |
| S11       | startup spec: "a returning player sees the hero from behind" (fails on `main` at both places: 0.6 m and 2.4 m)                                           |

| Visit (Singapore, s to an enabled Start) | `main`     | PLAY-041   |
| ---------------------------------------- | ---------- | ---------- |
| First                                    | 11.8, 10.5 | 8.2, 8.3   |
| Return                                   | 7.5 to 8.6 | 6.3 to 7.0 |

Software GL, so the picture part is slower than on a real device. **Not measured: a real phone or tablet.**

## Third round (PLAY-042)

| Criterion | How it is checked                                                                                                                                                                                                                                |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| S12       | Measured by hand, the packed copy before and after in turns, three rounds (below)                                                                                                                                                                |
| S13       | startup spec: the budget                                                                                                                                                                                                                         |
| S14       | startup spec: "ends as the same town as a full build", now with the repeated things. By hand: a hash of every mesh of the town, streamed against full: Singapore 932 names, none different; Makkah 1107, one different (the pigeons, which move) |

| Visit (Singapore, s to an enabled Start) | Packed only   | Packed and later |
| ---------------------------------------- | ------------- | ---------------- |
| First                                    | 7.3, 6.5, 7.3 | 5.2, 5.8, 5.3    |
| Return                                   | 7.1, 6.3, 5.7 | 4.0, 4.9, 4.6    |

At a quieter moment of the same machine: 4.9 to 5.2 s and 3.9 to 4.8 s. Makkah, measured once: 5.4 s and 4.6 s. So a return is under 5 s and a first visit is at the line, not safely below it. **Not measured: a real phone or tablet.**
