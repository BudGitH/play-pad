# Product Validation: Pudina, the ID. Buzz and the MOBOT e-bike

> **Phase 5 output.** Produced _after_ technical QA (`qa-report.md`) is PASS. This is the **product gate**: the feature is not "done" until this is PASS. Built from the Senior PM review (5A), the persona panel (5B), and any round-table sessions (5C). All roles are spawned from `docs/PRODUCT-PANEL.md` — no external skill or tool required.

**Feature:** Pudina the block hero, the ID. Buzz and the MOBOT e-bike
**Ticket:** PLAY-046
**Run at:** 2026-12-30 (round 1; Maya again in round 2)
**Overall product gate:** ☑ PASS ☐ BLOCKED ☐ BLOCKED — ESCALATED

---

## The gate (how this PASSES)

**Three-tier bar — two tiers gate, one is scored:**

- **Baseline met** — does what the business requirements say **and** each target persona completes their primary goal. **Hard gate.**
- **Value creation** — personas judge it worth using over the status quo. **Hard gate.**
- **High satisfaction** — scored, pursued via `docs/IDEAS.md` over time. **Never a release gate.**

**Blocks (→ round table):** PM verdict `NEEDS_REVISION`, OR any persona CRITICAL tied to a baseline/value miss.
**Logs, doesn't block:** satisfaction feedback + any "critical" not tied to baseline/value → `docs/IDEAS.md` (recurring → `docs/findings-ledger.md` under PRODUCT/UX).

**PASS when ALL hold:** (1) PM = `PASS`; (2) every target persona reports **baseline = met AND value = met**; (3) zero open baseline/value-blocking criticals. Satisfaction is recorded, never required maximal.

**Loop bound (no infinite loop):** the round table iterates **≤ 3 rounds** per feature. If a blocking item survives 3 rounds → stop, log it in `findings-ledger.md`, mark **BLOCKED — ESCALATED**, and surface it to the human.

---

## 5A — Senior PM review (business requirements)

| Round | Verdict | Blocking issues | Notes                                             |
| ----- | ------- | --------------- | ------------------------------------------------- |
| 1     | PASS    | 0               | From pictures, the requirements and the test plan |

- **[MEDIUM]** The line "nothing to change" was cut off on a phone held sideways → shortened to one line.
- **[MEDIUM]** In sujud he looks as if he lies flat behind his large head → the forehead of a stiff body reaches the ground only that way; shown to the owner in the pull request.
- **[MEDIUM]** The picture at the steering wheel is a test view with the windows hidden → noted; not what a player sees.

**Evidence anchor:** "nothing about him bends that is hard".

---

## 5B — Persona panel (usability & value)

**Evaluation mode:** ☑ artifacts (requirements + code + screenshots) ☐ live

| Persona              | Baseline | Value                            | Satisfaction | Critical? | Key feedback                                                                                                                                            |
| -------------------- | -------- | -------------------------------- | ------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Priya & kid (tablet) | met      | met                              | 4            | no        | Clearly a toy, "he's cute, and the bike is by the start"; plain from behind                                                                             |
| Maya (phone)         | met      | met, narrowly (round 1: partial) | 3            | no        | Round 1: stills showed no play. Round 2, player's own camera (`screens/phone-play.jpg`): "a town to play in"; still plain from behind, hides the e-bike |

**Non-blocking feedback → `docs/IDEAS.md`:** something on his back, more faces, a sign of where the van stands.

---

## 5C — Round-table sessions

None: no blocking critical. Maya's "partial" was about evidence, so she was shown the player's own view and asked again; the game itself was not changed for it, apart from the shorter line in the wardrobe. The see-through roof she noticed is the game's own fade so that the driver can be seen.

---

## Human summary

The feature does what the owner asked, and both players would use it. Nothing blocks. Pudina is plain from behind, which is the first thing to improve. Handling was judged by tests and pictures, not by a person holding a phone.

---

### Loop control

If the gate is BLOCKED → fix (Phase 3) and re-run the blocked stage, adding a new round above. On PASS → proceed to **Phase 6 (CAPTURE)**: log product/UX learnings, move non-blocking feedback to `docs/IDEAS.md`, update `docs/findings-ledger.md`.

---

## Post-launch UAT (after the feature is live)

> **PM-led.** Same gate and round-table mechanics, but against real usage. Trigger when the feature ships. Skip until then.

**UAT run at:** \_\_\_\_ **Led by:** Senior PM

- **What was checked with users / real usage:** _..._
- **Feedback gathered:** _..._
- **Round table (PM + UX + affected persona[s]):** _plan → implement (Phase 3) → re-validate; same ≤ 3-round loop._
- **Outcome:** ☐ confirmed in the wild ☐ changes looped back through Phase 3
