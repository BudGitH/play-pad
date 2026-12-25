# Feature: The MRT as it is today

**Status:** READY
**Owner:** @BudGitH
**Ticket:** PLAY-040
**Created:** 2026-12-25
**Feature tier:** Standard

## What & why

The owner, 2026-12-25: "the MRT is not looking like how it looks like today. So we can model the MRTs based on the east-west line MRTs. The interior, you know, when the train is moving, needs to move as well for certain items, that if there's any hooks, if there's any tied grabs. ... we need to also look at the MRT station itself for each, so it should be reimagined according to how it looks like today as well."

## Sources

- The train is the newest of the East-West Line, the R151 (photographs looked at, not copied): [Wikipedia](https://en.wikipedia.org/wiki/Alstom_Movia_R151), [Land Transport Guru](https://landtransportguru.net/train-r151/). Model sheet: `reference/r151.png`, drawn by `reference/draw_r151.py`.
- Stations: [Pasir Ris](https://landtransportguru.net/pasir-ris-station/) (island platform under a vault with ribs, dusty pink beam, fans), [Eunos](https://landtransportguru.net/eunos-station/) for the Kampung's Malay-style double-pitched roof; half-height screen doors as on every elevated station.
- Only Pasir Ris (EW 1) is a real stop of ours. The codes EW 2 to EW 4 of Gelam Bay, Town and Kampung are made up: they count on from it.

## Personas and measure of success

- **Priya & kid** (tablet or phone): the child says "that is our train", and looks up at the straps when it brakes.
- **Maya** (phone, one hand): the train itself runs 8 to 17 seconds; gate to gate is about 50 to 60, and one tap on Skip ends it at any moment, from the gate on.

## Business rules

- No operator's name or logo. No fail state, no cost. The spoken lines obey the same gates as every voice (mute, pause, prayer call).
- The hero is held during the ride as before; the ride ends on free ground at the gates.

## Acceptance criteria

- **AC1** The train looks like today's: white, black and red front, green stripe; its doors meet the platform's screen doors at every station, and only the platform side opens.
- **AC2** The hand straps hang from the rail and move with the train: they lag when it starts, lean the other way when it brakes, tremble at speed and come to rest.
- **AC3** The displays on board and on the platforms are live: next stop with its code while running, the stop itself while standing, minutes to the next train outside. The stop is also spoken.
- **AC4** People are aboard: on the benches, with a phone, in talk, and some holding a strap, hand at the grip.
- **AC5** The hero is in the picture from gate to gate, phone landscape and portrait, tablet and desktop.
- **AC6** Each station has a face of its own (roof, colours, name and code) and what a station has today: hanging signs with the line's colour, train boards, big fans, benches, map, granite floor, tactile strip.
- **AC7** Nothing floats or clips; at most 400 draw calls on the low tier at every station and during the ride.
