# Feature: Town life by day and night

**Status:** DONE
**Owner:** @BudGitH
**Ticket:** PLAY-044
**Created:** 2026-12-25
**Feature tier:** Standard

## What & why

The owner, 2026-12-25:

- "certain shops open at a given point in time ... it should not allow the user to do so, and let them know that they have to come back at a later time"
- "groups of like NPCs just all stuck together ... Some of them just keep going back and forth ... night time, there's still a lot of NPCs that are just stuck together or loitering around"
- "ensure that the mosque is always open, and we will see people streaming in even though it's in the evening"
- "when they are running, to run a little bit faster ... the bicycle, it should also be faster"
- "there will be Samaritans that will take control of the vehicle and to unstuck the paths"
- "fix iqbal feet ... Iqbal has issues on applying wardrobe items"

## What was wrong (measured before the change)

- At a busy place 4 to 27 pairs of people stood inside each other at any moment; at 22:00 there were 59 people about at the hawker centre and 46 at the bus stop.
- A stroller chose any place as the next one, so many turned round on the spot. One caught behind a parked thing stood there.
- The mosque rows held only the cast; the halls of Gelam Bay and Pasir Ris looked shut.
- A vehicle left on the road held the bus for ever.
- Dani's shoes were flat and wide; hats floated or sank after a haircut; shirts were paler than their prints.

## Personas and measure of success

- **Priya & kid** (phone, tablet): learns shop hours without being told off; sees who goes to the mosque, and when.
- **Maya** (phone, one hand): gets to places quicker; is never stuck behind her own parked car.
- **Sam** (keyboard, mouse): walks through a town where people go somewhere.

## Business rules

- No scolding: a shut shop and a blocked road are told in a friendly line. Nothing is lost, nothing is fined.
- A helper never takes a vehicle from somebody who is using it.
- Extras appear and vanish only out of sight. Caps per tier and the low tier's 400 draw calls stay.
- Women pray in their own part; heads are covered in the mosque; the crowd bows and rises in step with the neighbours, and nobody reads on beside the rows.

## Acceptance criteria

- **AC-S1..S4 Opening hours.** A shut shop sells nothing and says when to come back; the tracker shows that time; it is said once; the mission waits and every "buy" step can be done at some hour.
- **AC-H1..H4 Road help.** A friendly word after 10 s, a neighbour drives the vehicle away after about 30 s; an idle player gets out first, a driving one is left alone; a bicycle is pushed aside; the vehicle stands in its own place, ready for use.
- **AC-N1..N4 Townspeople.** Walkers go round each other; the next stop is not one of the last three; few neighbours at a block door; from 22:00 the streets are quiet and no child is out alone.
- **AC-M1..M4 Mosque.** People stream in before each prayer, fill the rows, pray together and walk home; at every hour somebody is there; Masjid Gelam and Masjid Pasir Ris stand open.
- **AC-V1 Speed.** On foot 5.8 m/s at a run, bicycle 9.6 m/s; the order on foot < bicycle < vehicles stays.
- **AC-D1 Dani.** Shoes of a boy's shape in every style; hats sit on the hair after a haircut; clothes have the colour of the picture in the wardrobe.

## Out of scope

Rooms inside the mosques of Gelam Bay and Pasir Ris: people go in and come out at the door. The Haramain crowd has its own rules.
