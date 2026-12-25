# Test Plan: Missions on the move

**Feature:** kampung-quest-missions-go
**Ticket:** PLAY-035

The browser spec is `tests/kampung-quest-missions-go.spec.mjs`, the unit tests `tests/kampung-quest/missions-go.test.mjs`.

| Acceptance criterion | Test(s)                                                                                                | Type           |
| -------------------- | ------------------------------------------------------------------------------------------------------ | -------------- |
| AC-1                 | "every checkpoint, runaway way and kerb is free ground" (also no-drive zones), also in the Makkah test | e2e            |
| AC-2                 | "a drive: the arrow leads to a car ...", "Makkah: ... the camel trail"                                 | e2e            |
| AC-3, AC-4           | "a drive ..." (gates, clock); stars and times in the unit tests; sound and burst by ear and eye        | e2e, unit, eye |
| AC-5                 | "a race ..."; `runRival` in the unit tests                                                             | e2e, unit      |
| AC-6                 | "hide and seek, the trolley, the cat and the lift ..."; `runaway`, `flee` in the unit tests            | e2e, unit      |
| AC-7                 | the same e2e test (Atuk aboard, then at the clinic); seat and roof by eye                              | e2e, eye       |
| AC-8                 | "a drive ..." (phone sideways), "upright phone ..." (face in view, looking at us, Escape)              | e2e            |
| AC-9                 | "My missions ..."; save and load in the unit tests                                                     | e2e, unit      |
| AC-10                | "a drive ..." (draw calls)                                                                             | e2e            |

Regression: "an obstacle right beside the car does not push the driver out of the seat".

By eye: `screens/`. All sixteen missions were also played from start to party by a script (hero or vehicle put at each target).
