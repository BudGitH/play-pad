"""buzz: the Volkswagen ID. Buzz, traced from sheet D (PLAY-046). Build with build(step, edge).

Points are written in the sheet's own px. The body is one skin: the light upper colour is its ground
("paint2") and the lower colour ("paint") is cut in along the line that runs from the V on the nose,
under the lamps and along the shoulder to the tailgate."""

import json
import math
import os
from functools import partial

import numpy as np

import car
from car import Side, mark, ring, ring3, smoothstep
from vkit import Mesh, Rings, Skin, View, box, curve, extrude, faceted, grid_faces, lathe, move, outward, rounded, strip, through, tube

NAME = "buzz"
HERE = os.path.dirname(os.path.abspath(__file__))
ATLAS = os.path.join(HERE, "atlas.png")
with open(os.path.join(HERE, "atlas.json"), encoding="utf-8") as boxes:
    BOX = json.load(boxes)
HIP = (0.43, 0.80, 0.36)  # the driver's hip joints: the seat, wheel and column are placed round them
FLOOR = 0.42  # flat floor over the battery (m)
COLOURS = {"paint": (0.52, 0.45, 0.012), "paint2": (0.80, 0.80, 0.79)}  # lime yellow under candy white
CAMS = {
    "q34": ((5.4, 2.0, 8.4), (0, 0.95, 0.15), 58), "r34": ((5.4, 2.1, -8.4), (0, 0.95, -0.15), 58),
    "nose": ((1.9, 1.3, 5.6), (0.25, 0.95, 1.9), 55), "tail": ((1.9, 1.5, -5.6), (0.25, 0.95, -1.9), 55),
}
SPAN = 5.2
# Scale: the drawn van is a little short and tall; one scale between its published length and height (reference.md).
S = 0.0108
SIDE = Side(461.4, 766.8, S)
HALF = 0.985
# The front view is drawn too low for its width, so its heights are read through features that also show on the side.
FRONT_Y = ([589, 597, 648, 660, 679, 709.5, 712, 758, 762, 772], [581, 594.6, 646.8, 660.5, 675.5, 698.5, 701, 739, 745, 766.8])
REAR_Y = ([573, 584, 632, 644, 656, 698, 719, 729, 742, 749, 771], [581, 595, 640, 650.6, 663, 700, 715.5, 723, 738, 746, 766.8])


def metres(pairs):
    """A px -> side px table as px -> metres."""
    return (pairs[0], [float(SIDE.y(v)) for v in pairs[1]])


VSIDE = View("side", SIDE.mid, SIDE.ground, S)
VFRONT = View("front", 123.5, 772, 2 * HALF / 210, metres(FRONT_Y))
VREAR = View("rear", 793.5, 771, 2 * HALF / 197, metres(REAR_Y))

CENTRE = [(258.5, 663), (261, 659), (266, 655), (272, 651.6), (280, 649), (290, 647.2), (300, 646.6)]
ROOF = [(392, 589.8), (400, 587.2), (420, 584.4), (440, 583), (464, 581.9), (500, 581), (540, 581.6), (580, 583), (610, 585.2), (640, 588.8), (650, 590.6)]
EDGE = [(258.5, 663), (268, 661), (290, 659.4), (320, 658.8), (363, 657), (462, 655), (562, 653), (637, 651.5), (669, 651)]
EDGE_HALF = [(290, .866), (320, .900), (363, .922), (462, .936), (562, .940), (602, .942), (637, .936)]
FRONT_CORNER, REAR_CORNER = (300, 2.7), (638, 3.9)  # the corners in plan, from the top view


def bonnet_height(x, X):
    """The short bonnet between its traced centre line and the shoulder."""
    edge = through(EDGE)(X)
    reach = np.where(X < 300, 0.875 * np.clip(1 - np.clip((300 - X) / 41.5, 0, 1) ** 2.7, 0, 1) ** (1 / 2.7), through(EDGE_HALF)(X))
    f = np.clip(x / np.maximum(reach, 1e-3), 0, 1)
    return edge + (through(CENTRE)(X) - edge) * (1 - f ** 3.0)


def rings():
    """Every ring, bottom to top, with its anchors."""
    side, out, marks = SIDE, [], []
    low = dict(front=FRONT_CORNER, rear=REAR_CORNER)

    def add(pts, anchors):
        out.append(pts)
        marks.append([0.0] + [mark(side, pts, a) for a in anchors] + [1.0])

    lower = [("f", 0.62), ("X", 330), ("X", 462), ("X", 590), ("r", 0.74)]
    add(ring(side, [(254, 744.4), (266, 747.4), (280, 749.4), (361, 750), (560, 750), (640, 749.6), (660, 745.6), (668.5, 742.5)],
             [(300, .90), (320, .915), (370, .90), (555, .90), (602, .915), (638, .90)], **low), lower)
    add(ring(side, [(248.9, 740), (280, 740), (363, 740), (460, 740), (560, 739.6), (642, 738.6), (675, 734)],
             [(300, .955), (320, .965), (370, .942), (462, .940), (555, .942), (602, .965), (638, .955)], **low), lower)
    add(ring(side, [(248.4, 730), (320, 732.4), (370, 733), (460, 733), (555, 732), (602, 731), (676, 726)],
             [(300, .972), (320, .985), (370, .968), (462, .966), (555, .968), (602, .985), (638, .968)], **low), lower)
    add(ring(side, [(248.4, 715), (320, 720), (370, 721), (460, 721.4), (555, 720.6), (602, 718), (676, 714)],
             [(300, .972), (320, .985), (370, .950), (462, .944), (555, .950), (602, .985), (638, .968)], **low), lower)
    add(ring(side, [(250.2, 696), (320, 696), (370, 698), (460, 699), (555, 698), (602, 696), (672, 701)],
             [(300, .955), (320, .974), (370, .954), (462, .950), (555, .956), (602, .974), (638, .960)], **low), lower)
    add(ring(side, [(255, 676), (320, 677), (460, 678), (602, 677), (671.6, 679)],
             [(300, .915), (320, .938), (370, .946), (462, .952), (555, .956), (602, .958), (638, .950)], (300, 2.7), (638, 3.9)), lower)
    add(ring(side, EDGE, EDGE_HALF, (300, 2.7), (636, 3.8)), [("f", 0.60), ("X", 330), ("X", 462), ("X", 590), ("r", 0.72)])
    base = [(0, 292, 646.8), (.35, 294, 646.7), (.56, 297.6, 646.6), (.69, 302, 646.5), (.765, 307, 646.3), (.800, 314, 646), (.832, 332, 645.7), (.862, 364, 645.1), (.880, 400, 644.5),
            (.892, 462, 643), (.900, 560, 641.2), (.898, 620, 640.4), (.885, 645, 640.2), (.845, 657, 640.2), (.74, 662.6, 640.3), (.55, 665, 640.4), (.3, 666.2, 640.4), (0, 666.6, 640.4)]
    glass = ring3(side, base)
    n = len(glass)
    shelf = ring(side, [(272, 654), (300, 652), (320, 651.6), (363, 650.4), (462, 648.6), (562, 646.8), (637, 645.6), (668, 645.4)],
                 [(300, .84), (320, .872), (363, .900), (462, .920), (562, .926), (602, .926), (637, .918)], (300, 2.8), (637, 3.7))
    edge, uu = out[-1], np.linspace(0, 1, n)
    knots = [0, mark(side, shelf, ("X", 318)), 1]
    ae, ag = np.interp(uu, knots, [0, marks[-1][2], 1]), np.interp(uu, knots, [0, mark(side, glass, ("f", 0.79)), 1])
    half = np.stack([(np.interp(ae, uu, edge[:, k]) + np.interp(ag, uu, glass[:, k])) / 2 for k in range(3)], 1)
    w = smoothstep(330, 308, side.mid - shelf[:, 2] / S)[:, None]
    add(car.resample(shelf * (1 - w) + half * w, 900), [("f", 0.57), ("X", 316), ("X", 462), ("X", 590), ("r", 0.71)])
    add(glass, [("f", 0.54), ("f", 0.79), ("X", 462), ("X", 592), ("r", 0.70)])
    add(ring3(side, [(0, 340, 620), (.35, 341.4, 620), (.54, 343.6, 620), (.645, 346.6, 620), (.70, 351, 620), (.728, 360, 619.8), (.752, 385, 619.4), (.785, 430, 618.8), (.815, 500, 618), (.826, 580, 617.6),
                     (.822, 620, 617.6), (.80, 641, 617.6), (.74, 650, 617.6), (.60, 655, 617.7), (.35, 657.6, 617.8), (0, 658.4, 617.8)]), [("f", 0.51), ("f", 0.715), ("X", 462), ("X", 592), ("r", 0.65)])
    add(ring3(side, [(0, 382.6, 595.2), (.35, 383.6, 595), (.49, 385.2, 594.5), (.565, 388, 593.6), (.612, 394, 592.6), (.642, 406, 592), (.688, 440, 591), (.720, 500, 590.2), (.735, 560, 590),
                     (.735, 605, 591), (.714, 634, 593.4), (.65, 645.6, 596.4), (.5, 650, 598), (.3, 651.6, 598.6), (0, 652, 598.8)]), [("f", 0.46), ("f", 0.60), ("X", 468), ("X", 590), ("r", 0.60)])
    add(ring3(side, [(0, 391, 590), (.32, 392.6, 589.8), (.45, 396, 589.2), (.528, 403, 588), (.576, 418, 586.8), (.618, 460, 585), (.648, 500, 584.2), (.660, 560, 584.6), (.652, 606, 586.8),
                     (.615, 633, 589.6), (.5, 643, 591.8), (.3, 647, 592.6), (0, 648, 592.8)]), [("f", 0.42), ("f", 0.55), ("X", 472), ("X", 588), ("r", 0.56)])
    X = np.linspace(398, 640, 900)
    out.append(np.stack([np.zeros(900), side.y(through(ROOF)(X)), side.z(X)], 1))
    marks.append([0, 0.05, 0.14, 0.32, 0.76, 0.95, 1.0])
    return out, marks


ARCHES = ((320.5, 731.2), (602.3, 731.2))


def surface():
    """The skin: bonnet crown, flared arch lips, pressed roof ribs."""
    curves, marks = rings()
    s = Rings(curves, marks, creases=(1, 2, 6, 8, 10))
    k_edge, k_glass, k_roof = s.knots[6], s.knots[8], s.knots[11]

    def bonnet(P, N, u, v):
        X = SIDE.mid - P[..., 2] / S
        on = ((v >= k_edge - 1e-9) & (v <= k_glass + 1e-9))[:, None] * (u < marks[8][2])[None, :]
        near = np.clip((k_glass - v) / (k_glass - k_edge), 0, 1)[:, None] ** 0.8  # back to the cowl's own height at the glass
        want = SIDE.y(bonnet_height(P[..., 0], X)) * near + P[..., 1] * (1 - near)
        out = P.copy()
        out[..., 1] = np.where(on, want, P[..., 1])
        return out

    def dress(P, N, u, v):
        X, Y = SIDE.mid - P[..., 2] / S, SIDE.ground - P[..., 1] / S
        out = P.copy()
        facing = smoothstep(0.35, 0.8, N[..., 0])
        for cx, cy in ARCHES:
            d = np.hypot(X - cx, Y - cy) - 42.6
            out[..., 0] += facing * 0.012 * smoothstep(7.4, 5.6, d) * (Y < 742)  # the lip stands proud of the flank
        top = (v >= k_roof - 0.05)[:, None] * smoothstep(420, 436, X) * smoothstep(628, 612, X)
        for rib in (0.13, 0.30, 0.47):
            out[..., 1] += 0.008 * top * np.exp(-((P[..., 0] - rib) / 0.018) ** 2)
        return out

    s.shape(bonnet)
    s.shape(dress)
    return s


FRONT_ARCH = [(278.4, 753), (278.4, 738), *curve((278.8, 730), (281, 718), (286.6, 706.4), (295, 697.6), (307, 691.2), (320.5, 689), (334, 691), (346.4, 697.8), (355.6, 708), (361.4, 720), (363.6, 731)), (363.8, 740), (364, 753)]
REAR_ARCH = [(560.8, 753), (560.8, 738), *curve((561, 730), (563.2, 718), (568.6, 707), (577, 698), (588.6, 692), (602, 689.8), (616, 691.8), (628.4, 698.6), (637.4, 709), (642.4, 721), (643.6, 731)), (643.8, 740), (643.8, 753)]
WINDOWS = [(311, 646), (322, 638.4), (350, 619), (374, 602.4), (386.6, 593.8), (396, 592.6), (440, 591.2), (500, 590.4), (560, 590.2), (604, 591.4), (621, 593.2), *curve((625.6, 595), (628.4, 599), (630.6, 606), (633.6, 618), (636.6, 630)),
           *curve((637, 635), (634.6, 638.6), (630, 640.2), (622, 640.8)), (560, 641.4), (462, 643.2), (372, 645.2)]
PANES = [
    [(324, 641.6), (350, 624), (376, 606.6), (396.6, 596.4), (372.6, 634), (367, 642)],
    [(410, 596.4), (452.6, 595.4), (448.8, 641.2), (378, 642.4), (377, 638), (389, 621)],
    [*curve((477, 601.4), (474.4, 602.6), (474, 606)), (474, 638.6), (538, 637.8), *curve((543, 636), (546.4, 630), (548.2, 616), (548, 604), (545, 601.4))],
    [(567, 600.6), (614, 601), *curve((619, 602.4), (621.4, 607), (625, 622), (627.6, 633)), *curve((626, 636.6), (621, 637.4)), (569, 638)],
]
DOOR_LINE = curve((371.6, 640), (366.4, 649), (363.8, 660), (363.2, 680), (364, 700), (366.6, 718), (368.4, 732), (368.8, 740))
MIDDLE = [(465, 590.4), (464.4, 643), (463.6, 655), *curve((463.2, 680), (462.6, 710), (462.2, 740))]
SLIDE_BACK = [(559, 590.2), (561, 641.2), (562, 653), *curve((562, 676), (561, 690), (558.4, 706), (555, 722), (553.4, 740))]
FRONT_DOOR = [(371.6, 640), (405, 592.2), (440, 591), *MIDDLE, *DOOR_LINE[::-1]]
SLIDE_DOOR = [*MIDDLE, *SLIDE_BACK[::-1]]
V_FRONT = [(123.5, 709.6), (150, 709.3), (170, 708.2), *curve((179, 706), (186, 703), (193, 698), (200, 692), (206, 685))]
V_SIDE = [(268.6, 678.4), (274, 674), (284, 669.4), (296, 665.4), (308, 662.4), (318, 660.2), (340, 658.6), (363, 657.4), (462, 655.2), (562, 653), (600, 652.6), (640, 652)]
V_REAR = [(724, 650), (793.5, 649.4)]


def cut_details(skin):
    """Colours, lamps, glass, doors, lines: everything cut into the skin."""
    s, cut = skin.s, skin.cut
    rear = partial(skin.cut, floor=0.03, zmax=float(SIDE.z(640)))
    low, high = s.knots[8] + 0.02, s.knots[8] - 0.12
    # the two colours: one line round the body, everything under it in the lower colour
    v_line = np.vstack([skin.to_uv(VFRONT, V_FRONT, closed=False, vmax=low), skin.to_uv(VSIDE, V_SIDE, closed=False, vmax=low), skin.to_uv(VREAR, V_REAR, closed=False, vmax=low)])
    v_line[0, 0], v_line[-1, 0] = 0.0, s.length
    keep = np.maximum.accumulate(v_line[:, 0])
    v_line = v_line[v_line[:, 0] >= keep - 1e-6]
    skin.region(np.vstack([v_line, [(s.length, s.knots[1]), (0.0, s.knots[1])]]), "paint")
    skin.region(np.array([(0, s.knots[0]), (s.length, s.knots[0]), (s.length, s.knots[1]), (0, s.knots[1])]), "matte")
    for arch in (FRONT_ARCH, REAR_ARCH):
        cut(VSIDE, arch, "hole", vmax=s.knots[8] - 0.06)
    nose(skin, low)
    tail(skin, rear, low, high)
    cut(VSIDE, WINDOWS, "black", vmin=high, snap=(s.knots[8], 0.022))
    for pane in PANES:
        cut(VSIDE, pane, "glass", vmin=high)
    glass = s.knots[8] - 0.004
    cut(VFRONT, [(120, 597), (170, 597), *curve((180, 598), (184, 604), (192, 622), (200, 638)), (203.4, 647.6), (120, 648.4)], "black", vmin=glass, snap=(s.knots[8], 0.05))
    cut(VFRONT, [(120, 600.4), (172, 600.4), *curve((178.6, 602), (184, 613), (192, 630)), (196.6, 641.6), (190, 644.4), (120, 645)], "glass", vmin=glass)
    for x0, x1, y in ((630, 641, 599.8), (636, 648, 616.2), (640, 652, 632.6)):  # the three vents in the rear pillar
        cut(VSIDE, [(x0, y - 1.7), (x1 - 2, y - 1.5), (x1, y + 0.4), (x1 - 1, y + 1.7), (x0 + 2, y + 1.5)], "black", vmin=high, inset=0.012)
    cut(VSIDE, FRONT_DOOR, own="door0")
    cut(VSIDE, SLIDE_DOOR, own="door2")
    for pts in (DOOR_LINE, MIDDLE, SLIDE_BACK):
        skin.line(VSIDE, pts, 0.008)
    skin.line(VSIDE, [(372, 640), (386, 619.6), (405, 592.4)], 0.012, "gun", vmin=high)
    for x in (447, 481):  # handle cups
        t = np.linspace(0, 2 * math.pi, 20, endpoint=False)
        cut(VSIDE, np.stack([x + 10.6 * np.cos(t), 668.8 + 5.2 * np.sin(t)], 1), "paint", inset=0.018, wall="paint")
    skin.line(VSIDE, curve((309, 647.6), (301, 651.4), (294.6, 656), (291.6, 659)), 0.006, vmax=low)
    skin.line(VSIDE, curve((272, 675), (279, 675.6), (286, 679), (293, 686), (299, 693)), 0.005)
    skin.line(VSIDE, curve((641, 699), (652, 696), (658, 690), (659.6, 680), (659.6, 664)), 0.005)


def nose(skin, low):
    """The V line, the lamps with their light bar, and the lower grille."""
    front = partial(skin.cut, vmax=low, floor=0.05, zmin=float(SIDE.z(300)))
    line = partial(skin.line, vmax=low, floor=0.05)
    line(VFRONT, V_FRONT, 0.013, "black", zmin=float(SIDE.z(290)))
    front(VFRONT, [(120, 666.8), (170, 666.8), (170, 672.6), (120, 672.6)], "black")
    front(VFRONT, [(120, 669), (168.6, 669), (168.6, 670.8), (120, 670.8)], "drl")
    lamp = [(168, 669.4), (178, 666.6), (196, 663), (213, 659.8), (218, 660), (218, 668), (214, 675), (209.6, 680.6), (198, 681.6), (190, 681), (179, 675.6)]
    front(VFRONT, lamp, "black")
    flank = partial(skin.cut, vmax=low, floor=0.2, zmax=float(SIDE.z(266)))
    flank(VSIDE, [(262, 662.6), (270, 660.6), (285, 659.2), (302, 658), (316, 657.8), *curve((319.4, 658.6), (318.6, 660.6), (314, 662)), (300, 664), (286, 668), (275, 673.4), (268, 676), (262, 676)], "black")
    front(VFRONT, [(178, 670), (196, 666.4), (211, 663.4), (213.4, 665), (212, 671), (207, 676.4), (195, 677), (186, 674)], "lampdark", inset=0.012, wall="black")
    flank(VSIDE, [(264, 664), (272, 662.6), (288, 661), (302, 660.4), (292, 663.4), (280, 667.4), (270, 672.6), (264, 673)], "lampdark", inset=0.012, wall="black")
    front(VFRONT, rounded(198.4, 668.0, 205.4, 673.8, 2.6, 4), "lens", inset=0.004)
    for run in ([(174, 669.6), (196, 665), (213, 661.6)], [(174.6, 671.2), (190, 678), (207, 678.6), (212.6, 671.6), (214.6, 664)]):
        front(VFRONT, strip(np.array(run, float), 1.5), "drl")
    flank(VSIDE, strip(np.array([(266, 663), (284, 660.8), (314, 659.4)], float), 1.1), "drl")
    flank(VSIDE, strip(np.array([(265, 673.6), (274, 670), (288, 664.8), (306, 661.6)], float), 1.0), "drl")
    # the sunken field of the lower grille, its side slots and the sensor in the middle
    field = [(120, 717.4), (150, 717), (180, 715.2), (200, 712.8), *curve((211, 711.6), (217, 713.4), (220.4, 720), (221, 732), (218.4, 743), (212, 749.4), (198, 753.6)), (170, 756.2), (120, 757.4)]
    front(VFRONT, field, "paint", inset=0.016, wall="paint")
    front(VFRONT, rounded(215.4, 716.4, 219.2, 743.4, 1.8, 3), "black", inset=0.034, wall="black")
    front(VFRONT, [(120, 741.2), (131, 741.6), (136.6, 746.6), (135.6, 752), (131, 754.8), (120, 755)], "black", inset=0.010, wall="black")


def tail(skin, rear, low, high):
    """Rear glass, light bar and lamps, reflectors and the tailgate's lines."""
    flank = partial(skin.cut, vmax=low, floor=0.2, zmin=float(SIDE.z(668)))
    skin.line(VSIDE, [(562, 654), (600, 653.6), (640, 653)], 0.022, "black", vmax=low)
    flank(VSIDE, [(635, 651.8), (650, 651), (672, 650.6), (674, 663.4), (649, 663.8), (645, 661.6)], "black")
    flank(VSIDE, [(643, 654.6), (674, 654.4), (674, 656.4), (645, 656.2)], "red")
    flank(VSIDE, [(655, 657.4), (674, 657.4), (674, 660.6), (660, 660.4)], "red")
    lamp = [(797, 643.6), (698, 643.6), (696, 657), (726, 657), (733, 655.4), (742, 650.6), (797, 650.6)]
    rear(VREAR, lamp, "black", vmax=low)
    rear(VREAR, [(698, 646.2), (741, 646.6), (738, 649.2), (698, 649.2)], "red", vmax=low)
    rear(VREAR, [(698, 650.4), (712, 650.4), (712, 654.2), (698, 654.2)], "red", vmax=low)
    rear(VREAR, [(716, 652.4), (729, 652.4), (726, 654.6), (716, 654.6)], "lens", vmax=low)
    rear(VREAR, [(797, 646.8), (744, 646.8), (744, 648.2), (797, 648.2)], "darkred", vmax=low)
    rear(VREAR, [(797, 584), (735, 585.6), *curve((728, 587), (723.6, 591.6), (720.6, 603), (716, 625)), (714.8, 632.4), (797, 632.6)], "black", vmin=high)
    rear(VREAR, [(797, 594.6), (737, 595), *curve((731, 596.6), (727, 604), (721.6, 624)), (720.4, 629.6), (797, 629.8)], "glass", vmin=high)
    rear(VREAR, rounded(702.8, 725.4, 714.4, 733, 1.4, 3), "red", vmax=low, inset=0.004, wall="black")
    gate = [(714.4, 657), (713.6, 680), (713.6, 700), *curve((714.4, 708), (718, 714), (725, 717.8), (736, 719.2)), (797, 719.6)]
    skin.line(VREAR, gate, 0.009, vmax=low, floor=0.05)
    skin.line(VREAR, [(715, 633), (714.4, 643.6)], 0.007, floor=0.05)
    skin.line(VREAR, [(797, 699.2), (740, 698.8), (714, 697.6), (702, 697.6)], 0.004, vmax=low, floor=0.05)


def spoiler():
    """The roof spoiler over the rear glass, with its brake light."""
    rows = []
    for x, back, drop in ((0, 0, 0), (0.25, -0.2, 0.2), (0.45, -1.0, 0.7), (0.58, -2.6, 1.6), (0.66, -6, 3.2), (0.70, -11, 5.2)):
        rows.append([(x, 634 + back * 0.3, 587.4 + drop), (x, 645 + back, 589 + drop), (x, 654 + back, 592.4 + drop), (x, 657 + back, 595 + drop), (x, 655.4 + back, 597 + drop * 0.9), (x, 650 + back * 0.8, 598.2 + drop * 0.3), (x, 644 + back * 0.6, 597 + drop * 0.2)])
    verts = [(x, *SIDE.at(X, Y)) for row in rows for x, X, Y in row]
    half = outward(faceted(verts, grid_faces(len(rows), 7) + [tuple(range(35, 42))], "paint2", "body", 45))
    out = Mesh().join(half).join(half.mirrored())
    y0, z0 = SIDE.at(655.6, 597.2)
    return out.join(box(0, y0, z0, 0.42, 0.022, 0.02, "red", "body", 0.004))


def wheel(own):
    """A bright disc under a black six-armed cover, with a ringed cap."""
    R, rim, width = 35.5 * S, 27.6 * S, 0.235
    out = car.tyre(R, width, rim, own)
    out.join(car.rim_barrel(rim, width, own, mat="silver"))
    face = width / 2 * 0.86
    out.join(car.flat_ring(0.10, rim - 0.006, face - 0.012, "silver", own))
    # the cover: six windows between its arms, square at the rim
    cover = []
    for k in range(6):
        a = math.pi * k / 3
        for r, w in ((0.268, -0.092), (0.187, -0.055), (0.187, 0.055), (0.268, 0.092)):
            cover.append((r * math.cos(a) - w * math.sin(a), r * math.sin(a) + w * math.cos(a)))
    out.join(car.spin(car.plate(cover, face + 0.004, 0.022, "black", own, 0.004), math.pi / 6))
    out.join(lathe([(0.0001, face + 0.016), (0.05, face + 0.015), (0.10, face + 0.010), (0.168, face + 0.003)], "black", own, 30))
    out.join(lathe([(0.052, face + 0.013), (0.054, face + 0.020), (0.061, face + 0.020), (0.063, face + 0.012)], "silver", own, 26))
    for run in ([(0.044, -0.022), (0.004, 0.0), (0.044, 0.022)], [(0.026, -0.046), (-0.040, -0.020), (-0.004, 0.0), (-0.040, 0.020), (0.026, 0.046)]):
        for a, b in zip(run, run[1:]):
            out.join(car.plate(strip(np.array([a, b], float), 0.009), face + 0.020, 0.006, "silver", own, 0))
    return out


def wheels():
    """Four wheels at the traced hubs."""
    out = Mesh()
    for name, X in (("wheelF", ARCHES[0][0]), ("wheelR", ARCHES[1][0])):
        w = wheel(name + "L").moved(move(x=HALF - 0.135, y=35.5 * S, z=float(SIDE.z(X))))
        out.join(w).join(w.mirrored(lambda n: n[:-1] + "R"))
    return out


def black_only(mesh):
    """The mirror's painted cap in the sheet's gloss black."""
    p, n, u, m, o = mesh.arrays()
    return Mesh().add(p, n, np.where(m == "paint", "black", np.where(m == "black", "matte", m)), o, u)


def mirror():
    """The black door mirror on its foot."""
    foot = [(0.85, SIDE.at(377, 643)), (0.89, SIDE.at(380, 641)), (0.95, SIDE.at(385, 638.6))]
    return black_only(car.mirror(0.885, 0.195, SIDE.at(389, 637), (0.115, 0.055), (0.115, 0.085), foot))


def handles(skin):
    """Painted bar handles across their cups, front door and sliding door."""
    out = Mesh()
    for X, own in ((447, "door0"), (481, "door2")):
        x, y, z = skin.spot(VSIDE, [(X, 668.8)])[0][0]
        bar = [(x - 0.012, y, z - 0.112), (x + 0.010, y, z - 0.085), (x + 0.014, y, z), (x + 0.010, y, z + 0.085), (x - 0.012, y, z + 0.112)]
        out.join(tube(bar, 0.015, "paint", own, 8, smooth=14))
    return out


def inside_parts(drive=-1):
    """Cabin: flat floor, dash with its screen, three rows of seats, the wheel."""
    out = Mesh()
    z = lambda X: float(SIDE.z(X))
    out.join(box(0, FLOOR - 0.02, z(500), 1.60, 0.04, 2.9, "trim", "inside"))
    dash = extrude([(z(300), 1.27), (z(340), 1.285), (z(374), 1.25), (z(379), 1.12), (z(372), 0.98), (z(370), FLOOR), (z(362), FLOOR), (z(360), 0.95), (z(300), 1.0)], 1.60, "trim", "inside", 0.02)
    out.join(dash.moved(move(ry=-math.pi / 2)))
    out.join(box(0, 1.20, z(381), 0.34, 0.19, 0.015, "black", "inside", 0.006))
    out.join(car.seat(-HIP[0] * drive, HIP[1] - 0.10, HIP[2], wide=0.54, back=0.60, lean=0.32, depth=0.40, floor=FLOOR))
    out.join(car.cockpit(HIP, drive, 0.32, 18, 0.18, (1.10, z(376)), wide=0.54, back=0.60, floor=FLOOR))
    for x in (0.42, -0.42):
        out.join(car.seat(x, 0.84, z(516), wide=0.60, back=0.66, lean=0.30, floor=FLOOR))
        out.join(car.seat(x, 0.86, z(604), wide=0.62, back=0.60, floor=FLOOR))
    return out.join(car.cabin_mirror((1.745, 0.93), (1.80, 0.985), 0.25, 0.066, drive))


def row(view, py):
    """The height in metres of a row of a view."""
    return float(view.plane([(view.cx, py)])[0, 1])


def trim_parts():
    """Plates' backs, underbody, wipers."""
    out = Mesh()
    z = lambda X: float(SIDE.z(X))
    out.join(box(0, (row(VFRONT, 721.4) + row(VFRONT, 733.2)) / 2, z(249.6), 60 * VFRONT.scale, row(VFRONT, 721.4) - row(VFRONT, 733.2) + 0.01, 0.03, "black", "body", 0.006))
    out.join(box(0, (row(VREAR, 701.6) + row(VREAR, 710.6)) / 2, z(673.4), 0.54, row(VREAR, 701.6) - row(VREAR, 710.6) + 0.02, 0.02, "black", "body", 0.006))
    out.join(box(0, 0.27, z(462), 1.72, 0.05, (560 - 366) * S, "matte", "body"))
    for X, _ in ARCHES:
        out.join(box(0, 0.30, z(X), 1.24, 0.03, 90 * S, "matte", "body"))
    out.join(tube([(0.70, 1.312, z(303)), (0.3, 1.345, z(299)), (-0.05, 1.35, z(298.6))], 0.009, "matte", "body", 6))
    out.join(tube([(0.02, row(VREAR, 628), z(664.6)), (-0.32, row(VREAR, 628.4), z(663.8))], 0.008, "matte", "body", 6))
    return out


def roundel(skin, view, py, r, turn):
    """The round badge: a raised black disc with its picture, leaning with the panel behind it."""
    p, n = skin.spot(view, [(view.cx + 0.6 * (1 if turn > 0 else -1), py)])
    lean = math.atan2(n[0][1], abs(n[0][2]))
    disc = outward(lathe([(0.0001, 0.018), (r * 0.94, 0.018), (r, 0.012), (r, -0.03)], "black", "body", 30, axis="z"))
    out = disc.join(car.flat_sign(0, r * 0.95, -r * 0.95, r * 0.95, 0.0192, 1, BOX["roundel"]))
    if turn < 0:
        out = out.moved(move(ry=math.pi))
    return out.moved(move(0, p[0][1], p[0][2], rx=-lean * turn))


def badges(skin):
    """The round marks, the plates, the tailgate name and the grille's openings."""
    z = lambda X: float(SIDE.z(X))
    out = Mesh().join(roundel(skin, VFRONT, 676, 0.125, 1)).join(roundel(skin, VREAR, 666.4, 0.112, -1))
    out.join(car.flat_sign(0, 29 * VFRONT.scale, row(VFRONT, 732.8), row(VFRONT, 721.8), z(249.6) + 0.0158, 1, BOX["buzzplate"]))
    out.join(car.flat_sign(0, 0.26, row(VREAR, 710.4), row(VREAR, 701.8), z(673.4) - 0.0108, -1, BOX["buzzplate"]))
    out.join(skin.patch(VFRONT, 33.6, 717, 213.4, 756, -0.011, "decal", "badge", BOX["honeycomb"], nx=24, ny=4, vmax=skin.s.knots[8] + 0.02))
    # seen from behind, left on the picture is the van's left: the name reads from left to right as it stands
    return out.join(skin.patch(VREAR, 779, 683, 808, 690, 0.003, "decal", "badge", BOX["buzz"], nx=5))


def lowered(lining):
    """The roof's lining hung clear of the skin along its middle line, where the shell has no side to step in from."""
    p, n, u, m, o = lining.arrays()
    p = p.copy()
    p[..., 1] -= 0.025 * ((np.abs(p[..., 0]) < 2e-3) & (p[..., 1] > 1.8))
    return Mesh().add(p, n, m, o, u)


def build(step=0.05, edge=0.032, drive=-1):
    """The whole van as one Mesh; the rear side doors (door2, door3) slide."""
    skin = Skin(surface(), step, edge)
    cut_details(skin)
    half = skin.build("paint2", "body")
    for door in ("door0", "door2"):
        half.join(skin.shell(door, 0.05, "trim", keep=("glass", "black")))
    cabin = lambda c: (c[:, 1] > SIDE.y(690)) & (c[:, 2] < SIDE.z(364)) & (c[:, 2] > SIDE.z(660)) | (c[:, 1] > SIDE.y(632))
    half.join(lowered(skin.shell("body", 0.025, "trim", keep=("glass",), where=cabin)))
    for arch in (FRONT_ARCH, REAR_ARCH):
        half.join(skin.tunnel(VSIDE, [(X, min(Y, 749)) for X, Y in arch], 0.62))
    half.join(mirror()).join(handles(skin))
    swap = {"door0": "door1", "door2": "door3"}
    out = Mesh().join(half).join(half.mirrored(lambda n: swap.get(n, n))).join(badges(skin)).join(spoiler())
    return out.join(trim_parts()).join(inside_parts(drive)).join(wheels())
