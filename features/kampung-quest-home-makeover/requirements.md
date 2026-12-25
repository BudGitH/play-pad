# Feature: Real homes and real HDB lifts

**Status:** READY TO MERGE
**Owner:** @BudGitH
**Ticket:** PLAY-037
**Created:** 2026-12-25
**Feature tier:** Standard

## What & why

The owner, 2026-12-25: "the HDB is pretty bad in terms of how it looks like. The playability inside the home as well, it's very bland ... make it more like a home rather than like a project where it has just simple models and block figures"; "there's potted plants sometimes, clothes hangers and stuff like that"; "the lifts are just very bad. The doors open outwards outside of the environment ... have the interior of it work correctly, and also small details like, pressing the buttons, it will light up, it will open up, so the numbers going up to the different floors ... the kids will enjoy that because it's what they see on a day-to-day basis".

## Personas and measure of success

- **Priya & kid** (tablet or phone): the child says "that is our lift". He presses the buttons himself, and finds three things to do at home without being told.
- **Maya** (phone, one hand): home and out again in few taps; the lift can be skipped.

## Business rules

- Free, no fail state, nothing has to be done. No brand names. A closed Quran on its stand may be shown, never its text. Pictures of people only in family frames, none in religious ornament.
- The alarm bell is for emergencies: pressing it rings once and says so kindly.
- The prayer rules of the home (water, mat, qibla) stay as they are.

## Acceptance criteria

- **L1** The lift's doors slide sideways into the wall. At no moment does any part of a leaf stand in front of the wall, in the street or in the corridor, in Singapore or in Makkah.
- **L2** The call button lights when pressed; the display outside counts the lift down; a chime; the doors open.
- **L3** Inside one sees what a HDB lift has: two leaves with narrow windows, the red dot display with arrow, floor and block, the steel panel with round buttons, a mirror, grab bars, a lit ceiling.
- **L4** The player presses the floors himself on a big panel (every button at least 48 px). A pressed button glows until the lift has been there; the lift stops at each in order; the display counts every floor. With nothing pressed the lift goes home by itself after a few seconds. "Skip" is there all the time.
- **L5** Door open, door close and bell buttons do what they say. The lift speaks ("Going up", "Seventh storey", "Doors closing") unless voices are off or a prayer call plays.
- **H1** The corridor: neighbours' gates of three kinds, louvre windows, shoe racks, plants along the parapet, laundry, lights, a view of the estate. The way stays clear (at least 1.2 m).
- **H2** The flat is furnished like a family's home in every corner: a wall is never bare for more than 2.5 m, floors differ by room, windows have grilles and curtains.
- **H3** At least eight new things to do at home, among them: water the plants, feed the fish, hang the laundry, switch the fan and the lights, take a drink from the fridge, draw a picture that then hangs on the fridge, play with the toys, look at the shelf where the keepsakes bought in the shops stand.
- **H4** What the player did stays: the drawing, the keepsakes and the watered plants are there after a reload.
- **H5** Makkah's home gets the same care in its own style.
- **H6** Nothing floats or clips; every seat, bed, tap and door spot can be reached; every seat still fits every body.
- **H7** At most 400 draw calls on the low tier inside; the models of the flat are loaded on the way up, not at the start of the game.
- **H8** Works on a desktop, a tablet and a phone both ways round.
