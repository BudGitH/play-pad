"""bus: the green articulated city bus (sheet C), front section, bellows and rear section (PLAY-032)."""

import json
import math
import os
from functools import partial

import numpy as np

import car
from car import Side, block, mark, ring, ring3
from vkit import Mesh, Rings, Skin, View, box, curve, faceted, grid_faces, lathe, move, outward, rounded, through, tube

NAME = "bus"
HERE = os.path.dirname(os.path.abspath(__file__))
ATLAS = os.path.join(HERE, "atlas.png")
with open(os.path.join(HERE, "atlas.json"), encoding="utf-8") as boxes:
    BOX = json.load(boxes)
HIP = (0.66, 1.06, 4.44)  # the driver's hip joints: the seat, wheel and column are placed round them
COLOURS = {"paint": (0.40, 0.97, 0.0)}
CAMS = {
    "q34": ((8.8, 3.0, 14.4), (0.2, 1.4, 1.0), 54), "r34": ((8.8, 3.1, -14.4), (0.2, 1.4, -1.0), 54),
    "nose": ((3.4, 1.9, 10.8), (0.3, 1.5, 4.4), 42), "tail": ((3.8, 2.2, -10.0), (0.3, 1.55, -4.2), 45),
    "roof": ((3.0, 4.2, -1.6), (1.1, 2.95, 2.2), 50), "bend": ((8.4, 5.2, 13.2), (0.2, 1.35, -0.4), 55),
}
SPAN = 11.6
# Scale: 2.55 m over the 197 px of the front view; the side view then reads 3.05 m high, 10.93 m long.
S = 0.0129
SIDE = Side(429.25, 241.5, S)
HALF = 1.275
JOINT = (521.0, 590.4)  # the bellows, side px
NOT_LINED = ("glass", "tint", "paint", "white", "red", "darkred", "amber", "lens", "gap", "matte", "silver", "chrome", "drl", "hole")  # only the window band gets an inner face here
FRONT_Y = ([4.5, 13, 22, 64, 156.5, 179, 200, 224, 238.5], [9, 23.5, 33.5, 70, 153.5, 177, 195, 221, 241.5])
REAR_Y = ([4.5, 15, 144, 192, 196, 225, 240.5], [5, 20, 141, 185, 187, 211, 241.5])


def metres(pairs):
    """A px -> side px table as px -> metres."""
    return (pairs[0], [float(SIDE.y(v)) for v in pairs[1]])


VSIDE = View("side", SIDE.mid, SIDE.ground, S)
VFRONT = View("front", 131.0, 238.5, 2 * HALF / 197, metres(FRONT_Y))
VREAR = View("rear", 98.7, 240.5, 2 * HALF / 184, metres(REAR_Y))
SPINE = [(40, 24.4), (50, 23.2), (100, 21), (200, 18.6), (300, 17.8), (520, 17.4), (590, 17.2), (700, 17.4), (800, 18.4), (832, 21)]


def rings():
    """The body from the skirt to the roof line, bumper to bumper."""
    side, out, marks = SIDE, [], []
    flank = [("X", 34), ("X", 129), ("X", 340), ("X", JOINT[0]), ("X", JOINT[1]), ("X", 720), ("X", 836)]

    def add(pts, front, rear):
        out.append(pts)
        marks.append([0.0, mark(side, pts, ("f", front))] + [mark(side, pts, a) for a in flank] + [mark(side, pts, ("r", rear)), 1.0])

    corner = dict(front=(46, 4.0), rear=(818, 4.2))
    flat = lambda w: [(46, w), (429, w), (818, w)]
    add(ring(side, [(10, 219), (34, 221.6), (136, 223), (600, 223), (760, 222.4), (836, 212.8), (848, 210.6)], flat(1.235), **corner), 0.98, 0.98)
    add(ring(side, [(6.4, 211), (34, 214), (136, 215), (600, 215), (760, 214), (836, 205), (852.4, 203)], flat(1.264), **corner), 1.0, 1.0)
    add(ring(side, [(5.6, 200), (34, 200.6), (136, 201), (600, 201), (760, 199), (836, 189.6), (853, 188)], flat(1.275), **corner), 1.0, 1.0)
    add(ring(side, [(6.4, 194), (34, 194), (136, 194), (600, 194), (760, 192), (836, 185), (850.8, 184.4)], flat(1.275), **corner), 1.0, 1.0)
    add(ring(side, [(7.2, 155), (34, 153), (850.6, 153)], flat(1.275), **corner), 1.0, 1.0)
    add(ring(side, [(9.4, 133), (850.4, 133)], flat(1.270), **corner), 1.0, 1.0)
    add(ring(side, [(14.6, 80), (848.6, 80)], flat(1.250), **corner), 0.98, 0.98)
    add(ring(side, [(24, 35), (846, 35)], flat(1.222), (54, 3.8), (816, 4.0)), 0.96, 0.96)
    add(ring(side, [(27.6, 28), (844, 27.6)], flat(1.180), (58, 3.6), (812, 3.8)), 0.93, 0.93)
    add(ring3(side, [(0, 34, 24.6), (.4, 34.4, 24.4), (.75, 37, 24), (.93, 44, 23.4), (.985, 58, 22.6), (1.0, 100, 21.6), (1.0, 429, 20.4), (1.0, 780, 20.2), (.985, 812, 20.6), (.93, 826, 21.4),
                     (.75, 834, 22), (.4, 837, 22.2), (0, 837.4, 22.2)]), 0.80, 0.80)
    X = np.linspace(42, 830, 1400)
    out.append(np.stack([np.zeros(1400), side.y(through(SPINE)(X)), side.z(X)], 1))
    run = lambda px: (px - 42) / (830 - 42)
    marks.append([0, 0.004, 0.02, run(129), run(340), run(JOINT[0]), run(JOINT[1]), run(720), 0.985, 0.996, 1.0])
    return out, marks


def surface():
    """The bus skin; the bumper's top edge at the back is a crease."""
    curves, marks = rings()
    return Rings(curves, marks, creases=(2, 3), nu=1500)


FRONT_ARCH = [(136.6, 226), (136.8, 200), *curve((139.6, 186), (147, 174.4), (157, 167), (167, 163), (176, 161.8), (187, 163.2), (198, 168.8), (207, 178.6), (213, 192), (215, 206)), (215.2, 226)]
REAR_ARCH = [(606.4, 226), (606.8, 200), *curve((611, 184), (620, 171), (633, 163.6), (646, 161.4), (659, 163.4), (671, 169.6), (680, 180.6), (685, 194), (686.2, 206)), (686.4, 226)]
WINDOWS_FRONT = [(238.6, 316.6), (330.8, 410.6), (425.4, 507.6)]
WINDOWS_REAR = [(608.4, 654.6), (668.6, 754.4), (769, 824)]
DOORWAY = [(38.6, 38), (126.6, 37), (126.6, 212), (38.6, 212)]


def panes(cut, x0, x1, **kw):
    """One window: two narrow vents over two tall panes."""
    mid = (x0 + x1) / 2
    for a, b in ((x0, mid - 1.6), (mid + 1.6, x1)):
        cut(VSIDE, rounded(a, 51.6, b, 65.4, 1.6, 2), "tint", **kw)
        cut(VSIDE, rounded(a, 71, b, 125.2, 1.6, 2), "tint", **kw)


def cut_details(skin, doors):
    """Everything on one half; doors: the kerb side has the doorway."""
    s, cut = skin.s, skin.cut
    front = partial(cut, zmin=float(SIDE.z(40)))
    rear = partial(cut, zmax=float(SIDE.z(824)))
    for arch in (FRONT_ARCH, REAR_ARCH):
        cut(VSIDE, arch, "hole")
    # front: black screen surround with the sign box, glass, white strip
    front(VFRONT, [(128, 21.2), (180, 22.4), *curve((211, 25), (220, 27), (223.4, 31), (224.6, 42)), (227.4, 100), *curve((228.6, 148), (227.6, 153.6), (223, 155.8)), (128, 156.6)], "black")
    front(VFRONT, [(128, 64.4), (221.6, 66.2), (223.8, 100), (224.8, 143.4), (128, 145)], "tint")
    front(VFRONT, [(207, 156.6), (229.6, 154.2), (229.6, 157.4), (215, 159.6), (206, 158.8)], "white")
    side = partial(cut, zmax=float(SIDE.z(20)))
    side(VSIDE, [(14, 152.4), (33.8, 151.2), (33.8, 154.8), (14, 156.6)], "white")
    # lamps and bumper
    front(VFRONT, [(193, 200.4), (199.4, 183), (228.8, 178.8), (228.4, 190), *curve((226.6, 195), (222.6, 197.4), (212, 199.2))], "black")
    front(VFRONT, [(195.4, 199), (200.8, 184.6), (227.4, 180.8), (227, 189.6), *curve((225, 194), (221.4, 196), (211.4, 197.8))], "lens", inset=0.008, wall="black")
    for cx, cy, r, mat in ((206.4, 189.8, 4.0, "chrome"), (206.4, 189.8, 2.4, "drl"), (216.6, 188.4, 3.4, "chrome")):
        t = np.linspace(0, 2 * math.pi, 14, endpoint=False)
        front(VFRONT, np.stack([cx + r * np.cos(t), cy + r * 1.1 * np.sin(t)], 1), mat, inset=0.012, wall="black")
    front(VFRONT, [(222.4, 183.4), (226.8, 182.6), (226.4, 190), (223, 193)], "amber", inset=0.006)
    side(VSIDE, [(8, 177.4), (20.2, 175.4), *curve((19.8, 184), (17.8, 189), (14, 192.6)), (8, 194.6)], "black")
    side(VSIDE, [(8, 179), (18.8, 177), *curve((18.2, 184), (16.4, 188), (13, 191)), (8, 193)], "lens", inset=0.006, wall="black")
    side(VSIDE, [(11.4, 180.4), (15.6, 180), (15.4, 186.4), (12, 187)], "amber", inset=0.004)
    front(VFRONT, [(200.6, 208.8), (222, 206.6), *curve((220, 211), (217, 214), (211, 215.2)), (201, 215.8)], "black", inset=0.012)
    front(VFRONT, [(204, 210), (217.6, 208.8), (213, 213.4), (204, 214)], "lens", inset=0.008)
    front(VFRONT, [(128, 203.6), (178, 203.6), (171.6, 206.8), (128, 207)], "matte", inset=0.02)
    front(VFRONT, [(141, 180.4), (188.6, 180.4), (187, 183), (141, 183)], "white", inset=-0.006)
    front(VFRONT, [(128, 180), (138.4, 180), (136.4, 183.8), (132.6, 185.8), (128, 186)], "silver", inset=-0.008)
    skin.line(VFRONT, [(205.4, 160), (198, 184), (190, 204), (184.4, 224)], 0.007, zmin=float(SIDE.z(40)))
    skin.line(VFRONT, [(178, 203.8), (190, 203.6)], 0.006, zmin=float(SIDE.z(40)))
    skin.line(VSIDE, [(24.6, 221), (24.6, 174.8), (31, 174.8)], 0.006)
    tail_end(skin, rear)
    sides(skin, doors)
    # split: a gap for the bellows, and the rear section as its own owner
    u0, u1 = (column(s, X) for X in JOINT)
    lo, hi = s.knots[0] - 1, s.knots[-1] + 1
    skin.region([(u0, lo), (u1, lo), (u1, hi), (u0, hi)], "hole")
    skin.region([(u1, lo), (s.length + 1, lo), (s.length + 1, hi), (u1, hi)], own="rear")


def column(s, X):
    """The u of the anchored column at a side px (the same on every ring)."""
    row = s.net[4]
    k = np.argmin(np.abs(row[:, 2] - float(SIDE.z(X))) + (row[:, 0] < 1.2))
    return s.u[k]


def tail_end(skin, rear):
    """Rear window, lamps, bumper joints and the plate recess."""
    rear(VREAR, [(101, 17.4), (60, 18), (24.6, 19.8), (22.6, 60), *curve((21, 104), (24, 108), (30, 110.4)), (101, 110.6)], "black")
    rear(VREAR, rounded(44.6, 40.4, 120, 82, 5, 3), "tint")
    rear(VREAR, [(88.6, 14.6), (101, 14.6), (101, 17), (88.6, 17)], "red")
    rear(VREAR, [(89, 26), (101, 26), (101, 31), (89, 31)], "darkred")
    t = np.linspace(0, 2 * math.pi, 12, endpoint=False)
    dot = lambda x, y, r: np.stack([x + r * np.cos(t), y + r * np.sin(t)], 1)
    rear(VREAR, dot(32.4, 31, 2.2), "red")
    rear(VREAR, dot(18.6, 208.4, 2.8), "amber")
    rear(VREAR, [(7.4, 143.8), (13, 144.6), (20.4, 148.4), (22, 166), (23.8, 192), (7.4, 192)], "black")
    rear(VREAR, [(8, 145.2), (12.6, 146), (18.4, 149.4), (19.8, 166), (21, 190.6), (8, 190.6)], "red")
    skin.cut(VSIDE, [(841.8, 141), (849, 141), (849, 184.4), (841.8, 184.4)], "red", zmin=float(SIDE.z(850)))
    rear(VREAR, [(11, 149), (17, 151), (17.6, 156.6), (11, 156.6)], "amber", inset=0.003)
    rear(VREAR, [(9, 159), (19.4, 159), (19.8, 165.4), (9, 165.4)], "amber", inset=0.003)
    rear(VREAR, [(9, 167), (20, 167), (20.4, 176), (9, 176)], "lens", inset=0.003)
    rear(VREAR, dot(15.4, 184, 3.4), "amber")
    rear(VREAR, [(101, 194.6), (64, 194.6), (69, 210.6), (101, 210.6)], "paint", inset=0.022)
    skin.line(VREAR, [(23.6, 192.8), (101, 193.6)], 0.016, zmax=float(SIDE.z(824)))
    skin.line(VREAR, [(21, 109), (21.4, 148)], 0.008, zmax=float(SIDE.z(824)))
    skin.line(VREAR, [(25.4, 194), (28, 224.6)], 0.008, zmax=float(SIDE.z(824)))
    skin.line(VSIDE, [(836, 185.4), (836, 212)], 0.007)


def sides(skin, doors):
    """Window bands, white belt line, indicators, door surround or driver's window."""
    cut = skin.cut
    if doors:
        cut(VSIDE, [(35, 213.6), (34.6, 130), *curve((36.4, 40), (37.6, 35.4), (41, 33.2)), (129, 32), (521.6, 30.6), (521.6, 131.6), (129.4, 132.2), (129.4, 214.8)], "black")
        cut(VSIDE, [(38.6, 212.2), (125, 212.2), (125, 214.8), (38.6, 214.8)], "white")
        cut(VSIDE, DOORWAY, "hole")
        for X in (34.6, 125):
            skin.line(VSIDE, [(X, 215), (X, 221.6)], 0.006)
        panes(cut, 140, 225.4)
    else:
        cut(VSIDE, [*curve((35, 150), (35.4, 60), (36.4, 40), (37.6, 35.4), (41, 33.2)), (129, 32), (521.6, 30.6), (521.6, 131.6), (129.4, 132.2), (100, 134), (80, 151)], "black")
        cut(VSIDE, [(43, 144), *curve((43, 64), (44, 54), (47, 51.6)), (122, 51.6), (122, 126), (96, 128), (76, 144)], "tint")
        panes(cut, 140, 225.4)
    for x0, x1 in WINDOWS_FRONT + WINDOWS_REAR:
        panes(cut, x0, x1)
    band = [(589.6, 30.6), (826, 30.8), *curve((831, 32), (833.6, 36), (834.6, 44)), *curve((835.4, 124), (834, 129.4), (829, 131.4)), (589.6, 131.6)]
    skin.mats.insert(0, (skin.to_uv(VSIDE, band), "black", 0.0, None))
    skin.lines.append((skin.mats[0][0], True))
    for X in (231.6, 324, 418, 661.4, 761.6):
        skin.line(VSIDE, [(X, 32), (X, 131)], 0.007)
    for x0, x1 in ((129.4 if doors else 100, 521.6), (589.6, 842)):
        cut(VSIDE, [(x0, 133), (x1, 132.6), (x1, 136.4), (x0, 136.8)], "white")
    cut(VSIDE, rounded(139.4, 144.6, 149.6, 149.6, 1.6, 2), "amber")
    skin.line(VSIDE, [(698, 215), (698, 171.6), (827, 171.6), (827, 205)], 0.004)


def door_leaf(X0, X1, own, rail):
    """One door leaf: black frame, tall glass, yellow grab rail on the inside."""
    out = Mesh()
    x, wide = 1.236, 0.036
    frame = partial(block, SIDE, x=x, wide=wide, mat="black", own=own, bevel=0.006)
    out.join(frame(X0, 38.6, X0 + 5.6, 211.4)).join(frame(X1 - 5.6, 38.6, X1, 211.4))
    out.join(frame(X0 + 4, 38.6, X1 - 4, 56)).join(frame(X0 + 4, 194, X1 - 4, 211.4))
    out.join(frame(X0 + 5, 177.6, X1 - 5, 180))
    out.join(block(SIDE, X0 + 5, 55, X1 - 5, 195, x, 0.010, "tint", own))
    for run in rail:
        out.join(tube([(x - 0.075, *SIDE.at(X, Y)) for X, Y in run], 0.014, "yellow", own, 6, smooth=10))
        for X, Y in (run[0], run[-1]):  # the brackets that hold it
            out.join(tube([(x - 0.075, *SIDE.at(X, Y)), (x, *SIDE.at(X, Y))], 0.010, "yellow", own, 6))
    return out


def door_leaves():
    """The two leaves of the kerb-side door."""
    out = door_leaf(39.4, 82, "door0", [[(48, 128), (58, 131), (66, 138), (70, 150), (72, 165)], [(48, 145.4), (58, 148.4), (69, 151.4)]])
    return out.join(door_leaf(83, 126, "door2", [[(119, 130.6), (110, 133), (102, 142), (95.6, 155), (93, 167)], [(119, 145), (106, 144), (99.6, 146)]]))


def bellows(folds=13, own="bellows"):
    """The pleated joint between the sections."""
    z0, z1 = float(SIDE.z(JOINT[0])), float(SIDE.z(JOINT[1]))
    lap = 12
    out = Mesh()
    rows = []
    for k in range(folds * 4 + 1):
        grow = (0.0, 0.026, 0.032, 0.026)[k % 4]
        rows.append((z0 + (z1 - z0) * k / (folds * 4), 1.245 + grow, float(SIDE.y(18.6)) + grow, float(SIDE.y(222)) - grow))
    outline = []
    for z, half, top, low in rows:
        r = 0.16
        arc = [(half - r + r * math.cos(t), top - r + r * math.sin(t)) for t in np.linspace(0, math.pi / 2, lap // 2)]
        pts = [(half - 0.02, low), (half, low + 0.4), (half, (top + low) / 2)] + arc + [(0, top)]
        pts += [(-x, y) for x, y in pts[-2::-1]]
        outline.append([(x, y, z) for x, y in pts])
    n = len(outline[0])
    verts = np.array(outline).reshape(-1, 3)
    skin = outward(faceted(verts, grid_faces(len(rows), n), "fabric", own, 80))
    p, nor, u, m, o = skin.arrays()
    zs = np.sort(p[..., 2], axis=1)
    where = ((z0 - zs.mean(1)) / (z0 - z1) * folds) % 1
    m = np.where((where < 0.2) | (where > 0.8), "fold", "fabric")
    out.add(p, nor, m, o, u).add(p[:, ::-1] * (0.985, 0.985, 1) + (0, 0.02, 0), -nor[:, ::-1], np.full(len(p), "fold"), o, u[:, ::-1])
    return out.join(box(0, float(SIDE.y(214)), (z0 + z1) / 2, 2.2, 0.05, abs(z1 - z0), "trim", own))


def pod(X, half, top, own, grille):
    """A roof pod: X = (nose, shoulder, shoulder, tail) side px, with a dark ribbed grille."""
    y0, y1 = float(SIDE.y(18.8)), float(SIDE.y(top))
    z = [float(SIDE.z(v)) for v in X]
    rows = []
    for f, h in ((0.0, 0.02), (0.35, 0.62), (0.75, 0.93), (1.0, 1.0)):
        rows.append((z[0] + (z[1] - z[0]) * f, h))
    rows += [(z[3] + (z[2] - z[3]) * f, h) for f, h in ((1.0, 1.0), (0.75, 0.93), (0.35, 0.62), (0.0, 0.02))]
    verts = []
    for zz, h in rows:
        y = y0 + (y1 - y0) * h
        verts += [(half, y0, zz), (half - 0.01, y0 + (y - y0) * 0.55, zz), (half - 0.07, y0 + (y - y0) * 0.92, zz), (half - 0.2, y, zz), (0, y + 0.012 * h, zz)]
        verts += [(-half + 0.2, y, zz), (-half + 0.07, y0 + (y - y0) * 0.92, zz), (-half + 0.01, y0 + (y - y0) * 0.55, zz), (-half, y0, zz)]
    out = outward(faceted(verts, grid_faces(len(rows), 9) + [tuple(range(9)), tuple(range(63, 72))], "paint", own, 35))
    out.join(box(0, y0 + 0.004, (z[0] + z[3]) / 2, 2 * half + 0.02, 0.022, abs(z[0] - z[3]) + 0.02, "gap", own))
    gx, g0, g1 = grille
    za, zb = float(SIDE.z(g0)), float(SIDE.z(g1))
    out.join(box(0, y1 + 0.010, (za + zb) / 2, 2 * gx, 0.018, za - zb, "matte", own, 0.004))
    count = int((za - zb) / 0.085)
    for k in range(count):
        out.join(box(0, y1 + 0.022, za - 0.05 - k * (za - zb - 0.1) / max(1, count - 1), 2 * gx - 0.05, 0.012, 0.026, "gun", own))
    return out


def stuck(skin, view, px, py, lift=0.0):
    """A point on the skin, either half, lift metres off it."""
    P, N = skin.spot(view, [(2 * view.cx - px if px < view.cx else px, py)])
    p = P[0] + N[0] * lift
    return np.array([-p[0] if px < view.cx else p[0], p[1], p[2]])


def extras(skin):
    """Mirrors, wipers, plates, sign and lettering."""
    out = Mesh()
    at = partial(stuck, skin, VFRONT)
    for pivot, elbow, blade in (((57.4, 157.6), (94, 138), ((77, 137), (140, 137.4))), ((204.8, 157.6), (173, 141.4), ((139.4, 142.4), (174, 141)))):
        out.join(tube([at(*pivot, 0.02), at((pivot[0] + elbow[0]) / 2, (pivot[1] + elbow[1]) / 2, 0.045), at(*elbow, 0.03)], [0.026, 0.016, 0.010], "matte", "body", 6))
        out.join(tube([at(*blade[0], 0.018), at((blade[0][0] + blade[1][0]) / 2, (blade[0][1] + blade[1][1]) / 2, 0.018), at(*blade[1], 0.018)], 0.011, "matte", "body", 6))
    z = float(SIDE.z(17))
    fy = lambda py: float(VFRONT.plane([(131, py)])[0, 1])
    for sign in (1, -1):
        arm = [(1.20, fy(46), float(SIDE.z(29))), (1.34, fy(44), z + 0.05), (1.46, fy(45), z + 0.09), (1.475, fy(55), z + 0.08), (1.475, fy(60), z + 0.06)]
        out.join(tube([(sign * x, y, q) for x, y, q in arm], [0.07, 0.065, 0.06, 0.05, 0.05], "black", "body", 8, smooth=16, squash=0.7))
        out.join(box(sign * 1.463, (fy(57) + fy(93)) / 2, z + 0.05, 0.225, fy(57) - fy(93), 0.13, "black", "body", 0.045))
        out.join(box(sign * 1.463, (fy(57) + fy(93)) / 2, z - 0.018, 0.185, (fy(57) - fy(93)) * 0.88, 0.006, "gun", "body"))
        out.join(car.flat_sign(sign * 1.50, 0.040, fy(88.6), fy(81.6), z + 0.1165, 1, BOX["warn"]))
    zf, zr = float(SIDE.z(6.0)), float(SIDE.z(852.4))
    ry = lambda py: float(VREAR.plane([(98.7, py)])[0, 1])
    out.join(box(0, (fy(210) + fy(222.4)) / 2, zf + 0.006, 55 * VFRONT.scale, fy(210) - fy(222.4), 0.02, "white", "body", 0.004))
    out.join(car.flat_sign(0, 26.6 * VFRONT.scale, fy(222), fy(210.6), zf + 0.0175, 1, BOX["busplate"]))
    out.join(car.flat_sign(0, 25.6 * VREAR.scale, ry(209), ry(197), zr - 0.004, -1, BOX["busplate"], own="rearbadge"))
    lay = partial(skin.patch, mat="decal", own="badge")
    out.join(skin.patch(VFRONT, 60, 27.4, 215, 58.4, 0.006, "led", "badge", BOX["led"], nx=14))
    out.join(lay(VFRONT, 99.6, 162.6, 162.6, 176.6, 0.004, uvbox=BOX["bus"], nx=8))
    out.join(lay(VFRONT, 109.8, 190, 151.8, 199, 0.004, uvbox=BOX["man"], nx=6))
    out.join(lay(VFRONT, 199, 126, 215.6, 142.6, 0.004, uvbox=BOX["wheelchair"], nx=3))
    out.join(lay(VREAR, 57.4, 123.4, 140.8, 142.6, 0.004, uvbox=BOX["bus"], nx=8, own="rearbadge"))
    out.join(lay(VREAR, 80.4, 94, 117, 103, 0.004, uvbox=BOX["man"], nx=6, own="rearbadge"))
    # Lettering on both flanks reads left to right: the far side uses its own patch.
    for u0, box_, x0, y0, x1, y1, own in ((0, "busside", 249.6, 153.4, 420.4, 200.6, "badge"), (0, "sbs", 729.6, 142.6, 807, 162.4, "rearbadge")):
        near = skin.patch(VSIDE, x0, y0, x1, y1, 0.004, "decal", own, BOX[box_], nx=8)
        out.join(near)
        a, b, c, d = BOX[box_]
        far = skin.patch(VSIDE, x0, y0, x1, y1, 0.004, "decal", own, [c, b, a, d], nx=8)
        out.join(far.mirrored())
    return out


def wheel(own, dual=False):
    """Bus wheel: bright rim, white disc with round holes, black hub with nuts."""
    R, rim, wide = 35.2 * S, 21.4 * S, 0.27
    out = car.tyre(R, wide, rim, own)
    out.join(lathe([(rim + 0.006, wide / 2 - 0.006), (rim - 0.004, wide / 2 + 0.004), (rim - 0.026, wide / 2 - 0.008), (rim - 0.030, -0.03), (rim - 0.030, -wide / 2)], "silver", own, 48))
    deep = -0.075 if dual else 0.040
    out.join(lathe([(rim - 0.028, wide / 2 - 0.09), (0.215, deep + 0.030), (0.190, deep + 0.036), (0.150, deep + 0.020), (0.105, deep + 0.018)], "white", own, 48))
    for k in range(10):
        hole = lathe([(0.0001, 0.0), (0.0175, 0.0)], "black", own, 10).moved(move(x=deep + 0.0365, y=0.2015, sx=1, sy=1.0, sz=1.4))
        out.join(car.spin(hole, 2 * math.pi * k / 10))
        nut = lathe([(0.0001, 0.028), (0.011, 0.026), (0.013, 0.0)], "gun", own, 6).moved(move(x=deep + 0.018, y=0.134))
        out.join(car.spin(nut, 2 * math.pi * (k + 0.5) / 10))
    hub = [(0.0001, deep + 0.11), (0.040, deep + 0.108), (0.075, deep + 0.095), (0.100, deep + 0.070), (0.108, deep + 0.010)]
    out.join(lathe(hub, "matte", own, 28))
    if dual:
        out.join(car.tyre(R, wide, rim, own).moved(move(x=-0.30)))
    return out.join(lathe([(rim - 0.03, -wide / 2 + 0.01), (0.05, -wide / 2 + 0.01)], "gap", own, 24))


def wheels():
    """Front pair and dual rear pair at the traced hubs."""
    out = Mesh()
    for name, X, x, dual in (("wheelF", 176, 1.105, False), ("wheelR", 645.8, 1.085, True)):
        w = wheel(name + "L", dual).moved(move(x=x, y=35.2 * S, z=float(SIDE.z(X))))
        out.join(w).join(w.mirrored(lambda n: n[:-1] + "R"))
    return out


def chair(x, X, own):
    """A passenger seat: blue shell with a yellow grab handle."""
    y, z = SIDE.at(X, 178)
    out = box(x, y, z, 0.43, 0.07, 0.42, "blue", own, 0.02)
    out.join(box(0, 0, 0, 0.43, 0.66, 0.06, "blue", own, 0.025).moved(move(x=x, y=y + 0.33, z=z - 0.22, rx=-0.10)))
    out.join(box(x, (y + float(SIDE.y(213))) / 2, z, 0.06, y - float(SIDE.y(213)), 0.30, "trim", own))
    return out.join(tube([(x - 0.15, y + 0.64, z - 0.27), (x - 0.13, y + 0.72, z - 0.28), (x + 0.13, y + 0.72, z - 0.28), (x + 0.15, y + 0.64, z - 0.27)], 0.012, "yellow", own, 6))


def deck(X0, X1, Y0, Y1, wide, mat, own):
    """A level slab from X0 to X1 (px), narrow between the wheels so that it stays out of the tyres."""
    out, at = Mesh(), X0
    for X in (176, 645.8):
        if X0 < X < X1:
            out.join(block(SIDE, at, Y0, X - 42, Y1, 0, wide, mat, own))
            out.join(block(SIDE, X - 42, Y0, X + 42, Y1, 0, 1.0, mat, own))
            at = X + 42
    return out.join(block(SIDE, at, Y0, X1, Y1, 0, wide, mat, own))


def inside_parts(drive=1):
    """Floor, driver's place with its wheel and screen, seats, poles; wheel boxes."""
    out = Mesh()
    out.join(deck(36, 521, 212.6, 216, 2.40, "trim", "inside"))
    out.join(deck(590, 770, 212.6, 216, 2.40, "trim", "rearinside"))
    for X, own in ((176, "inside"), (645.8, "rearinside")):  # wheel boxes: a wall and a lid clear of the tyres
        for sign in (1, -1):
            out.join(block(SIDE, X - 42, 158, X + 42, 213, sign * 0.50, 0.03, "trim", own))
            out.join(block(SIDE, X - 42, 157.6, X + 42, 160, sign * 0.86, 0.74, "trim", own))
            for q in (X - 42, X + 42):
                out.join(block(SIDE, q - 0.8, 158, q + 0.8, 213, sign * 0.86, 0.74, "trim", own))
    out.join(block(SIDE, 760, 172, 832, 207, 0, 2.20, "trim", "rearinside", 0.02))
    # Lining: ceiling and the walls under the windows (the window band has its own inner face).
    for X0, X1, own in ((50, 521, "inside"), (590, 826, "rearinside")):
        out.join(block(SIDE, X0, 28.4, X1, 30.4, 0, 2.20, "white", own))
        for sign in (1, -1):
            start = 130 if X0 == 50 and sign == drive else X0
            out.join(block(SIDE, start, 134, X1, 170, sign * 1.215, 0.02, "trim", own))
    d = -drive  # the driver sits away from the kerb
    dash = [(24, 140), (44, 138), (52, 142), (52, 156), (42, 170), (40, 212), (24, 212)]
    out.join(car.slab(SIDE, dash, 0.0, 2.30, "trim", "inside", 0.02))
    out.join(car.cockpit(HIP, d, 0.26, 18, 0.18, SIDE.at(50, 146), wide=0.52, back=0.56))
    out.join(block(SIDE, 60, 191, 104, 213, 0.70 * d, 0.90, "trim", "inside", 0.02))
    out.join(block(SIDE, 118, 90, 120, 213, 0.70 * d, 0.95, "trim", "inside"))
    for X in (252, 312, 372, 432, 492):
        for x in (0.98, 0.52, -0.52, -0.98):
            out.join(chair(x, X, "inside"))
    for X in (712, 772):
        for x in (0.98, 0.52, -0.52, -0.98):
            out.join(chair(x, X, "rearinside"))
    for x in (0.90, 0.45, 0, -0.45, -0.90):
        out.join(chair(x, 818, "rearinside"))
    top, low = float(SIDE.y(30)), float(SIDE.y(213))
    for X, own in ((132, "inside"), (222, "inside"), (342, "inside"), (462, "inside"), (606, "rearinside"), (690, "rearinside")):
        for x in (0.30, -0.30):
            q = float(SIDE.z(X))
            out.join(tube([(x, low, q), (x, top, q)], 0.017, "yellow", own, 6))
    return out


def under():
    """Dark belly pans of both sections."""
    return deck(20, 521, 216, 226, 1.50, "matte", "body").join(deck(592, 780, 216, 226, 1.40, "matte", "rear"))


def skins(step, edge):
    """The kerb-side half (with doors) and the road-side half."""
    s = surface()
    a, b, c, d = column(s, 60), column(s, JOINT[0]), column(s, JOINT[1]), column(s, 800)
    count = lambda u0, u1, gap: max(2, int((u1 - u0) / gap))
    cols = np.unique(np.concatenate([np.linspace(0, a, count(0, a, step)), np.linspace(a, b, count(a, b, step * 3)), np.linspace(b, c, 3), np.linspace(c, d, count(c, d, step * 3)), np.linspace(d, s.length, count(d, s.length, step))]))
    squeeze = lambda u: np.interp(u, [0, a, b, c, d, s.length], np.cumsum([0, a, (b - a) * 0.12, (c - b) * 0.12, (d - c) * 0.12, s.length - d]))
    halves = []
    for doors in (True, False):
        skin = Skin(s, step, edge, cols, fine=(6, 10, 0.022), squeeze=squeeze)
        cut_details(skin, doors)
        halves.append(skin)
    return halves


def drawn(axis, c, own, mat):
    """Which triangles the reference view shows: perspective hides the far section, and
    the rear drawing has no mirrors."""
    del own, mat
    return c[:, 2] > 0 if axis == "front" else c[:, 2] < 0 if axis == "rear" else c[:, 2] > -99


def build(step=0.085, edge=0.06, drive=-1):
    """The whole bus. Owners: body, rear (turns at the joint), bellows, door0 / door2 (leaves)."""
    left, right = skins(step, edge)
    out = Mesh()
    for skin, flip in ((left, False), (right, True)):
        half = skin.build("paint", "body")
        for own in ("body", "rear"):
            half.join(skin.shell(own, 0.035, "trim", keep=NOT_LINED))
        for arch, own in ((FRONT_ARCH, "body"), (REAR_ARCH, "rear")):
            half.join(skin.tunnel(VSIDE, [(X, min(Y, 214)) for X, Y in arch], 0.70, own=own))
        out.join(half.mirrored() if flip else half)
    out.join(door_leaves()).join(bellows()).join(extras(left)).join(under())
    out.join(pod((193, 208, 322, 333), 0.86, 9.6, "body", (0.50, 214, 318)))
    out.join(pod((406.4, 418, 502, 512.6), 0.80, 9.4, "body", (0.37, 420, 500)))
    out.join(pod((672.4, 692, 775, 797), 1.03, 5.2, "rear", (0.37, 697, 768)))
    if drive > 0:
        out = out.mirrored()
    return out.join(inside_parts(-drive)).join(wheels())
