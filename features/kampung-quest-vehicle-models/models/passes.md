# Vehicles: passes

Built with Blender 5.3 as a Python module on the build machine; the paid Blender Worker was not used.

1. **Reference.** Views cut from the three sheets, scaled, conflicts measured (`reference.md`).
2. **Seal and Alphard** traced as one skin each from sections; lamps, grille, doors and glass cut in along traced lines.
3. **Dyna, SG Bus and V-Strom.** New kit parts for flat panels, tubes and hulls. The bus was traced from sheet C.
4. **Clean-up.** Beads of light on long flat panels came from thin grid cells: rows are now set closer where the surface bends, and wide columns are squeezed before triangulating. Lining that came through the skin is found by `poke.py` and left out. The Dyna's roof folded back on itself at the ridge's front end: the ridge starts further back.
5. **Drivers.** Real heroes exported in solved poses; seats, floors, wheels and dashes moved until nothing touched.
6. **Preview round.** Turntables, motion clips and colour line-ups. `poke.py` found the bus floor running through the tyres and a black lip under the tail: the floor is now narrow between the wheels and ends before the tail rises.

7. **Approved by the owner (2026-12-23), badges kept.** Light meshes for the game, two tiers each: `game.py <model>` (evaluate, thin with `tools/simplify.mjs`, turn outward with `tools/facing.mjs`, compare the outline), then `pack.py <model>` writes `games/kampung-quest/js/figures/vehicle-data-<model>.js`. `WORK` is the scratch folder for both.
8. **In the game.** Hub caps of the bus and the lorry were looked through from outside: they were wound inside out and the wheel-house was drawn on both sides. Every piece is now turned outward by what can be seen of it, and the wheel-house faces the wheel only. Then a check for loose pieces: the Alphard's seats got frames, the Seal's screen an arm and the bus's door rails brackets.
9. **Second look beside the sheets.** Every game model next to its sheet (`screens/game-match.jpg`). The V-Strom had wheels blue all through: now black spokes with a blue rim edge, and a screen that can be seen. The vents in the Dyna's and the bus's wheels had been thinned away: `game.py` now counts small black parts on a wheel six times. The Seal's paint and the bus's green were measured against the sheets and left at the approved values: in the game's daylight the bus is paler than its picture, with a hue of 76° against 80° for the sheet's own swatch (#A6E22E). The Seal, the Alphard and the Dyna got the rear-view mirror that their sheets show, and the lorry's lining is held harder at its borders (`LINING`), or daylight comes in where it tears.
