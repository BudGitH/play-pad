# Feature: Kampung Quest — Homes + humanoid people (PLAY-016)

**Status:** APPROVED (owner, 2026-12-19) · **Owner:** @BudGitH · **Tier:** Standard
**Product panel:** skipped for this round at the owner's request (technical QA still runs).

## What & why

- **What:** (1) The hero has a home in the kampung (an HDB flat) and in Makkah (a flat in a city apartment block). They reach it the realistic way, go inside, walk the furnished rooms, sleep in their bed (lie-down animation), and change outfit or character at their own wardrobe. (2) Everyone in the world except a Lego-style hero becomes a humanoid figure. The hero picker offers four choices: Lego Boy, Lego Girl, **Dani** and **Iqbal** (two new humanoid kids).
- **Why:** owner request. The game gains a place of your own and a gentler, more human look for its people.

## Acceptance criteria

### Homes (H)

- **H1 Kampung:** the HDB block A lift lobby has a working lift: call it, the doors open, step in, the doors close, a floor indicator counts up, the doors open on the home floor. A common corridor (with railings, shoe racks and neighbours' gates) leads to the hero's flat door, which is clearly marked by a beacon or arrow and a nameplate.
- **H2 Makkah:** a home in an apartment block in the city reached by a lobby + lift (realistic for Makkah mid-rise flats), then a short corridor to the flat door.
- **H3 Interior (both):** walkable rooms with colliders: living room, kitchen corner and the hero's bedroom. Kampung: HDB-style furniture (sofa, TV console, dining table, kitchen cabinets, laundry pole by the window). Makkah: majlis-style living room (floor cushions, rugs, Qur'an stand, dallah coffee pot), with the same rooms.
- **H4 Getting back out:** walking out of the flat door and taking the lift down returns the hero to the street at the lobby. Home is on the map (Places) as "Home", and "Go here" works.
- **H5 Sleep:** at the bed, the Action control offers **Sleep**. The hero walks to the bed, lies down (a lie-down pose under a blanket), the screen dims with Zzz, time advances (to the next morning after Isyak, or 30 min by day while a prayer is not due; the same gates as Rest), energy is full, and the hero gets up.
- **H6 Wardrobe:** at the bedroom wardrobe, the Action control offers **Wardrobe**, which opens the existing tailor sheet (outfits + colours) **plus the character choice** (Boy, Girl, Dani, Iqbal).
- **H7 Playability:** entering and leaving a home takes at most 2 taps or Action presses per step. Interiors keep the low-tier budget of < 400 draw calls and do not drop the frame rate below the street's. Touch and iPad work.

### Characters (C)

- **C1 Dani and Iqbal** follow the owner's reference sheet closely: chibi proportions (a big round head about 40% of body height, small body), warm light-tan skin, large dark-brown eyes with highlights, arched brows, big round ears, a small nose, a wide smile, a sleeveless vest with a contrasting collar and side trim, white shorts with two dark-blue side stripes, and dark-blue flip-flops. Dani wears a yellow vest with blue trim. Iqbal wears a sky-blue vest with darker trim and a red neckerchief knotted at the front.
  - **Deliberate differences (owner agreed):** a short real hairstyle (Dani a short black crop, Iqbal a short black buzz with a little fringe) instead of a bald head with one curl, and no letters on the vests (Dani a small sun badge, Iqbal a small star badge).
- **C2 Expressions:** each has 5 faces (happy, laughing, surprised, wink, sad), used in play (happy by default, laughing on Say hi, surprised on a jump or a world event, wink in the picker, sad when food is low).
- **C3 Picker:** the title card and the wardrobe offer Boy, Girl, Dani and Iqbal. The choice is saved, and `?hero=dani|iqbal` pre-selects it. Prayer pictures, ihram and rides work for every choice (Dani and Iqbal use the boy's ihram rules).
- **C4 Humanoid NPCs:** every cast neighbour, event actor and crowd extra, in both cities, is humanoid in the same art style as Dani and Iqbal (rounded body, natural proportions for adults, real hands and feet), keeps their clothes, colours, hijab or songkok, and keeps every pose (walk, sit, pray, tawaf, ride, wave). Only a Lego Boy or Lego Girl hero is Lego-like.
- **C5 Performance:** the crowd stays instanced (no per-person meshes), and the draw-call budgets in the game's `CLAUDE.md` still hold.

## Out of scope

- More than one home per city, buying furniture, guests visiting.
