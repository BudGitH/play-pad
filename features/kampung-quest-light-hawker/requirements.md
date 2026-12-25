# Kampung Quest: a lighter hawker centre (PLAY-044)

**Tier:** Standard. **Date:** 2026-12-25. **Asked by:** the owner: "yes, make the hawker centre lighter".

## Why

The hawker centre is the busiest place of the game. Seven CI runners read its frame about 7 % over the baseline of 2026-12-22 (median `rel` 1.08 low, 1.07 medium; limit 1.20), so that an unlucky runner turned AC-14 red on `main`, and a slow phone has the least room there.

## Acceptance criteria

| #   | Criterion                                                                                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H1  | The throttled frame at the hawker centre needs less time than before, old and new measured in turns; the limit and the baseline of AC-14 stay as they are. |
| H2  | Nothing visible changes: a picture drawn with everything equals the picture of the game, in both regions, four ways, at noon and with long shadows.        |
| H3  | The rest of the game sees no difference: after a frame everything is switched on as before, and who moved unseen is drawn in the new posture.              |
| H4  | People and vehicles are pushed out of walls exactly as before.                                                                                             |

**Personas:** the child on an older phone.

## What was done

- `js/world/sight.js`: can a thing, or the shadow it throws, reach the picture? Errs on the side of yes.
- `js/game/draw-list.js`: around a rendering, neighbours and vehicles for which the answer is no are switched off, and the joints of neighbours who are one mesh.
- `js/world/shadow-cast.js`: cells of the town whose shadow falls outside the picture are left out of the shadow map (low and medium tier).
- `js/game/collide.js`: the hero is pushed out of the few colliders nearby, not of all 2,900 twice.
- `js/world/playground.js`: swings that hang still are not sent to the graphics card again. `js/game/greetings.js`: the HUD is measured seven times a second, not every frame.

**Not done:** drawing the shadow map every other frame. It would save more, but the hero's shadow would lag and jitter while walking.
