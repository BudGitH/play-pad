# Test plan: Kampung Quest missions (PLAY-019)

| AC              | How it is checked                                                                                                                                   |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1, M2          | `tests/kampung-quest/missions-flex.test.mjs`: counts per region, targets exist, a full playthrough of every flex mission in both regions            |
| M3, M4, M5, M6  | same file: any-order groups, alternate path, side bonus, find / miss / hint, nudge and park, prayer pauses                                          |
| M7              | same file: daily rotation, replay on a later day, save round-trip and sanitise                                                                      |
| M8              | `tests/kampung-quest-missions.spec.mjs` "a neighbour calls out ...": call-out state, the Wave action, `offerFor`                                    |
| M9              | boot probe lists the helpers in both regions; the spec checks Mina's giver; unit test checks helpers' profiles                                      |
| M10, M11, M12   | spec: find Coco (wrong place, right place, follows), picnic any-two, town gift by bus, Feed at a cat, pebbles x7, Du'a at Arafat, Dates at the souq |
| M13             | the spec fails on any console error; `-ac`, `-mobile`, `-hud-clutter`, `-interactions` re-run as regressions                                        |
| Gentle timeouts | spec: a quiet mission is never failed after 100 s                                                                                                   |

Run: `npm run test:kq`; `PW_PORT=<port> npx playwright test tests/kampung-quest-missions.spec.mjs --project kampung-quest` (leg `smoke:kq:play6`).
