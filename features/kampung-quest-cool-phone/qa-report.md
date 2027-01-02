# QA report: Kampung Quest, a cool phone and a smooth start (PLAY-050)

**Run at:** 2027-01-02. **Overall result:** PASS

| Lens                 | Result | Findings                   | After the fixes                     |
| -------------------- | ------ | -------------------------- | ----------------------------------- |
| ACCURACY and QUALITY | PASS   | 3 MED (tests), 2 LOW       | fixed                               |
| COMPLIANCE and RISK  | PASS   | 2 LOW                      | fixed                               |
| Own look and specs   | FAIL   | 2 HIGH, 1 MED, 1 test rule | fixed, each with a test or a re-run |

## What was measured

A phone-like page on the build machine, old against new. Pictures were counted, not painted.

| Work per second (hawker centre)              | Before         | After         |
| -------------------------------------------- | -------------- | ------------- |
| Pictures: walking / menu, paused / alone     | 60 / 60 / 60   | 30 / 5 / 15   |
| Million triangles: walking / standing / menu | 91 / 36 / 37   | 29 / 18 / 3   |
| Main thread busy: walking / standing / menu  | 50 / 38 / 37 % | 29 / 22 / 9 % |

| After Start, processor four times slower | Before     | After     |
| ---------------------------------------- | ---------- | --------- |
| 3 s on the title screen: standing still  | 8.2 s      | 3.2 s     |
| longest standstill / longer than 0.25 s  | 1.3 s / 16 | 0.5 s / 4 |
| Start tapped at once: standing still     | 10.7 s     | 5.0 s     |
| longest standstill / longer than 0.25 s  | 1.4 s / 23 | 0.8 s / 6 |

"Standing still" adds up what every picture took beyond 0.1 s. The far town is complete after 29 s instead of 20 s on that page, because it takes less of each picture. **Not measured:** the temperature and the battery of a real phone.

## Findings that changed something

- **HIGH, own look:** photos were sent before the sky and the grass came into the picture, so a player who tapped Start at once saw a black sky for longer than before. What Start left out comes before all other work now, the largest first.
- **HIGH, own look:** the ninth setting broke the two columns on a phone on its side. Five rows on touch devices, and the two wide choices stand side by side. The spec checks that all of it fits on the screen.
- **MED, spec:** the glows end now, so `tests/kq-hud-probe.mjs`, which waited for every animation that ends, waited for them too. It waits for those that run once.
- **MED, accuracy:** the new spec had no lower bound for pictures in play, did not try a full menu while the game goes on, and did not notice if a long build became one piece again. All three are tested now.
- **HIGH, CI:** the "slow device" test found a shader built during play. A street event that comes by chance brought it (a butterfly); the old version has the same gap, later in the game. The things of the events, and the shadow shaders of the tier in play, are prepared after Start now; the new spec calls every event.
- **HIGH, CI:** where a picture takes about a second (no graphics card), the far town needed longer than before, 107 s against 82 s here, and the "slow device" test gave up at 100 s. Above 0.4 s a picture, photos and building share one picture now and may take more of it: 54 s against 77 s. Phones are faster than that and keep the small steps.
- **LOW:** the arrow over a near target bobbed without end; near and whole leaves of a tree were drawn together for some pictures; a comment line too long.

## Changed expectations of older tests

- `kampung-quest-startup.spec.mjs`: the code budget before Start goes from 5590 to 5610 KB (+0.4 %, 5605 used). The streamed town now has the animals to ride, so the full build it is compared with makes them too.

## Left as it is

- On a very slow phone some pieces still take 0.1 to 0.2 s (a neighbour, a vehicle), and a new shader is read in the picture that first shows it.
- The title screen draws every sixth refresh at half size, as before.
