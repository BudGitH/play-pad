# PLAY-022 — the NPCs get the real head and shoulders

> Follow-up to PLAY-020 (heroes) and PLAY-021 (crowd). The owner: "Do the same for the NPCs next, except for Dani and Iqbal."
> Tier: Standard. Personas: the 7-year-old who talks to the neighbours, the parent who watches.

## Scope

In: the 16 cast neighbours, the two Haramain guides, the helpers, the world-event actors and the home family (Ibu, Ayah, Adik,
Umm, Abu) — every humanoid built by `humanizeSpec` (`humanoid-npc.js`). Out: Dani and Iqbal (`humanoid-cast.js`, their own chibi
sheet), the two default heroes (PLAY-020), the instanced crowd (PLAY-021).

## Business requirement

The heroes and the crowd now read as people; the neighbours the child actually talks to still have the toy egg for a head and
a round tube for shoulders, so they look the least finished of the three. They must match the heroes: the same skull (jaw, chin,
nose, ears) and the same shoulders, on the adult and the kid body, with every hat, hair style, hood and beard fitted to it.

## Approach (decision, see `docs/DECISIONS.md`)

Reuse the baked hero data, no new Blender asset: the head is `F.heroHead` (already in head units, so it serves any scale), the torso
uses the hero silhouette rows remapped to the NPC's own shoulder line (`heroShape`, as for the crowd), and the baked arms, legs,
shoes and hands are scaled to the NPC's own lengths and thickness (adult and kid). Beards and hair ride `F.heroHeadRadius`.

## Acceptance criteria

| #   | Criterion                                                                                                                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 | Every NPC head is the skull: deeper than wide, a jaw narrower than the cranium, a chin forward, a nose and two ears (a hooded head has no scalp or ears).                                                                                                     |
| AC2 | The torso has shoulders: width at the shoulder row >= 1.15x the waist, the arm pivots on the shoulder line, for adult men, women, elders and kids.                                                                                                            |
| AC3 | Hair, hoods, caps, songkok, kopiah, glasses and beards sit on the skull: the figures audit reports poke / bare / floating = 0 for every NPC; no beard tongue.                                                                                                 |
| AC4 | The adult face print (eyes, brows, glasses, wrinkles, mouth) still lines up on the head: the eye line stays at the toy head's height.                                                                                                                         |
| AC5 | Real scale holds: man ~1.70 m, woman ~1.58 m, kids ~1.33 m (quality-scale spec, +/- 10 %); every pose, seat and bed fits (seating probe).                                                                                                                     |
| AC6 | Nothing else moves: Dani, Iqbal, the heroes and the crowd are unchanged; dresses, robes, skirts and the ihram still cover the new limbs.                                                                                                                      |
| AC7 | Budget: a neighbour is <= 8,100 triangles (the hero budget; measured before: heaviest 7,126, typical 5.5-7k; after: 6.4-8.0k, about +1,000 from the 1,574-triangle skull and baked limbs) with no new draw call; the 4x-throttle frame probe is within noise. |

## Out of scope

Dani / Iqbal; new faces; a separate Blender adult body (the baked kid parts are scaled instead); changing clothes.
