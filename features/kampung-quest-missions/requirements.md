# Feature: Kampung Quest mission and interaction variety (PLAY-019)

> Owner brief (2026-12-19): "less rigid missions, animations and interactions", playability first, kid-friendly, respectful of the religious content. This file defines "done"; `test-plan.md` maps each AC to a test.

**Status:** IMPLEMENTED (unit tests + browser spec); the panel steps (QA / product) are for the integrating session.
**Ticket:** PLAY-019 · **Feature tier:** Standard

## What & why

- **What:** 31 new missions (14 Singapore incl. the town centre, 11 Makkah / Hajj road, 6 Madinah), a flexible mission engine (several ways and orders, optional side choices, gentle timeouts, rotating daily picks), people and places that offer missions themselves, and a handful of small new interactions on the existing rig / pose / prop systems.
- **Why:** missions were a fixed chain of one-way steps given only by Talk at a few neighbours; the new town centre, shuttle road and stores had nothing to do in them.

## Business rules (never break)

- No violence, no fail state, no scolding. A nudge is a hint; a long quiet only puts the mission on hold. Nothing is lost.
- Religious accuracy: no prophets depicted; Hajj road order Mina, Arafat, Muzdalifah, Jamarat (a mission only asks for the places, in the right ones, nothing made up about rulings); du'a is a quiet pause with raised hands, no wording is set; Muslims greet with salaam, others say "Hello".
- Logic is pure and unit-tested in `js/sim` (coverage gate); the game glue is in `js/game`. Draw calls stay < 400 low tier / 450 Haramain.

## Acceptance criteria

### Missions

- [x] **AC-M1:** at least 12 new missions in Singapore (town centre included) and at least 12 in Makkah + Madinah, each built on the new places (MRT, bus 21, bazaar, mall, fountain, Mina, Jamarat, Muzdalifah, Arafat, shuttle, shopkeepers, souq).
- [x] **AC-M2:** every new mission can be played to the end by events (unit test plays all of them, both regions); targets exist in the world they need (`needs`).
- [x] **AC-M3:** a step can be an "any N of M" group in any order (MRT or bus to town; any 2 of 3 bazaar buys; the Hajj road in any order, by shuttle or on foot).
- [x] **AC-M4:** a mission can carry an optional side choice (photo, a sip) that adds a few coins and never blocks the end.
- [x] **AC-M5:** a "find" step hides the target at one of several places chosen by the day; the wrong place says a gentle "not here"; after 90 s a hint and arrow appear.
- [x] **AC-M6:** quiet time: 90 s nudge; 600 s the mission is put on hold (never for a beat-the-bubble mission). Prayer pauses do not count.
- [x] **AC-M7:** rotating daily picks per area (3 a day) from a seeded shuffle, and repeatable missions can be replayed on a later game day; older missions are unchanged and old saves load.

### Offers and people

- [x] **AC-M8:** a giver within 11 m of the hero calls out with a bubble and a wave, at most once per 75 s per person and 25 s overall, only when no mission is running; the hero can "Wave" back (action) and is told to walk over and Talk.
- [x] **AC-M9:** 12 new helpers (6 Singapore, 6 Haramain) stand at their places (mall kiosk, mall floor, MRT, bazaar, plaza, bus stop, Mina, Haram gate, forecourt, Madinah gate and bus stop), are talkable, have a Say hi, and return to their post after an escort.

### Interactions

- [x] **AC-M10:** carry a bag or gift box in the hero's hand while a delivery is carried; hand it over to the neighbour (prop shows in their hand); the giver points the way after a mission is accepted.
- [x] **AC-M11:** Feed (cats at the mall and the park), Sip (a carried drink, zamzam), Du'a (at Arafat), Dates (souq kiosks), Wave; each one action with its own picture and word, first in the chooser only when the mission asks for it.
- [x] **AC-M12:** seven pebbles are really picked up at Muzdalifah; the cat Coco hides at today's spot and follows once found.
- [x] **AC-M13:** no console errors in either region; low-tier draw calls stay under budget.
