<!-- create-blender-model brain v2 -->

# Modelling house style (Kampung Quest characters)

## Defaults

- tier: high # the body is baked into a JS data file, not a GLB; budget is triangles, not textures
- look: smooth # soft rounded cartoon kids with a satin finish, like the existing cast
- units: figure units (1 u = about 1.55 m), authored in Blender with game axes mapped (x = left, y = up, z = forward)
- export: JS data file (`js/figures/hero-body-data.js`), classic script, no fetch, no GLTFLoader (works under file://)
- target: Kampung Quest (three.js r147, classic scripts under window.KQ, parts on a JS rig)
- draft renderer: workbench
- draft camera: front, 3/4, side, back at elevation 8
- studio: bright
- naming: <name>\_model.py, objects in PascalCase

## Limits

- fix-up jobs per pass: 2
- triangle budget: hero body (without head and hair) <= 5,000 tris; whole hero <= 8,000

## Use

- default use: interactive # parts are posed by the JS rig; each part keeps its pivot origin

## Project rules that shape the model (from games/kampung-quest/CLAUDE.md)

- Textures are reused: torso print wraps on atlas region `htorso` (u = angle round, front at 0.5, v = height), the face is the planar `hface` print on the head, every other part is a flat colour from a palette swatch.
- Part origins are the rig joints: hips, torso (waist), head (neck top), arm (shoulder), fore (elbow), hand (wrist), leg (hip), knee.
- Garments (skirt bell, robe, shorts leg, sleeves) stay procedural in JS and sit around the body, so limb radii must stay inside the envelope they assume.
- Hair, hats and hoods are fitted to the head lathe (`F.humanHeadRadius`): do not change the head silhouette above the jaw.

## House rule: every model has a reference page (owner, 2026-12-21)

- **No model starts without a reference page.** If the owner gives a reference, use it. If not, make one first: a sheet (front, side, back, 3/4 at the same scale, plus the key details, palette and proportions) in `features/<model>/reference/`, shown to the owner before modelling.
- **Image-plane setup is mandatory** (the owner's procedure, `features/kampung-quest-cast-remodel/`): views as image Empties in `REFERENCE_IMAGES` (front X-Z, side Y-Z, back X-Z; ground z = 0, centreline x = 0, facing -y), aligned on head top, head centre, shoulders, waist, knees and foot line; front is the authority; other views get one uniform scale only, never an independent stretch. Headless workers render textured copies from `REFERENCE_PREVIEW` for the check; neither collection ever renders in finals. Originals are never edited.
- **Inspect the alignment renders (front / side / back orthographic) before modelling.** If views conflict by more than ~2 %, stop and report; never guess.
- **Model against the planes and compare in orthographic views only.** Each major stage gets ortho renders with the plane behind, model-only renders, and a measured silhouette error per view.
- **Style reference for the whole cast:** the owner's Dani / Iqbal sheet (`features/kampung-quest-cast-remodel/reference/dani-iqbal-sheet-v2.png`) and the traced Dani v2 build (`models/dani_model.py`) are the house look for every NPC and playable character: soft, rounded, big expressive eyes, clean solid colours, the same build quality.
