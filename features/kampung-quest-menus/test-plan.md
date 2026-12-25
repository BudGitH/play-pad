# Test plan: Menus and start screen as station signs (PLAY-038)

Run: `npx playwright test tests/kampung-quest-signs.spec.mjs tests/kampung-quest-menus.spec.mjs --project=kampung-quest`

| AC  | Test                                                                                                                                                                                                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 | `-signs`: "start: Play and three heroes ..." at 667 x 331, "a returning player finds the hero waiting ..."; `-menus`: "the title screen: everything on it can be reached at every size"; `viewport-fit`; `-ac` (AC-13 save) |
| AC2 | `-signs`: "loading: the stops light up one after the other ..."; `-actions`: "the loading screen uses kid words"                                                                                                            |
| AC3 | `-signs`: "Pause: six stops ..."; `-mobile`: credits from the settings; `-haramain-world`: change of region from the settings                                                                                               |
| AC4 | `-signs`: "missions: every one is a stop with a picture ...", "both regions: each mission has a picture ..."; `-missions-go`: what a tap does                                                                               |
| AC5 | `-signs`: "the bag: what is found stands first ..."                                                                                                                                                                         |
| AC6 | `-signs`: "every menu, the wardrobe and the prayer mat: words 4.5:1 or more ..." (`tests/kq-contrast-probe.mjs`)                                                                                                            |
| AC7 | `-menus`: every sheet on six sizes; `-signs`: buttons 48 px or more                                                                                                                                                         |
| AC8 | `-signs`: "the start pictures and the font are light, and Play works without them"; `-ac`: `file://` boot                                                                                                                   |

By eye before the pull request: start, loading, pause, settings, missions, bag, a stall, a visit, the wardrobe, the map, at 844 x 390, 390 x 844, 820 x 1106 and 1366 x 768, in both regions.
