"""A sheet of small models for the reference pages: every one from the front, the side, the back and at three quarters, at
one scale a section, with its size and its colours.
    python sheet.py out.jpg "Title" cell:cols:views:name,name[,...] [cell:cols:views:name,...]
`cell` = the room for one view in metres (the scale of the section), `cols` = models side by side, `views` = letters:
f(ront) s(ide) b(ack) q(uarter). A shelf that stands at a wall has no back."""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import show  # noqa: E402

VIEWS = dict(f=("front", 0, 0), s=("side", 90, 0), b=("back", 180, 0), q=("three quarters", 35, 24))
WIDE, MARGIN, HEAD, INK, PAPER = 2000, 30, 40, "#1d3a3a", "#f6f4ee"


def font(size, bold=False):
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf", size)


def turned(m, az, el, at):
    """The model turned to a view, its base on the line `at` (three quarters: its middle where the others have theirs)."""
    ob, pos = show.to_object(m)
    turn = Euler((math.radians(el), 0, 0)).to_matrix() @ Euler((0, 0, math.radians(-az))).to_matrix()
    p = pos @ np.array(turn).T
    lo, hi = p.min(0), p.max(0)
    ob.matrix_world = Matrix.Translation(Vector((at[0] - (lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, at[1] - lo[2]))) @ turn.to_4x4()
    return hi[2] - lo[2]


def section(cell, cols, views, names, reg, tmp):
    """Render one section with a see-through background. Returns the picture, its row height in pixels, the sizes."""
    px = (WIDE - 2 * MARGIN) / (cols * len(views) * cell)
    size = {n: np.ptp(np.concatenate([p["pos"].reshape(-1, 3) for p in reg[n]().flat()]), 0) for n in names}
    row = max(max(s[2], 0.92 * s[2] + 0.24 * s[0] + 0.34 * s[1]) for s in size.values()) + 40 / px
    rows = math.ceil(len(names) / cols)
    s = show.stage((WIDE - 2 * MARGIN, round(rows * row * px)), 18)
    show.material.__defaults__[0].clear()
    bpy.data.objects.remove(bpy.data.objects["g"])
    s.render.film_transparent = True
    for i, n in enumerate(names):
        for k, (_, az, el) in enumerate(VIEWS[v] for v in views):
            x = ((i % cols) * len(views) + k + 0.5) * cell
            turned(reg[n](), az, el, (x, (rows - 1 - i // cols) * row + 6 / px))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type, cam.data.sensor_fit = "ORTHO", "HORIZONTAL"
    cam.data.ortho_scale = cols * len(views) * cell
    cam.location, cam.rotation_euler = (cols * len(views) * cell / 2, -20, rows * row / 2), (math.pi / 2, 0, 0)
    s.collection.objects.link(cam)
    s.camera = cam
    s.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    return Image.open(tmp).convert("RGBA"), row * px, size


def colours(m):
    """The plain colours of a model, most used first."""
    count = {}
    for p in m.flat():
        key, h = show.hexof(p["mat"])
        count[h] = count.get(h, 0) + len(p["pos"])
    return [h for h, _ in sorted(count.items(), key=lambda t: -t[1])][:7]


def page(out, title, sections):
    reg = show.load()
    done = [(cell, cols, views, names, *section(cell, cols, views, names, reg, out + ".png")) for cell, cols, views, names in sections]
    os.remove(out + ".png")
    im = Image.new("RGB", (WIDE, sum(d[4].height + HEAD for d in done) + 84), PAPER)
    d = ImageDraw.Draw(im)
    d.text((MARGIN, 20), title, fill=INK, font=font(28, True))
    y = 74
    for cell, cols, views, names, pic, row, size in done:
        d.text((MARGIN, y + 6), "%s. 1 m = %d px" % (", ".join(VIEWS[v][0] for v in views).capitalize(), pic.width / (cols * len(views) * cell)), fill=INK, font=font(16, True))
        y += HEAD
        im.paste(pic, (MARGIN, y), pic)
        for i, n in enumerate(names):
            x, top = MARGIN + (i % cols) * pic.width / cols, y + (i // cols) * row
            text = "%s  %s m" % (n.split("_", 1)[1].replace("_", " "), " x ".join("%.2f" % v for v in size[n]))
            d.text((x + 4, top + 2), text, fill=INK, font=font(15))
            w = d.textlength(text, font=font(15))
            for k, h in enumerate(colours(reg[n]())):
                d.rectangle((x + 16 + w + k * 18, top + 3, x + 31 + w + k * 18, top + 18), fill="#" + h, outline=INK)
        y += pic.height
    im.save(out, quality=84)


if __name__ == "__main__":
    page(sys.argv[1], sys.argv[2], [(float(c), int(k), v, n.split(",")) for c, k, v, n in (a.split(":") for a in sys.argv[3:])])
