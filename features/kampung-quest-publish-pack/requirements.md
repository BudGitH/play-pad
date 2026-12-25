# Kampung Quest: scripts packed when the site is published (PLAY-042)

**Tier:** Standard. **Date:** 2026-12-25. **Asked by:** the owner: "yes, bundle the script files, we need to hit 5 seconds".

## Why

The game is about 480 small scripts. A phone asks for each of them on every visit (they are always checked for a newer version), and they carry their comments along. On a slow phone that is 1.5 s of a start of 8.6 s.

## Acceptance criteria

| #   | Criterion                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B1  | The published game asks for at most 18 scripts before Start; each has an address that a browser may keep for good, or a cache rule of its own.               |
| B2  | The town that the published game builds is the same as that of the sources, in both places, with no error.                                                   |
| B3  | On a slow phone (3x slower CPU, 10 Mbit/s, 60 ms delay) a start needs at least 1 s less than before, on a first visit and on a return.                       |
| B4  | The sources stay as they are: they run without a build, from `file://` too. Nothing generated is committed.                                                  |
| B5  | A page that the build does not understand stops it, and the last good release stays up. New scripts need no change of the build: it reads the tags in order. |
| B6  | The rest of the site is published unchanged. What `_redirects` hides from visitors is not published at all.                                                  |
| B7  | It can be taken back at once: without the build command Cloudflare publishes the sources, as before.                                                         |

**Personas:** the child who wants to play now (phone); the parent on an older tablet.

**Risks:** minifying changes code. Names at the top level are kept, no syntax is made older, and the browser specs below run on the result.

## How it is switched on

Cloudflare Pages, project `play-pad`: build command `npm run build`, output folder `dist`, variable `NODE_VERSION` = 22. The merge alone changes nothing for visitors; the setting does. To go back, empty both fields and deploy again.
