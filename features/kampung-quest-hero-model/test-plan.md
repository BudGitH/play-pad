# Test plan: PLAY-020 hero model, round 1

| AC                     | How it is checked                                                         | Where                                                                                          |
| ---------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| AC1 looks better       | before / after contact sheets, owner approval                             | `screens/` (sent to the owner)                                                                 |
| AC2 same rig and poses | clip probe and the seating / mounts / prayer specs                        | `features/kampung-quest-characters/clip-probe.mjs`, `tests/kampung-quest-seating.spec.mjs`     |
| AC3 wardrobe           | wardrobe, humanoid and figures specs                                      | `tests/kampung-quest-quality-wardrobe.spec.mjs`, `-humanoid`, `kampung-quest-figures.spec.mjs` |
| AC4 textures reused    | every hero mesh has colour, uv and normal; the atlas code is untouched    | `tests/kampung-quest-hero-body.spec.mjs`                                                       |
| AC5 real stature       | boy 1.38 m +- 4 cm, both 1.28-1.45 m; relative-scale spec stays green     | `hero-body.spec`, `kampung-quest-quality-scale.spec.mjs`                                       |
| AC6 budget             | <= 8,000 triangles, <= 15 draw calls                                      | `hero-body.spec`                                                                               |
| AC7 file:// safe       | data decodes, indices in range, no fetch or loader in the source          | `hero-body.spec`                                                                               |
| AC9 a real head, wardrobe refitted | skull deeper than wide, jaw narrower than the cranium, chin forward; hat rims touch the skull (-4 mm to +16 mm), no scalp through hair | `hero-body.spec` (AC9) + clay / in-game sheets in `screens/` |
| AC8 nothing else moves | Dani and Iqbal triangle counts unchanged, neighbours not on the hero body | `hero-body.spec`                                                                               |
