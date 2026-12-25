# Test Plan: Pasir Ris and Ta'if

**Feature:** kampung-quest-towns
**Ticket:** PLAY-036

Browser specs: `tests/kampung-quest-pasir.spec.mjs` (P), `tests/kampung-quest-taif.spec.mjs` (T), CI leg `towns`. The arrow of a mission is followed by `tests/kq-mission-arrow.mjs`. Unit tests: `tests/kampung-quest/`.

| Criterion   | Test(s)                                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1        | `-navigation` (routes between towns), `-world-sg` (train and bus), `-vehicles-ground`                                                       |
| AC-2        | T "the cable car goes down and up, and can be skipped"                                                                                      |
| AC-3        | P "every way through the town is clear", "every place, giver and course point is free ground"; T "every place is free and can be walked to" |
| AC-4        | `-shops`, `-visits` (every shop of both worlds), `-stores`                                                                                  |
| AC-5, AC-15 | P "every slide, climb and tower ...", "bowling and the arcade games ..."; the rose-water house in `-visits`                                 |
| AC-6        | `-crowd`, `-haramain-outskirts`; by eye                                                                                                     |
| AC-7        | P and T "the arrow leads through every mission ... to its party"; `-missions-go` (courses)                                                  |
| AC-8        | T "the prayer in the mosque faces west"; `-wudu-water`                                                                                      |
| AC-9        | `-quality-grounding`, `-quality-interiors`, `-collision`                                                                                    |
| AC-10       | P and T "low tier: every place stays within the draw budget"; AC-14 of the base game (frame time)                                           |
| AC-11       | unit tests of the save; `-startup`                                                                                                          |
| AC-12, 13   | by eye against `reference/`; signs and cards read in review                                                                                 |
| AC-14       | P "a new game begins at Block 483 ...", "both homes are entered and left by their own lift"                                                 |
| AC-16       | P "the bus stops for the bell, and jumps to a picked town"; `-world-sg`                                                                     |
