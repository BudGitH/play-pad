# Feature: Real vehicles for Kampung Quest

**Status:** READY FOR THE OWNER (stage 1, the source models, approved on 2026-12-23 with the badges kept; stage 2, the game versions, through QA; open: AC-1 for two vehicles, the frame time of AC-9 on a CI runner, and the owner's own drive for the persona gate)
**Owner:** @BudGitH
**Ticket:** PLAY-032
**Created:** 2026-12-23
**Feature tier:** Standard

---

## What & why

- **What:** the toy cars, lorry, scooter and bus are replaced by five vehicles traced from the owner's three reference sheets: BYD Seal, Toyota Alphard, Toyota Dyna, SG Bus (MAN, articulated) and Suzuki V-Strom 250 SX. The hero gets in, drives them, and they come in many colours.
- **Why:** the owner's request of 2026-12-23: "faithful to the source material", "the character should be able to drive", "it should not clip the character", "many variations ... in terms of colors", "show the animations".

## Business requirements & success metrics

- **Business outcome:** a child who knows these vehicles from the street recognises each one at first sight, and can drive it.
- **Success metric:** all five are recognised from a screenshot by each persona; zero clipping pairs in the fit checks; no frame-budget regression (AC-14).
- **Must-have business rules:** vehicles never hurt anyone; Singapore vehicles are right-hand drive with the bus door on the left, Makkah and Madinah vehicles left-hand drive; the game stays build-free and runs from `file://`.

## Target personas & success bar

- **Personas served:** the young player and the parent (`docs/PRODUCT-PANEL.md`).
- **Baseline (hard gate):** get in, drive, park and get out of every kind of vehicle.
- **Value (hard gate):** they look like the real thing, not like toys.
- **High satisfaction (scored, not gated):** the player finds a favourite colour and shows it to someone.

## Design routing

- UI surface? **no new controls** (the same Drive / Ride / Exit button) · Reuse-only? **yes** · Tier **Standard** → **Path: lite**
- **Crosses FE/BE seam?** **no**

## Design review

- The owner's sheets are the design. Approval gate: clay stills, turntables and motion clips before the game mesh is made (`../kampung-quest-hero-model/models/MODELING.md`).

## User-visible behaviour

Parked cars, vans, lorries, motorcycles and a bus stand in their bays in many colours. The Drive / Ride button opens the door, the hero sits down with both hands on the wheel, the door shuts, the wheels turn and steer, lamps work, the bus bends at its joint. Traffic and occupants use the same vehicles. In a car or lorry the hero's hat or helmet comes off and tall hair lies flat under the roof; both are back when the hero gets out. In the bus and on the motorcycle they stay on.

## Acceptance criteria

- [ ] AC-1: Each source model matches its sheet: the outline in the side view is within 2 % of the vehicle's length (95th percentile), and every feature row of `models/reference.md` is "yes" or has a written reason. (Seal, Alphard and bus 0.5 %; not reached on paper by the Dyna, 3.6 %, and the V-Strom, 3.1 %: `models/reference.md` says why.)
- [x] AC-2: The game mesh keeps the source model's outline within 2 % in side, front and rear views.
- [x] AC-3: Every kind can be entered, driven, parked and left by Dani, the boy and the girl, and the bus too.
- [x] AC-4: With each hero in each driver's seat no triangle of the hero cuts the vehicle, apart from the hands on the wheel or grips and the body in the soft seat; the head keeps clear of the roof (at least 1.8 cm with each hero's own look) and no hat, helmet, haircut or hijab goes through it.
- [x] AC-5: Doors, sliding doors, bus doors, wheels, steering wheel, front wheels, bus joint and side stand move about their real hinges, and nothing is left open after getting out. A bus left in a bend stays bent, and solid in that shape, until somebody drives it or it goes home.
- [x] AC-6: At least 8 colours for the Seal, Alphard, Dyna and V-Strom and 6 for the bus, the sheet's colour included; at least 5 different ones are seen in the town at once.
- [x] AC-7: Every tyre stands on the ground (AC-P11 gap check), and no parked vehicle overlaps a wall, kerb or another vehicle.
- [x] AC-8: Vehicles are right-hand drive in the kampung and left-hand drive in Makkah and Madinah; the bus has one door, front left (the kerb side), which the driver uses too.
- [ ] AC-9: Frame time and draw calls stay within AC-14 and the vehicle budgets: 10 draws for a parked car, 9 for a parked bus. (Draw calls proven; frame time level with `main` side by side, but the AC-14 frame test needs a CI runner for its verdict: `test-plan.md`.)
- [x] AC-10: One switch (`decals`) takes every maker's mark, bus logo and number plate text off all vehicles.

## Edge cases & error states

- A hero with a helmet, hat or long hair in the low Seal. A long robe on the motorcycle.
- The bus is about 11 m long: turning room, no-drive zones and the camera distance.
- The motorcycle is packed at 75 % of its real size (`models/rig.py`), so that a hero of 1.4 m reaches grips and pegs.

## Out of scope

Bicycles, camels, horses; damage; working fuel; opening bonnets and boots.

## Decided by the owner (2026-12-23)

- **The badges stay.** The repository is public and earlier records kept the vehicles unbranded; the owner was told so and chose the real marks. They are kept apart from the bodywork, so AC-10 can take them off again.
- **Many colours.** 58 paint sets over the five models, plus four taxi colours.
