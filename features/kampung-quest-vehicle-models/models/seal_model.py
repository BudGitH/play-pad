"""seal: the BYD Seal, traced from sheet B (PLAY-032). Build with build(step, edge)."""

import json
import math
import os

import numpy as np

import car
from car import Side, mark, ring, ring3, smoothstep
from vkit import Mesh, Rings, Skin, View, box, curve, extrude, move, rounded, through, tube

NAME = "seal"
HERE = os.path.dirname(os.path.abspath(__file__))
ATLAS = os.path.join(HERE, "atlas.png")
with open(os.path.join(HERE, "atlas.json"), encoding="utf-8") as boxes:
    BOX = json.load(boxes)
# Scale: the side view is the authority. Its height (roof 4.5 px, ground 211 px) is 1.460 m.
S = 1.460 / 206.5
SIDE = Side(333.5, 211.0, S)
HALF = 0.9375
HIP = (0.37, 0.385, -0.02)  # the driver's hip joints: the seat, wheel and column are placed round them
COLOURS = {"paint": (0.135, 0.225, 0.43)}  # the sheet's matt greenish blue, sampled on the door
# The front view is drawn 12 % too low for its width, so its heights are read through
# matching features on the side view (front px -> side px); its widths are used as drawn.
FRONT_Y = ([9.5, 15, 59, 86, 106, 116, 132, 157, 170, 177, 194.5], [4.5, 11, 69, 96, 114, 124, 140, 166, 178, 190, 211])
REAR_Y = ([5, 51, 60, 79, 90, 115, 130, 137, 185, 210], [4.5, 55, 68, 84, 93, 117, 131, 137.5, 185, 211])
TOP_Z = ([5, 69, 120, 214, 258, 285], [8.5, 187, 299, 521, 620, 672])


def metres(pairs):
    """A px -> side px table as px -> metres."""
    return (pairs[0], [float(SIDE.y(v)) for v in pairs[1]])


VSIDE = View("side", SIDE.mid, SIDE.ground, S)
VFRONT = View("front", 138.0, 194.5, 2 * HALF / 267, metres(FRONT_Y))
VREAR = View("rear", 139.5, 210.0, 2 * HALF / 265, metres(REAR_Y))
VTOP = View("top", 63.7, 0, 2 * HALF / 121, None, (TOP_Z[0], [float(SIDE.z(v)) for v in TOP_Z[1]]))

# ---- the outline of the roof and bonnet on the centre line, side px
CENTRE = [(18, 113), (24, 107), (30, 102), (40, 95.6), (50, 90.6), (60, 86.6), (80, 80.4), (100, 76), (120, 72.8), (140, 70.6), (160, 69.2), (175, 68.7), (187, 68.6), (215, 68.4)]
ROOF = [(187, 69), (200, 62), (220, 52), (240, 42.3), (260, 33), (280, 24.6), (300, 17.2), (320, 12), (340, 8.5), (360, 6.1), (380, 4.9), (400, 4.5), (420, 5), (440, 6.3), (460, 8.4), (480, 11.1), (500, 14.8), (521, 19.8), (540, 25), (560, 31.3), (580, 38.7), (600, 47), (620, 55), (640, 62), (664, 68)]
BONNET_EDGE = [(18, 113), (30, 107), (45, 100.8), (65, 94), (80, 89.6), (100, 85.6), (120, 83), (140, 81.2), (160, 79.9), (185, 78.6), (207, 78), (300, 78.6), (400, 78.4), (455, 77.6), (500, 75.6), (551, 74.8), (600, 75.4), (640, 76.5), (661.5, 79)]
BONNET_HALF = [(95, 0.80), (120, 0.822), (160, 0.836), (207, 0.845), (300, 0.852), (400, 0.856), (450, 0.860), (500, 0.868), (551, 0.872), (600, 0.858)]
FRONT_CORNER, REAR_CORNER = (106, 2.4), (600, 2.5)


def bonnet_height(x, X):
    """The bonnet: centre line and side edge as traced, a full crown between them."""
    edge = through(BONNET_EDGE)(X)
    reach = np.where(X < 95, through(BONNET_HALF)(95) * np.clip(1 - np.clip((95 - X) / (95 - 18), 0, 1) ** 2.4, 0, 1) ** (1 / 2.4), through(BONNET_HALF)(X))
    f = np.clip(x / np.maximum(reach, 1e-3), 0, 1)
    return edge + (through(CENTRE)(X) - edge) * (1 - f ** 2.6)


def rings():
    """Every ring, bottom to top, with the anchors that keep the columns in step."""
    side = SIDE
    low = dict(front=FRONT_CORNER, rear=REAR_CORNER)
    out, marks = [], []

    def add(pts, anchors):
        out.append(pts)
        marks.append([0.0] + [mark(side, pts, a) for a in anchors] + [1.0])

    lower = [("f", 0.70), ("X", 207), ("X", 372), ("X", 500), ("r", 0.70)]
    add(ring(side, [(9.5, 182), (20, 185), (40, 188.3), (58, 190.5), (175, 190), (340, 188.5), (490, 189), (607, 184.8), (650, 178.5), (666, 172)],
             [(106, .90), (175, .85), (340, .845), (490, .85), (600, .90)], **low), lower)
    add(ring(side, [(8.8, 178.6), (58, 180), (175, 181.5), (340, 179.5), (490, 182), (607, 180), (640, 176), (668.5, 168)],
             [(106, .927), (187, .888), (300, .880), (400, .880), (470, .888), (551, .925), (600, .920)], **low), lower)
    add(ring(side, [(12.8, 163.5), (40, 166), (100, 169), (187, 172.5), (340, 163.5), (420, 158.5), (490, 155.5), (551, 153.5), (610, 152.5), (670.3, 150)],
             [(106, .932), (187, .902), (300, .903), (400, .905), (470, .908), (551, .935), (600, .930)], **low), lower)
    add(ring(side, [(10.6, 140), (60, 142), (207, 150), (340, 146), (430, 141), (551, 133), (671.5, 131)],
             [(106, .9375), (160, .915), (207, .884), (300, .872), (400, .872), (470, .888), (551, .9375), (600, .933)], **low), lower)
    add(ring(side, [(8.6, 127), (40, 122), (90, 118), (207, 122), (340, 114), (450, 111), (551, 112), (600, 113), (668.5, 117)],
             [(106, .934), (160, .918), (207, .897), (300, .892), (400, .892), (470, .901), (551, .934), (600, .928)], **low), lower)
    add(ring(side, [(8.9, 122.6), (30, 114.5), (60, 107), (90, 102.8), (117, 101.8), (150, 104), (187, 106.6), (207, 105.4), (340, 94.2), (430, 90.8), (470, 92.6), (500, 95.5), (551, 97), (600, 97.5), (663.5, 97)],
             [(106, .922), (130, .924), (160, .916), (207, .905), (300, .905), (400, .907), (450, .908), (500, .913), (551, .922), (600, .914)], **low), lower)
    add(ring(side, BONNET_EDGE, BONNET_HALF, (95, 2.4), (605, 2.6)), [("f", 0.62), ("X", 207), ("X", 372), ("X", 500), ("r", 0.68)])

    base = [(0, 186.5, 69), (.30, 189, 69), (.5, 195, 69.4), (.65, 203, 70), (.735, 214, 71.2), (.77, 235, 71.6), (.782, 260, 71.2), (.788, 340, 68.6), (.783, 400, 66.6),
            (.765, 460, 64.4), (.742, 500, 62.6), (.715, 530, 60.4), (.688, 555, 57.6), (.655, 580, 55.6), (.60, 603, 55.2), (.46, 613, 55), (.25, 618.5, 55), (0, 620, 55)]
    glass = ring3(side, base)
    X = side.mid - glass[:, 2] / S
    front = smoothstep(206, 186, X)
    glass[:, 1] = glass[:, 1] * (1 - front) + side.y(bonnet_height(glass[:, 0], X)) * front
    # The shelf between shoulder and glass: half way up the bonnet, close under the side
    # glass, and the tail lip at the back.
    lip = ring(side, [(56, 90), (120, 84), (207, 75.2), (340, 71.4), (450, 68.8), (500, 67.6), (551, 67.2), (600, 67.8), (630, 69.4), (650, 69.8), (664.5, 68)],
               [(120, .80), (207, .806), (340, .812), (450, .806), (500, .803), (551, .806), (600, .795)], (120, 2.4), (612, 2.8))
    edge = out[-1]
    uu = np.linspace(0, 1, len(lip))
    a_edge = np.interp(uu, [0] + [mark(side, lip, a) for a in (("X", 207),)] + [1], [0, marks[-1][2], 1])
    a_glass = np.interp(uu, [0] + [mark(side, lip, a) for a in (("X", 207),)] + [1], [0, mark(side, glass, ("f", 0.735)), 1])
    grid = np.linspace(0, 1, len(edge))
    half = np.stack([(np.interp(a_edge, grid, edge[:, k]) + np.interp(a_glass, grid, glass[:, k])) / 2 for k in range(3)], 1)
    Xl = side.mid - lip[:, 2] / S
    w = smoothstep(207, 150, Xl)[:, None]
    lip = lip * (1 - w) + half * w
    add(car.resample(lip, 900), [("f", 0.50), ("X", 207), ("X", 372), ("X", 500), ("r", 0.66)])
    add(glass, [("f", 0.40), ("f", 0.735), ("X", 372), ("X", 500), ("r", 0.60)])
    add(ring3(side, [(0, 238.5, 43), (.3, 241.5, 43), (.5, 247, 42.6), (.59, 253, 42), (.640, 261, 41.6), (.668, 280, 41.4), (.684, 340, 41), (.682, 400, 41), (.668, 460, 41), (.650, 500, 41.6),
                     (.622, 530, 42.2), (.596, 552, 42), (.558, 572, 41.4), (.50, 584, 41.4), (.40, 588.5, 41.8), (.22, 590.5, 42.6), (0, 591, 43)]),
        [("f", 0.37), ("f", 0.634), ("X", 372), ("X", 500), ("r", 0.545)])
    add(ring3(side, [(0, 300, 17.2), (.28, 302, 17.8), (.42, 306, 18.2), (.50, 313, 17.8), (.545, 326, 16.8), (.578, 350, 15.6), (.592, 385, 14.6), (.588, 430, 16), (.574, 470, 20), (.550, 496, 22.6),
                     (.515, 512, 23.2), (.43, 518.5, 22.4), (.25, 520.7, 20.8), (0, 521, 19.8)]),
        [("f", 0.33), ("f", 0.522), ("X", 385), ("X", 470), ("r", 0.515)])
    spine = np.stack([np.zeros(900), side.y(through(ROOF)(np.linspace(338, 486, 900))), side.z(np.linspace(338, 486, 900))], 1)
    out.append(spine)
    marks.append([0, 0.07, 0.18, 0.40, 0.82, 0.94, 1.0])
    return out, marks


def surface():
    """The Seal's skin as one surface, with bonnet crown, arch lips and door scallop."""
    curves, marks = rings()
    s = Rings(curves, marks, creases=(1, 5, 6, 7, 8), soft=lambda u: soft_at(u, marks))
    k_edge, k_glass = s.knots[6], s.knots[8]

    def bonnet(P, N, u, v):
        X = SIDE.mid - P[..., 2] / S
        on = ((v >= k_edge - 1e-9) & (v <= k_glass + 1e-9))[:, None] * (u < marks[8][2])[None, :]
        want = SIDE.y(bonnet_height(P[..., 0], X))
        # Two soft creases run from the badge to the corners of the windscreen.
        line = 0.215 + 0.075 * np.clip((X - 20) / 160, 0, 1)
        want = want - 0.008 * smoothstep(-0.005, 0.05, P[..., 0] - line) * smoothstep(30, 60, X) * smoothstep(188, 165, X)
        out = P.copy()
        out[..., 1] = np.where(on, want, P[..., 1])
        return out

    def arches(P, N, u, v):
        X, Y = SIDE.mid - P[..., 2] / S, SIDE.ground - P[..., 1] / S
        out = P.copy()
        facing = smoothstep(0.35, 0.8, N[..., 0])
        for cx, cy, r in ((116.8, 163.5, 58.8), (549.5, 166.5, 58.4)):
            d = np.hypot(X - cx, (Y - cy)) - r
            band = smoothstep(9.5, 7.5, d) * (Y < 182)
            out[..., 0] -= facing * band * (0.004 + 0.011 * np.clip(1 - d / 8.5, 0, 1))
        return out

    s.shape(bonnet)
    s.shape(arches)
    return s


def soft_at(u, marks):
    """Creases fade on the rear haunch, where the C pillar flows into the wing."""
    m = np.mean(marks, axis=0)
    return smoothstep(m[4] - 0.03, m[4] + 0.05, u) * smoothstep(m[5] + 0.03, m[5] - 0.02, u)


FRONT_ARCH = [(58, 192), (58, 172), *curve((58.4, 160), (62, 144), (71, 128), (84, 115.5), (100, 107.3), (117, 104.6), (133, 107), (149, 115.5), (162, 128.5), (171, 144), (175.2, 160)), (175.5, 172), (175.5, 192)]
REAR_ARCH = [(491, 192), (491, 172), *curve((491.4, 163), (495, 147), (503.5, 131), (516.5, 118), (533, 110), (550, 107.6), (566.5, 109.8), (583, 118), (596, 131), (604, 147), (607.4, 163)), (607.6, 172), (607.6, 192)]
WINDOWS = [*curve((212, 71.4), (222, 63.8), (236, 55), (255, 44.8), (275, 35.4), (300, 26), (325, 19.6), (350, 15.9), (385, 13.8), (420, 14.6), (450, 17.6), (480, 22.4), (505, 27.8), (530, 35), (548, 43), (560, 49.6)),
           *curve((563.4, 52.2), (561, 55.4), (550, 57.8), (530, 60.2), (500, 63), (460, 65), (400, 67.2), (340, 69.8), (290, 71.4), (250, 72.6), (212, 73))]
FRONT_GLASS = [(229, 67.8), *curve((240, 58.8), (255, 49.6), (275, 40), (300, 30), (325, 23), (350, 19.6), (372.5, 18)), (361, 65.4), *curve((340, 66.4), (300, 67.6), (229, 68.6))]
REAR_GLASS = [*curve((393, 17.6), (420, 18), (450, 20.8), (483, 25.8)), (491, 41), (489, 60.6), *curve((460, 62), (430, 63.4), (390, 64.8))]
QUARTER_GLASS = [*curve((500, 30.4), (525, 37.4), (543, 45), (556.5, 51)), (553, 54.4), *curve((535, 57.2), (518, 58.6))]
FRONT_DOOR = [(212, 71), *curve((208.5, 76), (206, 84), (204.6, 96), (204.2, 120), (204.6, 150), (206, 170), (208, 181)), (371, 175), *curve((370, 168), (369.2, 140), (369.4, 110), (371.4, 85), (375, 66), (380, 40), (385, 13.4)),
              *curve((350, 15.6), (325, 19.2), (300, 25.6), (275, 35), (255, 44.4), (236, 54.6), (222, 63.4))]
REAR_DOOR = [(385, 13.4), *curve((380, 40), (375, 66), (371.4, 85), (369.4, 110), (369.2, 140), (370, 168), (371, 175)), *curve((400, 172.4), (415, 173), (430, 177.6)), *curve((445, 176.4), (458, 172.6), (468, 165), (480, 150), (497, 126), (513, 100), (526, 80)),
             (529, 74.5), *curve((523, 66), (515, 57), (505, 42), (494, 25)), *curve((470, 20), (450, 17.4), (420, 14.4))]
VENT = [(165.5, 108.6), (175.5, 99.8), (193, 97.4), (182.4, 107.4), (199.6, 122.2), (183, 123.4), (174, 117.4)]
TAIL_SIDE = [(610.6, 83.2), *curve((622, 79.8), (640, 79), (655, 79.6), (662.5, 80.6)), (663, 86), *curve((660, 91), (650, 93.6), (638, 93.4), (624, 89.4))]


def cut_details(skin):
    """Everything that is part of the skin: glass, lamps, vents, black trim, doors."""
    s = skin.s
    belt, low = s.knots[8] - 0.03, s.knots[8] + 0.02
    cut = skin.cut
    for arch in (FRONT_ARCH, REAR_ARCH):
        cut(VSIDE, arch, "hole", vmax=belt)
    # black sill, lip and tail trim
    cut(VSIDE, [(176, 181), (207, 180.2), (340, 174.2), *curve((395, 172.4), (412, 172.8), (430, 177.2), (447, 183)), (490.6, 183.4), (490.6, 192), (176, 192)], "matte", vmax=low)
    cut(VSIDE, [(607.8, 180), (645, 172), (607.8, 191), (650, 190)][:2] + [(655, 160), (664, 145), (672, 137), (676, 150), (672, 190), (607.8, 191)], "matte", vmax=low, floor=0.05)
    cut(VFRONT, [(3, 168.4), (35, 171), (276 - 35, 171), (273, 168.4), (275, 182), (1, 182)][2:4] + [(275, 184), (130, 184), (130, 171)], "matte", vmax=low, floor=0.05)
    mouth = [(130, 152), (180, 152), *curve((190, 152.8), (203, 155), (216, 159), (241, 171)), (130, 171)]
    cut(VFRONT, mouth, "matte", vmax=low, inset=0.012)
    cut(VFRONT, [(130, 159.6), (198, 159.6), (222, 171.6), (130, 171.6)], "black", vmax=low, inset=0.07, wall="matte")
    diffuser = [(144, 137), (100, 137), (60, 138.4), *curve((46, 141.4), (35, 149), (25, 164), (18, 176.5)), (13, 180), (14, 184), (144, 187)]
    cut(VREAR, diffuser, "matte", vmax=low, floor=0.05)
    cut(VREAR, [(144, 146), (60, 146.4), *curve((46, 149), (38, 156), (27, 177.6)), (144, 174.8)], "black", vmax=low, inset=0.05, wall="matte")
    cut(VREAR, [(88.5, 139.6), (89, 143.4), (48, 145.2), (60, 141.4)], "red", vmax=low)
    # lamps
    lamp = [(199, 105.4), *curve((207, 98.4), (219, 91.4), (233, 87.6), (247, 85.8), (258, 85.2)), (262, 88.4), (263.2, 99), (263, 107), (259.4, 111.4), (236, 115), (232.6, 112.8), (238, 110.4), (256.4, 107.2), (258, 101), (240, 103.6), (220, 105.4)]
    cut(VFRONT, lamp, "black", vmax=low)
    cut(VFRONT, [(205, 103.6), *curve((212, 97.4), (222, 92.2), (236, 88.8), (256, 87)), (260.4, 90), (261, 97.4), (240, 100.8), (222, 102.8)], "lampdark", vmax=low, inset=0.012, wall="black")
    for eye in ([(226.6, 97), (229, 95.2), (234, 94.6), (236, 96.8), (232.6, 98.6)], [(248.4, 93.6), (251, 91.6), (257, 91.2), (256.4, 93.6), (252, 94.8)]):
        cut(VFRONT, eye, "drl", vmax=low, inset=0.008)
    cut(VFRONT, [(208, 104.2), (222, 103.4), (240, 101.4), (261, 98), (261, 99.2), (240, 102.6), (222, 104.6)], "silver", vmax=low)
    cut(VFRONT, [(234.6, 113), (240, 110.8), (257, 107.8), (257.4, 109.8), (236.4, 114)], "drl", vmax=low)
    vent = [(226, 123.2), (236.6, 122.8), *curve((243, 126), (250, 134), (257, 146.4), (262, 156.2)), (250, 157.2), (244.6, 156.8), (216, 143.4), (214, 139.6), (217, 134.4)]
    cut(VFRONT, vent, "black", vmax=low, inset=0.045)
    for k in range(4):
        a = 3.0 * k + 1.6
        run = [(228.4 + a * 0.62, 124), (217.4 + a * 0.93, 139.4), (219.6 + a * 0.86, 142.6 - a * 0.32), (246 + a * 0.2, 155.6 - a * 0.72), (260.4 - a * 0.22, 155.4 - a * 0.72)]
        cut(VFRONT, car_strip(run, 1.0), "silver", vmax=low, inset=0.012)
    cut(VSIDE, TAIL_SIDE, "darkred", vmax=low, floor=0.05)
    bar = [(144, 75.4), (60, 75), (24, 76.8), (17.6, 79), (14.6, 85), (15.4, 90.6), (24, 90.2), (45, 88), (62, 85.4), (80, 82.2), (144, 81.6)]
    cut(VREAR, bar, "darkred", vmax=low, floor=0.05)
    cut(VREAR, [(144, 77.2), (60, 77.6), (24, 78.6), (18.6, 80.6), (16.2, 85), (16.6, 89), (24, 89), (45, 86.8), (68, 83), (68, 82), (45, 84.8), (24, 86.6), (20.6, 86), (20.4, 82.8), (25, 80.8), (60, 80), (144, 79.8)], "red", vmax=low, floor=0.05)
    # glass
    cut(VSIDE, WINDOWS, "chrome", vmin=belt)
    inner = [(p[0] + (1.8 if p[0] < 230 else -2.4 if p[0] > 556 else 0), p[1] + (1.9 if k < len(WINDOWS) * 0.6 else -0.7)) for k, p in enumerate(WINDOWS)]
    cut(VSIDE, inner, "black", vmin=belt)
    for pane in (FRONT_GLASS, REAR_GLASS, QUARTER_GLASS):
        cut(VSIDE, pane, "glass", vmin=belt)
    screen(skin)
    # doors, shut lines, vent, handles
    cut(VSIDE, FRONT_DOOR, own="door0")
    cut(VSIDE, REAR_DOOR, own="door2")
    skin.line(VSIDE, [(212, 71)] + curve((208.5, 76), (206, 84), (204.6, 96), (204.2, 120), (204.6, 150), (206, 170), (208, 181)))
    skin.line(VSIDE, curve((385, 13.4), (380, 40), (375, 66), (371.4, 85), (369.4, 110), (369.2, 140), (370, 168), (371, 175)))
    skin.line(VSIDE, curve((414, 173.4), (430, 177.6), (445, 176.4), (458, 172.6), (468, 165), (480, 150), (497, 126), (513, 100), (526, 80)) + [(529, 74.5)] + curve((523, 66), (515, 57), (505, 42), (494, 25)))
    skin.line(VSIDE, curve((618, 89.6), (600, 107), (588, 117.6)))
    cut(VSIDE, VENT, "black", inset=0.02)
    for x0, y0, x1, y1 in ((328, 90.6, 360.4, 88.2), (480, 85.2, 510, 82.6)):
        pill = rounded(x0, -2.6, x1, 2.6, 2.4, 4)
        pill[:, 1] += y0 + (y1 - y0) * (pill[:, 0] - x0) / (x1 - x0)
        cut(VSIDE, pill, "gap")
        cut(VSIDE, (pill - pill.mean(0)) * (0.965, 0.76) + pill.mean(0), "paint")
    # bonnet, boot
    skin.line(VSIDE, curve((64, 94), (80, 89.4), (100, 85.4), (120, 82.8), (140, 81), (160, 79.7), (185, 78.4), (206, 76.6)))
    skin.line(VREAR, [(52, 51), *curve((46, 58), (43.6, 65), (44.4, 80), (46, 95), (50, 109), (54, 116.6), (62, 120.4)), (144, 120.6)], 0.006)


def car_strip(run, width):
    """A ribbon with sharp corners kept."""
    from vkit import strip
    return strip(np.asarray(run, float), width)


def screen(skin):
    """Windscreen, glass roof and rear glass: one dark band over the car, as on the sheet."""
    s = skin.s
    vmin = s.knots[8] - 0.01
    skin.cut(VTOP, [(66, 119.6), (100.6, 119.6), (103.4, 122.4), (102.4, 128), (99.4, 145), (97.8, 165), (97.4, 200), (97.6, 230), (98.4, 249.4), *curve((90, 254.4), (78, 257.4), (63, 258.4))][0:1] +
             [(63, 122), (40, 123), (24.4, 122.4), (25.4, 128), (28.4, 145), (30, 165), (30.4, 200), (30.2, 230), (29.4, 249.4), *curve((37.8, 254.4), (50, 257.4), (66, 258.4))], "black", vmin=vmin)
    skin.cut(VFRONT, [(130, 10), (207, 12.6), (212.6, 17), *curve((219, 27), (228, 43), (237.4, 60)), *curve((205, 60.4), (170, 59.6), (130, 59.2))], "black", vmin=vmin)
    skin.cut(VFRONT, [(130, 17.4), (204, 18.6), (208.6, 21), *curve((214.6, 30), (222, 43), (229.4, 56)), *curve((205, 57.4), (170, 56.8), (130, 56.6))], "glass", vmin=vmin)
    skin.cut(VREAR, [(146, 15.6), (80, 17.4), (68, 19.4), (64.6, 24), (56.6, 46), (57.6, 48.4), (146, 48.6)], "glass", vmin=vmin)


def wheel(own):
    """The Seal's 19 inch wheel: five two-tone blades that turn at the knee, traced in px."""
    R, rim, width = 49.6 * S, 38.6 * S, 0.235
    out = car.tyre(R, width, rim, own)
    out.join(car.rim_barrel(rim, width, own))
    face = width / 2 * 0.80
    out.join(car.brake(rim, -0.01, own))
    p = lambda pts: [(-y * S, -x * S) for x, y in pts]  # traced (right, down) from the hub -> (y up, z forward)
    blade = [(-6, -7), (-6.8, -24), (-9.4, -37.6), (-5.6, -38.2), (-3.6, -28.6), (18.6, -33.8), (22.4, -31.4), (-0.8, -24.4), (1.4, -8.4)]
    web = [(-0.8, -24.4), (22.4, -31.4), (27, -27.6), (8, -14), (4, -8), (1.4, -8.4)]
    lines = ([(-6, -7), (-6.8, -24), (-5.6, -24.6), (-4.6, -7)], [(-6.8, -24), (-9.4, -37.6), (-6.2, -38.2), (-4.4, -27)], [(-6.8, -24.6), (-4.4, -28.4), (18.8, -33.8), (20.2, -32.6), (-4.6, -25.6)])
    for k in range(5):
        a = -k * 2 * math.pi / 5
        out.join(car.spin(car.plate(p(blade), face, 0.022, "black", own, 0.004), a))
        out.join(car.spin(car.plate(p(web), face - 0.022, 0.012, "matte", own, 0.002), a))
        for bright in lines:
            out.join(car.spin(car.plate(p(bright), face + 0.0025, 0.004, "silver", own, 0.0008), a))
        out.join(car.spin(car.lathe([(0.0001, face + 0.006), (0.009, face + 0.006), (0.010, face - 0.01)], "gun", own, 8).moved(move(y=0.043, z=0.012)), a))
    out.join(car.flat_ring(0, 9 * S, face + 0.002, "matte", own))
    out.join(car.flat_ring(1.9 * S, 3.1 * S, face + 0.005, "silver", own))
    return out


def wheels():
    """Four wheels at the traced hubs, each its own part."""
    out = Mesh()
    y = 49.6 * S
    for name, X in (("wheelF", 116.6), ("wheelR", 550.4)):
        w = wheel(name + "L").moved(move(x=HALF - 0.135, y=y, z=float(SIDE.z(X))))
        out.join(w)
        out.join(w.mirrored(lambda n: n[:-1] + "R"))
    return out


def mirror():
    """The door mirror: a body-coloured cap over a black tray, traced from side and front."""
    foot = [(0.768, SIDE.at(220, 71.6)), (0.80, SIDE.at(232, 69.6)), (0.86, SIDE.at(246, 66.6))]
    return car.mirror(0.785, 0.150, SIDE.at(249, 62), (0.074, 0.032), (0.128, 0.072), foot)


def inside_parts(drive=-1):
    """Cabin: floor, dash, screen, seats, console; drive = +1 wheel on the left, -1 on the right."""
    z = lambda X: float(SIDE.z(X))
    y = lambda Y: float(SIDE.y(Y))
    out = Mesh()
    out.join(box(0, 0.170, z(345), 1.36, 0.03, 2.3, "trim", "inside"))
    dash = extrude([(z(196), y(75)), (z(228), y(73.5)), (z(248), y(78)), (z(252), y(92)), (z(240), y(110)), (z(236), y(150)), (z(196), y(150))], 1.42, "trim", "inside", 0.02)
    out.join(dash.moved(move(ry=-math.pi / 2)))
    out.join(box(0, y(80), z(262), 0.36, 0.21, 0.015, "black", "inside", 0.006))
    out.join(box(0, y(83), z(256.5), 0.10, 0.05, 0.10, "trim", "inside"))  # the arm that holds the screen
    out.join(box(0, y(140), z(300), 0.24, 0.22, 0.95, "trim", "inside", 0.03))
    out.join(car.seat(-HIP[0] * drive, HIP[1] - 0.10, HIP[2], wide=0.50, back=0.56, lean=0.42, depth=0.40))
    out.join(car.cockpit(HIP, drive, 0.42, 14, 0.165, (y(92), z(250))))
    for x in (0.37, -0.37):
        out.join(car.seat(x, y(138) + 0.05, z(452), wide=0.62, back=0.52))
    out.join(box(0, y(142) + 0.02, z(452), 0.3, 0.14, 0.48, "seat", "inside", 0.04))
    return out.join(car.cabin_mirror((1.285, 0.330), (1.335, 0.325), 0.24, 0.062, drive))


def trim_parts():
    """Pieces that stand proud: plates, badges' plinths, blades in the mouth and diffuser, underbody."""
    z = lambda X: float(SIDE.z(X))
    y = lambda Y: float(SIDE.y(Y))
    out = Mesh()
    fy = lambda py: float(VFRONT.plane([(138, py)])[0, 1])  # front view row -> height
    ry = lambda py: float(VREAR.plane([(138, py)])[0, 1])
    w = 84 * VFRONT.scale
    out.join(box(0, (fy(132) + fy(156)) / 2, z(9.4), w, fy(132) - fy(156), 0.03, "black", "body", 0.008))
    out.join(box(0, (ry(141) + ry(163.4)) / 2, z(667), 80 * VREAR.scale, ry(141) - ry(163.4), 0.02, "black", "body", 0.006))
    # underbody: a flat dark pan with room for the wheels
    out.join(box(0, 0.156, z(333), 1.62, 0.03, (491 - 176) * S, "matte", "body"))
    out.join(box(0, y(182), z(117), 1.20, 0.03, 118 * S, "matte", "body"))
    out.join(box(0, y(180), z(549), 1.20, 0.03, 118 * S, "matte", "body"))
    # wipers, resting at the foot of the windscreen
    out.join(tube([(0.55, y(70.6), z(192)), (0.2, y(68), z(188)), (-0.12, y(66.6), z(189))], 0.008, "matte", "body", 6))
    out.join(tube([(-0.02, y(69.2), z(186)), (-0.35, y(67.4), z(190)), (-0.62, y(68), z(200))], 0.008, "matte", "body", 6))
    return out


def badges(skin):
    """Lettering and plates laid on the car; each sits under the owner "badge"."""
    out = Mesh()
    out.join(skin.patch(VFRONT, 118.2, 105.2, 154.4, 110.2, 0.003, "decal", "badge", BOX["byd"], nx=8))
    out.join(skin.patch(VREAR, 119.6, 66.4, 160, 72.4, 0.003, "decal", "badge", BOX["byd"], nx=8))
    zf, zr = float(SIDE.z(9.4)) + 0.0165, float(SIDE.z(667)) - 0.0115
    for view, (px, py0, py1, half), z, turn in ((VFRONT, (138, 133.4, 154.6, 40.6), zf, 1), (VREAR, (139.5, 142.4, 162, 38.6), zr, -1)):
        y0, y1 = (float(view.plane([(px, py)])[0, 1]) for py in (py1, py0))
        out.join(car.flat_sign(0, half * view.scale, y0, y1, z, turn, BOX["sealplate"]))
    return out


def fins(skin):
    """The two blades in the lower grille and the three on each side of the diffuser."""
    out = Mesh()
    (p,), _ = skin.spot(VFRONT, [(161, 166)])
    out.join(box(p[0], p[1], p[2] - 0.045, 0.012, 0.075, 0.09, "matte", "body", 0.003))
    for px in (53, 71, 91):
        (p,), _ = skin.spot(VREAR, [(px, 161)])
        out.join(box(p[0], p[1], p[2] + 0.030, 0.013, 0.17, 0.09, "matte", "body", 0.003))
    return out


def build(step=0.045, edge=0.03, drive=-1):
    """The whole car as one Mesh with owners: body, door0..3, wheels, steer, inside."""
    skin = Skin(surface(), step, edge)
    cut_details(skin)
    half = skin.build("paint", "body")
    for door in ("door0", "door2"):
        half.join(skin.shell(door, 0.05, "trim", keep=("glass", "black", "chrome")))
    cabin = lambda c: c[:, 1] > SIDE.y(84)  # lining of roof and pillars, seen through open doors
    half.join(skin.shell("body", 0.02, "trim", keep=("glass", "chrome"), where=cabin))
    for arch in (FRONT_ARCH, REAR_ARCH):
        half.join(skin.tunnel(VSIDE, [(X, min(Y, 188.5)) for X, Y in arch], 0.60))
    half.join(mirror())
    half.join(fins(skin))
    swap = {"door0": "door1", "door2": "door3"}
    out = Mesh().join(half).join(half.mirrored(lambda n: swap.get(n, n))).join(badges(skin))
    out.join(trim_parts()).join(inside_parts(drive)).join(wheels())
    return out
