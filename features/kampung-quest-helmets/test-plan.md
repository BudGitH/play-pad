# PLAY-031 test plan

| AC   | How it is checked                                                                                                                                             |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 | `helmets.test.mjs` (every suit x colour x hero, No hat, other clothes, saves); `kampung-quest-helmets.spec.mjs` (tiles, save and reload)                      |
| AC-2 | `kampung-quest-helmets.spec.mjs` (shape, broken corners, triangles, the heaviest look); `kampung-quest-hero-kit.spec.mjs` (suits: size, budget, floor)        |
| AC-3 | `kampung-quest-helmets.spec.mjs`: rays from 29 sides x 11 heights at the boy and at four of the girl's styles. The open helmets are the control. Dani: by eye |
| AC-4 | `kampung-quest-helmets.spec.mjs`: measured before, during and after ruku, sujud, julus, lying down and a scooter ride                                         |
| AC-5 | `helmets.test.mjs`, `kampung-quest-helmets.spec.mjs`                                                                                                          |

Rules that changed and their older tests: `wardrobe.test.mjs`, `wardrobe-looks.test.mjs`, `wardrobe-more.test.mjs` now allow a helmet (only) over a hijab, and expect the suit's own helmet.

By eye: `tools/shoot-game.mjs` (standing, car, scooter, bicycle in the real game) and `../kampung-quest-wardrobe-variety/tools/shoot.mjs` (every posture); results in `screens/`.
