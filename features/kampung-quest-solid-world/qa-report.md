# QA Report (Post-Run Findings): Kampung Quest, a solid world and a calm prayer

**Feature:** `features/kampung-quest-solid-world/`
**Ticket:** PLAY-048
**Run at:** 2027-01-01 (rounds 1 and 2)
**Overall result:** ☑ PASS ☐ FAIL

## Gate summary

| Lens       | Round 1 | Findings           | After the fixes                                   |
| ---------- | ------- | ------------------ | ------------------------------------------------- |
| ACCURACY   | FAIL    | 1 HIGH, 2 MED, 3 L | PASS: all six fixed, the corrected probe run anew |
| QUALITY    | PASS    | 4 MED, 6 LOW       | PASS: fixed                                       |
| COMPLIANCE | PASS    | 2 MED, 3 LOW       | PASS: see "left as it is"                         |
| RISK       | PASS    | 4 LOW              | PASS: one fixed, three left (rescued by `settle`) |

## Findings that changed something

- **HIGH, accuracy, quality:** the solid-world probe skipped what the game hides by distance (1844 of 2268 meshes), so a clean result said little. Seventh time in the family `probe-passes-on-nothing`. Fixed in the probe (`byDistance`); it then named 59 more open things in Singapore and 13 in the holy cities, which were made solid.
- **MED, accuracy, risk:** a walker whose place the hero took, with the streets full, sat down on it all the same. They now fade where they are.
- **MED, accuracy:** the test for circling passed with nobody near. It now wants people within 4 m.
- **MED, quality:** "free floor" was asked of the game's own rule. The test now measures the distance to boxes and people itself, and who stands before the camera.
- **MED, quality:** two file headers out of date (`trees.js`, `edge.js`).
- **LOW:** a prayer resumed after a reload also looks for free floor; "Change view" goes on until the picture changes; the way from one place to another in the hall follows the gap between the rows; named numbers in `seats.js` and `prayer-place.js`.
- **Found by the older specs:** hills that had become solid lay across the Madinah ride (the hills are narrower now); guests of the hawker centre found no stool any more once stools were solid (they step further back from it).
- **Code before Start:** 16 KB over its budget; the budget went up by 20 KB (0.4 %), since solid boxes are needed from the first step.

- **Found by CI and the owner after the panel (2027-01-01):** Pudina's ruku looked as if he lay down (he bows less now, on straight legs, hooks at the knees); a crossing post closed the kerb to the bus door (people walk one step further in); five parked vehicles stood inside a hotel and a mountain (moved to the open street); the fold button lay in the middle of the prayer-time card on narrow phones (now at its end); the buttons of the umrah card covered each other on phones (they wrap). Each has a test.

## Left as it is

- The game's files have no OWNER / CHANGELOG lines in their headers: so in all of its files, a decision for the owner.
- The probe switches off two length rules for its triangle loops, as `tests/kq-grounding-probe.mjs` does.

## Human summary

Four reviewers looked at the change. One of them showed that the new check of the world was looking at only a part of it; it was corrected and found more things to make solid. Nothing blocking is open.
