# Modelling brief (PLAY-037)

Kit: `features/kampung-quest-environment/models/envkit.py` (read it whole, then `b483_set.py`, `shopfit_set.py` and `cook_set.py` as style examples; `show.py` renders, `sheet.py` makes contact sheets, `pack.py <set>` writes the game file). Python: `/root/bpyenv/bin/python` (`import bpy` before the set file). Metres, Z up, front = -Y, origin at the centre of the foot.

**House rule:** first draw a reference page (front, side, plan where it matters, 3/4 of the main pieces, one scale, sizes, palette) as `features/kampung-quest-home-makeover/reference/<set>.png` with a PIL script `draw_<set>.py` beside it (example: `draw_lift.py` and `lift.png`). Look at the photographs first (reference only, never copied into the repository; the pages they stand on are listed in `requirements.md`). Then model, render front / side / 3-4 beside the page, correct, repeat until it matches.

**Style:** cheerful, clean, rounded, slightly simplified but rich in detail, like the game's shops; true sizes; bevels on everything a hand touches; soft things look soft. No brand, no letters except where a mark or an art slot is named, no text on books.

**Rules:** only outward faces matter (the game draws one side: look for holes from the game's camera, about 45 degrees from above and at eye height); nothing may float: every piece rests on or touches another; no two faces in one plane (flicker). Material keys: only those already used in the other set files. Colours in the hex palette of the page. A model's triangles: see each list. Return marks (`m.mark`) where the list says so.
