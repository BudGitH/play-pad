"""Compare the clay renders with the reference planes: outline error per view and one sheet to look at.

Run: python compare.py <render-dir>   (after helmets_model.py <render-dir>)
"""
import os
import sys

from PIL import Image, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
REF, OUT = os.path.join(HERE, "../reference/planes"), sys.argv[1]
KINDS = ["helm_fire", "helm_dragon", "helm_space", "helm_cat"]
VIEWS = ["front", "side", "back", "three", "rear", "low"]
sheet = Image.new("RGB", (500 * 6, 800 * 4), "#dfe6ee")
for j, kind in enumerate(KINDS):
    for i, view in enumerate(VIEWS):
        im = Image.open(os.path.join(OUT, "%s-%s.png" % (kind, view)))
        sheet.paste(im, (i * 500, j * 800 + 400), im)
        ref = os.path.join(REF, "%s-%s.png" % (kind, view))
        if not os.path.exists(ref):
            continue
        plane = Image.open(ref).convert("RGB").resize((500, 400))
        sheet.paste(plane, (i * 500, j * 800))
        a = im.split()[3].point(lambda v: 255 if v > 127 else 0)
        white = Image.new("RGB", plane.size, "#ffffff")
        b = ImageChops.difference(plane, white).convert("L").point(lambda v: 255 if v > 8 else 0)
        # white parts inside the drawing are filled in from the outside
        from PIL import ImageDraw
        hole = b.copy()
        ImageDraw.floodfill(hole, (0, 0), 128)
        b = hole.point(lambda v: 0 if v == 128 else 255)
        off = ImageChops.difference(a, b).histogram()[255]
        print("%s %s: outline differs on %.1f %% of the drawn area" % (kind, view, 100 * off / b.histogram()[255]))
sheet.save(os.path.join(OUT, "compare.png"))
