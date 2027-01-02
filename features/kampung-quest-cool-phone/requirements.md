# Kampung Quest: a cool phone and a smooth start (PLAY-050)

**Tier:** Standard. **Date:** 2027-01-02. **Asked by:** the owner: the phone runs hot while the game is played; it has to work well and keep the phone in a stable condition. And: while the game loads there is a short slowdown, "like a stutter or stuck"; consider loading the place the player is in first and the others one after the other.

## Why it got hot

The game drew the whole town at every refresh of the screen: 60, 90 or 120 times a second, also behind a menu, while paused and with nobody touching it. Heat follows the work done per second, whatever a single picture costs.

## Why it stuttered

The place round the hero was already built first (PLAY-039) and the rest in the background, nearest first. But some pieces of that background work were far too big for one picture (up to 0.8 s on a slow phone), and new surfaces took all their photos to the graphics card in the picture that first showed them.

## Acceptance criteria

| #   | Criterion                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | On a phone or tablet the game draws 30 pictures a second in play, evenly spaced on screens of 60, 90 and 120 Hz.                                                                    |
| C2  | Behind a menu that hides the town, and while paused, it draws 5 a second on every device; on touch devices 15 when nobody has touched it for a minute and nothing goes on.          |
| C3  | The first touch brings the full pace back at the next refresh. A new screen size is drawn at once.                                                                                  |
| C4  | "Keep phone cool" ("Keep tablet cool") in the settings, on at first, can be switched off for up to 60 a second. It is remembered. Computers have no such switch and play as before. |
| C5  | A phone that keeps its 30 is not judged slow: the automatic step down in quality comes under 25 of 30, or under 40 of 60.                                                           |
| C6  | Nothing on the HUD glows without end on touch devices (each glow makes the phone draw the whole screen anew).                                                                       |
| C7  | In the seconds after Start the time the picture stands still is at most half of what it was, measured old against new on a page with a four times slower processor.                 |
| C8  | The finished town is exactly the one a full build makes: same meshes, colliders, seats, places, cast and vehicles.                                                                  |
| C9  | The looks do not change (`effects-looks.js`, photos, models).                                                                                                                       |

**Out of scope:** the temperature of a real phone. It cannot be measured on the build machine; the work per second stands in for it.

**Personas:** the child on a parent's phone, the parent who holds it afterwards.
