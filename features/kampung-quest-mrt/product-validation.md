# Product validation: the MRT as it is today (PLAY-040)

2026-12-25. One reviewer (Haiku 5.5, high effort, read-only) played the PM, Priya with her child, and Maya, from the requirements, the code and pictures of the running game: the ride on a phone upright and on its side, passengers, the way down, the four stations inside and out, the design sheet. No sound and no real phone were available to the reviewer.

## Round 1

| Role        | Baseline | Value   | Satisfaction     | Verdict        |
| ----------- | -------- | ------- | ---------------- | -------------- |
| Senior PM   | -        | -       | -                | NEEDS_REVISION |
| Priya & kid | met      | met     | medium (interim) | -              |
| Maya        | met      | partial | low (interim)    | blocking       |

| Point                                                                                           | What was done                                                                                                                         |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Maya: Skip only came once the train ran, so gate, escalator and boarding could not be cut short | Skip ride stands from the tap on the gate to the end; one tap there is the whole ride. New test in `tests/kampung-quest-mrt.spec.mjs` |
| PM: "over in 8 to 17 seconds" was only the train                                                | Measured: 50 to 58 s gate to gate, 18 of them on escalators. The requirement says so now                                              |
| PM, AC5: no picture on a tablet                                                                 | Pictures added at 820 x 1106 and looked at (round 2)                                                                                  |
| PM, AC6: fans seen at Pasir Ris only                                                            | Not a defect: four fans hang at every station (`centre-mrt.js` `fansOf`); in the other pictures the blades are seen edge on           |
| Skip covered the Jump button on an upright phone                                                | Jump steps aside while Skip is up: it does nothing on a ride                                                                          |
| The carriage is 11.5 m with two doors a side; a real one has four                               | Accepted: the train was scaled to the game's platforms; four doors is in `docs/IDEAS.md`                                              |

## Rounds 2 and 3

| Role        | Baseline | Value | Satisfaction            | Verdict                          |
| ----------- | -------- | ----- | ----------------------- | -------------------------------- |
| Senior PM   | -        | -     | -                       | NEEDS_REVISION, on evidence only |
| Priya & kid | met      | met   | medium (interim)        | -                                |
| Maya        | met      | met   | low to medium (interim) | -                                |

Added for these rounds and accepted: the ride on a desktop (1366 x 768) and a tablet from gate to exit, the fans at all four stations, and how the time was measured (the game's own loop in steps of 50 ms, from the tap on the gate until the hero is free).

After the third and last round the PM had two points open, both because no picture showed them. Both are held by tests: the minutes to the next train on the boards (`kampung-quest-mrt.spec.mjs`, "the boards say so") and at most 400 draw calls during the ride and at every station (same file, and `-quality-mrt`). **Gate:** baseline and value are met for both personas. Not checked: a real phone, and how the spoken stop sounds.
