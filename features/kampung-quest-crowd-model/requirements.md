# PLAY-021 — the crowd gets the real head and shoulders

> Follow-up to PLAY-020 (`features/kampung-quest-hero-model/`). The owner: "Focus on the crowd next."
> Tier: Standard. Personas: the 7-year-old who walks the streets and the Haramain, the parent who watches.

## Business requirement

The two heroes now have shoulders and a head that read as a person; the 100-300 extras around them still have an
8-sided lathe for a head and a round tube for a torso, so they look like a different, older game next to the heroes.
The crowd must read as the same people, at crowd cost: the same skull and the same shoulders, without a single new
draw call or a heavier frame.

## Approach (decision, see `docs/DECISIONS.md`)

The crowd is instanced (one `InstancedMesh` per part type, white parts tinted per instance, a 4-cell face atlas),
about 570 triangles a person. A Blender-baked mesh would have to be decimated to that and re-wired to the instance
tint, the face atlas and every hat. The shape already exists as data: the skull table `HeroBodyData.headR` (exported
from the Blender model) and the torso silhouette `TORSO_HERO`. The crowd parts are built from those at crowd detail
(a loft through the table), so there is ONE source of truth for the shape and no second bake to keep in step.

## Acceptance criteria

| #   | Criterion                                                                                                                                                                                                                                                   | How it is proved                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| AC1 | The crowd head is a skull: deeper front-to-back than wide, a jaw narrower than the cranium, a chin that sits forward, a nose and two ears.                                                                                                                  | Spec: measure `F.crowdGeometries().head`                                                  |
| AC2 | The crowd torso has shoulders: the width at the shoulder row is at least 1.15x the waist, and the arm pivots sit on the shoulder line.                                                                                                                      | Spec: torso geometry                                                                      |
| AC3 | Hats and hair sit on the head: for every crowd hat (cap, songkok, kopiah) the rim stands within -4 mm .. +16 mm of the skull; hair shell and beard ride the skull; the hood leaves no skull showing and nothing pokes through.                              | Spec: per-hat gap; the figures audit for `crowd` pieces                                   |
| AC4 | The crowd face atlas still works: every head vertex has a uv inside the atlas cell, the face fills the front, the back is the white skin corner.                                                                                                            | Spec: uv bounds                                                                           |
| AC5 | Budget: a crowd person (hips, 2 thigh, 2 shin, torso, head, 2 arm, 2 forearm, 2 hand) stays <= 700 triangles (it was 574); draw calls and instance counts do not change.                                                                                    | Spec: tri sum; the existing crowd / vehicles-all / outskirts draw-call asserts stay green |
| AC6 | Nothing else moves: kid scaling, pilgrim dress, poses, seating, hats not in the list (ghutra, wrap, turban; the doppi is refitted with the close hats and now sits closer, 23-30 mm off the skull instead of about 32) and the cast / heroes are unchanged. | The crowd, seating, figures, quality-humanoid specs stay green                            |
| AC7 | The crowd is not slower: the 4x-throttled frame probe (`perf:kq`) is within noise of before.                                                                                                                                                                | `npm run perf:kq`                                                                         |

## Out of scope (next rounds)

Dani / Iqbal (same table, `F.heroFitHead` is the template), the 16 cast neighbours, crowd arms, legs and hands
(still tapered capsules), the ghutra / wrap / turban / doppi hats (the pilgrim set, checked by eye only), a baked
low-poly LOD mesh from Blender.
