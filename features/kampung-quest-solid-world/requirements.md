# Feature: Kampung Quest, a solid world and a calm prayer

**Status:** IN REVIEW
**Owner:** @BudGitH
**Ticket:** PLAY-048
**Created:** 2027-01-01
**Feature tier:** Standard

## What & why

- **What:** repairs after four screenshots of the owner: a prayer no longer starts inside a wall or a neighbour, Pudina prays and washes properly, people in the mosque no longer walk round the hero in circles, and things that look solid are solid for people and cars.
- **Why:** owner's report (2027-01-01): "some objects in the games doesn't have a bound box, car or person can just go through it" and "the npcs crowd around the user character and walk in circles".

## Business requirements & success metrics

- **Business outcome:** nothing in the world breaks the picture a child has of it: walls are walls, a prayer looks like a prayer.
- **Success metric:** none of the reported sights can be made to happen again (each has a test that failed before).
- **Must-have business rules:** prayer stays free of scolding and waiting; the qibla direction never changes; no path, door, seat or mission place gets blocked.

## Target personas & success bar

- **Personas served:** the young explorer on a phone, the parent beside them.
- **Baseline (hard gate):** pray and take wudu anywhere at the mosque with the hero in full view.
- **Value (hard gate):** the town feels real to drive and walk in.

## Design routing

- UI surface? **yes** · Reuse-only? **yes** · Tier Standard → **Path: lite** (spacing of the existing card, no new component)

## User-visible behaviour

Press Pray by a wall: the hero steps to the nearest free floor, lays the mat there and prays; the camera shows them from the open side. In a full hall they take a free place. People come in, go round and sit down. Driving into a bollard, a bench, a shrub or a building stops the car; walking into it stops the hero.

## Acceptance criteria

- [x] AC-1: a prayer started against a wall, or where somebody stands or sits, takes place on the nearest free floor (from the step onto the mat to the forehead), at most 6 m away, in a straight clear line, same floor, same qibla. On free floor it stays exactly where the hero stands. With no free floor (a small bedroom) it stays where it is.
- [x] AC-2: the prayer's and the wudu's camera keeps at least three quarters of its distance and nobody stands in front of it; "Change view" still goes through the views.
- [x] AC-3: Pudina's forehead is on the floor in sujud (3 cm); in ruku he bows on straight legs with his hands at the knees and does not look as if he lay down; in wudu his hands go to the mouth, nose, face, head and ears; at the tap his whole figure is in the picture on an upright phone. No piece goes through another (block hero spec).
- [x] AC-4: in the hall before, at and after a prayer nobody walks round the hero in circles and nobody stands in them, wherever they stand.
- [x] AC-5: no reachable thing higher than about 0.4 m can be walked or driven through, in the kampung, the town, Pasir Ris, Makkah, Madinah and Ta'if (grass, hens, desert scrub and moving animals aside).
- [x] AC-6: nobody can leave the map: the gap at the end of the long bridge, where one could walk off into the sea, is closed.
- [x] AC-7: every walk path, door, seat, parking place and mission place stays free.
- [x] AC-8: on an upright phone the words of a prayer step can be read without scrolling, and nothing overlaps in the top bar.

## Edge cases & error states

- Praying at home in a small room; in the women's part; in the Haram; on a step; with the mat laid by itself; a prayer resumed after a reload.
- Somebody on the way to the very place where the hero prays: they take another one.

## Out of scope

- Cars against people of the crowd; new prayer postures for the other heroes.

## Non-functional requirements

- **Quality:** no new draw calls; the additional boxes cost at most about 0.5 ms a frame (script time, container CPU).
- **Risk/Security, Compliance:** no input, no storage, no personal data.

## Tech Lead feasibility

- **Verdict:** PROCEED_WITH_NOTES: the boxes go where the thing is drawn, not in a list beside it; paths win over things.
