# Feature: Kampung Quest, Dani v2 for everyone

**Status:** BUILT
**Owner:** @BudGitH
**Ticket:** PLAY-027
**Created:** 2026-12-22
**Feature tier:** Standard

## What & why

- **What:** the Blender Dani (PLAY-024) is now the only Dani and the hero a new game starts with. He gets real ankles, a new run, his own bicycle fit and every outfit cut for his body. Iqbal is removed. The wardrobe works on a phone.
- **Why:** the owner tried the pilot on a phone and reported it: "feet are as if they have no ankles", the running legs look wrong, Iqbal is too similar to Dani, the cycling needs updating, and in the wardrobe the camera is blocked and the list does not scroll.

## Business requirements & success metrics

- **Business outcome:** a player on a phone starts as Dani, can dress him, run and cycle, and nothing looks broken.
- **Must-have rules:** old saves open (an Iqbal save becomes Dani, clothes kept); boy and girl stay; every outfit suits the hero who wears it.

## Target personas & success bar

- **Personas served:** Maya ("Commuter Casual", phone) and Priya & kid ("Sofa Co-op").
- **Baseline (hard gate):** start the game as Dani, change clothes on a phone, save.
- **Value (hard gate):** he looks like one well-made character in every outfit and when he moves.

## Design routing

- UI surface? **yes** (the wardrobe sheet's phone layout) · Reuse-only? **yes** · **Path: lite**. Checked against `DESIGN-SYSTEM.md`: same buttons, chips and tiles, 48 px targets kept. The look follows the owner's reference sheet (`features/kampung-quest-cast-remodel/reference/`).

## Acceptance criteria

- [x] AC-1: Dani's leg has an ankle: standing, it is at most 0.72 of the calf's width (it was 0.81) and at most half of the foot's.
- [x] AC-2: in the run the knee folds behind him, the leg in front is never straight, and no foot sinks more than 2.5 cm into the ground.
- [x] AC-3: there are three heroes (Dani, boy, girl). Dani is first and pre-selected in a new game. No `?dani=` switch. A save with Iqbal opens as Dani with the same clothes.
- [x] AC-4: every outfit, the ihram and every extra is worn on Dani's own body; the boy's and girl's necklines, hats and hair fit without gaps or cut-off hair.
- [x] AC-5: Dani's own vest and shorts are an outfit in his wardrobe; an old save of him in the default clothes still shows them.
- [x] AC-6: on a bicycle Dani sits on the saddle, holds the grips, and his feet follow the pedals all the way round with working ankles; the bicycle is his size.
- [x] AC-7: on a phone (portrait and landscape) the wardrobe shows the whole hero beside or above the sheet, the tiles scroll, a tap does not lose the place, and Save and Cancel are always on screen. The camera is not blocked in the shop or at home.

## Edge cases & error states

- Switching Dani, boy, girl and back leaves no part of another body behind, and the bicycle returns to full size for another rider.
- A save with an unknown hero still falls back to the boy (unchanged); only `iqbal` is mapped.

## Out of scope

- New bodies for the boy, the girl and the neighbours. The boy's and girl's cycling fit: they sit a little above the saddle and their feet do not reach the pedals, exactly as before this change.

## Non-functional requirements

- **Risk/Security:** the save is untrusted: the hero id goes through a fixed list.
- **Quality:** no more draw calls than before for Dani.

## Tech Lead feasibility

- **Verdict:** PROCEED. Same rig and joints as the pilot, so poses, seats and props keep working.
