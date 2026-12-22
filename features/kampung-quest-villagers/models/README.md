# How the villagers are made

1. **Trace.** The front and side outlines of each figure on the sheet are stored as pixel rows in `traces.json` (`at` = where the figure stands on the sheet). The sheet itself is not in the repo.
2. **Kit.** `python3 models/kit.py` (Blender as a Python module) takes the hero-style body and cuts every garment, hair style, hat and extra from it, with bone weights, baked soft light and the skin each piece hides. It writes `js/figures/villager-kit-data.js` once for all ten.
3. **Fit.** `node tools/fit.mjs [dir]` bends the kit to each outline and writes `js/figures/villager-builds.js` (small tables). Add a directory to get overlay pictures.
4. **Look.** `js/figures/villager-cast.js` says who wears what: pieces, colours, prints, face. `villager-paint.js` and `villager-face.js` draw the picture on it.
5. **Check.** `tools/export.mjs`, then `python3 models/compare.py <sheet.png> <export-dir> <out.png>`: the sheet as aligned image planes against the drawn mesh, front and side, orthographic.

A new outfit is a row in `villager-cast.js`; a new garment is a piece in `kit.py`; a new person is a trace, a row in `fit.mjs`, a row in the cast and one in `js/sim/villagers.js`.
