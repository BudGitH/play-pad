"""vstrom: the blue and silver touring motorcycle (sheet C), traced part by part (PLAY-032)."""

import json
import math
import os

import numpy as np

import car
from car import Side
from parts import bar, depth_of, disc, ellipse, even, hull, loft, panel, sticker
from vkit import Mesh, View, box, lathe, move, outward, through, tube

NAME = "vstrom"
HERE = os.path.dirname(os.path.abspath(__file__))
ATLAS = os.path.join(HERE, "atlas.png")
with open(os.path.join(HERE, "atlas.json"), encoding="utf-8") as boxes:
    BOX = json.load(boxes)
HIP = (0.0, 0.94, -0.29)  # the rider's hip joints, in the drawn size
COLOURS = {"paint": (0.0, 0.17, 0.72), "paint2": (0.70, 0.72, 0.76)}
CAMS = {
    "q34": ((-2.55, 1.35, 2.35), (0, 0.74, 0.0), 52), "r34": ((-2.4, 1.4, -2.7), (0, 0.74, 0.0), 52),
    "nose": ((-0.95, 1.25, 2.2), (0, 0.98, 0.35), 48), "tail": ((-1.1, 1.3, -2.1), (0, 0.72, -0.4), 50),
    "l34": ((2.6, 1.35, 2.2), (0, 0.74, 0.0), 52),
}
SPAN = 2.5
S = 0.00475
FLIP = 442  # the side view faces right: its px are mirrored for the outline check


class Right(Side):
    """A side view that faces right: px along grow forwards."""

    def z(self, X):
        """Pixels along to metres forward of mid-wheelbase."""
        return (np.asarray(X, float) - self.mid) * self.scale


SIDE = Right(222.0, 297.0, S)
FRONT_Y = ([10.5, 58, 80, 126, 137, 179, 237, 310.5], [7.5, 56, 78, 114, 143, 183, 233, 297])
REAR_Y = ([5, 54, 74, 95, 110, 140, 187, 230, 316.5], [7.5, 56, 86, 100, 112, 131, 190, 221, 297])
metres = lambda t: (t[0], [float(SIDE.y(v)) for v in t[1]])
FS, RS = 0.00449, 0.00419
VSIDE = View("side", FLIP - SIDE.mid, SIDE.ground, S)
VFRONT = View("front", 102.4, 310.5, FS, metres(FRONT_Y))
VREAR = View("rear", 105.6, 316.5, RS, metres(REAR_Y))
HUB_F, HUB_R = (371.0, 0.3165), (73.0, 0.3115)
R_F, R_R = 0.3165, 0.3115


def flank(X, Y, x):
    """Side view px and a distance from the centre line, on the left (mirrored for the right)."""
    return np.stack(np.broadcast_arrays(np.asarray(x, float), SIDE.y(Y), SIDE.z(X)), -1)


def face(px, py, X):
    """Front view px (its right half) and a side view px for the depth."""
    y = VFRONT.plane(np.stack(np.broadcast_arrays(px, py), -1))[:, 1]
    return np.stack(np.broadcast_arrays((np.asarray(px, float) - 102.4) * FS, y, SIDE.z(X)), -1)


def p3(X, Y, x):
    """One point from the side view."""
    return np.array([x, float(SIDE.y(Y)), float(SIDE.z(X))])


def both(mesh):
    """A left piece and its mirror image."""
    return mesh.join(mesh.mirrored())


# ------------------------------------------------------------------ tank, seats, tail
TANK = ([(180, 115, 0.092), (181, 109.6, 0.088), (190, 100.6, 0.084), (205, 86.8, 0.086), (212.4, 82, 0.090), (222, 80.4, 0.094), (248, 80.6, 0.094), (252.4, 83.4, 0.096), (258, 95.6, 0.118), (243.6, 99.4, 0.150), (258.4, 119.6, 0.135), (225, 130.2, 0.118), (200, 122.6, 0.104)],
        [[(183.4, 109.4, 0.102), (196, 101, 0.128), (209.6, 95.4, 0.146), (226, 97.6, 0.158), (243.6, 99.4, 0.150)],
             [(212.4, 82, 0.090), (216, 86, 0.112), (236, 91, 0.126), (256, 95.4, 0.120)],
             [(209.6, 95.4, 0.146), (236, 107.6, 0.156), (256, 117.8, 0.140)]])
FAIRING = ([(247, 155, 0.188), (263, 137.6, 0.226), (277, 124.6, 0.246), (292.6, 114.6, 0.246), (281, 108.6, 0.222), (271, 103.4, 0.196), (261, 97.4, 0.174), (275, 95.2, 0.186), (290, 94.2, 0.196), (304, 98.2, 0.204), (318, 101.6, 0.206),
            (350, 103.2, 0.176), (360, 108, 0.150), (368.4, 113, 0.122), (356, 119, 0.160), (340, 128, 0.196), (325, 139, 0.218), (303, 141.4, 0.248), (290, 147.4, 0.248), (270, 151.4, 0.222)],
           [[(292.6, 114.6, 0.246), (312, 111.4, 0.252), (340, 108.6, 0.214), (366, 112.6, 0.126)],
             [(277, 129.8, 0.262), (296, 129.8, 0.278), (316, 130.4, 0.272), (331, 127.6, 0.236), (350, 118.6, 0.180)],
             [(253, 151.6, 0.206), (274, 144.6, 0.246), (300, 135.4, 0.268), (326, 134, 0.228)]])


def tank():
    """The tank: a shell over the frame and creased side panels."""
    top = [(180, 113), (185, 105.5), (190, 100.4), (205, 86.6), (212, 81.6), (222, 80), (248, 80), (252, 82.6), (258, 95.5)]
    low = [(180, 116), (200, 121), (225, 124), (258, 112)]
    out = hull(SIDE, np.r_[180.5:212:7j, 216:258:8j], top, low, [(180, 0.060), (200, 0.076), (225, 0.086), (258, 0.082)], [(0, 1), (0.86, 1), (1, 0.93), (1, 0), (0, 0)], "paint")
    line, folds = TANK
    out.join(panel(flank, line, "paint", folds=folds, bulge=0.004, crease=16))
    cap = lathe([(0.0001, 0.011), (0.036, 0.011), (0.042, 0.007), (0.044, 0.0)], "matte", "body", 28, axis="y").moved(move(*p3(232, 80.6, 0)))
    ring = lathe([(0.046, 0.004), (0.050, 0.003), (0.052, 0.0)], "chrome", "body", 28, axis="y").moved(move(*p3(232, 80.4, 0)))
    return out.join(outward(cap)).join(outward(ring))


def seats():
    """The rider's dished seat and the raised pillion seat."""
    soft = [(0, 1), (0.55, 0.99), (0.86, 0.93), (0.98, 0.78), (1.0, 0.45), (0.93, 0.05), (0.7, 0), (0, 0)]
    top = [(113, 110.4), (123, 111), (140, 115), (156, 117.4), (168, 116.8), (179, 115.2), (188, 119), (194.4, 125)]
    low = [(113, 113), (121, 123), (134, 138.4), (155, 141), (175, 138.6), (188, 133), (194.4, 126)]
    wide = [(113, 0.150), (124, 0.152), (140, 0.140), (160, 0.116), (176, 0.098), (188, 0.094), (194.4, 0.088)]
    out = hull(SIDE, np.r_[113.4:194:16j], top, low, wide, soft, "seat", crease=38)
    top = [(54.5, 86.4), (58, 85.4), (80, 88.4), (102, 90.2), (107, 93.4), (122, 111)]
    low = [(54.5, 88), (75, 101.4), (100, 110.4), (114, 114.6), (122, 112.4)]
    firm = [(0, 1), (0.72, 1), (0.90, 0.90), (1.0, 0.62), (0.96, 0.1), (0.8, 0), (0, 0)]
    out.join(hull(SIDE, np.r_[55:102:7j, 107:122:4j], top, low, [(54.5, 0.112), (62, 0.136), (90, 0.152), (122, 0.154)], firm, "seat", crease=24))
    return out


def tail():
    """The dark tail with its lamp, the coloured fins and the silver rack."""
    top = [(20.4, 95.4), (36, 93.8), (52, 95), (72, 103), (95, 111), (118, 124), (136, 139)]
    low = [(20.4, 97), (32, 111), (44, 118), (60, 125), (82, 134), (106, 146), (124, 149.6), (136, 146)]
    wide = [(20.4, 0.080), (34, 0.104), (60, 0.136), (95, 0.150), (118, 0.146), (136, 0.112)]
    out = hull(SIDE, np.r_[20.6, 27, 34:134:10j], top, low, wide, [(0, 1), (0.8, 1), (0.97, 0.82), (1, 0.6), (0.72, 0.08), (0.6, 0), (0, 0)], "matte", crease=20)
    out.join(panel(flank, [(42, 104, 0.128), (52, 100.6, 0.139), (70, 106.6, 0.150), (88, 129.6, 0.142), (62, 121.6, 0.124), (46, 114, 0.114)], "gun", thick=0.02, folds=[[(43, 105, 0.130), (60, 108, 0.150), (78, 118, 0.150)]], crease=14))
    out.join(panel(flank, [(73, 107, 0.156), (104, 119, 0.162), (113, 128, 0.158), (117, 134.6, 0.146), (108, 136.4, 0.140), (91, 130.6, 0.146)], "gun", thick=0.02, folds=[[(75, 108.6, 0.156), (96, 120, 0.162), (112, 134, 0.150)]], crease=14))
    fin = [(72, 104.6, 0.150), (77, 101.8, 0.150), (95, 108, 0.166), (110, 115, 0.170), (121, 125.6, 0.162), (134.4, 139.8, 0.130), (120, 135.6, 0.146), (116.6, 128, 0.158), (109, 121.6, 0.164), (95, 116, 0.162), (80, 109.4, 0.152)]
    out.join(panel(flank, fin, "paint", folds=[[(74, 103.6, 0.156), (94, 111.4, 0.174), (111, 118.6, 0.176), (122, 129.6, 0.164), (133, 139, 0.132)]], thick=0.03, crease=16))
    # tail lamp: a wide red trapezoid on the slanting rear face
    a, b = p3(21.6, 98, 0), p3(31, 110, 0)
    lamp = [[a + (0.076 * s, 0, -0.006) for s in (-1, -0.34, 0.34, 1)], [b + (0.050 * s, 0, -0.006) for s in (-1, -0.34, 0.34, 1)]]
    rows = np.array(lamp)
    body = loft([np.vstack([rows[0] + (0, 0, k), rows[1][::-1] + (0, 0, k)]) for k in (0.03, 0.0)], "red", crease=20)
    out.join(body)
    out.join(loft([np.vstack([r0 * (0.55, 1, 1) + (0, -0.010, k), r1[::-1] * (0.6, 1, 1) + (0, 0.010, k)]) for r0, r1 in ((rows[0], rows[1]),) for k in (-0.0005, -0.004)], "darkred", crease=20))
    return out.join(rack())


def rack():
    """Two silver rails and the cross bars of the luggage rack."""
    rail = [(8.4, 81.2, 0.092), (12, 79.6, 0.094), (30, 81.8, 0.110), (48, 84, 0.132), (57, 88, 0.140), (66, 95, 0.146), (75.4, 101.2, 0.150), (69, 101.4, 0.150), (58, 95, 0.146), (49, 90, 0.136), (38, 88, 0.122), (24, 86.6, 0.108), (14, 84.2, 0.096)]
    out = panel(flank, rail, "silver", thick=0.036, crease=20)
    for X, Y, half, deep in ((11, 81.6, 0.080, 0.022), (30, 84.2, 0.092, 0.018), (47, 86.4, 0.112, 0.030)):
        out.join(box(0, float(SIDE.y(Y)), float(SIDE.z(X)), 2 * half, 0.014, deep, "silver", "body", 0.004))
    out.join(both(box(0.045, float(SIDE.y(83.8)), float(SIDE.z(21)), 0.018, 0.010, 0.10, "silver", "body", 0.003)))
    for X, Y in ((13.4, 84.6), (27, 88.8)):
        out.join(both(box(0.094, float(SIDE.y(Y)), float(SIDE.z(X)), 0.016, 0.018, 0.014, "matte", "body", 0.004)))
    return out


def hanger():
    """The rear mudguard, blank plate, reflector and indicators."""
    top = [(9, 120.6), (22, 118.4), (40, 116.2), (57, 122)]
    low = [(9, 124.6), (22, 126), (40, 127), (57, 124)]
    out = hull(SIDE, np.r_[9.2:57:7j], top, low, [(9, 0.040), (22, 0.052), (57, 0.080)], [(0, 1), (0.85, 1), (1, 0.7), (1, 0.2), (0.85, 0), (0, 0)], "matte")
    back = [(21, 126, 0.074), (21.6, 138, 0.068), (15, 152, 0.058), (9, 166, 0.048), (4.2, 179.4, 0.034)]
    fore = [(47, 124), (38, 137.4), (27, 153), (17, 168), (9, 178)]
    rows = []
    for (X, Y, half), (X2, Y2) in zip(back, fore):
        rows.append([p3(X, Y, half), p3((X + X2) / 2, (Y + Y2) / 2, half * 1.06), p3(X2, Y2, half * 0.55), p3(X2, Y2, -half * 0.55), p3((X + X2) / 2, (Y + Y2) / 2, -half * 1.06), p3(X, Y, -half)])
    out.join(loft(rows, "matte", crease=30))
    lean = math.atan2(9 * S, 22 * S)
    y, z = SIDE.at(11.4, 148)
    out.join(box(0, 0, 0, 0.092, 0.104, 0.007, "gun", "body", 0.003).moved(move(0, y, z, rx=lean)))
    out.join(box(0, 0, 0, 0.076, 0.030, 0.016, "matte", "body", 0.006).moved(move(0, float(SIDE.y(129)), float(SIDE.z(17)), rx=lean)))
    out.join(box(0, 0, 0, 0.056, 0.012, 0.012, "red", "body", 0.003).moved(move(0, float(SIDE.y(135.4)), float(SIDE.z(18.2)), rx=lean)))
    for piece in (tube([p3(46, 128, 0.05), p3(46, 130.6, 0.158)], 0.010, "matte", "body", 8), pod_lamp(p3(46, 131, 0.170), "amber", -1)):
        out.join(both(piece))
    return out


def pod_lamp(at, mat, turn):
    """A round indicator: dark cup and a domed lens facing back (turn = -1) or forward."""
    cup = [(0.0001, 0.040), (0.014, 0.037), (0.022, 0.024), (0.026, 0.004), (0.026, 0.0)]
    lens = [(0.0245, 0.001), (0.0225, -0.010), (0.015, -0.018), (0.0001, -0.021)]
    out = outward(lathe(cup, "matte", "body", 18, axis="z")).join(outward(lathe(lens, mat, "body", 18, axis="z")))
    return out.moved(move(ry=0 if turn < 0 else math.pi)).moved(move(*at))


# ------------------------------------------------------------------ nose
def nose():
    """Screen, instrument, lamp, beak and the side fairings."""
    levels = [(41, 321, 331, 0.045), (52, 315, 340, 0.088), (64, 312, 349, 0.136), (76, 316, 357, 0.158), (86, 326, 363, 0.140), (96, 334, 369, 0.112), (106, 343, 374.6, 0.080), (113, 350, 377.4, 0.046), (118, 350, 370, 0.040)]
    rows = []
    for Y, back, tip, half in levels:
        cut = [(0, 0), (0.42, 0.03), (0.74, 0.16), (0.95, 0.44), (1, 0.8), (0.94, 1)]
        half_ring = [p3(tip + (back - tip) * f, Y, half * w) for w, f in cut]
        rows.append(half_ring + [q * (-1, 1, 1) for q in half_ring[:0:-1]])
    out = loft(rows, "matte", crease=32)
    out.join(both(panel(flank, [(321, 60, 0.150), (331, 65.4, 0.164), (342, 71.6, 0.160), (357, 85.2, 0.120), (373, 101.6, 0.070), (379, 112.4, 0.040), (365, 103.4, 0.092), (351, 95.6, 0.128), (345.6, 90.6, 0.146), (341.6, 80, 0.160), (337, 73.4, 0.164)], "paint",
                         folds=[[(322.6, 61, 0.152), (341, 74, 0.170), (356, 89, 0.132), (371, 103, 0.080), (378, 111.6, 0.044)]], thick=0.02, crease=15, both=False)))
    out.join(headlamp()).join(screen()).join(dash())
    # the plain cheeks between the fin, the lamp and the tank
    cheek = [(300, 84, 0.128), (318, 72.6, 0.120), (330, 78, 0.150), (341.4, 84, 0.158), (346, 95, 0.146), (350, 103.4, 0.150), (318, 101.8, 0.176), (290, 95, 0.176), (262, 97, 0.160), (276, 89, 0.140)]
    out.join(panel(flank, cheek, "matte", folds=[[(270, 93, 0.156), (308, 87.6, 0.160), (330, 78, 0.150)]], areas=[([(280, 87.6), (316, 74.6), (319, 76.6), (311, 86.6), (296, 88.6)], "gun")], thick=0.03, crease=14))
    under = [(343, 127.6, 0.060), (352, 119, 0.066), (363, 116, 0.050), (366, 127.8, 0.036)]
    out.join(panel(flank, under, "matte", thick=0.06))
    ring = lathe([(0.012, 0.0), (0.018, 0.004), (0.020, 0.0)], "gun", "body", 16).moved(move(*p3(331, 98.6, 0.168)))
    out.join(both(ring))
    out.join(both(tube([p3(331, 98.6, 0.150), p3(331, 98.8, 0.186)], 0.017, "matte", "body", 12)))
    blade = [[p3(331 + r * c, 98.8 + r * s * 0.9, x) for c, s in ellipse(10)] for x, r in ((0.186, 3.3), (0.215, 3.4), (0.240, 2.2), (0.256, 0.6))]
    return out.join(both(loft(blade, "lens", crease=40))).join(fairing())


def headlamp():
    """The clear V-shaped lamp with two reflectors and the dark plate under it."""
    X = lambda py: np.interp(py, [70, 80, 110, 126], [352, 360.4, 377.2, 379.6])
    at = lambda px, py, push=0.0: (px, py, float(X(py)) - (px - 102.4) ** 2 * 0.012 + push)
    lens = [at(102.3, 88.6), at(110, 84), at(118, 80), at(126, 79.8), at(123, 90), at(118.6, 98.6), at(112.6, 107), at(102.3, 110.2)]
    inner = [(102.3, 92), (109, 87.4), (121, 83.4), (119.6, 90), (114.6, 98), (109.6, 102.6), (107, 107.4), (102.3, 108)]
    out = panel(face, lens, "lens", back=(0, 0, 1), thick=0.02, step=4, crease=30, rim="chrome", areas=[(inner, "gun")])
    trimmed = [at(102.3, 80, -1.6), at(112, 78, -1.6), at(119, 75, -1.6), at(130.6, 75, -1.6), at(128, 88, -1.6), at(122, 100, -1.6), at(114.4, 113, -1.6), at(102.3, 114, -1.6)]
    out.join(panel(face, trimmed, "black", back=(0, 0, 1), thick=0.03, step=5))
    chin = [at(102.3, 114, -0.4), at(116, 112.6, -0.4), at(112.6, 125.4, -0.4), at(110, 126.2, -0.4), at(102.3, 126.4, -0.4)]
    out.join(panel(face, chin, "gun", back=(0, 0, 1), thick=0.03, step=5))
    for px, py, r in ((112.4, 91.4, 0.027), (102.4, 104, 0.019)):
        c = face(np.array([px]), np.array([py]), np.array([X(py) - (px - 102.4) ** 2 * 0.012 + 0.6]))[0]
        for mat, k, deep in (("chrome", 1.0, 0.0), ("lampdark", 0.82, 0.002), ("drl", 0.42, 0.004)):
            eye = lathe([(0.0001, deep + 0.004), (r * k * 0.7, deep + 0.003), (r * k, deep)], mat, "body", 20, axis="z").moved(move(*c, rx=-0.35))
            out.join(both(eye) if px > 103 else eye)
    return out


def screen():
    """The tall clear screen, bowed back at its edges, with its two dark stays."""
    centre = through([(7.5, 310), (24, 321), (44, 336), (60, 349), (78, 362)])
    half = through([(7.5, 0.098), (12, 0.110), (24, 0.112), (38, 0.104), (52, 0.112), (64, 0.118), (72, 0.080), (78, 0.030)])
    rows = []
    for Y in np.r_[7.5, 9, 12:76:14j, 78]:
        w, X = float(half(Y)), float(centre(Y))
        bow = 9.5 * (w / 0.11) ** 2
        rows.append([p3(X - bow * f * f, Y - 1.0 * f * f, w * f) for f in np.linspace(-1, 1, 13)])
    sheet = loft(rows, "clear", crease=60, caps=False, wrap=False)
    a = sheet.arrays()
    turn = -1 if a[1][..., 2].sum() < 0 else 1
    out = Mesh()
    for flip in (1, -1):
        out.add(a[0] if flip == turn else a[0][:, ::-1], a[1] * turn * flip if flip == turn else a[1][:, ::-1] * turn * flip, a[3], a[4])
    edge = [r[0] for r in rows] + rows[-1][1:] + [r[-1] for r in rows[::-1]] + rows[0][::-1][1:]
    out.join(tube(edge, 0.0036, "lens", "body", 5))
    stay = [p3(322, 38, 0.068), p3(334, 50, 0.066), p3(347, 66, 0.058), p3(352, 74, 0.050)]
    out.join(both(tube(stay, [0.010, 0.012, 0.012, 0.008], "matte", "body", 8, smooth=10, squash=0.7)))
    return out


def dash():
    """The instrument box, facing the rider."""
    out = box(0, 0, 0, 0.128, 0.092, 0.030, "matte", "body", 0.010).moved(move(0, *SIDE.at(313.6, 51), rx=0.42))
    out.join(box(0, 0, 0, 0.106, 0.070, 0.004, "lampdark", "body", 0.002).moved(move(0, *SIDE.at(310, 51.6), rx=0.42)))
    out.join(box(0, 0, 0, 0.12, 0.10, 0.05, "matte", "body", 0.01).moved(move(0, *SIDE.at(314, 68), rx=0.1)))
    for X, Y in ((309, 38), (313, 36)):
        out.join(both(tube([p3(X + 6, Y + 8, 0.062), p3(X + 2, Y, 0.062)], 0.007, "matte", "body", 6)))
    return out


def fairing():
    """The silver side panel, the dark duct below and the dark panel towards the tank."""
    line, folds = FAIRING
    shade = [([(263, 98.6), (290, 99.6), (319, 102.6), (316, 105), (276, 104.4)], "silver")]
    out = panel(flank, line, "paint2", folds=folds, areas=shade, thick=0.016, step=7, crease=13, rim="paint2")
    duct = [(285, 148.6, 0.226), (303, 142, 0.236), (322, 139.6, 0.206), (319.4, 150, 0.204), (313, 160, 0.206), (309.4, 178, 0.198), (304.6, 204, 0.180), (290, 198, 0.176), (286, 178, 0.182), (281, 160, 0.200)]
    out.join(panel(flank, duct, "matte", folds=[[(292, 148, 0.240), (291.6, 170, 0.220), (293, 197, 0.186)]], thick=0.02, crease=14))
    out.join(both(tube([p3(320.4, 143, 0.200), p3(314.6, 159, 0.200), p3(310.6, 178, 0.192), p3(306, 201, 0.176)], [0.010, 0.013, 0.011, 0.005], "paint2", "body", 6, squash=0.5)))
    gap = [(243, 99.6, 0.144), (262, 97.6, 0.166), (272, 104.4, 0.188), (292.6, 115, 0.234), (277, 126, 0.234), (262, 121.4, 0.168), (258.6, 119, 0.140)]
    out.join(panel(flank, gap, "matte", folds=[[(252, 103, 0.158), (270, 113, 0.200), (280, 121, 0.236)]], thick=0.03, crease=14))
    cover = [(158, 142.4, 0.120), (194.6, 123.6, 0.104), (222, 131, 0.124), (258, 120.4, 0.146), (277, 126, 0.226), (262, 138, 0.216), (250.6, 137.4, 0.196), (240, 146, 0.176), (212, 164.6, 0.158), (192, 160.6, 0.140), (180.6, 152, 0.134)]
    folds = [[(181, 152, 0.134), (190, 144.6, 0.142), (221, 135.6, 0.146), (250, 126, 0.166), (270, 124.4, 0.214)]]
    return out.join(panel(flank, cover, "matte", folds=folds, areas=[([(158, 142.4), (194.6, 123.6), (222, 131), (220.6, 135.2), (190, 144), (181, 151.6)], "gun")], thick=0.03, crease=12))


# ------------------------------------------------------------------ frame and engine
def frame():
    """Main spars, pivot plates, silver subframe bars, peg hangers and the swing arm."""
    out = both(bar(p3(180, 183, 0.128), p3(252, 141, 0.140), 0.034, 0.052, "gun", bevel=0.008))
    plate = [(183, 165, 0.146), (197, 166, 0.148), (206, 175, 0.146), (198, 191, 0.148), (194, 226, 0.142), (190, 236, 0.138), (181, 232, 0.136), (178, 200, 0.140), (179, 180, 0.140)]
    out.join(panel(flank, plate, "gun", thick=0.03, crease=14))
    out.join(both(lathe([(0.0001, 0.006), (0.010, 0.006), (0.011, 0.012), (0.016, 0.012), (0.018, 0.0)], "gun", "body", 20).moved(move(*p3(187, 205.6, 0.146)))))
    out.join(both(tube([p3(117, 145, 0.098), p3(130, 151, 0.104), p3(152, 166, 0.116), p3(175.6, 180.4, 0.132)], 0.0100, "gun", "body", 8)))
    out.join(both(tube([p3(134, 140, 0.108), p3(152, 147, 0.116), p3(187, 160.4, 0.140)], 0.0100, "gun", "body", 8)))
    out.join(both(bar(p3(152, 148, 0.110), p3(164, 172, 0.118), 0.014, 0.022, "matte", bevel=0.004)))
    for X, Y, x in ((175.6, 180.4, 0.140), (186.4, 160.4, 0.148)):
        out.join(both(lathe([(0.0001, 0.010), (0.007, 0.010), (0.013, 0.006), (0.014, 0.0)], "chrome", "body", 14).moved(move(*p3(X, Y, x)))))
    # pillion peg hangers and pegs
    for a, b in (((128, 153), (117.6, 184)), ((146, 163), (117.6, 184)), ((101.6, 170), (114, 186))):
        out.join(both(tube([p3(*a, 0.112), p3(*b, 0.146)], 0.0095, "gun", "body", 8)))
    out.join(both(tube([p3(114, 186.6, 0.140), p3(113, 187, 0.158), p3(112, 187, 0.232)], [0.012, 0.012, 0.011], "matte", "body", 8)))
    out.join(both(box(*p3(163, 222, 0.154), 0.012, 0.070, 0.036, "silver", "body", 0.004)))
    out.join(both(tube([p3(163, 221, 0.150), p3(163, 221, 0.176), p3(162, 221, 0.256)], [0.009, 0.014, 0.014], "matte", "body", 8)))
    out.join(tube([p3(166, 224, -0.168), p3(186, 232, -0.180), p3(194, 232, -0.196)], 0.006, "silver", "body", 6))  # brake pedal, right
    out.join(tube([p3(166, 224, 0.168), p3(188, 222, 0.180), p3(198, 220, 0.188)], 0.006, "silver", "body", 6))  # gear lever, left
    out.join(tube([p3(198, 220, 0.182), p3(198, 220, 0.226)], 0.009, "matte", "body", 8))
    arm = [(62, 225.6, 0.106), (80, 221.6, 0.106), (102, 215.6, 0.108), (128, 212, 0.112), (170, 200, 0.118), (188, 197.6, 0.122), (190, 211, 0.122), (168, 222, 0.118), (120, 231, 0.110), (99, 234, 0.106), (74, 237, 0.106), (62, 234.6, 0.106)]
    out.join(panel(flank, arm, "gun", thick=0.034, folds=[[(66, 230, 0.110), (110, 223.6, 0.118), (186, 204.6, 0.126)]], crease=12))
    out.join(box(0, *SIDE.at(150, 211), 0.20, 0.06, 0.06, "matte", "body", 0.01))
    out.join(tube([p3(150, 172, 0), p3(168, 214, 0)], 0.030, "matte", "body", 12))
    return out.join(coil(p3(151, 174, 0), p3(166, 209, 0)))


def coil(a, b, turns=6):
    """The rear spring."""
    t = np.linspace(0, 1, turns * 12)
    d = (b - a) / np.linalg.norm(b - a)
    side, up = np.array([1.0, 0, 0]), np.cross(d, (1.0, 0, 0))
    ang = 2 * math.pi * turns * t
    path = a + np.outer(t, b - a) + 0.040 * (np.outer(np.cos(ang), side) + np.outer(np.sin(ang), up))
    return tube(path, 0.006, "matte", "body", 6)


def engine():
    """Crankcase, covers, finned cylinder, belly plate, radiator and the header pipe."""
    case = [(194, 184), (214, 170), (246, 164), (268, 168), (280, 186), (283, 214), (284, 234), (268, 247), (200, 247), (190, 236)]
    out = car.slab(SIDE, case, 0.0, 0.26, "matte", "body", 0.022)
    out.join(both(car.slab(SIDE, [(200, 188), (222, 182), (246, 190), (258, 204), (252, 226), (226, 236), (202, 230), (195, 208)], 0.142, 0.040, "gun", "body", 0.012)))
    for X, Y, r, x, mat in ((218.4, 210, 19.2, 0.160, "gun"), (244, 208, 9.0, 0.158, "gun"), (238.4, 188.4, 7.2, 0.152, "gun")):
        s = r * S
        prof = [(0.0001, 0.030), (s * 0.30, 0.030), (s * 0.34, 0.024), (s * 0.60, 0.024), (s * 0.66, 0.032), (s * 0.84, 0.032), (s * 0.98, 0.020), (s, 0.0), (s, -0.02)]
        out.join(both(outward(lathe(prof, mat, "body", 36, crease=28)).moved(move(*p3(X, Y, x)))))
        for k in range(9 if r > 10 else 5):
            a = 2 * math.pi * k / (9 if r > 10 else 5)
            out.join(both(lathe([(0.0001, 0.008), (0.0045, 0.008), (0.005, 0.0)], "silver", "body", 6).moved(move(*p3(X + (r + 2.6) * math.cos(a), Y + (r + 2.6) * math.sin(a), x + 0.004)))))
    bolts = [(199.6, 185), (202, 193.6), (201, 198), (196, 220), (202.6, 229), (208, 230), (225, 181.6), (229, 180.6), (232, 178.6), (226, 188.6), (244, 196.4), (253, 201), (255.6, 208.6), (250.6, 216), (235, 215.6),
             (230, 225.6), (226, 229.4), (243, 223), (246, 174.4), (252, 164.6), (267, 184), (281, 180), (268, 244)]
    for X, Y in bolts:
        out.join(both(lathe([(0.0001, 0.007), (0.0045, 0.007), (0.0055, 0.0)], "silver", "body", 6).moved(move(*p3(X, Y, 0.162 if 196 < X < 258 and Y > 184 else 0.140)))))
    out.join(both(lathe([(0.0001, 0.020), (0.008, 0.020), (0.010, 0.010), (0.017, 0.010), (0.019, -0.02)], "gun", "body", 14).moved(move(*p3(246, 174.4, 0.132)))))
    out.join(both(tube([p3(214, 178, 0.140), p3(247, 163.4, 0.150), p3(262, 158.6, 0.150), p3(289, 160, 0.170)], 0.012, "gun", "body", 8, smooth=18)))
    for q in ([(278, 171), (274, 179), (271, 184)], [(266, 193), (263, 200)], [(272, 190), (270, 196)]):
        out.join(both(tube([p3(X, Y, 0.128) for X, Y in q], 0.004, "silver", "body", 6)))
    for q in ([(262, 162), (268, 172), (264, 182), (258, 190)], [(214, 176), (226, 172), (240, 178), (252, 182)], [(283, 178), (287, 186), (284, 200), (287, 206)]):
        out.join(both(tube([p3(X, Y, 0.136) for X, Y in q], 0.0055, "gap", "body", 6, smooth=16)))
    a, b = p3(252, 190, 0), p3(268, 158, 0)
    turn = math.atan2(b[2] - a[2], b[1] - a[1])
    for k in range(9):
        c = a + (b - a) * k / 8
        out.join(box(0, 0, 0, 0.224, 0.010, 0.168, "gun" if k % 2 else "matte", "body", 0.003).moved(move(*c, rx=turn)))
    out.join(box(0, 0, 0, 0.17, 0.17, 0.13, "matte", "body", 0.01).moved(move(*((a + b) / 2), rx=turn)))
    out.join(box(0, 0, 0, 0.20, 0.050, 0.150, "matte", "body", 0.014).moved(move(*p3(270.4, 153.6, 0), rx=turn)))
    belly = [(198, 236.6, 0.150), (230, 232.6, 0.166), (245, 225, 0.168), (261, 209.6, 0.160), (275, 217, 0.140), (283.6, 228, 0.124), (276, 245, 0.118), (262, 249, 0.126), (200, 249, 0.130)]
    out.join(panel(flank, belly, "matte", folds=[[(202, 241, 0.158), (242, 240, 0.166), (276, 224, 0.140)]], thick=0.02, crease=12))
    out.join(box(0, *SIDE.at(238, 248.6), 0.24, 0.012, 76 * S, "matte", "body", 0.004))
    out.join(box(0, *SIDE.at(299, 166), 0.30, 0.30, 0.030, "matte", "body", 0.006))
    for k in range(12):
        out.join(box(0, float(SIDE.y(138 + k * 5)), float(SIDE.z(303)), 0.27, 0.005, 0.012, "gun", "body"))
    return out.join(exhaust())


def exhaust():
    """The brown header under the engine and the dark silencer on the right."""
    pipe = [(268, 186, -0.03), (275, 193, -0.05), (277.4, 206, -0.07), (283, 219, -0.085), (286.6, 232, -0.095), (283, 244, -0.105), (274, 250.6, -0.115), (258, 252, -0.125), (200, 251.6, -0.140), (164, 249, -0.158), (152, 243, -0.176)]
    out = tube([p3(X, Y, x) for X, Y, x in pipe], 0.0165, "steel", "body", 12, smooth=44)
    for X in (201, 250):
        out.join(tube([p3(X - 3, 251.8, -0.139 if X < 220 else -0.128), p3(X + 3, 251.8, -0.139 if X < 220 else -0.128)], 0.021, "steel", "body", 12))
    path = [(82, 193.6, 0.052, 0.050), (85, 195.4, 0.063, 0.060), (97, 201.6, 0.068, 0.064), (120, 214, 0.068, 0.064), (140, 225, 0.058, 0.056), (155, 234, 0.038, 0.040), (168, 240, 0.024, 0.026)]
    lean = math.atan2((240 - 193.6), (168 - 82))
    ring = ellipse(28, 2.5)
    up, fore = np.array([0, math.cos(lean), math.sin(lean)]), np.array([0, -math.sin(lean), math.cos(lean)])
    rows = [[p3(X, Y, -0.226 + 0.045 * max(0, (X - 130) / 38)) + np.array([1.0, 0, 0]) * a * w + up * b * h for a, b in ring] for X, Y, h, w in path]
    out.join(loft(rows, "matte", crease=40))
    out.join(outward(loft([[q + (q - np.mean(r, 0)) * 0.03 for q in r] for r in (rows[1], rows[2])], "gun", crease=40)))
    end = p3(82, 193.6, -0.226) + up * 0.012
    hole = lathe([(0.018, 0.004), (0.025, 0.008), (0.027, 0.0)], "gun", "body", 20, axis="z").join(lathe([(0.0001, 0.003), (0.0185, 0.003)], "gap", "body", 20, axis="z"))
    out.join(hole.moved(move(ry=math.pi)).moved(move(*(end - fore * 0.001), rx=lean)))
    shield = [(96, 193, 0.262), (104, 190.4, 0.262), (120, 197, 0.272), (132, 205, 0.272), (143, 215, 0.262), (150, 224, 0.246), (140, 219.4, 0.262), (126, 210, 0.280), (108, 200.6, 0.280)]
    sheet = panel(flank, shield, "gun", thick=0.02, crease=14, both=False)
    return out.join(sheet.mirrored())


# ------------------------------------------------------------------ steering and wheels
def fork():
    """Everything that turns with the bars: legs, clamps, bars, mirrors, front mudguard."""
    own = "fork"
    line = lambda Y: 324 + (Y - 143) * 0.5
    leg = Mesh()
    leg.join(tube([p3(line(76), 76, 0.113), p3(line(137), 137, 0.113)], 0.0225, "gold", own, 16))
    leg.join(tube([p3(line(136), 136, 0.113), p3(line(174), 174, 0.113)], 0.0245, "gold", own, 18))
    leg.join(tube([p3(line(173), 173, 0.113), p3(line(175), 175, 0.113), p3(line(183), 183, 0.113), p3(line(184.6), 184.6, 0.113)], [0.025, 0.0275, 0.0275, 0.024], "gold", own, 18))
    leg.join(tube([p3(line(183), 183, 0.113), p3(line(213), 213, 0.113)], 0.0175, "chrome", own, 16))
    leg.join(tube([p3(line(207), 207, 0.113), p3(line(212), 212, 0.113), p3(line(226), 226, 0.113), p3(371, 235, 0.111)], [0.021, 0.027, 0.025, 0.024], "matte", own, 14))
    leg.join(lathe([(0.0001, 0.012), (0.009, 0.012), (0.011, 0.016), (0.019, 0.016), (0.020, 0.0)], "chrome", own, 20).moved(move(*p3(371, 230.4, 0.128))))
    guard = [(346, 173, 0.120), (358, 173.4, 0.128), (365, 190, 0.136), (377, 218, 0.134), (376, 224, 0.130), (369, 221, 0.132), (359, 200, 0.138)]
    leg.join(panel(flank, guard, "gun", own, thick=0.03, crease=14, both=False))
    leg.join(panel(flank, [(374, 175, 0.090), (395, 174, 0.084), (383, 194, 0.112), (374, 214, 0.122), (367, 199, 0.122)], "matte", own, thick=0.012, both=False))
    leg.join(box(*p3(342, 227, 0.098), 0.050, 0.120, 0.050, "gun", own, 0.010))  # calliper
    leg.join(box(*p3(352, 222, 0.106), 0.022, 0.070, 0.060, "matte", own, 0.006))
    out = both(leg)
    for Y, deep in ((80, 0.055), (131, 0.065)):
        out.join(box(0, 0, 0, 0.285, 0.030, deep + 0.03, "matte", own, 0.010).moved(move(*p3(line(Y) - 3, Y, 0), rx=0.46)))
    hose = [(322, 160, 0.09), (325, 176, 0.10), (326, 190, 0.10), (333, 203, 0.10), (342, 213, 0.098)]
    out.join(both(tube([p3(*q) for q in hose], 0.005, "matte", own, 6, smooth=18)))
    return out.join(mudguard(own)).join(bars(own)).join(both(mirror(own)))


def mudguard(own):
    """The front mudguard, a curved shell round the wheel."""
    hub = p3(371, 230.4, 0)
    rows = []
    for k in np.linspace(0, 1, 26):
        a = math.radians(-70 + 107 * k)
        half = float(np.interp(k, [0, 0.12, 0.45, 0.72, 0.9, 1], [0.030, 0.052, 0.078, 0.082, 0.060, 0.016]))
        r = float(np.interp(k, [0, 0.4, 0.75, 1], [0.334, 0.326, 0.324, 0.338]))
        ring = []
        for x, drop in ((-1, 0.046), (-0.94, 0.018), (-0.7, 0.003), (0, 0), (0.7, 0.003), (0.94, 0.018), (1, 0.046)):
            q = r - drop * (0.4 + 0.6 * math.sin(math.pi * min(1, k * 1.1)))
            ring.append(hub + (half * x, q * math.cos(a), q * math.sin(a)))
        inner = [hub + (p - hub) * (0.9, 1, 1) * (1, 0.982, 0.982) for p in ring[::-1]]
        rows.append(ring + inner)
    return loft(rows, "matte", own, crease=35)


def bars(own):
    """Handlebar, grips, switch blocks, levers and the brake reservoir."""
    path = [(0.0, 290, 79), (0.040, 290, 79), (0.085, 287, 74), (0.150, 278, 61.4), (0.190, 274, 57.6), (0.270, 266, 56.8), (0.424, 248, 56)]
    out = both(tube([p3(X, Y, x) for x, X, Y in path], 0.0115, "matte", own, 10, smooth=26))
    out.join(both(box(*p3(290, 79, 0.035), 0.026, 0.040, 0.040, "gun", own, 0.006)))
    grip = [p3(263.4, 56.7, 0.290), p3(250.4, 56.1, 0.402)]
    out.join(both(tube(grip, 0.0175, "rubber", own, 14)))
    out.join(both(tube([p3(251, 56.1, 0.396), p3(249.6, 56, 0.408)], 0.0205, "rubber", own, 14)))
    out.join(both(tube([p3(249, 56, 0.409), p3(246.4, 55.9, 0.428)], [0.019, 0.016], "gun", own, 14)))
    out.join(both(box(0, 0, 0, 0.052, 0.058, 0.046, "matte", own, 0.010).moved(move(*p3(266, 56, 0.262), ry=0.55))))
    out.join(both(box(*p3(263, 49.4, 0.262), 0.024, 0.008, 0.020, "red", own, 0.003)))
    out.join(both(tube([p3(276, 60.6, 0.240), p3(273, 61.4, 0.300), p3(262, 62.4, 0.392)], [0.008, 0.006, 0.0055], "gun", own, 8)))
    out.join(both(tube([p3(262.4, 62.4, 0.390), p3(261, 62.5, 0.400)], 0.0095, "gun", own, 10)))
    out.join(box(*p3(279.6, 51.6, -0.196), 0.074, 0.050, 0.056, "matte", own, 0.010))  # brake reservoir
    out.join(box(*p3(278, 55, 0.200), 0.050, 0.030, 0.040, "matte", own, 0.008))
    for x in (0.17, -0.17):
        cable = [(x, 280, 62), (x * 0.9, 292, 64), (x * 0.6, 300, 74), (x * 0.35, 303, 92)]
        out.join(tube([p3(X, Y, q) for q, X, Y in cable], 0.0045, "gap", own, 6, smooth=14))
    return out


def mirror(own):
    """The left mirror on its bent stalk."""
    out = tube([p3(270, 52, 0.232), p3(270.4, 40, 0.232), p3(269, 34, 0.238), p3(265.4, 26.6, 0.316)], [0.0085, 0.0075, 0.007, 0.007], "matte", own, 8)
    shape = [(3.4, 16), (8, 14), (22, 13.6), (28, 18), (33.4, 24.4), (30, 29.4), (23, 32.8), (13, 31), (8, 26.6)]
    pts = even(shape, 30)
    y = np.interp(pts[:, 1], [13.6, 32.8], [float(SIDE.y(6.4)), float(SIDE.y(26))])
    base = np.stack([(102.4 - pts[:, 0]) * FS, y], 1)
    c = base.mean(0) + (0.0, 0.004)
    rows = []
    for size, X in ((0.90, 256.6), (1.0, 257), (1.0, 260), (0.88, 265.6), (0.62, 269), (0.25, 270.4)):
        rows.append([(c[0] + (q[0] - c[0]) * size, c[1] + (q[1] - c[1]) * size, float(SIDE.z(X)) - (q[0] - c[0]) * 0.18) for q in base])
    out.join(loft(rows, "matte", own, 40))
    glass = [[(c[0] + (q[0] - c[0]) * 0.86, c[1] + (q[1] - c[1]) * 0.84, float(SIDE.z(X)) - (q[0] - c[0]) * 0.18) for q in base] for X in (256.3, 256.7)]
    return out.join(loft(glass, "chrome", own, 20))


def wheel(own, radius, width, rim, spokes_out, hub_half, twin):
    """A wheel on the axle: tyre, a black rim with a coloured lip, five black V spokes, discs."""
    out = car.tyre(radius, width, rim + 0.006, own, 56)
    w = width * 0.36
    ring = lathe([(rim + 0.008, -w), (rim + 0.008, -w * 0.8), (rim - 0.010, -w * 0.7), (rim - 0.016, -w * 0.3), (rim - 0.016, w * 0.3), (rim - 0.010, w * 0.7), (rim + 0.008, w * 0.8), (rim + 0.008, w),
                  (rim - 0.006, w), (rim - 0.016, w * 0.9), (rim - 0.026, w * 0.45), (rim - 0.026, -w * 0.45), (rim - 0.016, -w * 0.9), (rim - 0.006, -w), (rim + 0.008, -w)], "paint", own, 64, crease=30)
    p, n, u, m, o = ring.arrays()
    lip = np.abs(p[..., 0]).mean(1) > w * 0.86
    good = np.where(lip, np.sign(p[..., 0].mean(1)) * n[..., 0].mean(1), 0).sum()
    if good < 0:
        ring = Mesh().add(p[:, ::-1], -n[:, ::-1], m, o, u[:, ::-1])
    # on the sheet only the outer lip has the colour; the barrel and the spokes are nearly black
    p, n, u, m, o = ring.arrays()
    inner = (np.hypot(p[..., 1], p[..., 2]) < rim - 0.0161).any(1)
    out.join(Mesh().add(p, n, np.where(inner, "black", "paint"), o, u))
    for k in range(5):
        a = math.radians(18 + 72 * k)
        for lean in (-1, 1):
            b = a + lean * math.radians(19)
            foot, tip = 0.052, rim - 0.018
            start = np.array([0, foot * math.cos(a + lean * 0.12), foot * math.sin(a + lean * 0.12)])
            knee = np.array([0, tip * 0.52 * math.cos(a + lean * 0.11), tip * 0.52 * math.sin(a + lean * 0.11)])
            end = np.array([0, tip * math.cos(b), tip * math.sin(b)])
            rows = []
            for q, half, thick in ((start, 0.026, 0.0095), (knee, 0.020, 0.0085), (end, spokes_out, 0.0085)):
                along = (end - start) / np.linalg.norm(end - start)
                across = np.cross(along, (1.0, 0, 0))
                rows.append([q + (sx * half, 0, 0) + across * sy * thick for sx, sy in ((-1, -0.5), (-0.6, -1), (0.6, -1), (1, -0.5), (1, 0.5), (0.6, 1), (-0.6, 1), (-1, 0.5))])
            out.join(loft(rows, "black", own, 30))
    out.join(outward(lathe([(0.0001, -hub_half), (0.030, -hub_half), (0.050, -0.030), (0.056, -0.022), (0.056, 0.022), (0.050, 0.030), (0.030, hub_half), (0.0001, hub_half)], "gun", own, 28, crease=30)))
    for r0, r1, x in twin:
        out.join(disc(r0, r1, x, own))
        carrier = lathe([(0.030, x + 0.004), (r0 + 0.004, x + 0.003), (r0 + 0.004, x - 0.003), (0.030, x - 0.004), (0.030, x + 0.004)], "matte", own, 10, crease=30)
        out.join(carrier)
    return out


def chain():
    """Chain, sprocket and guard on the left."""
    a, b = p3(73, 230, 0.088), p3(196, 212, 0.088)
    out = Mesh()
    for up, ra, rb in ((1, 0.082, 0.034), (-1, 0.082, 0.034)):
        out.join(bar(a + (0, ra * up, 0), b + (0, rb * up, 0), 0.012, 0.014, "silver", "body"))
    t = np.linspace(math.pi / 2, 3 * math.pi / 2, 14)
    out.join(tube([a + (0, 0.082 * math.sin(q), 0.082 * math.cos(q)) for q in t], 0.007, "silver", "body", 6))
    out.join(lathe([(0.0001, 0.082), (0.050, 0.082), (0.080, 0.086), (0.080, 0.090), (0.0001, 0.094)], "gun", "wheelR", 40).moved(move(y=a[1], z=a[2])))
    return out.join(bar(p3(80, 209, 0.092), p3(150, 199, 0.100), 0.034, 0.010, "matte", "body", 0.003))


def wheels():
    """Front wheel with two discs, rear wheel with one on the right, rear calliper."""
    front = wheel("wheelF", R_F, 0.112, 49.5 * S, 0.016, 0.082, ((0.130, 0.160, 0.076), (0.130, 0.160, -0.076)))
    rear = wheel("wheelR", R_R, 0.148, 46 * S, 0.020, 0.090, ((0.084, 0.117, -0.080),))
    out = front.moved(move(y=HUB_F[1], z=float(SIDE.z(HUB_F[0])))).join(rear.moved(move(y=HUB_R[1], z=float(SIDE.z(HUB_R[0])))))
    out.join(box(*p3(76, 205, -0.090), 0.046, 0.074, 0.070, "matte", "body", 0.012))
    out.join(bar(p3(56, 200.4, -0.092), p3(74, 198.6, -0.092), 0.012, 0.012, "steel", "body"))
    out.join(box(*p3(73, 230, -0.112), 0.012, 0.036, 0.052, "silver", "body", 0.004)).join(box(*p3(73, 230, 0.112), 0.012, 0.036, 0.052, "silver", "body", 0.004))
    for x in (1, -1):
        out.join(lathe([(0.0001, 0.010), (0.011, 0.010), (0.014, 0.0)], "gun", "body", 6).moved(move(ry=0 if x > 0 else math.pi)).moved(move(*p3(73, 230, 0.118 * x))))
    return out.join(chain())


def stand(own="stand"):
    """The side stand, folded down on the left."""
    out = tube([p3(204, 246, 0.120), p3(196, 270, 0.186), p3(190, 295, 0.250)], [0.011, 0.010, 0.010], "matte", own, 8)
    return out.join(box(*p3(188.6, 295.4, 0.258), 0.052, 0.008, 0.046, "matte", own, 0.003))


def badges():
    """SUZUKI on the tank and SX on the fairing, both reading left to right."""
    out = Mesh()
    word = [(216.4, 91.0), (241.6, 96.4), (240.4, 104.2), (215.2, 98.8)]
    sx = [(284, 115.6), (350, 114.0), (345, 128.4), (279, 130.0)]
    for name, quad, sheet in (("suzuki", word, TANK), ("sx", sx, FAIRING)):
        depth = depth_of(*sheet)
        for side in (1, -1):
            out.join(sticker(flank, depth, quad, BOX[name], side, 0.0065 if name == "suzuki" else 0.0025))
    return out


def drawn(axis, c, own, mat):
    """The drawing shows no side stand."""
    del axis, c, mat
    return own != "stand"


def build(step=0, edge=0):
    """The whole motorcycle. Owners: body, fork, wheelF, wheelR, stand, badge."""
    del step, edge
    out = Mesh()
    for piece in (tank, seats, tail, hanger, nose, frame, engine, fork, wheels, stand, badges):
        out.join(piece())
    return out
