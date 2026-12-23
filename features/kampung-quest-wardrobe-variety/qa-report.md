# PLAY-030 QA report

Date 2026-12-23. Two Claude Haiku 5.5 agents read the diff (accuracy + risk, quality + compliance); neither ran the browser specs.

**Result:** no CRITICAL or HIGH. Risk PASS, compliance PASS; accuracy and quality passed after the fixes below.

Found by the building session:

| #   | Sev    | Finding                                                                        | Resolution                                                                          |
| --- | ------ | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| 1   | MEDIUM | Dani's hats came back smaller after each prayer, also on `main`.               | Fixed (`rig.wornHead`); the variety spec measures before, during and after.         |
| 2   | MEDIUM | A sun hat or bucket hat went through the mat in the prostration.               | Fixed: a hat with a brim comes off (`F.prayerHead`).                                |
| 3   | MEDIUM | The girl's blazer shirt came through her skirt in a ragged line.               | Fixed in `villager-mesh.js`.                                                        |
| 4   | MEDIUM | Prints streaked at the lap of the kaftan.                                      | Fixed for the kaftan (other kit piece); the abaya and jubah are in `docs/IDEAS.md`. |
| 5   | LOW    | The girl in a blazer, bowing: a speck of skirt can show at the back.           | Accepted: a pixel or two at normal distance.                                        |
| 6   | LOW    | Braids with every extra at once use 9,283 triangles, over the old 9,200 limit. | Limit now 9,300, reason in `docs/DECISIONS.md`.                                     |

Found by the reviews:

| #   | Sev    | Finding                                                                              | Resolution                                                 |
| --- | ------ | ------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| 7   | MEDIUM | The phone test checked five of the eight tabs.                                       | Fixed: all eight.                                          |
| 8   | MEDIUM | The test of every combination left out the big glasses and the scarf.                | Fixed: every extra.                                        |
| 9   | MEDIUM | The list of hat types is repeated in seven files, so a new hat can be missed in one. | Open, older pattern; `docs/IDEAS.md`.                      |
| 10  | LOW    | An edited save kept a hat and a scarf over a hijab (shown as chosen, not drawn).     | Fixed: a save is cleaned by `Looks.clean`; tested.         |
| 11  | LOW    | A hat with a brim is off for the whole prayer, not only the bow and prostration.     | Intended, as the cap turns; AC-6 now says so.              |
| 12  | LOW    | The girl's blazer tile showed trousers.                                              | Fixed.                                                     |
| 13  | LOW    | Loose test limit on scarf colours; two misplaced comments.                           | Fixed.                                                     |
| 14  | LOW    | The CI leg that runs the new spec is estimated at 590 of 600 s.                      | Accepted; `npm run ci:rebalance` once it has real timings. |
