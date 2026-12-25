# PLAY-043 QA report

Date 2026-12-25. Two Claude Sonnet 5.6 agents read the whole change (accuracy + risk; quality + compliance), read-only; the building session checked every finding against the code, fixed it, and looked at the scenes on a phone held both ways and on a laptop.

**Result:** no open CRITICAL or HIGH.

| #   | Sev    | Lens             | Finding                                                                             | Resolution                                                                                                                                  |
| --- | ------ | ---------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | HIGH   | building session | In most seats of the bus a seat back filled the picture                             | Fixed: every seat has a view of its own (`SEAT_VIEWS`, worked out by `tools/seat-views.mjs`); a test looks at every seat of bus and shuttle |
| 2   | MEDIUM | building session | The scenic view of the train stayed inside while it stood under a station roof      | Fixed: other angles, and outside from the first picture; test                                                                               |
| 3   | MEDIUM | accuracy         | A click while the mouse is taken threw an error (pointer capture)                   | Fixed; the desktop test clicks twice                                                                                                        |
| 4   | MEDIUM | accuracy         | Pause opened by key: the pointer stayed hidden over the menu                        | Fixed: asked for also in the paused loop; test                                                                                              |
| 5   | MEDIUM | accuracy         | The azan card has a Pray button, but the pointer was not given back for it          | Fixed; test                                                                                                                                 |
| 6   | MEDIUM | accuracy         | Fast train and cable car: a drag turned the camera away from the train and the hero | Fixed: the drag circles them                                                                                                                |
| 7   | MEDIUM | quality          | Reduced motion was written down but nothing cut                                     | Fixed: scripted views cut; test                                                                                                             |
| 8   | MEDIUM | quality          | Several tests would have passed with a film of no pictures                          | Fixed: each asks for at least 60 pictures; hips measured as well                                                                            |
| 9   | LOW    | accuracy         | People far away between camera and hero vanished too                                | Fixed: only when the camera is within 12 m                                                                                                  |
| 10  | LOW    | accuracy         | On the boat a look round went back after 4 s                                        | Fixed: 15 s, as in every seat                                                                                                               |
| 11  | LOW    | quality          | The scenic button lost the keyboard focus when it was pressed                       | Fixed; test                                                                                                                                 |
| 12  | LOW    | building session | The doors of the lift hid the hero before they were shut, seen from the side        | Fixed: the camera comes round to the front as he walks in                                                                                   |
| 13  | LOW    | quality          | Two copies of the drag speed; comments behind the code                              | One constant; corrected                                                                                                                     |

By eye only: the pinch in the scenic view, and an angle skipped because something blocks it. Not covered: a real phone, tablet or mouse.
