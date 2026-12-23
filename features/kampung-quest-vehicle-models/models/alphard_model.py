"""alphard: the Toyota Alphard, traced from sheet B (PLAY-032). Build with build(step, edge)."""

import json
import math
import os
from functools import partial

import numpy as np

import car
from car import Side, mark, ring, ring3, smoothstep
from vkit import Mesh, Rings, Skin, View, box, curve, extrude, lathe, move, rounded, through, tube

NAME = "alphard"
HERE = os.path.dirname(os.path.abspath(__file__))
ATLAS = os.path.join(HERE, "atlas.png")
with open(os.path.join(HERE, "atlas.json"), encoding="utf-8") as boxes:
    BOX = json.load(boxes)
HIP = (0.42, 0.65, 0.38)  # the driver's hip joints: the seat, wheel and column are placed round them
COLOURS = {"paint": (0.80, 0.79, 0.775)}  # pearl white
CAMS = {
    "q34": ((5.4, 2.0, 8.4), (0, 0.80, 0.15), 60), "r34": ((5.4, 2.1, -8.4), (0, 0.80, -0.15), 60),
    "nose": ((1.9, 1.2, 5.6), (0.25, 0.80, 1.9), 55), "tail": ((1.9, 1.4, -5.6), (0.25, 0.85, -1.9), 55),
}
SPAN = 5.4
# Scale: length 4.945 m over 586.5 px. The wheelbase then reads 3.03 m (published 3.00).
S = 4.945 / 586.5
SIDE = Side(295.25, 219.5, S)
HALF = 0.925
# The front view is drawn about a fifth too low for its width; its heights are read
# through features that also show on the side view. Widths are used as drawn.
FRONT_Y = ([7, 11.5, 59, 77, 84, 112, 128, 153, 173, 187, 195.5], [5.5, 23, 67, 97, 104.5, 129, 150, 171, 189, 202, 219.5])
REAR_Y = ([8, 19, 61, 75, 100, 153.5, 204, 209, 221], [5.5, 18, 59, 75, 99.5, 147, 195, 200, 219.5])


def metres(pairs):
    """A px -> side px table as px -> metres."""
    return (pairs[0], [float(SIDE.y(v)) for v in pairs[1]])


VSIDE = View("side", SIDE.mid, SIDE.ground, S)
VFRONT = View("front", 130.5, 195.5, 2 * HALF / 237, metres(FRONT_Y))
VREAR = View("rear", 117.3, 221.0, 2 * HALF / 223.5, metres(REAR_Y))

CENTRE = [(28, 104.5), (33, 100.6), (45, 96.4), (60, 91), (80, 84), (100, 76), (123, 66.6), (150, 66.6)]
ROOF = [(123, 66.6), (150, 53.5), (180, 38.5), (214, 23), (240, 17), (260, 13.6), (280, 11.2), (300, 10), (340, 8), (380, 6.7), (420, 5.9), (460, 5.5), (500, 5.8), (540, 7.4), (560, 8.8)]
EDGE = [(28, 104.5), (45, 99.6), (65, 97), (86, 94.6), (115, 92.4), (163, 91), (300, 89), (420, 87), (475, 86.6), (522, 87.4), (560, 90), (585.5, 98)]
EDGE_HALF = [(100, .862), (163, .888), (300, .892), (420, .892), (475, .886), (522, .874)]
FRONT_CORNER, REAR_CORNER = (66, 3.2), (548, 4.0)  # squarish bumper corners, from the top and 3/4 views


def bonnet_height(x, X):
    """The short, crowned bonnet between its traced centre line and lamp-top edge."""
    edge = through(EDGE)(X)
    reach = np.where(X < 100, 0.862 * np.clip(1 - np.clip((100 - X) / 72.0, 0, 1) ** 3.1, 0, 1) ** (1 / 3.1), through(EDGE_HALF)(X))
    f = np.clip(x / np.maximum(reach, 1e-3), 0, 1)
    return edge + (through(CENTRE)(X) - edge) * (1 - f ** 3.4)


def rings():
    """Every ring, bottom to top, with its anchors."""
    side, out, marks = SIDE, [], []
    low = dict(front=FRONT_CORNER, rear=REAR_CORNER)

    def add(pts, anchors):
        out.append(pts)
        marks.append([0.0] + [mark(side, pts, a) for a in anchors] + [1.0])

    lower = [("f", 0.70), ("X", 125), ("X", 296), ("X", 440), ("r", 0.72)]
    add(ring(side, [(8.6, 199), (15, 202), (40, 204.5), (66, 205), (163, 204.6), (300, 204), (425, 204.4), (522, 200.6), (560, 198), (588, 195.6)],
             [(66, .895), (110, .90), (163, .86), (425, .86), (513, .90), (548, .895)], **low), lower)
    add(ring(side, [(7.4, 197.4), (20, 198.6), (66, 199.8), (163, 200.4), (300, 199.6), (425, 199.8), (522, 198), (589.5, 193.2)],
             [(66, .915), (110, .921), (163, .898), (300, .893), (425, .898), (475, .924), (513, .921), (548, .915)], **low), lower)
    add(ring(side, [(10.2, 187), (66, 190), (163, 192), (300, 192), (420, 191.6), (475, 188), (522, 187), (593, 186)],
             [(66, .920), (110, .925), (163, .914), (300, .912), (420, .913), (475, .925), (513, .925), (548, .920)], **low), lower)
    add(ring(side, [(11.3, 167), (66, 169), (163, 171.6), (300, 171.2), (420, 171), (475, 168), (522, 166), (591.4, 165)],
             [(66, .918), (110, .925), (163, .916), (300, .914), (420, .915), (475, .925), (513, .924), (548, .918)], **low), lower)
    add(ring(side, [(14.2, 149), (66, 149), (163, 150), (300, 146), (420, 142), (475, 144), (522, 145), (590.8, 145)],
             [(66, .912), (110, .923), (163, .906), (300, .890), (420, .897), (475, .922), (513, .920), (548, .912)], **low), lower)
    add(ring(side, [(20.4, 125), (40, 121), (80, 117), (163, 116), (300, 111), (420, 109), (475, 111), (522, 113), (588.8, 115)],
             [(110, .908), (163, .913), (300, .912), (420, .910), (475, .912), (513, .905)], (88, 3.1), (535, 3.8)), lower)
    add(ring(side, EDGE, EDGE_HALF, (100, 3.1), (520, 3.6)), [("f", 0.66), ("X", 120), ("X", 296), ("X", 440), ("r", 0.70)])
    base = [(0, 123, 66.6), (.35, 124.6, 66.8), (.56, 126.4, 67.2), (.68, 128.2, 67.8), (.744, 128, 69.2), (.774, 124, 73.6), (.792, 119.4, 79.4), (.801, 116.4, 85), (.810, 132, 86.4), (.818, 170, 84), (.822, 230, 79.6),
            (.822, 295, 75.4), (.822, 360, 76), (.822, 460, 75.6), (.814, 535, 75.4), (.79, 560, 75.6), (.73, 572, 76), (.60, 577.4, 76), (.35, 580, 75.8), (0, 581, 75.6)]
    glass = ring3(side, base)
    n = len(glass)
    # Shelf ring: half way up the bonnet, close under the side glass, on the tailgate at the back.
    shelf = ring(side, [(60, 97), (120, 89), (170, 86), (295, 78), (360, 78), (460, 77.6), (540, 78), (584, 85)],
                 [(120, .815), (170, .834), (295, .838), (460, .838), (520, .826)], (120, 3.0), (525, 3.4))
    edge, uu = out[-1], np.linspace(0, 1, n)
    knots = [0, mark(side, shelf, ("X", 122)), 1]
    ae, ag = np.interp(uu, knots, [0, marks[-1][2], 1]), np.interp(uu, knots, [0, mark(side, glass, ("f", 0.793)), 1])
    half = np.stack([(np.interp(ae, uu, edge[:, k]) + np.interp(ag, uu, glass[:, k])) / 2 for k in range(3)], 1)
    w = smoothstep(135, 112, side.mid - shelf[:, 2] / S)[:, None]
    add(car.resample(shelf * (1 - w) + half * w, 900), [("f", 0.60), ("X", 121), ("X", 296), ("X", 440), ("r", 0.68)])
    add(glass, [("f", 0.54), ("f", 0.793), ("X", 296), ("X", 445), ("r", 0.66)])
    add(ring3(side, [(0, 170, 43.6), (.35, 172.4, 43.8), (.54, 174.6, 44.2), (.66, 177, 44.4), (.715, 179.6, 44.8), (.738, 185, 45.6), (.750, 200, 46.6), (.762, 240, 47), (.768, 300, 47), (.772, 400, 47),
                     (.768, 500, 47), (.752, 545, 47.2), (.715, 561, 47.4), (.60, 569, 47.6), (.35, 572.4, 47.8), (0, 573.4, 48)]), [("f", 0.51), ("f", 0.727), ("X", 296), ("X", 443), ("r", 0.62)])
    add(ring3(side, [(0, 214, 23), (.35, 217, 23.2), (.50, 220.6, 23.6), (.585, 224.6, 24.2), (.635, 231, 25.2), (.668, 244, 24.4), (.69, 266, 21.8), (.706, 300, 20), (.718, 360, 19), (.722, 440, 18.2), (.716, 520, 18),
                     (.695, 545, 18.4), (.64, 556, 19.4), (.5, 561, 20.6), (.3, 563, 21.6), (0, 564, 22)]), [("f", 0.46), ("f", 0.61), ("X", 310), ("X", 436), ("r", 0.58)])
    add(ring3(side, [(0, 238, 17.4), (.28, 240, 17.4), (.44, 246, 17), (.52, 257, 15.4), (.572, 280, 12.9), (.602, 330, 10.8), (.608, 440, 9), (.602, 520, 9.4), (.575, 540, 10.4), (.46, 549, 10.4),
                     (.25, 553, 9.4), (0, 554, 8.6)]), [("f", 0.42), ("f", 0.545), ("X", 320), ("X", 436), ("r", 0.53)])
    X = np.linspace(276, 520, 900)
    out.append(np.stack([np.zeros(900), side.y(through(ROOF)(X)), side.z(X)], 1))
    marks.append([0, 0.05, 0.13, 0.30, 0.72, 0.95, 1.0])
    return out, marks


def surface():
    """The Alphard's skin: bonnet crown, arch lips, roof ribs, sliding-door rail."""
    curves, marks = rings()
    s = Rings(curves, marks, creases=(1, 2, 3, 6, 8, 10))
    k_edge, k_glass, k_roof = s.knots[6], s.knots[8], s.knots[11]

    def bonnet(P, N, u, v):
        X = SIDE.mid - P[..., 2] / S
        on = ((v >= k_edge - 1e-9) & (v <= k_glass + 1e-9))[:, None] * (u < marks[8][2])[None, :]
        # Fade back to the cowl's own height close to the glass.
        near = np.clip((k_glass - v) / (k_glass - k_edge), 0, 1)[:, None] ** 0.8
        want = SIDE.y(bonnet_height(P[..., 0], X)) * near + P[..., 1] * (1 - near)
        out = P.copy()
        out[..., 1] = np.where(on, want, P[..., 1])
        return out

    def dress(P, N, u, v):
        X, Y = SIDE.mid - P[..., 2] / S, SIDE.ground - P[..., 1] / S
        out = P.copy()
        facing = smoothstep(0.35, 0.8, N[..., 0])
        for cx, cy, r in ((114.8, 182, 48.6), (475.3, 184.2, 48.6)):
            d = np.hypot(X - cx, Y - cy) - r
            out[..., 0] -= facing * smoothstep(9.0, 7.0, d) * (Y < 199) * (0.003 + 0.010 * np.clip(1 - d / 8.0, 0, 1))
        # Four pressed ribs along the roof, two on this half.
        top = (v >= k_roof - 0.05)[:, None] * smoothstep(300, 316, X) * smoothstep(526, 510, X)
        for rib in (0.205, 0.43):
            out[..., 1] += 0.010 * top * np.exp(-((P[..., 0] - rib) / 0.018) ** 2)
        return out

    s.shape(bonnet)
    s.shape(dress)
    return s


FRONT_ARCH = [(66, 206), (66, 192), *curve((66.6, 178), (71, 162), (79, 150), (92, 139.6), (105, 134.6), (118, 133.4), (131, 136), (144, 143), (155, 155), (161, 170), (163.5, 185)), (163.6, 206)]
REAR_ARCH = [(428, 206), *curve((428.4, 186), (431, 168), (438, 153), (449, 142.4), (463, 136.8), (477, 135.6), (491, 138), (504, 146), (514, 158), (520, 173), (522, 188)), (522, 206)]
WINDOWS = [(112.5, 85), *curve((117, 79.4), (135, 66.6), (160, 54), (190, 40.6), (215, 30.6), (240, 25.2), (270, 22.4), (292, 21.6)), (440, 19.6), (550, 18.6), (561.4, 19.6), *curve((566, 30), (571, 45), (575.6, 60)),
           *curve((560, 58.6), (550, 59.4), (542, 64), (536.6, 70.6)), (538, 74.8), (455, 75.2), *curve((390, 75.4), (368, 75), (353, 72), (340, 66), (320, 50), (307, 39), (299, 34.6)), (293.6, 36), (298, 72), (296, 73.8), (200, 80.4), (116, 86.6)]
PANES = [
    [(124, 80.6), *curve((140, 69.4), (162, 57.6), (182.4, 48.4)), (175.4, 77.6)],
    [(190.6, 45.2), *curve((215, 34), (240, 28.4), (281, 25)), (283, 71), (230, 75.6), (189, 78.4)],
    [(298, 26.4), (427, 23), (434.6, 71.4), *curve((390, 72), (369, 71.4), (355, 68.6), (342, 62), (320, 43), (306, 31))],
    [(441, 22.6), (551, 21.6), *curve((558, 38), (563.6, 57)), *curve((551, 56.6), (541, 62.4), (533, 70)), (453.6, 72)],
]
DOOR_LINE = curve((170.4, 84), (168.4, 98), (168.2, 125), (169.2, 150), (172, 182), (174, 200))
MIDDLE = [(292, 21.6), (293.6, 36), *curve((297.8, 73), (297.4, 95), (296.6, 125), (295, 165), (294, 200))]
SLIDE_BACK = [(437.4, 19.6), *curve((441, 32), (447, 55), (452.6, 74)), *curve((456, 82), (456.4, 94), (451, 114), (440, 135), (429, 154), (422.6, 172), (420, 190)), (415, 199.8)]
FRONT_DOOR = [(170.4, 83), (187, 42), *curve((215, 30.6), (240, 25.2), (270, 22.4), (292, 21.6)), *MIDDLE[1:], *DOOR_LINE[::-1]]
SLIDE_DOOR = [*MIDDLE, *SLIDE_BACK[::-1]]


def cut_details(skin):
    """Lamps, grille, glass, doors, lines: everything cut into the skin."""
    s, cut = skin.s, skin.cut
    rear = partial(skin.cut, floor=0.03, zmax=float(SIDE.z(548)))
    belt, low, high = s.knots[8] - 0.06, s.knots[8] + 0.02, s.knots[8] - 0.12
    for arch in (FRONT_ARCH, REAR_ARCH):
        cut(VSIDE, arch, "hole", vmax=belt)
    cut(VSIDE, [(163.6, 200.6), (300, 199.8), (400, 199.8), (418, 201.6), (428, 201.6), (428, 206), (163.6, 206)], "matte", vmax=low)
    grille(skin, low)
    lamps(skin, low)
    # rear: glass, chrome, plate well, bumper
    rear(VREAR, [(122, 18), (42, 18.4), (35, 22), (29, 42), (24, 60.4), (28.6, 64.6), (31.4, 74), (122, 74.8)], "black", vmin=high)
    rear(VREAR, [(122, 30.6), (58, 30.8), *curve((53, 32), (49, 40), (45.6, 52), (47, 60), (54, 65.4), (62, 66.8)), (122, 67)], "glass", vmin=high)
    rear(VREAR, [(122, 75), (31, 74.6), (36.4, 79.6), (66, 83.6), (74, 92), (77, 94.4), (122, 94.6)], "chrome", vmax=1e9)
    rear(VREAR, [(122, 82.4), (62, 81.6), (67.6, 84.4), (74.6, 91.6), (122, 92)], "silver")
    cut(VREAR, [(122, 94.6), (77, 94.4), (78, 98), (122, 98)], "black", vmax=low)
    cut(VREAR, [(122, 98.4), (81, 98.4), *curve((83.4, 110), (86, 122), (91, 129)), (122, 130)], "paint", vmax=low, inset=0.014)
    rear(VREAR, [(122, 204), (30, 204.4), *curve((26, 205.6), (22, 207.4)), (21, 212), (122, 212)], "matte", vmax=low)
    rear(VREAR, [(15, 175), (18.6, 174.4), (20, 191.4), (13, 197)], "red", vmax=low, inset=0.004, wall="black")
    # side glass
    cut(VSIDE, WINDOWS, "black", vmin=high, snap=(s.knots[8], 0.022))
    for pane in PANES:
        cut(VSIDE, pane, "glass", vmin=high)
    cut(VSIDE, [(292, 22.2), (440, 20), (561.4, 19), (561.8, 21), (440, 22), (292, 24.2)], "chrome", vmin=high)
    cut(VSIDE, [(114, 85.8), (200, 79.8), (296, 73.2), (296.4, 74.8), (200, 81.4), (116, 87.4)], "chrome", vmin=high - 0.05)
    cut(VSIDE, [(294, 36.4), (298.6, 37), (306.6, 67.4), *curve((306, 71), (302, 73.6)), (298.4, 74)], "chrome", vmin=high - 0.05)
    # windscreen
    glass = s.knots[8] - 0.004
    cut(VFRONT, [(126, 11), (192, 12.4), (203, 14.6), *curve((208, 24), (216.6, 41), (225.4, 58)), (224, 60.4), *curve((190, 60.2), (160, 59.4), (126, 59))], "black", vmin=glass, snap=(s.knots[8], 0.05))
    cut(VFRONT, [(126, 17), (190, 17.6), (201.6, 19.6), *curve((206, 28), (213, 42), (218, 53)), (214, 56), *curve((185, 56.6), (155, 56.4), (126, 56.4))], "glass", vmin=glass)
    # doors and lines
    cut(VSIDE, FRONT_DOOR, own="door0")
    cut(VSIDE, SLIDE_DOOR, own="door2")
    for pts in (DOOR_LINE, MIDDLE, SLIDE_BACK):
        skin.line(VSIDE, pts, 0.007)
    skin.line(VSIDE, curve((292, 21), (293.4, 17.4), (298, 15.2), (320, 13.6), (370, 12), (425, 11.4), (433.6, 13.4), (437.4, 19.6)), 0.005, vmin=high)
    skin.line(VSIDE, curve((51, 119.4), (67, 130.6), (83.6, 143)), 0.005)
    skin.line(VSIDE, [(511, 148.2), (550, 147.2), (582, 146.6)], 0.005)
    skin.line(VREAR, [(12, 153.5), (26.6, 153.6)], 0.005, floor=0.2)
    skin.line(VFRONT, curve((232.4, 77.6), (230.6, 70), (227.4, 63.4), (225.6, 60)), 0.005, vmax=low)
    flap = rounded(485.4, 90.6, 510.8, 110.4, 4, 4)
    skin.line(VSIDE, [*flap, flap[0]], 0.004)
    skin.line(VREAR, [(28.4, 99.6), *curve((27.2, 115), (27.4, 135), (28.6, 153), (31, 164), (38, 171)), (122, 172)], 0.007)
    skin.line(VREAR, [(28, 62), (28, 99)], 0.006, floor=0.05)


def grille(skin, low):
    """The big front: black grille, chrome bars and frame, lower mouth, fog lamps."""
    cut = partial(skin.cut, zmin=float(SIDE.z(46)))
    cut(VFRONT, [(126, 77), *curve((160, 77.2), (190, 78), (199, 81.4)), (209.4, 84.4), (126, 85)], "chrome", floor=0.02)
    cut(VFRONT, [(126, 84.6), (209.2, 84.4), (205.6, 111.4), (202, 113.6), (196.6, 137), (190, 160.6), (214.8, 185), (213.6, 188.4), (126, 188.4)], "chrome", vmax=low)
    cut(VFRONT, [(126, 84.6), (200.4, 84.6), (197.4, 104), (192.4, 132), (186.4, 161.6), (211.6, 187.4), (126, 188)], "matte", vmax=low, inset=0.004)
    cut(VFRONT, [(126, 85), (199.6, 85), (196.4, 104), (189.6, 139.4), (160, 141.6), (126, 142)], "black", vmax=low, inset=0.040, wall="matte")
    cut(VFRONT, [(126, 162), (184.6, 162), (191, 169), (200, 177), (126, 178)], "black", vmax=low, inset=0.050, wall="matte")
    cut(VFRONT, [(126, 178.6), (197.6, 178.6), *curve((204, 182.4), (208.4, 185.8)), (126, 186.6)], "paint", vmax=low, inset=-0.006)
    bars = [[(149.6, 85), (152.6, 85), (149.6, 100), (146.6, 120), (144.6, 141.4), (142.8, 141.4), (144.8, 119), (147, 99.6)],
            [(170, 85), (172.6, 85), (170, 103), (164.6, 141), (163, 141), (167.6, 103)],
            [(188.2, 85), (190.4, 85), (187.6, 106), (181.2, 139.6), (179.8, 139.6), (185.6, 106)]]
    rows = [((151, 98), (170, 96.4), (199, 93.6)), ((126, 117), (130.5, 118), (143, 115), (168, 112.4), (196, 108.4)),
            ((126, 127.4), (130.5, 128.4), (143, 126.2), (166, 124.4), (193.4, 120.4)), ((126, 135.8), (145, 135.6), (165, 133.6), (190.8, 130))]
    from vkit import strip
    for pts in rows:
        cut(VFRONT, strip(np.array(pts, float), 1.7), "chrome", vmax=low, inset=0.018, wall="gun")
    for poly in bars:
        cut(VFRONT, poly, "chrome", vmax=low, inset=0.010, wall="gun")
    cut(VFRONT, [(126, 109), (131, 108.8), *curve((137.6, 107.2), (142.4, 103), (144.6, 96), (146, 86)), (126, 86)], "chrome", vmax=low, inset=0.004)
    cut(VFRONT, [(126, 106), (131, 105.8), *curve((136, 104.6), (139.8, 101.4), (141.4, 95.6), (142.6, 86.6)), (126, 86.6)], "black", vmax=low, inset=0.012)
    cut(VFRONT, [(243, 128.4), (246.2, 131), (246.2, 171.6), (243, 173.6), (239.6, 171.6), (228.4, 154)], "black", vmax=low, inset=0.026)
    for r, mat, deep in ((5.4, "chrome", 0.016), (3.7, "lens", 0.018), (1.6, "drl", 0.016)):
        t = np.linspace(0, 2 * math.pi, 18, endpoint=False)
        k = VFRONT.scale / S  # keep the lamp round although this view is squashed
        cut(VFRONT, np.stack([237.8 + r * np.cos(t), 154 + r * k * 1.18 * np.sin(t)], 1), mat, vmax=low, inset=deep)


def lamps(skin, low):
    """Head lamps on front and side, tail lamps on rear and side."""
    cut = skin.cut
    head = partial(cut, vmax=low, floor=0.05, zmin=float(SIDE.z(90)))
    rear = partial(cut, floor=0.02, zmax=float(SIDE.z(556)))
    cut(VSIDE, [(29.4, 104.4), *curve((50, 98.4), (68, 96), (85.4, 94.8)), *curve((84, 99), (78, 106), (64, 112.6), (40, 121.4), (24.6, 129.6)), (27, 114)], "black", vmax=low, zmax=float(SIDE.z(36)))
    head(VFRONT, [(209.2, 84.6), (238, 78.4), (241.6, 86), (242.4, 93), (240, 101), (205.4, 112)], "black")
    head(VFRONT, [(211, 87), (236, 81.6), (238.6, 85), (239, 88.4), (211.4, 97.4)], "lampdark", inset=0.012, wall="black")
    for eye in ((215, 92), (222.6, 89.8), (230.4, 87.6)):
        head(VFRONT, rounded(eye[0] - 2.8, eye[1] - 2.3, eye[0] + 2.8, eye[1] + 2.3, 0.8, 2), "lens", inset=0.006)
    head(VFRONT, [(210.4, 98.8), (239.6, 89.6), (240, 91.8), (210, 101.6)], "drl")
    head(VFRONT, [(208.4, 104.2), (238.4, 95), (237, 99), (207, 109.4)], "lens", inset=0.008, wall="black")
    cut(VSIDE, [(37, 106.6), *curve((52, 101.6), (66, 99), (80, 97.4)), (66, 105.4), (40, 113)], "lampdark", vmax=low, inset=0.012, wall="black")
    cut(VSIDE, [(33, 115), (54, 109.4), (62, 102.4), (64, 102.4), (56, 111), (33, 117.4)], "drl", vmax=low, floor=0.05)
    tail_side = [(536, 70.6), *curve((542, 63.4), (551, 58.6), (562, 58), (574.6, 58.8)), (580, 70), (586, 90), (586, 102), *curve((577, 93), (569, 85), (560, 79.4), (548, 77.8), (540, 77.4))]
    flank = partial(cut, zmin=float(SIDE.z(577)))  # the side trace must not run on across the tailgate
    flank(VSIDE, tail_side, "darkred")
    flank(VSIDE, [(541, 67.6), *curve((548, 62.6), (556, 60.8), (569, 60.8)), (576, 74), (580, 88), (578, 90), *curve((570, 82), (562, 77), (550, 75.8)), (559, 74.4), (559, 68.8)], "red")
    tail = [(17, 61.6), (25, 60.6), *curve((28.4, 64.4), (31, 73), (35, 79)), (66, 83.6), (72.4, 91), (78.6, 109.6), (40, 103), (20, 99.6), (16.6, 92), (15.6, 75)]
    rear(VREAR, tail, "darkred")
    rear(VREAR, [(17.6, 63.4), (22, 62.4), (23.6, 80), (28, 87), (67, 92), (70.6, 91.6), (65, 85.4), (34.6, 80.8), (29.4, 73), (26, 64), (24.6, 62.6), (24.6, 78), (28, 82.4), (62, 88), (62, 89), (27, 84), (22.8, 78)], "red")
    rear(VREAR, [(20, 90.6), (28.6, 90.4), (62, 95.6), (68, 105.8), (74.6, 107), (70, 93.4), (28, 88.2), (18, 86)], "red")
    rear(VREAR, [(19.6, 94), (60, 99.4), (64.8, 104.6), (30, 99.6), (22, 97.8)], "lens")


def spoiler():
    """The roof spoiler over the rear glass, with its brake light."""
    rows = []
    # Sections from the centre out: (x, top front, tip, under rear) in side px.
    for x, back, drop in ((0, 0, 0), (0.25, -0.4, 0.4), (0.45, -1.4, 1.0), (0.58, -3.6, 2.4), (0.66, -8, 4.6), (0.70, -14, 7.0)):
        rows.append([(x, 541 + back * 0.3, 7.2 + drop), (x, 560 + back, 8.4 + drop), (x, 573 + back, 9.8 + drop), (x, 578 + back, 12.6 + drop), (x, 576 + back, 15.6 + drop * 0.9), (x, 566 + back * 0.8, 21.4 + drop * 0.3), (x, 556 + back * 0.6, 21 + drop * 0.2)])
    verts = [(x, *SIDE.at(X, Y)) for row in rows for x, X, Y in row]
    from vkit import faceted, grid_faces, outward
    half = outward(faceted(verts, grid_faces(len(rows), 7) + [tuple(range(35, 42))], "paint", "body", 45))
    out = Mesh().join(half).join(half.mirrored())
    y0, z0 = SIDE.at(577.6, 15.2)
    return out.join(box(0, y0, z0, 0.29, 0.018, 0.02, "red", "body", 0.004))


def wheel(own):
    """17 inch wheel: ten twin spokes, bright faces over a dark well."""
    R, rim, width = 38.6 * S, 28.8 * S, 0.225
    out = car.tyre(R, width, rim, own)
    out.join(car.rim_barrel(rim, width, own))
    face = width / 2 * 0.80
    out.join(car.brake(rim, -0.01, own))
    for k in range(10):
        a = 2 * math.pi * k / 10 + 0.05
        for side in (1, -1):
            root, tip = side * 0.011, side * 0.030
            bar = [(0.050, root - 0.0055), (rim - 0.002, tip - 0.0085), (rim - 0.002, tip + 0.0085), (0.050, root + 0.0055)]
            out.join(car.spin(car.plate(bar, face, 0.022, "silver", own, 0.0025), a))
        web = [(0.045, -0.016), (0.10, -0.018), (0.10, 0.018), (0.045, 0.016)]
        out.join(car.spin(car.plate(web, face - 0.006, 0.016, "gun", own, 0.002), a))
    out.join(lathe([(0.0001, face + 0.004), (0.026, face + 0.003), (0.030, face - 0.004), (0.060, face - 0.010), (0.062, face - 0.03)], "silver", own, 30))
    for k in range(5):
        out.join(car.spin(lathe([(0.0001, face), (0.0085, face), (0.0095, face - 0.012)], "gun", own, 8).moved(move(y=0.046)), 2 * math.pi * k / 5))
    return out


def wheels():
    """Four wheels at the traced hubs."""
    out = Mesh()
    for name, X in (("wheelF", 115.2), ("wheelR", 475.3)):
        w = wheel(name + "L").moved(move(x=HALF - 0.135, y=38.6 * S, z=float(SIDE.z(X))))
        out.join(w).join(w.mirrored(lambda n: n[:-1] + "R"))
    return out


def mirror():
    """The big door mirror on its black foot."""
    foot = [(0.80, SIDE.at(178, 82)), (0.835, SIDE.at(181, 77.6)), (0.88, SIDE.at(187, 73))]
    out = car.mirror(0.80, 0.165, SIDE.at(189, 69.6), (0.098, 0.038), (0.118, 0.10), foot)
    return out.join(box(0.812, *SIDE.at(179, 81.6), 0.03, 0.075, 0.13, "black", "door0", 0.012))


def handles(skin):
    """Chrome bar handles over shallow cups, front door and sliding door."""
    out = Mesh()
    for X, Y, own in ((279, 97, "door0"), (315.6, 96.2, "door2")):
        x, y, z = skin.spot(VSIDE, [(X, Y)])[0][0]
        bar = [(x - 0.004, y, z - 0.108), (x + 0.020, y, z - 0.085), (x + 0.024, y, z), (x + 0.020, y, z + 0.085), (x - 0.004, y, z + 0.108)]
        out.join(tube(bar, 0.014, "chrome", own, 8, smooth=16, squash=1.0))
        out.join(lathe([(0.0001, 0.0), (0.03, 0.0), (0.05, 0.003)], "gun", own, 20).moved(move(x=x + 0.001, y=y, z=z, sx=1, sy=0.9, sz=1.25)))
    return out


def inside_parts(drive=-1):
    """Cabin: floor, dash, screen, three rows of seats, wheel."""
    out = Mesh()
    y, z = lambda Y: float(SIDE.y(Y)), lambda X: float(SIDE.z(X))
    out.join(box(0, y(188), z(356), 1.36, 0.04, 2.7, "trim", "inside"))
    low = y(188)
    dash = extrude([(z(128), y(84)), (z(168), y(82)), (z(188), y(86)), (z(192), y(100)), (z(182), y(118)), (z(178), y(165)), (z(170), y(165)), (z(167), y(120)), (z(128), y(112))], 1.52, "trim", "inside", 0.02)
    out.join(dash.moved(move(ry=-math.pi / 2)))
    out.join(box(0, y(92), z(193), 0.30, 0.17, 0.015, "black", "inside", 0.006))
    out.join(box(0, y(132), z(186), 0.30, 0.40, 0.14, "trim", "inside", 0.03))
    out.join(car.seat(-HIP[0] * drive, HIP[1] - 0.10, HIP[2], wide=0.54, back=0.58, lean=0.38, depth=0.40, floor=low))
    out.join(car.cockpit(HIP, drive, 0.38, 16, 0.17, (y(104), z(190)), wide=0.54, back=0.58, floor=low))
    for x in (0.40, -0.40):
        out.join(car.seat(x, y(140), z(352), wide=0.58, back=0.68, lean=0.34, floor=low))
        out.join(car.seat(x, y(138), z(462), wide=0.62, back=0.60, floor=low))
    return out.join(car.cabin_mirror((1.545, 0.795), (1.585, 0.835), 0.25, 0.066, drive))


def trim_parts():
    """Plates, underbody, aerial fin, wipers."""
    out = Mesh()
    y, z = lambda Y: float(SIDE.y(Y)), lambda X: float(SIDE.z(X))
    row = lambda view, py: float(view.plane([(view.cx, py)])[0, 1])
    out.join(box(0, (row(VFRONT, 144) + row(VFRONT, 166)) / 2, z(9.6), 57 * VFRONT.scale, row(VFRONT, 144) - row(VFRONT, 166), 0.03, "black", "body", 0.006))
    out.join(box(0, (row(VREAR, 100) + row(VREAR, 123.6)) / 2, z(590.4), 55.6 * VREAR.scale, row(VREAR, 100) - row(VREAR, 123.6), 0.02, "black", "body", 0.006))
    out.join(box(0, y(198), z(296), 1.60, 0.03, (428 - 164) * S, "matte", "body"))
    for X in (114.8, 475):
        out.join(box(0, y(196), z(X), 1.20, 0.03, 98 * S, "matte", "body"))
    fin = [(z(505), y(6)), (z(508), y(4)), (z(518), y(0.8)), (z(524), y(0.6)), (z(527), y(7))]
    out.join(extrude(fin, 0.03, "paint", "body", 0.008).moved(move(ry=-math.pi / 2)))
    out.join(tube([(0.60, y(68), z(127)), (0.2, y(64), z(127)), (-0.1, y(63), z(128))], 0.008, "matte", "body", 6))
    return out


def badges(skin):
    """Plates, crest, ovals and the small tailgate name."""
    out = Mesh()
    row = lambda view, py: float(view.plane([(view.cx, py)])[0, 1])
    out.join(car.flat_sign(0, 27.4 * VFRONT.scale, row(VFRONT, 165), row(VFRONT, 145), float(SIDE.z(9.6)) + 0.0158, 1, BOX["alphardplate"]))
    out.join(car.flat_sign(0, 26.8 * VREAR.scale, row(VREAR, 122.8), row(VREAR, 100.8), float(SIDE.z(590.4)) - 0.0108, -1, BOX["alphardplate"]))
    p = skin.spot(VFRONT, [(131, 96)])[0][0]
    out.join(car.flat_sign(0, 0.062, p[1] - 0.075, p[1] + 0.055, p[2] + 0.012, 1, BOX["crest"]))
    out.join(skin.patch(VREAR, 107.4, 79, 127.2, 94, 0.006, "decal", "badge", BOX["ovalsdark"], nx=4))
    out.join(skin.patch(VREAR, 34.6, 123.8, 65.6, 128.6, 0.003, "decal", "badge", BOX["alphard"], nx=5))
    return out


def build(step=0.05, edge=0.032, drive=-1):
    """The whole van as one Mesh; the rear side doors (door2, door3) slide."""
    skin = Skin(surface(), step, edge)
    cut_details(skin)
    half = skin.build("paint", "body")
    for door in ("door0", "door2"):
        half.join(skin.shell(door, 0.05, "trim", keep=("glass", "black", "chrome")))
    cabin = lambda c: (c[:, 1] > SIDE.y(112)) & (c[:, 2] < SIDE.z(172)) & (c[:, 2] > SIDE.z(566)) | (c[:, 1] > SIDE.y(66))
    half.join(skin.shell("body", 0.025, "trim", keep=("glass", "chrome"), where=cabin))
    for arch in (FRONT_ARCH, REAR_ARCH):
        half.join(skin.tunnel(VSIDE, [(X, min(Y, 199)) for X, Y in arch], 0.60))
    half.join(mirror()).join(handles(skin))
    swap = {"door0": "door1", "door2": "door3"}
    out = Mesh().join(half).join(half.mirrored(lambda n: swap.get(n, n))).join(badges(skin)).join(spoiler())
    return out.join(trim_parts()).join(inside_parts(drive)).join(wheels())
