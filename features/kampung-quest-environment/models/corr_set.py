"""The HDB corridor and the pieces of Makkah's home (PLAY-037), from features/kampung-quest-home-makeover/reference/lift.png:
neighbours' gates, doors and louvre windows, shoe racks, plants, a child's bicycle, laundry, lights and service doors;
a mashrabiya screen, majlis seating, the coffee tray, a lantern, incense, a chest, curtains and a woven wall carpet.

Wall pieces have their back at y = 0 and come out toward -Y; the lantern and the batten light hang down from z = 0."""
import math

import bmesh

from envkit import TAU, arch_outline, model, rrect
from lift_set import face, front

CHROME = "chrome:d9dde0"
DMETAL = "metal:3a3d42"
STEEL = "metal:b9bec3"
BRASS = "gold:d9a441"
BRASS2 = "gold:b5832c"
DWOOD = "wood:5a3420"
MWOOD = "wood:8a5a34"
TERRA = "plastic:b5653a"
SOIL = "soil:5a4030"
GREENS = ("leaf:4f8f3a", "leaf:5fa342", "leaf:7ab04a", "leaf:3f7a36")


# ---------------------------------------------------------------------------------------------- helpers
def skins(m, faces):
    """Flat faces by material: [(mat, [points])]; points shared within a material, so curved cloth shades smoothly."""
    by = {}
    for mat, pts in faces:
        by.setdefault(mat, []).append(pts)
    for mat, fs in by.items():
        bm, seen = bmesh.new(), {}
        for pts in fs:
            vs = []
            for p in pts:
                k = tuple(round(c * 20000) for c in p)
                if k not in seen:
                    seen[k] = bm.verts.new(p)
                if seen[k] not in vs:
                    vs.append(seen[k])
            if len(vs) > 2 and bm.faces.get(vs) is None:
                bm.faces.new(vs)
        bm.normal_update()  # a notched outline is cut into triangles along its own normal
        m.add(bm, mat, recalc=False)


GAP = 0.0006  # the other side of a cloth or a leaf lies this far behind its face (no two faces in one plane)


def normal(a, b, c):
    """The unit normal of the triangle a, b, c (zero for a degenerate one)."""
    u, v = [b[k] - a[k] for k in range(3)], [c[k] - a[k] for k in range(3)]
    n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
    ln = math.sqrt(sum(x * x for x in n)) or 1.0
    return [x / ln for x in n]


def behind(rows, i, j):
    """A cloth's point moved a hair against its face."""
    p = rows[i][j]
    n = normal((0, 0, 0), [rows[i][min(j + 1, len(rows[i]) - 1)][k] - rows[i][max(j - 1, 0)][k] for k in range(3)],
               [rows[min(i + 1, len(rows) - 1)][j][k] - rows[max(i - 1, 0)][j][k] for k in range(3)])
    return tuple(p[k] - n[k] * GAP for k in range(3))


def sheet(m, rows, col, both=True):
    """A cloth through rows of points; col(i, j) = the material of the cell in row i, column j. A face looks to
    (next column) x (next row); `both` gives the other side too."""
    under = [[behind(rows, i, j) for j in range(len(r))] for i, r in enumerate(rows)] if both else None
    front_, back = [], []
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        for j in range(len(a) - 1):
            front_.append((col(i, j), [a[j], a[j + 1], b[j + 1], b[j]]))
            if both:
                back.append((col(i, j), [under[i + 1][j], under[i + 1][j + 1], under[i][j + 1], under[i][j]]))
    skins(m, front_)
    if both:
        skins(m, back)


def two(m, mat, *pts):
    """A small leaf or petal, seen from both sides."""
    n = normal(pts[0], pts[1], pts[2])
    skins(m, [(mat, list(pts))])
    skins(m, [(mat, [tuple(p[k] - n[k] * GAP for k in range(3)) for p in pts][::-1])])


def leaf(m, mat, x, y, z, a, ln, w, lift=0.5):
    """A pointed leaf from (x, y, z) toward the angle `a`, rising by `lift` radians."""
    ca, sa = math.cos(a), math.sin(a)
    d, h = math.cos(lift) * ln, math.sin(lift) * ln
    mid = (x + ca * d * 0.5, y + sa * d * 0.5, z + h * 0.5 + w * 0.22)
    two(m, mat, (x, y, z), (mid[0] + sa * w / 2, mid[1] - ca * w / 2, mid[2]),
        (x + ca * d, y + sa * d, z + h), (mid[0] - sa * w / 2, mid[1] + ca * w / 2, mid[2]))


def blade(m, mat, x, y, z, a, ln, w, lift=1.3, droop=0.9):
    """A long leaf that rises and bends over."""
    ca, sa = math.cos(a), math.sin(a)
    d1, h1 = math.cos(lift) * ln * 0.55, math.sin(lift) * ln * 0.55
    d2, h2 = d1 + math.cos(lift - droop) * ln * 0.45, h1 + math.sin(lift - droop) * ln * 0.45
    side = (sa * w / 2, -ca * w / 2)
    p = [(x + ca * d, y + sa * d, z + h) for d, h in ((0, 0), (d1, h1), (d2, h2))]
    a0 = (p[0][0] + side[0] * 0.6, p[0][1] + side[1] * 0.6, p[0][2])
    a1 = (p[0][0] - side[0] * 0.6, p[0][1] - side[1] * 0.6, p[0][2])
    b0 = (p[1][0] + side[0], p[1][1] + side[1], p[1][2])
    b1 = (p[1][0] - side[0], p[1][1] - side[1], p[1][2])
    two(m, mat, a1, a0, b0, b1)
    two(m, mat, b1, b0, p[2])


def pot(m, col, x, y, z, r, h, seg=9):
    """A rimmed flower pot with its soil."""
    m.lathe(col, [(r * 0.66, 0), (r * 0.9, h * 0.8), (r, h * 0.8), (r, h), (r * 0.85, h), (r * 0.82, h * 0.86)], seg, cx=x, cy=y, cz=z)
    m.lathe(SOIL, [(r * 0.84, h * 0.9), (0, h * 0.94)], seg, cx=x, cy=y, cz=z)


# ---------------------------------------------------------------------------------------------- gates and doors
def gate_frame(m, col):
    """The steel frame 0.95 x 2.10, its mullion between the narrow leaf and the door leaf, hinges."""
    for s in (-1, 1):
        m.box(col, min(s * 0.43, s * 0.475), -0.04, 0, max(s * 0.43, s * 0.475), 0.0, 2.1, b=0.004)
    m.box(col, -0.43, -0.04, 2.055, 0.43, 0.0, 2.1, b=0.004)
    m.box(col, -0.43, -0.04, 0, 0.43, 0.0, 0.045, b=0.004)
    m.box(col, -0.235, -0.038, 0.045, -0.2, -0.006, 2.055, b=0.003)
    for z in (0.22, 1.0, 1.8):
        m.cyl(col, 0.45, -0.04, z, 0.009, 0.09, seg=6)


def gate_lock(m):
    """The lock plate with its keyholes and lever, on the door leaf beside the mullion."""
    m.box(DMETAL, -0.197, -0.046, 0.89, -0.127, -0.02, 1.18, b=0.006)
    for z in (0.93, 1.13):
        m.cyl(CHROME, -0.162, -0.05, z, 0.014, 0.005, seg=8, axis="y")
    m.box(CHROME, -0.176, -0.05, 1.02, -0.07, -0.044, 1.043, b=0.002)


def unit_plate(m, z, y):
    """A blank plate for the unit number; `y` = the face it lies on."""
    m.box("plastic:fbfaf5", 0.0, y - 0.006, z - 0.042, 0.235, y, z + 0.042, b=0.002)
    m.mark("unit", 0.1175, y - 0.006, z)


def ring(m, col, outer, inner, y0=-0.029, y1=-0.017):
    """A flat bar bent along an outline in the gate's plane: its two faces."""
    n = len(outer)
    for y, rev in ((y0, False), (y1, True)):
        fs = []
        for i in range(n):
            j = (i + 1) % n
            q = [(p[0], y, p[1]) for p in (outer[i], outer[j], inner[j], inner[i])]
            fs.append((col, q[::-1] if rev else q))
        skins(m, fs)


@model("gate_vert", ao=0.12, ao_gain=0.5)
def gate_vert(m):
    """Upright bars with a plain middle band."""
    col = "paint:@gate=e9ebe8"
    gate_frame(m, col)
    for x in (-0.3815, -0.33, -0.2825, -0.13, -0.06, 0.01, 0.08, 0.15, 0.22, 0.29, 0.36):
        m.box(col, x - 0.007, -0.03, 0.045, x + 0.007, -0.016, 2.055)
    for z in (0.4, 1.74):
        m.box(col, -0.43, -0.034, z, 0.43, -0.012, z + 0.022)
    m.box(col, -0.43, -0.036, 0.88, 0.43, -0.014, 1.14, b=0.003)
    gate_lock(m)
    unit_plate(m, 1.01, -0.036)


@model("gate_oval", ao=0.12, ao_gain=0.5)
def gate_oval(m):
    """Ovals between flat bars, after the grey gate of the photograph."""
    col = "paint:@gate=aeb4ba"
    gate_frame(m, col)
    for z in (0.095, 0.345, 0.595, 0.845, 1.17, 1.43, 1.69, 1.95):
        m.box(col, -0.43, -0.028, z - 0.007, 0.43, -0.018, z + 0.007)
    rows = (0.22, 0.47, 0.72, 1.3, 1.56, 1.82)
    for z in rows:
        for x0, x1 in ((-0.43, -0.235), (-0.2, -0.162), (0.082, 0.153), (0.397, 0.43)):
            m.box(col, x0, -0.028, z - 0.007, x1, -0.018, z + 0.007)
        for cx in (-0.04, 0.275):
            outer = rrect(cx - 0.125, z - 0.072, cx + 0.125, z + 0.072, 0.07, 4)
            inner = rrect(cx - 0.11, z - 0.057, cx + 0.11, z + 0.057, 0.055, 4)
            ring(m, col, outer, inner)
    for cx in (-0.04, 0.275):  # the short uprights that hold the ovals
        for a, b in ((0.045, 0.15), (0.29, 0.4), (0.54, 0.65), (0.79, 0.89), (1.12, 1.23), (1.37, 1.49), (1.63, 1.75), (1.89, 2.055)):
            m.box(col, cx - 0.005, -0.027, a, cx + 0.005, -0.019, b)
    m.box(col, -0.338, -0.027, 0.045, -0.328, -0.019, 2.055)
    m.box(col, -0.2, -0.036, 0.89, 0.43, -0.014, 1.12, b=0.003)
    gate_lock(m)
    unit_plate(m, 1.005, -0.036)


@model("gate_star", ao=0.1, ao_gain=0.5)
def gate_star(m):
    """Eight-pointed stars whose tips meet, after the teal gate of the photograph."""
    col = "paint:@gate=5f9e96"
    gate_frame(m, col)
    p, ph, k = 0.2175, 2.01 / 9, math.cos(math.pi / 4) / math.cos(math.pi / 8)
    for i in range(4):
        for j in range(9):
            cx, cz = -0.435 + p * (i + 0.5), 0.045 + ph * (j + 0.5)
            loops = []
            for less in (0.0, 0.012):
                loop = []
                for n in range(16):
                    r = (p / 2 if n % 2 == 0 else p / 2 * k) - less
                    loop.append((cx + r * math.cos(n * math.pi / 8), cz + r * math.sin(n * math.pi / 8) * ph / p))
                loops.append(loop)
            ring(m, col, *loops)
    gate_lock(m)
    unit_plate(m, 1.62, -0.032)


@model("flat_door", wall=True, ao=0.2, ao_gain=0.6)
def flat_door(m):
    """A panelled wooden door in its frame, 0.95 x 2.10."""
    wood = "wood:@door=8a5a34"
    u = [(-0.475, 0), (-0.425, 0), (-0.425, 2.05), (0.425, 2.05), (0.425, 0), (0.475, 0), (0.475, 2.1), (-0.475, 2.1)]
    m.prism("paint:e8e6e0", u, -0.045, 0.0, b=0.006)
    m.box(wood, -0.425, -0.02, 0.012, 0.425, 0.0, 2.05)
    m.box(STEEL, -0.425, -0.045, 0, 0.425, 0.0, 0.012)
    for x0, z0, x1, z1 in ((-0.29, 0.17, -0.045, 0.84), (0.045, 0.17, 0.29, 0.84), (-0.29, 1.03, -0.045, 1.9), (0.045, 1.03, 0.29, 1.9)):
        hole = [(x0 + 0.03, z0 + 0.03), (x1 - 0.03, z0 + 0.03), (x1 - 0.03, z1 - 0.03), (x0 + 0.03, z1 - 0.03)]
        m.prism(wood, [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], -0.02, -0.032, holes=(hole,))
        m.box(wood, x0 + 0.055, -0.027, z0 + 0.055, x1 - 0.055, -0.02, z1 - 0.055, b=0.006)
    m.box(CHROME, -0.385, -0.028, 0.9, -0.335, -0.02, 1.13, b=0.004)
    m.sweep(CHROME, [(-0.36, -0.022, 1.04), (-0.36, -0.042, 1.04), (-0.34, -0.046, 1.04), (-0.25, -0.046, 1.035)], 0.011, 7)
    m.cyl(CHROME, -0.36, -0.032, 1.19, 0.024, 0.012, seg=12, axis="y")
    m.cyl(BRASS, 0, -0.027, 1.53, 0.018, 0.008, seg=12, axis="y")
    m.cyl("plastic:12161b", 0, -0.029, 1.53, 0.008, 0.003, seg=8, axis="y")


@model("louvre_win", wall=True, ao=0.15, ao_gain=0.55)
def louvre_win(m):
    """1.40 x 1.10: an aluminium frame, two banks of glass louvres, a painted grille, a sill with a small cactus."""
    front(m, "paint:5b7486", -0.66, 0.06, 0.66, 1.08, -0.004)
    hole = [(-0.655, 0.085), (0.655, 0.085), (0.655, 1.055), (-0.655, 1.055)]
    m.prism(STEEL, [(-0.7, 0.04), (0.7, 0.04), (0.7, 1.1), (-0.7, 1.1)], -0.045, 0.0, holes=(hole,))
    m.box(STEEL, -0.018, -0.042, 0.085, 0.018, 0.0, 1.055)
    for x0, x1 in ((-0.655, -0.018), (0.018, 0.655)):
        for k in range(8):
            z = 0.087 + k * 0.121
            face(m, "glass:cfe6ee", [(x0, -0.035, z), (x1, -0.035, z), (x1, -0.007, z + 0.128), (x0, -0.007, z + 0.128)])
            m.box("metal:e3e6e8", x0, -0.038, z - 0.004, x1, -0.033, z + 0.005)
    white = "paint:f4f5f2"
    for i in range(10):
        x = -0.63 + i * 0.14
        m.box(white, x - 0.006, -0.072, 0.06, x + 0.006, -0.06, 1.08)
    for z in (0.3, 0.82):
        m.box(white, -0.68, -0.066, z, 0.68, -0.054, z + 0.016)
        for s in (-1, 1):
            m.box(white, s * 0.672 - 0.008, -0.056, z, s * 0.672 + 0.008, -0.044, z + 0.016)
    m.box("concrete:d8d2c6", -0.7, -0.165, 0, 0.7, 0.0, 0.04, b=0.008)
    x, y = 0.47, -0.118
    pot(m, TERRA, x, y, 0.04, 0.042, 0.075)
    with m.shade(0):
        m.lathe(GREENS[0], [(0.024, 0.06), (0.031, 0.13), (0.027, 0.19), (0.014, 0.214), (0, 0.22)], 8, cx=x, cy=y, cz=0.04)
    for s, z in ((-1, 0.16), (1, 0.19)):
        m.sweep(GREENS[1], [(x, y, z), (x + s * 0.042, y, z + 0.008), (x + s * 0.048, y, z + 0.055)], 0.012, 6)
    m.ball("plastic:e8567a", x, y, 0.264, 0.014, 7, 4)


# ---------------------------------------------------------------------------------------------- shoes, plants, bicycle
def shoe(m, x, y, z, upper, sole, high=1.0, s=1.0):
    """A closed shoe, its toe to -Y."""
    with m.at(x, y, z, sx=s, sy=s, sz=s):
        m.prism(sole, rrect(-0.042, -0.118, 0.042, 0.118, 0.038, 1), 0, 0.022, plane="xy")
        secs = [(-0.108, 0.022, 0.01), (-0.082, 0.038, 0.032), (-0.012, 0.04, 0.043), (0.035, 0.038, 0.08 * high), (0.1, 0.036, 0.075 * high)]
        m.loft(upper, [[(-w, v, 0.02), (-w, v, 0.02 + h * 0.6), (-w * 0.55, v, 0.02 + h), (w * 0.55, v, 0.02 + h), (w, v, 0.02 + h * 0.6), (w, v, 0.02)]
                       for v, w, h in secs])


def sandal(m, x, y, z, strap, sole, s=1.0, rz=0, thong=False):
    """A sandal or a slipper."""
    with m.at(x, y, z, rz, sx=s, sy=s, sz=s):
        m.prism(sole, rrect(-0.042, -0.115, 0.042, 0.115, 0.038, 1), 0, 0.02, plane="xy")
        if thong:
            for side in (-1, 1):
                m.sweep(strap, [(0, -0.07, 0.02), (side * 0.018, -0.04, 0.045), (side * 0.042, 0.005, 0.02)], 0.006, 4)
            return
        for v in (-0.055, 0.045):
            m.sweep(strap, [(-0.042, v, 0.012), (-0.028, v, 0.048), (0.028, v, 0.048), (0.042, v, 0.012)],
                    prof=[(-0.012, -0.004), (0.012, -0.004), (0.012, 0.004), (-0.012, 0.004)], up=(0, 1, 0))


@model("shoe_rack", ao=0.25, ao_gain=0.6)
def shoe_rack(m):
    """0.80 x 0.27 x 0.75, three shelves of shoes; a doormat with a pair of slippers beside it."""
    for x in (-0.3875, 0.3875):
        for y in (-0.1225, 0.1225):
            m.box(DWOOD, x - 0.0125, y - 0.0125, 0, x + 0.0125, y + 0.0125, 0.75, b=0.004)
        for z in (0.07, 0.36, 0.65, 0.722):
            m.box(DWOOD, x - 0.009, -0.11, z, x + 0.009, 0.11, z + 0.016)
    for z in (0.086, 0.376, 0.666):
        for y in (-0.092, 0.0, 0.092):
            m.box(MWOOD, -0.39, y - 0.037, z - 0.004, 0.39, y + 0.037, z + 0.014)
    y = -0.005
    for k, (up_, so) in enumerate((("c8453a", "f4f5f2"), ("2f6f80", "f4f5f2"), ("8a5a2a", "3a2a20"))):  # sports shoes
        for s in (-1, 1):
            shoe(m, -0.245 + k * 0.245 + s * 0.048, y, 0.1, "plastic:" + up_, "plastic:" + so)
    for k, up_ in enumerate(("23252b", "23252b")):  # school shoes, two sizes
        for s in (-1, 1):
            shoe(m, -0.24 + k * 0.22 + s * 0.048, y, 0.39, "plastic:" + up_, "plastic:3a3d42", 0.75, 1.0 - k * 0.14)
    for s in (-1, 1):
        shoe(m, 0.23 + s * 0.048, y, 0.39, "plastic:f4f5f2", "plastic:5b8fd0", 1.0, 0.82)
    for k, (col, sz) in enumerate((("a94f76", 0.92), ("8a4a2a", 1.05), ("f2a23a", 0.72))):
        for s in (-1, 1):
            sandal(m, -0.24 + k * 0.24 + s * 0.048, y, 0.68, "plastic:" + col, "rubber:5a4632", sz)
    m.box("rubber:a8844e", 0.44, -0.135, 0, 0.93, 0.135, 0.012, b=0.004)
    for x0, y0, x1, y1 in ((0.462, -0.115, 0.908, -0.095), (0.462, 0.095, 0.908, 0.115), (0.462, -0.095, 0.482, 0.095), (0.888, -0.095, 0.908, 0.095)):
        face(m, "rubber:6a4a2a", [(x0, y0, 0.0135), (x1, y0, 0.0135), (x1, y1, 0.0135), (x0, y1, 0.0135)])
    sandal(m, 0.62, -0.02, 0.012, "plastic:2f6f80", "rubber:3f9e8a", 1.0, 7, True)
    sandal(m, 0.73, -0.005, 0.012, "plastic:2f6f80", "rubber:3f9e8a", 1.0, -5, True)


def pandan(m, x, y, z):
    for i in range(13):
        blade(m, GREENS[i % 3], x, y, z, i * 2.4, 0.2 + 0.015 * (i % 4), 0.028, 1.45 - 0.07 * (i % 5), 0.8)


def chilli(m, x, y, z):
    m.sweep("leaf:6a7a3a", [(x, y, z), (x + 0.005, y, z + 0.1), (x - 0.008, y, z + 0.19)], 0.006, 4)
    for i in range(18):
        leaf(m, GREENS[(i % 2) * 3], x, y, z + 0.05 + 0.008 * i, i * 2.4, 0.085, 0.038, 0.2 + 0.02 * i)
    for i in range(7):
        a = i * 2.1
        cx, cy, cz = x + 0.055 * math.cos(a), y + 0.055 * math.sin(a), z + 0.085 + 0.012 * i
        m.cyl("plastic:d8362b", cx, cy, cz, 0.002, 0.05, r2=0.011, seg=5)


def bougainvillea(m, x, y, z):
    for k in range(3):
        a = k * 2.3 + 0.4
        tip = (x + 0.05 * math.cos(a), y + 0.05 * math.sin(a), z + 0.2 + 0.015 * k)
        m.sweep("wood:7a5a3a", [(x, y, z), (x + 0.015 * math.cos(a), y + 0.015 * math.sin(a), z + 0.11), tip], 0.005, 4)
        for i in range(9):
            leaf(m, ("plastic:d83a8a", "plastic:e85aa0")[i % 2], tip[0], tip[1], tip[2] - 0.012 * (i % 3), i * 2.4, 0.055, 0.044, 0.7 - 0.2 * (i % 3))
        for i in range(3):
            leaf(m, GREENS[1], x + 0.02 * math.cos(a), y + 0.02 * math.sin(a), z + 0.07 + 0.03 * i, a + i * 2, 0.07, 0.038, 0.3)


def snake_plant(m, x, y, z):
    for i in range(9):
        a = i * 2.4
        blade(m, ("leaf:3f7a36", "leaf:8ab04a", "leaf:4f8f3a")[i % 3], x + 0.022 * math.cos(a), y + 0.022 * math.sin(a), z, a, 0.17 + 0.016 * (i % 5), 0.036, 1.45, 0.12)


def basil(m, x, y, z):
    for i in range(24):
        a, k = i * 2.4, (i % 6) / 6
        r = 0.045 * (1 - k * 0.6)
        leaf(m, GREENS[1 + i % 2], x, y, z + 0.02 + 0.13 * k, a, 0.06 + r, 0.044, 0.15)
    m.sweep("leaf:6a7a3a", [(x, y, z), (x, y, z + 0.15)], 0.006, 4)


def marigold(m, x, y, z):
    for i in range(12):
        leaf(m, GREENS[i % 4], x, y, z + 0.02, i * 2.4, 0.09, 0.03, 0.5 + 0.06 * (i % 4))
    for i in range(5):
        a = i * 2.4
        cx, cy, cz = x + 0.04 * math.cos(a) * (i > 0), y + 0.04 * math.sin(a) * (i > 0), z + 0.14 - 0.012 * i
        m.sweep("leaf:6a7a3a", [(x, y, z), (cx, cy, cz)], 0.004, 3)
        m.ball(("plastic:f2b01a", "plastic:f2801a")[i % 2], cx, cy, cz, 0.027, 7, 4, 0.7)


@model("plant_stand", ao=0.25, ao_gain=0.55)
def plant_stand(m):
    """Three steps of black steel, 1.0 x 0.45, nine pots of herbs and flowers."""
    tiers = ((0.14, -0.15), (0.36, 0.0), (0.58, 0.15))  # top of the step, its middle
    for z, y in tiers:
        for d in (-0.055, 0.055):
            m.box(DMETAL, -0.5, y + d - 0.01, z - 0.016, 0.5, y + d + 0.01, z)
        for x in (-0.49, 0.49):
            m.box(DMETAL, x - 0.01, y - 0.075, z - 0.03, x + 0.01, y + 0.075, z - 0.014)
            m.box(DMETAL, x - 0.01, y - 0.01, 0, x + 0.01, y + 0.01, z - 0.02)
    for x in (-0.49, 0.49):
        m.sweep(DMETAL, [(x, -0.215, 0.012), (x, 0.215, 0.012)], 0.01, 4)
        m.sweep(DMETAL, [(x, -0.215, 0.115), (x, 0.215, 0.555)], 0.009, 4)
    pots = ((TERRA, chilli), ("plastic:f0e8d8", basil), ("plastic:3f7f78", marigold),
            ("plastic:2f5f9a", marigold), (TERRA, pandan), ("plastic:f0e8d8", snake_plant),
            ("plastic:d99a2b", pandan), (TERRA, bougainvillea), ("plastic:3f7f78", snake_plant))
    for i, (col, plant) in enumerate(pots):
        z, y = tiers[i // 3]
        x = -0.32 + (i % 3) * 0.32
        pot(m, col, x, y, z, 0.072, 0.115)
        plant(m, x, y, z + 0.105)


def floor_pot(m, col):
    """A pot 0.35 across on the floor, its soil at 0.29."""
    m.lathe(col, [(0.115, 0), (0.125, 0.008), (0.162, 0.27), (0.175, 0.275), (0.175, 0.315), (0.155, 0.315), (0.15, 0.285)], 16)
    m.lathe(SOIL, [(0.153, 0.29), (0, 0.3)], 16)


@model("pot_big_a", ao=0.3, ao_gain=0.5)
def pot_big_a(m):
    """An areca palm."""
    floor_pot(m, TERRA)
    for c in range(5):
        a = c * TAU / 5 + 0.4
        bx, by = 0.06 * math.cos(a), 0.06 * math.sin(a)
        top = (bx * 1.9, by * 1.9, 0.58 + 0.09 * (c % 3))
        m.sweep("leaf:8a9a3f", [(bx, by, 0.29), (bx * 1.3, by * 1.3, (top[2] + 0.29) / 2), top], 0.011, 5)
        for f in range(3):
            az, lift = a + (f - 1) * 1.6, 1.42 - 0.3 * f
            pts, d, h, t = [top], 0.0, 0.0, lift
            for _ in range(5):
                d, h = d + math.cos(t) * 0.11, h + math.sin(t) * 0.11
                t -= 0.36
                pts.append((top[0] + math.cos(az) * d * 0.36, top[1] + math.sin(az) * d * 0.36, top[2] + h))
            col = GREENS[(c + f) % 3]
            m.sweep(col, pts, 0.005, 4)
            for i in range(1, 6):
                p, q = pts[i - 1], pts[i]
                ln = 0.125 - 0.014 * i
                for s in (-1, 1):
                    tip = (q[0] + math.cos(az + s * 0.95) * ln * 0.7, q[1] + math.sin(az + s * 0.95) * ln * 0.7, q[2] + 0.04 - 0.012 * i)
                    two(m, col, p, q, tip)


@model("pot_big_b", ao=0.3, ao_gain=0.5)
def pot_big_b(m):
    """A rubber plant: two stems of broad glossy leaves."""
    floor_pot(m, "plastic:3f7f78")
    for s, h in ((-1, 1.08), (1, 0.82)):
        stem = [(s * 0.04, 0, 0.29), (s * 0.055, s * 0.015, h * 0.62), (s * 0.07, 0, h)]
        m.sweep("wood:7a5a3a", stem, 0.014, 6)
        n = 13 if s < 0 else 10
        for i in range(n):
            t = (i + 0.5) / n
            z = 0.42 + (h - 0.45) * t
            a = i * 2.4 + s
            x = s * 0.055
            ca, sa = math.cos(a), math.sin(a)
            ln, w, lift = 0.2 - 0.04 * t, 0.115 - 0.02 * t, 0.15 + 0.7 * t

            def at(u, v, x=x, z=z, ca=ca, sa=sa, ln=ln, lift=lift):
                d = 0.02 + ln * u * math.cos(lift)
                return (x + ca * d - sa * v, sa * d + ca * v, z + ln * u * math.sin(lift) + abs(v) * 0.25)

            m.sweep("leaf:5f7a36", [(x, 0, z - 0.015), at(0.05, 0)], 0.006, 4)
            col = ("leaf:2f6a3a", "leaf:3a7a40", "leaf:275a34")[i % 3]
            two(m, col, at(0, 0), at(0.25, -w * 0.44), at(0.65, -w * 0.48), at(1, 0))
            two(m, col, at(0, 0), at(1, 0), at(0.65, w * 0.48), at(0.25, w * 0.44))
        m.cyl("plastic:a8353a", stem[-1][0], stem[-1][1], h - 0.01, 0.014, 0.1, r2=0.001, seg=7)


@model("pot_big_c", ao=0.3, ao_gain=0.5)
def pot_big_c(m):
    """A money plant climbing a mossy pole."""
    floor_pot(m, "plastic:f0e8d8")
    m.cyl("soil:6a5236", 0, 0, 0.29, 0.033, 0.78, seg=8)
    n = 56
    for i in range(n):
        t = i / (n - 1)
        a = i * 2.4
        z = 0.34 + 0.72 * t
        r = 0.028  # the leaf's foot is in the moss
        x, y = r * math.cos(a), r * math.sin(a)
        ca, sa = math.cos(a), math.sin(a)
        ln = 0.14 - 0.045 * t + 0.015 * (i % 3)
        w = ln * 0.82
        d, h = ln * 0.82, -ln * 0.42 + 0.06 * (i % 2)

        def at(u, v, x=x, y=y, z=z, ca=ca, sa=sa, d=d, h=h):
            return (x + ca * d * u - sa * v, y + sa * d * u + ca * v, z + h * u + 0.035 * math.sin(math.pi * u))

        col = ("leaf:6fae3a", "leaf:4f9a36", "leaf:92c84a", "leaf:a8d05a")[(i * 7) % 4]
        two(m, col, at(0.12, 0), at(0, -w * 0.3), at(0.45, -w * 0.5), at(1.15, 0))
        two(m, col, at(0.12, 0), at(1.15, 0), at(0.45, w * 0.5), at(0, w * 0.3))
    for s, a in ((0, 0.6), (1, 3.4)):  # two runners that trail over the rim
        ca, sa = math.cos(a), math.sin(a)
        pts = [(ca * 0.06, sa * 0.06, 0.34), (ca * 0.19, sa * 0.19, 0.33), (ca * 0.215, sa * 0.215, 0.2), (ca * 0.22, sa * 0.22, 0.09 + 0.05 * s)]
        m.sweep("leaf:6a8a3a", pts, 0.005, 4)
        for k, p in enumerate(pts[1:]):
            leaf(m, "leaf:6fae3a", p[0], p[1], p[2], a + (k % 2 - 0.5) * 1.8, 0.09, 0.07, -0.5)


@model("parapet_box", ground=False, ao=0.25, ao_gain=0.55)
def parapet_box(m):
    """A planter 0.9 long on two hooks over the parapet (z = 0 its top), trailing plants and flowers."""
    m.prism(TERRA, [(-0.165, -0.335), (-0.025, -0.335), (-0.008, -0.2), (-0.182, -0.2)], -0.44, 0.44, plane="yz", b=0.006)
    m.box(TERRA, -0.45, -0.195, -0.2, 0.45, -0.001, -0.175, b=0.006)
    face(m, SOIL, [(-0.43, -0.178, -0.1735), (0.43, -0.178, -0.1735), (0.43, -0.018, -0.1735), (-0.43, -0.018, -0.1735)])
    for x in (-0.33, 0.33):
        m.box(DMETAL, x - 0.016, -0.008, -0.3, x + 0.016, 0.0, 0.01)
        m.box(DMETAL, x - 0.016, -0.008, 0.001, x + 0.016, 0.07, 0.01)
        m.box(DMETAL, x - 0.016, 0.062, -0.05, x + 0.016, 0.07, 0.008)
    for i in range(62):
        x = -0.41 + 0.82 * ((i * 0.618) % 1)
        y = -0.155 + 0.12 * ((i * 0.755) % 1)
        leaf(m, GREENS[i % 4], x, y, -0.172, i * 2.4, 0.085, 0.045, 0.35 + 0.1 * (i % 6))
    for i in range(11):
        x, y = -0.39 + i * 0.078, -0.14 + 0.085 * ((i * 0.618) % 1)
        z = -0.105 + 0.035 * (i % 3)
        m.sweep("leaf:6a7a3a", [(x, y, -0.175), (x, y, z)], 0.004, 3)
        col = ("plastic:e8567a", "plastic:f2c21a", "plastic:fbfaf5", "plastic:e0402f")[i % 4]
        for k in range(5):
            leaf(m, col, x, y, z, k * TAU / 5 + i, 0.033, 0.026, 0.25)
        m.ball("plastic:f2a01a", x, y, z + 0.008, 0.008, 5, 3)
    for i, (x, drop) in enumerate(((-0.37, 0.27), (-0.22, 0.17), (-0.06, 0.34), (0.12, 0.2), (0.27, 0.3), (0.4, 0.14))):
        pts = [(x, -0.14, -0.175), (x + 0.01, -0.21, -0.19), (x + 0.02 * (i % 2), -0.213, -0.19 - drop * 0.5), (x - 0.012, -0.205, -0.19 - drop)]
        m.sweep("leaf:5f8a36", pts, 0.004, 3)
        for k in range(5):
            t = (k + 0.5) / 5
            z = -0.19 - drop * t
            leaf(m, GREENS[(i + k) % 3], x + 0.008 * (i % 2), -0.213, z, (0.0 if k % 2 else math.pi) - 0.4 * (1 if k % 2 else -1), 0.05, 0.038, -0.5)


def wheel(m, x, z, r):
    """A tyre, its rim and spokes, in the XZ plane."""
    n = 16
    loop = lambda k: [(x + k * math.cos(TAU * i / n), 0, z + k * math.sin(TAU * i / n)) for i in range(n)]  # noqa: E731
    m.sweep("rubber:2a2c30", loop(r), 0.022, 6, closed=True, up=(0, 1, 0))
    m.sweep(CHROME, loop(r - 0.028), 0.008, 4, closed=True, up=(0, 1, 0))
    for k in range(4):
        with m.at(x, 0, z, ry=k * 45 + 12):
            m.box(STEEL, -(r - 0.028), -0.003, -0.003, r - 0.028, 0.003, 0.003)
    m.cyl(DMETAL, x, -0.045, z, 0.016, 0.09, seg=8, axis="y")


@model("kid_bike", ao=0.2, ao_gain=0.55)
def kid_bike(m):
    """A child's bicycle, front wheel toward +X: training wheels, a basket, tassels, a kick stand."""
    pink, dark = "paint:e8567a", "rubber:2a2c30"
    zw = 0.162
    wheel(m, 0.27, zw, 0.14)
    wheel(m, -0.27, zw, 0.14)
    tube = lambda pts, r=0.017: m.sweep(pink, pts, r, 7)  # noqa: E731
    tube([(-0.13, 0, 0.385), (0.04, 0, 0.405), (0.17, 0, 0.43)])
    tube([(0.182, 0, 0.385), (0.1, 0, 0.27), (0.01, 0, 0.175)], 0.021)
    tube([(0.0, 0, 0.17), (-0.07, 0, 0.3), (-0.14, 0, 0.42)])
    tube([(0.19, 0, 0.36), (0.165, 0, 0.47)], 0.022)
    for s in (-1, 1):
        tube([(0.0, s * 0.02, 0.17), (-0.27, s * 0.034, zw)], 0.01)
        tube([(-0.115, s * 0.015, 0.385), (-0.27, s * 0.034, zw)], 0.009)
        tube([(0.19, s * 0.012, 0.37), (0.205, s * 0.036, 0.33), (0.27, s * 0.036, zw)], 0.011)
        # training wheels on their arms
        m.sweep(STEEL, [(-0.27, s * 0.036, zw), (-0.3, s * 0.085, 0.14), (-0.32, s * 0.11, 0.058)], 0.009, 5)
        m.cyl(dark, -0.32, s * 0.125 - 0.015, 0.058, 0.058, 0.03, seg=12, axis="y", b=0.008)
        m.cyl("plastic:fbfaf5", -0.32, s * 0.125 - 0.02, 0.058, 0.022, 0.04, seg=8, axis="y")
        # crank and pedal
        m.sweep(STEEL, [(0.0, s * 0.035, 0.17), (s * 0.055, s * 0.05, 0.17 - s * 0.05)], 0.008, 5)
        m.box(dark, s * 0.055 - 0.028, min(s * 0.05, s * 0.11), 0.16 - s * 0.05, s * 0.055 + 0.028, max(s * 0.05, s * 0.11), 0.18 - s * 0.05, b=0.005)
    m.cyl(STEEL, 0.0, -0.035, 0.17, 0.045, 0.012, seg=14, axis="y")
    m.cyl(DMETAL, 0.0, -0.038, 0.17, 0.018, 0.076, seg=8, axis="y")
    # mudguards
    for cx, a0, a1 in ((0.27, 40, 130), (-0.27, 35, 165)):
        arc_ = [(cx + 0.18 * math.cos(math.radians(a0 + (a1 - a0) * i / 7)), 0, zw + 0.18 * math.sin(math.radians(a0 + (a1 - a0) * i / 7))) for i in range(8)]
        m.sweep("paint:fbfaf5", arc_, prof=[(-0.028, -0.004), (0.028, -0.004), (0.02, 0.006), (-0.02, 0.006)], up=(0, 1, 0))
        m.sweep(STEEL, [(cx, -0.03, zw), (cx + 0.18 * math.cos(math.radians(a1 - 8)), -0.02, zw + 0.178 * math.sin(math.radians(a1 - 8)))], 0.004, 4)
        m.sweep(STEEL, [(cx, 0.03, zw), (cx + 0.18 * math.cos(math.radians(a1 - 8)), 0.02, zw + 0.178 * math.sin(math.radians(a1 - 8)))], 0.004, 4)
    # seat
    m.sweep(STEEL, [(-0.14, 0, 0.41), (-0.152, 0, 0.455)], 0.011, 6)
    m.prism(dark, [(-0.235, -0.052), (-0.17, -0.048), (-0.075, -0.016), (-0.07, 0.0), (-0.075, 0.016), (-0.17, 0.048), (-0.235, 0.052)],
            0.45, 0.485, plane="xy", b=0.01)
    # handlebar, grips, tassels
    m.sweep(STEEL, [(0.165, 0, 0.46), (0.152, 0, 0.56)], 0.012, 7)
    m.sweep(STEEL, [(0.11, -0.2, 0.585), (0.15, -0.11, 0.582), (0.152, 0, 0.56), (0.15, 0.11, 0.582), (0.11, 0.2, 0.585)], 0.01, 7)
    for s in (-1, 1):
        m.sweep("plastic:7a48b0", [(0.128, s * 0.16, 0.5845), (0.096, s * 0.232, 0.586)], 0.019, 8)
        for k in range(5):
            dx, dy = 0.02 * math.cos(k * 1.3), 0.018 * math.sin(k * 1.3)
            col = ("plastic:7a48b0", "plastic:f2c21a", "plastic:3fb0c8", "plastic:fbfaf5", "plastic:e8567a")[k]
            x, y, z = 0.096, s * 0.232, 0.586
            two(m, col, (x, y, z), (x + dx - 0.006, y + s * 0.012 + dy, z - 0.095), (x + dx + 0.006, y + s * 0.012 + dy, z - 0.095))
    # basket before the handlebar
    weave = "wood:d3ae66"
    out = rrect(0.215, -0.095, 0.39, 0.095, 0.035, 2)
    inn = rrect(0.228, -0.082, 0.377, 0.082, 0.025, 2)
    for z in (0.44, 0.475, 0.51):
        m.prism(weave, out, z, z + 0.022, plane="xy", holes=(inn,))
    for x, y in out:
        m.box(weave, x - 0.005, y - 0.005, 0.42, x + 0.005, y + 0.005, 0.53)
    m.prism(weave, out, 0.415, 0.432, plane="xy")
    m.sweep(STEEL, [(0.17, 0, 0.47), (0.24, 0, 0.425)], 0.008, 5)
    m.ball("plastic:5b8fd0", 0.3, 0.0, 0.462, 0.038, 9, 6)
    # the stand
    m.sweep(STEEL, [(-0.06, 0.02, 0.19), (-0.11, 0.12, 0.01)], 0.009, 6)
    m.cyl(DMETAL, -0.11, 0.12, 0.0, 0.02, 0.012, seg=8)


# ---------------------------------------------------------------------------------------------- laundry
def draped(m, x0, x1, yr, zr, fr, bk, cols, col, amp=0.012, n=7):
    """A cloth over a rail along X: rail at (yr, zr), `fr` m hanging in front (-Y), `bk` behind, soft folds."""
    path = [(-0.042, -fr, 1.0), (-0.035, -fr * 0.66, 0.85), (-0.028, -fr * 0.33, 0.6), (-0.02, -0.02, 0.2), (0, 0.016, 0),
            (0.02, -0.02, 0.2), (0.03, -bk * 0.5, 0.7), (0.038, -bk, 1.0)]
    rows = []
    for dy, dz, w in path:
        rows.append([(x0 + (x1 - x0) * j / cols, yr + dy + amp * w * math.sin(j * 2.2 + dy * 9), zr + dz + 0.008 * w * math.sin(j * 1.7)) for j in range(cols + 1)])
    sheet(m, rows[::-1], col)


def shirt(m, place, w, h, body, trim=None, flare=0.0, sleeve=0.55, amp=0.012):
    """A shirt or tunic hung by its shoulders; place(u, v, f) -> a point (u across, v down from the collar line, f out)."""
    cols, rows_n = 6, 6
    trim = trim or body
    rows = []
    for i in range(rows_n + 1):
        t = i / rows_n
        half = w / 2 * (1 + flare * t)
        row = []
        for j in range(cols + 1):
            u = -half + 2 * half * j / cols
            sag = 0.02 * h * (1 - abs(j / cols * 2 - 1)) if i == 0 else 0
            row.append(place(u, t * h + sag * 2.5, amp * t * math.sin(j * 2.1 + i * 0.4)))
        rows.append(row)
    sheet(m, rows, lambda i, j: trim if i == rows_n - 1 or (i == 0 and j in (2, 3)) else body)
    for s in (-1, 1):
        a, b = s * w / 2 * 0.98, s * (w / 2 + w * 0.3 * sleeve * 1.6)
        sheet(m, [[place(a, 0.005, 0), place(b, h * 0.5 * sleeve * 0.8, 0.006)], [place(a, h * 0.27, 0), place(s * (w / 2 + w * 0.2 * sleeve), h * 0.62 * sleeve, 0.006)]],
              lambda i, j: body)


def peg(m, x, y, z, col="plastic:f2c21a"):
    m.box(col, x - 0.008, y - 0.014, z - 0.035, x + 0.008, y + 0.014, z + 0.028)


@model("clothes_rack", ao=0.25, ao_gain=0.5)
def clothes_rack(m):
    """A folding rack 1.1 x 0.55 x 1.1 full of washing."""
    r = 0.011
    for s in (-1, 1):
        x = s * 0.535
        m.sweep(CHROME, [(x, -0.262, 0.012), (x, 0.2, 1.085)], r, 6)
        m.sweep(CHROME, [(x, 0.262, 0.012), (x, -0.2, 1.085)], r, 6)
        for y in (-0.262, 0.262):
            m.ball("rubber:2a2c30", x, y, 0.014, 0.016, 6, 4)
        m.sweep(CHROME, [(x, -0.2, 1.085), (x, 0.2, 1.085)], r, 6)
    for y, z in ((-0.2, 1.085), (0.2, 1.085), (0.0, 1.085), (0.0, 0.613), (-0.13, 0.31)):
        m.sweep(CHROME, [(-0.535, y, z), (0.535, y, z)], 0.008, 6)
    # towels over the front rail
    draped(m, -0.49, -0.16, -0.2, 1.085, 0.5, 0.3, 7, lambda i, j: "paint:fbfaf5" if i in (1,) else "paint:5b8fd0")
    draped(m, 0.2, 0.48, -0.2, 1.085, 0.4, 0.34, 6, lambda i, j: "paint:fbfaf5" if j % 3 == 1 else "paint:f2a23a")
    draped(m, -0.3, 0.12, 0.2, 1.085, 0.55, 0.45, 7, lambda i, j: "paint:7ab0a0" if i % 2 else "paint:8ec4b4")
    # two shirts and a small baju on the middle rail
    for cx, w, h, body, trim, flare, slv in ((-0.33, 0.24, 0.36, "d8453a", "fbfaf5", 0.05, 0.55), (0.34, 0.22, 0.33, "f2d03a", "2f6f80", 0.05, 0.5)):
        shirt(m, lambda u, v, f, cx=cx: (cx + u, f, 1.02 - v), w, h, "paint:" + body, "paint:" + trim, flare, slv)
        m.sweep(STEEL, [(cx - w / 2, 0, 1.015), (cx, 0, 1.05), (cx + w / 2, 0, 1.015)], 0.005, 4)
        m.sweep(STEEL, [(cx, 0, 1.045), (cx, 0, 1.093)], 0.005, 4)
    shirt(m, lambda u, v, f: (0.015 + u, -0.015 + f, 1.0 - v), 0.23, 0.52, "paint:a94f9a", "paint:e8c25a", 0.45, 1.0, 0.002)
    for k in range(6):
        x, z = -0.04 + 0.055 * (k % 3), 0.84 - 0.13 * (k // 3) - 0.03 * (k % 2)
        two(m, "paint:fbe0a0", (x, -0.0182, z + 0.012), (x - 0.012, -0.0182, z), (x, -0.0182, z - 0.012), (x + 0.012, -0.0182, z))
    m.sweep(STEEL, [(-0.07, -0.015, 0.995), (0.015, -0.008, 1.035), (0.1, -0.015, 0.995)], 0.005, 4)
    m.sweep(STEEL, [(0.015, -0.008, 1.03), (0.015, 0, 1.093)], 0.005, 4)
    # socks on clips, over the low front rail
    for k, col in enumerate(("fbfaf5", "fbfaf5", "e8567a", "e8567a", "3a3f5a", "3a3f5a")):
        x = -0.4 + k * 0.13 + 0.03 * (k % 2)
        sock = [(x - 0.028, 0.3), (x + 0.028, 0.3), (x + 0.028, 0.17), (x + 0.07, 0.135), (x + 0.06, 0.1), (x + 0.012, 0.11), (x - 0.028, 0.15)]
        two(m, "paint:" + col, *[(u, -0.135, v) for u, v in sock])
        peg(m, x, -0.133, 0.305, "plastic:3fb0c8")


@model("batten_light", ground=False, ao=0.15, ao_gain=0.5)
def batten_light(m):
    """A fluorescent batten under the ceiling."""
    m.box("plastic:f4f5f2", -0.6, -0.045, -0.045, 0.6, 0.045, 0.0, b=0.008)
    for s in (-1, 1):
        m.box("plastic:f4f5f2", min(s * 0.565, s * 0.6), -0.026, -0.085, max(s * 0.565, s * 0.6), 0.026, -0.04, b=0.006)
    m.cyl("lamp:fff4dc", -0.57, 0, -0.063, 0.018, 1.14, seg=10, axis="x")


@model("riser_doors", wall=True, ao=0.15, ao_gain=0.6)
def riser_doors(m):
    """Grey double doors of the service riser, with vents and a lock."""
    grey = "paint:9aa0a6"
    u = [(-0.55, 0), (-0.515, 0), (-0.515, 2.065), (0.515, 2.065), (0.515, 0), (0.55, 0), (0.55, 2.1), (-0.55, 2.1)]
    m.prism("paint:7d8288", u, -0.035, 0.0, b=0.004)
    m.box("paint:3a3d42", -0.004, -0.02, 0.015, 0.004, 0.0, 2.06)
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.004, s * 0.512))
        m.box(grey, x0, -0.022, 0.015, x1, 0.0, 2.06, b=0.003)
        c = s * 0.258
        for z in (0.2, 1.68):
            front(m, "paint:4a4e54", c - 0.17, z, c + 0.17, z + 0.23, -0.0235)
            for k in range(6):
                m.prism(grey, [(-0.033, z + 0.012 + k * 0.037), (-0.022, z + 0.004 + k * 0.037), (-0.022, z + 0.016 + k * 0.037), (-0.033, z + 0.024 + k * 0.037)],
                        c - 0.17, c + 0.17, plane="yz")
        for z in (0.28, 1.0, 1.78):
            m.cyl(STEEL, s * 0.512, -0.026, z, 0.008, 0.1, seg=6)
        m.box(STEEL, min(s * 0.012, s * 0.06), -0.034, 1.04, max(s * 0.012, s * 0.06), -0.022, 1.08, b=0.002)
    m.box(BRASS, -0.022, -0.05, 0.96, 0.022, -0.032, 1.02, b=0.005)
    m.sweep(CHROME, [(-0.014, -0.041, 1.015), (-0.014, -0.041, 1.055), (0.014, -0.041, 1.055), (0.014, -0.041, 1.015)], 0.005, 5)


@model("meter_box", wall=True, ao=0.15, ao_gain=0.6)
def meter_box(m):
    """Three small meters in a row on the wall."""
    for k in range(3):
        x = -0.26 + k * 0.26
        m.box("plastic:e8e2d0", x - 0.115, -0.07, 0.0, x + 0.115, 0.0, 0.25, b=0.012)
        m.box("plastic:d8d0bc", x - 0.095, -0.085, 0.015, x + 0.095, -0.07, 0.075, b=0.004)
        m.box("plastic:23282e", x - 0.065, -0.078, 0.11, x + 0.065, -0.068, 0.215, b=0.004)
        front(m, "plastic:fbfaf5", x - 0.045, 0.165, x + 0.045, 0.197, -0.0795)
        for i in range(5):
            front(m, "plastic:23282e", x - 0.038 + i * 0.017, 0.171, x - 0.028 + i * 0.017, 0.191, -0.081)
        m.cyl("plastic:c8352c", x + 0.03, -0.081, 0.13, 0.007, 0.004, seg=6, axis="y")
        m.cyl(STEEL, x, -0.035, 0.245, 0.012, 0.055, seg=6)
    m.sweep(STEEL, [(-0.375, -0.035, 0.288), (0.375, -0.035, 0.288)], 0.012, 6)


def sarong(m, px, y0, y1, drop, cols=10):
    """A batik sarong over a pole along Y: narrow bands, two rows of diamonds, a head panel with pointed shoots."""
    ts = (1.0, 0.93, 0.89, 0.6, 0.55, 0.5, 0.21, 0.16, 0.0)  # down the front from the hem to the pole
    path = [(-1, t) for t in ts[:-1]] + [(0, 0.0), (1, 0.0), (1, 0.5), (1, 1.0)]
    rows = []
    for side, t in path:
        z = 0.021 if side == 0 else 0.004 - (drop if side < 0 else drop * 0.45) * t
        rows.append([(px + side * (0.018 + 0.014 * t) + 0.028 * t * math.sin(j * 1.9 * 10 / cols + side),
                      y0 + (y1 - y0) * j / cols, z + 0.01 * t * math.sin(j * 1.3)) for j in range(cols + 1)])
    head = (4, 5)
    bands = ("e8c25a", "e8d8b0", None, "e8c25a", "e8d8b0", None, "e8c25a", "6a2030")

    def col(i, j):
        if i < len(bands) and bands[i]:
            return "paint:" + bands[i]
        return "paint:24506a" if j in head else "paint:8e2f2a"

    sheet(m, rows, col)
    for i in (2, 5):
        a, b = rows[i], rows[i + 1]
        for j in range(cols):
            def at(u, v, out, a=a, b=b, j=j):
                lo = [a[j][k] + (a[j + 1][k] - a[j][k]) * u for k in range(3)]
                hi = [b[j][k] + (b[j + 1][k] - b[j][k]) * u for k in range(3)]
                p = [lo[k] + (hi[k] - lo[k]) * v for k in range(3)]
                return (p[0] + out, p[1], p[2])

            mat = "paint:e8c25a" if j in head or j % 2 else "paint:e8d8b0"
            for side in (-1, 1):
                pts = [at(0.5, 0.18, side * 0.005), at(0.92, 0.5, side * 0.005), at(0.5, 0.82, side * 0.005), at(0.08, 0.5, side * 0.005)]
                skins(m, [(mat, pts if side > 0 else pts[::-1])])


@model("pole_laundry", ground=False, ao=0.25, ao_gain=0.45)
def pole_laundry(m):
    """Three bamboo poles 2.4 long out of their sockets (the wall at y = 0), with washing pegged along them."""
    m.box(STEEL, -0.43, -0.018, -0.05, 0.43, 0.0, 0.05, b=0.006)
    bam, node = "wood:d3ae66", "wood:a8843f"
    for x in (-0.35, 0.0, 0.35):
        m.cyl(DMETAL, x, -0.1, 0.0, 0.027, 0.085, seg=10, axis="y")
        m.cyl(bam, x, -2.4, 0.0, 0.016, 2.34, seg=8, axis="y")
        for k in range(1, 4):
            m.cyl(node, x, -k * 0.62 - 0.07 * (x > 0), 0.0, 0.0195, 0.016, seg=6, axis="y")

    def hung(px, y0, y1, drop, col, cols=6, n=6, over=True, amp=0.02):
        """A towel or a sarong over a pole along Y."""
        rows = []
        for side, i in [(-1, i) for i in range(n, 0, -1)] + [(0, 0)] + [(1, i) for i in range(3)]:
            t = i / n if side < 0 else i / 2
            d = drop if side < 0 else drop * 0.45
            z = 0.021 if side == 0 else 0.004 - d * t
            off = side * (0.018 + 0.014 * t)
            rows.append([(px + off + amp * t * math.sin(j * 1.9 + side), y0 + (y1 - y0) * j / cols, z + 0.01 * t * math.sin(j * 1.3))
                         for j in range(cols + 1)])
        sheet(m, rows, col)

    def pegged(px, yc, w, h, body, trim, slv=0.55, flare=0.05):
        shirt(m, lambda u, v, f: (px + f, yc + u, -0.045 - v), w, h, "paint:" + body, "paint:" + trim, flare, slv, 0.02)
        for s in (-1, 1):
            peg(m, px, yc + s * w * 0.36, -0.02, "plastic:3fb0c8" if s > 0 else "plastic:e8567a")

    # pole on the left: a shirt, a towel, a baby's things
    pegged(-0.35, -0.62, 0.38, 0.56, "5b8fd0", "fbfaf5")
    hung(-0.35, -1.53, -1.05, 0.66, lambda i, j: "paint:fbfaf5" if i in (1, 3) else "paint:e8967a")
    pegged(-0.35, -1.86, 0.2, 0.26, "f4c6cf", "e8567a", 0.45, 0.2)
    pegged(-0.35, -2.18, 0.17, 0.22, "cdeac0", "4f8f5a", 0.45, 0.2)
    # middle pole: a batik sarong and a shirt
    sarong(m, 0.0, -1.62, -0.55, 1.05)
    pegged(0.0, -2.05, 0.36, 0.52, "fbfaf5", "9aa0a6")
    # pole on the right: a dress, a face towel, two socks
    pegged(0.35, -0.8, 0.28, 0.66, "7a48b0", "e8c25a", 0.4, 0.55)
    hung(0.35, -1.68, -1.3, 0.34, lambda i, j: "paint:fbfaf5" if j % 2 else "paint:4f9a9e")
    for k in range(2):
        y = -1.96 - k * 0.14
        sock = [(y - 0.025, -0.03), (y + 0.025, -0.03), (y + 0.025, -0.17), (y - 0.04, -0.215), (y - 0.06, -0.185), (y - 0.025, -0.15)]
        two(m, "paint:d8453a", *[(0.35, u, v) for u, v in sock])
        peg(m, 0.35, y, -0.02)


@model("watering_can", ao=0.2, ao_gain=0.55)
def watering_can(m):
    """A small can, its spout toward +X."""
    can = "plastic:3f9e8a"
    m.lathe(can, [(0, 0), (0.09, 0), (0.1, 0.012), (0.093, 0.165), (0.098, 0.172), (0.084, 0.184), (0.052, 0.192), (0.048, 0.182)], 14)
    m.lathe("plastic:1f5a4e", [(0.049, 0.184), (0, 0.17)], 14)
    m.sweep(can, [(0.082, 0, 0.045), (0.15, 0, 0.11), (0.232, 0, 0.21)], 0.015, 7)
    with m.at(0.225, 0, 0.202, ry=42):
        m.lathe(can, [(0.014, -0.005), (0.04, 0.035), (0.038, 0.044), (0, 0.048)], 10)
    m.sweep(can, [(0.08, 0, 0.155), (0.13, 0, 0.115)], 0.006, 4)
    m.sweep(can, [(-0.04, 0, 0.183), (-0.033, 0, 0.222), (-0.012, 0, 0.248), (0.016, 0, 0.256), (0.044, 0, 0.245), (0.062, 0, 0.216), (0.07, 0, 0.178)], 0.009, 6)
    m.sweep(can, [(-0.088, 0, 0.162), (-0.122, 0, 0.163), (-0.147, 0, 0.142), (-0.153, 0, 0.108), (-0.146, 0, 0.072), (-0.122, 0, 0.051), (-0.093, 0, 0.047)], 0.01, 6)


# ---------------------------------------------------------------------------------------------- Makkah
RED, RED2, GOLD_C, CREAM_C, NAVY = "paint:8e2f2a", "paint:a8473a", "paint:d9a441", "paint:f0e2c4", "paint:24506a"


def knot(m, mat, x, y, z, r, d):
    """A turned knot of a lattice: a six-sided double cone toward the front."""
    rim = [(x + r * math.cos(TAU * i / 6), y, z + r * math.sin(TAU * i / 6)) for i in range(6)]
    fs = []
    for i in range(6):
        j = (i + 1) % 6
        fs.append((mat, [rim[i], rim[j], (x, y - d, z)]))
    skins(m, fs)


@model("mk_lattice", wall=True, ao=0.12, ao_gain=0.6)
def mk_lattice(m):
    """A mashrabiya screen, 1.6 x 1.4: two banks of knotted lattice under a row of pointed arches."""
    front(m, "paint:cfe0e4", -0.74, 0.06, 0.74, 1.34, -0.004)
    hole = [(-0.71, 0.09), (0.71, 0.09), (0.71, 1.31), (-0.71, 1.31)]
    m.prism(DWOOD, [(-0.8, 0), (0.8, 0), (0.8, 1.4), (-0.8, 1.4)], -0.06, 0.0, holes=(hole,))
    bead = [(-0.735, 0.065), (0.735, 0.065), (0.735, 1.335), (-0.735, 1.335)]
    m.prism(MWOOD, bead, -0.06, -0.072, holes=(hole,))
    m.box(DWOOD, -0.035, -0.055, 0.09, 0.035, 0.0, 1.0, b=0.008)
    m.box(DWOOD, -0.71, -0.055, 1.0, 0.71, 0.0, 1.05, b=0.008)
    w = 1.42 / 5
    holes = [arch_outline(-0.71 + w * i + 0.035, -0.71 + w * (i + 1) - 0.035, 1.07, 1.17, "pointed", 4, 0.11) for i in range(5)]
    m.prism(MWOOD, [(-0.71, 1.05), (0.71, 1.05), (0.71, 1.31), (-0.71, 1.31)], -0.045, -0.02, holes=holes)
    d = 0.145
    z0, z1 = 0.09, 1.0
    for x0, x1 in ((-0.71, -0.035), (0.035, 0.71)):
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        for k in range(-9, 10):
            for s in (-1, 1):  # the line x = cx + k d + s (z - cz)
                za, zb = sorted((cz + s * (x0 - cx - k * d), cz + s * (x1 - cx - k * d)))
                za, zb = max(z0, za), min(z1, zb)
                if zb - za < 0.04:
                    continue
                a = (cx + k * d + s * (za - cz), za)
                b = (cx + k * d + s * (zb - cz), zb)
                nx, nz = -0.009 * (b[1] - a[1]) / math.hypot(b[0] - a[0], b[1] - a[1]), 0.009 * (b[0] - a[0]) / math.hypot(b[0] - a[0], b[1] - a[1])
                y = -0.026 - 0.002 * (s > 0)
                skins(m, [(MWOOD, [(a[0] - nx, y, a[1] - nz), (b[0] - nx, y, b[1] - nz), (b[0] + nx, y, b[1] + nz), (a[0] + nx, y, a[1] + nz)])])
        for i in range(-12, 13):
            for j in range(-12, 13):
                x, z = cx + i * d / 2, cz + j * d / 2
                if (i + j) % 2 == 0 and x0 + 0.02 < x < x1 - 0.02 and z0 + 0.02 < z < z1 - 0.02:
                    knot(m, MWOOD, x, -0.028, z, 0.027, 0.024)


def cushion_run(m, x0, x1, y0, y1, z0, z1, r, base, front_bands=(), top_bands=(), back_col=None):
    """A firm cushion along X with rounded edges; woven bands run along it on the front face (z) and the top (y)."""
    pts = []  # (y, z, material of the edge that starts here), anticlockwise seen from +X

    def corner(cy, cz, a, mat):
        for i in range(4):
            t = math.radians(a + 30 * i)
            pts.append((cy + r * math.cos(t), cz + r * math.sin(t), mat))

    pts.append((y0 + r, z0, base))
    corner(y1 - r, z0 + r, 270, back_col or base)
    corner(y1 - r, z1 - r, 0, base)
    pts.pop()
    pts.append((y1 - r, z1, base))
    for a, b, mat in sorted(top_bands, key=lambda t: -t[1]):
        pts.append((b, z1, mat))
        pts.append((a, z1, base))
    corner(y0 + r, z1 - r, 90, base)
    for a, b, mat in sorted(front_bands, key=lambda t: -t[1]):
        pts.append((y0, b, mat))
        pts.append((y0, a, base))
    corner(y0 + r, z0 + r, 180, base)
    pts.pop()
    loop = []
    for p in pts:
        if not loop or math.hypot(p[0] - loop[-1][0], p[1] - loop[-1][1]) > 1e-4:
            loop.append(p)
        else:
            loop[-1] = p
    fs = []
    n = len(loop)
    for i in range(n):
        a, b = loop[i], loop[(i + 1) % n]
        fs.append((a[2], [(x0, a[0], a[1]), (x0, b[0], b[1]), (x1, b[0], b[1]), (x1, a[0], a[1])]))
    fs.append((base, [(x1, p[0], p[1]) for p in loop]))
    fs.append((base, [(x0, p[0], p[1]) for p in loop[::-1]]))
    skins(m, fs)


def diamonds(m, x0, x1, y, z, rx, rz, cols, step):
    """A row of woven diamonds on an upright face that looks to -Y."""
    n = int((x1 - x0) / step)
    pad = (x1 - x0 - n * step) / 2
    for i in range(n):
        x = x0 + pad + (i + 0.5) * step
        for k, s in ((0, 1.0), (1, 0.45)):
            front_y = y - 0.0025 * (k + 1)
            skins(m, [(cols[(i + k) % len(cols)], [(x - rx * s, front_y, z), (x, front_y, z - rz * s), (x + rx * s, front_y, z), (x, front_y, z + rz * s)])])


def seat(m, x0, x1, y0=-0.35, y1=0.35):
    """The seat cushion, its top at 0.24, woven on its front."""
    cushion_run(m, x0, x1, y0, y1, 0.0, 0.24, 0.035, RED,
                front_bands=((0.045, 0.062, GOLD_C), (0.076, 0.164, CREAM_C), (0.178, 0.195, GOLD_C)),
                top_bands=((y0 + 0.05, y0 + 0.075, GOLD_C), (y0 + 0.095, y0 + 0.11, CREAM_C)))
    diamonds(m, x0 + 0.02, x1 - 0.02, y0, 0.12, 0.042, 0.04, (RED, NAVY), 0.1)


def back_cushion(m, x0, x1, y0=0.13, y1=0.35):
    """A back cushion from the seat to 0.62."""
    cushion_run(m, x0, x1, y0, y1, 0.24, 0.62, 0.065, RED2,
                front_bands=((0.335, 0.355, GOLD_C), (0.385, 0.475, RED), (0.505, 0.525, GOLD_C)))
    diamonds(m, x0 + 0.04, x1 - 0.04, y0, 0.43, 0.045, 0.042, (GOLD_C, CREAM_C), 0.115)


def bolster(m, x, y0, y1):
    """An arm cushion lying on the seat, front to back."""
    with m.at(x, 0, 0, rz=90):
        cushion_run(m, y0, y1, -0.095, 0.095, 0.24, 0.43, 0.075, RED2)
    for y in (y0 + 0.06, y1 - 0.06):
        with m.at(x, y, 0.335):
            m.sweep(GOLD_C, [(0.097 * cx, 0, 0.097 * cz) for cx, cz in ((-1, -0.2), (-1, 0.2), (-0.72, 0.72), (-0.2, 1), (0.2, 1), (0.72, 0.72), (1, 0.2), (1, -0.2), (0.72, -0.72), (0.2, -0.98), (-0.2, -0.98), (-0.72, -0.72))],
                    0.009, 4, closed=True, up=(0, 1, 0))


@model("mk_majlis_run", ao=0.3, ao_gain=0.6)
def mk_majlis_run(m):
    """1.4 m of floor seating: seat top 0.24, back cushions to 0.62, an arm cushion at each end."""
    seat(m, -0.7, 0.7)
    for x0, x1 in ((-0.695, -0.004), (0.004, 0.695)):
        back_cushion(m, x0, x1)
    for s in (-1, 1):
        bolster(m, s * 0.595, -0.3, 0.126)


@model("mk_majlis_corner", ao=0.3, ao_gain=0.6)
def mk_majlis_corner(m):
    """The corner seat, 0.70 square: backs on +Y and -X, a square cushion in the angle."""
    seat(m, -0.35, 0.35)
    back_cushion(m, -0.35, 0.35)
    with m.at(rz=90):  # local x runs along +Y, local +y toward -X
        back_cushion(m, -0.35, 0.128)
    with m.at(-0.055, 0.05, 0.325, rz=45, rx=-14):
        m.box(GOLD_C, -0.12, -0.045, -0.09, 0.12, 0.045, 0.11, b=0.04, seg=2)
        two_y = -0.047
        skins(m, [(RED, [(-0.06, two_y, 0.01), (0, two_y, -0.05), (0.06, two_y, 0.01), (0, two_y, 0.07)])])


@model("mk_tray", ao=0.2, ao_gain=0.6)
def mk_tray(m):
    """A brass tray on a low folding stand: the dallah, six small cups, a bowl of dates. Its top is at 0.38."""
    for y in (-0.17, 0.17):
        for s in (-1, 1):
            m.sweep(DWOOD, [(s * 0.23, y + s * 0.012, 0.012), (-s * 0.19, y + s * 0.012, 0.355)], 0.015, 6)
        m.cyl(BRASS, 0.0, y - 0.03, 0.18, 0.012, 0.06, seg=8, axis="y")
    for x in (-0.19, 0.19):
        m.sweep(DWOOD, [(x, -0.19, 0.352), (x, 0.19, 0.352)], 0.014, 6)
    m.lathe(BRASS, [(0, 0.364), (0.29, 0.362), (0.325, 0.386), (0.318, 0.395), (0.292, 0.38), (0, 0.38)], 28)
    for r0, r1 in ((0.245, 0.262), (0.11, 0.12)):
        m.lathe(BRASS2, [(r1, 0.3815), (r0, 0.3815)], 28)
    x, y, z = -0.1, 0.06, 0.38
    m.lathe(BRASS, [(0.062, 0), (0.066, 0.014), (0.046, 0.03), (0.08, 0.075), (0.078, 0.105), (0.038, 0.148), (0.033, 0.172), (0.055, 0.19),
                    (0.05, 0.198), (0.022, 0.24), (0.008, 0.258), (0.015, 0.275), (0, 0.29)], 14, cx=x, cy=y, cz=z)
    for r, h in ((0.082, 0.09), (0.036, 0.158)):
        m.lathe(BRASS2, [(r - 0.006, h - 0.009), (r + 0.004, h), (r - 0.006, h + 0.009)], 14, cx=x, cy=y, cz=z)
    m.sweep(BRASS, [(x + 0.06, y, z + 0.085), (x + 0.11, y, z + 0.11), (x + 0.14, y, z + 0.175), (x + 0.185, y, z + 0.205)], 0.013, 6)
    m.sweep(BRASS, [(x - 0.04, y, z + 0.175), (x - 0.11, y, z + 0.185), (x - 0.128, y, z + 0.12), (x - 0.07, y, z + 0.065)], 0.009, 6)
    for i, (cx, cy) in enumerate(((-0.17, -0.12), (-0.085, -0.175), (0.015, -0.19), (0.11, -0.165), (-0.02, -0.095), (0.075, -0.075))):
        m.lathe("plastic:fbfaf5", [(0.017, 0), (0.028, 0.046), (0.024, 0.046), (0.015, 0.012), (0, 0.012)], 9, cx=cx, cy=cy, cz=z)
        m.lathe(BRASS, [(0.0268, 0.034), (0.0294, 0.047), (0.0276, 0.048)], 9, cx=cx, cy=cy, cz=z)
        if i < 4:
            m.lathe("plastic:8a5a2a", [(0.0235, 0.037), (0, 0.037)], 9, cx=cx, cy=cy, cz=z)
    x, y = 0.14, 0.075
    m.lathe("plastic:f0e8d8", [(0, 0), (0.05, 0), (0.095, 0.05), (0.083, 0.052), (0.05, 0.015), (0, 0.015)], 14, cx=x, cy=y, cz=z)
    m.lathe(NAVY, [(0.079, 0.028), (0.089, 0.04)], 14, cx=x, cy=y, cz=z)
    for i in range(13):
        a = i * 2.4
        rr = 0.055 * math.sqrt((i % 8) / 8)
        with m.at(x + rr * math.cos(a), y + rr * math.sin(a), z + (0.04 if i < 8 else 0.062), rz=i * 37):
            m.ball(("wood:5a2a1a", "wood:6a3418")[i % 2], 0, 0, 0, 0.018, 6, 4, 0.8)


@model("mk_lantern", ground=False, ao=0.15, ao_gain=0.45)
def mk_lantern(m):
    """A pierced brass lantern with coloured glass, 0.75 from the top of its chain (z = 0)."""
    m.lathe(BRASS, [(0, -0.022), (0.03, -0.02), (0.05, 0.0)], 12)
    for i in range(8):
        z = -0.035 - i * 0.03
        with m.at(0, 0, z, rz=90 * (i % 2)):
            m.sweep(BRASS, [(0.013 * math.cos(TAU * k / 6), 0, 0.02 * math.sin(TAU * k / 6)) for k in range(6)], 0.0035, 4, closed=True, up=(0, 1, 0))
    with m.shade(25):
        m.lathe(BRASS, [(0.142, -0.405), (0.15, -0.392), (0.105, -0.365), (0.07, -0.325), (0.03, -0.29), (0.012, -0.265), (0, -0.262)], 8)
    glass = ("c8453a", "3f9e8a", "e8a030", "3a6ab0")
    ang = [TAU * i / 8 for i in range(9)]
    ring_ = lambda r, z: [(r * math.cos(a), r * math.sin(a), z) for a in ang]  # noqa: E731
    top, bot = ring_(0.128, -0.405), ring_(0.108, -0.575)
    for i in range(8):
        face(m, "lamp:" + glass[i % 4], [bot[i], bot[i + 1], top[i + 1], top[i]])
        m.sweep(BRASS, [bot[i], top[i]], 0.0085, 4)
        mz = -0.49
        mid = tuple((top[i][k] + top[i + 1][k] + bot[i][k] + bot[i + 1][k]) / 4 for k in range(2))
        a = (ang[i] + ang[i + 1]) / 2
        with m.at(mid[0] * 1.012, mid[1] * 1.012, mz, rz=math.degrees(a) + 90):
            m.sweep(BRASS, [(-0.03, 0, 0), (0, 0, 0.055), (0.03, 0, 0), (0, 0, -0.055)], 0.004, 3, closed=True, up=(0, 1, 0))
        # pierced diamonds in the cap
        with m.at(0, 0, 0, rz=math.degrees(a)):
            skins(m, [("dark:3a2a10", [(0.121, -0.016, -0.379), (0.1335, 0, -0.392), (0.121, 0.016, -0.379), (0.104, 0, -0.364)])])
    for r, z in ((0.134, -0.405), (0.113, -0.577)):
        m.sweep(BRASS2, ring_(r, z)[:8], 0.011, 5, closed=True)
    with m.shade(25):
        m.lathe(BRASS, [(0, -0.69), (0.028, -0.672), (0.055, -0.64), (0.115, -0.58)], 8)
    m.lathe(BRASS, [(0, -0.75), (0.008, -0.725), (0.022, -0.71), (0.012, -0.695), (0, -0.685)], 8)


@model("mk_incense", ao=0.2, ao_gain=0.6)
def mk_incense(m):
    """A small incense burner on a side table."""
    for x in (-0.14, 0.14):
        for y in (-0.14, 0.14):
            m.lathe(DWOOD, [(0.018, 0), (0.026, 0.03), (0.016, 0.07), (0.022, 0.25), (0.015, 0.36), (0.024, 0.41)], 8, cx=x, cy=y)
    m.box(MWOOD, -0.15, -0.15, 0.12, 0.15, 0.15, 0.138, b=0.005)
    m.box(DWOOD, -0.16, -0.16, 0.36, 0.16, 0.16, 0.405)
    m.box(MWOOD, -0.2, -0.2, 0.405, 0.2, 0.2, 0.435, b=0.01)
    for x0 in (-0.12, -0.035, 0.05):
        skins(m, [(BRASS, [(x0, -0.1615, 0.3825), (x0 + 0.035, -0.1615, 0.368), (x0 + 0.07, -0.1615, 0.3825), (x0 + 0.035, -0.1615, 0.397)])])
    sq = lambda h, z: [(-h, -h, z), (h, -h, z), (h, h, z), (-h, h, z)]  # noqa: E731
    with m.shade(20):
        m.loft(DWOOD, [sq(0.062, 0.435), sq(0.055, 0.452), sq(0.025, 0.49), sq(0.028, 0.51), sq(0.07, 0.59)], caps=True)
        for h, z in ((0.066, 0.436), (0.028, 0.486), (0.072, 0.578)):
            m.loft(BRASS, [sq(h, z), sq(h + 0.004, z + 0.016)])
    for s in (-1, 1):
        for x in (-0.066, 0.066):
            m.sweep(BRASS, [(x * 0.42, s * 0.03, 0.51), (x, s * 0.072, 0.59), (x * 1.08, s * 0.078, 0.625)], 0.006, 4)
    skins(m, [("dark:2a2826", sq(0.066, 0.595))])
    for i in range(5):
        m.cbox(("wood:3a1c10", "lamp:e86a2a")[i % 2 and i < 4], -0.028 + i * 0.014, 0.015 * ((i % 3) - 1), 0.602, 0.022, 0.018, 0.014, rz=i * 40)
    m.mark("smoke", 0, 0, 0.62)
    m.box(BRASS, 0.07, -0.15, 0.435, 0.16, -0.08, 0.475, b=0.008)
    m.ball(BRASS2, 0.115, -0.115, 0.482, 0.01, 6, 4)


@model("mk_chest", ao=0.3, ao_gain=0.6)
def mk_chest(m):
    """A carved wooden chest, 1.1 x 0.5 x 0.55, with brass nails."""
    for x in (-0.49, 0.49):
        for y in (-0.19, 0.19):
            m.box(DWOOD, x - 0.045, y - 0.045, 0, x + 0.045, y + 0.045, 0.06, b=0.012)
    m.box(MWOOD, -0.53, -0.232, 0.05, 0.53, 0.232, 0.402, b=0.008)
    m.box(DWOOD, -0.545, -0.242, 0.405, 0.545, 0.242, 0.5, b=0.012)
    m.box(MWOOD, -0.5, -0.2, 0.498, 0.5, 0.2, 0.55, b=0.022, seg=2)
    for cx in (-0.34, 0.0, 0.34):
        outer = arch_outline(cx - 0.135, cx + 0.135, 0.085, 0.235, "pointed", 5, 0.14)
        inner = arch_outline(cx - 0.11, cx + 0.11, 0.11, 0.235, "pointed", 5, 0.115)
        m.prism(DWOOD, outer, -0.232, -0.244, holes=(inner,))
        for k, (s, col, y) in enumerate(((0.075, DWOOD, -0.238), (0.045, BRASS2, -0.242), (0.02, DWOOD, -0.245))):
            skins(m, [(col, [(cx - s, y, 0.21), (cx, y, 0.21 - s), (cx + s, y, 0.21), (cx, y, 0.21 + s)])])

    def nail(x, z, y=-0.243):
        m.cyl(BRASS, x, y - 0.008, z, 0.006, 0.008, r2=0.012, seg=6, axis="y")

    for s in (-1, 1):
        m.box(BRASS, min(s * 0.475, s * 0.535), -0.244, 0.05, max(s * 0.475, s * 0.535), -0.228, 0.402, b=0.003)
        m.box(BRASS, min(s * 0.475, s * 0.55), -0.25, 0.405, max(s * 0.475, s * 0.55), -0.238, 0.5, b=0.003)
        m.box(BRASS, min(s * 0.33, s * 0.37), -0.2, 0.5, max(s * 0.33, s * 0.37), 0.2, 0.55, b=0.002)
        for k in range(4):
            nail(s * 0.505, 0.09 + k * 0.09)
        m.sweep(BRASS, [(s * 0.53, -0.07, 0.3), (s * 0.543, -0.05, 0.25), (s * 0.543, 0.05, 0.25), (s * 0.53, 0.07, 0.3)], 0.008, 5)
    for i in range(15):
        x = -0.455 + i * 0.065
        nail(x, 0.452, -0.242)
    for i in range(10):
        x = -0.45 + i * 0.1
        nail(x, 0.068, -0.232)
    m.box(BRASS, -0.045, -0.254, 0.352, 0.045, -0.238, 0.43, b=0.008)
    m.cyl(DWOOD, 0, -0.258, 0.375, 0.01, 0.006, seg=8, axis="y")


@model("mk_curtain", wall=True, ao=0.3, ao_gain=0.55)
def mk_curtain(m):
    """A pair of heavy curtains tied back beside a window 1.8 wide, 2.2 high."""
    m.cyl(BRASS, -1.07, -0.07, 2.17, 0.016, 2.14, seg=10, axis="x")
    for s in (-1, 1):
        m.ball(BRASS, s * 1.085, -0.07, 2.17, 0.03, 10, 7)
        m.box(BRASS, s * 0.98 - 0.015, -0.07, 2.155, s * 0.98 + 0.015, 0.0, 2.185)
    # (height, inner edge, outer edge, depth of the folds)
    keys = ((2.15, 0.46, 1.03, 0.022), (1.75, 0.53, 1.03, 0.032), (1.35, 0.68, 1.03, 0.028), (1.08, 0.83, 1.03, 0.014), (0.95, 0.86, 1.02, 0.008),
            (0.82, 0.83, 1.03, 0.014), (0.55, 0.75, 1.04, 0.028), (0.28, 0.69, 1.05, 0.036), (0.07, 0.66, 1.055, 0.04), (0.012, 0.655, 1.055, 0.04))
    n = 18
    for s in (-1, 1):
        rows = []
        for z, a, b, deep in keys[::-1]:  # from the floor up: (next column) x (next row) looks to -Y
            row = [(s * (a + (b - a) * j / n), -0.062 - deep * math.sin(j * math.pi / 2.25), z) for j in range(n + 1)]
            rows.append(row if s > 0 else row[::-1])
        sheet(m, rows, lambda i, j, s=s: GOLD_C if i == 0 or (j == 0 if s > 0 else j == n - 1) else (RED if (j % 4) < 2 else "paint:7a2824"), both=False)
        m.sweep(GOLD_C, [(s * 1.045, -0.02, 0.99), (s * 0.97, -0.092, 0.955), (s * 0.87, -0.088, 0.94), (s * 0.845, -0.03, 0.965)],
                prof=[(-0.007, -0.03), (0.007, -0.03), (0.007, 0.03), (-0.007, 0.03)])
        m.sweep(GOLD_C, [(s * 0.93, -0.098, 0.95), (s * 0.93, -0.105, 0.85)], 0.008, 5)
        m.cyl(GOLD_C, s * 0.93, -0.105, 0.75, 0.032, 0.1, r2=0.012, seg=8)
    # the pelmet with its scalloped gold edge
    cols = 56
    top, mid, hem, low = [], [], [], []
    for j in range(cols + 1):
        x = -1.055 + 2.11 * j / cols
        y = -0.118 - 0.014 * math.sin(j * math.pi / 2)
        sc = math.sin((j % 8) / 8 * math.pi)
        top.append((x, -0.095, 2.16))
        mid.append((x, y, 2.05))
        hem.append((x, y, 1.99 - 0.07 * sc))
        low.append((x, y, 1.955 - 0.07 * sc))
    sheet(m, [low, hem, mid, top], lambda i, j: GOLD_C if i == 0 else RED2, both=False)
    face(m, RED2, [(-1.055, -0.072, 2.16), (-1.055, -0.095, 2.16), (1.055, -0.095, 2.16), (1.055, -0.072, 2.16)])


@model("mk_wallhang", wall=True, ao=0.1, ao_gain=0.5)
def mk_wallhang(m):
    """A woven wall carpet 1.4 x 0.9 on its rod: borders and three stepped medallions."""
    m.box("paint:7a2824", -0.695, -0.012, 0.055, 0.695, 0.0, 0.872)
    nx, nz = 28, 17

    def col(i, j):
        edge = min(i, nx - 1 - i, j, nz - 1 - j)
        if edge == 0:
            return "paint:7a2824"
        if edge == 1:
            return CREAM_C if (i + j) % 2 else RED
        if edge == 2:
            return GOLD_C
        u, v = i + 0.5, j + 0.5
        d = min(abs(u - cu) * 1.3 + abs(v - 8.5) for cu in (7.5, 14.0, 20.5))
        if d < 1.0:
            return CREAM_C
        if d < 2.4:
            return RED
        if d < 3.8:
            return GOLD_C
        return "paint:3f7f78" if d < 4.9 else NAVY

    rows = [[(-0.7 + 1.4 * i / nx, -0.014, 0.05 + 0.825 * j / nz) for i in range(nx + 1)] for j in range(nz + 1)]
    sheet(m, rows, lambda j, i: col(i, j), both=False)  # from the foot up: (next column) x (next row) looks to -Y
    for i in range(28):
        x = -0.675 + i * 0.05
        m.box(CREAM_C, x - 0.007, -0.016, 0.0, x + 0.007, -0.006, 0.058)
    m.cyl(DWOOD, -0.68, -0.02, 0.876, 0.014, 1.36, seg=8, axis="x")
    for s in (-1, 1):
        m.ball(BRASS, s * 0.677, -0.02, 0.876, 0.023, 8, 6)
