"""The Hijaz quarter of Makkah (PLAY-033): old merchants' houses with carved timber bays (rawasheen), the covered souq, a
quarter mosque, a cloth workshop, a coffee-pot monument and a high-speed railway station. From photos of the old houses
of the Hijaz and of the railway's stations (reference/reference.md). No lettering, no living things in the ornament."""
import math

from envkit import arc, arch_outline, model, rrect
from gelam_set import crescent, star
from haram_set import crest, moulding, portal
from madinah_set import collar
from street_set import lantern

WALL, WOOD, DEEP = "plaster:@wall=f2ead8", "wood:@wood=6b4429", "wood:@wood2=4a2e1c"
STONE, TRIM, PANE, GOLD = "marble:d9cdb4", "plaster:e6dac0", "pane:23303a", "gold:dca845"
STEEL, BLACK = "metal:7d858b", "plastic:23282b"


# ---------------------------------------------------------------------- the timber work
@model("rawshan", ground=False, ao=0.8)
def rawshan(m):
    """A carved timber bay, 2.4 m wide, 3.1 m high, standing 0.75 m out of the wall at y = 0; z = 0 is its floor."""
    w, d = 1.2, 0.75
    for k, (q, z0) in enumerate(((0.35, -0.62), (0.62, -0.42), (0.9, -0.2))):
        m.box(DEEP if k % 2 else WOOD, -w * (0.72 + 0.1 * k), -d * q, z0, w * (0.72 + 0.1 * k), 0, z0 + 0.22)
    m.box(WOOD, -w, -d, 0, w, 0, 2.75)
    m.box(DEEP, -w - 0.08, -d - 0.08, -0.02, w + 0.08, 0, 0.09)
    m.box(DEEP, -w - 0.07, -d - 0.07, 0.98, w + 0.07, 0, 1.1)
    m.box(DEEP, -w - 0.12, -d - 0.12, 2.62, w + 0.12, 0, 2.76)
    m.prism(WOOD, [(-d - 0.3, 2.76), (0, 2.76), (0, 3.1), (-d - 0.12, 2.9)], -w - 0.28, w + 0.28, plane="yz")
    n = 3
    for i in range(n):  # the lattice windows and the panels under them
        cx = -w + (i + 0.5) * 2 * w / n
        m.card("artLit:rawshan_wood", cx, -d - 0.006, 1.86, 2 * w / n - 0.13, 1.44)
        m.box(DEEP, cx - 0.31, -d - 0.03, 0.2, cx + 0.31, -d, 0.86)
        with m.fine():
            star(m, cx, -d - 0.03, 0.53, 0.2, "wood:@wood=6b4429")
    for s in (-1, 1):
        p = [(s * (w + 0.006), y, z) for y, z in ((-d + 0.06, 1.14), (-0.05, 1.14), (-0.05, 2.58), (-d + 0.06, 2.58))]
        m.quad("artLit:rawshan_wood", *(p if s > 0 else [p[1], p[0], p[3], p[2]]))
    with m.fine():  # the fringe of drops under the eaves
        for i in range(12):
            x = -w - 0.2 + (i + 0.5) * (2 * w + 0.4) / 12
            m.prism(DEEP, [(x - 0.09, 2.78), (x, 2.6), (x + 0.09, 2.78)], -d - 0.29, -d - 0.25)


@model("rawshan_tall", ground=False, ao=0.8)
def rawshan_tall(m):
    """Two bays in one, storey over storey (6.7 m), as on the great merchants' houses."""
    m.use("rawshan", 0, 0, 0)
    m.use("rawshan", 0, 0, 3.55)
    m.box(WOOD, -1.05, -0.62, 2.9, 1.05, 0, 3.6)


@model("hij_window", ground=False, ao=0.6)
def hij_window(m):
    """A round-headed window with louvred shutters, 1.1 m wide, 2.15 m high; z = 0 is its sill."""
    out = arch_outline(-0.68, 0.68, -0.1, 1.6, "round", 5)
    m.prism(TRIM, out, -0.07, 0.02, holes=[arch_outline(-0.55, 0.55, 0, 1.6, "round", 5)])
    m.prism(WOOD, arch_outline(-0.55, 0.55, 0, 1.6, "round", 5), -0.02, 0.0)
    m.box(TRIM, -0.76, -0.14, -0.14, 0.76, 0, -0.02)
    m.box(DEEP, -0.03, -0.05, 0, 0.03, 0, 1.6)
    m.box(DEEP, -0.55, -0.05, 1.56, 0.55, 0, 1.63)
    m.card(PANE, -0.275, -0.026, 1.1, 0.36, 0.72)
    m.card(PANE, 0.275, -0.026, 1.1, 0.36, 0.72)
    with m.fine():
        for k in range(6):
            m.box(DEEP, -0.5, -0.04, 0.08 + k * 0.1, 0.5, 0, 0.12 + k * 0.1)


@model("hij_pane", ground=False, ao=0.6)
def hij_pane(m):
    """The same window in a few flat pieces, for side walls and backs."""
    m.prism(TRIM, arch_outline(-0.7, 0.7, -0.12, 1.6, "round", 3), -0.06, 0.0)
    m.card(WOOD, 0, -0.065, 0.8, 1.1, 1.6)
    m.card("pane:2a3238", 0, -0.07, 1.1, 0.8, 0.72)


@model("hij_door", ground=False, ao=0.8)
def hij_door(m):
    """The carved double door of a house in its stone arch, 2.4 m wide, 3.6 m high."""
    m.prism(STONE, portal(1.35, 3.75, 0.85, 2.2, 1.0, 8), -0.14, 0.02)
    moulding(m, TRIM, 0.85, 0.16, 2.2, -0.2, -0.12, rise=1.0, n=8)
    m.box(WOOD, -0.85, -0.03, 0, 0.85, 0.01, 2.25)
    m.prism(DEEP, arch_outline(-0.85, 0.85, 2.2, 2.21, "pointed", 8, rise=0.85), -0.03, 0.01)
    for s in (-1, 1):
        for z0, z1 in ((0.2, 0.75), (0.9, 1.45), (1.6, 2.1)):
            m.box(DEEP, s * 0.43 - 0.3, -0.055, z0, s * 0.43 + 0.3, -0.02, z1)
    m.box(DEEP, -0.04, -0.07, 0, 0.04, 0, 2.25)
    m.box(STONE, -1.5, -0.55, 0, 1.5, 0, 0.14)
    m.box(TRIM, -1.45, -0.26, 3.75, 1.45, 0, 3.9)
    with m.fine():
        for s in (-1, 1):
            m.ball(GOLD, s * 0.12, -0.09, 1.15, 0.045, 8, 6)
            star(m, s * 1.1, -0.14, 3.2, 0.13, GOLD)


@model("hij_shop", ground=False, ao=1.0)
def hij_shop(m):
    """A souq shop, 3 m wide, 3.5 m high: folding timber shutters, a blind (recolour "awning"), a board, and the shop itself, a
    room NICHE m deep behind the wall (shell() leaves the hole): lime-washed, a wooden ceiling with a lamp, a stone floor."""
    m.box(DEEP, -1.5, -0.1, 0, -1.36, 0.02, 3.0)
    m.box(DEEP, 1.36, -0.1, 0, 1.5, 0.02, 3.0)
    m.box(DEEP, -1.5, -0.12, 2.86, 1.5, 0.02, 3.0)
    room = "shop:@room=efe2c8"
    m.box(room, -1.36, NICHE - 0.02, 0.12, 1.36, NICHE, 3.0)
    for s in (-1, 1):
        m.box(room, min(s * 1.36, s * 1.34), 0.02, 0.12, max(s * 1.36, s * 1.34), NICHE, 3.0)
    m.box("shop:8a5f3a", -1.36, 0.02, 2.9, 1.36, NICHE, 3.0)
    for k in range(4):
        m.box("shop:5a3a24", -1.15 + k * 0.7, 0.02, 2.82, -1.05 + k * 0.7, NICHE, 2.9)
    m.box("lamp:fff1d0", -0.35, 0.8, 2.79, 0.35, 0.92, 2.82)
    m.box("limestone:cdbb98", -1.36, -0.06, 0, 1.36, NICHE, 0.12)
    for s in (-1, 1):
        with m.at(s * 1.36, -0.1, 0.02, rz=s * 62):
            a, b = sorted((0, -s * 0.62))
            m.box(WOOD, a, -0.045, 0, b, 0, 2.8)
            for z0, z1 in ((0.15, 0.85), (1.0, 1.75), (1.9, 2.65)):
                m.box(DEEP, a + 0.08, -0.06, z0, b - 0.08, 0.012, z1)
    m.box("paint:@sign=5a3a22", -1.5, -0.2, 3.02, 1.5, 0, 3.52, b=0.02)
    for i in range(6):
        x0 = -1.5 + i * 0.5
        c = "plastic:@awning=b5432f" if i % 2 else "plastic:f1e6cf"
        m.loft(c, [[(x0, -0.16, 3.0), (x0 + 0.5, -0.16, 3.0), (x0 + 0.5, -0.16, 2.96), (x0, -0.16, 2.96)],
                   [(x0, -1.35, 2.5), (x0 + 0.5, -1.35, 2.5), (x0 + 0.5, -1.35, 2.46), (x0, -1.35, 2.46)]])
        m.box(c, x0, -1.36, 2.28, x0 + 0.5, -1.33, 2.5)


# ---------------------------------------------------------------------- the houses
NICHE = 1.9  # how deep a shop goes into its house


def shell(m, w, h, d=9.0, lines=(), shops=()):
    """The white walls of a house 2w wide (front at y = 0), its roof parapet with a crest, and the timber lines in the walls.
    `shops`: where along the front a shop's room is cut out of the ground floor."""
    y0 = NICHE if shops else 0
    m.box(WALL, -w, 0, 3.0 if shops else 0, w, d, h)
    if shops:
        m.box(WALL, -w, y0, 0, w, d, 3.0)
    m.box(STONE, -w - 0.03, y0 - 0.04, 0, w + 0.03, d + 0.03, 0.45)
    edges = [-w] + [e for u in shops for e in (u - 1.36, u + 1.36)] + [w]
    for a, b in zip(edges[::2], edges[1::2]) if shops else ():
        m.box(WALL, a, 0, 0, b, y0, 3.0)
        m.box(STONE, a - 0.03 if a == -w else a, -0.04, 0, b + 0.03 if b == w else b, y0, 0.45)
    for z in lines:
        m.box(DEEP, -w - 0.02, -0.03, z, w + 0.02, d + 0.02, z + 0.09)
    m.box(TRIM, -w - 0.08, -0.1, h - 0.16, w + 0.08, d + 0.08, h + 0.02)
    crest(m, -w, w, 0.12, h, max(4, round(2 * w / 0.75)), 0.6)
    for s in (-1, 1):
        with m.at(s * (w - 0.12), d / 2, 0, rz=90):
            crest(m, -d / 2, d / 2, 0, h, round(d / 1.1), 0.6)


def windows(m, w, d, levels):
    """Plain shuttered windows on the two side walls and the back, for the sides seen across a yard."""
    for z in levels:
        for s in (-1, 1):
            with m.at(s * w, d / 2, z, rz=s * 90):
                m.use("hij_pane", -d / 4, 0, 0)
                m.use("hij_pane", d / 4, 0, 0)
        with m.at(0, d, z, rz=180):
            m.use("hij_pane", -w / 2, 0, 0)
            m.use("hij_pane", w / 2, 0, 0)


def vents(m, w, z, n):
    """The row of small round-headed openings under the roof."""
    for i in range(n):
        x = -w + (i + 0.5) * 2 * w / n
        m.prism(DEEP, arch_outline(x - 0.26, x + 0.26, z, z + 0.5, "round", 4), -0.02, 0.0)
        with m.fine():
            m.prism(TRIM, arch_outline(x - 0.36, x + 0.36, z - 0.08, z + 0.5, "round", 4), -0.05, 0.0, holes=[arch_outline(x - 0.26, x + 0.26, z, z + 0.5, "round", 4)])


@model("hijazi_a", ao=1.6, ao_gain=0.65)
def hijazi_a(m):
    """6.4 m wide, three storeys: two shops, a pair of timber bays joined by a long balcony, windows over them."""
    w = 3.2
    shell(m, w, 12.2, lines=(4.0, 8.0), shops=(-1.58, 1.58))
    for s in (-1, 1):
        m.use("hij_shop", s * 1.58, 0, 0)
        m.use("rawshan", s * 1.75, 0, 4.7)
        m.use("hij_window", s * 1.75, 0, 8.7)
    m.box(WOOD, -0.55, -0.6, 4.5, 0.55, 0, 4.66)
    m.box(DEEP, -0.55, -0.6, 5.5, 0.55, -0.52, 5.62)
    for k in range(5):
        m.box(WOOD, -0.44 + k * 0.2, -0.58, 4.66, -0.38 + k * 0.2, -0.54, 5.5)
    m.use("hij_window", 0, 0, 4.75, sx=0.72)
    m.use("hij_window", 0, 0, 8.7, sx=0.8)
    vents(m, w - 0.3, 11.2, 6)
    windows(m, w, 9.0, (8.7,))


@model("hijazi_b", ao=1.6, ao_gain=0.65)
def hijazi_b(m):
    """5.6 m wide, four storeys: the door in its arch, one great bay two storeys high, shuttered windows beside it."""
    w = 2.8
    shell(m, w, 15.4, lines=(3.95, 7.6, 11.4))
    m.use("hij_door", -1.1, 0, 0)
    m.use("hij_window", 1.55, 0, 1.2, sx=0.85)
    m.use("rawshan_tall", 0.75, 0, 4.7, sx=1.12)
    for z in (4.9, 8.4):
        m.use("hij_window", -1.75, 0, z, sx=0.85)
    m.use("rawshan", 0, 0, 12.0, sx=1.5, sz=0.8)
    vents(m, w - 0.3, 14.65, 5)
    windows(m, w, 9.0, (8.4, 12.2))


@model("hijazi_c", ao=1.6, ao_gain=0.65)
def hijazi_c(m):
    """7.6 m wide, three storeys and a timber summer room on the roof: a shop, the door, three bays."""
    w = 3.8
    shell(m, w, 11.4, lines=(3.95, 7.5), shops=(-1.95,))
    m.use("hij_shop", -1.95, 0, 0)
    m.use("hij_door", 1.7, 0, 0)
    for x in (-2.3, 2.3):
        m.use("rawshan", x, 0, 4.65)
        m.use("rawshan", x, 0, 8.05, sz=0.92)
    for z in (4.95, 8.4):
        m.use("hij_window", 0, 0, z, sx=1.1)
        m.prism(DEEP, [(math.cos(math.radians(a)) * 0.24, z + 2.55 + math.sin(math.radians(a)) * 0.24) for a in range(0, 360, 36)], -0.02, 0.0)
    windows(m, w, 9.0, (8.4,))
    y0, y1, z = 2.4, 8.4, 11.4  # the summer room: a box of lattice under a wide eave
    m.box(WOOD, -2.6, y0, z, 2.6, y1, z + 2.7)
    for i in range(5):
        m.card("artLit:rawshan_wood", -2.08 + i * 1.04, y0 - 0.01, z + 1.6, 0.9, 1.7)
    for s in (-1, 1):
        for i in range(5):
            y = y0 + 0.6 + i * 1.2
            q = [(s * 2.61, y - 0.5, z + 0.75), (s * 2.61, y + 0.5, z + 0.75), (s * 2.61, y + 0.5, z + 2.45), (s * 2.61, y - 0.5, z + 2.45)]
            m.quad("artLit:rawshan_wood", *(q if s > 0 else [q[1], q[0], q[3], q[2]]))
    m.box(DEEP, -3.0, y0 - 0.4, z + 2.7, 3.0, y1 + 0.4, z + 2.86)


@model("bayt_kabir", ao=2.4, ao_gain=0.65)
def bayt_kabir(m):
    """A great merchant's house, 19 m wide, 14 m deep, four storeys: cream walls with carved bands, rows of round-headed
    windows, two timber towers of bays, a stair to the door, a summer room on the roof. Front to -Y at y = 0."""
    w, d, h = 9.5, 14.0, 17.6
    shell(m, w, h, d, lines=(4.6, 9.0, 13.4))
    for rz, cx, cy, half in ((0, 0, 0, w), (90, w, d / 2, d / 2), (-90, -w, d / 2, d / 2), (180, 0, d, w)):
        with m.at(cx, cy, 0, rz=rz):
            for z in (4.0, 8.4, 12.8):
                m.quad("art:girih_band", (-half, -0.02, z), (half, -0.02, z), (half, -0.02, z + 0.52), (-half, -0.02, z + 0.52))
            n = 6 if half > 8 else 5
            for z in (1.2, 5.6, 10.0, 14.2):
                for i in range(n):
                    x = -half + (i + 0.5) * 2 * half / n
                    if rz == 0 and (abs(abs(x) - 4.75) < 1.4 or (abs(x) < 2 and z < 2)):
                        continue
                    if rz != 180:
                        m.use("hij_window" if rz == 0 else "hij_pane", x, 0, z)
    for s in (-1, 1):
        for z in (5.2, 8.75, 12.3):
            m.use("rawshan", s * 4.75, 0, z, sx=1.25, sy=1.25)
        for z in (7.9, 11.45):
            m.box(WOOD, s * 4.75 - 1.4, -0.8, z, s * 4.75 + 1.4, 0, z + 0.9)
        m.box(WOOD, s * 4.75 - 1.15, -0.55, 4.0, s * 4.75 + 1.15, 0, 4.6)
    m.use("hij_door", 0, 0, 0.62, sx=1.35, sz=1.08)
    for k in range(4):
        m.box(STONE, -2.6 + k * 0.12, -2.4 + k * 0.42, 0, 2.6 - k * 0.12, 0, 0.155 * (k + 1))
    for s in (-1, 1):
        m.box(STONE, s * 2.95 - 0.35, -2.7, 0, s * 2.95 + 0.35, 0, 0.95, b=0.03)
        m.lathe(TRIM, [(0, 0.95), (0.2, 0.95), (0.24, 1.1), (0.34, 1.35), (0.3, 1.5), (0, 1.5)], 10, cx=s * 2.95, cy=-2.35)
        m.ball("leaf:4f8f3c", s * 2.95, -2.35, 1.72, 0.36, 8, 6)
    y0, y1 = 4.0, 11.5
    m.box(WOOD, -4.5, y0, h, 4.5, y1, h + 3.0)
    for rz, cx, cy, half, n in ((0, 0, y0, 4.5, 8), (90, 4.5, (y0 + y1) / 2, 3.75, 7), (-90, -4.5, (y0 + y1) / 2, 3.75, 7), (180, 0, y1, 4.5, 8)):
        with m.at(cx, cy, h, rz=rz):
            for i in range(n):
                m.card("artLit:rawshan_wood", -half + (i + 0.5) * 2 * half / n, -0.02, 1.85, 2 * half / n - 0.14, 1.9)
    m.box(DEEP, -5.0, y0 - 0.5, h + 3.0, 5.0, y1 + 0.5, h + 3.2)


# ---------------------------------------------------------------------- the souq
@model("bab_gate", ao=2.0, ao_gain=0.65)
def bab_gate(m):
    """The gate of the quarter: a pointed arch 6 m wide between two round towers of cut stone, crested, 9.5 m high."""
    m.prism("concrete:cdbb98", portal(4.0, 8.6, 3.0, 3.4, 1.15, 10), -0.9, 0.9)
    for f in (0, 180):
        with m.at(rz=f):
            moulding(m, STONE, 3.0, 0.5, 3.4, -1.08, -0.88, rise=1.15, n=10)
            m.box("paint:3f7f78", -1.9, -0.98, 7.35, 1.9, -0.88, 8.25)
            m.box(STONE, -4.0, -1.05, 8.4, 4.0, -0.8, 8.6)
            for s in (-1, 1):
                star(m, s * 3.1, -0.92, 6.6, 0.42, GOLD)
    crest(m, -4, 4, 0, 8.6, 9, 0.9)
    for s in (-1, 1):
        m.lathe("concrete:cdbb98", [(1.75, 0), (1.55, 1.0), (1.45, 8.6), (1.7, 8.9), (1.7, 9.3), (1.45, 9.3), (1.45, 9.0), (0, 9.0)], 16, cx=s * 5.3)
        m.lathe(STONE, [(1.52, 6.8), (1.62, 6.9), (1.62, 7.1), (1.52, 7.2)], 16, cx=s * 5.3)
        for k in range(8):
            a = math.radians(k * 45)
            m.cbox("concrete:cdbb98", s * 5.3 + 1.56 * math.cos(a), 1.56 * math.sin(a), 9.6, 0.5, 0.24, 0.6, rz=k * 45 + 90)
        for f in (-1, 1):
            m.prism(PANE, [(s * 5.3 + x, z) for x, z in arch_outline(-0.18, 0.18, 3.6, 4.6, "pointed", 3)], f * 1.5 - 0.03, f * 1.5 + 0.03)


@model("souq_roof", ao=2.6, ao_gain=0.55)
def souq_roof(m):
    """One bay of the covered souq, 6.4 m along the lane (x) and 9.4 m across (y): timber posts and trusses, slatted boards
    with light between them, dyed cloths (recolour "cloth"), lanterns."""
    for s in (-1, 1):
        for x in (-3.2, 3.2):
            m.box(WOOD, x - 0.11, s * 4.45 - 0.11, 0.25, x + 0.11, s * 4.45 + 0.11, 5.2)
            m.box(STONE, x - 0.2, s * 4.45 - 0.2, 0, x + 0.2, s * 4.45 + 0.2, 0.3, b=0.02)
            m.sweep(DEEP, [(x, s * 4.4, 4.2), (x, s * 3.5, 5.15)], 0.07, 4)
        m.box(WOOD, -3.3, s * 4.45 - 0.1, 5.1, 3.3, s * 4.45 + 0.1, 5.32)
    for x in (-3.2, 0, 3.2):
        m.box(WOOD, x - 0.09, -4.55, 5.3, x + 0.09, 4.55, 5.5)
        for s in (-1, 1):
            m.sweep(WOOD, [(x, s * 4.5, 5.5), (x, 0, 6.9)], 0.08, 4)
        m.box(WOOD, x - 0.07, -0.07, 5.5, x + 0.07, 0.07, 6.85)
    m.box(DEEP, -3.35, -0.12, 6.85, 3.35, 0.12, 7.02)
    n = 8
    for s in (-1, 1):
        for i in range(n):
            a, b = (i + 0.12) / n, (i + 0.78) / n
            p = lambda t: (s * 4.75 * (1 - t), 5.52 + 1.45 * t)  # noqa: E731
            (ya, za), (yb, zb) = p(a), p(b)
            m.loft("wood:9a7348" if i % 2 else "wood:8a653e", [[(-3.2, ya, za), (-3.2, yb, zb), (-3.2, yb, zb + 0.05), (-3.2, ya, za + 0.05)], [(3.2, ya, za), (3.2, yb, zb), (3.2, yb, zb + 0.05), (3.2, ya, za + 0.05)]])
    for k, x in enumerate((-1.6, 1.6)):  # a dyed cloth slung under each half
        pts = [(y, 5.25 - 0.55 * math.cos(y / 4.4 * math.pi / 2)) for y in [-4.4 + i * 1.1 for i in range(9)]]
        for (y0, z0), (y1, z1) in zip(pts, pts[1:]):
            c = "plastic:@cloth=c65a3a" if k else "plastic:@cloth2=e8c26a"
            m.loft(c, [[(x - 0.8, y0, z0), (x - 0.8, y1, z1), (x - 0.8, y1, z1 + 0.012), (x - 0.8, y0, z0 + 0.012)], [(x + 0.8, y0, z0), (x + 0.8, y1, z1), (x + 0.8, y1, z1 + 0.012), (x + 0.8, y0, z0 + 0.012)]])
    for y in (-2.2, 2.2):
        lantern(m, 0, y, 5.3, 1.25)


@model("spice_sacks", ao=0.6)
def spice_sacks(m):
    """Open sacks of spices, 2.6 m by 1.1 m, heaped to a point."""
    cols = ("b5471f", "d99a1e", "7a4a22", "c2352b", "8a9a3a", "e3c06a", "5a2f1f", "d9742a")
    for k, c in enumerate(cols):
        x, y = -0.98 + (k % 4) * 0.65, -0.28 + (k // 4) * 0.58
        z = 0.0 if k < 4 else 0.22
        if z:
            m.box(WOOD, x - 0.33, y - 0.27, 0, x + 0.33, y + 0.3, 0.22)
        m.lathe("plaster:cbb58a", [(0.22, z), (0.28, z + 0.12), (0.27, z + 0.36), (0.29, z + 0.42), (0.25, z + 0.44)], 10, cx=x, cy=y)
        m.lathe("paint:" + c, [(0.255, z + 0.41), (0.12, z + 0.56), (0, z + 0.66)], 10, cx=x, cy=y)


@model("pottery_row", ao=0.6)
def pottery_row(m):
    """Water jars and lamps for sale on a low step, 2.4 m wide."""
    m.box(WOOD, -1.2, -0.35, 0, 1.2, 0.35, 0.16, b=0.01)
    for k, (x, s, c) in enumerate(((-0.95, 1, "b8693f"), (-0.45, 0.75, "c98a58"), (0.05, 1.15, "a85a36"), (0.55, 0.8, "3f7f78"), (0.98, 1, "c07a4a"))):
        m.lathe("paint:" + c, [(0, 0.16), (0.11 * s, 0.16), (0.24 * s, 0.16 + 0.28 * s), (0.2 * s, 0.16 + 0.48 * s), (0.08 * s, 0.16 + 0.6 * s), (0.08 * s, 0.16 + 0.68 * s), (0.12 * s, 0.16 + 0.74 * s), (0, 0.16 + 0.7 * s)], 12, cx=x, cy=(k % 2) * 0.12 - 0.05)


@model("rug_stack", ao=0.6)
def rug_stack(m):
    """Rolled and folded carpets, 2.2 m wide."""
    for k, c in enumerate(("8c2f2a", "2f4f6f", "b5832f", "6a2f4a", "3f6f4a")):
        m.box("paint:" + c, -1.05, -0.4 + 0.01 * (k % 2), k * 0.11, 0.15, 0.4, k * 0.11 + 0.1, b=0.02)
        m.cyl("paint:" + c, 0.42 + (k % 3) * 0.27, 0.05 * (k % 2), 0, 0.12, 1.15 + 0.12 * (k % 3), seg=10)


@model("merkaz_bench", ao=0.6)
def merkaz_bench(m):
    """The high timber bench of a quarter's elders, 2.2 m wide, with a striped cushion; the seat is 0.5 m up, front to -Y."""
    for x in (-1.05, 1.05):
        for y in (-0.36, 0.36):
            m.box(WOOD, x - 0.05, y - 0.05, 0, x + 0.05, y + 0.05, 1.02 if y > 0 else 0.72)
        m.box(WOOD, x - 0.04, -0.4, 0.7, x + 0.04, 0.36, 0.77)
    m.box(WOOD, -1.05, -0.4, 0.33, 1.05, 0.38, 0.42)
    m.box(DEEP, -1.05, 0.33, 0.55, 1.05, 0.39, 1.0)
    for i in range(6):
        m.box("paint:a8322c" if i % 2 else "paint:e6d3a4", -1.0 + i / 3, -0.38, 0.42, -1.0 + (i + 1) / 3, 0.31, 0.5)


# ---------------------------------------------------------------------- the square
@model("stone_fountain", ao=1.0)
def stone_fountain(m):
    """A twelve-sided marble basin 7.2 m across; the game's water stands at 0.76 m, a bowl on a stem in the middle."""
    pts = lambda r, a=15: [(r * math.cos(math.radians(a + k * 30)), r * math.sin(math.radians(a + k * 30))) for k in range(12)]  # noqa: E731
    m.prism("marble:e9e1cf", pts(3.7), 0, 0.14, plane="xy")
    m.prism("marble:f1ece0", pts(3.55), 0.14, 0.78, plane="xy", holes=[pts(3.2)])
    m.prism("marble:e6dcc6", pts(3.68), 0.78, 0.9, plane="xy", holes=[pts(3.12)])
    for k in range(12):
        with m.at(rz=k * 30 + 90):
            m.box("paint:3f8f88", -0.66, -3.46, 0.3, 0.66, -3.42, 0.66)
            star(m, 0, -3.46, 0.48, 0.15, "marble:f6f1e4")
    m.lathe("marble:f6f1e4", [(0.55, 0.14), (0.42, 0.4), (0.26, 0.9), (0.34, 1.05), (0.24, 1.15), (0.5, 1.22), (1.02, 1.36), (1.06, 1.46), (0.94, 1.44), (0.3, 1.3), (0.16, 1.42), (0.14, 1.6), (0, 1.62)], 16)


@model("dallah", ao=1.8, ao_gain=0.55)
def dallah(m):
    """The coffee pot of welcome, 7 m high in brass on a stepped stone foot, with three cups round it; the spout points to -X."""
    b, b2 = "gold:d8a648", "gold:b98632"
    for k, (r, z) in enumerate(((5.0, 0), (4.3, 0.45), (3.5, 0.9))):
        m.lathe("marble:e6dcc6" if k % 2 else "marble:d8cbb0", [(r, z), (r, z + 0.45), (0, z + 0.45)], 24)
    z = 1.35
    m.lathe(b, [(1.55, z), (1.62, z + 0.15), (1.45, z + 0.3), (1.85, z + 1.1), (1.9, z + 1.7), (1.55, z + 2.5), (0.95, z + 3.2), (0.72, z + 3.75), (0.85, z + 4.35), (1.12, z + 4.75), (1.16, z + 4.9)], 24)
    m.lathe(b2, [(1.16, z + 4.88), (1.2, z + 5.0), (0.95, z + 5.25), (0.4, z + 5.7), (0.16, z + 6.05), (0.22, z + 6.25), (0.12, z + 6.4), (0.05, z + 6.9), (0, z + 7.0)], 20)
    for zz, r in ((0.95, 1.82), (1.75, 1.92), (3.1, 1.04), (3.75, 0.76)):
        m.lathe(b2, [(r - 0.02, z + zz - 0.07), (r + 0.06, z + zz), (r - 0.02, z + zz + 0.07)], 24)
    for k in range(12):
        with m.at(rz=k * 30):
            star(m, 0, -1.9, z + 1.35, 0.22, b2)
    m.loft(b, [[(-1.0, -0.12, z + 4.2), (-1.0, 0.12, z + 4.2), (-1.05, 0.34, z + 4.85), (-1.05, -0.34, z + 4.85)],
               [(-1.8, -0.1, z + 4.55), (-1.8, 0.1, z + 4.55), (-1.8, 0.24, z + 5.0), (-1.8, -0.24, z + 5.0)],
               [(-2.75, -0.02, z + 4.85), (-2.75, 0.02, z + 4.85), (-2.7, 0.05, z + 5.02), (-2.7, -0.05, z + 5.02)]])
    m.sweep(b2, [(0.95, 0, z + 4.6), (1.9, 0, z + 4.75), (2.45, 0, z + 4.2), (2.5, 0, z + 3.2), (2.2, 0, z + 2.4), (1.6, 0, z + 2.0)], 0.14, 8)
    for a in (200, 270, 340):
        x, y = 3.9 * math.cos(math.radians(a)), 3.9 * math.sin(math.radians(a))
        m.lathe("marble:f6f1e4", [(0.2, 0.9), (0.24, 0.95), (0.44, 1.5), (0.4, 1.5), (0.2, 1.05), (0, 1.02)], 14, cx=x, cy=y)
        m.lathe(GOLD, [(0.41, 1.36), (0.45, 1.4), (0.46, 1.5), (0.43, 1.51)], 14, cx=x, cy=y)


@model("neem_tree", ao=2.4, ao_gain=0.55)
def neem_tree(m):
    """A broad shade tree, 7.5 m high, in a round stone seat."""
    m.lathe(STONE, [(1.5, 0), (1.5, 0.42), (1.56, 0.42), (1.56, 0.5), (1.1, 0.5), (1.1, 0.4), (0, 0.4)], 20)
    m.sweep("wood:6a5138", [(0, 0, 0.3), (0.08, 0.05, 1.6), (0, 0, 2.8), (0.2, 0.1, 4.2)], 0.24, 8)
    k = 0
    for r, z, n, s in ((2.1, 4.3, 6, 1.35), (1.5, 5.6, 5, 1.35), (0.4, 6.5, 2, 1.25)):
        for i in range(n):
            a = math.radians(i * 360 / n + z * 40)
            x, y = r * math.cos(a), r * math.sin(a)
            k += 1
            with m.at(x, y, z + 0.25 * (k % 3), rz=k * 47, rx=(k % 4) * 9 - 12):
                with m.shade(25):
                    m.ball("leaf:%s" % ("4f8a3a", "5f9a42", "447a34")[k % 3], 0, 0, 0, s * (0.9 + 0.08 * (k % 3)), 9, 6, 0.72)
            if z < 5:
                m.sweep("wood:6a5138", [(0, 0, 2.7), (x * 0.6, y * 0.6, z - 0.3)], 0.1, 5)


# ---------------------------------------------------------------------- the quarter mosque
@model("hijaz_minaret", ao=1.8, ao_gain=0.6)
def hijaz_minaret(m):
    """A white minaret, 26 m high: a square foot, an octagon with one balcony, a slim top and a small dome."""
    m.box(WALL, -1.6, -1.6, 0, 1.6, 1.6, 9.0)
    m.box(STONE, -1.68, -1.68, 0, 1.68, 1.68, 0.6)
    m.box(TRIM, -1.75, -1.75, 8.7, 1.75, 1.75, 9.15)
    for k in range(4):
        with m.at(rz=k * 90):
            m.prism(PANE, arch_outline(-0.4, 0.4, 5.2, 7.0, "pointed", 4), -1.64, -1.59)
            m.quad("art:girih_band", (-1.6, -1.62, 7.95), (1.6, -1.62, 7.95), (1.6, -1.62, 8.4), (-1.6, -1.62, 8.4))
    a = dict(a0=22.5, a1=382.5)
    m.lathe(WALL, [(1.35, 9.15), (1.25, 15.5)], 8, **a)
    for z in (10.2, 12.0, 13.8):
        m.lathe(TRIM, [(1.34, z), (1.42, z + 0.06), (1.42, z + 0.24), (1.33, z + 0.3)], 8, **a)
    collar(m, 15.0, 1.2, 1.95, 8)
    m.lathe(WALL, [(0.92, 16.3), (0.85, 20.6), (1.05, 20.9), (1.05, 21.2), (0, 21.2)], 8, **a)
    for k in range(4):
        with m.at(rz=k * 90 + 45):
            m.prism(PANE, arch_outline(-0.22, 0.22, 17.4, 19.2, "pointed", 3), -0.86, -0.78)
    m.use("dome_small", 0, 0, 21.1, sx=0.98, sy=0.98, sz=1.7)


@model("quarter_mosque", ao=2.2, ao_gain=0.62)
def quarter_mosque(m):
    """The mosque of the quarter, 18 m wide, 15 m deep, its porch of three arches to -Y (the porch front at y = 0; the
    qibla wall is the back): white walls with a carved band, a crest, one great dome and four small ones, a minaret."""
    w, d, h = 9.0, 15.0, 6.6
    m.box(WALL, -w, 3.6, 0, w, d, h)
    m.box(STONE, -w - 0.05, 3.55, 0, w + 0.05, d + 0.05, 0.6)
    for rz, cx, cy, half in ((90, w, (d + 3.6) / 2, (d - 3.6) / 2), (-90, -w, (d + 3.6) / 2, (d - 3.6) / 2), (180, 0, d, w)):
        with m.at(cx, cy, 0, rz=rz):
            m.quad("art:girih_band", (-half, -0.02, 5.5), (half, -0.02, 5.5), (half, -0.02, 6.1), (-half, -0.02, 6.1))
            m.box(TRIM, -half, -0.14, 6.3, half, 0, h + 0.02)
            n = 3 if half < 7 else 5
            for i in range(n):
                x = -half + (i + 0.5) * 2 * half / n
                m.prism(TRIM, arch_outline(x - 0.8, x + 0.8, 1.3, 3.4, "pointed", 5), -0.08, 0.0, holes=[arch_outline(x - 0.6, x + 0.6, 1.45, 3.4, "pointed", 5)])
                m.prism(PANE, arch_outline(x - 0.6, x + 0.6, 1.45, 3.4, "pointed", 5), -0.02, 0.0)
                m.card("art:mashrabiya_white", x, -0.03, 2.42, 1.18, 1.94)
            crest(m, -half, half, 0.12, h, round(half * 2 / 0.75), 0.7)
    pw = 6.0  # the porch
    for i in (-1, 0, 1):
        with m.at(i * 4.0, 0.35, 0):
            m.prism(WALL, portal(2.0, 5.6, 1.5, 2.7, 1.2, 8), -0.35, 0.35)
            moulding(m, TRIM, 1.5, 0.22, 2.7, -0.42, -0.33, rise=1.2, n=8)
            m.box("marble:bdbdb6", -2.0, -0.4, 0, -1.5, 0.4, 0.5)
            m.box("marble:bdbdb6", 1.5, -0.4, 0, 2.0, 0.4, 0.5)
    for s in (-1, 1):
        with m.at(s * (pw - 0.35), 1.8, 0, rz=90):
            m.prism(WALL, portal(1.8, 5.6, 1.1, 2.7, 1.2, 8), -0.35, 0.35)
        star(m, s * 2.0, -0.01, 4.75, 0.3, GOLD)
    m.box(WALL, -pw, 0, 5.6, pw, 3.7, 6.0)
    m.box(TRIM, -pw - 0.12, -0.14, 5.45, pw + 0.12, 3.6, 5.62)
    crest(m, -pw, pw, 0.15, 6.0, 14, 0.7)
    m.use("hij_door", 0, 3.6, 0.1, sx=1.35, sz=1.1)
    for x in (-4.0, 4.0):
        m.use("hij_window", x, 3.6, 1.2)
    m.lathe(WALL, [(4.1, h), (4.1, h + 1.6), (4.25, h + 1.7), (4.25, h + 1.95), (4.0, h + 2.0)], 16, cx=0, cy=9.3)
    for k in range(8):
        with m.at(0, 9.3, h, rz=k * 45):
            m.prism(PANE, arch_outline(-0.35, 0.35, 0.35, 0.95, "round", 3), -4.08, -3.98)
    m.use("dome_paint", 0, 9.3, h + 1.55, sx=3.95, sy=3.95, sz=3.3)
    for x in (-6.7, 6.7):
        for y in (5.8, 12.8):
            m.use("dome_small", x, y, h, sx=1.35, sy=1.35, sz=1.4)
    m.use("hijaz_minaret", -w + 1.0, 2.2, 0)


# ---------------------------------------------------------------------- the workshop where cloth is embroidered
@model("cloth_hall", ao=2.4, ao_gain=0.6)
def cloth_hall(m):
    """An open workshop, 24 m wide, 12 m deep, 6.4 m high: five round arches to -Y, a lantern roof letting in the light."""
    w, d, h = 12.0, 12.0, 5.4
    m.box(WALL, -w, d - 0.3, 0, w, d, h)
    for s in (-1, 1):
        a, b = sorted((s * w, s * (w - 0.3)))
        m.box(WALL, a, 0, 0, b, d, h)
    for i in range(5):
        with m.at(-9.6 + i * 4.8, 0.2, 0):
            m.prism(WALL, portal(2.4, h, 1.95, 2.5, 0.9, 8), -0.2, 0.2)
            moulding(m, STONE, 1.95, 0.25, 2.5, -0.3, -0.18, rise=0.9, n=8)
    m.box("wood:8a653e", -w, 0, h, w, d, h + 0.22)
    m.box(TRIM, -w - 0.3, -0.3, h + 0.22, w + 0.3, d + 0.3, h + 0.5)
    crest(m, -w, w, -0.1, h + 0.5, 24, 0.6)
    for x in range(-10, 11, 4):
        m.box(WOOD, x - 0.1, 0.2, h - 0.35, x + 0.1, d - 0.3, h)
    for x in (-4, 4):  # pillars
        m.lathe("marble:e6dcc6", [(0.36, 0), (0.36, 0.3), (0.22, 0.45), (0.2, h - 0.7), (0.36, h - 0.4), (0.36, h - 0.35)], 12, cx=x, cy=6)
    for x in (-8, 0, 8):  # the finished hangings on the back wall
        m.box(DEEP, x - 1.7, d - 0.42, 4.55, x + 1.7, d - 0.3, 4.7)
        m.card("artLit:kiswah_curtain", x, d - 0.36, 2.55, 2.6, 4.0)
    for x in (-4, 4):
        m.card("artLit:kiswah_belt", x, d - 0.36, 3.2, 3.6, 0.95)
    for x in (-8, -4, 0, 4, 8):
        m.box("metal:3a3f43", x - 0.012, 4.98, 3.4, x + 0.012, 5.02, h)
        m.lathe("lamp:fff1cf", [(0, 3.18), (0.3, 3.2), (0.3, 3.24)], 12, cx=x, cy=5)
        m.lathe("metal:3a3f43", [(0.34, 3.2), (0.1, 3.46), (0, 3.46)], 12, cx=x, cy=5)


@model("cloth_loom", ao=0.8)
def cloth_loom(m):
    """An embroidery frame, 3.4 m by 1.5 m: black cloth stretched flat at 0.86 m, half of its gold pattern done."""
    for x in (-1.6, 1.6):
        for y in (-0.68, 0.68):
            m.box(WOOD, x - 0.05, y - 0.05, 0, x + 0.05, y + 0.05, 0.92)
        m.box(WOOD, x - 0.04, -0.68, 0.28, x + 0.04, 0.68, 0.36)
    for y in (-0.68, 0.68):
        m.cyl("wood:9a7348", -1.75, y, 0.88, 0.06, 3.5, seg=8, axis="x")
    m.box("kiswah:1c1c20", -1.55, -0.66, 0.84, 1.55, 0.66, 0.87)
    m.quad("artLit:kiswah_belt", (-1.5, -0.42, 0.876), (0.7, -0.42, 0.876), (0.7, 0.42, 0.876), (-1.5, 0.42, 0.876))
    for k in range(4):
        m.cyl("gold:e0b452", 0.95 + (k % 2) * 0.26, -0.3 + (k // 2) * 0.3, 0.87, 0.07, 0.12, seg=8)
    for x in (-0.8, 0.8):
        m.box(WOOD, x - 0.34, -1.35, 0.4, x + 0.34, -1.0, 0.46)
        for s in (-1, 1):
            m.box(WOOD, x + s * 0.3 - 0.03, -1.32, 0, x + s * 0.3 + 0.03, -1.03, 0.4)


# ---------------------------------------------------------------------- the railway
def vault_z(x, y):
    """Height of the station roof over one 12 m bay with its column in the middle."""
    u, v = min(1, abs(x) / 6), min(1, abs(y) / 6)
    a, b = max(u, v), min(u, v)
    return 6.6 + 3.6 * (1 - (1 - a) ** 2) + 1.1 * b


@model("rail_vault", ao=4.0, ao_gain=0.45)
def rail_vault(m):
    """One 12 m bay of the station roof: a column opening into eight ribs, a dark green shell with diamond skylights."""
    n = 8
    g = lambda i: -6 + 12 * i / n  # noqa: E731
    for i in range(n):
        for j in range(n):
            q = [(g(i), g(j)), (g(i), g(j + 1)), (g(i + 1), g(j + 1)), (g(i + 1), g(j))]
            m.quad("artLit:rail_diamond", *[(x, y, vault_z(x, y)) for x, y in q])
    n = 6
    for i in range(n):
        for j in range(n):
            q = [(g2(i, n), g2(j, n)), (g2(i + 1, n), g2(j, n)), (g2(i + 1, n), g2(j + 1, n)), (g2(i, n), g2(j + 1, n))]
            m.quad("metal:8f979c", *[(x, y, vault_z(x, y) + 0.32) for x, y in q])
    for k in range(8):
        a = math.radians(k * 45)
        c, s = round(math.cos(a), 5), round(math.sin(a), 5)
        r = 6 if k % 2 == 0 else 6 * math.sqrt(2)
        path = [(c * r * t, s * r * t, vault_z(c * r * t, s * r * t) - 0.02) for t in (0.04, 0.12, 0.25, 0.45, 0.7, 1.0)]
        m.sweep(STEEL, path, prof=[(-0.2, -0.24), (0.2, -0.24), (0.2, 0.05), (-0.2, 0.05)])
    for rz in (0, 90, 180, 270):
        with m.at(rz=rz):
            for t0, t1 in ((-6, 0), (0, 6)):
                m.loft("metal:99a1a6", [[(t, -6.0, vault_z(t, 6) - 0.1), (t, -6.0, vault_z(t, 6) + 0.36), (t, -5.8, vault_z(t, 6) + 0.36), (t, -5.8, vault_z(t, 6) - 0.1)] for t in (t0, t1)])
    m.lathe(STEEL, [(0.42, 0), (0.4, 4.6), (0.55, 5.8), (1.0, 6.75)], 12)
    m.lathe("metal:b9c0c4", [(0.5, 0), (0.5, 0.25), (0.42, 0.3)], 12)


def g2(i, n):
    return -6 + 12 * i / n


@model("rail_ring", ground=False, ao=0.6, ao_gain=0.3)
def rail_ring(m):
    """The ring of light hung under the vaults, 4.4 m across; z = 0 is where its wires meet the roof, 3 m over it."""
    m.lathe("lamp:fff6e2", [(2.02, -3.1), (2.2, -3.1), (2.2, -2.95), (2.02, -2.95), (2.02, -3.1)], 28)
    for k in range(4):
        a = math.radians(k * 90 + 45)
        m.sweep("metal:b9c0c4", [(2.1 * math.cos(a), 2.1 * math.sin(a), -2.96), (0.1 * math.cos(a), 0.1 * math.sin(a), 0)], 0.015, 3)


@model("rail_screen", ao=1.4, ao_gain=0.5)
def rail_screen(m):
    """The wall between two columns of the station front, 12 m wide: glass doors, and over them a lace of steel diamonds up
    to the vault. Its middle is at x = 0; the doorway in the middle is 4.4 m wide."""
    top = lambda x: 6.55 + 3.55 * (1 - (abs(x) / 6) ** 2)  # noqa: E731
    n = 10
    for i in range(n):
        x0, x1 = -5.6 + 11.2 * i / n, -5.6 + 11.2 * (i + 1) / n
        u = lambda x: (x + 5.6) / 11.2  # noqa: E731
        v = lambda z: (z - 3.4) / 6.8  # noqa: E731
        for y, f in ((-0.02, 1), (0.02, -1)):
            p = [(x0, y, 3.4), (x1, y, 3.4), (x1, y, top(x1)), (x0, y, top(x0))]
            t = [(u(x0), 0), (u(x1), 0), (u(x1), v(top(x1))), (u(x0), v(top(x0)))]
            if f < 0:
                p, t = [p[1], p[0], p[3], p[2]], [t[1], t[0], t[3], t[2]]
            m.quad("artLit:rail_lace", *p, uv=t)
    m.box(STEEL, -5.7, -0.12, 3.2, 5.7, 0.12, 3.45)
    for s in (-1, 1):
        a, b = sorted((s * 2.2, s * 5.6))
        m.box("glass:9fb7bd", a, -0.03, 0.12, b, 0.03, 3.2)
        m.box(STEEL, a, -0.07, 0, b, 0.07, 0.14)
        for x in (s * 2.2, s * 3.9, s * 5.6):
            m.box(STEEL, x - 0.06, -0.09, 0, x + 0.06, 0.09, 3.2)


@model("rail_kiosk", ao=1.2)
def rail_kiosk(m):
    """A black glass pavilion of the hall, 5 m by 3 m, 3 m high: a counter window to -Y and two ticket machines."""
    m.box(BLACK, -2.5, -1.5, 0, 2.5, 1.5, 3.0, b=0.05)
    m.box("chrome:cfd5d8", -2.56, -1.56, 2.86, 2.56, 1.56, 3.04, b=0.02)
    m.box("pane:4a4036", -2.2, -1.52, 1.05, 0.5, -1.48, 2.4)
    m.box("chrome:cfd5d8", -2.3, -1.85, 0.95, 0.6, -1.48, 1.05, b=0.02)
    for x in (1.1, 1.95):
        m.box("metal:e6eaeb", x - 0.33, -1.8, 0, x + 0.33, -1.48, 1.75, b=0.04)
        m.box("neon:7fd0b0", x - 0.24, -1.815, 1.1, x + 0.24, -1.79, 1.5)
        m.box(BLACK, x - 0.2, -1.815, 0.72, x + 0.2, -1.79, 0.95)


def hull(y, k):
    """A cross-section of the train at y; k = (half width, foot, height, roundness of the roof)."""
    w, z0, h, r = k
    side = [(w * 0.9, z0), (w, z0 + 0.35), (w, z0 + (h - z0) * 0.55)]
    roof = [(w - r * (1 - math.cos(math.radians(a))), h - r * 1.15 * (1 - math.sin(math.radians(a)))) for a in (20, 50, 78)]
    half = side + roof
    return [(x, y, z) for x, z in half] + [(-x, y, z) for x, z in half[::-1]]


def swoosh(m, y0, y1, w, z0, amp):
    """The green and gold lines that rise and fall along the train's side."""
    n = 10
    for s in (-1, 1):
        for c, dz, t in (("1f7a55", 0.0, 0.1), ("1f7a55", 0.17, 0.05), ("d2a93e", 0.3, 0.06)):
            for i in range(n):
                a, b = i / n, (i + 1) / n
                z = lambda q: z0 + dz * (0.3 + q) + amp * math.sin(q * math.pi * 0.9) ** 2  # noqa: E731
                p = [(s * (w + 0.008), y0 + (y1 - y0) * a, z(a)), (s * (w + 0.008), y0 + (y1 - y0) * b, z(b)), (s * (w + 0.008), y0 + (y1 - y0) * b, z(b) + t), (s * (w + 0.008), y0 + (y1 - y0) * a, z(a) + t)]
                m.quad("paint:" + c, *(p if (s > 0) == (y1 > y0) else [p[1], p[0], p[3], p[2]]))


def bogie(m, y):
    m.box("dark:2a2e31", -1.15, y - 1.5, 0.22, 1.15, y + 1.5, 0.6)
    for s in (-1, 1):
        for o in (-0.95, 0.95):
            m.cyl("metal:5a6166", s * 0.98 - 0.07, y + o, 0.46, 0.44, 0.14, seg=14, axis="x")


@model("rail_nose", ao=1.6, ao_gain=0.5, smooth=50)
def rail_nose(m):
    """The power car of the high-speed train, 19 m long, its long nose to -Y; it stands on the ground (rail top 0.02)."""
    secs = ((9.5, (1.48, 0.42, 3.95, 0.8)), (-3.6, (1.48, 0.42, 3.95, 0.8)), (-4.6, (1.48, 0.42, 3.86, 0.85)), (-5.8, (1.47, 0.42, 3.42, 0.95)), (-6.9, (1.44, 0.42, 2.75, 0.95)), (-8.0, (1.34, 0.42, 2.12, 0.85)), (-8.9, (1.12, 0.44, 1.72, 0.7)), (-9.5, (0.7, 0.52, 1.35, 0.5)))
    m.loft("paint:f1f3f2", [hull(y, k) for y, k in secs])
    scr = []  # the windscreen: a dark strip lying on the slope of the nose
    for y, w, z in ((-4.35, 0.86, 3.93), (-4.9, 0.98, 3.79), (-5.5, 0.98, 3.56), (-6.2, 0.82, 3.2)):
        scr.append([(-w, y, z - 0.2), (-w * 0.6, y, z + 0.0), (w * 0.6, y, z + 0.0), (w, y, z - 0.2)])
    m.loft("plastic:1b252b", scr, closed=False, caps=False)
    for s in (-1, 1):
        m.quad("plastic:1b252b", *[(s * 1.492, y, z) for y, z in (((-3.4, 2.3), (-4.4, 2.3), (-4.2, 3.0), (-3.4, 3.0)) if s < 0 else ((-4.4, 2.3), (-3.4, 2.3), (-3.4, 3.0), (-4.2, 3.0)))])
        m.loft("lamp:fff6dd", [[(s * 1.2, -7.25, 2.28), (s * 0.85, -7.5, 2.36), (s * 0.85, -7.52, 2.24), (s * 1.24, -7.27, 2.14)], [(s * 0.95, -8.2, 1.93), (s * 0.7, -8.25, 1.98), (s * 0.7, -8.26, 1.88), (s * 0.97, -8.22, 1.83)]])
    m.loft("metal:59646a", [hull(y, (w + 0.012, 0.3, 0.84, 0.03)) for y, w in ((9.5, 1.48), (-6.9, 1.44), (-8.0, 1.34), (-8.9, 1.12), (-9.45, 0.72))])
    swoosh(m, 9.4, -6.4, 1.48, 0.95, 1.1)
    for y in (6.2, -2.6):
        bogie(m, y)
    for y in (0.5, 4.0):
        m.box("metal:c6cccf", -0.7, y - 1.1, 3.93, 0.7, y + 1.1, 4.08, b=0.04)
    m.mark("front", 0, -9.5, 1)


@model("rail_coach", ao=1.6, ao_gain=0.5, smooth=50)
def rail_coach(m):
    """A coach, 13.2 m long (y -6.6 .. 6.6), a door near each end on both sides, a dark band of windows."""
    k = (1.48, 0.42, 3.95, 0.8)
    m.loft("paint:f1f3f2", [hull(-6.55, k), hull(6.55, k)])
    m.loft("dark:2a2e31", [hull(-6.7, (1.2, 0.6, 3.6, 0.6)), hull(6.7, (1.2, 0.6, 3.6, 0.6))])
    m.loft("metal:59646a", [hull(y, (1.492, 0.3, 0.84, 0.03)) for y in (-6.55, 6.55)])
    for s in (-1, 1):
        a, b = sorted((s * 1.47, s * 1.495))
        for i in range(7):
            y = -3.9 + i * 1.3
            m.box("pane:27333b", a, y - 0.52, 1.95, b, y + 0.52, 2.72, b=0.0)
        for y in (-5.5, 5.5):
            a, b = sorted((s * 1.47, s * 1.505))
            m.box("paint:1f7a55", a, y - 0.5, 0.62, b, y + 0.5, 2.95)
            a, b = sorted((s * 1.47, s * 1.535))
            m.box("pane:27333b", a, y - 0.26, 1.7, b, y + 0.26, 2.6)
    swoosh(m, -4.8, 4.8, 1.48, 0.9, 0.55)
    for y in (-6.6,):
        bogie(m, y + 1.2)
    m.box("metal:c6cccf", -0.75, -2.0, 3.93, 0.75, 2.0, 4.08, b=0.04)


@model("rail_track", ao=0.6)
def rail_track(m):
    """12 m of track lying on ballast (along Y): sleepers and two rails; the ground is z = 0."""
    m.prism("concrete:a89f8f", [(-2.3, 0), (2.3, 0), (1.8, 0.05), (-1.8, 0.05)], -6, 6)
    for i in range(16):
        y = -5.6 + i * 0.75
        m.box("concrete:cfc8ba", -1.25, y - 0.12, 0.04, 1.25, y + 0.12, 0.08)
    for s in (-1, 1):
        m.box("metal:8a8078", s * 0.75 - 0.04, -6, 0.05, s * 0.75 + 0.04, 6, 0.14)


@model("rail_mast", ao=0.6)
def rail_mast(m):
    """A mast of the overhead line, 7 m, its arm reaching 3 m to -X; the wire is 24 m."""
    m.box("metal:7d858b", -0.1, -0.1, 0, 0.1, 0.1, 7.0)
    m.sweep("metal:7d858b", [(0, 0, 6.4), (-3.0, 0, 5.9)], 0.04, 5)
    m.sweep("metal:7d858b", [(0, 0, 5.5), (-3.0, 0, 5.85)], 0.03, 5)
    m.cyl("paint:8a4a2f", -0.35, 0, 6.3, 0.07, 0.2, seg=8)
    m.box("dark:2a2e31", -3.02, -12, 5.6, -2.99, 12, 5.62)


@model("rail_portal", ao=3.0, ao_gain=0.6)
def rail_portal(m):
    """The mouth of the tunnel where the line enters the hills: a stone arch 9 m wide facing -Y."""
    m.prism("concrete:c4b494", portal(8.5, 10.5, 4.4, 4.2, 0.95, 10), 0, 1.4)
    moulding(m, STONE, 4.4, 0.7, 4.2, -0.22, 0.02, rise=0.95, n=10)
    m.box("dark:15181a", -4.6, 1.3, 0, 4.6, 1.42, 9.0)
    m.box(STONE, -9.0, -0.3, 10.1, 9.0, 1.6, 10.7)
    for s in (-1, 1):
        m.prism("concrete:b8a888", [(s * 8.5, 0), (s * 13.5, 0), (s * 13.5, 4.5), (s * 8.5, 9.8)][::s], 0.2, 1.4)


# ---------------------------------------------------------------------- bus stop, playground
@model("shuttle_stop", ao=1.4, ao_gain=0.6)
def shuttle_stop(m):
    """The pilgrims' bus shelter, 6.4 m wide, open to -Y: three pointed frames, a vaulted roof, a back of glass and lattice."""
    c = "paint:f4f1e8"
    for x in (-3.0, 0, 3.0):
        m.box(c, x - 0.07, 0.95, 0, x + 0.07, 1.12, 2.7)
        m.sweep(c, [(x, 1.03, 2.6), (x, 0.8, 2.95), (x, 0.2, 3.2), (x, -0.8, 3.12), (x, -1.45, 2.85)], prof=[(-0.05, -0.08), (0.05, -0.08), (0.05, 0.08), (-0.05, 0.08)])
    pts = [(1.25, 2.62), (0.85, 3.0), (0.2, 3.27), (-0.8, 3.19), (-1.5, 2.9)]
    for (y0, z0), (y1, z1) in zip(pts, pts[1:]):
        m.loft("paint:1f7a4d", [[(x, y0, z0), (x, y1, z1), (x, y1, z1 + 0.06), (x, y0, z0 + 0.06)] for x in (-3.2, 3.2)])
    m.box(GOLD, -3.22, -1.54, 2.86, 3.22, -1.48, 2.98)
    for s in (-1, 1):
        m.box("glass:b9d3cf", s * 1.5 - 1.4, 1.02, 0.45, s * 1.5 + 1.4, 1.05, 2.5)
        m.card("art:mashrabiya_white", s * 1.5 - 0.7, 1.01, 1.9, 1.3, 1.1)
        m.card("art:mashrabiya_white", s * 1.5 + 0.7, 1.01, 1.9, 1.3, 1.1)


@model("shade_sail", ao=3.0, ao_gain=0.4)
def shade_sail(m):
    """A square shade sail, 12 m by 12 m, tied to four masts, two high and two low (recolour "sail")."""
    n = 6
    hz = lambda u, v: 4.2 * (1 - u) * (1 - v) + 6.2 * u * (1 - v) + 4.2 * u * v + 6.2 * (1 - u) * v  # noqa: E731
    pull = lambda t: 0.09 * math.sin(math.pi * t)  # noqa: E731
    pt = lambda i, j: ((lambda u, v: ((u + pull(v) * (1 - 2 * u)) * 11 - 5.5, (v + pull(u) * (1 - 2 * v)) * 11 - 5.5, hz(u, v)))(i / n, j / n))  # noqa: E731
    for i in range(n):
        for j in range(n):
            q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)]
            m.quad("plastic:@sail=e9d9b0", *q)
            m.quad("plastic:@sail=e9d9b0", *[(x, y, z - 0.03) for x, y, z in (q[1], q[0], q[3], q[2])])
    for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)):
        x, y = u * 12 - 6, v * 12 - 6
        m.sweep("metal:e6eaeb", [(x * 1.06, y * 1.06, 0), (x, y, hz(u, v) + 0.35)], 0.09, 8)


@model("play_tower", ao=1.4)
def play_tower(m):
    """A climbing tower for small children, 6 m by 3 m: two decks with pointed roofs, a bridge, a slide, a rope net."""
    p, y, r, g = "paint:2f8f88", "paint:e8b73a", "paint:cf4a3a", "paint:3f7fbf"
    for cx, h, col in ((-1.6, 1.3, r), (1.6, 1.3, g)):
        for sx in (-1, 1):
            for sy in (-1, 1):
                m.cyl(p, cx + sx * 0.72, sy * 0.72, 0, 0.06, 3.0, seg=8)
        m.box("wood:b98a55", cx - 0.8, -0.8, h - 0.1, cx + 0.8, 0.8, h, b=0.02)
        m.lathe(col, [(1.18, 2.85), (1.18, 2.93), (0.5, 3.6), (0.08, 4.1), (0, 4.15)], 8, a0=22.5, a1=382.5, cx=cx)
        m.ball(GOLD, cx, 0, 4.2, 0.1, 8, 6)
    for x0, x1, yy in ((-2.32, -0.88, 0.75), (0.88, 2.32, 0.75)):
        m.box(y, x0, yy - 0.03, 1.35, x1, yy + 0.03, 2.0)
    m.box("wood:b98a55", -0.85, -0.45, 1.2, 0.85, 0.45, 1.28)
    for s in (-1, 1):
        m.sweep(p, [(-0.85, s * 0.45, 2.0), (0.85, s * 0.45, 2.0)], 0.03, 6)
        for k in range(6):
            m.cyl(p, -0.75 + k * 0.3, s * 0.45, 1.28, 0.012, 0.72, seg=4)
    prof = [(-0.36, 0.2), (-0.3, 0.2), (-0.28, 0.02), (0.28, 0.02), (0.3, 0.2), (0.36, 0.2), (0.33, -0.05), (-0.33, -0.05)]
    m.sweep(y, [(1.6, -0.8, 1.32), (1.6, -1.2, 1.25), (1.6, -2.6, 0.35), (1.6, -3.1, 0.22), (1.6, -3.5, 0.22)], prof=prof)
    for k in range(5):
        m.sweep(r, [(-2.25, -0.8 - 0.28 * k * 0.9, 1.25 - 0.27 * k), (-0.95, -0.8 - 0.28 * k * 0.9, 1.25 - 0.27 * k)], 0.03, 6)
    for x in (-2.25, -1.6, -0.95):
        m.sweep("rubber:3a3f43", [(x, -0.8, 1.3), (x, -2.1, 0.02)], 0.022, 5)


@model("swing_set", ao=1.2)
def swing_set(m):
    """Two swings under an A-frame, 4 m wide, 2.4 m high."""
    p = "paint:2f8f88"
    for x in (-2, 2):
        for s in (-1, 1):
            m.sweep(p, [(x, 0, 2.4), (x * 1.05, s * 1.0, 0)], 0.045, 8)
    m.cyl("paint:e8b73a", -2.1, 0, 2.4, 0.05, 4.2, seg=8, axis="x")
    for x in (-0.9, 0.9):
        for s in (-1, 1):
            m.sweep("metal:8a9196", [(x + s * 0.22, 0, 2.38), (x + s * 0.22, 0, 0.5)], 0.012, 4)
        m.box("rubber:2c3032", x - 0.26, -0.13, 0.46, x + 0.26, 0.13, 0.5, b=0.015)
