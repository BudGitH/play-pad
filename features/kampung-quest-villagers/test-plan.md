# Test plan: ten new villagers

| Check                                                                                     | Where                                                                                  |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Who they are, looks by day and hour, holy cities, routines, chat (AC-2, AC-4, AC-5, AC-8) | `tests/kampung-quest/villagers.test.mjs` (`npm run test:kq`)                           |
| Triangles, draws, weights, height, every pose, faces, town life, low tier (AC-1..AC-7)    | `tests/kampung-quest-villagers.spec.mjs` (leg play4)                                   |
| Every villager on every street seat (AC-6)                                                | `tests/kampung-quest-seating.spec.mjs` (leg play5; `KQ_SEAT_ALL=1` for every body)     |
| Outline against the sheet (AC-1)                                                          | `node tools/fit.mjs [dir]` prints the overlap; `models/compare.py` draws it in Blender |
| Pictures and film                                                                         | `tools/shots.mjs`, `tools/film.mjs`                                                    |
| Everything else in the game                                                               | the existing `tests/kampung-quest-*.spec.mjs`                                          |

## Outline overlap with the sheet (shared area / joined area)

| Person  | Front | Side  |
| ------- | ----- | ----- |
| Ling    | 0.880 | 0.885 |
| Samad   | 0.891 | 0.796 |
| Adi     | 0.869 | 0.874 |
| Tok Wan | 0.875 | 0.817 |
| Veer    | 0.854 | 0.864 |
| Faiz    | 0.870 | 0.872 |
| Suri    | 0.856 | 0.895 |
| Hadi    | 0.893 | 0.868 |
| Bakri   | 0.838 | 0.884 |
| Zaki    | 0.874 | 0.851 |

The rest of the difference is mostly the arms (the sheet's hang a little lower and, in the side view, reach forward), loose hair tips and longer sleeves.
