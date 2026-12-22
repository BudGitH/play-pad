# PLAY-027 QA report: Dani v2 is the default hero

Date 2026-12-22. One Claude Haiku 5.5 agent read the finished diff through all four lenses (accuracy, risk, quality, compliance); it ran no browser tests. Result: no CRITICAL or HIGH. Two earlier reviewers got Sonnet 5.6 from the alias, not the 5.5 that `docs/AGENT-ORCHESTRATION.md` allows: one did no review, the other's notes were used only as leads and checked in the code by the building session.

"Found by": R = the review, L = a checked lead, B = the building session.

| #   | Sev    | By  | Finding                                                                                                         | Resolution                                                                                                                     |
| --- | ------ | --- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 1   | HIGH   | B   | The first ankle and run tests also passed on the old model.                                                     | Fixed: ankle / calf width and the leading knee; both fail on the old build.                                                    |
| 2   | MEDIUM | B   | The boy kept his white gloves in ihram.                                                                         | Fixed; bare hands checked in the wardrobe spec.                                                                                |
| 3   | MEDIUM | L   | The outfit test passed with no clothes drawn; the bicycle test with hands and feet beside the grips and pedals. | Fixed: clothes and extras must add triangles; wrist to grip and ankle to pedal distances at 8 crank angles.                    |
| 4   | MEDIUM | R   | The mesh ceiling in the characters spec went from 15 to 16, against "no more draw calls".                       | Not a regression: measured draws for Dani are 2 in his own clothes (3 on `main`) and 3 in an outfit (3 on `main`).             |
| 5   | MEDIUM | R   | An Iqbal save in his default clothes becomes Dani's vest, not a sky-blue one; untested.                         | Intended: "own clothes" stay "own clothes". Test added.                                                                        |
| 6   | LOW    | R   | AC-4 does not check colours; AC-3 does not check clothes in the browser.                                        | Clothes and colour of an Iqbal save are checked in the unit test; outfit colours were looked at in `screens/dani-outfits.png`. |
| 7   | LOW    | R   | A bicycle stays at Dani's size after he gets off.                                                               | Intended (`docs/DECISIONS.md`): it grows back for the next rider.                                                              |
| 8   | LOW    | R   | Throwing away a trimmed body also drops the shared buffers, which upload again.                                 | Accepted: only when clothes change.                                                                                            |
| 9   | LOW    | R   | A crafted `__proto__` key in a save could set the prototype of one copy.                                        | Fixed: object spread.                                                                                                          |
| 10  | LOW    | L   | Comments that no longer matched the code; an unused export.                                                     | Fixed.                                                                                                                         |
| 11  | LOW    | B   | Boy and girl on the bicycle sit above the saddle and do not reach the pedals.                                   | Open; the same on `main` before this change. In `docs/IDEAS.md`.                                                               |

Compliance: no personal data, no new third-party asset, no secrets (`npm run secrets` clean).
