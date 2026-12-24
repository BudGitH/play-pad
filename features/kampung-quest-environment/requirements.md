# Feature: A modelled world for Kampung Quest, with a new town in each city

**Status:** DONE (PR #51; it merges only with the AC-14 frame-time test green in CI)
**Owner:** @BudGitH
**Ticket:** PLAY-033
**Created:** 2026-12-23
**Feature tier:** Standard

---

## What & why

- **What:** the town, the amenities and the holy cities are rebuilt from models made in Blender after photographs: MRT stations with fare gates and platform doors, flats, shophouses, bazaar, mall, library, the Haram, the Prophet's Mosque and the Hajj sites. Each city gets a new district to explore: **Gelam Bay** in Singapore, the **Hijaz quarter** with a fast train to Madinah in Makkah. Shops are furnished and alive, stalls cook with fire and smoke, playgrounds can be played on, the clinic can be visited, and every shop has a small experience of its own.
- **Why:** the owner's requests of 2026-12-23: "improve the township landscape, amenities", "see the real mrt stations, gantries", "create a new town in both cities where player can explore more", "the shops should have fully furnished and actions e.g. people viewing, buying, food stalls cooking, serving", "improve the fidelity where cooking, fire showing, smoke", "buildings as well improve, its blocky and flat", "let user interact with playgrounds, slides", "internal of shop houses please improve it", "add a clinic too so users can interact as well and doctor visits; every shop has an experience where they can buy, look at things as well as go through the experience".

## Business requirements & success metrics

- **Business outcome:** the places look like the places a child knows, and there is always another corner to look into.
- **Success metric:** each persona names the MRT gates, a hawker stall at work and a shophouse street from screenshots alone; at least ten minutes of new things to do per city; no frame-budget regression on the low tier (400 draw calls).
- **Must-have business rules:** real metres; no operator's, maker's or shop's name; halal food; no living being and no lettering of sacred text in religious ornament; no fail state; the game stays build-free and runs from `file://`.

## Target personas & success bar

- **Personas served:** the young player and the parent (`docs/PRODUCT-PANEL.md`).
- **Baseline (hard gate):** walk through both new districts, take the train there, buy something and ride a slide without help.
- **Value (hard gate):** the buildings and stalls read as real places, not as boxes.
- **High satisfaction (scored, not gated):** the player looks for the last keepsake, or shows somebody the satay grill.

## Design routing

- UI surface? **small** (words on the one Action button, a Skip button that exists already, a "Keepsakes" shelf in the Bag) · Reuse-only? **yes** · Tier **Standard** → **Path: lite**
- **Crosses FE/BE seam?** **no**

## Design review

- The owner waived approvals for this feature ("no approval from me needed ... go end to end"). The house rule of a reference page before modelling was kept: `reference/reference.md`.

## User-visible behaviour

- **Singapore.** The MRT hall has a row of fare gates that open, ticket machines, a service counter, signs, a lift, escalators and platform doors. The train has a third station, Gelam Bay: a street of shophouses, a lane of murals, a domed mosque, a heritage house, a promenade with a boat trip, and a garden of tall steel trees. Flats have corridors, stair cores and roofs with solar panels. A stilt house with hens, a lotus pond and planted gardens stand in the kampung corner.
- **Makkah and Madinah.** The Haram, the Prophet's Mosque, Quba, Mina and the Jamarat are modelled. Behind the plaza lies the Hijaz quarter: houses with wooden bays, a covered souq, a workshop of the Kiswah, a garden with a playground, a coffee-pot roundabout, and a station from which a fast train crosses the desert to Madinah and back.
- **Shops.** Every shophouse and souq niche with an open front is furnished and has a keeper and customers who look around. At a stall people queue, order, pay, watch, take the plate and sit down to eat, while the cook works over flames, steam and smoke; shutters come down at night.
- **Buying.** The Action button at a till opens a small sheet. The hero steps up, asks, pays and is served in a scene of about six seconds that can be skipped. Food leads to the eating steps; a keepsake goes into the Bag, one of each, counted per region.
- **Looking, trying, going through it.** Beside "Buy" each shop offers "Look round": three or four cards that lead the hero from one thing to the next (the camera shows it, a sentence says what it is), one thing to try with the hands (pull the tea, choose the oil, tie the sandal, pump the tyre, turn the lantern) where the choices show on the thing itself, and a small ending. No choice is wrong and nothing has to be bought.
- **The clinic.** Next to the barber: a waiting room with a toy corner, a front desk, and the doctor's room behind a sliding door. A visit is a check-up: say hello and take a number, wait on a chair until it is called, stand on the scale to be measured, sit on the couch to hear the heart, name the shapes on the eye chart, choose a plaster or a tip for the day, and leave with a sticker. No needle, no blood, no illness; it is free.
- **Playgrounds.** Slide, swings, see-saw, merry-go-round, climbing dome and spring riders can be used, with a "Higher" / "Faster" push and "Get off". The children of the crowd use them too.

## Acceptance criteria

- [x] AC-1: The MRT stations have gates, machines, a service counter, signs, lift, escalators and platform doors, and the ride works between all three stations.
- [x] AC-2: Every model is made after photographs listed in `reference/reference.md`; none shows a brand; every packed model stands somewhere in the game.
- [x] AC-3: The buildings of the kampung town have real depth: recessed windows, corridors, ledges, roofs with things on them; no blank box front in view from a street.
- [x] AC-4: Gelam Bay can be reached by MRT, bus and on foot; each of its places is on the full map and can be stood at; the boat trip goes round the bay and back.
- [x] AC-5: The Hijaz quarter's places are on the map and can be stood at; the fast train runs from Makkah to Madinah and back.
- [x] AC-6: The Haram, the Prophet's Mosque and the Hajj sites are modelled, the tawaf, sa'i and prayer flows still work, and ornament is geometric.
- [x] AC-7: Every counter is furnished, staffed while open and can be reached; doorways stay clear.
- [x] AC-8: At a counter customers order, pay, watch and take in turn; the cook cooks and serves; nobody stands in somebody else or in furniture.
- [x] AC-9: Kitchens show fire, steam and smoke by day, in at most two draw calls, and are out when the stall is closed.
- [x] AC-10: The hero can buy at every shop that sells something: paid once, served in a scene that can be skipped, a keepsake at most once and shown in the Bag and in the save; a closed shop says when it opens.
- [x] AC-11: Every piece of playground equipment can be used by Dani, the boy and the girl and lets them off on free ground.
- [x] AC-12: Nothing floats, nothing is cut by something else, and the hero can walk every path (grounding, overlap, collision and walkable probes).
- [x] AC-13: At most 400 draw calls (shadows included) on the low tier in every new place, day and night; the AC-14 frame time stays within its limit.
- [x] AC-14: No console error in either region; the game still runs from `file://`.
- [x] AC-15: The rooms of the shophouses and of the souq are finished: patterned floor, dado, papered wall with pictures, boarded or beamed ceiling, hanging lamps, furniture that fits the trade.
- [x] AC-16: The clinic can be visited from the door to the sticker by Dani, the boy and the girl; chairs, scale and couch fit; the doctor and the nurse walk to where they are needed; closed at night with a message.
- [x] AC-17: Every shop with an open front can be gone through (look, try, end) in both regions; every card brings the hero to its place on a free path; the ending can be reached whatever is chosen; "Not now", Pause and Pray end or hold it cleanly.

## Edge cases & error states

- A closed shop, no coins, a second keepsake of a kind, a prayer that falls due while being served, a stall with nobody at work (the food is handed over without a scene).
- A visit under way when a prayer falls due, the shop closes, the phone is turned, or Pray is pressed with the card tucked away: the visit ends first and the hero stands on free floor.
- A child of the crowd on the swing the hero wants: the other seat is offered first.
- The low tier: rooms and small parts are drawn only near the hero.

## Out of scope

- Sound recordings (the kitchen is synthesised); buying clothes in the new shops (the tailor stays the one wardrobe); rooms on the upper floors.
