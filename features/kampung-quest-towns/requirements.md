# Feature: Two new towns, Pasir Ris and Ta'if

**Status:** IN PROGRESS
**Owner:** @BudGitH
**Ticket:** PLAY-036
**Created:** 2026-12-25
**Feature tier:** Standard

---

## What & why

- **What:** one new town in each world. In Singapore, **Pasir Ris**: Pasir Ris 8 with its mall, the station, Downtown East, a water park, and the park with its mangroves, bird tower, maze and beach. In the Hijaz, **Ta'if**: the mountain town above Makkah, reached by cable car, with roses, a palace museum, the old souq and a miqat stop.
- **Why:** the owner, 2026-12-25: "adding one more new town for each of the environments", "replicate a town called Pasir Ris ... the new Pasir Ris 8 and the mall itself, and also downtown east and the area and the parks around it", "all the towns that we have in addition should be populated. The shops should be filled up, interactable ... the idea here is fun".

- **Added by the owner the same day:** Block 483 at Pasir Ris Drive 4 as a home the player can enter, with its playground to climb and slide on, and the way from there to Downtown East; a new game starts there; the bus crosses all towns, with a bell to stop or a town to jump to; the layout follows open map data ("We want it to be accurate").

## Personas and measure of success

- **Priya & kid** (a parent and a seven-year-old on a tablet or phone): the child recognises Pasir Ris, and finds something to ride within a minute of arriving.
- **Maya** (a commuter with a phone in one hand): gets there quickly by train or cable car, and can skip the ride.
- Success: each town has at least two rides, a full street of shops one can enter, people everywhere, and missions of its own.

## Business rules

- Real places are named as the owner named them. No logos, no operators' or shops' names, no copied artwork. The water park has a plain name of our own.
- Halal food only. No fail state. Prayer never earns coins.
- The miqat stop teaches; the game's Umrah is not changed by it. No sacred text and no living beings in ornament.
- Every ride can be skipped, costs nothing and ends where the hero can walk on.
- Facts told in the game are ones we have a source for (`reference/reference.md`).

## What is in each town

| Pasir Ris (east of Gelam Bay)                                | Ta'if (a city of its own, by cable car)                       |
| ------------------------------------------------------------ | ------------------------------------------------------------- |
| MRT station, last stop of the line; road, bridge and bus     | Cable car from Makkah and back, a filmed ride                 |
| Pasir Ris 8: seven shops, plaza with market stalls, bus hall | Shubra palace: a museum to walk in                            |
| Downtown East: food, arcade, bowling to play                 | Rose terraces, the rose-water house (help to distil)          |
| Water park: raft slide, racer, splash bucket                 | Flower, honey and fruit stalls; the old souq with shops       |
| Park: boardwalk, bird tower to climb, maze, kitchen garden   | Mosque with wudu; miqat stop                                  |
| Playground, pony stable, play garden, beach and jetty        | Viewpoint with telescopes, garden, playground, horses, camels |
| Eight missions on foot and three on the move                 | Seven missions: on foot, horse, bicycle and by cable car      |

## Acceptance criteria

1. **AC-1** The hero can walk, drive, take the bus and take the train from Gelam Bay to Pasir Ris and back.
2. **AC-2** The hero can take the cable car from Makkah to Ta'if and back; the ride can be skipped and never leaves the hero stuck.
3. **AC-3** Every place on the map in both towns can be chosen, the route leads there, and the hero can stand there.
4. **AC-4** Every shop is stocked, staffed, open for a visit, and sells something.
5. **AC-5** The raft slide, the racer, the bird tower, bowling and the rose-water house can be played from start to end, and again.
6. **AC-6** Both towns have people walking, sitting and shopping, within the crowd's limit for the quality tier.
7. **AC-7** All new missions can be finished; every target is reachable.
8. **AC-8** Prayer works in Ta'if as in the other cities: call, wudu, prayer in the mosque, facing Makkah.
9. **AC-9** Nothing floats more than 3 cm, nothing clips; the hero cannot walk into water or off a deck.
10. **AC-10** Low quality stays under 400 draw calls, shadows included, at every viewpoint; frame time in the older towns does not get worse.
11. **AC-11** An old save still loads, and a hero saved in a new town comes back there.
12. **AC-12** Names, facts and signs carry no logos, no doubtful facts and no sacred text.

13. **AC-13** The order, bearings and neighbours of Pasir Ris follow the open map data (`reference/pasir-ris-plan.png`); distances are about a fifth.
14. **AC-14** A new game begins at Block 483 beside the giver of the first mission; Block 483 and Block 118 are both homes with a lift of their own, and leaving puts the hero back at the block entered.
15. **AC-15** Every slide, climb and ride of the playground by Block 483 can be used, and used again.
16. **AC-16** On the bus the hero can sit through the whole line, ring the bell for the next stop, or pick a town and be there.

## Design routing

- UI surface? **small** (map places, ride buttons) · Reuse-only? **yes** → **Path: lite**. The towns themselves follow the drawn page `reference/reference.png`.
- **Crosses FE/BE seam?** **no**

## Out of scope

- How the inside of a home and the lifts look (PLAY-037). Block 483 is a home one can enter here; its flat is the same as Block 118's for now.

- The homes and lifts (PLAY-037), the look of the menus and the start screen (PLAY-038).
