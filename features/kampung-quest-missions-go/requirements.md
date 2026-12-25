# Feature: Missions on the move, and a party at the end

**Status:** IN QA
**Owner:** @BudGitH
**Ticket:** PLAY-035
**Created:** 2026-12-25
**Feature tier:** Standard

---

## What & why

- **What:** sixteen new missions that are played by moving: drives, races, chases, rounds with something to pick up or drop, hide and seek, and a neighbour to drive somewhere. Every mission now ends with a small party on the screen.
- **Why:** the owner, 2026-12-25: "a little bit more interactive, more varied, more fun ... you need to ride the vehicles, you go from checkpoint to checkpoints"; "when we complete the missions ... showing to the user that they have completed something in a little bit more fun way".

## Personas and measure of success

- **Priya & kid** (a parent and a seven-year-old on a tablet or phone): the child knows where to go without reading, and wants another go.
- **Maya** (a commuter with a phone in one hand): a mission fits in two or three minutes.
- Success: every new mission can be finished; the end feels like a reward; one tap starts it again.

## Business rules

- No fail state and no punishment. A clock only runs up; it gives stars (3, 2 or 1), never a loss. A lost race is still a finished mission.
- No violence. The chases are a runaway trolley and a cat.
- A second go on the same day pays a few coins only: it is for the best time. Prayer still never earns coins, and the clock stops while the hero prays.
- Nothing is played inside the Haram; the haramain missions are in the streets, at the camel yard and in Madinah.
- Every checkpoint is free ground.

## The missions

| Mission                        | Kind                | By                     |
| ------------------------------ | ------------------- | ---------------------- |
| Sunday drive                   | gates, clock        | car, van or motorcycle |
| Bicycle rally                  | gates, clock        | bicycle or motorcycle  |
| Race Rafi to the garden        | race                | on foot                |
| Paper round                    | round, any order    | bicycle or motorcycle  |
| Runaway balloons               | catch               | on foot                |
| Hide and seek                  | find                | on foot                |
| Keep it cold!                  | round, in order     | motorcycle or bicycle  |
| Moving day                     | gates, then a talk  | delivery lorry         |
| Drive to the sea               | gates, then a photo | car, van or motorcycle |
| Stop that trolley!             | chase               | on foot                |
| Where does Mimi go?            | follow              | on foot                |
| A lift to the clinic           | passenger           | car                    |
| The water car (Makkah)         | gates               | car, van or motorcycle |
| The camel trail (Makkah)       | gates               | camel or horse         |
| To the big coffee pot (Makkah) | gates               | bicycle or motorcycle  |
| A morning ride in Madinah      | gates               | bicycle or motorcycle  |

`js/sim/missions-go.js` holds the places and words.

## Acceptance criteria

1. **AC-1** Every checkpoint, runaway way and pick-up place is clear of walls, plants and furniture.
2. **AC-2** Without the ride a course needs, the arrow and the route lead to the nearest one.
3. **AC-3** Gates are visible from the wheel; each one taken gives a sound, a count and a burst.
4. **AC-4** A timed run shows its time and the time to beat, clear of the other cards at every size.
5. **AC-5** In a race the other child runs the same way and never makes the mission impossible.
6. **AC-6** Nothing can get away: the runaway trolley tires until it is caught, and Mimi waits when the hero falls far behind.
7. **AC-7** A passenger gets in at the kerb, is seen on the seat under the roof, and gets out at the place.
8. **AC-8** The end shows the hero cheering, stars, coins, the sticker and the time, with "Again!" and one big button; a mission without a clock shows no time. It fits phones held both ways, and Escape closes it.
9. **AC-9** In "My missions" a tap on a new mission leads to its giver, and a tap on a finished run starts it again. Stars and the best time are kept in the save.
10. **AC-10** Low quality stays under 400 draw calls at the wheel with gates in view.

## Design routing

- UI surface? **small** (one card, two chips) · Reuse-only? **yes** → **Path: lite**. The look of the menus is PLAY-038.
- **Lite check** against `docs/DESIGN-SYSTEM.md` (2026-12-25): the card is the game's own sheet (`G.UI.sheet`, its buttons, focus and Escape); text is dark on light at 4.5:1 or better; targets are 48 px or more; reduced motion shows no confetti and no bouncing. The gold, the rosette and the confetti use fixed colours on purpose: they are a prize, the same in light and dark. Looked at on phones held both ways, a tablet and a desktop (`screens/`).
- **Crosses FE/BE seam?** **no**

## Out of scope

- Missions in the two new towns (PLAY-036), the look of the menus (PLAY-038).
