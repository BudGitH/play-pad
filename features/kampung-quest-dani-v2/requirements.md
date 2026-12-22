# Feature: Kampung Quest, Dani v2 in the game (pilot)

**Status:** PILOT SHIPPED behind `?dani=new` (PLAY-024), waiting for the owner's verdict
**Owner:** @BudGitH
**Created:** 2026-12-22
**Feature tier:** Standard

## What & why

- **What:** the approved Blender Dani (`features/kampung-quest-cast-remodel/`, pass 11) becomes a light, smoothly bending game character on the skeleton the game already has.
- **Why:** today's Dani is 15 rigid parts, so joints look like a jointed toy and the feet cannot roll. The owner wants every character at the quality of the reference sheet. Dani is the only character in this pilot; the recipe is applied to the others after the owner approves it.

## Business requirements & success metrics

- **Business outcome:** the owner can play as Dani v2 on a phone and decide whether to roll the look out.
- **Must-have rules:** behind a switch, today's Dani stays the default until the owner approves; no other character changes; hair stays a separate, swappable piece (owner, 2026-12-22); the default is his short black hair and "Bald" becomes a choice.

## Design routing

- UI surface? **yes** (one new haircut tile) · Reuse-only? **yes** · **Path: lite**. The look itself is governed by the reference sheet and the approved pass 11 stills.

## Acceptance criteria

- [x] AC-1: the body mesh with its face, without hair, is at most 6,500 triangles; with the default hair at most 8,000. One texture, at most 1024 x 1024.
- [x] AC-2: beside the Blender model in front, side, 3/4 and back views at the same scale, the outline differs by at most 2 % of the Blender silhouette area per view.
- [x] AC-3: the base head is bald. No hair is in the mesh or the texture.
- [x] AC-4: elbows, knees, shoulders, hips, neck and ankles bend with blended weights (at most 4 bones per vertex, weights sum to 1) with no gap or tear in any of the game's poses.
- [x] AC-5: he has two ankle joints. In walk, the planted foot stays flat, then rolls off the toe; it does not sink more than 1 cm into the ground or slide visibly.
- [ ] AC-6: idle, walk, run and jump are tuned for the new body; every other pose in `F.POSE_NAMES` is checked by picture. Hands and forehead reach their contact points in the prayer poses, and he sits on seats within the seating probe's limit (2 cm).
- [x] AC-7: every expression in `F.EXPRESSIONS` plus the blink shows on the new face.
- [x] AC-8: the default short hair, every other boys' haircut and the hats fit the new head: nothing floats, no scalp shows through.
- [x] AC-9: the wardrobe offers "Bald" for Dani, and the choice survives a reload.
- [ ] AC-10: the figure costs no more draw calls than today's Dani, and frame time in the same scene is no worse than 5 % above today's.
- [x] AC-11: with the switch off, today's Dani and all existing specs are unchanged.

## Edge cases

- A tailor outfit, ihram or other full costume is built for the old body: in the pilot he falls back to today's body for those looks, rather than showing a broken mix.
- Switching between Dani v2 and another hero, and back, leaves no part of the other body behind.

## Out of scope

- Every other character, refitting the tailor outfits, moving fingers, and turning the switch on by default.

## Where the open criteria stand (2026-12-22)

- **AC-6, partly met.** Feet, floor poses, sujud (forehead on the floor), every seat type and both beds are measured. How close the hands come to the face, ears and knees in the wudu and prayer poses was only judged by eye: his arms are short for his head, so some wudu gestures stop short.
- **AC-10, partly met.** 99 draw calls against 100 for the old Dani in the same view, about 3,200 more triangles. Frame time was only read on a software renderer (no phone here), where the two were level; the owner's phone is the real test.
