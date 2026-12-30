# QA Report (Post-Run Findings): Pudina, the ID. Buzz and the MOBOT e-bike

> **Phase 4 output.** Produced by **merging** the multi-lens QA panel (ACCURACY · QUALITY · COMPLIANCE · RISK). This is the feature's "pipeline result". It is the gate: the feature is not done until this report is clean.

**Feature:** Pudina the block hero, the ID. Buzz and the MOBOT e-bike
**Ticket:** PLAY-046
**Run at:** 2026-12-30 (round 1: four lenses; round 2: accuracy again after the fixes)
**Overall result:** ☑ PASS ☐ FAIL

---

## Gate summary

| Lens (dimension) | Round 1 | Round 2                       | Open               |
| ---------------- | ------- | ----------------------------- | ------------------ |
| ACCURACY         | FAIL, 7 | PASS, all closed, one new LOW | 1 LOW              |
| QUALITY          | FAIL, 9 | fixed, checked by the tools   | 1 LOW              |
| COMPLIANCE       | FAIL, 5 | fixed (this report, the docs) | none               |
| RISK (security)  | PASS, 1 | fixed                         | none               |
| **Tests**        |         | lint, unit and browser specs  | see `test-plan.md` |

Rounds 2 of QUALITY, COMPLIANCE and RISK were not given to a new reviewer: their findings were closed by the lint, format and secret checks and by the author.

## Findings

| #   | Severity | Lens                  | What                                                                                                   | Status                                                                          |
| --- | -------- | --------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| 1   | HIGH     | accuracy              | `kq-block-probe.mjs`: the check of his soles compared a function, so it never failed                   | Fixed; `no-shadow` in the probes                                                |
| 2   | HIGH     | quality               | `vehicle-colours.js` not formatted                                                                     | Fixed                                                                           |
| 3   | HIGH     | compliance            | Documents not committed                                                                                | Fixed                                                                           |
| 4   | MEDIUM   | accuracy              | His head went 1-6 cm through the roof of the Seal and others                                           | Fixed (`SNUG`), new test of every cabin                                         |
| 5   | MEDIUM   | quality               | Four tests weaker than the rule they stood for (pedals, saddle, stand, draws)                          | Fixed: read from what is drawn                                                  |
| 6   | MEDIUM   | compliance            | Reports and brain documents missing                                                                    | Fixed                                                                           |
| 7   | LOW      | accuracy              | The faded roof and the first trip in traffic lost the second colour                                    | Fixed                                                                           |
| 8   | LOW      | accuracy              | Requirements said eight e-bike colours in town, there are four; ihram text differed from the game      | Text corrected                                                                  |
| 9   | LOW      | accuracy              | The riding test did not check that he was mounted, nor the animals                                     | Fixed                                                                           |
| 10  | LOW      | quality               | Exports nobody used; old names in comments                                                             | Fixed                                                                           |
| 11  | LOW      | risk                  | Colour table read without an own-key guard                                                             | Fixed                                                                           |
| 12  | LOW      | quality               | The pedal formula stands in `ride-fit.js` and `vehicle-ebike.js`                                       | Accepted                                                                        |
| 13  | MEDIUM   | author, after round 1 | On the motorcycle at full lock his body went 3 cm into the tank and a hook lost the grip by 9 cm       | Fixed: he turns at the hips; hooks within 4 mm; tested straight, left and right |
| 14  | LOW      | accuracy, round 2     | A meal or visit started within half a second of getting out could leave him small until the next drive | Open, `docs/IDEAS.md`                                                           |

## Blocker classification → response

| Severity | ACCURACY         | QUALITY            | COMPLIANCE          | RISK             |
| -------- | ---------------- | ------------------ | ------------------- | ---------------- |
| CRITICAL | hotfix now       | stop-ship          | stop-ship           | stop-ship        |
| HIGH     | blocks feature   | blocks feature     | blocks feature      | blocks feature   |
| MEDIUM   | fix next release | ticket, ≤2 cycles  | ticket, ≤1 cycle    | ticket, ≤1 cycle |
| LOW      | backlog          | tech-debt register | compliance register | risk register    |

## Human summary

The new hero and both vehicles were checked for correct movement, code quality, required papers and security. Everything that blocked was fixed and measured again. One very unlikely small fault is written down for later.
