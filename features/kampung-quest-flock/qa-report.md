# QA Report (Post-Run Findings): Kampung Quest, the flock

**Feature:** `features/kampung-quest-flock/`
**Ticket:** PLAY-049
**Run at:** 2027-01-02
**Overall result:** ☑ PASS ☐ FAIL

## Gate summary

| Lens       | Round 1 | Findings           | After the fixes                                        |
| ---------- | ------- | ------------------ | ------------------------------------------------------ |
| ACCURACY   | FAIL    | 1 HIGH, 4 MED, 2 L | PASS: HIGH and MED fixed, each with a test or a re-run |
| QUALITY    | PASS    | 5 MED, 8 LOW       | PASS: see "left as it is"                              |
| COMPLIANCE | PASS    | 1 MED, 4 LOW       | PASS: the MED fixed                                    |
| RISK       | PASS    | 5 LOW              | PASS                                                   |

## Findings that changed something

- **HIGH, accuracy:** the new unit test of `prayer.current()` failed (a prayer step without wudu before it). The test was wrong, not the rule.
- **MED, accuracy:** a game reloaded in the middle of wudu or a prayer on a porch went on in the kampung's mosque, up to 900 m away. It goes on where it was now. Test: AC-F10 on both porches.
- **MED, accuracy:** after the chase the footprints stayed, perhaps to the lift home for a prayer already missed. They go with the animals; those the player asked for stay and lead to a mosque.
- **MED, accuracy:** "You haven't prayed yet!" could stand over a prayer begun where the hero stood. Silent during a prayer now, and the animals keep more distance.
- **MED, quality, accuracy:** the pose the game really plays was read from a name that does not exist and never compared (family `probe-passes-on-nothing`, eighth time). Compared now.
- **MED, quality, accuracy:** nothing tested the silence. New test: azan, prayer, sound off.
- **MED, compliance:** with "less motion" the hero no longer throws the arms about; the face still shows the fright and fewer animals come.
- **MED, quality:** with a prayer due and no animal there, their rules still ran in every picture. They stop early now.
- **LOW, product:** a wing seen along its edge looked like a stick beside the head; the beat is lower and the wing tilted.
- **LOW:** the chip said "Quick, into the lift!" on the way down; comments, unused exports and a bare number.

- **Found by CI after the panel:** Pudina's soles left the ground when he panicked on the spot; 68 KB of code came before Start (now 15: the animals are fetched when the first prayer falls due; the budget went up by 20 KB, 0.4 %); shadow shaders of the low tier were built in play (older than this change, red on `main` too).

## Second round: hysterical, and up to 12 + 12 (one independent reviewer, all four lenses)

PASS, nothing HIGH. Fixed: **MED** a mad bird got into the lane ahead of a hero who cycles or drives (only 5.8 m/s was tested; now 5.8, 7, 9 and 11); **LOW** a bird set down anew ran back to its old dash; a gang of 24 stayed when "less motion" was chosen in the middle; the test hook's number outlived a reset; the gang before a gate was set down up to 13 m off.

## Left as it is

- The pose of a bird makes small objects for every bone. At most 24 birds are drawn, 0.5 ms a frame measured on the build machine; the frame-time check in CI (AC-14) is the judge.
- A bird that is blocked looks along the hero's trail for a way, at most three times a second.
- If the file of the model cannot be fetched after four tries, no animals come until the next start. Nothing else is affected.
- OWNER / CHANGELOG lines: missing in all files of the game, a decision for the owner (as in PLAY-048).

## Human summary

Four reviewers looked at the change. The most useful finds: a prayer interrupted on a porch moved the player across town, and two of the new tests proved less than they said. Nothing blocking is open.
