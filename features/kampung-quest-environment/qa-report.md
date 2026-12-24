# PLAY-033 QA report

Date 2026-12-24. Three Claude Haiku 5.5 agents read the diff, one per lens (accuracy, quality, compliance); the building session did the risk lens itself and ran every browser spec.

**Result:** no open CRITICAL or HIGH.

Found by the reviews:

| #   | Sev    | Lens       | Finding                                                                                                          | Resolution                                                                                                               |
| --- | ------ | ---------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | MEDIUM | accuracy   | Pray pressed, or an azan card shown, while the hero is being served took the hero's hold away.                   | Fixed: the prayer waits for the scene (`waitForScene`), a visit ends first; tested in `-visits`                          |
| 2   | MEDIUM | accuracy   | A stall sold at 07:00 while nobody was there (AC-10).                                                            | Fixed: a closed counter says when it opens; tested                                                                       |
| 3   | LOW    | accuracy   | Hotel fronts and the station's date kiosk have no till.                                                          | Accepted: painted fronts are scenery, not open shops                                                                     |
| 4   | MEDIUM | quality    | Dead rows and exports: `playground` labels, `G.Services.play`, `P.Env.anchor / has / box` and five smaller ones. | Removed                                                                                                                  |
| 5   | MEDIUM | quality    | Draw-call tests started at zero, so a page that drew nothing passed; the playground test did not list its rides. | Fixed: a frame must have been drawn, the expected ids are listed                                                         |
| 6   | LOW    | quality    | A condition in the stores spec that is always true, two weak unit tests, headers out of date.                    | Fixed                                                                                                                    |
| 7   | LOW    | quality    | `games/kampung-quest/CLAUDE.md` names the deleted `holy-facade.js`.                                              | Fixed                                                                                                                    |
| 8   | LOW    | quality    | Boot helpers are copied across four specs.                                                                       | Accepted; in `docs/IDEAS.md`                                                                                             |
| 9   | MEDIUM | compliance | One photograph's "Copyrighted free use" and 130 share-alike photographs need a clear note.                       | Fixed in `reference.md` and `assets/CREDITS.md`: looked at only, no photograph is in the game; names stay as attribution |
| 10  | LOW    | compliance | "Mind the gap" is an operator's phrase; sign names called "made up" though two are real places; a spelling.      | Fixed                                                                                                                    |
| 11  | none   | risk       | Untrusted input is the save only: new fields are cleaned (`KQ.Sim.Save`), text goes in by `textContent`.         | Nothing to fix; the late set is a script tag from the game's own folder                                                  |

Found by the building session, in pictures or by a probe:

| #   | Sev    | Finding                                                                                                                     | Resolution                                                                                          |
| --- | ------ | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 12  | HIGH   | Shop rooms were flat and pale (the owner: "bleagh").                                                                        | Rebuilt: floor, dado, papered walls, pictures, ceilings, lamps, furniture by trade; tested per room |
| 13  | HIGH   | Domes, lantern caps and gate lamps were inside out and could not be seen.                                                   | Fixed: `envkit.lathe` turns the skin outward                                                        |
| 14  | HIGH   | The fast train stood still in Madinah.                                                                                      | Fixed; both directions are tested                                                                   |
| 15  | HIGH   | Pray pressed while a visit's card was tucked away left the hero locked.                                                     | Fixed: the visit ends first; tested                                                                 |
| 16  | HIGH   | Scripted standing spots and the slide met the push-out: the hero was shoved off chair, scale and slide.                     | Fixed: rides and visits are exempt while they run and end on free ground; tested                    |
| 17  | MEDIUM | Barbers stood in the wall, the way to the barber ended four metres from the chair, and a visit was only a menu.             | Fixed: the barber is a visit from the towel to the mirror                                           |
| 18  | MEDIUM | The cap stayed on under the scissors.                                                                                       | Fixed: `F.Hats.offIn`, `rig.hatOff = "chair"`                                                       |
| 19  | MEDIUM | Wide sitters hung 4 cm over the hawker's stools, thighs in the table; also on `main`, where the probe never found a stool.  | Fixed: a round seat is a round seat in `seat-fit.js`; the probe says when it finds none             |
| 20  | MEDIUM | The camera of a visit looked at the back of a shelf or a half-closed shutter.                                               | Fixed: free sight is part of choosing the place                                                     |
| 21  | MEDIUM | The outer walls of the Haram were much darker than in the photographs; the plaza lost brightness against `main`.            | Fixed: lighter stone and paving; `-looks` holds the brightness                                      |
| 22  | MEDIUM | The second column of the haircuts was cut off on wide screens; also on `main`.                                              | Fixed in `styles.css`                                                                               |
| 23  | MEDIUM | Children playing blocked the lane of the ponies.                                                                            | Fixed: `LANES` in `crowd-zones.js` are kept clear                                                   |
| 24  | LOW    | Floating parts, room linings that fought with walls, floors facing down, lamps dark by day, blotchy wall pictures.          | Fixed; grounding and interior probes                                                                |
| 25  | LOW    | Four trades had a visit but no shop, wrong plurals, card words that named another thing.                                    | Fixed; `shop-visit.test.mjs` walks every trade and every word                                       |
| 26  | LOW    | The bus took longer to come round after the road got longer.                                                                | Fixed: it makes up time out of sight                                                                |
| 27  | LOW    | Three older browser tests passed only because the playground used to be empty, and one (`-ac`, "KeyW") presses no real key. | The three now stage a quiet corner; the fourth is in `docs/findings-ledger.md`                      |

Not covered: a real phone or iPad (frame times here are a software renderer at 4x throttle), and the sound of the kitchens and the clinic by ear.
