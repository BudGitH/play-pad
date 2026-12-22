# Test plan: Dani v2 in the game (pilot)

| Criterion  | How it is proven                                                                                      |
| ---------- | ----------------------------------------------------------------------------------------------------- |
| AC-1, AC-3 | Unit check on the generated data: triangle count, index range, texture size; picture of the bald head |
| AC-2       | Ortho silhouette difference, light mesh against Blender pass 11, four views                           |
| AC-4       | Weight check (count, sum) in the unit test; bend strip for each joint; every pose rendered            |
| AC-5       | Foot height and slide sampled through the walk cycle in the browser                                   |
| AC-6       | Pose sheet by eye; the seating probe; hand / forehead contact distances in the prayer poses           |
| AC-7       | One picture per expression                                                                            |
| AC-8       | Every haircut and hat on the new head, front, side and back                                           |
| AC-9       | Wardrobe browser test: pick Bald, reload, still bald                                                  |
| AC-10      | Draw calls and frame time, old against new, same scene and device profile                             |
| AC-11      | Existing Kampung Quest figure, wardrobe, seating and hero specs with the switch off                   |

The browser spec is `tests/kampung-quest-dani-v2.spec.mjs` (leg `kq-play4`); seats and beds are the `dani_v2` body in `tests/kampung-quest-seating.spec.mjs`. `tools/contact.mjs` prints the ground contact of every pose, `tools/shots.mjs` draws the pose, face and hair sheets.
