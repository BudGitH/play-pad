# Feature: Pudina the block hero, the ID. Buzz and the MOBOT e-bike

**Status:** SHIPPED
**Owner:** @BudGitH
**Ticket:** PLAY-046
**Created:** 2026-12-30
**Feature tier:** Standard

---

## What & why

- **What:** three new models from the owner's two reference sheets: a toy-like hero with a television for a head (**Pudina**, Malay for mint), the Volkswagen ID. Buzz to drive, and the MOBOT folding e-bike to ride.
- **Why:** the owner's request of 2026-12-30: "a new bike, a new vehicle ... a new playable character that is Lego like, that is special ... in outfits or at the start of the new game ... there will not be any outfit options ... proper rigging ... hard body like type of motion ... realistic in terms of how the parts move". Later the same day: "Green a little colour tone. Give a decent name but in malay".

## Business requirements & success metrics

- **Business outcome:** a child can play the whole game as Pudina, and finds the van and the e-bike in the town without looking for them.
- **Success metric:** Pudina does everything the other heroes do; each model is recognised beside its sheet; no frame or start-up budget is exceeded.
- **Must-have business rules:** Pudina has no clothes to choose and says so by not showing any; nothing about him bends that is hard; vehicles never hurt anyone; the game stays build-free.

## Target personas & success bar

- **Personas served:** Priya & kid (sofa), Maya (phone).
- **Baseline (hard gate):** pick Pudina, start, walk, and ride or drive something.
- **Value (hard gate):** he feels like a special toy, not like another boy in a costume.
- **High satisfaction (scored, not gated):** the child asks to be Pudina again.

## Design routing

- UI surface? **yes** (a fourth card on two existing pickers) · Reuse-only? **yes** · Tier **Standard** → **Path: lite**
- **Crosses FE/BE seam?** **no**

## Design review

- The owner's sheets are the design (`reference/sheet-block-hero.png`, `../kampung-quest-vehicle-models/reference/sheet-d-mobot-buzz.png`). The cards are the ones the other heroes have. Looked at on a desktop, a tablet and a phone both ways.

## User-visible behaviour

"Who will you be?" has a fourth card, Pudina, at the start of a new game and in the wardrobe's Character tab. Picked in the wardrobe, the other tabs go away: he is as he is. He walks with stiff legs, swings straight arms from the shoulder, turns his big head, sits with his legs straight out and holds bars with round hooks. The van and the e-bikes stand in their parking places in several colours; the e-bike sets its saddle and handlebar to whoever gets on.

## Acceptance criteria

### The hero

- [x] AC-H1: He matches the sheet: laid over it, the outline overlaps by at least 0.92 (intersection over union) in the front and side views, in the owner's softer green.
- [x] AC-H2: Hard-surface rig: every piece keeps its shape and turns only about its own joint; in every pose, and while one pose fades into another, no piece goes more than 14 mm into another; his soles are within 4 mm of the ground whenever they carry him.
- [x] AC-H3: He rides and drives everything the others do (bicycle, e-bike, motorcycle, cars, vans, lorry, bus, camel, horse, pony), with the bar or the wheel's rim inside both hooks, his head clear of every roof and no part of him through the vehicle. In a cabin he sits at 0.87 to 0.9 of his size, on the motorcycle at 0.95: a solid toy cannot slouch.
- [x] AC-H4: He can be picked at the start of a new game and in the wardrobe's Character tab, by touch and by keyboard, on a phone both ways and on a larger screen; he is still there after a reload.
- [x] AC-H5: He has no outfit options: in the wardrobe only the Character tab is shown for him, and it all comes back for another hero.
- [x] AC-H6: He sits and lies on every seat and bed of the game without going more than 2 cm into it (the seating rule of all heroes).

### The e-bike

- [x] AC-B1: The MOBOT e-bike stands in the town, one of them by Block 483 where a new game starts, in four different colours of its eight; the one by Block 483 is the sheet's blue.
- [x] AC-B2: It fits every hero: hands on the grips, feet at the pedals, on the saddle; saddle, bar and cranks are set to the rider and do not add up from one rider to the next.
- [x] AC-B3: The pedals stay level and go round the bottom bracket; parked, it stands upright on its stand.
- [x] AC-B4: It stays inside the budget of a two-wheeler: at most 12,600 triangles near and 5,800 far, 10 draws.

### The van

- [x] AC-V1: The ID. Buzz is driven like the other vehicles, in at least 8 two-tone colour sets including the sheet's; body and lower half are painted apart.
- [x] AC-V2: Its front doors swing and its side doors slide; it is electric: no exhaust.
- [x] AC-V3: It meets the fit, roof, seat, clearance and weight rules of PLAY-032 for all heroes.

## Edge cases & error states

- A save from before Pudina, and a save with Pudina read by code that does not know him: the default hero.
- Ihram: the two white cloths go on over his solid body and come off again. Helmets, hats, hair and shoes: he wears none.
- Someone gets off the e-bike as Pudina and on again as Dani.

## Out of scope

Clothes, hats or colours for Pudina; folding the e-bike; Pudina among the villagers.

## Non-functional requirements

- **Accuracy:** poses measured by a probe that does not use the shapes the game steers by (`tests/kq-block-probe.mjs`).
- **Risk/Security:** the saved hero is checked against the list of heroes when it is read.
- **Compliance:** no personal data. The maker's marks follow the owner's decision of 2026-12-23 (PLAY-032) and go away with its `decals` switch.
- **Quality:** start-up budget of `tests/kampung-quest-startup.spec.mjs` unchanged.

## Tech Lead feasibility

- **Verdict:** PROCEED_WITH_NOTES: the poses of the game are written for bodies with elbows; his own poses and an arm solver without an elbow are needed.
