"""Draws the reference page of the East-West Line trains (Alstom Movia R151) and platform: r151.png beside this file.
    python draw_r151.py
Every shape is our own drawing from measured proportions of photographs (which are not in the repository). No operator
logo, no car numbers. Metres; x along the car (cab at +x), y across (-y = platform side), z up from the rails."""
import math
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
S = 130  # pixels a metre: the one scale of the car drawings
W, H = 2400, 3560
INK, PAPER, GRID, SOFT = "#22303a", "#f6f4ee", "#d9d5ca", "#6b7680"

PAL = [("body white", "e9ebe9"), ("red line", "e8433a"), ("green line", "1fb04a"), ("window band", "23272e"),
       ("roof", "333b4c"), ("underframe", "63666d"), ("bogie", "26282b"), ("glass", "5a6b7a"), ("lining", "e8eaea"),
       ("floor", "808285"), ("skirting", "3a3d42"), ("seat green", "3fc04a"), ("priority seat", "1f9e86"),
       ("strap band", "4a474c"), ("steel", "b9bec3"), ("lamp", "fff4d8"), ("display", "0d1116"),
       ("vault cream", "e8e2d8"), ("vault rib", "cfc4b8"), ("beam pink", "a8665f"), ("screen green", "2f7456"),
       ("granite", "97928d"), ("sign", "10242a"), ("code green", "1fa84c")]
C = {n: "#" + h for n, h in PAL}

im = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(im)


def font(n, bold=False):
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf", n)


def text(x, y, t, n=18, bold=False, fill=INK, anchor="la"):
    d.text((x, y), t, font=font(n, bold), fill=fill, anchor=anchor)


def head(x, y, t):
    text(x, y, t, 26, True)
    d.line((x, y + 36, W - 40, y + 36), fill=INK, width=2)


def dim(x0, y0, x1, y1, label):
    """A dimension line with end ticks."""
    d.line((x0, y0, x1, y1), fill=SOFT, width=1)
    vert = abs(x1 - x0) < 1
    for x, y in ((x0, y0), (x1, y1)):
        d.line((x - 6, y, x + 6, y) if vert else (x, y - 6, x, y + 6), fill=SOFT, width=1)
    if vert:
        text(x0 + 8, (y0 + y1) / 2, label, 15, fill=SOFT, anchor="lm")
    else:
        text((x0 + x1) / 2, y0 + 5, label, 15, fill=SOFT, anchor="ma")


class View:
    """A flat view: world (u, v) metres to page pixels."""

    def __init__(self, ox, oy, s=S, flip=False):
        self.ox, self.oy, self.s, self.flip = ox, oy, s, flip

    def p(self, u, v):
        return (self.ox + (-u if self.flip else u) * self.s, self.oy - v * self.s)

    def poly(self, pts, fill=None, line=INK, width=2):
        q = [self.p(*a) for a in pts]
        d.polygon(q, fill=fill, outline=line, width=width)

    def rect(self, u0, v0, u1, v1, fill=None, line=INK, r=0, width=2):
        (a, b), (c, e) = self.p(u0, v0), self.p(u1, v1)
        box = (min(a, c), min(b, e), max(a, c), max(b, e))
        d.rounded_rectangle(box, r * self.s, fill=fill, outline=line, width=width)

    def path(self, pts, fill=INK, width=2):
        d.line([self.p(*a) for a in pts], fill=fill, width=width, joint="curve")

    def circle(self, u, v, r, fill=None, line=INK, width=2):
        x, y = self.p(u, v)
        d.ellipse((x - r * self.s, y - r * self.s, x + r * self.s, y + r * self.s), fill=fill, outline=line, width=width)


# ------------------------------------------------------------------ the car's lines (shared by the views)
DOORS, GAP, FLOOR, WALL = (-3.4, 3.4), 0.75, 0.6, 1.48


def stepped(x, normal, at_door, a=1.02, b=0.82):
    """The height of a stripe at x: `at_door` within b of a door centre, `normal` beyond a."""
    t = min(abs(x - q) for q in DOORS)
    k = min(1, max(0, (a - t) / (a - b)))
    return normal + (at_door - normal) * k


def green(x):
    return stepped(x, 1.38, 1.05)


def red(x):
    return stepped(x, 2.50, 2.63)


XS = sorted({-5.65, 5.1} | {q + s * e for q in DOORS for s in (-1, 1) for e in (0.75, 0.82, 1.02) if -5.65 < q + s * e < 5.1})


def band(v, lo, hi, fill, xs=XS):
    v.poly([(x, lo(x)) for x in xs] + [(x, hi(x)) for x in reversed(xs)], fill, fill)


# cab nose profile: height, x at the centre, x at the side, half width, half width of the black
NOSE = [(0.60, 5.74, 5.52, 1.44, 0.00), (0.95, 5.80, 5.58, 1.47, 0.00), (1.15, 5.79, 5.57, 1.48, 0.62),
        (1.35, 5.76, 5.56, 1.48, 1.00), (1.70, 5.68, 5.50, 1.48, 1.14), (2.20, 5.52, 5.36, 1.48, 1.20),
        (2.60, 5.36, 5.20, 1.48, 1.20), (2.95, 5.20, 5.04, 1.48, 1.17), (3.10, 5.11, 4.95, 1.48, 1.14),
        (3.25, 5.00, 4.84, 1.47, 1.08), (3.40, 4.87, 4.73, 1.40, 0.96), (3.50, 4.74, 4.66, 1.22, 0.80),
        (3.55, 4.66, 4.62, 0.90, 0.60)]


def side(v):
    """The platform side of the end car, cab at +x."""
    # roof, air-con boxes, body
    v.poly([(-5.65, 3.25), (4.84, 3.25), (4.73, 3.40), (4.62, 3.55), (-5.65, 3.58)], C["roof"])
    for a, b in ((-3.7, -1.3), (1.0, 3.4)):
        v.rect(a, 3.53, b, 3.70, C["roof"], r=0.06)
        for i in range(8):
            u = a + 0.3 + i * (b - a - 0.6) / 7
            v.path([(u, 3.58), (u, 3.66)], SOFT, 2)
    nose = [(x, z) for z, _, x, *_ in NOSE if z <= 3.25]
    v.poly([(-5.65, 0.6), (nose[0][0], 0.6)] + nose[1:] + [(-5.65, 3.25)], C["body white"])
    band(v, lambda x: green(x), lambda x: green(x) + 0.1, C["green line"])
    band(v, lambda x: green(x) + 0.1, red, C["window band"])
    v.poly([(5.1, green(5.1) + 0.1), (5.28, 1.5), (5.34, 1.9), (5.22, 2.35), (5.1, 2.5)], C["window band"], C["window band"])
    band(v, red, lambda x: red(x) + 0.1, C["red line"])
    for a, b in ((-5.35, -4.45), (-2.3, 2.3)):
        v.rect(a, 1.6, b, 2.4, C["glass"], r=0.12)
    for q in DOORS:
        for s in (-1, 1):
            leaf(v, q + s * 0.375, 0.6)
    # cab door, its window and grab rails
    v.rect(4.45, 0.62, 5.0, 2.45, None, SOFT, r=0.04)
    v.rect(4.55, 1.65, 4.9, 2.3, C["glass"], r=0.12)
    for u in (4.4, 5.05):
        v.path([(u, 0.8), (u, 1.9)], C["steel"], 4)
    # underframe, bogies, coupler
    v.rect(-5.55, 0.34, 5.55, 0.6, C["underframe"])
    v.rect(-2.3, 0.16, 2.3, 0.36, C["bogie"])
    for b in (-3.9, 3.9):
        v.rect(b - 1.05, 0.3, b + 1.05, 0.48, C["bogie"], r=0.05)
        for w in (-0.6, 0.6):
            v.circle(b + w, 0.36, 0.21, C["bogie"])
            v.circle(b + w, 0.36, 0.08, C["underframe"])
    v.rect(5.55, 0.34, 5.85, 0.52, C["bogie"])


def leaf(v, cx, z0, edge=True):
    v.rect(cx - 0.375, z0, cx + 0.375, z0 + 1.9, C["body white"])
    v.rect(cx - 0.375, 1.05, cx + 0.375, 1.14, C["green line"], C["green line"])
    v.rect(cx - 0.375, 1.14, cx + 0.375, z0 + 1.9, C["window band"])
    v.rect(cx - 0.21, 1.52, cx + 0.21, 2.33, C["glass"], "#d8dde0", r=0.11)


def front(v, cab=True):
    """Seen from +x (cab) or from -x (the gangway end)."""
    outline = [(-w, z) for z, _, _, w, _ in NOSE] + [(0, 3.58)] + [(w, z) for z, _, _, w, _ in reversed(NOSE)]
    v.poly(outline, C["body white"])
    if cab:
        black = [(-b, z) for z, *_, b in NOSE if z > 1.0] + [(b, z) for z, *_, b in reversed(NOSE) if z > 1.0]
        v.poly([(-0.3, 1.02)] + black + [(0.3, 1.02)], "#14171b")
        for s in (-1, 1):
            v.poly([(s * 0.52, 1.75), (s * 1.1, 1.85), (s * 1.08, 2.8), (s * 0.52, 2.85)], "#2a333d", "#3b4652")
            v.poly([(s * 0.80, 1.34), (s * 1.03, 1.55), (s * 1.06, 1.45), (s * 0.90, 1.30)], C["lamp"])
            v.path([(s * 0.75, 1.8), (s * 0.95, 2.5)], SOFT, 3)
        v.path([(-0.45, 1.05), (-0.45, 2.9), (0.45, 2.9), (0.45, 1.05)], "#46505a", 2)
        v.rect(-0.55, 3.02, 0.55, 3.24, "#0a0c10", SOFT)
        text(*v.p(0, 3.13), "dest", 15, fill="#ffb347", anchor="mm")
    else:
        v.rect(-1.0, 0.6, 1.0, 3.05, C["bogie"], r=0.15)
        v.rect(-0.7, 0.6, 0.7, 2.6, C["lining"])
    v.rect(-1.42, 0.34, 1.42, 0.6, C["underframe"])
    v.rect(-1.05, 0.16, 1.05, 0.36, C["bogie"])
    for s in (-1, 1):
        v.rect(s * 0.66, 0.15, s * 0.80, 0.57, C["bogie"])
    v.rect(-0.22, 0.34, 0.22, 0.54, C["bogie"])
    v.rect(-0.9, 3.55, 0.9, 3.70, C["roof"], r=0.05)


def quarter(ox, oy):
    """Three quarters, from the platform side and ahead: the same polygons turned and painted far to near."""
    az, el = math.radians(38), math.radians(18)

    def pr(x, y, z):
        u = x * math.cos(az) + y * math.sin(az)
        depth = -x * math.sin(az) + y * math.cos(az)
        return (ox + u * S, oy - (z * math.cos(el) + depth * math.sin(el)) * S)

    def poly(pts, fill, line=INK, w=2):
        d.polygon([pr(*p) for p in pts], fill=fill, outline=line, width=w)

    y = -WALL

    def sband(lo, hi, fill, line=None):
        poly([(x, y, lo(x)) for x in XS] + [(x, y, hi(x)) for x in reversed(XS)], fill, line or fill, 1)

    # roof
    for (z0, w0), (z1, w1) in zip(((3.25, 1.47), (3.40, 1.40), (3.55, 0.9)), ((3.40, 1.40), (3.55, 0.9), (3.58, 0))):
        for s in (1, -1):
            poly([(-5.65, s * w0, z0), (4.75, s * w0, z0), (4.66, s * w1, z1), (-5.65, s * w1, z1)], C["roof"], C["roof"])
    for a, b in ((-3.7, -1.3), (1.0, 3.4)):
        poly([(a, -0.9, 3.7), (b, -0.9, 3.7), (b, 0.9, 3.7), (a, 0.9, 3.7)], "#444d60")
        poly([(a, -0.9, 3.55), (b, -0.9, 3.55), (b, -0.9, 3.7), (a, -0.9, 3.7)], C["roof"])
    sband(lambda x: 0.6, green, C["body white"])
    sband(green, lambda x: green(x) + 0.1, C["green line"])
    sband(lambda x: green(x) + 0.1, red, C["window band"])
    sband(red, lambda x: red(x) + 0.1, C["red line"])
    sband(lambda x: red(x) + 0.1, lambda x: 3.25, C["body white"])
    for a, b in ((-5.35, -4.45), (-2.3, 2.3)):
        poly([(a, y, 1.6), (b, y, 1.6), (b, y, 2.4), (a, y, 2.4)], C["glass"])
    for q in DOORS:
        for s in (-1, 1):
            c = q + s * 0.375
            for z0, z1, f in ((0.6, 1.05, "body white"), (1.05, 1.14, "green line"), (1.14, 2.5, "window band"), (1.52, 2.33, "glass")):
                h = 0.21 if f == "glass" else 0.375
                poly([(c - h, -1.53, z0), (c + h, -1.53, z0), (c + h, -1.53, z1), (c - h, -1.53, z1)], C[f], INK, 1)
    for (z0, xc0, xe0, w0, b0), (z1, xc1, xe1, w1, b1) in zip(NOSE, NOSE[1:]):
        for s in (1, -1):
            poly([(5.1, s * w0, z0), (xe0, s * w0, z0), (xe1, s * w1, z1), (5.1, s * w1, z1)], C["body white"], C["body white"])
            poly([(xc0, 0, z0), (xe0, s * w0, z0), (xe1, s * w1, z1), (xc1, 0, z1)], C["body white"], C["body white"])

            def at(xc, xe, w, b):
                return xc - (xc - xe) * (b / w) ** 4 + 0.01

            if b1 > 0:
                poly([(xc0 + 0.01, 0, z0), (at(xc0, xe0, w0, b0), s * b0, z0), (at(xc1, xe1, w1, b1), s * b1, z1), (xc1 + 0.01, 0, z1)], "#14171b", "#14171b", 1)
    poly([(5.45, -1.45, 0.34), (5.55, 1.45, 0.34), (5.55, 1.45, 0.6), (5.45, -1.45, 0.6)], C["underframe"])
    poly([(-5.55, -1.42, 0.34), (5.5, -1.42, 0.34), (5.5, -1.42, 0.6), (-5.55, -1.42, 0.6)], C["underframe"])
    for b in (-3.9, 3.9):
        for w in (-0.6, 0.6):
            q = [pr(b + w + 0.21 * math.cos(t), -0.75, 0.36 + 0.21 * math.sin(t)) for t in [i * math.pi / 8 for i in range(16)]]
            d.polygon(q, fill=C["bogie"], outline=INK)


def section(v):
    """Interior cross section looking along the car (-y left)."""
    v.poly([(-1.48, 0.55), (1.48, 0.55), (1.48, 3.1), (1.40, 3.40), (0.9, 3.55), (0, 3.58), (-0.9, 3.55), (-1.40, 3.40), (-1.48, 3.1)], C["roof"])
    ceil = [(-1.40, 0.6), (-1.40, 2.60), (-1.20, 2.82), (-0.85, 2.92), (-0.80, 2.99), (0.80, 2.99), (0.85, 2.92), (1.20, 2.82), (1.40, 2.60), (1.40, 0.6)]
    v.poly(ceil, C["lining"])
    v.rect(-1.40, 0.55, 1.40, 0.6, C["floor"])
    for s in (-1, 1):
        v.rect(s * 1.392, 0.6, s * 1.34, 0.72, C["skirting"])
        v.path([(s * 0.95, 2.905), (s * 0.82, 2.95)], C["lamp"], 6)
        v.rect(s * 1.40, 1.6, s * 1.47, 2.4, C["glass"])
        seat = [(1.40, 0.92), (0.95, 0.90), (0.90, 1.03), (0.99, 1.07), (1.22, 1.03), (1.29, 1.12), (1.33, 1.56), (1.40, 1.58)]
        v.poly([(s * a, b) for a, b in seat], C["seat green"])
        v.rect(s * 1.40, 0.6, s * 1.10, 0.90, C["skirting"])
        v.circle(s * 0.62, 2.66, 0.022, C["steel"])
        v.path([(s * 0.62, 2.66), (s * 0.62, 2.96)], C["steel"], 3)
        strap(v, s * 0.62, 2.66)
    v.rect(-0.50, 2.68, 0.50, 2.90, C["display"])
    text(*v.p(0, 2.79), "disp", 13, fill="#7ee08a", anchor="mm")
    v.path([(0, 0.6), (0, 1.15)], C["steel"], 6)
    for s in (-1, 0, 1):
        v.path([(0, 1.15), (s * 0.11, 1.4), (s * 0.12, 1.75), (0, 2.1)], C["steel"], 4)
    v.path([(0, 2.1), (0, 2.68)], C["steel"], 6)


def strap(v, u, z):
    """One hand strap: band over the rail, triangle grip with finger bumps."""
    v.rect(u - 0.014, z - 0.17, u + 0.014, z + 0.022, C["strap band"], C["strap band"])
    out = [(-0.025, -0.15), (0.025, -0.15), (0.092, -0.31), (0.085, -0.345), (-0.085, -0.345), (-0.092, -0.31)]
    v.poly([(u + a, z + b) for a, b in out], C["seat green"], width=1)
    inn = [(0, -0.195), (0.055, -0.305), (0.035, -0.295), (0.015, -0.308), (-0.015, -0.295), (-0.035, -0.308), (-0.055, -0.305)]
    v.poly([(u + a, z + b) for a, b in inn], C["lining"], width=1)


def plan(v):
    """The floor seen from above, platform side at the bottom."""
    v.rect(-5.75, -1.48, 5.75, 1.48, C["lining"])
    v.rect(-5.65, -1.40, 4.9, 1.40, C["floor"])
    for q in DOORS:
        for s in (-1, 1):
            v.rect(q - 0.75, s * 1.40, q + 0.75, s * 1.48, C["underframe"])
    for s in (-1, 1):
        for a, b, n in ((-5.55, -4.35, 2), (-1.95, 1.95, 8), (4.35, 4.85, 1)):
            w = (b - a) / n
            for i in range(n):
                v.rect(a + i * w + 0.02, s * 0.92, a + (i + 1) * w - 0.02, s * 1.38, C["priority seat" if n > 2 and i in (0, n - 1) else "seat green"], r=0.08)
        for u in (-4.3, -2.0, 2.0, 4.3):
            v.path([(u, s * 0.92), (u, s * 1.40)], "#3d8fb0", 6)
            v.circle(u, s * 0.92, 0.04, C["steel"])
        for u in (-2.32, 2.32):
            v.rect(u - 0.22, s * 1.28, u + 0.22, s * 1.40, C["priority seat"], r=0.04)
        v.path([(-5.3, s * 0.62), (4.75, s * 0.62)], C["steel"], 3)
    for u in (-4.2, -2.9, -1.6, 0, 1.6, 2.9, 4.2):
        for s in (-1, 1):
            v.rect(u - 0.03, s * 0.62 - 0.09, u + 0.03, s * 0.62 + 0.09, C["seat green"], width=1)
    for u in (-2.3, 0, 2.3):
        v.circle(u, 0, 0.12, None, C["steel"], 3)
        v.circle(u, 0, 0.04, C["steel"])
    v.rect(-0.06, -0.5, 0.06, 0.5, C["display"])
    v.rect(4.9, -1.40, 4.98, 1.40, C["lining"])
    text(*v.p(5.35, 0), "cab", 18, anchor="mm")
    v.path([(3.4, -1.45), (3.4, -0.7), (1.2, 0)], "#d0432f", 3)
    v.circle(1.2, 0, 0.14, None, "#d0432f", 3)
    text(*v.p(1.2, 0.3), "hero", 14, fill="#d0432f", anchor="mm")


# ================================================================== the page
text(40, 26, "East-West Line train (Alstom Movia R151, in service 2023) and elevated platform: modelling reference", 36, True)
text(40, 78, "One scale: 130 px = 1 m. Real car 22.8 m (end car 23.83 m) x 3.2 m x 3.7 m, 4 doors a side, door opening 1.45 m, floor about 1.1 m above rail.", 20)
text(40, 106, "Game car: LENGTH SHORTENED to 11.5 m with 2 doors a side at x = -3.4 / +3.4; floor 0.6 m, walls at 1.45-1.48 m, opening 1.5 x 1.9 m (kept for the ride code). No logo, no numbers.", 20, fill="#a2341f")

head(40, 150, "Car: side (platform), front (cab), back (gangway end)")
base = 700
side(View(810, base))
front(View(1740, base))
front(View(2150, base), cab=False)
text(810, base + 46, "side", 18, anchor="ma")
text(1740, base + 46, "front", 18, anchor="ma")
text(2150, base + 46, "back", 18, anchor="ma")
dim(810 - 5.75 * S, base + 14, 810 + 5.75 * S, base + 14, "11.50 (real 23.83)")
dim(810 - 4.15 * S, base - 3.7 * S - 34, 810 - 2.65 * S, base - 3.7 * S - 34, "door 1.50")
dim(2150 + 1.62 * S, base - 3.7 * S, 2150 + 1.62 * S, base, "3.70")
dim(1740 - 1.48 * S, base + 14, 1740 + 1.48 * S, base + 14, "2.96 (real 3.20)")
dim(30 + 0.0, base - 0.6 * S, 30 + 0.0, base, "0.60")
text(40, base + 100, "red line 2.50 (2.63 over doors); green line 1.38 (1.05 at doors); both 0.10 wide", 17, fill=SOFT)
text(520, base + 76, "side window 1.60 - 2.40, corner 0.12;  door window 0.42 x 0.81, corner 0.11;  bogies at x = +-3.9, wheels r 0.21", 17, fill=SOFT)

head(40, 830, "Three quarters, interior section and plan")
quarter(760, 1490)
text(1720, 1610, "three quarters: black glass front in a white frame, sloping back from 5.80 (z 0.95) to 4.62 (roof)", 17, fill=SOFT, anchor="ma")
section(View(1860, 1520))
text(1860, 1548, "section: ceiling 2.99, rails at 2.66, y = +-0.62", 17, fill=SOFT, anchor="ma")
dim(1860 - 1.40 * S, 1520 - 3.75 * S, 1860 + 1.40 * S, 1520 - 3.75 * S, "2.80 inside")
dim(1860 + 1.6 * S, 1520 - 2.99 * S, 1860 + 1.6 * S, 1520 - 0.6 * S, "2.39")
plan(View(900, 1850))
text(900, 2060, "plan (platform side down): bench 1 + 8 + 2 seats a side, glass screens with a leaf curve at x = +-2.0 and +-4.3, perch seats by the doors, split poles x = 0 and +-2.3", 17, fill=SOFT, anchor="ma")
head(40, 2100, "Key details (2 x scale)")
k, b = 260, 2634
# seat profile
v = View(400, b, k, True)
v.rect(-0.02, 0, 0.03, 1.1, C["lining"])
seat = [(0.00, 0.32), (0.45, 0.30), (0.50, 0.43), (0.41, 0.47), (0.18, 0.43), (0.11, 0.52), (0.07, 0.96), (0.00, 0.98)]
v.poly(seat, C["seat green"])
v.rect(0, 0, 0.3, 0.30, C["skirting"])
dim(120, b - 0.45 * k, 120, b, "0.45")
text(90, b + 14, "seat: moulded shell, 0.50 deep, back to 0.98", 16)
# strap
v = View(600, b - 180, k)
v.circle(0, 0.2, 0.022, C["steel"])
strap(v, 0, 0.2)
text(520, b + 14, "strap: band + triangle", 16)
text(520, b + 34, "grip 0.19 x 0.20, bumps", 16)
# split pole
v = View(860, b, k)
v.path([(0, 0), (0, 0.55)], C["steel"], 9)
for s in (-1, 0, 1):
    v.path([(0, 0.55), (s * 0.11, 0.8), (s * 0.12, 1.15), (0, 1.5)], C["steel"], 6)
v.path([(0, 1.5), (0, 1.75)], C["steel"], 9)
text(860, b + 14, "split pole", 16, anchor="ma")
# perch seat
v = View(1060, b, k)
v.rect(-0.35, 0, 0.35, 1.3, C["lining"])
v.rect(-0.22, 0.68, 0.22, 0.90, C["priority seat"], r=0.08)
text(1060, b + 14, "perch seat 0.44 x 0.20", 16, anchor="ma")
# door leaf
v = View(1330, b, k)
text(1330, b + 14, "door leaf 0.75 x 1.90", 16, anchor="ma")
dim(1330 + 0.42 * k, b - 1.9 * k, 1330 + 0.42 * k, b, "1.90")
v.rect(-0.375, 1.05 - 0.6, 0.375, 1.14 - 0.6, C["green line"])
v.rect(-0.375, 1.14 - 0.6, 0.375, 1.9, C["window band"])
v.rect(-0.375, 0, 0.375, 1.05 - 0.6, C["body white"])
v.rect(-0.21, 0.92, 0.21, 1.73, C["glass"], "#d8dde0", r=0.11)
v.path([(0.362, 0.01), (0.362, 1.89)], "#ffffff", 5)
# displays
d.rectangle((1580, b - 440, 2350, b - 340), fill=C["display"], outline=INK)
text(1600, b - 390, "Next   EW 1   Pasir Ris", 30, fill="#e9f2ff", anchor="lm")
d.polygon([(2290, b - 410), (2290, b - 370), (2325, b - 390)], fill="#7ee04a")
text(1580, b - 325, "ceiling cross display 1.00 x 0.22 (game letters it)", 16)
d.rectangle((1580, b - 270, 1900, b - 215), fill=C["display"], outline=INK)
text(1740, b - 243, "EW 1  Pasir Ris", 22, fill="#e9f2ff", anchor="mm")
text(1580, b - 200, "over-door display 0.90 x 0.17", 16)
text(1580, b - 150, "Grab handle: curved steel bar 0.9 long on the white panel beside each door.", 16)
text(1580, b - 120, "Draught screen: glass 1.05 - 1.95 with a white leaf curve.", 16)
text(1580, b - 90, "Ceiling: two long lit strips, perforated panels between, grab rails.", 16)
text(1580, b - 60, "Gangway: 1.40 x 2.00 opening, white surround, ribbed floor plate.", 16)

head(40, 2680, "Platform kit (130 px = 1 m)")
b = 3130
v = View(150, b)
v.rect(-0.5, 0, 0.5, 0.14, C["steel"])
v.rect(-0.5, 0.14, 0.5, 1.33, "#8fa6b4")
for j in range(9):
    for i in range(14):
        v.circle(-0.46 + i * 0.07 + (j % 2) * 0.03, 0.2 + j * 0.06, max(0.004, 0.02 - j * 0.002), "#14171b", "#14171b", 1)
v.rect(-0.5, 1.33, 0.5, 1.45, C["screen green"])
v.rect(-0.46, 1.34, 0.46, 1.36, C["lamp"], C["lamp"])
text(150, b + 14, "screen 1.00 x 1.45", 16, anchor="ma")
v = View(340, b)
v.rect(-0.375, 0, 0.375, 1.45, "#1a1d21")
v.rect(-0.32, 0.45, 0.32, 1.32, "#8fa6b4")
v.rect(-0.32, 0.05, 0.32, 0.45, "#eef0f0")
v.rect(-0.375, 1.37, 0.375, 1.45, C["screen green"])
text(340, b + 14, "screen door 0.75", 16, anchor="ma")
v = View(700, b)
v.path([(0, 2.0), (0, 2.85)], C["bogie"], 9)
for s in (-1, 1):
    v.path([(s * 0.35, 2.85), (0, 2.15)], SOFT, 2)
v.rect(-0.15, 1.88, 0.15, 2.1, C["underframe"], r=0.05)
v.poly([(-1.5, 2.0), (-0.15, 1.97), (-0.15, 1.93), (-1.5, 1.92)], C["underframe"])
v.poly([(1.5, 2.0), (0.15, 1.97), (0.15, 1.93), (1.5, 1.92)], C["underframe"])
for i in range(5):
    a = math.radians(72 * i + 20)
    q = [(700 + 0 + (r * math.cos(a + t)) * S, b - 90 + (r * math.sin(a + t)) * S * 0.45) for r, t in ((0.18, -0.2), (1.5, -0.05), (1.5, 0.05), (0.18, 0.2))]
    d.polygon(q, fill=C["underframe"], outline=INK)
text(700, b + 14, "ceiling fan: rod 0.85 with 3 stays, 5 blades, 3.0 across", 16, anchor="ma")
v = View(1020, b)
v.path([(-0.4, 3.0), (-0.4, 2.6)], C["bogie"], 4)
v.path([(0.4, 3.0), (0.4, 2.6)], C["bogie"], 4)
v.rect(-0.65, 1.75, 0.65, 2.6, "#2b3037", r=0.05)
v.rect(-0.59, 1.81, 0.59, 2.54, C["display"])
text(*v.p(0, 2.18), "text", 18, fill="#7ee04a", anchor="mm")
text(1020, b + 14, "train indicator 1.30 x 0.85", 16, anchor="ma")
v = View(1400, b)
for u in (-1.5, 1.5):
    v.path([(u, 2.6), (u, 3.1)], C["steel"], 4)
v.rect(-1.7, 2.14, 1.7, 2.62, C["steel"])
v.rect(-1.66, 2.18, 1.66, 2.58, C["sign"])
v.rect(-1.45, 2.26, -0.85, 2.5, C["code green"])
text(*v.p(-1.15, 2.38), "code", 16, fill="#fff", anchor="mm")
text(*v.p(0.2, 2.38), "name", 20, fill="#fff", anchor="mm")
text(1400, b - 2.05 * S, "hanging sign 3.40 x 0.48", 16, anchor="ma")
v.rect(-0.9, 0.34, 0.9, 0.48, C["granite"])
for u in (-0.62, 0.62):
    v.rect(u - 0.14, 0, u + 0.14, 0.34, "#7c7873")
text(1400, b + 14, "granite bench 1.80 x 0.45 x 0.48", 16, anchor="ma")
# vault section
v = View(2010, b, 58)
arch = [(y, 3.6 + 1.9 * math.cos(y / 6.2 * math.pi / 2) ** 0.8) for y in [-6.2 + i * 12.4 / 24 for i in range(25)]]
v.path(arch, C["vault rib"], 9)
v.rect(-6.2, -0.1, 6.2, 0, C["underframe"])
v.rect(-0.45, 4.75, 0.45, 5.45, C["beam pink"])
v.rect(-0.25, 4.70, 0.25, 4.75, C["lamp"])
v.rect(-6.2, 0, -6.1, 1.45, C["screen green"])
dim(2010 - 6.2 * 58, b + 12, 2010 + 6.2 * 58, b + 12, "12.4 (platform)")
text(2010, b - 6.3 * 58, "vault bay 4.2 long: spring 3.6, crown 5.5, pink centre beam", 16, anchor="ma")

head(40, 3200, "Palette (picked from the photographs, then evened for daylight)")
for i, (n, h) in enumerate(PAL):
    x, y = 40 + (i % 8) * 292, 3260 + (i // 8) * 80
    d.rectangle((x, y, x + 56, y + 56), fill="#" + h, outline=INK, width=2)
    text(x + 66, y + 6, n, 18, True)
    text(x + 66, y + 32, "#" + h, 17, fill=SOFT)
text(40, 3515, "Sizes: Wikipedia (Alstom Movia R151) for the real car; heights of stripes, windows and nose measured as fractions of floor-to-roof on the side and front photographs.", 17, fill=SOFT)
im.save(os.path.join(HERE, "r151.png"), optimize=True)
print("r151.png", im.size)
