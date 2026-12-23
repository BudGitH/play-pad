# Helmets: passes

Built with Blender 5.3 as a Python module on the build machine; the paid Blender Worker was not used.

1. **Blockout and detail** of all four from the sheet; compared in front, side and back.
2. **In the game, on all three heroes.** Found: ears through the globe, the window cutting the smile, a patchy fringe, Dani bald at the back under the fire helmets. Fixed: a wider shell with the pods over the ears, a deeper window, hair not pressed in a globe, a longer nape.
3. **Clean-up.** The shell came through the collar in a scalloped line, the lining through the crown, a pod's inside showed in the window, the dragon's pupils and nostrils faced inwards. Fixed; the crown is rounder.

Rebuild: `python helmets_model.py [out-dir]` writes `games/kampung-quest/js/figures/helmet-data.js`; with a folder it also writes the renders and `helmets.blend`. `python compare.py <out-dir>` compares them with the sheet.
