# Feature: helmets for the firefighter and the astronaut

**Status:** IMPLEMENTED
**Owner:** @BudGitH
**Ticket:** PLAY-031
**Created:** 2026-12-23
**Feature tier:** Standard

## What & why

- **What:** four helmets in Kampung Quest's wardrobe, for Dani, the boy and the girl. The firefighter and the astronaut put theirs on by themselves; each suit has a sensible one and a silly one.
- **Why:** the owner asked for helmets for both suits, "more creative, more fun, it's for kids".

| Helmet         | What makes it fun                                                                   |
| -------------- | ----------------------------------------------------------------------------------- |
| Fire chief     | gold shield with a flame, a comb on top, a torch at the side                        |
| Fire dragon    | the hat is the dragon: goggle eyes, a snout with teeth over the brim, horns, spikes |
| Space explorer | gold visor pushed up, ear pods, an antenna with a star                              |
| Space cat      | ears, whiskers, paw prints on the ear pods, a tail with a gold bobble               |

## Business requirements & success metrics

- **Business outcome:** the two dress-up suits look finished, and there is something to laugh at.
- **Success metric:** hats on the Head tab 9 to 13; each helmet can go on any clothes.
- **Must-have business rules:** the face is always seen (every helmet is open); modest; no brands or real badges; a hijab stays on under a helmet; helmets are off in the prayer; one draw call per hero as before; old saves stay valid.

## Target personas & success bar

- **Personas served:** Maya (casual phone player), Priya and her child.
- **Baseline (hard gate):** pick a suit and see its helmet; pick another helmet; take it off; save.
- **Value (hard gate):** the helmets are clearly different from each other and fun.
- **High satisfaction (scored, not gated):** a child shows the dragon to someone.

## Design routing

- UI surface? **yes** · Reuse-only? **yes** (more tiles on the Head tab, one note reworded) · Tier Standard → **Path: lite**
- **Crosses FE/BE seam?** no
- 3D models: reference page first (`reference/sheet.png`, sent to the owner before modelling), then Blender, compared with it (`models/`).

## Acceptance criteria

- [x] AC-1: choosing the firefighter or the astronaut puts its helmet on, in the colours of the suit (the cat stays pink and purple on any suit); "No hat" takes it off; any helmet can be chosen with any clothes and is kept in the save. On other clothes a helmet has its own two colours.
- [x] AC-2: each helmet has its own shape on each hero, is drawn whole, and stays in budget: at most 2,400 triangles, still one draw.
- [x] AC-3: no hair, ear or hijab comes through a space helmet, and no helmet covers the eyes or the smile.
- [x] AC-4: a helmet is off in the whole prayer and in bed, gives way to the rider's helmet on a bicycle or scooter, and is back afterwards exactly as it was.
- [x] AC-5: a helmet can be worn over a hijab, which stays on; the other hats stay off over a hijab, and a line says so.

## Edge cases & error states

- A save from before this change opens unchanged, except that a firefighter or an astronaut with the hat "With outfit" now has a helmet.
- Choosing a haircut or a hijab in the wardrobe while the suit's own helmet is on takes the helmet off, so that the choice can be seen.
- An unknown helmet in a save is dropped.
- The ihram takes a helmet off with everything else.

## Out of scope

Gloves, a closing visor, a torch that lights, helmets for the neighbours, sounds.
