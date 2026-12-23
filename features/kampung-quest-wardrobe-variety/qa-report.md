# PLAY-030 QA report

Date 2026-12-23. Two Claude Haiku 5.5 agents read the diff (accuracy + risk, quality + compliance); neither ran the browser specs.

**Status:** reviews in progress; the result is added here before the merge.

Found by the building session, before the reviews:

| #   | Sev    | Finding                                                                        | Resolution                                                                          |
| --- | ------ | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| 1   | MEDIUM | Dani's hats came back smaller after each prayer, also on `main`.               | Fixed (`rig.wornHead`); the variety spec measures before, during and after.         |
| 2   | MEDIUM | A sun hat or bucket hat went through the mat in the prostration.               | Fixed: a hat with a brim comes off (`F.prayerHead`).                                |
| 3   | MEDIUM | The girl's blazer shirt came through her skirt in a ragged line.               | Fixed in `villager-mesh.js`.                                                        |
| 4   | MEDIUM | Prints streaked at the lap of the kaftan.                                      | Fixed for the kaftan (other kit piece); the abaya and jubah are in `docs/IDEAS.md`. |
| 5   | LOW    | The girl in a blazer, bowing: a speck of skirt can show at the back.           | Accepted: a pixel or two at normal distance.                                        |
| 6   | LOW    | Braids with every extra at once use 9,283 triangles, over the old 9,200 limit. | Limit now 9,300, reason in `docs/DECISIONS.md`.                                     |
