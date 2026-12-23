# PLAY-032 QA report

Date 2026-12-23. Four Claude Haiku 5.5 agents read the diff, one per lens (accuracy, quality, compliance, risk); none ran the browser specs, the building session did.

**Result:** no open CRITICAL or HIGH.

Found by the reviews:

| #   | Sev    | Lens       | Finding                                                                                                  | Resolution                                                                                               |
| --- | ------ | ---------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 1   | HIGH   | accuracy   | The Makkah shuttle was right-hand drive with its door on the left, in right-hand traffic.                | Fixed: `bus()` builds a mirrored left-hand-drive bus, door on the right; the stops moved with it. Tested |
| 2   | MEDIUM | accuracy   | Bicycles and motorcycles leaned out of a bend, not into it; also on `main`.                              | Fixed in `vehicles.js` and `drive-fit.js`; the lean's side is tested                                     |
| 3   | MEDIUM | accuracy   | The town bus was one straight box while it bent: its tail stood 0.26 m outside it.                       | Fixed: `KQ.Sim.Vehicle.bodyBoxes` gives two boxes for a bent bus; unit test                              |
| 4   | LOW    | accuracy   | `rig.hatOff` stays set after getting out; `setHeadPiece` without `low` while seated.                     | Accepted: it counts only in the driving pose, and no screen changes the head piece at the wheel          |
| 5   | LOW    | accuracy   | Two comments and one requirement line did not match the code.                                            | Fixed                                                                                                    |
| 6   | MEDIUM | compliance | The maker's marks needed a credit and a trademark note.                                                  | Added to the credits and the feature record; `decals` takes them off (AC-10)                             |
| 7   | LOW    | risk       | Small objects are made each frame while the hands are fitted; both tiers are downloaded by every device. | Accepted: no measurable change in frame time (finding 21); loading by tier is in `docs/IDEAS.md`         |
| 8   | LOW    | risk       | The number plate on the sheet, "SMB8006S", is in the picture atlas.                                      | Accepted: it is on the owner's sheet; `decals` takes it off                                              |
| 9   | LOW    | quality    | Exports nobody used; door and aisle numbers of the bus stand in two files.                               | Exports removed; the numbers accepted                                                                    |

Found by the building session, most of them in pictures:

| #   | Sev    | Finding                                                                                                                                                                | Resolution                                                                                             |
| --- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 10  | HIGH   | Every hat and tall haircut came through the roof of the Seal, up to 16 cm.                                                                                             | Fixed: hats come off, hair lies flat; every head piece is tested                                       |
| 11  | HIGH   | The hubs of the bus and the lorry could be looked through.                                                                                                             | Fixed: `tools/facing.mjs`; rays in the bus spec                                                        |
| 12  | MEDIUM | A hijab, a songkok or hair stood out of the rider's helmet; also on `main`.                                                                                            | Fixed: the shell grows with the head and its rim stays above the eyes; tested for the boy and the girl |
| 13  | MEDIUM | The heart of SG♥BUS could not be seen on the red bus.                                                                                                                 | Fixed: white on red paint                                                                              |
| 14  | LOW    | The helmet's chin strap ran inside the jaw: black stubs on the cheek; also on `main`.                                                                                  | Fixed: no strap                                                                                        |
| 15  | LOW    | An Alphard in Madinah stood 1.2 m over the footway.                                                                                                                    | Fixed: its spot moved                                                                                  |
| 16  | LOW    | In the test page the first picture after a jump in time can show the road as grass; also on `main`, gone at once.                                                      | Not from this change; `docs/IDEAS.md`                                                                  |
| 17  | HIGH   | From the product review: the V-Strom's wheels were blue all through and its screen hardly showed; the sheet has black spokes, a blue rim edge and a tall clear screen. | Fixed in `vstrom_model.py` and `vehicle-traced.js`; compared side by side in `screens/game-match.jpg`  |
| 18  | LOW    | The round vents in the wheels of the lorry and the bus were thinned away or left as slivers.                                                                           | Fixed: `game.py` holds them; both tiers show them                                                      |
| 19  | LOW    | The sheets show a rear-view mirror in the Seal, the Alphard and the Dyna; no cab had one.                                                                              | Added                                                                                                  |
| 20  | LOW    | White specks in the top corners of the Dyna's cab: the lining tore there when it was thinned out.                                                                      | `game.py` holds its borders; hairlines are left in the light version, seen only from close by          |
| 21  | LOW    | A bus that waited in a bend folded its bellows again in every frame: 0.3 ms of a 10 ms frame.                                                                          | Fixed: it folds only when the bend changes; checked in the AC-5 joint test (20 folds before, 0 now).   |
