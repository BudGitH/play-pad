# QA Report (Post-Run Findings): Kampung Quest extra effects

> **Phase 4 output.** Merged from the QA panel (ACCURACY · QUALITY · COMPLIANCE · RISK).

**Feature:** Kampung Quest extra effects
**Ticket:** PLAY-047
**Run at:** 2026-12-31 (rounds 1 to 3)
**Overall result:** ☑ PASS ☐ FAIL

---

## Gate summary

| Lens (dimension) | Round 1                | Round 2                     | Round 3                      | Blocking? |
| ---------------- | ---------------------- | --------------------------- | ---------------------------- | --------- |
| ACCURACY         | PASS, 1 MEDIUM, 4 LOW  | PASS, 1 LOW                 | -                            | no        |
| QUALITY          | FAIL, 1 HIGH, 1 MEDIUM | FAIL, 4 HIGH                | PASS, 1 MEDIUM, 1 LOW, fixed | no        |
| COMPLIANCE       | PASS, 2 MEDIUM         | with QUALITY                | PASS, 1 MEDIUM, 1 LOW, fixed | no        |
| RISK (security)  | PASS, 1 MEDIUM, 4 LOW  | PASS, 2 LOW                 | -                            | no        |
| **Tests**        | 14 unit, 6 browser     | 8 unit, 7 browser, all pass | the same                     | no        |

## Findings

| #   | Severity | Lens              | What                                                                                                                                                | Status                                                                                                |
| --- | -------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 1   | HIGH     | quality           | Changing a number in the owner's file turned tests red, against that file's promise                                                                 | fixed: the tests bring their own numbers; the real file is checked for ranges, names, boxes and jumps |
| 2   | MEDIUM   | accuracy          | At home the plain backdrop came out darker (found on pictures, not by the panel): three.js hands clear and fog colours to a texture as light values | fixed in `effects-passes.js` `drawTown`; test at home                                                 |
| 3   | MEDIUM   | risk, compliance  | `?fx=constructor` switched the effects on                                                                                                           | fixed; test                                                                                           |
| 4   | MEDIUM   | accuracy          | Taking a place out of the data made the frame fail                                                                                                  | fixed; test                                                                                           |
| 5   | MEDIUM   | quality           | A misspelt box name was ignored in silence                                                                                                          | fixed: refused by `npm run test:kq`                                                                   |
| 6   | MEDIUM   | risk              | `js-yaml` advisory in the development tools (older than this change) would fail CI's audit                                                          | fixed: lockfile                                                                                       |
| 7   | MEDIUM   | quality, accuracy | Two checks could not fail (a picture compared with itself; `?fx=0` while the switch was off anyway)                                                 | fixed; each browser test was then seen to fail on a fault put in on purpose                           |
| 8   | LOW      | risk              | A pass that throws, or code that does not arrive, had no way back                                                                                   | fixed: the game goes on without effects; tests                                                        |
| 9   | LOW      | risk              | A tab opened before a deploy may load newer drawing code (only with effects on)                                                                     | accepted: a reload cures it, and a failing pass falls back                                            |
| 10  | LOW      | accuracy          | Haze may dim what lies behind it by a tenth                                                                                                         | accepted: part of the look the owner chose; AC-6 says so                                              |
| 11  | LOW      | quality           | Small untruths in headers, a constant written twice                                                                                                 | fixed                                                                                                 |

## Not verified here

Frame rate, graphics memory and Safari on real devices. The effects are therefore shipped switched off.

## Human summary

With the effects off, the game draws exactly what it drew before and downloads nothing extra. With them on, the picture matches the look the owner chose in seven scenes, and the game falls back to its normal picture if anything fails. The owner's file can be changed freely. What is left is a try on a real laptop and iPad.
