# Test Plan: The way there, menus that fit, a real prayer mat

**Feature:** kampung-quest-navigation
**Ticket:** PLAY-034

| Acceptance criterion | Test(s)                                                                                                   | Type      |
| -------------------- | --------------------------------------------------------------------------------------------------------- | --------- |
| AC-1, AC-2           | `kampung-quest-navigation.spec.mjs` "Go here draws the route ...", `-map` AC-P4                           | e2e       |
| AC-3                 | `-navigation` "the distance falls ...", "arriving clears it all"; `nav-route.test.mjs` follow, arrows     | e2e, unit |
| AC-4                 | `-navigation` "at the wheel ..."; `nav-route.test.mjs` drive, roadGraph                                   | e2e, unit |
| AC-5                 | `-navigation` "every place on the ... map has a way to every other"; `nav-route.test.mjs` mend            | e2e, unit |
| AC-6                 | `-navigation` "a mission has a pink route of its own"                                                     | e2e       |
| AC-7                 | `-navigation` "a place in the other city", `-map` "Makkah / Madinah switch"                               | e2e       |
| AC-8                 | `kampung-quest-menus.spec.mjs` "every menu ...", "the title screen", "the wardrobe ..." (`kq-menu-audit`) | e2e       |
| AC-9                 | `-menus` "a finger scrolls ..." (real touch events)                                                       | e2e       |
| AC-10                | `-menus` "picking a place folds the list"                                                                 | e2e       |
| AC-11                | `-navigation` "the prayer mat is padded ..." (counts its pixels with and without depth); `-prayer-mat`    | e2e       |

By eye: `screens/`.
