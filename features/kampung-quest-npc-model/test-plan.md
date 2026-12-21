# PLAY-022 test plan

Spec `tests/kampung-quest-npc-model.spec.mjs` builds every NPC rig from the real cast and measures the built geometry (never the constants).

| AC  | Test                                                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 | for every NPC with a visible head: head depth / width at the brow, jaw vs brow width, a chin forward, nose and ear vertices (not for hooded heads: no ears) |
| AC2 | torso width at the shoulder row vs the waist (>= 1.15x) for a man, a woman, an elder and a kid; arm pivot height == shoulder row                            |
| AC3 | `KQAudit.checkPiece` over every NPC head piece: poke / bare <= 4, floating 0; beard vertices outside the skull (head-axis ray)                              |
| AC4 | the head part's face uvs stay in the atlas cell and the eye line (the atlas face) is at the same height as the toy head's                                   |
| AC5 | existing `kampung-quest-quality-scale`, `-seating`, `-humanoid`, `-grounding`, `-wardrobe` specs stay green                                                 |
| AC6 | Dani / Iqbal head and torso geometry vertex counts equal the pre-change counts; the hero and the crowd specs stay green                                     |
| AC7 | triangle counts per NPC in the spec (<= 8100); `perf:kq` compared with the base commit                                                                      |
