# Test Plan: Pudina, the ID. Buzz and the MOBOT e-bike

**Feature:** `requirements.md`
**Ticket:** PLAY-046
**Created:** 2026-12-30

---

## Coverage map (AC → test)

| Acceptance criterion | Test(s)                                                                                                                                                              | Type          |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| AC-H1                | `models/check_block.py` (outline against the sheet), looked at                                                                                                       | manual script |
| AC-H2                | `tests/kampung-quest-block-hero.spec.mjs`: "hard body", "fades" (`tests/kq-block-probe.mjs`)                                                                         | e2e           |
| AC-H3                | the same: "he rides and drives everything", "in every cabin" (`tests/kq-vehicle-fit-probe.mjs`), "his soles follow" (pedals; camel, horse, pony)                     | e2e           |
| AC-H4, AC-H5         | the same: the picker at three sizes, "the wardrobe offers him"; `tests/kampung-quest-hero.spec.mjs` (keys on the picker); `tests/kampung-quest/hero-gender.test.mjs` | e2e, unit     |
| AC-H6                | `tests/kampung-quest-seating.spec.mjs` (body "block")                                                                                                                | e2e           |
| AC-B1, AC-V1         | `tests/kampung-quest-new-rides.spec.mjs`: "they stand where"; `tests/kampung-quest/vehicle-looks.test.mjs`                                                           | e2e, unit     |
| AC-B2, AC-B3         | `tests/kampung-quest-new-rides.spec.mjs`: "the e-bike fits ..." for three heroes; Pudina in the block-hero spec                                                      | e2e           |
| AC-B4                | the same: "light enough"                                                                                                                                             | e2e           |
| AC-V2                | the same: "light enough ... doors slide"                                                                                                                             | e2e           |
| AC-V3                | `tests/kampung-quest-vehicle-models.spec.mjs`, `-vehicle-rig`, `-vehicles-all`, `-vehicle-life` (the van is on their lists)                                          | e2e           |

## Not covered by a test

- That he looks like a hard toy in motion, and that the models look like their sheets: judged by eye from pictures.
- A real phone. The budgets are counts of triangles and draws.

## How to run

```
npm run ci:leg -- block-hero
npm run test:kq
```

## Definition of done

- [x] All tests above pass.
- [x] Every acceptance criterion in `requirements.md` is covered.
- [ ] `qa-report.md` is clean (no unresolved CRITICAL/HIGH).
