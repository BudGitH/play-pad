# PLAY-038 QA report

Date 2026-12-25. Two Claude Haiku 5.5 agents read the whole change (accuracy + risk; quality + compliance), read-only; the building session checked every finding against the code, ran the browser specs and looked at every menu on a phone held both ways, a tablet and a laptop.

**Result:** no open CRITICAL or HIGH.

| #   | Sev    | Lens             | Finding                                                                                      | Resolution                                                                                                                 |
| --- | ------ | ---------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | HIGH   | quality          | The pictures were not in the change yet                                                      | They came after the reading; the spec asks for each one                                                                    |
| 2   | HIGH   | compliance       | "Ride to Quba" showed a mosque that is a holy place                                          | Fixed: the bicycle; the spec now looks at what the missions use                                                            |
| 3   | MEDIUM | accuracy         | New game played with sound although the start screen said "Sound is off"                     | Fixed: the button's state always counts; test                                                                              |
| 4   | MEDIUM | accuracy         | New game, pick Girl, then Play brought back the old hero without a word                      | Fixed: "Start new game" is the big button then, the other says "Back to Day 3"; test                                       |
| 5   | MEDIUM | accuracy         | In the place panel, Tab from the last link got stuck                                         | Fixed: the focus trap leaves out what is inert                                                                             |
| 6   | MEDIUM | accuracy         | Pause from a wudu or prayer screen, then Missions, might skip the prayer gate                | Not so: Pause is a sheet and closes the prayer screen first, as it did before; the owed prayer stays owed                  |
| 7   | MEDIUM | compliance       | Does the mission to the imam show a holy place?                                              | The neighbourhood mosque is where the walk goes; the rule is about the Haram, Masjid Nabawi and Quba (`docs/DECISIONS.md`) |
| 8   | MEDIUM | building session | The hero on the loading line was moved by `left`, which costs layout while the town is built | Fixed: a transform                                                                                                         |
| 9   | LOW    | accuracy         | A closed board kept its resize observer                                                      | Fixed                                                                                                                      |
| 10  | LOW    | accuracy         | The bag test counted different names, so a hundred grey shapes would have passed             | Fixed: it counts the shapes                                                                                                |
| 11  | LOW    | accuracy         | Done missions took a Tab stop although they do nothing                                       | Fixed                                                                                                                      |
| 12  | LOW    | accuracy         | Pressed state and changing name on one sound button                                          | Fixed: the name alone                                                                                                      |
| 13  | LOW    | quality          | Rules of the old mission tiles in `styles.css`; comments that spoke of the old cards         | Removed, corrected                                                                                                         |
| 14  | LOW    | compliance       | Requirements said the azan credit is one tap from Pause; it is in the settings, two taps     | Text corrected; from the start screen it is one tap                                                                        |

By eye only: the look itself (AC1). Not covered: a real phone or tablet.
