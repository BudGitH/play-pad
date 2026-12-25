# PLAY-044 QA report

Date 2026-12-25. Two Claude Sonnet 5.6 agents read the whole change (accuracy + risk; quality + compliance), read-only; the building session checked every finding against the code, fixed it and ran the specs.

**Result:** no open CRITICAL or HIGH.

| #   | Sev    | Lens              | Finding                                                                                                   | Resolution                                                                                        |
| --- | ------ | ----------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1   | HIGH   | accuracy          | At nine in the evening, or after a delivery, neighbours at a block door vanished before the player's eyes | Fixed: whoever stands there goes in only while nobody looks; test                                 |
| 2   | HIGH   | compliance        | One in seven readers in the mosque was a child, also alone in the middle of the night                     | Fixed: readers are grown up                                                                       |
| 3   | HIGH   | quality           | The test of "the mission waits" passed the answer in itself                                               | Fixed: a quarter of an hour of the game's own steps                                               |
| 4   | MEDIUM | accuracy          | With the faster run every animal got faster too: the horse beat the motorbike                             | Fixed: bicycle < camel < pony < lorry < horse < motorbike < car; unit test                        |
| 5   | MEDIUM | accuracy          | A helper drove a car away with the mission's passenger in it                                              | Fixed: the passenger gets out first and waits; test of the call, the passenger's stand by reading |
| 6   | MEDIUM | compliance        | Readers read on beside the praying rows                                                                   | Fixed: they pray where there is room to bow down, else sit still                                  |
| 7   | MEDIUM | quality           | The door test passed with nobody at any door                                                              | Fixed: it asks that somebody came                                                                 |
| 8   | MEDIUM | accuracy, quality | With the streets full, somebody getting up after the prayer vanished                                      | Fixed: they stay seated until there is room                                                       |
| 9   | MEDIUM | quality           | Each person in the rows read the prayer times anew every frame                                            | Fixed: worked out once                                                                            |
| 10  | LOW    | accuracy          | A slow walker never got past somebody standing on their way                                               | Fixed: the push is never more than 0.6 of their own pace                                          |
| 11  | LOW    | accuracy, quality | Star times still belonged to the old speeds                                                               | Raised part of the way: a little easier than before, on purpose                                   |
| 12  | LOW    | quality           | "First shop to open" ignored tomorrow and half hours                                                      | Fixed: hours from now                                                                             |
| 13  | LOW    | building session  | Dani's ankle test compared with the width of the old fin-like foot                                        | New limit for the child's foot                                                                    |
| 14  | MEDIUM | building session  | Longer sleeves: the cuff, not the palm, came to rest on the mat in sujud                                  | Fixed: the palms are measured without the cloth                                                   |
| 15  | MEDIUM | building session  | The neighbour of a mission strolled off, or somebody closer took the button, in the middle of the step    | Fixed: they wait beside the hero and come first; test                                             |
| 16  | LOW    | building session  | Two bubbles over the hero's head when two people greeted him                                              | Fixed: the newer one takes the place of the older                                                 |
| 17  | MEDIUM | building session  | People stood on the carpet of the mosque in shoes                                                         | Fixed: shoes come off in the hall, for everybody; test                                            |
| 18  | MEDIUM | building session  | Strollers took a short cut through the prayer hall during Maghrib                                         | Fixed: only who comes to pray or to read goes in; test                                            |
| 19  | MEDIUM | building session  | A walker straight in front of the hero walked on the spot against him                                     | Fixed: they pass on the left; test                                                                |

Known and left: the rows repeat the movements of one rak'ah for the length of the prayer, as the neighbours have done since the first version (`docs/IDEAS.md`). Not covered: a real phone or tablet.
