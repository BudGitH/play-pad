# PLAY-040 QA report

Date 2026-12-25. Two Claude Haiku 5.5 agents read the whole diff (accuracy + risk; quality + compliance), read-only; the building session checked every finding against the code, ran the browser specs and looked at every phase of the ride and at all four stations.

**Result:** no open CRITICAL or HIGH.

| #   | Sev    | Lens             | Finding                                                                                               | Resolution                                                                                              |
| --- | ------ | ---------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1   | HIGH   | building session | At Gelam Bay's gates the picture was blank: a tower of the skyline stood inside the station           | Fixed with PLAY-037 (`detail.js inBay`), with a test                                                    |
| 2   | MEDIUM | accuracy         | After a ride to a stop in the middle the train turned back, and the boards named the wrong end        | Fixed: it goes on the way it went; test of the end station and the minutes                              |
| 3   | MEDIUM | accuracy         | A train already waiting at the platform jumped 40 m away and came in again                            | Fixed: asked before it is held; it waits with open doors; test                                          |
| 4   | MEDIUM | accuracy         | The straps lurched when a running train came into view                                                | Fixed: the speed is followed out of sight too, a jump is not felt; test                                 |
| 5   | MEDIUM | building session | On the way down the camera sat in the treads, or was pulled onto the hero's head by the railing       | Fixed: steeper shot that nothing pulls in                                                               |
| 6   | MEDIUM | building session | Hands did not reach the straps; the fans' rods ended 14 cm under the ceiling; steel turned blue       | Fixed: only tall people stand, the strap gives until it is in the hand (measured); rods; self-lit metal |
| 7   | MEDIUM | accuracy         | The test of the hand at the grip read only the strap's length; the boards' minutes were not tested    | Fixed: distance of hand and grip (under 3 cm); minutes and end stations                                 |
| 8   | MEDIUM | quality          | Measures of car and platform written in two files; a strap that does not exist would have been silent | Fixed: read from `centre-train-car.js` and the layout; it throws                                        |
| 9   | MEDIUM | quality          | Door leaves were written again in every frame                                                         | Fixed: only when they move                                                                              |
| 10  | LOW    | quality          | Unused exports, short names, stale comments                                                           | Fixed                                                                                                   |
| 11  | LOW    | accuracy         | Skip could speak two lines at once                                                                    | Not so in play: the button is there only while the train runs, when the first line is over              |
| 12  | LOW    | quality          | The displays' state is compared as text each frame                                                    | Left: one short line for four stations; the picture is drawn only when it changes                       |
| 13  | LOW    | quality          | Helpers of the model script without a summary; it is one long file                                    | Left: a drawing script for one set, like its sisters                                                    |

By eye only: the look of train and stations (AC1, AC6), tablet and desktop (AC5), the spoken lines (AC3). Not covered: a real phone or tablet.
