# Test plan: Kampung Quest extra effects (PLAY-047)

Unit: `tests/kampung-quest/effects-mood.test.mjs`. Browser: `tests/kampung-quest-extra-effects.spec.mjs`.

| AC    | Test                                                                                                     |
| ----- | -------------------------------------------------------------------------------------------------------- |
| AC-1  | browser: "as shipped they are off"; `?fx=1`, `?fx=0`, `?fx=yes`                                          |
| AC-2  | browser: off and on Medium: no target, the calls of a plain drawing, the very same pixels                |
| AC-3  | browser: neutral sliders against the game at the street by night, at dawn towards the sun, and in Makkah |
| AC-4  | unit: the owner's seven rows; browser: the rows in use at the hawker centre, the bay and Makkah          |
| AC-5  | unit: every minute of a day in every place, and the way into the bay and the hawker centre               |
| AC-6  | browser: one effect at a time, compared pixel by pixel                                                   |
| AC-7  | browser: the game's own monitor on this slow machine                                                     |
| AC-8  | browser: number of shader programs before and after; size of the picture at a device ratio of 2          |
| AC-9  | browser: draw calls of the same frame                                                                    |
| AC-10 | browser: Makkah, a home, a resize, ten times on and off                                                  |
| AC-11 | browser: WebGL 2 taken away                                                                              |
| AC-12 | unit: ranges and names of all rows; a changed, a new and a removed row                                   |

Not testable here: frame rate on a real graphics card (owner check, see requirements).
