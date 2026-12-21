# PLAY-021 test plan

Spec: `tests/kampung-quest-crowd-model.spec.mjs` (browser, measured from the real built geometry, never from the constants that produced it).

| AC  | Test                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | --------------------------------------------------------------------------------- |
| AC1 | head vertices by height: depth vs width at the brow, width at the jaw vs the cranium, z of the chin vs the back; vertex count > the old lathe                                          |
| AC2 | torso vertices: max                                                                                                                                                                    | x   | at the shoulder row vs the waist row, shoulder row within 0.03 m of `D.shoulderY` |
| AC3 | each hat geometry: rim ring vertices vs `crowdHeadRadius(y, a)`; hood: `KQAudit.checkPiece(geo, "crowd", type)` poke / bare / floating; hair shell and beard: nothing inside the skull |
| AC4 | head uv within [0, 1], front vertices spread across u                                                                                                                                  |
| AC5 | sum of the person's part triangles <= 700; the existing draw-call asserts                                                                                                              |
| AC6 | crowd, seating, figures, quality-humanoid, vehicles-all, haramain-outskirts specs                                                                                                      |
| AC7 | `npm run perf:kq` before / after                                                                                                                                                       |

Baseline (before): head 150, torso 72, hips 36, thigh 24 x2, shin 54 x2, upper 30 x2, fore 20 x2, hand 30 x2 = 574 triangles; hats: hair 512, bun 536, tudung 144, cap 76, songkok 64, kopiah 96.
