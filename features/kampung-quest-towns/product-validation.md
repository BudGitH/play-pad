# PLAY-036 product validation

Claude Haiku 5.5 agents acted the three roles in three rounds (2026-12-25), from the requirements, the mission texts, the code, the tests and pictures of both towns; they did not play the game. The third round was not shown the earlier verdicts. The building session checked each point against the running game before acting on it.

| Role        | Round | Verdict / baseline | Value                            | Satisfaction |
| ----------- | ----- | ------------------ | -------------------------------- | ------------ |
| Senior PM   | 1     | NEEDS_REVISION     | -                                | -            |
| Senior PM   | 2     | NEEDS_REVISION     | -                                | -            |
| Senior PM   | 3     | NEEDS_REVISION     | -                                | -            |
| Priya & kid | 1     | met                | partial                          | 3 / 5        |
| Priya & kid | 2     | met                | met (Pasir Ris), partial (Ta'if) | 3 / 5        |
| Priya & kid | 3     | met                | met (Pasir Ris), partial (Ta'if) | 4 / 5, 3 / 5 |
| Maya        | 1     | met                | partial                          | 2 / 5        |
| Maya        | 2     | met                | partial                          | 3 / 5        |
| Maya        | 3     | met                | partial                          | 3 / 5        |

## What was raised, and what became of it

| Round | Sev    | Finding                                                             | Resolution                                                                                                                                         |
| ----- | ------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | HIGH   | "Go and see Nenek" could not be finished by bus                     | Fixed, and tested for every mission that names a stop                                                                                              |
| 1     | MEDIUM | Few people in the plaza, the park and the water park                | Fixed: more circles, picnics, and places for a day out are busy from morning to evening                                                            |
| 1     | MEDIUM | Mission count and scope of the homes unclear in the requirements    | Requirements brought up to date                                                                                                                    |
| 1     | MEDIUM | The guide card in Ta'if spoke of Makkah                             | Fixed                                                                                                                                              |
| 1     | MEDIUM | Long words at the start and on the claw machine                     | Shortened                                                                                                                                          |
| 2     | HIGH   | Nobody on the rose terraces, before the palace and at the viewpoint | Fixed: people in all three; the Ta'if spec counts them in six places                                                                               |
| 2     | HIGH   | "Roses are picked early" had no source                              | Both pages already used say so; added to `reference/reference.md`                                                                                  |
| 2     | MEDIUM | A long wait for the bus before one can choose a town (Maya's value) | Fixed: a tap at an empty stop brings the bus round the corner in seconds; the town is then chosen on board, as asked for                           |
| 2     | MEDIUM | The train was tested one way only                                   | Tested both ways                                                                                                                                   |
| 2     | LOW    | Some intros are still long                                          | On the backlog, with reading aloud                                                                                                                 |
| 3     | HIGH   | The rose-water house has no distilling                              | Not so: "Make rose water" picks, fills and heats the still; the agent had read the rose-water shop's visit                                         |
| 3     | HIGH   | The bicycle mission in Ta'if that the requirements name is missing  | True. Added: "Balloons for the wedding", played to its party in the missions-go spec                                                               |
| 3     | MEDIUM | No test that nothing floats in the new towns                        | The grounding spec covers both worlds, but its slow part had not been run. It found six signs and lamps in Pasir Ris that hung from nothing: fixed |
| 3     | MEDIUM | Saving in Ta'if is not tested                                       | True, and it did not work: the hero woke up in Makkah. Fixed and tested                                                                            |
| 3     | MEDIUM | Time to the first thing to do is not measured (Maya's value)        | See "Measured" below                                                                                                                               |
| 3     | LOW    | "Pick a town" on the bus lists the towns of Singapore only          | As meant: Makkah, Madinah and Ta'if have their own trains and the cable car                                                                        |

**Gate:** baseline is met by both personas. Value was still "partial" for Ta'if and for Maya when the third and last round was held. What held it back has been fixed since, but no panel has confirmed that, so the decision goes to the owner.

## Measured

2026-12-25, this container, software rendering, low tier, 720 x 400, two runs each, seconds. The version before this change is `main` at `2b7763d`.

| What                                            | Before   | With the two towns |
| ----------------------------------------------- | -------- | ------------------ |
| Open the page until Start can be pressed        | 3.3, 3.5 | 4.5, 4.1           |
| Press Start until the hero can walk             | 8.2, 8.1 | 10.1, 9.8          |
| After that, until the rest of the town is there | 6.8, 6.7 | 9.0, 8.3           |

The first mission giver stands less than 6 m from the front door (tested), so the first thing to do is a few steps away once the hero can walk. A real phone or iPad was not measured.
