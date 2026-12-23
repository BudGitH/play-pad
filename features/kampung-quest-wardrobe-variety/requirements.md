# Feature: more to wear, for Dani, the boy and the girl

**Status:** IMPLEMENTED
**Owner:** @BudGitH
**Ticket:** PLAY-030
**Created:** 2026-12-23
**Feature tier:** Standard

## What & why

- **What:** many more clothes, prints, shoes, hats and extras in Kampung Quest's wardrobe, for all three heroes, on four named shelves.
- **Why:** the owner asked for "a lot more variety" that "makes sense" and shows no collisions or odd artefacts.

## Business requirements & success metrics

- **Business outcome:** a child finds something new to wear on every visit, with any hero.
- **Success metric:** outfits 14 to 24 (boy), 15 to 25 (Dani), 9 to 19 (girl); prints 7 to 13; hats 7 to 9; extras 4 to 6; shoes, new, 10; hijab colours 12 to 16; hair and hijab styles 10 to 11.
- **Must-have business rules:** modest clothes (`isModest`), no brands, free, old saves stay valid, the ihram still replaces everything, one draw call per hero as before.

## Target personas & success bar

- **Personas served:** Maya (casual phone player), Priya and her child.
- **Baseline (hard gate):** find an outfit, change its colour, print and shoes, save it.
- **Value (hard gate):** clearly more to choose from, for each hero, and still easy to find.
- **High satisfaction (scored, not gated):** dress-up the child wants to show someone.

## Design routing

- UI surface? **yes** · Reuse-only? **yes** (same tiles, tabs and headings) · Tier Standard → **Path: lite**
- **Crosses FE/BE seam?** no

## Design review

Lite. One new tab (Shoes) and shelf headings use the sheet's own tile and `kq-h3` styles. The headings are rows inside the one grid, so the tile size, the single scroll area and the 48 px targets do not change. The owner left the choice of clothes to us.

No new 3D model was made, so no reference page was needed: the boy's and the girl's clothes are pieces of the existing kit, Dani's are cut from his own body, his scarf and big glasses are simple shapes in code.

## New clothes

| Shelf              | Dani and the boy                               | The girl                                             |
| ------------------ | ---------------------------------------------- | ---------------------------------------------------- |
| Everyday           | Baseball tee, Dungarees                        | Top and long skirt, Dungarees, Hoodie and long skirt |
| Festive and mosque | Smart blazer, Kain pelikat                     | Blazer and long skirt, Kaftan                        |
| Sporty             | Tracksuit                                      | Football jersey                                      |
| Dress-up           | Doctor, Chef, Explorer, Firefighter, Astronaut | Doctor, Baker, Firefighter, Astronaut                |

- **Prints:** stars, hearts, zigzag, argyle, pinstripe, leaves. **Hats:** beanie, bucket hat. **Extras:** big glasses, scarf.
- **Shoes:** with the outfit, white, black, brown, red, blue, green, yellow, pink, sandals.
- **Girl:** a printed hijab, and coral, forest, grey and mocha.

## Acceptance criteria

- [x] AC-1: every outfit is on one of four shelves, no shelf is empty, and the headings show in the sheet.
- [x] AC-2: every outfit x colour x print x extras is modest and complete, for each hero.
- [x] AC-3: each new outfit is drawn whole, in budget and above the floor when standing, walking, running and praying: the kit heroes at most 8,100 triangles an outfit, Dani's clothes at most 11,500.
- [x] AC-4: shoes are chosen apart from the outfit, show at once, stay when the outfit changes, and are kept in the save.
- [x] AC-5: things that cannot be worn together never are: one pair of glasses; no hat and no second scarf over a hijab (the tile is off and says why).
- [x] AC-6: a hat with a brim comes off for the whole prayer (as a cap turns round), and is back at the same size afterwards.
- [x] AC-7: on a phone every tab scrolls to its last tile and every target is at least 48 px.
- [x] AC-8: an old save opens unchanged; an unknown shoe, print or extra in a save is dropped.

## Edge cases & error states

- Changing to a hijab while wearing a hat or a scarf takes them off; "Surprise me" never makes such a look.
- The ihram takes off the shoes, scarf and hat with everything else.

## Out of scope

New sculpted garments, gloves, helmets for the firefighter and the astronaut, clothes for the neighbours.
