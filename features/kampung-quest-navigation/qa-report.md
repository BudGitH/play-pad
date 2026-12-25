# PLAY-034 QA report

Date 2026-12-25. Two Claude Haiku 5.5 agents read the whole diff (accuracy + risk; quality + compliance), read-only; the building session ran the tests and looked at the pictures.

**Result:** no open CRITICAL or HIGH.

| #   | Sev    | Lens     | Finding                                                                                  | Resolution                                                                                         |
| --- | ------ | -------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1   | MEDIUM | accuracy | A goal nearer than 7 m was pointed at straight, also through a wall                      | Fixed: only when nothing stands between; unit test                                                 |
| 2   | MEDIUM | accuracy | A path that is joined to nothing gets a link that may cross a street away from a zebra   | By design: without it the place cannot be reached; the test's name says so now                     |
| 3   | MEDIUM | quality  | The one-line text of a rite could be opened by tap only                                  | Fixed: a button with Enter / Space and `aria-expanded`, only when words are cut                    |
| 4   | MEDIUM | quality  | Two comments described the old wardrobe layout                                           | Fixed                                                                                              |
| 5   | LOW    | accuracy | At the wheel with no way by street the foot route had the big arrows                     | Fixed                                                                                              |
| 6   | LOW    | accuracy | Lay / Skip tapped while the mat was still moving: it rolled away, or jumped to full size | Fixed: laid again, rolled from the length it has; the hero no longer stays in the walking pose     |
| 7   | LOW    | accuracy | A place with no bus or train to it would break "Go here"                                 | Guarded (cannot happen with today's places)                                                        |
| 8   | LOW    | quality  | A menu test passed when there were no tabs; an unused export; "blue arrow" wording       | Fixed                                                                                              |
| 9   | LOW    | quality  | "Every place to every other" starts from one place only                                  | Enough: the ways run both directions, so one start reaches the whole joined map or names the place |

Found by the building session: places in Madinah with no way to them (fixed, `mend`), a drive that ended by crossing the street twice (fixed), the visit card with 66 px for its words on small phones (fixed).

Not covered: a real phone or tablet; sizes, touch and pixels were checked in headless Chromium.
