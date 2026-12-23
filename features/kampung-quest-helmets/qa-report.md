# PLAY-031 QA report

Date 2026-12-23. Two Claude Haiku 5.5 agents read the diff (accuracy + risk, quality + compliance); neither ran the browser specs, the building session did.

**Result:** no open CRITICAL or HIGH.

Found by the building session:

| #   | Sev    | Finding                                                                                          | Resolution                                            |
| --- | ------ | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| 1   | MEDIUM | Dani's cap stayed on under a rider's helmet, which was sized to hide it; also on `main`.         | Fixed in `vehicle-rig.js`; tested with cap and helmet |
| 2   | MEDIUM | Ears, lining and collar came through the space shell; the dragon had no pupils.                  | Fixed in the model; rays in the helmets spec          |
| 3   | MEDIUM | A helmet was worn in bed, through the pillow.                                                    | Fixed: `F.Hats.offIn`                                 |
| 4   | LOW    | One or two single dark pixels on the white shell in a 1400 px picture (software renderer).       | Accepted                                              |
| 5   | LOW    | `run-ci-leg.test.mjs` failed once with three browsers running beside it, then passed four times. | Not from this change; watch it                        |

Found by the reviews:

| #   | Sev    | Finding                                                                               | Resolution                                                                |
| --- | ------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 6   | HIGH   | The spec compared a posture with "helmet on", not with the bare head.                 | It measured the right shape, but loosely; now it must equal the bare head |
| 7   | HIGH   | A test file was not formatted: the CI check would be red.                             | Fixed                                                                     |
| 8   | MEDIUM | Two comments on triangle limits were wrong; helmet names repeated in `villager-mesh`. | Fixed (`F.Hats`)                                                          |
| 9   | MEDIUM | A bun or a ponytail is a bob under a helmet, and still in the prayer when it is off.  | Accepted: older rule, the same as for a cap; `docs/IDEAS.md`              |
| 10  | LOW    | Only the cat keeps its own colours on a suit.                                         | Intended; now in AC-1                                                     |
| 11  | LOW    | Dani's rider helmet is also measured on his hair over a cap; this was untested.       | Tested                                                                    |

Found by CI: `kampung-quest-wardrobe.spec.mjs` still counted 9 tiles on the Head tab (13 now); it had failed in the local run too and was overlooked. Fixed. The same spec once read a 48 px button as 47.99997 px; it now rounds to 0.01 px.
