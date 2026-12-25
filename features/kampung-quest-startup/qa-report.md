# PLAY-039 QA report

Date 2026-12-25. Two Claude Haiku 5.5 agents read the diff (accuracy + risk, quality + compliance); neither ran the browser specs, the building session did.

**Result:** no open CRITICAL or HIGH.

| Sev  | Finding                                                                                                                      | Resolution                                                                                                        |
| ---- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| HIGH | A lost `env-data-town`, `-green` or `-play` stopped the boot (skyline, hens, swings)                                         | Fixed: such a model is an empty geometry (`env-kit.js`); in the spec                                              |
| HIGH | Without the crowd's bodies, traffic and drop-offs threw on every try                                                         | Fixed (`crowd.js`, `crowd-walkers.js`); in the spec                                                               |
| HIGH | One lost vehicle file leaves out all vehicles                                                                                | Accepted: four tries over 3 s first; the vehicles share one atlas and half a fleet would break missions           |
| HIGH | Found by CI: an automatic step down in quality had to build its shaders during play                                          | Fixed: the low tier's shaders are the last step of the stream (`shaders` in `boot-stream.js`); AC-14 test         |
| HIGH | Found by CI: on a slow device the last step took one frame per few shaders, and no step down in quality came before it ended | Fixed: as many per frame as its time allows, the tier in play first; stepping down is allowed once they are built |
| MED  | People could stand where a car was parked later                                                                              | Fixed: the spots are looked through again after the vehicles                                                      |
| MED  | A new game over an old save began where nothing was built yet                                                                | Fixed: `BootStream.hurry`; in the spec                                                                            |
| MED  | `env-data-try.js` was asked for without its hash but may now be cached for a year                                            | Fixed: through `KQ.Files`                                                                                         |
| MED  | One task that threw ended the whole stream                                                                                   | Fixed: it costs itself only                                                                                       |
| MED  | Header of the spec claimed a check that is not there                                                                         | Fixed                                                                                                             |
| LOW  | Unused `Stream.active`, a shadowed name, a long comment line                                                                 | Fixed                                                                                                             |
| LOW  | A neighbour who is asked for early is made on the spot (a hitch of some 30 ms)                                               | Accepted                                                                                                          |
| LOW  | No time limit for a file that hangs                                                                                          | Accepted: Start waits only for the sets near the hero, as it waited for every script before                       |

Found by the building session: a model batch made before its data arrived lost three small meshes in `?still=1` (fixed, census equal to `main`); scenery held back for its shader took a minute to appear at 1.5 frames a second (fixed: more per frame where frames are slow).

# PLAY-041 QA report (second round)

Date 2026-12-25. One Claude Sonnet 5.6 agent (accuracy + risk) and one Claude Haiku 5.5 agent (quality + compliance) read the diff; the building session ran the specs.

**Result:** no open CRITICAL, HIGH or MED.

| Sev  | Finding                                                                                                     | Resolution                                                                                     |
| ---- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| HIGH | Found by the wider specs: lab pages that build figures from the script tags had no kit (11 tests)           | Fixed: `LATE` in `audit-lib.mjs`                                                               |
| MED  | The camera test checked the distance only, not that the camera is behind                                    | Fixed: it checks the bearing too                                                               |
| MED  | The kit of the people is an exception to "a lost file costs its models, not the game", not written anywhere | Documented (requirements, spec header); four tries, then the error card, as before             |
| MED  | A comment in `geo.js` named the wrong maker of a kind of prim                                               | Fixed                                                                                          |
| LOW  | Wood in the home stayed without relief when the player went home before the photo had come                  | Reproduced (1x1 on the GPU for good), fixed: `P.Tex.copy`; checked by reading the texture back |
| LOW  | Four statements in the docs that were loose or did not agree                                                | Fixed                                                                                          |
| LOW  | `blockedBy` would not end for a collider without limits                                                     | Accepted: there is none; the map edge is made of finite ones                                   |
