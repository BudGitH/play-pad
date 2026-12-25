"""The HDB lift (PLAY-037), from features/kampung-quest-home-makeover/reference/lift.png: the car, its rear wall (its own
model, so that the game can hide it), the two sliding leaves with their narrow windows, the landing's steel architrave,
the call plate, the storey display and the notice board. Buttons, figures and lettering are the game's.

Frame of the car: origin at the middle of the door line on the floor, front (-Y) = the way out. The car's surfaces are
single skins that look inwards: from outside or from above one sees into it."""
import math

import bmesh

from envkit import model, rrect

STEEL = "metal:b9bec3"
DSTEEL = "metal:7d8288"
LSTEEL = "metal:d9dde0"
BAR = "chrome:d9dde0"
SKIRT = "metal:3a3d42"
FLOOR = "terrazzo:96999c"
WHITE = "paint:f4f5f2"
LAMP = "lamp:fff4dc"
SCREEN = "plastic:12161b"
GLASS = "plastic:2e524a"
RUBBER = "rubber:2a2c30"
PAINT = "paint:@door=5b7f8c"
LAMINATE = "wood:d9ab6c"


def face(m, mat, pts):
    """One flat skin seen from the side its points turn anticlockwise round."""
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in pts])
    m.add(bm, mat, recalc=False)


def up(m, mat, x0, y0, x1, y1, z):
    """A flat piece that looks up."""
    face(m, mat, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)])


def down(m, mat, x0, y0, x1, y1, z):
    """A flat piece that looks down (a ceiling)."""
    face(m, mat, [(x0, y0, z), (x0, y1, z), (x1, y1, z), (x1, y0, z)])


def front(m, mat, x0, z0, x1, z1, y):
    """An upright piece that looks to -Y."""
    face(m, mat, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)])


def side(m, mat, x, y0, z0, y1, z1, s):
    """An upright piece at x that looks to +X (s = 1) or -X (s = -1)."""
    p = [(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)]
    face(m, mat, p if s > 0 else p[::-1])


def lamp_cell(m, x0, y0, x1, y1, z, e=0.025):
    """A lit ceiling panel in its steel frame, all in the ceiling's own plane."""
    down(m, LSTEEL, x0, y0, x1, y0 + e, z)
    down(m, LSTEEL, x0, y1 - e, x1, y1, z)
    down(m, LSTEEL, x0, y0 + e, x0 + e, y1 - e, z)
    down(m, LSTEEL, x1 - e, y0 + e, x1, y1 - e, z)
    down(m, LAMP, x0 + e, y0 + e, x1 - e, y1 - e, z)


def grab(m, pts, r=0.02):
    """A round bar whose ends turn back to the wall."""
    m.sweep(BAR, pts, r, 8)


def screw(m, x, y, z, out=1):
    """A small screw head on an upright face that looks to +Y (out = 1) or -Y (out = -1)."""
    m.cyl(DSTEEL, x, y if out > 0 else y - 0.001, z, 0.009, 0.003 if out > 0 else 0.001, seg=6, axis="y")


@model("lift_car", ground=False, ao=0.35, ao_gain=0.5)
def lift_car(m):
    """1.70 x 1.68 inside, 2.30 high, without its rear wall."""
    # floor and the steel sill with its two door tracks
    up(m, FLOOR, -0.85, 0.19, 0.85, 1.85, 0.003)
    for s in (-1, 1):
        up(m, FLOOR, min(s * 0.55, s * 0.85), 0.162, max(s * 0.55, s * 0.85), 0.19, 0.003)
    y = 0.12
    for k, w in enumerate((0.018, 0.008, 0.022, 0.008, 0.014)):
        up(m, SKIRT if k % 2 else STEEL, -0.55, y, 0.55, y + w, 0.006)
        y += w
    # side walls in three panels with fine joints, and the skirting
    cuts = (0.162, 0.727, 0.733, 1.287, 1.293, 1.85)
    for s in (-1, 1):
        for k, (a, b) in enumerate(zip(cuts, cuts[1:])):
            side(m, DSTEEL if k % 2 else STEEL, s * 0.85, a, 0.12, b, 2.3, -s)
        m.box(SKIRT, min(s * 0.836, s * 0.85), 0.17, 0, max(s * 0.836, s * 0.85), 1.85, 0.12, b=0.004)
    # the ceiling with its two lit panels
    for x0, x1 in ((-0.85, -0.58), (-0.14, 0.14), (0.58, 0.85)):
        down(m, WHITE, x0, 0.162, x1, 1.85, 2.3)
    for x0, x1 in ((-0.58, -0.14), (0.14, 0.58)):
        down(m, WHITE, x0, 0.162, x1, 0.55, 2.3)
        down(m, WHITE, x0, 1.45, x1, 1.85, 2.3)
        lamp_cell(m, x0, 0.55, x1, 1.45, 2.3)
    # the front: two returns and the header round an opening 1.10 x 2.10
    for s in (-1, 1):
        m.box(STEEL, min(s * 0.55, s * 0.85), 0.12, 0, max(s * 0.55, s * 0.85), 0.17, 2.3, b=0.004)
    m.box(STEEL, -0.55, 0.12, 2.1, 0.55, 0.17, 2.3, b=0.004)
    # the control plate, on the return at the player's right when he faces the doors (-X); the game draws its buttons
    m.prism(LSTEEL, rrect(-0.82, 0.675, -0.58, 1.825, 0.025), 0.17, 0.185, b=0.004)
    for x in (-0.798, -0.602):
        for z in (0.705, 1.795):
            screw(m, x, 0.185, z)
    m.mark("panel", -0.7, 0.185, 1.25)
    # the storey display on the header
    m.box(SCREEN, -0.31, 0.17, 2.12, 0.31, 0.205, 2.28, b=0.004)
    m.mark("display", 0, 0.205, 2.2)
    # a small dome camera in the corner by the doors
    x, y = 0.73, 0.3
    m.lathe(WHITE, [(0.075, 2.3), (0.072, 2.286), (0.052, 2.278)], 14, cx=x, cy=y)
    m.lathe(SCREEN, [(0.052, 2.278), (0.047, 2.252), (0.03, 2.234), (0, 2.227)], 14, cx=x, cy=y)
    # grab bars on both sides
    for s in (-1, 1):
        grab(m, [(s * 0.856, 0.4, 0.85), (s * 0.805, 0.412, 0.85), (s * 0.788, 0.47, 0.85),
                 (s * 0.788, 1.66, 0.85), (s * 0.805, 1.718, 0.85), (s * 0.856, 1.73, 0.85)])
        m.cyl(DSTEEL, s * 0.85 if s < 0 else 0.792, 1.065, 0.85, 0.012, 0.058, seg=8, axis="x")


@model("lift_back", ground=False, ao=0.35, ao_gain=0.5)
def lift_back(m):
    """The rear wall in the car's frame: steel, a mirror from 0.80 to 2.00, a grab bar."""
    y = 1.85
    front(m, STEEL, -0.85, 0.12, 0.85, 0.8, y)
    front(m, STEEL, -0.85, 2.0, 0.85, 2.3, y)
    for s in (-1, 1):
        front(m, STEEL, min(s * 0.6, s * 0.85), 0.8, max(s * 0.6, s * 0.85), 2.0, y)
    front(m, "chrome:dfeaee", -0.6, 0.8, 0.6, 2.0, y)
    for x, w in ((-0.36, 0.07), (-0.24, 0.025)):  # two streaks of light across the glass
        face(m, "chrome:f6fbfc", [(x, y - 0.003, 1.3), (x + w, y - 0.003, 1.3), (x + w + 0.34, y - 0.003, 1.85), (x + 0.34, y - 0.003, 1.85)])
    for x0, z0, x1, z1 in ((-0.615, 0.785, 0.615, 0.8), (-0.615, 2.0, 0.615, 2.015), (-0.615, 0.8, -0.6, 2.0), (0.6, 0.8, 0.615, 2.0)):
        m.box(LSTEEL, x0, y - 0.01, z0, x1, y + 0.002, z1)
    m.box(SKIRT, -0.836, y - 0.014, 0, 0.836, y, 0.12, b=0.004)
    grab(m, [(-0.74, 1.856, 0.85), (-0.728, 1.806, 0.85), (-0.67, 1.79, 0.85),
             (0.67, 1.79, 0.85), (0.728, 1.806, 0.85), (0.74, 1.856, 0.85)])


T = 0.022  # half the leaf's skin to skin; the window frames stand out to 0.025


def leaf(m, joint):
    """One leaf, its foot middle on the origin; `joint` = +1 when the meeting edge is at +X."""
    def x2(a, b):
        return min(joint * a, joint * b), max(joint * a, joint * b)

    x0, x1 = x2(-0.28, 0.265)
    front(m, PAINT, x0, 0, x1, 2.11, -T)
    face(m, LAMINATE, [(x1, T, 0), (x0, T, 0), (x0, T, 2.11), (x1, T, 2.11)])
    side(m, STEEL, -joint * 0.28, -T, 0, T, 2.11, -joint)
    up(m, STEEL, x0, -T, x1, T, 2.11)
    down(m, STEEL, x0, -T, x1, T, 0.0)
    a, b = x2(0.265, 0.28)
    m.box(RUBBER, a, -0.022, 0, b, 0.022, 2.11)
    cx = joint * 0.045
    ring = rrect(cx - 0.11, 0.725, cx + 0.11, 1.775, 0.05, 2)
    hole = rrect(cx - 0.085, 0.75, cx + 0.085, 1.75, 0.028, 2)
    for s in (-1, 1):  # the window, the same on both faces
        m.prism(LSTEEL, ring, s * T, s * 0.025, holes=(hole,))
        g = s * (T + 0.0008)
        pane = [(cx - 0.086, g, 0.749), (cx + 0.086, g, 0.749), (cx + 0.086, g, 1.751), (cx - 0.086, g, 1.751)]
        face(m, GLASS, pane if s < 0 else pane[::-1])
        w = 0.0065
        for (ax, az), (bx, bz) in (((0, 1.75), (0, 1.32)), ((0, 1.32), (0.085, 1.11)), ((0.085, 1.11), (0, 0.9)),
                                   ((0, 0.9), (-0.085, 1.11)), ((-0.085, 1.11), (0, 1.32)), ((0, 0.9), (0, 0.75))):
            dx, dz = bx - ax, bz - az
            ln = math.hypot(dx, dz)
            nx, nz = -dz / ln * w, dx / ln * w
            y = s * (T + 0.0017 + 0.0003 * (ax < 0 or bx < 0))
            q = [(cx + ax - nx, y, az - nz), (cx + bx - nx, y, bz - nz), (cx + bx + nx, y, bz + nz), (cx + ax + nx, y, az + nz)]
            face(m, LSTEEL, q if s < 0 else q[::-1])


@model("lift_leaf_l", ground=False, ao=0.12, ao_gain=0.4)
def lift_leaf_l(m):
    """The leaf at -X (seen from the landing: the left one)."""
    leaf(m, 1)


@model("lift_leaf_r", ground=False, ao=0.12, ao_gain=0.4)
def lift_leaf_r(m):
    """The leaf at +X."""
    leaf(m, -1)


@model("lift_frame", wall=True, ao=0.3, ao_gain=0.55)
def lift_frame(m):
    """The landing's architrave round the 1.10 x 2.10 opening, its returns into the wall and the floor sill."""
    u = [(-0.67, 0), (-0.55, 0), (-0.55, 2.1), (0.55, 2.1), (0.55, 0), (0.67, 0), (0.67, 2.22), (-0.67, 2.22)]
    m.prism(LSTEEL, u, -0.03, 0.0, b=0.006)
    for s in (-1, 1):
        m.box(STEEL, min(s * 0.55, s * 0.565), 0.0, 0, max(s * 0.55, s * 0.565), 0.1, 2.115)
    m.box(STEEL, -0.55, 0.0, 2.1, 0.55, 0.1, 2.115)
    y = -0.02
    for k, w in enumerate((0.05, 0.008, 0.024, 0.008, 0.05)):
        up(m, SKIRT if k % 2 else STEEL, -0.55, y, 0.55, y + w, 0.006)
        y += w
    front(m, STEEL, -0.55, 0, 0.55, 0.006, -0.02)


@model("lift_call", ground=False, wall=True, ao=0.1, ao_gain=0.5)
def lift_call(m):
    """The call plate by the door: the game draws its two buttons."""
    m.prism(STEEL, rrect(-0.065, 0.93, 0.065, 1.27, 0.018), -0.02, 0.0, b=0.004)
    for z in (0.952, 1.248):
        screw(m, 0, -0.02, z, -1)
    m.mark("up", 0, -0.02, 1.13)
    m.mark("down", 0, -0.02, 1.03)


@model("lift_sign", ground=False, wall=True, ao=0.1, ao_gain=0.5)
def lift_sign(m):
    """The storey display over the landing door."""
    m.box(DSTEEL, -0.31, -0.044, -0.09, 0.31, 0.0, 0.09, b=0.006)
    m.box(SCREEN, -0.29, -0.05, -0.07, 0.29, -0.044, 0.07)
    m.mark("display", 0, -0.05, 0)


@model("lift_board", wall=True, ground=False, ao=0.15, ao_gain=0.5)
def lift_board(m):
    """The notice board of the lift lobby, 0.9 x 0.65."""
    front(m, "soil:d2a46a", -0.425, 0.025, 0.425, 0.625, -0.016)
    for x0, z0, x1, z1 in ((-0.45, 0, 0.45, 0.028), (-0.45, 0.622, 0.45, 0.65), (-0.45, 0.028, -0.422, 0.622), (0.422, 0.028, 0.45, 0.622)):
        m.box(STEEL, x0, -0.03, z0, x1, 0.0, z1, b=0.005)
    cols = ("ffffff", "f6e27a", "bfe0f0", "f4c6cf", "cdeac0", "fbfaf5")
    pins = ("c8453a", "2f6f80", "e0a030")
    for i, col in enumerate(cols):
        cx = -0.265 + (i % 3) * 0.265 + (0.006, -0.008, 0.004)[i % 3]
        cz = 0.47 - (i // 3) * 0.285 + (0.004, -0.006)[i % 2]
        with m.at(cx, -0.02, cz, ry=(2.5, -3.0, 1.5, -1.5, 3.0, -2.0)[i]):
            front(m, "plastic:" + col, -0.108, -0.122, 0.108, 0.122, 0)
            front(m, "plastic:8a9096", -0.08, 0.062, 0.04, 0.08, -0.002)  # a heading stroke
            for k in range(4):
                front(m, "plastic:9aa0a6", -0.08, 0.02 - k * 0.032, 0.08 - (k + i) % 3 * 0.025, 0.028 - k * 0.032, -0.002)
            m.ball("plastic:" + pins[i % 3], 0, -0.008, 0.103, 0.012, 7, 5)
            m.cyl(DSTEEL, 0, -0.008, 0.103, 0.003, 0.012, seg=4, axis="y")
