"""Playgrounds one can use: a mosaic elephant whose trunk is the slide, a swing frame, a see-saw, a merry-go-round, a
rope dome and spring riders. The parts that move (swing seat, plank, merry-go-round, riders) are models of their own
with the origin at their pivot; the game turns them.
Reference: reference/reference.md, the terrazzo and mosaic playgrounds of 1970s-80s HDB estates. The elephant is our
own figure in that manner (flat panels with a concrete rim, tile infill), not a copy of one of them."""
import math

from envkit import TAU, model

RIM, TILE, TILE2 = "concrete:e6e0d2", "wallTile:@skin=e8743a", "wallTile:@ear=2f8f9c"
STEEL = "chrome:d5dade"


def inset(p, d):
    """An outline (anticlockwise) moved inwards by d."""
    out, n = [], len(p)
    for i in range(n):
        (ax, az), (bx, bz), (cx, cz) = p[i - 1], p[i], p[(i + 1) % n]
        u, v = (bx - ax, bz - az), (cx - bx, cz - bz)
        lu, lv = math.hypot(*u), math.hypot(*v)
        n1, n2 = (-u[1] / lu, u[0] / lu), (-v[1] / lv, v[0] / lv)
        k = 1 + n1[0] * n2[0] + n1[1] * n2[1]
        k = max(k, 0.35)
        out.append((bx + d * (n1[0] + n2[0]) / k, bz + d * (n1[1] + n2[1]) / k))
    return out


def panel(m, pts, y, t, mat, d=0.075):
    """A flat figure standing in the xz plane: a concrete slab with raised mosaic on both faces."""
    m.prism(RIM, pts, y - t / 2, y + t / 2, b=0.012)
    m.prism(mat, inset(pts, d), y - t / 2 - 0.014, y + t / 2 + 0.014)


BODY = [(-2.75, 0), (-2.05, 0), (-1.95, 0.62), (-1.1, 0.62), (-1.0, 0), (-0.3, 0), (-0.2, 0.75), (0.75, 0.78), (2.45, 0.04),
        (3.4, 0.04), (3.45, 0.62), (2.75, 0.72), (1.45, 1.42), (1.35, 2.15), (0.85, 2.72), (-0.1, 2.85), (-0.65, 2.5),
        (-1.6, 2.62), (-2.45, 2.4), (-2.85, 1.8)]


@model("play_elephant", ao=1.2, ao_gain=0.7)
def play_elephant(m):
    """The elephant slide, 6.3 m long, 1.5 m wide: steps inside the rump, a landing at 1.55 m, the trunk is the slide."""
    for s in (-1, 1):
        panel(m, BODY, s * 0.64, 0.16, TILE)
        ear = [(-1.0, 1.35), (-0.45, 0.98), (0.12, 1.3), (0.3, 1.95), (0.1, 2.5), (-0.5, 2.62), (-1.0, 2.2)]
        panel(m, ear, s * 0.79, 0.1, TILE2, 0.06)
        with m.at(0.72, s * 0.72, 2.12):
            m.cyl("paint:ffffff", 0, -0.02 if s > 0 else 0.02, 0, 0.17, s * 0.05, seg=16, axis="y")
            m.cyl("dark:22282d", 0.03, s * 0.02, -0.01, 0.09, s * 0.05, seg=12, axis="y")
        m.sweep("paint:fff8e6", [(1.2, s * 0.7, 1.3), (1.5, s * 0.92, 1.12), (1.85, s * 0.98, 1.2), (2.05, s * 0.96, 1.42)], 0.055, 8)
        for x in (-2.62, -2.42, -2.22, -0.86, -0.66, -0.46):
            m.box("paint:fff8e6", x - 0.075, s * 0.72 - 0.03, 0.02, x + 0.075, s * 0.72 + 0.03, 0.17, b=0.02)
    for i in range(6):
        z = 1.55 * (i + 1) / 6
        m.box(("wallTile:f5cf3a", "wallTile:3f9ad0")[i % 2], -2.78 + i * 0.3, -0.56, 0.0, -2.48 + i * 0.3, 0.56, z)
    m.box("wallTile:f5cf3a", -0.98, -0.56, 1.35, 0.03, 0.56, 1.55)
    bed = [(0, 1.55), (0.22, 1.5), (2.45, 0.42), (2.8, 0.33), (3.42, 0.31)]
    m.prism(STEEL, bed + [(x, z - 0.07) for x, z in reversed(bed)], -0.56, 0.56)
    m.prism(RIM, [(-0.02, 2.5), (0.7, 2.5), (0.62, 2.78), (0.0, 2.84)], -0.56, 0.56)
    m.box(STEEL, 0.0, -0.56, 2.18, 0.05, 0.56, 2.23)
    m.sweep("rubber:3a4146", [(-2.82, 0, 1.9), (-3.02, 0.05, 1.6), (-3.06, 0, 1.3)], 0.035, 6)


@model("play_frame", ao=1.0)
def play_frame(m):
    """The swing frame: two A-frames and a beam 2.42 m up, 4 m long."""
    for x in (-1.9, 1.9):
        for s in (-1, 1):
            m.sweep("metal:@frame=e0483e", [(x, s * 0.95, 0), (x, 0.0, 2.44)], 0.05, 10)
        m.sweep("metal:@frame=e0483e", [(x, -0.52, 1.1), (x, 0.52, 1.1)], 0.035, 8)
    m.sweep("metal:@beam=f5cf3a", [(-2.05, 0, 2.42), (2.05, 0, 2.42)], 0.06, 10)
    for x in (-1.12, -0.6, 0.6, 1.12):
        m.cyl("metal:8a9298", x, 0, 2.3, 0.03, 0.08, seg=8)


@model("play_seat", ground=False, ao=0.5)
def play_seat(m):
    """A swing's seat on its chains, hung from the origin; the seat's top is 1.8 m below."""
    for x in (-0.26, 0.26):
        m.cyl("metal:aeb6ba", x, 0, -1.79, 0.013, 1.72, seg=5)
        with m.shade(0):
            for k in range(11):
                m.ball("metal:c9d0d4", x, 0, -0.16 - k * 0.155, 0.026, 4, 2, 1.6)
    m.prism("plastic:@seat=2f7f86", [(-0.3, -1.8), (-0.2, -1.84), (0.2, -1.84), (0.3, -1.8), (0.3, -1.76), (0.2, -1.8), (-0.2, -1.8), (-0.3, -1.76)], -0.12, 0.12)


@model("play_pivot", ao=0.6)
def play_pivot(m):
    """The see-saw's stand and the two half tyres that catch its ends."""
    for y in (-0.2, 0.2):
        m.prism("metal:@frame=2f8f9c", [(-0.42, 0), (0.42, 0), (0.09, 0.66), (-0.09, 0.66)], y - 0.03, y + 0.03)
    m.cyl("metal:c9d0d4", 0, -0.27, 0.6, 0.04, 0.54, seg=10, axis="y")
    for x in (-1.62, 1.62):
        with m.at(x, 0, 0, rx=90):
            m.lathe("rubber:33393d", [(0.2, -0.1), (0.27, -0.07), (0.27, 0.07), (0.2, 0.1), (0.14, 0.07), (0.14, -0.07), (0.2, -0.1)], 14, 0, 180)


@model("play_plank", ground=False, ao=0.5)
def play_plank(m):
    """The see-saw's plank, 3.8 m long, turning about the origin, with two seats and handles."""
    m.box("wood:@plank=e8743a", -1.9, -0.14, 0.03, 1.9, 0.14, 0.09, b=0.015)
    for s in (-1, 1):
        m.box("plastic:@seat=f5cf3a", min(s * 1.35, s * 1.78), -0.19, 0.09, max(s * 1.35, s * 1.78), 0.19, 0.13, b=0.012)
        m.sweep("metal:c9d0d4", [(s * 1.12, -0.17, 0.09), (s * 1.12, -0.17, 0.44), (s * 1.12, 0.17, 0.44), (s * 1.12, 0.17, 0.09)], 0.02, 7)


@model("play_wheel", ground=False, ao=0.7)
def play_wheel(m):
    """A merry-go-round, 2.4 m across: a ribbed deck, a ring bench with a gap, coloured hoops, a hand wheel."""
    m.lathe("metal:c9d0d4", [(0, 0.14), (1.16, 0.14), (1.2, 0.17), (1.2, 0.22), (0, 0.22)], 28)
    for i in range(8):
        c = ("plastic:e0483e", "plastic:f5cf3a", "plastic:3f9ad0", "plastic:54b26a")[i % 4]
        a0 = i * 45 + 2
        m.lathe(c, [(0.3, 0.222), (1.14, 0.222), (1.14, 0.232), (0.3, 0.232)], 4, a0, a0 + 41)
    m.lathe("plastic:@seat=2f8f9c", [(0.56, 0.5), (0.9, 0.5), (0.92, 0.53), (0.9, 0.56), (0.56, 0.56), (0.56, 0.5)], 24)
    for i in range(4):
        a = i * TAU / 4 + TAU / 8
        c, s = math.cos(a), math.sin(a)
        m.sweep("metal:@frame=e0483e", [(1.1 * c, 1.1 * s, 0.2), (1.12 * c, 1.12 * s, 0.75), (0.95 * c, 0.95 * s, 0.95), (0.4 * c, 0.4 * s, 0.98), (0, 0, 0.98)], 0.028, 7)
        m.cyl("metal:c9d0d4", 0.74 * c, 0.74 * s, 0.22, 0.03, 0.28, seg=7)
    m.cyl("metal:c9d0d4", 0, 0, 0.0, 0.08, 1.0, seg=10)


@model("play_dome", ao=0.9)
def play_dome(m):
    """A climbing dome, 3.2 m across and 1.6 m high: three rings of steel tube and coloured ropes between them."""
    R = 1.6
    rows = [(0, 10), (30, 10), (58, 5)]
    pts = []
    for k, (e, n) in enumerate(rows):
        t = math.radians(e)
        pts.append([(R * math.cos(t) * math.cos(TAU * (i + 0.5 * (k % 2)) / n), R * math.cos(t) * math.sin(TAU * (i + 0.5 * (k % 2)) / n), R * math.sin(t)) for i in range(n)])
    top = (0, 0, R)
    blue, red, gold = "metal:3f8fd0", "metal:e0483e", "metal:f5cf3a"
    tube = lambda c, a, b: m.sweep(c, [a, b], 0.026, 5, caps=False)  # noqa: E731
    for i in range(10):
        tube(blue, pts[1][i], pts[1][(i + 1) % 10])
        tube(red, pts[0][i], pts[1][i])
        tube(gold, pts[0][(i + 1) % 10], pts[1][i])
    for i in range(5):
        tube(blue, pts[2][i], pts[2][(i + 1) % 5])
        tube(red, pts[2][i], pts[1][(2 * i - 1) % 10])
        tube(red, pts[2][i], pts[1][2 * i])
        tube(gold, pts[2][i], top)
    with m.shade(0):
        for q in pts[1] + pts[2] + [top]:
            m.ball("plastic:30383e", *q, 0.05, 6, 3)


def spring(m):
    """The coil and foot of a spring rider."""
    m.cyl("metal:8a9298", 0, 0, 0, 0.19, 0.03, seg=12)
    m.sweep("rubber:30383e", [(0.12 * math.cos(i * TAU / 9), 0.12 * math.sin(i * TAU / 9), 0.03 + 0.3 * i / 27) for i in range(28)], 0.022, 5)


@model("rider_duck", ground=False, ao=0.5)
def rider_duck(m):
    """A spring rider shaped like a duck, facing +x; its seat is 0.56 m up."""
    spring(m)
    body = [(-0.52, 0.62), (-0.36, 0.36), (0.3, 0.33), (0.5, 0.52), (0.44, 0.72), (0.5, 0.86), (0.44, 1.06), (0.26, 1.1), (0.14, 0.98),
            (0.16, 0.76), (0.04, 0.6), (-0.28, 0.58), (-0.42, 0.72)]
    for s in (-1, 1):
        m.prism("plastic:@skin=f5cf3a", body, s * 0.17 - 0.03, s * 0.17 + 0.03, b=0.01)
        m.prism("plastic:f08a30", [(0.48, 0.86), (0.66, 0.88), (0.64, 0.95), (0.48, 0.98)], s * 0.17 - 0.032, s * 0.17 + 0.032)
        m.cyl("dark:22282d", 0.34, s * 0.2, 0.98, 0.035, s * 0.012, seg=10, axis="y")
    seat(m)


def seat(m):
    """The seat board, the handle and the foot bar every rider has."""
    m.box("plastic:30383e", -0.26, -0.16, 0.5, 0.06, 0.16, 0.56, b=0.02)
    m.cyl("metal:c9d0d4", 0.2, -0.32, 0.86, 0.018, 0.64, seg=7, axis="y")
    m.cyl("metal:c9d0d4", 0.1, -0.32, 0.42, 0.018, 0.64, seg=7, axis="y")


@model("rider_boat", ground=False, ao=0.5)
def rider_boat(m):
    """A spring rider shaped like a little boat with a sail, facing +x."""
    spring(m)
    hull = [(-0.55, 0.62), (-0.42, 0.34), (0.38, 0.34), (0.66, 0.66), (0.3, 0.6), (-0.3, 0.6)]
    for s in (-1, 1):
        m.prism("plastic:@skin=3f8fd0", hull, s * 0.17 - 0.03, s * 0.17 + 0.03, b=0.01)
        m.prism("plastic:ffffff", [(-0.4, 0.44), (0.42, 0.44), (0.47, 0.5), (-0.43, 0.5)], s * 0.17 - 0.034, s * 0.17 + 0.034)
        m.prism("plastic:e0483e", [(0.28, 0.62), (0.52, 0.7), (0.3, 1.18)], s * 0.17 - 0.02, s * 0.17 + 0.02)
    seat(m)
