# Feature: Menus and start screen as station signs

**Status:** IN PROGRESS
**Owner:** @BudGitH
**Ticket:** PLAY-038
**Created:** 2026-12-25
**Feature tier:** Standard (significant UI)

## What & why

The owner, 2026-12-25: "relook at the UI and the UX of the menu system, make it a little more beautiful, because our environment is a little bit more vibrant and clean ... This also includes when we start up the game itself, when we load, improve that menu. I think that menu is pretty bad, right, and too wordy." And: "on phones they play on two ways: landscape mode and portrait mode ... this is where all the menu issues keep coming up."

Four directions were drawn (`mockups.html`). The owner chose **C, Station signs**, as drawn: the menus read like the signs of an MRT line, every choice is a stop with its picture.

## What was wrong

- The start card on a phone on its side did not show Start without scrolling; five lines of loading steps and a long credit stood above and below it.
- Missions: 49 grey tiles of the same look. Bag: 110 grey placeholders. Pause: one long list of buttons and settings.
- Black panels over a bright town.

## Personas and measure of success

- **Priya & kid** (tablet, phone): a child who cannot read yet picks a hero and presses Play without help.
- **Maya** (phone, one hand, on its side or upright): every menu within one tap, nothing cut off.
- **Sam** (keyboard, screen reader): every stop can be reached and is named.

## Business rules

- The words stay few: a title of at most four words, a stop of the menus at most three. A mission keeps its name, under its picture.
- The azan's credit (CC BY-SA) stays one tap from the start screen (the place button) and stands in the settings behind the pause line, with author, licence, source and changes.
- No sacred place is a button picture for play. No brand: the line is the game's own ("KQ"), no operator's logo.
- What a menu does stays as it was: saving, regions, prayer gates, prices. No new way to lose a game by a stray tap.

## Acceptance criteria

- **AC1 Start.** Title sign, the three heroes as pictures and one big Play are all in view, without scrolling, on every size from 360 x 560 and 667 x 331 up. With a saved game Play says so, and New game asks for a hero.
- **AC2 Loading.** Five stops light up as the town is built; the hero stands at the stop reached; the progress is still told to a screen reader.
- **AC3 Pause** is a line of six stops: Play on, Map, Missions, Bag, Clothes, Settings. How to play, credits, change of region, going to PlayPad and starting over are under Settings.
- **AC4 Missions** are stops with a picture of their place; the one in hand is yellow and first, done ones carry a tick (never colour alone); how many are done is on the sign.
- **AC5 Bag:** what was collected stands first and in colour; what is missing is shown by a few grey shapes and a number, not by a hundred.
- **AC6** Every other sheet (shops, barber, cards, map, wardrobe, prayer) wears the same sign head (on a phone the wardrobe and the mat leave out the code "KQ1": Turn, Save and Cancel need the room), light ground and buttons, with text contrast of 4.5:1 or more.
- **AC7** The menu audit of PLAY-034 passes for every sheet on all six screen sizes; targets are 48 px or more.
- **AC8** The start screen's pictures and font weigh at most 250 KB and never hold up Play; without them (`file://`, slow line) everything can still be read and pressed.
