# Product validation: menus and start screen (PLAY-038)

2026-12-25. One reviewer (Haiku 5.5, high effort, read-only) played the PM, Priya with her child who cannot read yet, and Maya, from the requirements, the code and pictures of the running game on a phone both ways, a tablet and a laptop. The owner had chosen the direction (C, station signs) before; it was not discussed again. No real phone was available.

## Round 1

| Role        | Baseline | Value   | Satisfaction | Verdict        |
| ----------- | -------- | ------- | ------------ | -------------- |
| Senior PM   | -        | -       | -            | NEEDS_REVISION |
| Priya & kid | met      | partial | medium       | would return   |
| Maya        | met      | partial | medium       | would return   |

| Point                                                            | What was done                                                                                                                                                                |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Settings and How to play ran past the edge of a phone            | Fixed: the settings stand on one screen on an upright phone and on one on its side; the help is four short lines, in the words of touch or of the keyboard                   |
| "A stop of at most three words" and mission names of four to six | The rule is for the stops of the menus; mission names are names and stand under a picture in at most two lines. Requirement made plain; shorter names are in `docs/IDEAS.md` |
| No KQ1 code in the wardrobe's head on a phone                    | Meant so: Turn, Save and Cancel stand on that sign and need the room                                                                                                         |
| The map is empty in the pictures                                 | Not a defect: these were taken with the still flag, in which the map is not painted; looked at without it                                                                    |
| Yellow stop in hand and tick of a done one not in the pictures   | In the code and in `tests/kampung-quest-signs.spec.mjs`; pictures added for round 2                                                                                          |

## Round 2

Priya & kid: baseline met, value met. Maya: baseline met, value partial. PM: NEEDS_REVISION, AC7.

| Point                                                           | What was done                                                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Settings still had to be scrolled on the smallest phones        | Fixed: on one screen at 667 x 331, 844 x 340, 844 x 390, 390 x 844, 390 x 664 and 360 x 560 |
| The done tick in no picture; the wardrobe's sign is a deviation | Picture added; written down in AC6                                                          |
| The word rule for mission names is for the owner to confirm     | Put to the owner in the report                                                              |

## Round 3

| Role        | Baseline | Value | Satisfaction | Verdict      |
| ----------- | -------- | ----- | ------------ | ------------ |
| Senior PM   | -        | -     | -            | PASS         |
| Priya & kid | met      | met   | medium       | would return |
| Maya        | met      | met   | medium       | would return |

Found by the building session while taking the pictures, and fixed with a test each: in Makkah the map's sign pressed its title into a pillar and pushed Close off an upright phone; "Doing now" lay over the next row on a phone on its side.
