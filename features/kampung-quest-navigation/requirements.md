# Feature: The way there, menus that fit, a real prayer mat

**Status:** IN QA
**Owner:** @BudGitH
**Ticket:** PLAY-034
**Created:** 2026-12-25
**Feature tier:** Standard

---

## What & why

- **What:** choosing a place on the map (or taking a mission) draws the way to it on the radar, on the full map and on the ground, with the distance. Every menu can be read and scrolled on every screen. The prayer mat is padded and lies on top of any floor.
- **Why:** the owner, 2026-12-25: "The waypoints and navigation of the maps also has to be tight and work ... a little bit wonky when you select the place that you want to go to. In the minimap it doesn't really show"; "there are still some menus out there where it just compressed and I cannot see and cannot scroll through"; "the prayer mat ... flickers ... should be placed on top ... a little bit more thicker".

## Personas and measure of success

- **Priya & kid** (a parent and a seven-year-old on a tablet or phone) and **Maya** (a commuter with a phone in one hand).
- Success: from any place, a child finds the way to a chosen place without opening the map again; no menu has a part that cannot be reached.

## Business rules

- One route is shared by radar, map, ground and distance, so they never disagree.
- The place the player chose (blue) leads over the mission (pink); the green way to the mosque goes before both on the ground.
- On foot the route follows paths and crosses streets at crossings; at the wheel it follows the streets and ends on foot.
- Players use desktops, tablets and phones, phones held upright and sideways. All count the same.

## Acceptance criteria

1. **AC-1** After "Go here" the radar shows a line to the place and a pill with the metres left; the target off the radar is a pin on the rim, not a second hero arrow.
2. **AC-2** Arrows lie on the ground along the way, in the colour of the goal.
3. **AC-3** The distance falls on the way; leaving it by more than 5 m (10 m driving) makes a new way; arriving clears it.
4. **AC-4** At the wheel the route keeps to streets and the radar shows 1.6 times more ground.
5. **AC-5** Every place on every map can be reached by a route.
6. **AC-6** A mission has its own route.
7. **AC-7** A place in the other city can be chosen: the way leads to the bus or train, and goes on after the ride.
8. **AC-8** At six screen sizes nothing in any menu is cut off, covered or out of reach, and no part scrolls through a slit under 130 px.
9. **AC-9** A finger scrolls the lists, and a list that goes on below says so.
10. **AC-10** On a phone, picking a place from the list folds the list so "Go here" can be tapped.
11. **AC-11** The mat is at least 2.5 cm thick with a soft edge and is seen whole on paving, road paint, grass and carpet.

## Design routing

- UI surface? **small** · Reuse-only? **yes** → **Path: lite**. The full redesign of the menus and the start screen is PLAY-038 (four mockups, the owner chooses).
- **Crosses FE/BE seam?** **no**

## Out of scope

- The look of the menus and the title screen (PLAY-038), missions (PLAY-035).
