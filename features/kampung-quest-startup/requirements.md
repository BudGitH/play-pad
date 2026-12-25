# Kampung Quest: a start of seconds (PLAY-039)

**Tier:** Standard. **Date:** 2026-12-25. **Asked by:** the owner: "it shouldn't take more than 5 seconds to load the startup of the game, because right now it's like stuck".

## Why

Before the first picture the page fetched 8.6 MB of zipped scripts, built the whole town (or both holy cities), dressed 35 neighbours and 120 people of the crowd, and compiled 60 to 70 shaders one after the other. While it did that, taps did nothing.

## Acceptance criteria

| #   | Criterion                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | Start can be pressed long before the whole town exists; what stands within 45 m of the hero is complete at that moment.                           |
| S2  | The rest is built during the title card and the play, a few milliseconds per frame. It ends as the same town as a full build (`?stream=0`).       |
| S3  | Goal: under 5 s from choosing a place to an enabled Start on the owner's devices. In the sandbox: at least 3x faster than before, at every speed. |
| S4  | No single piece of loading work blocks the page for long: the bar moves during the script download and the build.                                 |
| S5  | A saved game starts where the player was, with that place built.                                                                                  |
| S6  | A data file that cannot be loaded costs its models, not the game. `file://` works.                                                                |
| S7  | `?still=1` (tests) still builds everything before Start, so pictures and measurements stay repeatable.                                            |

**Personas:** the child who wants to play now (phone, landscape); the parent on an older tablet.

**Out of scope:** the look of the title card, menus, missions, new towns (other branches).
