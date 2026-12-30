"""mobot: the blue MOBOT folding e-bike (sheet D), traced part by part (PLAY-046).

Points are written in the sheet's own px of the side view, which faces right and so shows the
bike's RIGHT side: chain, chain ring and derailleur are on the right (-x); brake discs, calipers
and side stand are on the left (+x). One uniform scale (S) is used along and up: official length
and height ask for 0.0036 m per px, the official 20 inch tyre for 0.0039.
"""

import json
import math
import os

import numpy as np

import vkit
from parts import bar, disc, ellipse, loft, sticker
from vkit import Mesh, View, box, lathe, move, outward, spline, tube

NAME = "mobot"
HERE = os.path.dirname(os.path.abspath(__file__))
ATLAS = os.path.join(HERE, "atlas.png")
with open(os.path.join(HERE, "atlas.json"), encoding="utf-8") as boxes:
    BOX = json.load(boxes)

S = 0.0037  # metres per px of the side view
MID, GROUND = 447.0, 334.0  # sheet px: midway between the wheels, and the floor
FS = 0.0032  # metres per px across, in the front and rear views (600 mm over the bars)


def ys(Y):
    """Side view row to metres above the ground."""
    return (GROUND - np.asarray(Y, float)) * S


def zs(X):
    """Side view column to metres forward of mid-wheelbase."""
    return (np.asarray(X, float) - MID) * S


def p3(X, Y, x=0.0):
    """One point from the side view, x metres left of the centre line."""
    return np.array([float(x), float(ys(Y)), float(zs(X))])


# ------------------------------------------------------------------ the numbers others need
WHEEL_R = 65.5 * S  # outer radius of the tyres
HUB_F = (0.0, WHEEL_R, float(zs(585.3)))  # front axle middle
HUB_R = (0.0, WHEEL_R, float(zs(308.7)))  # rear axle middle
HEAD = ((0.0, float(ys(182)), float(zs(554.5))), 15.0)  # a point on the steering axis, rake in degrees
BB = (float(ys(264)), float(zs(430)))  # bottom bracket y, z
CRANK = (0.185, 0.135)  # crank length, pedal middle |x|
GRIP = (0.252, float(ys(33.5)), float(zs(528.5)))  # middle of the left grip
SADDLE = (float(ys(79)), float(zs(362)))  # sitting spot: top y, z
HIP = (0.0, SADDLE[0] + 0.085, SADDLE[1])  # the rider's hip joints

COLOURS = {"paint": (0.004, 0.095, 0.371), "amber": (0.93, 0.262, 0.006)}
CAMS = {
    "q34": ((-1.75, 1.25, 2.05), (0, 0.56, 0.02), 62), "l34": ((1.75, 1.25, 2.05), (0, 0.56, 0.02), 62),
    "r34": ((-1.7, 1.3, -2.1), (0, 0.56, -0.02), 62), "right": ((-3.4, 0.62, 0.0), (0, 0.58, 0), 75),
    "crank": ((-0.95, 0.62, 0.35), (-0.05, 0.27, -0.1), 70), "hub": ((0.9, 0.55, 1.15), (0, 0.27, 0.48), 70),
    "bars": ((-0.75, 1.55, -0.35), (0, 1.07, 0.3), 60), "rack": ((-0.8, 1.0, -1.35), (0, 0.55, -0.52), 70),
}
SPAN = 1.75
FLIP = 414  # the side view faces right: its px are mirrored for the outline check

VSIDE = View("side", FLIP - MID + 2 * 240, GROUND, S)
# rows of the front and rear views against the same features in the side view
FRONT_Y = ([60, 72, 77, 88, 154, 175, 198, 248, 330], [float(ys(v)) for v in (10, 24, 33.5, 42, 155, 170, 202, 266, 334)])
REAR_Y = ([60, 100, 146, 162, 185, 249, 330], [float(ys(v)) for v in (76, 113, 166, 171, 188, 266, 334)])
VFRONT = View("front", 130.0, 330, FS, FRONT_Y)
VREAR = View("rear", 719.2, 330, FS, REAR_Y)

BEAM_W = 0.028  # half width of the main beam
CHAIN_X = -0.052  # the chain line, on the right
RING_R = 0.098  # pitch radius of the chain ring
COG = (0.038, 0.046)  # pitch radius of the sprocket in use, of the largest one
RIM_R = 0.204  # bead seat of the 20 inch rim


def both(mesh):
    """A left piece and its mirror image."""
    return mesh.join(mesh.mirrored())


def tb(points, radius, mat, own="body", sides=8, smooth=0, squash=1.0):
    """A tube through (X, Y, x) points of the side view."""
    return tube([p3(*q) for q in points], radius, mat, own, sides, True, smooth, squash)


def rod(a, b, radius, mat, own="body", sides=12):
    """A straight round bar between two points in metres."""
    return tube([a, b], radius, mat, own, sides)


def collar(a, b, radius, mat, own="body", sides=16, chamfer=0.003):
    """A short thick ring with rounded edges from a to b."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    path = [a, a + d * chamfer, b - d * chamfer, b]
    return tube(path, [radius - chamfer, radius, radius, radius - chamfer], mat, own, sides)


def cross(X, Y, half, radius, mat, own="body", sides=12):
    """A round bar across the bike."""
    return rod(p3(X, Y, -half), p3(X, Y, half), radius, mat, own, sides)


def knob(at, radius, deep, mat, own="body", side=1, sides=10):
    """A domed bolt head on a side face, pointing left (side 1) or right (-1)."""
    prof = [(0.0001, deep), (radius * 0.6, deep * 0.9), (radius, deep * 0.45), (radius, 0.0)]
    head = outward(lathe(prof + [(0.0001, 0.0)], mat, own, sides))
    return head.moved(move(ry=0 if side > 0 else math.pi)).moved(move(*at))


def helix(path, coil, wire, turns, mat, own="body"):
    """A coiled cable: a spring wound round a smooth path."""
    n = turns * 9
    line = spline(np.asarray(path, float), n)
    tan = np.gradient(line, axis=0)
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    side = np.cross(tan, (1.0, 0, 0))
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    up = np.cross(tan, side)
    t = np.linspace(0, 2 * math.pi * turns, n)[:, None]
    return tube(line + coil * (np.cos(t) * side + np.sin(t) * up), wire, mat, own, 5)


def sweep(points, halves, mat, own="body", power=4.5, sides=18, samples=28):
    """A closed rounded-box section swept along a side view path; halves are (width, height)."""
    pts = np.array([p3(X, Y) for X, Y in points])
    line = spline(pts, samples) if len(pts) > 2 else np.array([pts[0] + (pts[1] - pts[0]) * t for t in np.linspace(0, 1, 6)])
    at = np.linspace(0, 1, len(line))
    wide = np.interp(at, np.linspace(0, 1, len(halves)), [h[0] for h in halves])
    high = np.interp(at, np.linspace(0, 1, len(halves)), [h[1] for h in halves])
    tan = np.gradient(line, axis=0)
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    unit = ellipse(sides, power)
    rows = []
    for q, d, w, h in zip(line, tan, wide, high):
        up = np.cross(d, (1.0, 0, 0))
        up /= np.linalg.norm(up)
        rows.append([q + np.array([1.0, 0, 0]) * a * w + up * b * h for a, b in unit])
    return loft(rows, mat, own, 40)


# ------------------------------------------------------------------ frame
def stay_row(X):
    """The row of the rear stays at a column of the side view."""
    return 268.5 + (X - 308.7) * (194 - 268.5) / (379 - 308.7)


def beam():
    """The thick folding main beam and its bend down to where the rear stays leave it."""
    out = sweep([(551, 182.5), (452, 182.5)], [(BEAM_W, 0.038)], "paint")
    rear = [(453, 182.5), (420, 182.8), (403, 183), (391, 186), (381, 193), (372, 202), (366, 209)]
    out.join(sweep(rear, [(BEAM_W, 0.038), (BEAM_W, 0.039), (BEAM_W, 0.041), (0.030, 0.037), (0.027, 0.031)], "paint"))
    for X, Y, deep in ((535, 181, 0.0045), (530, 190.5, 0.002)):  # key lock and battery catch
        out.join(knob(p3(X, Y, -BEAM_W + 0.001), 0.011 if Y < 185 else 0.005, deep, "gun", side=-1))
        out.join(knob(p3(X, Y, BEAM_W - 0.001), 0.008 if Y < 185 else 0.004, deep, "matte"))
    out.join(box(*p3(535, 181, -BEAM_W - 0.0042), 0.002, 0.010, 0.0022, "silver"))
    return out


def head_tube():
    """The head tube with its two cups."""
    top, low = p3(550.6, 166), p3(560.2, 197)
    d = (low - top) / np.linalg.norm(low - top)
    out = collar(top, low, 0.031, "paint", sides=20)
    out.join(collar(top - d * 0.009, top + d * 0.003, 0.0325, "black"))
    out.join(collar(low - d * 0.003, low + d * 0.012, 0.032, "black"))
    return out


def seat_tube():
    """Seat tube, its clamp and lever, the curved down tube and the bottom bracket shell."""
    out = tb([(412.5, 268, 0), (407, 244, 0), (399, 210, 0), (392, 172, 0)], 0.027, "paint", sides=16)
    out.join(tb([(411, 262, 0), (430, 264, 0)], 0.029, "paint", sides=14))  # the lug to the bottom bracket
    out.join(collar(p3(393, 177), p3(391.6, 170), 0.0285, "paint"))
    out.join(collar(p3(392.4, 170.6), p3(390.4, 163), 0.033, "matte"))
    out.join(box(*p3(399.4, 165.2, 0.0), 0.022, 0.018, 0.022, "matte", "body", 0.004))
    out.join(tb([(400, 165, -0.004), (404, 162.5, -0.026), (403, 166, -0.040)], 0.0055, "black", sides=8, smooth=10))
    curve = [(452, 186, 0), (437, 191, 0), (422.5, 201, 0), (417, 214, 0), (417, 228, 0), (423, 248, 0), (430, 262, 0)]
    out.join(tb(curve, 0.019, "paint", sides=14, smooth=20))
    out.join(tb([(399.6, 213, 0), (417, 215, 0)], 0.008, "paint", sides=10))  # the small brace
    out.join(cross(430, 264, 0.045, 0.031, "paint", sides=20))
    out.join(cross(430, 264, 0.049, 0.022, "matte", sides=20))
    out.join(cross(430, 264, 0.074, 0.010, "gun"))
    return out


def stays():
    """Seat stays, chain stays, dropouts and the two bridges."""
    out = Mesh()
    upper = [(381, 190, 0.012), (370, stay_row(370) + 2, 0.038), (356, stay_row(356), 0.058), (335, stay_row(335), 0.066), (308.7, 268.5, 0.072)]
    out.join(tb(upper, [0.023, 0.022, 0.020, 0.018, 0.015], "paint", sides=14, smooth=16))
    lower = [(427, 263, 0.024), (399, 265, 0.026), (372, 266.5, 0.058), (340, 267, 0.068), (308.7, 268, 0.072)]
    out.join(tb(lower, [0.019, 0.018, 0.017, 0.015, 0.0135], "paint", sides=14, smooth=16))
    out.join(box(*p3(309.5, 267.6, 0.0725), 0.009, 0.040, 0.052, "paint", "body", 0.003))
    out = both(out)
    out.join(cross(356, stay_row(356), 0.058, 0.009, "paint"))  # the two bridges carry the rear mudguard
    out.join(cross(392, 265.5, 0.036, 0.009, "paint"))
    out.join(knob(p3(355, 217, -0.074), 0.007, 0.004, "steel", side=-1))
    for side in (1, -1):
        out.join(knob(p3(308.7, 268.5, side * 0.076), 0.011, 0.012, "silver" if side < 0 else "gun", side=side))
    return out


def hinge():
    """The folding joint: two flanges, the knuckle, and the latch lever with its safety button."""
    out = Mesh()
    for a, b in ((443, 447.4), (448.2, 452.6)):
        out.join(sweep([(a, 182.5), (b, 182.5)], [(BEAM_W + 0.005, 0.043)], "paint", sides=20))
    out.join(sweep([(447, 182.5), (448.6, 182.5)], [(BEAM_W + 0.001, 0.038)], "gap"))
    out.join(rod(p3(447.8, 170.5, 0.033), p3(447.8, 194.5, 0.033), 0.008, "paint"))
    for Y in (170.5, 194.5):
        out.join(rod(p3(447.8, Y - 1, 0.033), p3(447.8, Y + 1, 0.033), 0.0095, "matte"))
    out.join(sweep([(444, 183), (463, 183)], [(0.006, 0.010)], "matte").moved(move(x=-BEAM_W - 0.008)))
    out.join(box(*p3(451, 183, -BEAM_W - 0.015), 0.006, 0.010, 0.020, "black", "body", 0.002))
    out.join(box(*p3(449, 183, -BEAM_W - 0.004), 0.010, 0.030, 0.028, "black", "body", 0.003))
    out.join(knob(p3(454, 182, -BEAM_W - 0.0145), 0.0045, 0.0035, "silver", side=-1))
    return out


def lettering():
    """MOBOT on both sides of the beam, reading left to right from either side."""
    quad = [(467.5, 176.3), (526.0, 176.3), (526.0, 188.3), (467.5, 188.3)]

    def place(X, Y, x):
        """Side view px and a distance from the centre line."""
        return np.stack(np.broadcast_arrays(np.asarray(x, float), ys(Y), zs(X)), -1)

    out = Mesh()
    for side in (1, -1):
        out.join(sticker(place, lambda q: np.full(len(q), BEAM_W), quad, BOX["mobot"], side, 0.0007, "body", nx=10, ny=2))
    return out


# ------------------------------------------------------------------ saddle, post, lamps
def saddle():
    """The wide sprung-look saddle with a raised back and a slim nose."""
    cuts = [(329.4, 81, 89, 0.030), (331, 79, 92, 0.066), (336, 76, 95.5, 0.096), (343, 75.4, 99, 0.107), (351, 76.4, 101, 0.102),
            (361, 78.6, 100, 0.080), (371, 79.8, 96.6, 0.053), (382, 80, 94.6, 0.040), (394, 80.4, 93, 0.034), (404, 81.6, 92, 0.029),
            (410.5, 83, 90, 0.021), (413, 85, 88, 0.008)]
    unit = ellipse(22, 2.7)
    rows = []
    for X, top, low, half in cuts:
        mid, up = (ys(top) + ys(low)) / 2, (ys(top) - ys(low)) / 2
        rows.append([(a * half, mid + up * b * (1 if b > 0 else 0.85) - 0.006 * max(0, b) * max(0, 1 - 9 * a * a) * (X < 366), float(zs(X))) for a, b in unit])
    out = loft(rows, "seat", crease=50)
    seam = [(334, 87.5, 0.084), (346, 88.6, 0.103), (361, 89.4, 0.078), (374, 88, 0.049), (394, 87.6, 0.033), (408, 87, 0.025)]
    out.join(both(tb(seam, 0.0028, "black", sides=5, smooth=14)))
    wire = [(396, 91, 0.014), (387, 98, 0.026), (374, 101.5, 0.030), (362, 101.5, 0.034), (350, 103, 0.046), (340, 99, 0.064), (338, 93, 0.072)]
    out.join(both(tb(wire, 0.0048, "gun", sides=8, smooth=14)))
    out.join(sweep([(338, 96), (349, 101), (362, 99)], [(0.050, 0.011), (0.038, 0.010), (0.022, 0.008)], "matte", power=2.4))
    out.join(box(*p3(373, 101.5), 0.072, 0.022, 0.050, "matte", "body", 0.006))
    out.join(box(*p3(372.5, 97.5), 0.040, 0.024, 0.044, "black", "body", 0.005))
    for side in (1, -1):
        out.join(knob(p3(373, 101.5, side * 0.035), 0.008, 0.006, "gun", side=side))
    return out


def seat_post():
    """The black post from the clamp to the saddle, with the lamp and its coiled lead."""
    out = tb([(391.6, 169, 0), (374, 101.5, 0)], 0.0245, "black", sides=18)
    out.join(collar(p3(378.6, 118), p3(376, 108), 0.027, "matte"))
    out.join(box(*p3(367.6, 114.5), 0.030, 0.026, 0.048, "matte", "body", 0.005))
    out.join(sweep([(359.4, 107.4), (361.6, 120.4)], [(0.027, 0.012)], "matte", power=3))
    out.join(sweep([(356.6, 109), (358.6, 119)], [(0.017, 0.0075)], "red", power=3))
    lead = [p3(362.4, 119, -0.006), p3(365, 126, -0.008), p3(363.5, 137, -0.008), p3(367.5, 147, -0.008)]
    out.join(tube(lead, 0.0032, "matte", "body", 6, smooth=12))
    coil = [p3(367.5, 147, -0.008), p3(368.6, 158, -0.010), p3(372.5, 169, -0.014)]
    out.join(helix(coil, 0.0085, 0.0028, 9, "matte"))
    out.join(tube([coil[-1], p3(377, 175, -0.018), p3(382, 184, -0.020)], 0.0032, "matte", "body", 6, smooth=10))
    return out


# ------------------------------------------------------------------ rack and mudguards
def rack():
    """The black tube rack: two rails bent down to the stays, two struts a side and cross slats."""
    out = Mesh()
    rail = [(268, 174, 0.066), (272, 172.8, 0.080), (310, 172.6, 0.080), (339, 172.8, 0.080), (349, 175.5, 0.080), (357, 182, 0.078), (363.5, 190, 0.074), (368, stay_row(368), 0.064)]
    out.join(tb(rail, 0.0095, "black", sides=12, smooth=18))
    out.join(tb([(272, 178.6, 0.079), (300, 178.6, 0.080), (342, 179, 0.080), (352, 183, 0.078),
            (355, 191, 0.076), (350, 200, 0.072), (346, stay_row(346), 0.066)], 0.0065, "black", sides=10, smooth=20))
    out.join(tb([(277, 175.5, 0.080), (287, 186, 0.080), (318, 214, 0.080), (325, 219.5, 0.078), (336, stay_row(336), 0.066)], 0.0082, "black", sides=12, smooth=20))
    out.join(tb([(312, 175, 0.080), (320, 184, 0.080), (346, 206, 0.078), (355, stay_row(355), 0.060)], 0.0082, "black", sides=12, smooth=16))
    for X, Y in ((336, stay_row(336)), (355, stay_row(355)), (367, stay_row(367))):
        out.join(rod(p3(X, Y, 0.072), p3(X, Y, 0.056), 0.008, "gun", sides=10))
    out = both(out)
    out.join(tb([(268, 174, -0.067), (266.6, 174, -0.040), (266.6, 174, 0.040), (268, 174, 0.067)], 0.0095, "black", sides=10, smooth=14))
    for X in (282, 314, 342):
        out.join(cross(X, 173.4, 0.080, 0.0068, "black", sides=12))
    out.join(both(tb([(268, 173.6, 0.030), (349, 174.0, 0.030)], 0.0062, "black", sides=10)))
    return out.join(tail_lamp())


def tail_lamp():
    """The wide red reflector lamp on its bracket under the back of the rack."""
    out = cross(290, 186.5, 0.080, 0.0055, "black", sides=10)
    out.join(tb([(290, 186.5, 0), (289, 189, 0)], 0.009, "matte", sides=10))
    out.join(box(*p3(288.4, 188.4), 0.104, 0.044, 0.022, "matte", "body", 0.006))
    out.join(box(*p3(284.8, 188.4), 0.094, 0.036, 0.012, "red", "body", 0.005))
    for x in (-0.024, 0.0, 0.024):
        out.join(box(*p3(283.1, 188.4, x), 0.0022, 0.031, 0.002, "darkred"))
    return out


def mudguard(hub, start, stop, own, ends=0.0165):
    """A black blade round a wheel; angles in degrees from the top, positive towards the front.

    The blade stands 16.5 mm off the tyre and closes to `ends` at its stop."""
    rows = []
    for k in np.linspace(0, 1, 40):
        a = math.radians(start + (stop - start) * k)
        half = float(np.interp(k, [0, 0.06, 0.2, 0.8, 0.94, 1], [0.012, 0.026, 0.033, 0.033, 0.028, 0.014]))
        r = WHEEL_R + float(np.interp(k, [0, 0.45, 0.62, 1], [0.0165, 0.0165, min(0.0165, ends + 0.004), ends]))
        ring = [np.array([half * x, (r - drop) * math.cos(a), (r - drop) * math.sin(a)]) for x, drop in ((-1, 0.016), (-0.9, 0.006), (-0.6, 0.001), (0, 0), (0.6, 0.001), (0.9, 0.006), (1, 0.016))]
        inner = [q * (0.88, 1 - 0.0035 / r, 1 - 0.0035 / r) for q in ring[::-1]]
        rows.append([q + hub for q in ring + inner])
    return loft(rows, "black", own, crease=40)


def on_guard(hub, angle, lift=0.0, x=0.0):
    """A point of a mudguard's crest."""
    a, r = math.radians(angle), WHEEL_R + 0.0165 + lift
    return np.array([x, hub[1] + r * math.cos(a), hub[2] + r * math.sin(a)])


def rear_guard():
    """The rear mudguard with its mounts and thin stays."""
    hub = np.array(HUB_R)
    out = mudguard(hub, -12, 98, "body")
    out.join(rod(on_guard(hub, 36, -0.002), p3(356, stay_row(356)), 0.008, "matte"))
    out.join(rod(on_guard(hub, 88, -0.002), p3(392, 265.5), 0.007, "matte"))
    for side in (1, -1):
        out.join(tube([on_guard(hub, 2, -0.008, side * 0.030), p3(322, 232, side * 0.052), p3(309, 266, side * 0.070)], 0.0035, "matte", "body", 8))
    return out


# ------------------------------------------------------------------ drive train
def wrap_path():
    """The chain's closed path in (y, z): round the chain ring, the sprocket and both jockey wheels."""
    ring = (BB[0], BB[1], RING_R)
    cog = (HUB_R[1], HUB_R[2], COG[0])
    upper = (float(ys(288.5)), float(zs(309)), 0.021)
    lower = (float(ys(303)), float(zs(304)), 0.021)

    def arc(c, a0, a1):
        """Points on a circle, angles in degrees from the front, anticlockwise seen from the right."""
        a = np.radians(np.linspace(a0, a1, max(3, int(abs(a1 - a0) / 9))))
        return np.stack([c[0] + c[2] * np.sin(a), c[1] + c[2] * np.cos(a)], 1)

    runs = [arc(ring, -92, 98), arc(cog, 92, 252), arc(upper, 70, -55), arc(lower, 120, 272)]
    path = np.vstack(runs)
    return np.vstack([path, path[:1]])


def chain():
    """The chain, link by link."""
    path = wrap_path()
    length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    count = int(length[-1] / 0.0127)
    if vkit.FINE < 1:
        count //= 3
    s = np.linspace(0, length[-1], count + 1)
    pts = np.stack([np.full(count + 1, CHAIN_X), np.interp(s, length, path[:, 0]), np.interp(s, length, path[:, 1])], 1)
    out = Mesh()
    for k in range(count):
        a, b = pts[k], pts[k + 1]
        stretch = (b - a) * 0.12
        out.join(bar(a - stretch, b + stretch, 0.008 if k % 2 else 0.0055, 0.0085, "steel" if k % 2 else "gun"))
        if k % 2:
            roller = outward(lathe([(0.0001, -0.0055), (0.0032, -0.0055), (0.0032, 0.0055), (0.0001, 0.0055)], "silver", "body", 6))
            out.join(roller.moved(move(*a)))
    return out


def derailleur():
    """The rear derailleur: hanger, parallelogram body, cage and two jockey wheels."""
    out = tb([(309, 268.5, -0.072), (306, 278, -0.074), (312, 281, -0.070)], 0.008, "matte", sides=10)
    out.join(tb([(311, 280, -0.072), (320, 283, -0.074), (316, 290, -0.068)], [0.012, 0.014, 0.010], "black", sides=12, smooth=12))
    out.join(tb([(316, 288, -0.066), (309, 288.5, -0.066)], 0.007, "gun", sides=10))
    for Y, X in ((288.5, 309), (303, 304)):
        wheel = outward(lathe([(0.0001, -0.004), (0.017, -0.004), (0.021, -0.0015), (0.021, 0.0015), (0.017, 0.004), (0.0001, 0.004)], "matte", "body", 22))
        out.join(wheel.moved(move(*p3(X, Y, CHAIN_X))))
        out.join(cross(X, Y, 0.005, 0.0055, "silver", sides=10).moved(move(x=CHAIN_X)))
    for x in (CHAIN_X - 0.009, CHAIN_X + 0.009):
        out.join(bar(p3(309.6, 286, x), p3(303.6, 305, x), 0.003, 0.017, "black"))
    out.join(rod(p3(309, 288.5, CHAIN_X - 0.010), p3(309, 288.5, -0.068), 0.006, "gun", sides=8))
    loop = [p3(318, 281, -0.078), p3(327, 262, -0.085), p3(316, 243, -0.080), p3(292, 241, -0.074), p3(283, 262, -0.074), p3(290, 284, -0.072), p3(303, 289, -0.064)]
    out.join(tube(loop, 0.003, "matte", "body", 6, smooth=22))
    out.join(tube([p3(316, 243, -0.080), p3(345, 243, -0.050), p3(372, 205, -0.028)], 0.003, "matte", "body", 6, smooth=14))
    return out


def chain_ring(own="crank"):
    """The toothed ring, its solid guard and the five-arm spider."""
    c = np.array([0.0, BB[0], BB[1]])

    def ring(r0, r1, x, thick, mat, sides=40):
        """A flat ring round the bottom bracket."""
        prof = [(r0, x - thick / 2), (r1, x - thick / 2), (r1 + 0.002, x), (r1, x + thick / 2), (r0, x + thick / 2), (r0, x - thick / 2)]
        return outward(lathe(prof, mat, own, sides, crease=30)).moved(move(*c))

    out = ring(0.082, 0.094, CHAIN_X, 0.004, "gun")
    teeth = 46 if vkit.FINE >= 1 else 0
    for k in range(teeth):
        a = 2 * math.pi * k / teeth
        tooth = box(CHAIN_X, 0.0975, 0, 0.003, 0.010, 0.006, "gun", own, taper=(1, 0.4))
        out.join(tooth.moved(move(rx=a)).moved(move(*c)))
    out.join(ring(0.103, 0.118, CHAIN_X - 0.009, 0.006, "black", 40))
    out.join(ring(0.089, 0.108, CHAIN_X - 0.0075, 0.004, "black", 40))
    for k in range(5):
        a = math.radians(72 * k)
        d = np.array([0, math.sin(a), math.cos(a)])
        foot, tip = c + d * 0.020, c + d * 0.095
        out.join(bar(foot + (CHAIN_X - 0.008, 0, 0), tip + (CHAIN_X - 0.008, 0, 0), 0.008, 0.017, "black", own, 0.002))
    hub = [(0.0001, -0.022), (0.022, -0.022), (0.033, -0.010), (0.033, 0.004), (0.0001, 0.004)]
    out.join(outward(lathe(hub, "black", own, 36)).moved(move(*(c + (CHAIN_X - 0.004, 0, 0)))))
    return out


def pedal(side, z):
    """One flat pedal with its spindle and orange reflectors."""
    own, x, y = "pedalL" if side > 0 else "pedalR", side * CRANK[1], BB[0]
    out = rod((side * 0.070, y, z), (x, y, z), 0.0065, "gun", own, 12)
    out.join(rod((side * 0.094, y, z), (side * 0.104, y, z), 0.011, "gun", own, 12))
    out.join(rod((x - 0.034, y, z), (x + 0.034, y, z), 0.011, "black", own, 10))
    for end in (-1, 1):
        out.join(box(x + end * 0.033, y, z, 0.010, 0.026, 0.086, "black", own, 0.003))
        out.join(box(x, y, z + end * 0.039, 0.076, 0.030, 0.012, "matte", own, 0.003))
        out.join(box(x, y, z + end * 0.0455, 0.050, 0.010, 0.003, "amber", own, 0.001))
        out.join(box(x + side * 0.0385, y - 0.001, z + end * 0.028, 0.003, 0.010, 0.016, "amber", own, 0.001))
        out.join(box(x, y, z + end * 0.018, 0.064, 0.022, 0.006, "black", own))
    for dx in (-0.020, 0.0, 0.020):
        for dz in (-0.039, 0.039):
            for dy in (-0.016, 0.016):
                out.join(box(x + dx, y + dy, z + dz, 0.005, 0.004, 0.005, "gun", own))
    return out


def crank():
    """Chain ring, both arms (right one forward) and both pedals."""
    y, z = BB
    out = chain_ring()
    for side, x, turn in ((-1, -0.079, 1), (1, 0.066, -1)):
        tip = z + turn * CRANK[0]
        arm = [np.array([x, y, z]), np.array([x, y, z + turn * 0.05]), np.array([x, y, tip])]
        out.join(tube(arm, [0.0225, 0.0165, 0.0135], "black", "crank", 20, squash=0.55))
        out.join(rod((x - 0.011, y, z), (x + 0.011, y, z), 0.022, "black", "crank", 24))
        out.join(rod((x - 0.010, y, tip), (x + 0.010, y, tip), 0.0135, "black", "crank", 18))
        out.join(knob((x + side * 0.010, y, z), 0.011, 0.006, "silver", "crank", side))
        out.join(pedal(side, tip))
    out.join(rod((-0.079, y, z), (0.066, y, z), 0.009, "gun", "crank", 14))
    return out


# ------------------------------------------------------------------ wheels
def turned(profile, mat, own, sides):
    """A lathed ring on the axle, facing outwards."""
    return outward(lathe(profile, mat, own, sides, crease=45))


def tyre(own):
    """A round-section tyre with a centre rib and chevron tread."""
    half, core = 0.027, RIM_R + 0.010
    crown = [(core + (WHEEL_R - core) * math.sin(a), half * math.cos(a)) for a in np.linspace(0.12, math.pi - 0.12, 9)]
    prof = [(RIM_R - 0.004, 0.017), (RIM_R + 0.004, 0.0215)] + crown + [(RIM_R + 0.004, -0.0215), (RIM_R - 0.004, -0.017), (RIM_R - 0.004, 0.017)]
    out = turned(prof, "rubber", own, 52)
    for side in (1, -1):  # the moulded line on each wall
        out.join(turned([(0.2225, side * 0.0262), (0.225, side * 0.0266), (0.2275, side * 0.0258), (0.225, side * 0.0252), (0.2225, side * 0.0262)], "matte", own, 36))
    if vkit.FINE < 1:
        return out
    for k in range(40):
        a = 2 * math.pi * k / 40
        for side in (1, -1):
            rib = bar((side * 0.002, WHEEL_R - 0.0008, 0.004), (side * 0.017, WHEEL_R - 0.0055, -0.006), 0.0035, 0.003, "matte", own)
            out.join(rib.moved(move(rx=a)))
    return out


def rim(own):
    """A black double-wall rim with a bright ring on each face."""
    r, w = RIM_R, 0.019
    prof = [(r + 0.002, w), (r - 0.010, w), (r - 0.022, w * 0.80), (r - 0.034, w * 0.40), (r - 0.036, 0), (r - 0.034, -w * 0.40), (r - 0.022, -w * 0.80),
            (r - 0.010, -w), (r + 0.002, -w), (r - 0.003, -w * 0.6), (r - 0.003, w * 0.6), (r + 0.002, w)]
    out = turned(prof, "black", own, 48)
    for side in (1, -1):
        a, b = side * (w - 0.001), side * (w + 0.0012)
        out.join(turned([(r - 0.019, a), (r - 0.019, b), (r - 0.010, b), (r - 0.010, a), (r - 0.019, a)], "silver", own, 48))
    return out


def spokes(own, count=28):
    """Thin crossed spokes from two hub flanges, with their nipples."""
    out = Mesh()
    for k in range(count):
        side = 1 if k % 2 else -1
        a = 2 * math.pi * k / count
        b = a + (0.95 if (k // 2) % 2 else -0.95)
        foot = np.array([side * 0.028, 0.031 * math.cos(b), 0.031 * math.sin(b)])
        tip = np.array([side * 0.004, (RIM_R - 0.034) * math.cos(a), (RIM_R - 0.034) * math.sin(a)])
        out.join(tube([foot, tip], 0.0017, "gun", own, 5))
        out.join(tube([foot + (tip - foot) * 0.93, tip * (1, 1.012, 1.012)], 0.0032, "silver", own, 6))
    return out


def hub(own, half):
    """The hub shell, its two flanges, the axle and the nuts."""
    prof = [(0.0001, -0.050), (0.013, -0.050), (0.018, -0.036), (0.032, -0.031), (0.032, -0.025), (0.022, -0.020), (0.022, 0.020),
            (0.032, 0.025), (0.032, 0.031), (0.018, 0.036), (0.013, 0.050), (0.0001, 0.050)]
    out = turned(prof, "black", own, 32)
    out.join(rod((-half, 0, 0), (half, 0, 0), 0.007, "gun", own, 12))
    for side in (1, -1):
        out.join(knob((side * half, 0, 0), 0.012, 0.008, "gun", own, side, 8))
    return out


def rotor(own, x):
    """The drilled brake disc on its six-arm carrier."""
    out = disc(0.060, 0.081, x, own, 0.0036, (20, 0.0048))
    for k in range(6):
        a = 2 * math.pi * k / 6
        inner = np.array([x, 0.019 * math.cos(a), 0.019 * math.sin(a)])
        outer = np.array([x, 0.064 * math.cos(a + 0.55), 0.064 * math.sin(a + 0.55)])
        out.join(bar(inner, outer, 0.003, 0.008, "silver", own))
        screw = np.array([x + 0.002, 0.023 * math.cos(a + 0.3), 0.023 * math.sin(a + 0.3)])
        out.join(knob(screw, 0.0045, 0.0035, "gun", own, 1, 8))
    out.join(turned([(0.012, x - 0.004), (0.028, x - 0.002), (0.028, x + 0.002), (0.012, x + 0.004), (0.012, x - 0.004)], "gun", own, 30))
    out.join(rod((x - 0.012, 0, 0), (x, 0, 0), 0.019, "black", own, 14))
    return out


def reflector(own, angle, radius):
    """An orange spoke reflector lying along the wheel; angle from the top, positive forwards."""
    shape = ellipse(20, 2.6)
    rows = [[(x, radius + a * 0.017 * k, b * 0.060 * k) for a, b in shape] for x, k in ((-0.016, 0.82), (-0.011, 1.0), (0.011, 1.0), (0.016, 0.82))]
    out = loft(rows, "amber", own, 40)
    for side in (1, -1):
        for dz in (-0.030, 0.0, 0.030):
            out.join(box(side * 0.0165, radius, dz, 0.002, 0.026, 0.003, "amber", own))
    return out.moved(move(rx=math.radians(angle)))


def cassette(own="wheelR"):
    """Seven sprockets on the right of the rear hub."""
    out = Mesh()
    for k, r in enumerate((COG[1], 0.042, COG[0], 0.0335, 0.029, 0.025, 0.021)):
        x = -0.038 - 0.007 * k
        out.join(turned([(0.012, x - 0.0014), (r, x - 0.0014), (r + 0.003, x), (r, x + 0.0014), (0.012, x + 0.0014), (0.012, x - 0.0014)], "gun" if k % 2 else "steel", own, 22))
    out.join(rod((-0.082, 0, 0), (-0.030, 0, 0), 0.015, "gun", own, 14))
    return out


def wheel(own, at, flash, half):
    """A whole wheel at its axle: tyre, rim, spokes, hub, disc, reflector (at angle flash) and valve."""
    out = tyre(own).join(rim(own)).join(spokes(own)).join(hub(own, half))
    out.join(rotor(own, 0.043))
    out.join(reflector(own, flash, 0.130))
    valve = math.radians(110)
    d = np.array([0, math.cos(valve), math.sin(valve)])
    out.join(rod(d * (RIM_R - 0.034), d * (RIM_R - 0.056), 0.0045, "black", own, 8))
    out.join(rod(d * (RIM_R - 0.056), d * (RIM_R - 0.063), 0.0055, "silver", own, 8))
    if own == "wheelR":
        out.join(cassette())
    return out.moved(move(*at))


def wheels():
    """Both wheels, as drawn: the front reflector behind the hub, the rear one low and behind."""
    return wheel("wheelF", HUB_F, -93, 0.064).join(wheel("wheelR", HUB_R, -138, 0.080))


# ------------------------------------------------------------------ brakes
def caliper(hub_at, angle, own):
    """A disc caliper on the left, astride the disc at an angle from the top (positive forwards)."""
    body = box(0.043, 0.076, 0, 0.024, 0.032, 0.058, "black", own, 0.008)
    body.join(box(0.056, 0.074, 0, 0.008, 0.022, 0.040, "matte", own, 0.003))
    for dz in (-0.018, 0.018):
        body.join(knob((0.060, 0.076, dz), 0.0055, 0.005, "gun", own, 1, 8))
    body.join(rod((0.052, 0.082, 0.020), (0.062, 0.112, 0.040), 0.0045, "gun", own, 8))
    return body.moved(move(rx=math.radians(angle))).moved(move(*hub_at))


def rear_brake():
    """The rear caliper with its bracket to the left stay and the cable."""
    out = caliper(HUB_R, -15, "body")
    a = math.radians(-15)
    at = np.array([0.052, HUB_R[1] + 0.076 * math.cos(a), HUB_R[2] + 0.076 * math.sin(a)])
    out.join(rod(at, p3(322, stay_row(322), 0.066), 0.008, "matte"))
    out.join(rod(at, p3(309, 265, 0.070), 0.007, "matte"))
    lead = [at + (0.008, 0.030, 0.010), p3(318, 232, 0.072), p3(345, stay_row(345) - 4, 0.066), p3(372, 206, 0.028), p3(392, 196, 0.018)]
    return out.join(tube(lead, 0.003, "matte", "body", 6, smooth=18))


# ------------------------------------------------------------------ fork, stem and bars
def fork_legs(own="fork"):
    """Steerer, crown, both blades, their dropouts, the front caliper and the small reflector."""
    out = tb([(559.5, 195, 0), (562.6, 206, 0)], 0.022, "paint", own, 14)
    out.join(collar(p3(561.6, 202.5), p3(563.6, 210), 0.027, "paint", own))
    blade = [(562.8, 205.5, 0.004), (564.6, 210, 0.038), (569, 222, 0.052), (577, 244, 0.054), (585.3, 268.5, 0.055)]
    leg = tb(blade, [0.022, 0.021, 0.019, 0.017, 0.015], "paint", own, 14, smooth=20)
    leg.join(box(*p3(585.3, 268.5, 0.056), 0.012, 0.034, 0.030, "paint", own, 0.006))
    leg.join(knob(p3(585.3, 268.5, 0.061), 0.0085, 0.006, "silver", own))
    out.join(both(leg))
    out.join(caliper(HUB_F, -68, own))
    out.join(bar(p3(569.5, 252, 0.052), p3(577, 258, 0.052), 0.012, 0.022, "matte", own, 0.003))
    out.join(bar(p3(566, 259, 0.048), p3(578, 250, 0.052), 0.010, 0.016, "matte", own, 0.002))
    out.join(box(*p3(572, 232, 0.0725), 0.004, 0.022, 0.010, "amber", own, 0.001))
    return out


def front_guard():
    """The front mudguard, hung from the crown, with its two thin stays."""
    hub_at = np.array(HUB_F)
    out = mudguard(hub_at, -69, 14, "fork", 0.006)
    out.join(rod(on_guard(hub_at, -20, -0.002), p3(562.8, 206), 0.010, "matte", "fork"))
    for side in (1, -1):
        out.join(tube([on_guard(hub_at, -55, -0.008, side * 0.030), p3(568, 248, side * 0.052), p3(584, 268, side * 0.056)], 0.0035, "matte", "fork", 8))
    return out


def stem(own="fork"):
    """The folding stem: clamp with latch lever, two-step tube, upper collar and bar clamp."""
    out = tb([(560, 198, 0), (550, 160, 0)], 0.015, "gun", own, 12)
    out.join(collar(p3(551.0, 166), p3(549.4, 158.5), 0.028, "black", own))
    out.join(collar(p3(549.8, 160), p3(547.6, 147.5), 0.036, "black", own, chamfer=0.006))
    out.join(box(*p3(541.6, 154.5), 0.030, 0.026, 0.030, "matte", own, 0.006))
    out.join(tb([(541, 153, 0.010), (541.5, 154, -0.030), (545, 156, -0.042)], 0.0065, "matte", own, 10, smooth=12))
    out.join(tb([(549, 150, 0), (545.4, 98, 0)], 0.0200, "black", own, 18))
    out.join(collar(p3(545.9, 101.5), p3(545.1, 92.5), 0.024, "matte", own))
    out.join(rod(p3(545.4, 97, -0.020), p3(545.4, 97, -0.034), 0.006, "gun", own, 10))
    out.join(box(*p3(553, 97), 0.020, 0.022, 0.014, "matte", own, 0.004))
    out.join(tb([(545.4, 95, 0), (540.3, 44, 0)], 0.0172, "black", own, 18))
    out.join(collar(p3(541.2, 53), p3(539.9, 38.5), 0.0225, "black", own))
    out.join(cross(539.6, 41.5, 0.034, 0.0205, "black", own, 18))
    for x in (-0.020, 0.020):
        out.join(tb([(545, 36, x), (546.5, 47, x)], 0.0045, "gun", own, 8))
    out.join(box(*p3(551, 140), 0.012, 0.014, 0.016, "matte", own, 0.003))
    out.join(tb([(548.6, 140, 0), (553, 140, 0)], 0.005, "matte", own, 8))
    return out


# the left half of the handlebar: (column, row, x)
BAR = [(539.6, 41.5, 0.0), (539.6, 41.5, 0.040), (538, 39, 0.085), (535, 34.6, 0.135), (533, 33, 0.180), (531.5, 33, 0.200), (523, 35, 0.296)]


def grip_point(x):
    """A point of the left grip at a distance from the centre line."""
    t = (x - 0.200) / 0.096
    return p3(531.5 - 8.5 * t, 33 + 2 * t, x)


def handlebar(own="fork"):
    """The riser bar and its grips with collars, ribs and end caps."""
    half = tb(BAR, 0.0112, "black", own, 10, smooth=18)
    half.join(rod(grip_point(0.196), grip_point(0.206), 0.0198, "matte", own, 12))
    half.join(rod(grip_point(0.205), grip_point(0.294), 0.0168, "rubber", own, 12))
    half.join(collar(grip_point(0.292), grip_point(0.304), 0.0185, "rubber", own, 12))
    half.join(knob(grip_point(0.303), 0.0075, 0.002, "gun", own))
    for k in range(9):
        x = 0.214 + 0.009 * k
        half.join(rod(grip_point(x), grip_point(x + 0.0032), 0.0176, "rubber", own, 12))
    return both(half)


def controls(own="fork"):
    """Brake levers on their perches, the thumb shifter, the throttle display, buttons and bell."""
    half = rod(p3(533.6, 33, 0.168), p3(532.9, 33, 0.188), 0.018, "matte", own, 14)
    half.join(box(*p3(536.5, 37.5, 0.178), 0.026, 0.020, 0.032, "matte", own, 0.006))
    lever = [(538, 38, 0.176), (541, 45, 0.188), (538.5, 52, 0.215), (533, 55.5, 0.250), (528, 56.5, 0.276)]
    half.join(tb(lever, [0.0085, 0.0075, 0.0062, 0.0055, 0.0055], "black", own, 10, smooth=16, squash=0.75))
    half.join(knob(p3(528, 56.5, 0.273), 0.0075, 0.008, "black", own))
    half.join(knob(p3(539, 40, 0.178), 0.006, 0.014, "gun", own))
    out = both(half)
    pod = box(0, 0, 0, 0.048, 0.022, 0.040, "matte", own, 0.008)
    pod.join(box(0, 0.0115, 0, 0.038, 0.003, 0.030, "lampdark", own, 0.001))
    pod.join(box(-0.006, 0.0135, 0.004, 0.016, 0.002, 0.006, "drl", own))
    out.join(pod.moved(move(*p3(537.5, 30.5, 0.140), rx=-0.5)))
    out.join(box(*p3(533, 29, -0.170), 0.028, 0.022, 0.026, "black", own, 0.007))  # thumb shifter
    out.join(tb([(533, 32, -0.168), (527, 41, -0.160), (524, 43, -0.152)], 0.0055, "matte", own, 8, smooth=10))
    out.join(box(*p3(555.5, 41, 0.026), 0.030, 0.030, 0.026, "black", own, 0.008))  # front switch
    out.join(rod(p3(540, 41.5, 0.026), p3(555, 41, 0.026), 0.008, "black", own, 10))
    out.join(knob(p3(558, 41, 0.040), 0.007, 0.006, "gun", own))
    bell = [(0.0001, 0.021), (0.012, 0.019), (0.019, 0.012), (0.022, 0.0), (0.020, -0.004), (0.0001, -0.004)]
    out.join(outward(lathe(bell, "black", own, 18, axis="y")).moved(move(*p3(529.5, 29, -0.155))))
    out.join(rod(p3(532, 34, -0.155), p3(529.5, 29, -0.155), 0.006, "gun", own, 8))
    out.join(knob(p3(530.4, 29, -0.176), 0.004, 0.006, "silver", own, -1))
    return out


def headlamp(own="fork"):
    """The silver front lamp, the small black horn lamp below it and their bracket."""
    lean = -0.22
    drum = [(0.0001, -0.026), (0.019, -0.026), (0.0235, -0.020), (0.0245, 0.022), (0.0001, 0.022)]
    out = outward(lathe(drum, "silver", own, 32, axis="z"))
    out.join(turned([(0.0215, 0.020), (0.0268, 0.020), (0.0268, 0.031), (0.0215, 0.033), (0.0215, 0.020)], "matte", own, 32).moved(move(ry=-math.pi / 2)))
    out.join(outward(lathe([(0.0001, 0.031), (0.012, 0.030), (0.0215, 0.026), (0.0215, 0.020), (0.0001, 0.020)], "lens", own, 32, axis="z")))
    out.join(outward(lathe([(0.0001, 0.0335), (0.006, 0.0325), (0.0085, 0.028), (0.0001, 0.026)], "drl", own, 14, axis="z")))
    out = out.moved(move(*p3(570.5, 168, 0), rx=lean))
    out.join(tb([(560, 170, 0), (567, 170, 0)], 0.010, "matte", own, 12))  # the pad against the head tube
    out.join(tb([(570, 172, 0), (571.4, 184, 0), (565, 197, 0)], 0.0045, "black", own, 8))
    horn = box(*p3(583.4, 184, 0), 0.040, 0.040, 0.046, "black", own, 0.010)
    horn.join(box(*p3(590.2, 183, 0), 0.028, 0.022, 0.004, "lens", own, 0.001))
    horn.join(tb([(586.5, 188, 0), (586, 197, 0)], 0.0075, "matte", own, 10))
    out.join(horn)
    for x in (-0.012, 0.012):
        out.join(tube([p3(580, 188, x), p3(564, 200, x)], 0.0042, "black", own, 8))
    out.join(tb([(567.5, 195, -0.014), (570.5, 200, 0)], 0.003, "matte", own, 6))
    return out


def cables(own="fork"):
    """The bundle in front of the stem, its coiled sleeve and the leads to brake and lamp."""
    out = Mesh()
    for x in (0.166, -0.166):
        run = [p3(537, 36, x), p3(553, 40, x * 0.72), p3(558, 54, x * 0.30), p3(556, 74, x * 0.14), p3(560.5, 96, x * 0.11)]
        out.join(tube(run, 0.0034, "matte", own, 6, smooth=20))
    out.join(tube([p3(555, 43, 0.028), p3(557, 62, 0.016), p3(553, 90, 0.014), p3(553.5, 97, 0.006)], 0.003, "matte", own, 6, smooth=14))
    out.join(helix([p3(560.5, 94, 0.015), p3(563, 118, 0.016), p3(564.6, 138, 0.016), p3(562.6, 156, 0.016)], 0.0062, 0.003, 16, "matte", own))
    out.join(tube([p3(560.5, 96, -0.016), p3(562.6, 116, -0.018), p3(563.4, 140, -0.018), p3(562, 158, -0.018), p3(566, 186, -0.026), p3(563, 206, -0.028)], 0.0036, "matte", own, 6, smooth=20))
    out.join(tube([p3(562.6, 156, 0.016), p3(561, 175, 0.030), p3(562, 204, 0.034), p3(560, 226, 0.044), p3(561, 246, 0.046), p3(567.5, 252, 0.052)], 0.0032, "matte", own, 6, smooth=22))
    for x in (-0.016, 0.016):  # clips that hold the bundle to the stem
        out.join(rod(p3(546, 118, 0), p3(563, 118, x), 0.0028, "gun", own, 6))
    return out


def fork():
    """Everything that turns with the bars."""
    out = fork_legs()
    for piece in (front_guard, stem, handlebar, controls, headlamp, cables):
        out.join(piece())
    return out


# ------------------------------------------------------------------ stand and whole bike
def stand(own="stand"):
    """The side stand, folded down on the left, its foot on the ground."""
    top, foot = p3(354, 267, 0.070), np.array([0.135, 0.012, float(zs(389))])
    out = rod(top, top + (foot - top) * 0.45, 0.011, "matte", own, 10)
    out.join(rod(top + (foot - top) * 0.40, foot, 0.0085, "black", own, 10))
    out.join(box(foot[0] + 0.006, 0.006, foot[2], 0.040, 0.012, 0.046, "black", own, 0.004))
    out.join(rod(top + (-0.012, 0.0, 0), top + (0.014, 0.0, 0), 0.015, "gun", own, 12))
    return out


def body():
    """The fixed parts: frame, joint, saddle, rack, rear mudguard, brake and drive train."""
    out = Mesh()
    for piece in (beam, head_tube, seat_tube, stays, hinge, lettering, saddle, seat_post, rack, rear_guard, chain, derailleur, rear_brake):
        out.join(piece())
    out.join(box(*p3(356, 271, 0.064), 0.026, 0.020, 0.040, "matte", "body", 0.004))  # stand mount
    return out


def build(step=0, edge=0, drive=-1):
    """The whole bike. Owners: body, fork, wheelF, wheelR, crank, pedalL, pedalR, stand."""
    del step, edge, drive
    out = Mesh()
    for piece in (body, fork, wheels, crank, stand):
        out.join(piece())
    return out
