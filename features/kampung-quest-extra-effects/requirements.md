# Feature: Kampung Quest extra effects (PLAY-047)

**Status:** DONE (switched on by the owner on 2026-12-31)
**Owner:** @BudGitH
**Ticket:** PLAY-047
**Created:** 2026-12-31
**Feature tier:** Standard

## What & why

- **What:** on High picture quality the game can draw live contact shading, sunlit haze with sunbeams, a glow around bright things (bloom) and a colour grade that follows the time of day. How strong each is, where and when, and whether they are on at all, is one data file for the owner: `games/kampung-quest/js/data/effects-looks.js`.
- **Why:** the owner wants more realism, compared the effects on seven real game frames and chose the settings below. They also want to change the look later without rebuilding anything (2026-12-31).

## Business requirements & success metrics

- **Business outcome:** the town looks clearly more real for players whose device can show it, and the owner can re-tune or switch off the look by changing numbers in one file.
- **Success metric:** with the effects on, the seven scenes look like the ones the owner chose; with them off, pictures and frame work are those of `main`.
- **Must-have rules:** the look is the same for every player and nobody can change it in the game (owner, 2026-12-31; a menu may come later). Shipped switched off until the owner has tried it on a real laptop and iPad. Never on Low or Medium. It steps back before the picture quality does when the game runs slowly on Auto.

## Target personas & success bar

- **Personas served:** the child who plays on a laptop or tablet; the owner who tunes the look.
- **Baseline (hard gate):** play stays readable with the effects on (faces, signs, markers); the owner can turn them on and change one place at one hour in the data file.
- **Value (hard gate):** the picture with them is preferred to the one without.
- **High satisfaction (scored):** the evening light is worth stopping for.

## Design routing

- UI surface? **no** (nothing to see or press; only the picture changes) · Tier Standard → **Path: none**
- **Crosses FE/BE seam?** no

## Design review

- n/a, no UI surface. The look itself was chosen by the owner on real frames.

## Behaviour

- Shipped with `enabled: false`; the owner had it set to `true` on 2026-12-31, so everyone on High sees the effects. `?fx=1&q=high&autoq=0` in the address shows the effects on one device, however slow; `?fx=0` hides them.
- `enabled: true`: everyone on High sees them. Phones and tablets start on Low, so there a player must choose High first.
- A number changed in `base` or `rows` changes the look at that place and hour for everyone.

## Chosen settings (the owner's, 2026-12-31)

Everywhere unless listed: contact shading 100 (reach 0.7 m), haze 0, bloom 60 starting at 55, brightness 100, contrast 20, warmth 8, colour 100, edge darkening 15.

| Scene the owner judged | haze | bloom | starts at | warmth | other          |
| ---------------------- | ---- | ----- | --------- | ------ | -------------- |
| 07:50 bus stop         | 42   | 60    | 55        | 12     |                |
| 08:00 Gelam Bay        | 18   | 50    | 55        | 8      |                |
| 10:00 bus stop         | 0    | 40    | 65        | 4      |                |
| 17:50 Makkah plaza     | 45   | 90    | 55        | 10     | brightness 108 |
| 18:25 main road        | 55   | 80    | 55        | 14     |                |
| 21:00 bus stop         | 60   | 130   | 35        | 0      | contrast 10    |
| 21:00 hawker centre    | 0    | 60    | 70        | 4      |                |

Two rows copy a neighbour, because the owner judged no frame there: `bay.dusk` = `bay.dawn`, `haramain.night` = `haramain.dusk`. Between these the game blends, by the sun of the region and by where the hero stands. A home has its own quiet row (the 10:00 one): its light does not follow the hour.

## Acceptance criteria

- [x] AC-1: the owner's switch decides for everyone (off as first shipped, on since 2026-12-31); `?fx=1` turns them on, `?fx=0` off, anything else in `fx` is ignored; no menu mentions them.
- [x] AC-2: with the effects off, or on Low or Medium, a frame is drawn exactly as before: straight to the canvas, no extra pass, no extra target.
- [x] AC-3: with every slider at its `off` value the picture is the one of the game without effects, within 3 of 255 on average (fog, skyline haze, lamp pools and Makkah's exposure included).
- [x] AC-4: at each of the seven places and times the settings are the owner's row.
- [x] AC-5: settings move smoothly: no value jumps by more than 5 % of its range in one game minute or 0.5 m of the hero's way (a door is a jump and may be one).
- [x] AC-6: each effect does its part: contact shading only darkens, glow only brightens, haze brightens (what lies behind it may fade by a tenth, as in the look the owner chose).
- [x] AC-7: on Auto, a game that stays slow loses the effects first and a quality tier only after that.
- [x] AC-8: turning the effects on compiles only their own five small shaders, none of the town's; sharpness is held at `sharpness` (1.5) while they are on.
- [x] AC-9: at most 11 extra draw calls a frame.
- [x] AC-10: they work in Makkah, at home, after a resize, and after switching on and off ten times without growing the number of textures.
- [x] AC-11: a browser without WebGL 2 keeps playing as before.
- [x] AC-12: the look is data: changing, adding or removing a row, a place or a part's time in `effects-looks.js` changes the picture with no change to other files; a value outside its slider's range, or a row for a place or part that does not exist, fails `npm run test:kq`.

## Edge cases & error states

- Before the sun has a shadow map (first frame): no haze. The camera inside a wall, at the far plane, or looking at the sky only.
- Context lost and restored; the title screen (no effects there); `?still=1`.

## Out of scope

- A menu for players, sliders in the game, switching it on for everyone. Reflections on the bay, finer cloth and skin, sharper or longer shadows, motion blur.
- Frame rate on real devices: this environment has no graphics card. **Owner check before "on by default":** laptop and iPad at the hawker centre, 50 fps or better.

## Non-functional requirements

- **Accuracy:** settings are pure functions with unit tests. **Risk/Security:** one new address parameter, `fx`, of which only 0 and 1 count; nothing is stored.
- **Compliance:** no personal data. **Quality:** no change to AC-14, to what comes before Start beyond the budget, or to three.js.

## Tech Lead feasibility

- **Verdict:** PROCEED_WITH_NOTES (2026-12-31). Taken up: the pixel cap stays when the effects step back; the depth is kept on phones that smooth edges while drawing; after a lost context the game goes on without them; the spec has its CI leg. Not verifiable here: Safari / iPad behaviour and frame rate.
