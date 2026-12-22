# Character recipe: from a reference sheet to a playable character

How Dani v2 was made (2026-12-21 to 2026-12-22), written so the next character (the boy, the girl, the NPCs) can repeat it. House rules: [`MODELING.md`](MODELING.md). This page is the order of work and the traps; the detail is in the linked records.

## The short version

| Step                    | Result                                                        | Done when                                                                   | Record                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Reference page       | front, side, back, 3/4 at one scale                           | the owner has seen it                                                       | [`reference/`](../../kampung-quest-cast-remodel/reference/)                                                                                |
| 2. Image planes         | views aligned in Blender, front is the authority              | the alignment renders are inspected and conflicts are written down          | [`reference.md`](../../kampung-quest-cast-remodel/models/reference.md)                                                                     |
| 3. High-detail model    | traced from the planes, not freehand                          | outline error measured, close-ups looked at, **owner approves a turntable** | [`dani_model.py`](../../kampung-quest-cast-remodel/models/dani_model.py), [`passes.md`](../../kampung-quest-cast-remodel/models/passes.md) |
| 4. Light game mesh      | at most 6,500 triangles, one 1024 texture, measured joints    | outline within 2 % of step 3 in four views                                  | [`dani_game.py`](../../kampung-quest-dani-v2/models/dani_game.py), [`passes.md`](../../kampung-quest-dani-v2/models/passes.md)             |
| 5. Weights and packing  | one JS data file                                              | at most 4 bones per vertex, weights sum to 255                              | [`pack.py`](../../kampung-quest-dani-v2/tools/pack.py)                                                                                     |
| 6. Rig                  | skinned mesh on the game's own joints, plus ankles            | every pose looked at, no tears, soles on the ground                         | [`dani-body.js`](../../../games/kampung-quest/js/figures/dani-body.js)                                                                     |
| 7. Head and face        | bald head; hair and hats refitted; expressions on the texture | every haircut, hat and face looked at                                       | [`dani-look.js`](../../../games/kampung-quest/js/figures/dani-look.js)                                                                     |
| 8. Contact              | seats, beds, floor poses                                      | the seating spec passes with the new body in its list                       | [`kampung-quest-seating.spec.mjs`](../../../tests/kampung-quest-seating.spec.mjs)                                                          |
| 9. Ship behind a switch | `?dani=new`, off by default                                   | specs green, the owner tries it on a phone                                  | [`qa-report.md`](../../kampung-quest-dani-v2/qa-report.md)                                                                                 |

## What worked, and what did not

- **Tracing beat sculpting by eye.** Nine freehand passes (spheres, skin modifier, metaballs) were rejected. Tracing 5 mm slices from aligned planes gave a recognisable Dani on the first pass.
- **Numbers do not prove it looks right.** Outline error was already low with claw-like toes, webbed ears and spiky fingers. Look at close-ups of hands, feet, ears and mouth before calling a pass done, and check a modelling agent's claims against the picture.
- **Ask for approval on the cheap thing first:** clay, then the turntable, then the game mesh. The turntable is separate stills stitched with ffmpeg.
- **Dry-run locally** with the same Blender version as a Python module (about 20 s a build), then confirm once on the worker.

## Modelling traps

- Join hands after the last voxel remesh; blobs plus remesh give spikes.
- Mark bad reference rows (ears, a hand across the back) as missing and bridge them; never clip a profile hard.
- Cut cloth edges along a smooth field, not per face.
- Light mesh: cast rings from outside inwards, keep the same column angles down a limb, model ears as closed shells pushed slightly into the head.
- Leave ears out of the occlusion bake and paint their contact shadow.

## Game traps

- **Reuse the game's joints.** All 27 procedural poses then work at once. Only the ankles are new, and they are what let a foot plant and roll.
- **Store the mesh in T-pose** and turn the arms down in the bone inverses; rest the arms slightly out (`SPLAY`), or the hands brush the shorts.
- **One skinned mesh hides the body from code that measures parts.** Seats, beds and the duvet need an undrawn slice per joint (`userData.measureOnly`), feet included.
- **Short legs and a big head break shared poses.** Give the body its own numbers in `F.daniDims` (`cross`, `brow`, `armOut`, `ankles`) instead of editing the pose for everybody.
- **Hair is never part of the body.** Existing hair and hats are moved by direction from the old skull to the new one; raise the front hairline for a taller forehead, and split the crown fan or it comes to a point.
- **three.js r147:** preload the target of `boneTransform` with the rest position; `flipY = false` for glTF texture coordinates.

## Commands

Run from the repo root, with `node tools/serve.mjs 5611` running and `PW_CHROMIUM_PATH` set where the browser is pre-installed.

```bash
python3 features/kampung-quest-dani-v2/tools/pack.py
node features/kampung-quest-dani-v2/tools/shots.mjs out.png poses 0.9 300
node features/kampung-quest-dani-v2/tools/shots.mjs out.png faces 0.25 330
node features/kampung-quest-dani-v2/tools/shots.mjs out.png hair 0.7 330
node features/kampung-quest-dani-v2/tools/contact.mjs
```

`pack.py` rebuilds the data file, `shots.mjs` draws the sheets to look at, `contact.mjs` prints how far each body part is from the ground in every pose (mm).

## For the next character

1. Follow the table from step 1. Same proportions as Dani: start from his scripts. Different proportions (adults, hijab, robe): a new trace, and their garments need their own fit.
2. `dani-body.js`, `dani-look.js` and the tools are written for Dani by name. Generalise them when the second character arrives, not before.
3. Compare speed with `main` by running both versions in turn, in pairs. Single runs on a shared machine differ by 20 %.

## Still open on Dani

Hands stop short in some wudu poses, the shorts puff when a leg lifts high, tailor outfits, extras and ihram still use the old body, and frame rate on a real phone is not measured.

## Many people from one kit (PLAY-028)

For a group in the same style, do not model each person: trace all of them, cut one body and one wardrobe, and bend it to each outline. The steps, tools and where to add a person or garment are in `features/kampung-quest-villagers/models/README.md`. Traps: check feature rows (eyes, mouth) as well as the outline; hide skin under cloth with a margin and look from behind; measure seats on the drawn mesh, without loose cloth.
