"""dyna: the white flatbed lorry (Toyota Dyna), traced from sheet A (PLAY-032)."""

import json
import math
import os
from functools import partial

import numpy as np

import car
from car import Side, block, mark, ring, ring3, slab, smoothstep
from vkit import Mesh, Rings, Skin, View, box, curve, extrude, lathe, move, rounded, through, tube

NAME = "dyna"
HERE = os.path.dirname(os.path.abspath(__file__))
ATLAS = os.path.join(HERE, "atlas.png")
with open(os.path.join(HERE, "atlas.json"), encoding="utf-8") as boxes:
    BOX = json.load(boxes)
HIP = (0.41, 0.985, 1.30)  # the driver's hip joints: the seat, wheel and column are placed round them
COLOURS = {"paint": (0.80, 0.80, 0.79), "paint2": (0.80, 0.80, 0.79)}
CAMS = {
    "q34": ((4.6, 2.1, 7.6), (0, 0.85, 0.1), 60), "r34": ((4.9, 2.3, -7.4), (0, 0.85, -0.2), 60),
    "nose": ((2.0, 1.5, 5.2), (0.2, 0.95, 1.9), 50), "tail": ((2.0, 1.9, -5.0), (0.2, 0.85, -1.7), 50),
}
SPAN = 5.0
# Scale: the published 2.50 m wheelbase over 276.5 px. Height then reads 2.08 m (1.99), length 4.43 m (4.69).
S = 2.5 / 276.5
SIDE = Side(258.75, 234.0, S)
HALF, DECK = 0.812, 0.85
FRONT_Y = ([4.5, 16, 100, 129, 150, 156, 183, 186.5, 217, 242], [4.5, 14.5, 88.5, 116, 139, 146, 169.5, 172, 202, 234])
REAR_Y = ([4.5, 90, 97, 130, 136.5, 144, 162, 187, 200, 229], [4.5, 91, 98.5, 130, 137.5, 145, 162, 170, 184, 234])
CAB_Y = ([4.5, 19, 49, 56, 90], [4.5, 23, 57, 64, 91])


def metres(pairs):
    """A px -> side px table as px -> metres."""
    return (pairs[0], [float(SIDE.y(v)) for v in pairs[1]])


VSIDE = View("side", SIDE.mid, SIDE.ground, S)
VFRONT = View("front", 120.5, 242.0, 2 * HALF / 186, metres(FRONT_Y))
VREAR = View("rear", 94.2, 229.0, 2 * DECK / 176.5, metres(REAR_Y))
VCAB = View("rear", 89.0, 229.0, 2 * DECK / 176.5, metres(CAB_Y))
ROOF = [(70, 9), (85, 6.6), (100, 5.6), (120, 4.8), (140, 4.5), (150, 4.8), (157, 7.4)]


def rings():
    """The cab, bottom to top, from the middle of the bumper round to the back wall."""
    side, out, marks = SIDE, [], []

    def add(pts, anchors):
        out.append(pts)
        marks.append([0.0] + [mark(side, pts, a) for a in anchors] + [1.0])

    low = [("f", 0.60), ("X", 60), ("X", 118), ("r", 0.66)]
    corner = dict(front=(50, 3.0), rear=(150, 7))
    add(ring(side, [(20, 200.6), (42, 202), (160, 202)], [(42, .775), (75, .765), (160, .765)], (52, 3.0), (152, 7)), low)
    add(ring(side, [(15.4, 194), (42, 195), (160, 195)], [(42, .805), (75, .780), (160, .780)], **corner), low)
    add(ring(side, [(14.2, 174), (42, 173.4), (160, 173)], [(42, .812), (75, .800), (160, .800)], **corner), low)
    add(ring(side, [(17.4, 169.4), (42, 168.6), (160, 168)], [(42, .806), (75, .800), (160, .800)], **corner), low)
    add(ring(side, [(17.2, 146), (42, 142.6), (160, 144)], [(42, .808), (75, .806), (160, .800)], **corner), low)
    add(ring(side, [(16.8, 120), (42, 113), (160, 120)], [(42, .808), (75, .806), (160, .800)], **corner), low)
    add(ring(side, [(19, 103), (42, 100), (162, 100)], [(42, .806), (75, .804), (162, .796)], (52, 3.0), (152, 7)), low)
    top = ("X", 118)
    add(ring3(side, [(0, 22.6, 92.4), (.35, 23.6, 91.8), (.57, 25.6, 90.6), (.70, 28.4, 89), (.765, 32.4, 87.6), (.790, 38, 87), (.797, 50, 87), (.799, 100, 87), (.792, 145, 87), (.775, 160, 87),
                     (.72, 166.4, 87), (.60, 168.4, 87), (.3, 169, 87), (0, 169, 87)]), [("f", 0.60), ("X", 48), top, ("r", 0.66)])
    add(ring3(side, [(0, 41, 50), (.35, 42, 50), (.56, 44.4, 50), (.665, 47.4, 50), (.718, 51, 50), (.742, 57, 50), (.752, 75, 50), (.752, 120, 50), (.742, 148, 50), (.722, 158, 50),
                     (.66, 163.4, 50), (.5, 165.4, 50), (.25, 166, 50), (0, 166, 50)]), [("f", 0.56), ("X", 60), top, ("r", 0.61)])
    add(ring3(side, [(0, 59.4, 17), (.35, 60.2, 17), (.53, 62.2, 17), (.622, 65, 17.4), (.668, 69, 17.8), (.692, 76, 17.6), (.704, 92, 17), (.704, 125, 16.6), (.694, 147, 17), (.672, 156, 17.6),
                     (.60, 161, 18), (.45, 163, 18), (.22, 163.6, 18), (0, 163.6, 18)]), [("f", 0.525), ("X", 74), top, ("r", 0.56)])
    add(ring3(side, [(0, 66.4, 10.8), (.30, 67, 10.8), (.46, 69, 10.8), (.545, 72.6, 10.8), (.598, 79, 10.4), (.625, 95, 9.8), (.628, 125, 9.4), (.618, 145, 9.6), (.59, 153, 10.4),
                     (.50, 158, 11), (.36, 160, 11), (.18, 160.6, 11), (0, 160.6, 11)]), [("f", 0.455), ("X", 82), top, ("r", 0.49)])
    X = np.linspace(86, 147, 900)  # the ridge starts well behind the front edge, or the skin folds back on itself
    out.append(np.stack([np.zeros(900), side.y(through(ROOF)(X)), side.z(X)], 1))
    marks.append([0, 0.08, 0.16, 0.55, 0.93, 1.0])
    return out, marks


def surface():
    """The cab skin with its wheel-arch swell and pressed roof ribs."""
    curves, marks = rings()
    s = Rings(curves, marks, creases=(1, 2, 3, 6, 7))
    swell = through(SWELL)
    k_top = s.knots[10]

    def dress(P, N, u, v):
        X, Y = SIDE.mid - P[..., 2] / S, SIDE.ground - P[..., 1] / S
        out = P.copy()
        facing = smoothstep(0.5, 0.9, N[..., 0]) * smoothstep(41, 52, X)
        below = Y - swell(np.clip(X, 41, 165))
        out[..., 0] += facing * 0.020 * smoothstep(-4.5, 9, below) * (1 - 0.5 * smoothstep(6, 40, below))
        roof = (v >= k_top)[:, None] * smoothstep(84, 92, X) * smoothstep(150, 142, X)
        for rib in (0.0, 0.21, 0.42):
            out[..., 1] += 0.007 * roof * smoothstep(0.066, 0.050, np.abs(P[..., 0] - rib))
        return out

    s.shape(dress)
    return s


ARCH = [(75.4, 188), (76.4, 180), *curve((79.6, 171), (87.6, 158.6), (98, 150.4), (109, 146.6), (120, 145.6)), (160.4, 144.4), (175, 144.4), (175, 208), (72, 208)]
WINDOW = [*curve((43, 87), (46, 73), (51, 59.6), (60, 42), (68, 28), (73, 21.6), (80, 18), (94, 16.8)), *curve((132, 16.4), (138, 17.8), (141, 22.4), (141.2, 30)), *curve((139.4, 58), (137, 66), (130.4, 72)), (48.4, 107.4), (44.4, 105.4), (42.4, 98)]
PANE = [(52, 69), *curve((62.6, 44.6), (70.4, 30.4), (75.6, 24.4), (83, 21.4), (96, 20.4)), *curve((132, 20), (136.6, 21.4), (137.8, 26)), *curve((136, 57), (133.4, 64.4), (128, 69)), (54, 101.4), (51.4, 99)]
SWELL = [(41, 167), (60, 153), (80, 138.5), (100, 128), (115, 123.6), (130, 121.6), (165, 121)]  # the pressed line over the arch
DOOR = [(37, 88), *curve((41, 75), (50, 53), (60, 32), (66, 21.4), (72.6, 16), (83, 13.4), (100, 12.6)), *curve((141, 12), (147, 14.4), (149.6, 21.6), (150.4, 40)), *curve((151, 116), (149, 128), (144, 136), (136, 145.4))]
DOOR_FRONT = [*curve((37, 88), (36.4, 110), (36.4, 142), (37.6, 168), (41, 187.4))]


def cut_details(skin):
    """Glass, lamps, grilles, bumper openings, doors and shut lines."""
    s, cut = skin.s, skin.cut
    base = s.knots[7]
    front = partial(cut, vmax=base + 0.01, zmin=float(SIDE.z(44)))
    cut(VSIDE, ARCH, "hole", vmax=base - 0.05)
    cut(VSIDE, [(40.6, 187.2), (76, 187.2), (72, 204), (40.6, 204)], "matte", vmax=base - 0.05, zmax=float(SIDE.z(40)))
    cut(VSIDE, [(54, 188.8), (62, 188.8), (62, 190.8), (54, 190.8)], "amber", vmax=base)
    # windscreen
    snap = (base, 0.03)
    cut(VFRONT, [(118, 15.4), (160, 16.2), (184, 17.8), *curve((192, 20), (197.6, 26), (202, 46), (206, 70), (208, 89)), *curve((205.6, 96.6), (196, 101), (170, 103.6), (118, 105))], "black", vmin=base - 0.02, snap=snap)
    cut(VFRONT, [(118, 19.4), (160, 20), (183, 21.6), *curve((190.4, 24), (194.4, 30), (198.6, 49), (202.4, 72), (204, 86)), *curve((201, 93), (190, 96.6), (165, 99), (118, 100.4))], "tint", vmin=base)
    # front panel lines, lamps, grilles
    skin.line(VFRONT, curve((118, 129), (150, 128.4), (175, 126.8), (199, 124)), 0.006, vmax=base)
    skin.line(VFRONT, [(199.5, 121), (199.6, 126), (199.4, 149)], 0.006, vmax=base)
    skin.line(VSIDE, [(33, 112), (36.6, 110.8), (44, 107.6)], 0.004)
    skin.line(VFRONT, curve((172, 152), (190, 150.4), (200, 149.6), (203.6, 152), (204.6, 157)), 0.005, vmax=base)
    lamp = [*curve((168, 182.8), (171, 173), (174.6, 165.4), (180, 161.6)), (212.6, 153.8), (213, 182), (168, 183.6)]
    front(VFRONT, lamp, "black")
    cut(VSIDE, [(19, 147), (36.4, 142.6), (37.4, 169), (19, 170.6)], "black", vmax=base, zmax=float(SIDE.z(24)))
    front(VFRONT, [*curve((170.8, 181), (173.6, 173), (177, 166.8), (181.6, 163.4)), (200.4, 159.6), (200.4, 181)], "lens", inset=0.012, wall="chrome")
    front(VFRONT, [*curve((179, 178), (180, 171), (184, 166.4), (190, 165.4)), *curve((195, 167.4), (198, 172), (197.6, 178))], "chrome", inset=0.030, wall="chrome")
    front(VFRONT, [(186, 175.6), (186, 170.6), (192.4, 170.6), (192.4, 175.6)], "drl", inset=0.022, wall="chrome")
    front(VFRONT, [(202, 159), (212.4, 156.6), (212.4, 180.6), (202, 181)], "lens", inset=0.006)
    front(VFRONT, [(202.4, 160), (211.6, 158.6), (211.6, 166.4), (202.4, 165)], "amber", inset=0.004)
    cut(VSIDE, [(22, 148.4), (35, 145.2), (35.8, 166.6), (22, 168.4)], "lens", vmax=base, inset=0.004, zmax=float(SIDE.z(24)))
    cut(VSIDE, [(25, 149.4), (31, 148.4), (31, 153.6), (25, 154)], "amber", vmax=base, zmax=float(SIDE.z(24)))
    front(VFRONT, [(118, 152), (175.8, 151.6), *curve((170.6, 157.4), (163, 162), (150, 163.4)), (118, 163.8)], "black", inset=0.024, wall="matte")
    for y0 in (154.6, 159.4):
        front(VFRONT, [(118, y0), (171.4 - (y0 - 154) * 1.1, y0 - 0.3), (170.4 - (y0 - 154) * 1.1, y0 + 1.2), (118, y0 + 1.5)], "gun", inset=0.012)
    front(VFRONT, [(118, 173.4), (163.6, 173.4), (158.4, 184), (118, 185)], "black", inset=0.028, wall="matte")
    front(VFRONT, [(118, 178.4), (160.6, 178.2), (159.8, 179.8), (118, 180)], "gun", inset=0.014)
    skin.line(VFRONT, [(118, 185), (170, 184.4), (213, 182.8)], 0.020, vmax=base, zmin=float(SIDE.z(44)))
    front(VFRONT, [(149.6, 199.4), (180, 198.4), *curve((179, 204), (175.6, 209), (171, 210.4)), *curve((151, 210.4), (147.6, 208), (147, 205))], "black", inset=0.035, wall="matte")
    t = np.linspace(0, 2 * math.pi, 18, endpoint=False)
    front(VFRONT, np.stack([194.8 + 5.8 * np.cos(t), 203.6 + 5.8 * np.sin(t)], 1), "lens", inset=0.008, wall="gun")
    # side and rear glass, handle, doors
    cut(VSIDE, WINDOW, "black", vmin=base - 0.35)
    cut(VSIDE, PANE, "tint", vmin=base - 0.35)
    cut(VCAB, rounded(55.4, 19, 95, 49.4, 6, 4), "black", vmin=base - 0.05, floor=0.2)
    cut(VCAB, rounded(59, 22.6, 95, 46, 4, 4), "tint", vmin=base - 0.05, floor=0.2)
    cut(VSIDE, [*curve((123, 118.4), (123.6, 114), (127.4, 109.6), (133, 108)), (142, 107.6), (144.8, 109.6), (145, 116.6), (142, 119.4), (125, 120)], "black", vmax=base, inset=0.024, wall="matte")
    cut(VSIDE, [*DOOR, *ARCH[6:1:-1], (75.4, 187.4), *DOOR_FRONT[::-1]], own="door0")
    # edges that run along the pressed line over the wheel arch, so that the light on it is even
    crest = through(SWELL)
    X = np.linspace(50, 128, 40)
    for top, low in ((-4.5, -1), (1.5, 4), (6.5, 9)):
        cut(VSIDE, [*zip(X, crest(X) + top), *zip(X[::-1], crest(X[::-1]) + low)])
    skin.line(VSIDE, DOOR, 0.007)
    skin.line(VSIDE, DOOR_FRONT, 0.009)
    skin.line(VSIDE, [(37, 140), (37.8, 168), (41, 187.4), (41, 202)], 0.014)


def stuck(skin, view, px, py, lift=0.0):
    """A point lying on the cab, on either half, lift metres off the surface."""
    P, N = skin.spot(view, [(2 * view.cx - px if px < view.cx else px, py)])
    p = P[0] + N[0] * lift
    return np.array([-p[0] if px < view.cx else p[0], p[1], p[2]])


def front_parts(skin):
    """Wipers, washers, number plate, grille ovals and the Dyna script."""
    out = Mesh()
    at = partial(stuck, skin, VFRONT)
    for pivot, elbow, blade in (((55.5, 106.6), (105, 96), ((80, 95.6), (134, 97.4))), ((126, 109), (172, 93.6), ((153, 95), (198, 91.6)))):
        out.join(tube([at(*pivot, 0.010), at((pivot[0] + elbow[0]) / 2, (pivot[1] + elbow[1]) / 2, 0.024), at(*elbow, 0.020)], [0.012, 0.009, 0.007], "matte", "body", 6))
        out.join(tube([at(*blade[0], 0.012), at(*elbow, 0.014), at(*blade[1], 0.012)], 0.007, "matte", "body", 6))
    for px, py in ((91, 108.6), (157, 108.4)):
        p = at(px, py)
        out.join(box(p[0], p[1], p[2], 0.030, 0.022, 0.022, "matte", "body", 0.005))
    y0, y1 = (float(VFRONT.plane([(120.5, py)])[0, 1]) for py in (215.6, 193.6))
    zf = float(SIDE.z(14.2))
    out.join(box(0, (y0 + y1) / 2, zf + 0.004, 38 * VFRONT.scale, y1 - y0, 0.03, "black", "body", 0.006))
    p = at(121, 155.4)
    out.join(lathe([(0.0001, 0.0), (0.080, 0.0), (0.086, -0.012), (0.080, -0.03)], "black", "body", 28).moved(move(x=0, y=p[1], z=p[2] + 0.010, ry=-math.pi / 2, sx=1, sy=0.86, sz=1.05)))
    out.join(car.flat_sign(0, 0.0935, p[1] - 0.0815, p[1] + 0.0815, p[2] + 0.013, 1, BOX["ovalsdark"]))
    out.join(skin.patch(VFRONT, 158, 143.4, 181.6, 149.8, 0.003, "decal", "badge", BOX["dyna"], nx=5))
    return out


def mirror():
    """Tall black arm mirror, traced from the front and side views."""
    y, z = SIDE.at(12, 71)
    out = box(0.938, y, z, 0.148, 27 * S, 0.085, "black", "door0", 0.03)
    out.join(box(0.938, y, z - 0.044, 0.125, 24 * S, 0.004, "gun", "door0"))
    arm = [(0.93, *SIDE.at(11.4, 83)), (0.925, *SIDE.at(11, 88)), (0.86, *SIDE.at(16, 89.4)), (0.76, *SIDE.at(30, 88.4))]
    return out.join(tube(arm, 0.012, "black", "door0", 8, smooth=14))


def deck():
    """The flatbed: ribbed floor, three panelled drop sides, posts, hinges, head-board bars."""
    out = Mesh()
    white = partial(block, SIDE, mat="paint2")
    out.join(white(174, 137.6, 499, 146, x=0, wide=2 * DECK - 0.05, own="deck", bevel=0.006))
    for k in range(17):  # ribs of the floor, from the top view
        out.join(white(182, 136.4, 497, 137.8, x=(k - 8) * 0.093, wide=0.045, own="deck"))
    for sign, gate in ((1, "gate0"), (-1, "gate1")):
        x = sign * (DECK - 0.020)
        out.join(gate_panel(182.6, 498.2, 0.040).moved(move(x=x, ry=-math.pi / 2, sx=1, sy=1, sz=sign), gate))
        for X in (197, 254, 287, 351.5, 423, 483):
            out.join(white(X - 5, 136.8, X + 5, 141.4, x=sign * (DECK - 0.004), wide=0.030, own="deck", bevel=0.005))
            out.join(block(SIDE, X - 5.5, 141, X + 5.5, 142.6, sign * (DECK - 0.008), 0.026, "gap", "deck"))
        out.join(white(172.6, 91, 182, 159.6, x=x, wide=0.050, own="deck", bevel=0.006))
        out.join(white(498.7, 91.4, 503.4, 143.4, x=x, wide=0.046, own="deck", bevel=0.005))
        out.join(white(492.4, 143, 499, 157, x=x, wide=0.040, own="deck", bevel=0.005))
        out.join(block(SIDE, 493.6, 151, 499.8, 156.4, sign * (DECK + 0.004), 0.020, "amber", "deck", 0.004))
        frame = [(173, 145.6), (211, 145.6), (202.6, 159.6), (173, 159.8)]
        out.join(slab(SIDE, frame, x, 0.030, "paint2", "deck", 0.003))
        out.join(slab(SIDE, [(189.6, 148.2), (205.4, 148.2), (204, 153.6), (201, 156.4), (189.6, 156.4)], sign * (DECK - 0.004), 0.004, "black", "deck"))
        out.join(block(SIDE, 178.2, 96, 180, 119, sign * (DECK + 0.007), 0.010, "gun", "deck"))
    tail = gate_panel(0, 0, 0.040, width=2 * DECK - 0.10)
    out.join(tail.moved(move(z=float(SIDE.z(500.6)), ry=math.pi), "gate2"))
    for x in (0.665, 0, -0.665):
        out.join(box(x, float(SIDE.y(139.2)), float(SIDE.z(500.4)), 0.075, 0.040, 0.030, "paint2", "deck", 0.005))
        out.join(box(x, float(SIDE.y(141.6)), float(SIDE.z(500.2)), 0.085, 0.010, 0.026, "gap", "deck"))
    return out.join(head_board())


def gate_panel(X0, X1, thick, width=None):
    """A drop side in its own x-y plane facing +z: lip, frame and a recessed panel with a bead."""
    a, b = (-(X1 - SIDE.mid) * S, -(X0 - SIDE.mid) * S) if width is None else (-width / 2, width / 2)
    y = lambda Y: float(SIDE.y(Y))
    mid, wide = (a + b) / 2, b - a
    out = Mesh()
    out.join(box(mid, (y(91) + y(98)) / 2, 0, wide, y(91) - y(98), thick, "paint2", "deck", 0.007))
    out.join(box(mid, (y(129.6) + y(137)) / 2, 0, wide, y(129.6) - y(137), thick, "paint2", "deck", 0.006))
    out.join(box(mid, (y(98) + y(130)) / 2, -0.004, wide - 0.05, y(98) - y(130), thick - 0.026, "paint2", "deck"))
    out.join(box(mid, y(105.4), 0.004, wide - 0.12, 0.016, thick - 0.020, "paint2", "deck", 0.004))
    for side in (a + 0.030, b - 0.030):
        out.join(box(side, (y(98) + y(130)) / 2, 0, 0.060, y(97.6) - y(130), thick - 0.004, "paint2", "deck", 0.004))
    return out


def head_board():
    """The hoop and four uprights behind the cab, over the solid front wall of the bed."""
    y, z = lambda Y: float(SIDE.y(Y)), float(SIDE.z(175.6))
    half = 0.686
    out = box(0, (y(91) + y(146)) / 2, z, 2 * DECK - 0.09, y(91) - y(146), 0.040, "paint2", "deck", 0.004)
    hoop = [(half + 0.030, y(92)), (half + 0.012, y(60)), (half - 0.030, y(26)), *curve((half - 0.055, y(15)), (half - 0.10, y(9)), (half - 0.19, y(6.8))), (0.3, y(6.8))]
    for sign in (1, -1):
        pts = [(sign * x, h, z) for x, h in hoop]
        out.join(tube(pts + [(0, y(6.8), z)], 0.026, "paint2", "deck", 8, squash=1.0))
        for x in (0.376, 0.132):
            out.join(tube([(sign * x, y(92), z), (sign * x, y(7), z)], 0.024, "paint2", "deck", 8))
    return out


def chassis():
    """Frame rails, tank, battery box, guards, mud flaps, lamps and rear bumper."""
    out = Mesh()
    dark = partial(block, SIDE, mat="matte")
    for sign in (1, -1):
        out.join(dark(60, 158, 490, 172, x=sign * 0.36, wide=0.07))
        out.join(dark(182, 192, 348, 205, x=sign * 0.70, wide=0.035, bevel=0.006))
        for X in (186, 256, 300, 333):
            out.join(dark(X, 146, X + 2.6, 200, x=sign * 0.685, wide=0.02))
        out.join(slab(SIDE, arc(118, 198, 47, 38.6, 78, -8), sign * 0.655, 0.225, "gun"))
        out.join(dark(164.6, 194, 169.6, 216, x=sign * 0.655, wide=0.225))
        out.join(slab(SIDE, arc(394.5, 198, 54, 48.6, 150, 119), sign * 0.60, 0.33, "gun"))
        out.join(slab(SIDE, arc(394.5, 198, 54, 48.6, 61, 27), sign * 0.60, 0.33, "gun"))
        out.join(slab(SIDE, [(435, 173), (442.6, 173), (445, 207), (437, 204.6)], sign * 0.60, 0.33, "matte"))
        lamps_at = [(0.752, 0.092, "amber"), (0.628, 0.142, "red"), (0.513, 0.080, "lens")]
        out.join(box(sign * 0.632, float(SIDE.y(155)), float(SIDE.z(492)), 0.345, 0.158, 0.05, "black", "body", 0.008))
        for x, w, mat in lamps_at:
            out.join(box(sign * x, float(SIDE.y(155)), float(SIDE.z(495)), w, 0.122, 0.024, mat, "body", 0.008))
    out.join(dark(184, 150, 236, 190, x=0.58, wide=0.24, bevel=0.012))
    for X0, X1 in ((237, 254.6), (259, 296), (304, 318.6)):
        out.join(block(SIDE, X0, 174, X1, 190, 0.60, 0.26, "gun", "body", 0.012))
        out.join(block(SIDE, X0 + 1, 172.6, X1 - 1, 174.4, 0.60, 0.24, "silver", "body", 0.003))
    out.join(block(SIDE, 200, 164, 300, 190, -0.56, 0.30, "gun", "body", 0.04))
    out.join(dark(180, 146, 490, 158, x=0, wide=1.30))
    out.join(dark(108, 192, 128, 204, x=0, wide=1.10, bevel=0.03))
    out.join(lathe([(0.0001, 0.12), (0.10, 0.10), (0.13, 0.0), (0.10, -0.10), (0.0001, -0.12)], "matte", "body", 20).moved(move(y=float(SIDE.y(198)), z=float(SIDE.z(394.5)))))
    out.join(dark(388, 193, 401, 203, x=0, wide=1.0, bevel=0.03))
    out.join(dark(446, 165, 474, 188, x=0.0, wide=1.10, bevel=0.02))
    for x in (0.42, -0.42):
        out.join(dark(470, 166, 492, 180, x=x, wide=0.07))
    out.join(dark(489.4, 168.4, 495.6, 184, x=0, wide=1.50, bevel=0.010))
    out.join(box(0.0, float(SIDE.y(163)), float(SIDE.z(491)), 0.40, 0.15, 0.02, "gun", "body", 0.006))
    out.join(dark(60, 176, 160, 200, x=0, wide=0.8, bevel=0.04))
    out.join(dark(176, 157, 346, 193, x=0, wide=0.56, bevel=0.03))  # gearbox, shaft and crossmembers read as one dark mass
    out.join(dark(152, 150, 186, 193, x=0, wide=1.16, bevel=0.02))
    out.join(dark(340, 157, 470, 180, x=0, wide=0.60, bevel=0.02))
    return out


def arc(cx, cy, r0, r1, a0, a1, n=12):
    """A bow-shaped strip on the side view between two radii, angles in degrees from the front."""
    t = np.radians(np.linspace(a0, a1, n))
    ring_ = lambda r: np.stack([cx + r * np.cos(t), cy - r * np.sin(t)], 1)
    return np.vstack([ring_(r0), ring_(r1)[::-1]])


def wheel(own, dual=False):
    """Steel wheel: bright rim lip, a grey trough behind it, white dished disc with six oval vents, black hub."""
    R, rim, wide = 36.0 * S, 22.6 * S, 0.185
    out = car.tyre(R, wide, rim, own)
    out.join(lathe([(rim + 0.004, wide / 2 - 0.004), (rim - 0.004, wide / 2 + 0.003), (rim - 0.016, wide / 2 - 0.004)], "white", own, 48))
    out.join(lathe([(rim - 0.016, wide / 2 - 0.004), (rim - 0.022, -0.02), (rim - 0.022, -wide / 2)], "silver", own, 48))
    deep = -0.050 if dual else 0.016
    out.join(lathe([(rim - 0.020, wide / 2 - 0.060), (0.176, deep + 0.024)], "silver", own, 48))
    disc = [(0.176, deep + 0.024), (0.150, deep + 0.028), (0.128, deep + 0.032), (0.105, deep + 0.012), (0.075, deep + 0.010)]
    out.join(lathe(disc, "white", own, 48))
    for k in range(6):
        hole = lathe([(0.0001, 0.0), (0.0155, 0.0)], "black", own, 12).moved(move(x=deep + 0.0325, y=0.158, z=0, rz=0.12, sx=1, sy=1.0, sz=1.8))
        out.join(car.spin(hole, 2 * math.pi * k / 6 + 0.5))
        nut = lathe([(0.0001, 0.018), (0.008, 0.017), (0.010, 0.0)], "gun", own, 6).moved(move(x=deep + 0.012, y=0.094))
        out.join(car.spin(nut, 2 * math.pi * k / 6))
    hub = [(0.0001, deep + 0.085), (0.030, deep + 0.083), (0.052, deep + 0.074), (0.072, deep + 0.055), (0.078, deep + 0.005)]
    out.join(lathe(hub, "matte", own, 28))
    if dual:
        out.join(car.tyre(R, wide, rim, own).moved(move(x=-0.205)))
    return out.join(lathe([(rim - 0.02, -wide / 2 + 0.01), (0.05, -wide / 2 + 0.01)], "gap", own, 24))


def wheels():
    """Front pair and dual rear pair at the traced hubs."""
    out = Mesh()
    for name, X, x, dual in (("wheelF", 118, 0.668, False), ("wheelR", 394.5, 0.660, True)):
        w = wheel(name + "L", dual).moved(move(x=x, y=36.0 * S, z=float(SIDE.z(X))))
        out.join(w).join(w.mirrored(lambda n: n[:-1] + "R"))
    return out


def inside_parts(drive=-1):
    """Cab: floor, dash, bench for three, steering wheel."""
    out = Mesh()
    out.join(block(SIDE, 40, 149.6, 160, 152, 0, 1.46, "trim", "inside"))
    dash = [(37, 96), (46, 90), (56, 91), (60, 100), (54, 118), (48, 149), (40, 149)]
    out.join(slab(SIDE, dash, 0, 1.36, "trim", "inside", 0.015))
    for x, w in ((0.0, 0.30), (-HIP[0] * drive, 0.50)):
        out.join(car.seat(x, HIP[1] - 0.10, HIP[2], wide=w, back=0.52, lean=0.30, depth=0.40))
    out.join(car.cockpit(HIP, drive, 0.30, 16, 0.165, SIDE.at(58, 100), back=0.52))
    out.join(block(SIDE, 104, 146, 156, 151, 0, 1.40, "trim", "inside", 0.02))
    return out.join(car.cabin_mirror((1.838, 1.790), (1.900, 1.838), 0.235, 0.072, drive))


def drawn(axis, c, own, mat):
    """Which triangles the reference view shows: the front drawing hides the deck behind the cab."""
    del own, mat
    return c[:, 2] > 0.75 if axis == "front" else c[:, 2] > -99


def build(step=0.04, edge=0.032, drive=-1):
    """The whole lorry: cab (body, door0, door1), deck with three gates, chassis, wheels."""
    skin = Skin(surface(), step, edge, fine=(1, 6, 0.028))
    cut_details(skin)
    half = skin.build("paint", "body")
    half.join(skin.shell("door0", 0.045, "trim", keep=("tint", "black")))
    half.join(skin.shell("body", 0.022, "trim", keep=("tint", "black"), where=lambda c: (c[:, 1] > SIDE.y(142)) & (c[:, 2] < SIDE.z(30)) | (c[:, 1] > SIDE.y(86))))
    half.join(mirror())
    out = Mesh().join(half).join(half.mirrored(lambda n: "door1" if n == "door0" else n))
    out.join(front_parts(skin)).join(deck()).join(chassis())
    return out.join(inside_parts(drive)).join(wheels())
