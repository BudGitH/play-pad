# Test Plan: A modelled world for Kampung Quest, with a new town in each city

**Feature:** kampung-quest-environment
**Ticket:** PLAY-033
**Created:** 2026-12-23

---

## Coverage map (AC → test)

| Acceptance criterion | Test(s)                                                                                                                       | Type        |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------- |
| AC-1                 | `kampung-quest-environment.spec.mjs` "the MRT has three stations", `-quality-mrt` (gates, escalators), `-world-sg` (rides)    | e2e         |
| AC-2                 | `-environment` "every model is used and the art atlas has room" (both regions); links in `reference/reference.md`             | e2e, by eye |
| AC-3                 | screenshots against the photographs; `-quality-grounding` (no loose facade part)                                              | by eye, e2e |
| AC-4                 | `-environment` "Gelam Bay: every place can be stood at and is on the map", "the bumboat takes the hero round the bay", `-map` | e2e         |
| AC-5                 | `-environment` "the Hijaz quarter: every place ...", "the fast train to Madinah", "the fast train back to Makkah"             | e2e         |
| AC-6                 | `-rituals`, `-tawaf-guide`, `-prayer`, `-haramain-world`; ornament looked at by eye                                           | e2e, by eye |
| AC-7                 | `kampung-quest-shops.spec.mjs` (every counter: furniture, keeper, way in), `-stores`                                          | e2e         |
| AC-8                 | `-shops` (a service round at every counter; nobody closer than a shoulder, nobody in furniture)                               | e2e         |
| AC-9                 | `-shops` (flames, steam, smoke by day and none at night; draw calls)                                                          | e2e         |
| AC-10                | `-shops` "the hero buys", `tests/kampung-quest/shop-goods.test.mjs`, save and economy unit tests                              | e2e, unit   |
| AC-11                | `kampung-quest-playground.spec.mjs` (Dani, the girl, the boy; every piece, on and off)                                        | e2e         |
| AC-12                | `-quality-grounding`, `-quality-interiors`, `-collision`, `-walkable`, `-seating`                                             | e2e, `slow` |
| AC-13                | `-environment`, `-shops` "low tier: ... stays inside the draw-call budget"; AC-14 frame probe of `kampung-quest-ac.spec.mjs`  | e2e, `slow` |
| AC-14                | "no console errors" in each spec; `kampung-quest-ac.spec.mjs` AC-1 (http and `file://`)                                       | e2e         |
| AC-15                | `-shops` "every shop's room is finished: floor, ceiling, walls, pictures"; screenshots                                        | e2e, by eye |
| AC-16                | `kampung-quest-clinic.spec.mjs` (9 tests), the clinic rows of `-seating`                                                      | e2e         |
| AC-17                | `kampung-quest-visits.spec.mjs` (10 tests, both regions), `tests/kampung-quest/shop-visit.test.mjs`                           | e2e, unit   |

## Test cases

### Happy path

- [x] Tap in at each gate, ride to both other stations.
- [x] Buy food and a keepsake at a till in each city; the keepsake is in the Bag after a reload.
- [x] Up and down every piece of equipment, with "Higher" pressed as often as it is offered.

### Edge cases (boundaries)

- [x] A stall of the bazaar whose keeper falls under the crowd cap of the low tier: staff within 26 m come first.
- [x] A second keepsake of a kind is refused without taking a coin.
- [x] Skip pressed in the middle of the serving scene: the food or the keepsake is there all the same.
- [x] The far small parts, hidden from the hero by distance, are shown to the grounding probe.

### Error paths

- [x] A closed counter, too few coins.
- [x] A model asked for by a wrong name stops the boot in development (`Env: no asset named`), so a typo cannot ship as a hole.

### Non-functional checks

- [x] **Performance:** low tier, phone size, shadows included, every place by day and by night in four directions: at most 360 draw calls in the kampung (`main`: 350 at the same spot), at most 350 in Makkah and Madinah. In the two scenes of the frame-time test: 567,000 and 714,000 triangles (`main`: 462,000 and 623,000), 153 and 167 calls (150 and 153). The verdict on the frame time is the AC-14 test in CI, on the runner's own yardstick.
- [x] **Accuracy:** each model beside its photographs, same side and height of view.
- [x] **Security:** no network request for a model; data files hold numbers only; new save fields are cleaned (`KQ.Sim.Save`).
