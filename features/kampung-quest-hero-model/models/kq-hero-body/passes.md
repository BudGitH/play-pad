# kq-hero-body: passes

| Pass                                                   | Jobs         | What changed                                                                                                                      | Judged                                     |
| ------------------------------------------------------ | ------------ | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| p1 blockout                                            | 2 (1 fix-up) | Real-scale lofted kid body (torso, legs, shoes, arms, hands); first runs left the source parts visible                            | Reads as a child; stacked legs fixed       |
| p2                                                     | 1 (fix-up 2) | Thinner thighs, no knee ledge, waist taper                                                                                        | Better; limit reached                      |
| p3 (owner: "more humanoid, shoulders look terrible")   | 1            | Shoulder yoke that slopes into the neck, deltoid cap flush with it, head 1.1 to 0.95, legs 0.14/0.15 to 0.165/0.17, slimmer limbs | Shoulders and proportions read as a person |
| p4 (owner: "match the asset sizing")                   | 1            | Scale 1.66 so the boy measures 1.378 m in game (PLAY-018: hero 1.38 m, kids 1.34 m), collar rings hug the neck, shoe 12 segments  | In budget (7,484 / 7,962 tris)             |
| p5                                                     | 1            | Fingers 5 segments (girl was 18 tris over 8,000)                                                                                  | Body final                                 |
| p6 (owner: "make it an actual head, wardrobe follows") | 2 (1 failed) | Head part: 12-ring skull loft (jaw, chin, brow, cheeks), nose, two ears + inner shell, radius table `headR` for the wardrobe fit  | Reads as a head; chin too pointed          |
| p7                                                     | 1            | Rounder chin, upright forehead, nose / ear zones split (hooded heads keep the nose only)                                          | Better; nose too long                      |
| p8, p9                                                 | 2            | Fuller crown (matches the hats' dome), smaller nose                                                                               | Final head                                 |

Two jobs failed on the worker (gen.py bookkeeping, see jobs.jsonl); no model time was lost.
Open: the V-neck of the shared torso print has a jagged edge at this size (texture resolution). The worker's `gen.py` differs from the repo copy only in the helper `put` of `assemble` (clay views), not in any data.
