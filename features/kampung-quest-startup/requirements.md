# Kampung Quest: a start of seconds (PLAY-039)

**Tier:** Standard. **Date:** 2026-12-25. **Asked by:** the owner: "it shouldn't take more than 5 seconds to load the startup of the game, because right now it's like stuck".

## Why

Before the first picture the page fetched 8.6 MB of zipped scripts, built the whole town (or both holy cities), dressed 35 neighbours and 120 people of the crowd, and compiled 60 to 70 shaders one after the other. While it did that, taps did nothing.

## Acceptance criteria

| #   | Criterion                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | Start can be pressed long before the whole town exists; what stands within 40 m of the hero is complete at that moment.                           |
| S2  | The rest is built during the title card and the play, a few milliseconds per frame. It ends as the same town as a full build (`?stream=0`).       |
| S3  | Goal: under 5 s from choosing a place to an enabled Start on the owner's devices. In the sandbox: at least 3x faster than before, at every speed. |
| S4  | No single piece of loading work blocks the page for long: the bar moves during the script download and the build.                                 |
| S5  | A saved game starts where the player was, with that place built.                                                                                  |
| S6  | A data file that cannot be loaded costs its models, not the game. `file://` works.                                                                |
| S7  | `?still=1` (tests) still builds everything before Start, so pictures and measurements stay repeatable.                                            |

**Personas:** the child who wants to play now (phone, landscape); the parent on an older tablet.

**Out of scope:** the look of the title card, menus, missions, new towns (other branches).

## Second round (PLAY-041, 2026-12-25)

The new towns (PLAY-036) made a start in Singapore about 28% slower on a slow device, and nothing had noticed.

| #   | Criterion                                                                                                                                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S8  | A first visit on a slow phone (3x slower CPU, 10 Mbit/s, 60 ms delay) needs at least 2 s less than `main` before the change; a return visit is faster too.                                                 |
| S9  | The built town is the same as before, mesh for mesh.                                                                                                                                                       |
| S10 | What is fetched and what stands before Start has a budget (code, models, photos, corners) that a test holds; a model set that the start needs and that is asked for late fails the same test.              |
| S11 | A returning player sees the hero from behind: at least 3 m of room for the camera at a save with a wall to the south (a void deck, the door of Block 483). Facing north stays the choice where it is free. |

How: a batch notes its shapes and writes their corners only when the mesh is made (far meshes: after Start); the kit all people are made of is fetched beside the models instead of before the scripts run; relief photos (normals, roughness) come after Start, a flat stand-in until then; only models within 40 m are waited for (S1 said 45 m in the first round). The kit of the people is the exception to S6: without it nobody can be built, so after four tries the error card with "Reload" is shown, as when its script tag failed.

Looked at and left out: one packed script file (about 0.5 to 1 s on a slow line, but a generated file that every branch changes) and hashed addresses for the scripts (0.1 to 0.3 s on a return visit).

## Third round (PLAY-042, 2026-12-25)

The owner: "we need to hit 5 seconds". Together with the packed scripts (`features/kampung-quest-publish-pack/`).

| #   | Criterion                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S12 | On the simulated slow phone a start takes about 5 s on a first visit and less on a return.                                                                                          |
| S13 | Scenery nobody can see at Start is not worked out before it: the floors of far tower blocks, the finish of shop rooms, the leaves of far trees, the shade under roofs, wall stains. |
| S14 | The finished town is the same as a full build, mesh for mesh, trees and other repeated things included.                                                                             |

How: `Batch.later(box, fn)` keeps such shapes, `Stream.sortEarly` has them done first after Start and plans the meshes anew. Dani's body and the helmets come beside the models instead of in the scripts; photos are asked for after the first models; the default hero is dressed once, not twice.
