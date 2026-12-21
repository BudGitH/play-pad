# Kampung Quest — hero model redesign (PLAY-020, round 1: the player)

> Tier: Standard. Owner request (2026-12-21): "Use Blender to redesign character models, now it looks terrible. Focus on the player first, then later the NPCs. Textures reuse for now."

## Scope of this round

- **In:** the default player heroes, the Boy ("Adam") and the Girl ("Aina"). They share one kid body, so one new body covers both: torso, pelvis, legs, shoes, arms, hands, and new hero proportions.
- **Out (next rounds):** Dani and Iqbal (owner-sheet chibi build), the 16 cast neighbours, the instanced crowd, the head shape (hair, hats and hoods are fitted to it).
- **Textures:** reused as they are (the `htorso` print wrap, the `hface` print, palette swatches). No new atlas.

## Business requirement

The hero is on screen every second of the game; a stiff, stilt-legged mannequin undersells the whole world. The hero should read as a friendly, sturdy, well-proportioned child at the game's camera distance (pitch 0.88, 4.7 m) and in close-ups (wardrobe, prayer, mount, vehicle).

## Target personas

Aisyah (7, plays on an iPad), Dad (plays with the child, judges polish), the owner (judges "does it look good").

## Acceptance criteria

- AC1 **Looks better, judged side by side.** A before/after contact sheet (front, 3/4, side, back, plus the in-game camera) shows rounder proportions (larger head share, shorter legs, softer limbs, real shoes and hands). The owner approves it.
- AC2 **Same rig, same poses.** Every pose in `poses.js`, `prayer-poses.js`, `ride-poses.js` plays unchanged; the clip probe (`features/kampung-quest-characters/clip-probe.mjs`) stays at its limits for the hero.
- AC3 **Wardrobe still works.** Every outfit and colour (boy and girl) still dresses the new body: sleeves, trousers, shorts, robe and skirt sit around it with no poke-through; ihram still fits.
- AC4 **Textures reused.** The torso print (vest, jacket, prints), the face print and the palette swatches work on the new meshes with no change to the atlas code.
- AC5 **Fits the world.** Hero height matches the real-metre scale of PLAY-018 (the boy 1.38 m, within 4 cm; the girl a little shorter in a hijab); seats, beds, mounts and vehicles still fit him (`F.SeatFit`, seating spec, ride-fit); the hero never floats or sinks (grounding).
- AC6 **Budget.** Whole hero <= 8,000 triangles and <= 15 draw calls; the low-tier world budget (< 400 calls) is unchanged.
- AC7 **file:// safe.** The body ships as a classic script of base64 typed arrays (no fetch, no loader).
- AC8 **Nothing else moves.** Neighbours, Dani, Iqbal and the crowd render exactly as before.
- AC9 **A real head (owner request, mid-round).** The heroes' head is a skull with jaw, chin, brow, cheeks, nose and ears (not the toy egg); the face print still lines up; hair, caps, songkok, kopiah, kufi, sun hat and the hijab hood are refitted to it (no floating hats, no scalp through hair); budget and stature unchanged.

## Out of scope / follow-ups

Dani / Iqbal, cast neighbours (adult + kid + elder bodies), crowd LOD from the same meshes, normal-mapped or painted textures.
