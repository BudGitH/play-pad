# Feature: Kampung Quest, ten new villagers

**Status:** built; likeness and Bakri's vest accepted by the owner, the boy's new ihram waits for a look (PLAY-028)
**Owner:** @BudGitH
**Created:** 2026-12-22
**Feature tier:** Standard

## What & why

- **What:** ten people modelled from the owner's reference sheet, each with 3 to 5 complete looks (41 in all), living in the kampung and, the Muslim ones, in Makkah and Madinah.
- **Why:** the owner wants the town filled with characters at the quality of Dani v2 (whom the owner calls Iqbal), with real variety in hair, clothes and character.

## Must-have rules (owner)

- Same route as Dani v2: traced reference, Blender body, one skinned light mesh on the game's own skeleton.
- Dani (Iqbal) keeps his model and look; the owner later asked for two pose fixes on him as well (prayer hands, seat in the car). The boy and girl heroes were out of scope at first; the owner added them, and every older NPC, on 2026-12-22 (second round, below).
- Animations, walking, interactions and rigging are tested; a film shows how the models are made and how they compare with Dani.

## The ten

| Id     | Name      | Height | Who                                | Looks                             | Makkah / Madinah |
| ------ | --------- | ------ | ---------------------------------- | --------------------------------- | ---------------- |
| ling   | Ling      | 1.22 m | girl, round glasses, plaits        | kurung, school, overall, festive  | no               |
| samad  | Pak Samad | 1.50 m | cheerful elder                     | jacket, batik, serban, haram      | yes              |
| adi    | Adi       | 1.25 m | boy, spiky fringe                  | kite, jersey, melayu, cap, haram  | yes              |
| tokwan | Tok Wan   | 1.46 m | quiet elder                        | baju, garden, songkok, haram      | yes              |
| veer   | Veer      | 1.32 m | Sikh boy, topknot or patka         | blue, patka, kurta                | no               |
| faiz   | Faiz      | 1.25 m | bookish boy, big glasses           | argyle, science, melayu, haram    | yes              |
| suri   | Suri      | 1.12 m | little girl, flower clip or tudung | flower, raya, play, tudung, haram | yes              |
| hadi   | Hadi      | 1.20 m | neat, side parting                 | raglan, batik, jacket, haram      | yes              |
| bakri  | Bakri     | 1.25 m | big and gentle, curly hair         | vest, tank, melayu, haram         | yes              |
| zaki   | Zaki      | 1.15 m | youngest boy, red kopiah           | red, green, mengaji, haram        | yes              |

Ling and Veer are not Muslim, so they live only in the kampung: non-Muslims do not enter Makkah.

## Names, prints and the reference

The sheet closely resembles the cast of an existing animated series. The builds, hair and garment types follow the sheet; the names, shirt prints and badges are our own, and the sheet is not in this public repository (only traced outlines in `models/traces.json` and our own renders). The owner looked at the likeness and accepted it (2026-12-22).

## Acceptance criteria

- [x] AC-1: ten people, each fitted to the front and side outlines of the sheet with one uniform scale; measured overlap is recorded in `test-plan.md`.
- [x] AC-2: every person has at least three looks that differ in clothes, and in hair or headwear; no two of the 41 looks are the same.
- [x] AC-3: every look is one skinned mesh (one draw call, plus one for its shadow), at most 8,100 triangles, at most 4 bones a vertex.
- [x] AC-4: each has an own face with the game's expressions, own lines when talked to, and a voice.
- [x] AC-5: in the kampung they keep a daily routine (walk, play, eat, sit, pray); in the holy cities they stroll and stand in the open. They never pass through walls, each other or the hero.
- [x] AC-6: every pose of the game works on them: nothing tears, soles or shins stay on the ground, and they sit on the street seats within the seating probe's 2 cm.
- [x] AC-7: on the low tier at most three are drawn; the phone budget of 400 draw calls holds. Clothes change by the day, and to long clothes from 18:00, never while on screen.
- [x] AC-8: dress is modest, prayer clothes are right for the place, food is halal, the salaam is exchanged only between Muslims.

## Second round (owner, 2026-12-22)

- [x] AC-9: the run bounces less, and the waving arm keeps clear of the head and hair.
- [x] AC-10: Bakri is round, not stocky: a soft belly and sloping shoulders, no wedge shapes.
- [x] AC-11: no older NPC body is drawn anywhere: the cast, guides, helpers, event actors, the home family and the instanced crowd all use the kit, as men and women, big and small, old and young.
- [x] AC-12: the boy and the girl hero are on the kit too, each with a face of their own, and keep every outfit, haircut, hijab, hat, extra, the ihram and the haircut of the tahallul; no two outfits look alike.
- [x] AC-13: in the prayer everybody rests on the floor, and the palms are right: folded on the chest in qiyam, on the knees in ruku, flat on the mat in sujud, flat on the thighs in julus and salam, together and tilted back to the face in doa.
- [x] AC-14: the boy's ihram is two loose white cloths, over both shoulders; the right shoulder is bare on the rounds of the tawaf only and covered again after them. Dani's ihram and the pilgrims of the crowd are as they were.

## Out of scope

- No missions are given by the ten.
- They never enter the flats, so sofas and beds are not fitted (measured there: up to 4.4 cm above the sofa, 0.9 cm into the duvet).
- Frame rate on a real phone: not measurable here.
