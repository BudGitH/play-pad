"""Singapore street life, from photos of Bussorah Street, Haji Lane, bus stops and estate furniture
(reference/reference.md): shophouses, awnings, royal palms, heritage and street lamps, the bus shelter, covered
linkways, bazaar stalls with their goods, the bazaar gate, cafe tables, mall and library frontage bays."""
import math

from envkit import arc, arch_outline, model

WALL, TRIM, SHUT = "plaster:@wall=f4ead6", "plaster:@trim=fbf6ea", "paint:@shutter=2f7f86"
DARK, INK = "dark:3a3f44", "plastic:23282d"


# ---------------------------------------------------------------------------------------------- shophouses
def shutter(m, x, z, w, h, arched=False, louvres=9, open_=0):
    """A pair of louvred timber shutters in a moulded frame, the wall face at y = 0; arched = a fanlight over it."""
    top = z + h
    if arched:
        out = arch_outline(x - w / 2 - 0.12, x + w / 2 + 0.12, z - 0.02, top, "round", 6)
        hole = arch_outline(x - w / 2, x + w / 2, z + 0.02, top, "round", 6)
        m.prism(TRIM, out, -0.09, 0.02, holes=[hole])
        m.prism("glass:7f98a2", arch_outline(x - w / 2, x + w / 2, top, top + 0.01, "round", 6), -0.015, 0.0)
        for a in (45, 90, 135):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            m.sweep(TRIM, [(x, -0.03, top + 0.02), (x + c * w / 2, -0.03, top + s * w / 2)], 0.018, 4)
        m.box(TRIM, x - 0.08, -0.13, top + w / 2 + 0.0, x + 0.08, 0.0, top + w / 2 + 0.24, b=0.015)
    else:
        for x0, x1, z0, z1 in ((x - w / 2 - 0.1, x + w / 2 + 0.1, top, top + 0.12), (x - w / 2 - 0.1, x - w / 2, z, top), (x + w / 2, x + w / 2 + 0.1, z, top)):
            m.box(TRIM, x0, -0.08, z0, x1, 0.02, z1)
        m.box(TRIM, x - w / 2 - 0.16, -0.14, top + 0.12, x + w / 2 + 0.16, 0.02, top + 0.19, b=0.012)
    m.box(TRIM, x - w / 2 - 0.16, -0.15, z - 0.09, x + w / 2 + 0.16, 0.02, z, b=0.012)
    m.box("pane:20262b" if open_ else "dark:20262b", x - w / 2, -0.004, z, x + w / 2, 0.0, top)
    for s in (-1, 1):
        lw = w / 2 - 0.012
        with m.at(x + s * w / 2, -0.03, z, rz=-s * open_):
            a, b = sorted((0, -s * lw))
            for xx in (a, b - 0.055):
                m.box(SHUT, xx, -0.035, 0.01, xx + 0.055, 0.0, h - 0.01)
            for zz in (0.01, h * 0.52, h - 0.07):
                m.box(SHUT, a, -0.035, zz, b, 0.0, zz + 0.06)
            m.box(SHUT, a + 0.05, -0.016, 0.05, b - 0.05, -0.008, h - 0.05)
            with m.fine():
                for i in range(louvres):
                    zz = 0.12 + (h - 0.24) * i / (louvres - 1)
                    m.cbox(SHUT, (a + b) / 2, -0.024, zz, lw - 0.1, 0.03, 0.008, rx=35)


@model("shutter_arch", ground=False, ao=0.8)
def shutter_arch(m):
    """A 1 x 1.5 m pair of shutters under a fanlight, its sill at z = 0 and the wall face at y = 0."""
    shutter(m, 0, 0, 1.0, 1.5, arched=True)


@model("shutter_flat", ground=False, ao=0.8)
def shutter_flat(m):
    """A 1 x 1.9 m pair of shutters under a cornice, its sill at z = 0 and the wall face at y = 0."""
    shutter(m, 0, 0, 1.0, 1.9)


@model("shutter_arch_open", ground=False, ao=0.8)
def shutter_arch_open(m):
    """The arched pair standing open on the dark room."""
    shutter(m, 0, 0, 1.0, 1.5, arched=True, open_=60)


@model("shutter_flat_open", ground=False, ao=0.8)
def shutter_flat_open(m):
    """The flat pair standing open on the dark room."""
    shutter(m, 0, 0, 1.0, 1.9, open_=66)


def tiled(m, x0, x1, ya, za, yb, zb, n, mat="roof:@roof=b5603c"):
    """A clay-tile roof plane from the eave (ya, za) up to the ridge (yb, zb) with rows of half-round tiles."""
    d = 1 if yb > ya else -1
    m.prism(mat, [(ya, za), (yb, zb), (yb, zb + 0.09), (ya, za + 0.09)], x0, x1, plane="yz")
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        prof = [(0.075 * math.cos(math.radians(a)), 0.07 * math.sin(math.radians(a))) for a in (0, 60, 120, 180)]
        m.sweep(mat, [(x, ya - d * 0.03, za + 0.085), (x, yb, zb + 0.085)], prof=prof if d > 0 else prof, caps=False, up=(0, 0, 1))


ROOM = 3.9  # how deep a shop is, from the folding doors to its back wall


def shopfront(m, w, y, kind):
    """The open front of the shop behind the five-foot way: folding timber doors stacked at either side (or a low wall with
    a window ledge on one side, kind 1), glazing over the beam."""
    h = 3.35
    door = "wood:@door=8a5530"
    m.box(TRIM, -w / 2 + 0.12, y - 0.1, 2.62, w / 2 - 0.12, y + 0.06, 2.78, b=0.01)
    for s in (-1, 1):
        x = s * (w / 2 - 0.12)
        m.box(TRIM, min(x, x - s * 0.1), y - 0.08, 0.12, max(x, x - s * 0.1), y + 0.04, 2.62)
        for k in range(2):  # the leaves, folded flat against each other and square to the front
            xx = x - s * (0.14 + 0.075 * k)
            for y0, y1 in ((y + 0.04, y + 0.12), (y + 0.56, y + 0.64)):
                m.box(door, xx - 0.025, y0, 0.14, xx + 0.025, y1, 2.6)
            for zz in (0.14, 1.0, 2.5):
                m.box(door, xx - 0.025, y + 0.12, zz, xx + 0.025, y + 0.56, zz + 0.1)
            m.box(door, xx - 0.012, y + 0.12, 0.24, xx + 0.012, y + 0.56, 1.0)
            m.box("glass:a9c2c9", xx - 0.004, y + 0.12, 1.1, xx + 0.004, y + 0.56, 2.5)
    m.box("glass:a9c2c9", -w / 2 + 0.2, y - 0.03, 2.8, w / 2 - 0.2, y - 0.025, h - 0.02)
    for i in range(6):
        xx = -w / 2 + 0.2 + (w - 0.4) * i / 5
        m.box(TRIM, xx - 0.03, y - 0.06, 2.78, xx + 0.03, y + 0.02, h)
    if kind:
        m.box(TRIM, -w / 2 + 0.36, y - 0.06, 0.12, -w / 2 + 1.2, y + 0.06, 0.62, b=0.01)
        m.box("wood:c99a63", -w / 2 + 0.33, y - 0.12, 0.62, -w / 2 + 1.23, y + 0.1, 0.67)


def arcade(m, w, h, d=2.2):
    """Two square columns with bases and capitals, the arch-topped fascia between them, the walkway floor and ceiling."""
    for s in (-1, 1):
        x = s * (w / 2 - 0.21)
        m.box(WALL, x - 0.2, 0.0, 0.1, x + 0.2, 0.42, h, b=0.01)
        m.box("tilework:@dado=ffffff", x - 0.21, -0.012, 0.12, x + 0.21, 0.43, 0.95)
        m.box(TRIM, x - 0.25, -0.05, 0.95, x + 0.25, 0.47, 1.03, b=0.01)
        m.box(TRIM, x - 0.27, -0.07, h - 0.66, x + 0.27, 0.49, h - 0.5, b=0.015)
        m.box("concrete:b9b3a8", x - 0.25, -0.05, 0, x + 0.25, 0.47, 0.13)
    a = arch_outline(-w / 2 + 0.41, w / 2 - 0.41, h - 0.9, h - 0.5, "round", 7, rise=0.42)
    m.prism(WALL, [(w / 2, h - 0.5), (w / 2, h + 0.08), (-w / 2, h + 0.08), (-w / 2, h - 0.5)] + [(-w / 2 + 0.41, h - 0.5)] + list(reversed(a[2:]))[1:-1][::1] + [(w / 2 - 0.41, h - 0.5)], 0.0, 0.3)
    m.box("tiles:@floor=c8694a", -w / 2, 0, 0, w / 2, d, 0.12)
    m.box("plaster:efe9dc", -w / 2, 0.3, h - 0.02, w / 2, d, h + 0.06)
    m.box("lamp:ffffff", -0.35, d * 0.55, h - 0.07, 0.35, d * 0.55 + 0.12, h - 0.03)


def body(m, w, h, d=10.0, walk=2.2):
    """The house behind the front: the shop (floor, painted walls, a dado, a ceiling with two lights), the solid rest."""
    back, top, room = walk + ROOM, 3.4, "shop:@room=f3ead6"
    m.box(WALL, -w / 2, walk, top, w / 2, d, h)
    m.box(WALL, -w / 2, back + 0.02, 0.0, w / 2, d, top)
    for s in (-1, 1):
        m.box(WALL, min(s * w / 2, s * (w / 2 - 0.1)), walk, 0.0, max(s * w / 2, s * (w / 2 - 0.1)), back + 0.02, top)
        x = s * (w / 2 - 0.1)
        m.box(room, min(x, x - s * 0.02), walk, 0.12, max(x, x - s * 0.02), back, top)
        m.box("shop:@dado2=c9a878", min(x - s * 0.02, x - s * 0.035), walk, 0.12, max(x - s * 0.02, x - s * 0.035), back, 0.3)
    m.box(room, -w / 2 + 0.1, back, 0.12, w / 2 - 0.1, back + 0.02, top)
    m.box("shop:efe9dc", -w / 2 + 0.1, walk, top - 0.03, w / 2 - 0.1, back, top)
    m.box("shop:efe6d4", -w / 2 + 0.1, walk, 0, w / 2 - 0.1, back, 0.115)
    n, e = round((w - 0.2) / 0.6), 0.02  # a chequered floor; every second tile takes the shop's colour
    t, r = (w - 0.2) / n, round(ROOM / 0.6)
    for i in range(n):
        for j in range(r):
            x, y = -w / 2 + 0.1 + t * i, walk + ROOM / r * j
            if (i + j) % 2:
                m.quad("shop:@check=c8694a", (x + e, y + e, 0.12), (x + t - e, y + e, 0.12), (x + t - e, y + ROOM / r - e, 0.12), (x + e, y + ROOM / r - e, 0.12))
    for y in (walk + 1.2, walk + 2.9):
        m.box("lamp:ffffff", -0.6, y, top - 0.07, 0.6, y + 0.12, top - 0.03)
    m.box(WALL, -w / 2, 0.0, 3.52, w / 2, walk, h)


@model("shophouse_a", ao=1.4, ao_gain=0.7)
def house_a(m):
    """Bussorah Street: three arched windows with louvred shutters, garlands under them, a tiled pent roof."""
    w, h = 5.0, 7.3
    body(m, w, h)
    arcade(m, w, 3.45)
    shopfront(m, w, 2.2, 0)
    for z0, z1, o in ((3.5, 3.62, 0.12), (3.62, 3.7, 0.18), (6.72, 6.82, 0.10), (6.86, 7.02, 0.2), (7.02, 7.12, 0.3)):
        m.box(TRIM, -w / 2, -o, z0, w / 2, 0.02, z1, b=0.01)
    for i in (-1, 0, 1):
        m.use("shutter_arch" if i else "shutter_arch_open", i * 1.55, 0, 4.55, sx=0.98, sz=0.94)
        g = [(i * 1.55 + 0.42 * math.cos(math.radians(a)), -0.05, 4.33 + 0.16 * math.sin(math.radians(a))) for a in range(180, 361, 30)]
        m.sweep(TRIM, g, 0.035, 5)
    for x in (-2.38, -0.775, 0.775, 2.38):
        m.box(TRIM, x - 0.1, -0.07, 3.72, x + 0.1, 0.02, 6.72, b=0.01)
        m.box(TRIM, x - 0.14, -0.1, 6.46, x + 0.14, 0.02, 6.7, b=0.012)
    tiled(m, -w / 2, w / 2, -0.55, 7.05, 5.0, 9.15, 16)
    tiled(m, -w / 2, w / 2, 10.4, 7.05, 5.0, 9.15, 8)
    m.sweep(TRIM, [(-w / 2, 5.0, 9.28), (w / 2, 5.0, 9.28)], prof=[(-0.16, -0.12), (0.16, -0.12), (0.1, 0.16), (-0.1, 0.16)])
    for s in (-1, 1):
        x = s * (w / 2)
        m.prism(WALL, [(0.0, 7.0), (10.0, 7.0), (10.0, 7.45), (5.0, 9.45), (0.0, 7.5)], x - 0.12, x + 0.12, plane="yz")


@model("shophouse_b", ao=1.4, ao_gain=0.7)
def house_b(m):
    """Haji Lane: a plainer front with two tall shutter doors behind a rail, air vents, an aircon unit on its bracket."""
    w, h = 4.6, 6.9
    body(m, w, h)
    arcade(m, w, 3.35)
    shopfront(m, w, 2.2, 1)
    m.box(TRIM, -w / 2, -0.1, 3.45, w / 2, 0.02, 3.6, b=0.01)
    m.box(TRIM, -w / 2, -0.16, 6.55, w / 2, 0.02, 6.7, b=0.01)
    m.box(TRIM, -w / 2, -0.26, 6.7, w / 2, 0.02, 6.8, b=0.01)
    for s in (-1, 1):
        m.use("shutter_flat" if s < 0 else "shutter_flat_open", s * 1.08, 0, 3.75, sx=1.15, sz=1.1)
        m.box("metal:3a3f44", s * 1.08 - 0.72, -0.26, 4.72, s * 1.08 + 0.72, -0.22, 4.77)
        m.box("metal:3a3f44", s * 1.08 - 0.72, -0.26, 3.72, s * 1.08 + 0.72, 0, 3.76)
        for k in range(9):
            m.cyl("metal:3a3f44", s * 1.08 - 0.68 + k * 0.17, -0.24, 3.76, 0.012, 0.97, seg=5)
        with m.fine():
            for k in range(3):
                m.box("dark:2b2f33", s * 1.08 - 0.3 + k * 0.22, -0.006, 6.18, s * 1.08 - 0.14 + k * 0.22, 0.0, 6.4)
    m.box("plastic:e9ebea", -0.36, -0.34, 5.95, 0.36, -0.06, 6.42, b=0.02)
    with m.at(0.1, -0.345, 6.18, rx=90):
        m.lathe("dark:4a5056", [(0, 0), (0.17, 0), (0.17, 0.01), (0, 0.01)], 14)
    for s in (-1, 1):
        m.box("metal:6d7277", s * 0.28 - 0.02, -0.32, 5.9, s * 0.28 + 0.02, 0, 5.95)
    tiled(m, -w / 2, w / 2, -0.5, 6.72, 5.0, 8.7, 14)
    tiled(m, -w / 2, w / 2, 10.4, 6.72, 5.0, 8.7, 7)
    m.sweep(TRIM, [(-w / 2, 5.0, 8.82), (w / 2, 5.0, 8.82)], prof=[(-0.15, -0.12), (0.15, -0.12), (0.1, 0.14), (-0.1, 0.14)])
    for s in (-1, 1):
        m.prism(WALL, [(0.0, 6.6), (10.0, 6.6), (10.0, 7.1), (5.0, 9.0), (0.0, 7.15)], s * w / 2 - 0.12, s * w / 2 + 0.12, plane="yz")


@model("shophouse_c", ao=1.4, ao_gain=0.7)
def house_c(m):
    """A three-storey corner house: tiled pilasters, paired windows, a parapet with a scrolled pediment."""
    w, h = 6.0, 10.6
    body(m, w, h)
    arcade(m, w, 3.6)
    shopfront(m, w, 2.2, 0)
    for z in (3.7, 7.0):
        m.box(TRIM, -w / 2, -0.16, z, w / 2, 0.02, z + 0.12, b=0.01)
        m.box(TRIM, -w / 2, -0.1, z - 0.12, w / 2, 0.02, z, b=0.01)
        for s in (-1, 1):
            for k in (-1, 1):
                kind = ("shutter_arch" if z > 5 else "shutter_flat") + ("" if k + s else "_open")
                m.use(kind, s * 1.42 + k * 0.52, 0, z + 0.95, sx=0.78, sz=0.9 if z > 5 else 0.71)
    for x in (-2.85, 0, 2.85):
        m.box("tilework:@dado=ffffff", x - 0.15, -0.07, 3.85, x + 0.15, 0.02, 9.95)
        m.box(TRIM, x - 0.2, -0.13, 9.95, x + 0.2, 0.02, 10.25, b=0.015)
    for z0, z1, o in ((10.2, 10.35, 0.18), (10.35, 10.5, 0.32), (10.5, 10.6, 0.4)):
        m.box(TRIM, -w / 2, -o, z0, w / 2, 0.05, z1, b=0.012)
    m.prism(WALL, [(-w / 2, 10.6), (w / 2, 10.6), (w / 2, 11.35), (1.5, 11.35)] + [(1.5 * math.cos(math.radians(a)), 11.35 + 1.05 * math.sin(math.radians(a))) for a in range(15, 180, 15)] + [(-1.5, 11.35), (-w / 2, 11.35)], -0.05, 0.2)
    m.box(TRIM, -w / 2 - 0.02, -0.12, 11.3, -1.45, 0.27, 11.42, b=0.01)
    m.box(TRIM, 1.45, -0.12, 11.3, w / 2 + 0.02, 0.27, 11.42, b=0.01)
    m.sweep(TRIM, [(1.55 * math.cos(math.radians(a)), 0.07, 11.35 + 1.1 * math.sin(math.radians(a))) for a in range(0, 181, 12)], prof=[(-0.18, -0.05), (0.18, -0.05), (0.18, 0.05), (-0.18, 0.05)], up=(0, 1, 0))
    with m.at(0, -0.07, 11.55, rx=90):
        m.lathe("tilework:@dado=ffffff", [(0, 0), (0.42, 0), (0.42, 0.03), (0, 0.03)], 16)
        m.lathe(TRIM, [(0.42, 0), (0.52, 0), (0.52, 0.07), (0.42, 0.07)], 16)
    for x in (-w / 2 + 0.2, w / 2 - 0.2):
        m.box(TRIM, x - 0.17, -0.1, 11.42, x + 0.17, 0.25, 11.75, b=0.02)
        m.ball(TRIM, x, 0.07, 11.92, 0.18, 10, 7)
    m.box("roof:b5603c", -w / 2 + 0.1, 0.25, 10.6, w / 2 - 0.1, 9.9, 10.75)
    m.box(WALL, -w / 2, 9.8, 10.5, w / 2, 10.0, 11.3)
    for s in (-1, 1):
        m.box(WALL, s * w / 2 - 0.1, 0.1, 10.5, s * w / 2 + 0.1, 10.0, 11.3)


@model("umbrella_table", ao=1.0)
def umbrella_table(m):
    """A cafe table for four under a canvas umbrella (seat tops at 0.46 m, 0.85 m from the middle)."""
    m.cyl("concrete:9a958b", 0, 0, 0, 0.28, 0.07, seg=16, b=0.01)
    m.cyl("metal:e6e9ea", 0, 0, 0.07, 0.025, 2.6, seg=8)
    m.lathe("wood:a8703f", [(0, 0.71), (0.46, 0.71), (0.47, 0.725), (0.46, 0.745), (0, 0.745)], 20)
    m.lathe("metal:3a3f44", [(0.05, 0.07), (0.05, 0.71)], 8)
    rib = 8
    for k in range(rib):
        a0, a1 = k * 45, (k + 1) * 45
        ring = []
        for r, z in ((0.03, 2.68), (0.75, 2.5), (1.42, 2.2)):
            mid = (a0 + a1) / 2
            ring.append([(r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), z + (0.035 * r if a == mid else 0)) for a in (a0, mid, a1)])
        mat = "paint:@a=2f8f83" if k % 2 else "paint:@b=fbf3e2"
        m.loft(mat, [list(reversed(q)) for q in ring][::-1], closed=False, caps=False, recalc=False)
        m.loft("paint:@b=fbf3e2", ring[::-1], closed=False, caps=False, recalc=False)
        m.sweep("wood:c99a63", [(0.03 * math.cos(math.radians(a0)), 0.03 * math.sin(math.radians(a0)), 2.62), (1.38 * math.cos(math.radians(a0)), 1.38 * math.sin(math.radians(a0)), 2.19)], 0.012, 4)
    m.ball("wood:c99a63", 0, 0, 2.72, 0.04, 8, 6)
    for k in range(4):
        with m.at(rz=k * 90):
            m.cbox("wood:a8703f", 0, -0.85, 0.445, 0.42, 0.40, 0.03, b=0.01)
            m.cbox("wood:a8703f", 0, -1.06, 0.76, 0.40, 0.025, 0.22, b=0.01, rx=-8)
            for sx in (-1, 1):
                m.sweep("metal:3a3f44", [(sx * 0.18, -0.68, 0), (sx * 0.18, -0.70, 0.43)], 0.012, 5, up=(1, 0, 0))
                m.sweep("metal:3a3f44", [(sx * 0.18, -1.06, 0), (sx * 0.18, -1.02, 0.44), (sx * 0.18, -1.08, 0.86)], 0.012, 5, up=(1, 0, 0))


# ---------------------------------------------------------------------------------------------- palms, lamps, furniture
@model("palm_royal", ao=1.5, ao_gain=0.6)
def palm(m):
    """A royal palm 9.5 m high: ringed grey trunk, green crownshaft, arching feather fronds (as along Bussorah Street)."""
    m.lathe("concrete:a49a8b", [(0.0, 0), (0.30, 0), (0.24, 0.35), (0.19, 1.6), (0.21, 3.4), (0.17, 5.4), (0.135, 6.6), (0.0, 6.6)], 10)
    m.lathe("leaf:8fb35a", [(0.14, 6.55), (0.17, 6.75), (0.12, 7.5), (0.06, 7.75), (0, 7.75)], 10)
    with m.shade(180):
        for k in range(16):
            a = math.radians(k * 137.5)
            lift = 74 - 13 * (k % 5) - (22 if k > 10 else 0)
            frond(m, 7.5, a, math.radians(lift), 3.0 + 0.25 * (k % 3), n=11, w=0.72)


def frond(m, z, a, lift, ln, n=9, mat="leaf:@leaf=5d9a3c", w=0.5):
    """One feather frond: a rachis that arches over, with leaflets drooping either side (drawn on both faces)."""
    c, s = math.cos(a), math.sin(a)
    pts, d, h, t = [], 0.08, z, lift
    for i in range(n + 1):
        pts.append((d, h))
        d += math.cos(t) * ln / n
        h += math.sin(t) * ln / n
        t -= 1.95 / n
    for side in (-1, 1):
        for i in range(n):
            (d0, h0), (d1, h1) = pts[i], pts[i + 1]
            k = (i + 0.5) / n
            lw = w * (math.sin(math.pi * min(1, 0.18 + 0.80 * k)) ** 0.7)
            tip = (d1 + 0.3, h1 - lw * (0.35 + 0.5 * k))
            q = [(d0, 0.0, h0), (d1, 0.0, h1), (tip[0], side * lw, tip[1])]
            p = [(c * x - s * y, s * x + c * y, zz) for x, y, zz in q]
            tri(m, mat, p)
            tri(m, mat, p[::-1])


def tri(m, mat, p):
    """One loose triangle."""
    m.loft(mat, [[p[0], p[1]], [p[0], p[2]]], closed=False, caps=False, recalc=False)


@model("lamp_heritage", ao=0.6)
def lamp_heritage(m):
    """A cast-iron post lamp 4.3 m high with a glazed lantern (Bussorah Street)."""
    c = "paint:22302c"
    m.lathe(c, [(0, 0), (0.24, 0), (0.24, 0.12), (0.17, 0.2), (0.15, 0.75), (0.18, 0.82), (0.09, 0.95), (0.06, 1.1), (0.05, 3.2), (0.1, 3.28), (0.05, 3.36), (0.05, 3.45), (0.15, 3.52), (0, 3.52)], 12)
    m.lathe("lamp:ffffff", [(0, 3.56), (0.12, 3.56), (0.19, 4.0), (0, 4.0)], 8)
    for k in range(6):
        a = math.radians(k * 60)
        m.sweep(c, [(0.15 * math.cos(a), 0.15 * math.sin(a), 3.52), (0.24 * math.cos(a), 0.24 * math.sin(a), 4.04)], 0.012, 4)
    m.lathe(c, [(0.0, 4.02), (0.29, 4.02), (0.27, 4.08), (0.12, 4.24), (0.05, 4.28), (0.05, 4.34), (0, 4.42)], 12)
    m.sweep(c, [(-0.38, 0, 3.18), (0.38, 0, 3.18)], 0.018, 6)


@model("lamp_street", ao=0.6)
def lamp_street(m):
    """A Singapore street lamp: tapered galvanised column with its door, a curved arm, a slim LED head at 5.05 m."""
    c = "metal:a9afb4"
    m.lathe("concrete:b9b3a8", [(0, 0), (0.2, 0), (0.2, 0.05), (0, 0.05)], 12)
    m.lathe(c, [(0, 0.05), (0.11, 0.05), (0.11, 1.0), (0.085, 1.08), (0.05, 4.6), (0, 4.6)], 10)
    m.box("metal:8f959b", -0.05, -0.118, 0.4, 0.05, -0.09, 0.8, b=0.004)
    m.sweep(c, [(0, 0, 4.55)] + [(0, -0.55 + 0.55 * math.cos(math.radians(a)), 4.62 + 0.5 * math.sin(math.radians(a))) for a in range(15, 91, 15)] + [(0, -0.75, 5.13)], 0.035, 8, up=(1, 0, 0))
    m.box("metal:8f959b", -0.14, -1.35, 5.08, 0.14, -0.70, 5.16, b=0.03, seg=2)
    m.box("lamp:ffffff", -0.1, -1.28, 5.06, 0.1, -0.85, 5.085)


@model("bench_park", ao=0.6)
def bench(m):
    """A slatted park bench 1.8 m long on cast legs, seat at 0.5 m, no back (people sit from either side)."""
    for i in range(5):
        m.box("wood:a8703f", -0.9, -0.24 + i * 0.1, 0.455, 0.9, -0.155 + i * 0.1, 0.5, b=0.006)
    for x in (-0.68, 0.68):
        m.prism("metal:3f474d", [(-0.22, 0), (-0.14, 0), (-0.1, 0.36), (0.1, 0.36), (0.14, 0), (0.22, 0), (0.17, 0.42), (0.22, 0.455), (-0.22, 0.455), (-0.17, 0.42)], x - 0.03, x + 0.03, plane="yz")
    m.box("metal:3f474d", -0.68, -0.02, 0.38, 0.68, 0.02, 0.42)


@model("planter_long", ao=0.6)
def planter_long(m):
    """A 4 x 1.4 m raised bed with a stone rim to sit by, packed with ferns and flowers."""
    from mrt_set import fern
    m.box("concrete:cfc9bd", -2, -0.7, 0, 2, 0.7, 0.45)
    m.box("terrazzo:@rim=e2dccf", -2.06, -0.76, 0.43, 2.06, 0.76, 0.55, b=0.02)
    m.box("soil:5a3f2c", -1.85, -0.55, 0.5, 1.85, 0.55, 0.56)
    for i in range(12):
        fern(m, -1.65 + i * 0.3, 0.28 * (-1) ** i, 0.55, 0.36 + 0.08 * (i % 3), 7, i * 31, "leaf:5f9a48" if i % 3 else "leaf:7fae3f")
    with m.fine():
        for i in range(26):
            x, y = -1.75 + (i * 0.71) % 3.5, -0.45 + (i * 0.37) % 0.9
            m.ball(["paint:@flower=e24f7a", "paint:f6c12f"][i % 2], x, y, 0.86 + 0.07 * (i % 3), 0.045, 6, 4)


@model("bollard", ao=0.4)
def bollard(m):
    """A dark steel bollard with a pale band."""
    m.lathe("paint:3a4247", [(0, 0), (0.09, 0), (0.09, 0.04), (0.065, 0.06), (0.065, 0.82), (0.075, 0.84), (0.055, 0.92), (0, 0.94)], 12)
    m.lathe("marking:f3f0e6", [(0.067, 0.66), (0.067, 0.76)], 12)


@model("bin_twin", ao=0.4)
def bin_twin(m):
    """The estate's twin bin: a green general bin and a blue recycling bin under one steel hood."""
    for x, c in ((-0.3, "plastic:3f8f63"), (0.3, "plastic:2a6fc4")):
        m.lathe(c, [(0, 0.06), (0.22, 0.06), (0.25, 0.85), (0.27, 0.86), (0.27, 0.92), (0.16, 1.04), (0, 1.06)], 14, cx=x)
        m.box("dark:14181c", x - 0.12, -0.262, 0.68, x + 0.12, -0.2, 0.78)
    m.box("metal:8f959b", -0.62, -0.3, 0, 0.62, 0.3, 0.06, b=0.01)


@model("bus_shelter", ao=1.4)
def bus_shelter(m):
    """An 8 m bus shelter: steel frame, a gently curved roof with a light strip, glass back, an information panel."""
    c = "metal:6f7a83"
    for x in (-3.6, 0, 3.6):
        m.cyl(c, x, 0.85, 0.12, 0.06, 2.75, seg=10)
        m.sweep(c, [(x, 0.85, 2.7), (x, 0.5, 2.86), (x, -1.35, 2.98)], 0.045, 8, up=(1, 0, 0))
        m.box("metal:8f959b", x - 0.12, 0.73, 0.12, x + 0.12, 0.97, 0.14)
    pts = [(1.25, 2.78), (0.6, 2.93), (-0.2, 3.04), (-1.0, 3.07), (-1.6, 3.03)]
    m.prism("paint:@roof=2f6f8f", pts + [(y, z + 0.07) for y, z in reversed(pts)], -4.2, 4.2, plane="yz")
    m.box("paint:f3f5f4", -4.22, -1.66, 2.98, 4.22, -1.58, 3.18, b=0.015)
    m.box("lamp:ffffff", -3.0, -0.35, 2.93, 3.0, -0.25, 2.97)
    m.box("glass:b9d2da", -3.5, 0.83, 0.45, -0.1, 0.845, 2.45)
    for z in (0.42, 2.45):
        m.box(c, -3.6, 0.81, z, 3.6, 0.87, z + 0.05)
    m.box("metal:9aa0a6", 0.35, 0.72, 0.5, 3.3, 0.86, 2.4, b=0.015)
    m.card("artLit:bus_map", 1.825, 0.715, 1.45, 2.8, 1.75)


@model("bus_pole", ao=0.4)
def bus_pole(m):
    """The bus stop pole: a flag with the bus picture and the service panel, readable from both sides."""
    m.cyl("metal:8f959b", 0, 0, 0, 0.04, 3.0, seg=10)
    for s in (0, 180):
        with m.at(rz=s):
            d = -1 if s else 1
            m.box("plastic:f4f6f6", min(0, d * 0.62), -0.04, 1.75, max(0, d * 0.62), 0.0, 2.95)
            m.card("art:bus_flag", d * 0.31, -0.042, 2.35, 0.58, 1.16)


@model("linkway_bay", ao=1.4)
def linkway(m):
    """4 m of covered linkway, 6 m wide: paired steel posts, a shallow vaulted roof with a fascia, a light."""
    c = "metal:@post=6a7279"
    for s in (-1, 1):
        m.cyl(c, 0, s * 2.72, 0.1, 0.065, 2.75, seg=10)
        m.box("concrete:b9b3a8", -0.16, s * 2.72 - 0.16, 0, 0.16, s * 2.72 + 0.16, 0.2, b=0.01)
        m.sweep(c, [(0, s * 2.72, 2.35), (0, s * 2.2, 2.92)], 0.035, 6, up=(1, 0, 0))
        m.box("paint:@trim=2f6f8f", -2.0, s * 3.12 - 0.04, 2.76, 2.0, s * 3.12 + 0.04, 3.0)
    pts = [(-3.1 + 6.2 * i / 8, 2.84 + 0.42 * math.sin(math.pi * i / 8)) for i in range(9)]
    m.prism("plastic:@roof=eef1f0", pts + [(y, z + 0.06) for y, z in reversed(pts)], -2.0, 2.0, plane="yz")
    m.sweep(c, [(0, y, z - 0.05) for y, z in pts], 0.045, 6, up=(1, 0, 0))
    m.box("metal:c3c8cc", -0.7, -0.08, 3.14, 0.7, 0.08, 3.2)
    m.box("lamp:ffffff", -0.62, -0.05, 3.12, 0.62, 0.05, 3.142)


# ---------------------------------------------------------------------------------------------- the Ramadan bazaar
@model("stall_tent", ao=1.6)
def stall(m):
    """One bazaar stall 3.5 m wide, 4.5 m deep: steel frame, a peaked canopy with a scalloped valance, draped back
    and sides, a skirted counter, a bulb string. y = 0 is the lane; the counter stands 0.55 .. 1.45 m back."""
    c, a, b = "metal:c3c8cc", "paint:@a=e23b3b", "paint:@b=fbf3e2"
    for x in (-1.7, 1.7):
        for y in (-0.55, 4.3):
            m.cyl(c, x, y, 0, 0.03, 2.55, seg=8)
        m.cyl(c, x, -0.55, 2.52, 0.025, 4.85, seg=6, axis="y")
    for y in (-0.55, 4.3):
        m.cyl(c, -1.7, y, 2.52, 0.025, 3.4, seg=6, axis="x")
    yc = 1.875
    rim = [(-1.76, -0.62), (1.76, -0.62), (1.76, 4.37), (-1.76, 4.37)]
    for i in range(4):  # four sagging canopy faces up to a raised peak
        (x0, y0), (x1, y1) = rim[i], rim[(i + 1) % 4]
        rows = []
        for k, sag in ((0, 0), (0.35, -0.11), (0.7, -0.1), (0.94, 0)):
            z = 2.55 + 1.05 * k + sag
            row = []
            for j in range(5):
                t = j / 4
                x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                row.append((x * (1 - k), yc + (y - yc) * (1 - k), z))
            rows.append(row)
        mat = a if i % 2 == 0 else b
        m.loft(mat, rows, closed=False, caps=False, recalc=False)
        m.loft(b, [list(reversed(r)) for r in rows], closed=False, caps=False, recalc=False)
    m.ball(a, 0, yc, 3.62, 0.09, 8, 6)
    for x0, x1 in ((-1.76, 1.76),):
        n = 10
        for i in range(n):
            u0, u1 = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
            um = (u0 + u1) / 2
            m.prism(b if i % 2 else a, [(u0, 2.56), (u0, 2.34), ((u0 + um) / 2, 2.27), (um, 2.25), ((u1 + um) / 2, 2.27), (u1, 2.34), (u1, 2.56)], -0.64, -0.62)
    # pleated back drape, side drapes
    for (p0, p1) in (((-1.7, 4.2), (1.7, 4.2)), ((-1.68, 4.2), (-1.68, 1.5)), ((1.68, 1.5), (1.68, 4.2))):
        n = 13
        top, bot = [], []
        for i in range(n + 1):
            t = i / n
            w = 0.04 * (1 if i % 2 else -1)
            nx, ny = (0, 1) if abs(p1[0] - p0[0]) > 1 else (1, 0)
            top.append((p0[0] + (p1[0] - p0[0]) * t + nx * w, p0[1] + (p1[1] - p0[1]) * t + ny * w, 2.5))
            bot.append((top[-1][0], top[-1][1], 0.1))
        with m.shade(60):
            m.loft("paint:@drape=f0e2c4", [bot, top], closed=False, caps=False, recalc=False)
            m.loft("paint:@drape=f0e2c4", [list(reversed(bot)), list(reversed(top))], closed=False, caps=False, recalc=False)
    # counter: a table with a pleated skirt and a cloth
    n = 22
    skirt = [(-1.55 + 3.1 * i / n, 0.52 + 0.025 * (1 if i % 2 else -1)) for i in range(n + 1)]
    with m.shade(60):
        m.loft("paint:@skirt=1f6f6a", [[(x, y, 0.1) for x, y in skirt], [(x, y, 0.96) for x, y in skirt]], closed=False, caps=False, recalc=False)
    m.box("paint:@skirt=1f6f6a", -1.55, 0.56, 0.1, 1.55, 1.45, 0.94)
    m.box("wood:c99a63", -1.6, 0.48, 0.96, 1.6, 1.5, 1.0, b=0.008)
    m.box("gold:d9b23a", -1.6, 0.47, 0.9, 1.6, 0.492, 0.95)
    # bulbs under the front bar
    m.sweep(DARK, [(-1.7 + 3.4 * i / 12, -0.5, 2.46 - 0.10 * math.sin(math.pi * (i % 6) / 6)) for i in range(13)], 0.008, 4, caps=False)
    for i in range(12):
        m.ball("lamp:ffffff", -1.56 + 0.284 * i, -0.5, 2.40 - 0.08 * math.sin(math.pi * ((i % 6) + 0.5) / 6), 0.045, 6, 5)


def tray(m, x, y, w, d, z=1.0):
    """A steel tray on the counter."""
    m.box("metal:c9ccd0", x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + 0.035, b=0.008)


@model("goods_kuih", ao=0.5)
def goods_kuih(m):
    """Trays of kuih: layered cubes, green rolls, golden puffs, a stacked cake stand, a glass guard."""
    tray(m, -1.1, 0.95, 0.72, 0.6)
    tray(m, -0.3, 0.95, 0.72, 0.6)
    for i in range(4):
        for j in range(3):
            x, y = -1.35 + i * 0.165, 0.78 + j * 0.17
            for k, c in enumerate(("e24f7a", "fbf3e2", "3f9f5a")):
                m.box("plastic:" + c, x - 0.06, y - 0.055, 1.035 + k * 0.03, x + 0.06, y + 0.055, 1.065 + k * 0.03)
            m.cyl("plastic:7fbf3f", -0.58 + i * 0.19, y - 0.05, 1.075, 0.042, 0.12, seg=8, axis="y")
    for z, r in ((1.1, 0.34), (1.36, 0.25), (1.58, 0.16)):
        m.lathe("chrome:e6e9ea", [(0, z), (r, z), (r + 0.01, z + 0.02), (0, z + 0.02)], 18, cx=0.95, cy=0.98)
        n = int(r * 26)
        for k in range(n):
            t = 2 * math.pi * k / n
            m.ball("plastic:e0a03a", 0.95 + (r - 0.06) * math.cos(t), 0.98 + (r - 0.06) * math.sin(t), z + 0.055, 0.05, 6, 5, sz=0.8)
    m.cyl("chrome:e6e9ea", 0.95, 0.98, 1.0, 0.02, 0.75, seg=8)
    m.box("glass:d6e6ea", -1.55, 0.56, 1.0, 0.45, 0.568, 1.32)


@model("goods_grill", ao=0.5)
def goods_grill(m):
    """A charcoal grill with skewers, a stockpot, sauces."""
    m.box("dark:2b2723", -1.3, 0.7, 1.0, 0.2, 1.22, 1.16, b=0.01)
    m.box("beacon:ff7a20", -1.25, 0.75, 1.15, 0.15, 1.17, 1.17)
    for i in range(16):
        x = -1.2 + i * 0.087
        m.box("wood:c99a63", x - 0.006, 0.56, 1.19, x + 0.006, 1.24, 1.2)
        m.box("plastic:a8542a" if i % 3 else "plastic:c9762b", x - 0.028, 0.82, 1.18, x + 0.028, 1.2, 1.225, b=0.012)
    m.lathe("metal:b9bec3", [(0, 1.0), (0.26, 1.0), (0.27, 1.38), (0.285, 1.39), (0.2, 1.46), (0.03, 1.49), (0.03, 1.53), (0, 1.53)], 18, cx=0.72, cy=1.05)
    for i, c in enumerate(("c8352b", "f2b52f", "7a4a26")):
        m.lathe("plastic:" + c, [(0, 1.0), (0.05, 1.0), (0.05, 1.16), (0.015, 1.22), (0.015, 1.26), (0, 1.26)], 10, cx=1.2 + 0.12 * (i % 2), cy=0.72 + i * 0.18)


@model("goods_dates", ao=0.5)
def goods_dates(m):
    """Boxes heaped with dates and nuts, a brass scale, gift boxes."""
    for i in range(4):
        x = -1.2 + i * 0.62
        m.box("wood:b98a55", x - 0.27, 0.62, 1.0, x + 0.27, 1.2, 1.14, b=0.006)
        c = ("6b3a1f", "8a5226", "c9a063", "4e2a18")[i]
        m.prism("plastic:" + c, [(0.65, 1.13), (1.17, 1.13), (1.05, 1.24), (0.91, 1.28), (0.77, 1.24)], x - 0.24, x + 0.24, plane="yz")
        with m.fine():
            for k in range(26):
                a, b = (k * 0.618) % 1, (k * 0.381) % 1
                y = 0.7 + 0.42 * b
                m.ball("plastic:" + c, x - 0.21 + 0.42 * a, y, 1.15 + 0.125 * (1 - abs(b - 0.5) * 1.7), 0.032, 6, 4, sz=0.7)
    for k in range(5):
        m.box(("paint:1f6f4a", "paint:c43b2f", "paint:d9a02b")[k % 3], 1.15 + 0.02 * (k % 2), 0.7, 1.0 + k * 0.1, 1.5, 1.1, 1.095 + k * 0.1, b=0.008)


@model("goods_cloth", ao=0.7)
def goods_cloth(m):
    """A rail of baju kurung and kebaya in festive colours behind the counter, folded cloth stacked on it."""
    m.cyl("chrome:d5dadd", -1.45, 2.4, 1.98, 0.018, 2.9, seg=8, axis="x")
    for s in (-1, 1):
        m.cyl("chrome:d5dadd", s * 1.42, 2.4, 0, 0.018, 1.98, seg=8)
    cols = ("1a8c7a", "c8455a", "d9a02b", "3a68a8", "7b3f9e", "e27a9a", "2f7d4f", "f0e2c4")
    for i, c in enumerate(cols):
        x = -1.22 + i * 0.35
        m.sweep(DARK, [(x, 2.4, 1.98), (x, 2.4, 1.86)], 0.006, 4)
        with m.at(x, 2.4, 0, rz=62):
            m.prism("paint:" + c, [(-0.2, 0.62), (0.2, 0.62), (0.155, 1.32), (0.17, 1.5), (0.36, 1.12), (0.44, 1.2), (0.22, 1.8), (0.07, 1.86), (0, 1.82), (-0.07, 1.86), (-0.22, 1.8), (-0.44, 1.2), (-0.36, 1.12), (-0.17, 1.5), (-0.155, 1.32)], -0.035, 0.035, b=0.012)
            m.box("gold:d9b23a", -0.19, -0.04, 0.66, 0.19, 0.04, 0.7)
    for i in range(6):
        for k in range(3 + i % 3):
            m.box("paint:" + cols[(i + k * 3) % 8], -1.45 + i * 0.5, 0.72, 1.0 + k * 0.06, -1.05 + i * 0.5, 1.2, 1.055 + k * 0.06, b=0.018)


@model("goods_toys", ao=0.5)
def goods_toys(m):
    """Balloons tied to the frame, pinwheels, balls and boxed toys."""
    cols = ("e23b3b", "2a63b0", "f2c230", "2f9f5a", "e27a9a", "7b3f9e")
    for i in range(6):
        x = -1.25 + i * 0.5
        z = 2.0 + 0.16 * (i % 2)
        m.ball("plastic:" + cols[i], x, 1.75, z, 0.2, 12, 8, sz=1.18)
        m.sweep("plastic:f3f0e6", [(x, 1.75, z - 0.23), (x * 0.9, 1.6, 1.4), (x * 0.82, 1.42, 1.0)], 0.004, 3)
    for i in range(5):
        x = -1.35 + i * 0.42
        m.cyl("plastic:f3f0e6", x, 0.72, 1.0, 0.008, 0.42, seg=5)
        with m.at(x, 0.70, 1.42, rx=90):
            for k in range(4):
                with m.at(rz=k * 90):
                    m.prism("plastic:" + cols[(i + k) % 6], [(0, 0), (0.13, 0.02), (0.07, 0.12)], 0, 0.012, plane="xy")
    for i in range(3):
        m.ball("plastic:" + cols[(i * 2 + 1) % 6], 0.55 + i * 0.3, 0.82, 1.12, 0.12, 12, 8)
        m.box("paint:" + cols[i * 2 % 6], 0.42 + i * 0.36, 1.05, 1.0, 0.72 + i * 0.36, 1.35, 1.26 + 0.08 * i, b=0.01)


@model("goods_drinks", ao=0.5)
def goods_drinks(m):
    """Three big drink dispensers with taps, a stack of cups, a tub of ice and coconuts."""
    for i, c in enumerate(("e8623a", "d9355a", "f0c030")):
        x = -1.15 + i * 0.62
        m.lathe("metal:c9ccd0", [(0, 1.0), (0.2, 1.0), (0.2, 1.1), (0, 1.1)], 16, cx=x, cy=0.95)
        m.lathe("plastic:" + c, [(0, 1.1), (0.19, 1.1), (0.19, 1.42), (0, 1.42)], 16, cx=x, cy=0.95)
        m.lathe("glass:e6f0f2", [(0.205, 1.1), (0.205, 1.56)], 16, cx=x, cy=0.95)
        m.lathe("metal:c9ccd0", [(0, 1.55), (0.22, 1.55), (0.22, 1.59), (0.05, 1.63), (0, 1.66)], 16, cx=x, cy=0.95)
        m.box("metal:8f959b", x - 0.02, 0.68, 1.13, x + 0.02, 0.77, 1.17)
        m.box("plastic:c8352b", x - 0.012, 0.67, 1.16, x + 0.012, 0.7, 1.22)
    for i in range(3):
        for k in range(6):
            m.lathe("plastic:f3f5f4", [(0, 1.0 + k * 0.045), (0.035, 1.0 + k * 0.045), (0.045, 1.09 + k * 0.045), (0, 1.09 + k * 0.045)], 8, cx=0.72 + i * 0.11, cy=0.68)
    for i in range(6):
        m.ball("leaf:6fa53f", 0.85 + 0.26 * (i % 3), 1.0 + 0.24 * (i // 3), 1.12, 0.125, 10, 7)


@model("bazaar_gate", ao=1.6)
def bazaar_gate(m):
    """The bazaar's lit gateway, 11.6 m wide: two patterned pylons, a pointed double arch, hanging lanterns.
    The name board sits on the band at 4.75 .. 5.95 m (the game adds the sign on both faces)."""
    a, g = "paint:@a=1f6f6a", "gold:d9b23a"
    for s in (-1, 1):
        x = s * 5.4
        m.box("concrete:b9b3a8", x - 0.5, -0.5, 0, x + 0.5, 0.5, 0.3, b=0.02)
        m.box(a, x - 0.38, -0.38, 0.3, x + 0.38, 0.38, 5.95, b=0.03)
        for y in (-0.39, 0.39):
            for z in (0.9, 1.95, 3.0, 4.05):
                with m.at(x, y, z + 0.4, rx=90 if y < 0 else -90):
                    for q in (0, 45):
                        with m.at(rz=q):
                            m.prism(g, [(-0.2, -0.2), (0.2, -0.2), (0.2, 0.2), (-0.2, 0.2)], -0.012, 0.012 + q * 0.0002, plane="xy", holes=[[(-0.15, -0.15), (0.15, -0.15), (0.15, 0.15), (-0.15, 0.15)]])
        m.lathe(g, [(0, 5.95), (0.34, 5.95), (0.3, 6.05), (0.36, 6.25), (0.3, 6.55), (0.06, 6.85), (0.03, 7.1), (0, 7.15)], 14, cx=x)
    # the band over the arch, lofted from upright strips
    n = 26
    top = lambda x: 5.95 + (1.2 * max(0, 1 - abs(x) / 2.6) ** 0.8 if abs(x) < 2.6 else 0)  # noqa: E731
    low = lambda x: 3.75 + 0.95 * max(0.0, 1 - (x / 4.75) ** 2) ** 0.5 if abs(x) < 4.75 else 3.75  # noqa: E731
    xs = [-5.1 + 10.2 * i / n for i in range(n + 1)]
    m.loft(a, [[(x, -0.22, low(x)), (x, 0.22, low(x)), (x, 0.22, top(x)), (x, -0.22, top(x))] for x in xs])
    for y in (-0.26, 0.26):
        m.sweep(g, [(x, y, low(x) + 0.02) for x in xs], 0.05, 6)
        m.sweep(g, [(x, y, top(x) - 0.02) for x in xs], 0.05, 6)
        with m.fine():
            for i in range(1, n):
                m.ball("lamp:ffffff", xs[i], y * 1.28, low(xs[i]) + 0.13, 0.05, 5, 4)
    for x in (-3.4, -1.7, 1.7, 3.4):
        lantern(m, x, 0, low(x) - 0.02, 0.8)


def lantern(m, x, y, z, s=1.0):
    """Hang a lantern from (x, y, z)."""
    m.use("lantern", x, y, z, sx=s, sy=s, sz=s)


@model("lantern", ground=False, ao=0.4)
def lantern_one(m):
    """A star-topped lantern of coloured glass on a chain; z = 0 is the hook."""
    g = "gold:d9b23a"
    with m.at():
        m.cyl(g, 0, 0, -0.35, 0.008, 0.35, seg=4)
        m.lathe(g, [(0, -0.33), (0.05, -0.36), (0.17, -0.5), (0, -0.5)], 8)
        m.lathe("lamp:ffffff", [(0, -0.84), (0.13, -0.84), (0.16, -0.66), (0.14, -0.51), (0, -0.51)], 8)
        for k in range(8):
            t = math.radians(k * 45)
            m.sweep(g, [(0.15 * math.cos(t), 0.15 * math.sin(t), -0.5), (0.175 * math.cos(t), 0.175 * math.sin(t), -0.66), (0.14 * math.cos(t), 0.14 * math.sin(t), -0.85)], 0.009, 4)
        m.lathe(g, [(0, -1.0), (0.03, -0.96), (0.15, -0.86), (0.15, -0.83), (0, -0.83)], 8)


@model("lantern_line", ground=False, ao=0.4)
def lantern_line(m):
    """8 m of festoon wire that sags between two posts, with bulbs and three lanterns; z = 0 is the posts' tops."""
    dip = lambda x: -0.55 * (1 - (x / 4) ** 2)  # noqa: E731
    m.sweep(DARK, [(x * 0.5, 0, dip(x * 0.5)) for x in range(-8, 9)], 0.009, 4, caps=False)
    for i in range(16):
        x = -3.75 + i * 0.5
        m.ball("lamp:ffffff", x, 0, dip(x) - 0.06, 0.05, 6, 5)
    for x in (-2.0, 0, 2.0):
        lantern(m, x, 0, dip(x), 0.62)


# ---------------------------------------------------------------------------------------------- the mall and the library
@model("mall_shop", ao=1.2)
def mall_shop(m):
    """3 m of the mall's street front, 4.55 m high: a stone plinth, a lit shop window with a display, a bronze fascia."""
    m.box("terrazzo:4b5257", -1.5, -0.1, 0, 1.5, 0.1, 0.35, b=0.01)
    for x in (-1.5, 1.38):
        m.box("terrazzo:@pier=d9cdb8", x, -0.22, 0, x + 0.12, 0.1, 4.55)
    m.box("glass:b9d2da", -1.38, 0.0, 0.35, 1.38, 0.012, 3.45)
    for x in (-0.46, 0.46):
        m.box("metal:8a6a45", x - 0.02, -0.03, 0.35, x + 0.02, 0.04, 3.45)
    m.box("metal:8a6a45", -1.38, -0.14, 3.45, 1.38, 0.1, 3.53)
    m.box("paint:@fascia=2f3b4a", -1.38, -0.12, 3.53, 1.38, 0.1, 4.2)
    m.box("lamp:ffffff", -1.2, -0.15, 3.44, 1.2, -0.11, 3.455)
    m.box("metal:8a6a45", -1.5, -0.24, 4.2, 1.5, 0.1, 4.32, b=0.01)
    m.box("plaster:@wall=f3ead9", -1.5, -0.16, 4.32, 1.5, 0.1, 4.55)


@model("mall_upper", ao=1.4)
def mall_upper(m):
    """3 m of the mall's upper front, 4.45 m high: glazing behind gold-bronze fins, floor band, parapet."""
    m.box("plaster:@wall=f3ead9", -1.5, 0.02, 0, 1.5, 0.12, 4.45)
    m.box("glass:8fb0bd", -1.42, 0.0, 0.5, 1.42, 0.018, 3.1)
    m.box("dark:33424b", -1.42, 0.0185, 0.5, 1.42, 0.0195, 3.1)
    for z in (0.46, 1.78, 3.1):
        m.box("metal:6d7277", -1.45, -0.05, z - 0.03, 1.45, 0.02, z + 0.03)
    for i in range(6):
        x = -1.25 + i * 0.5
        m.box("paint:@fin=c98f4a", x - 0.025, -0.5, 0.2, x + 0.025, -0.02, 3.55, b=0.006)
    for z in (0.12, 3.5):
        m.box("metal:8a6a45", -1.5, -0.42, z, 1.5, 0.02, z + 0.07)
    m.box("plaster:@wall=f3ead9", -1.5, -0.18, 3.75, 1.5, 0.12, 4.45, b=0.01)
    m.box("metal:c3c8cc", -1.5, -0.22, 4.4, 1.5, 0.14, 4.47)


@model("mall_canopy", ao=1.6)
def mall_canopy(m):
    """The mall entrance canopy, 12 m wide, 3.4 m out: a curved timber-lined blade on two raking columns."""
    pts = [(0.1, 4.62), (-1.4, 4.7), (-2.7, 4.92), (-3.5, 5.25)]
    m.prism("metal:c3c8cc", pts + [(y, z + 0.16) for y, z in reversed(pts)], -6, 6, plane="yz")
    for i in range(16):
        x = -5.8 + i * 0.773
        m.sweep("wood:b98350", [(x, y, z - 0.03) for y, z in pts], prof=[(-0.045, -0.03), (0.045, -0.03), (0.045, 0.03), (-0.045, 0.03)])
    m.box("metal:8a6a45", -6.05, -3.58, 5.2, 6.05, -3.46, 5.46, b=0.02)
    for s in (-1, 1):
        m.sweep("metal:e6e9ea", [(s * 5.7, -2.75, 0.1), (s * 5.45, -2.55, 4.85)], 0.09, 12, up=(1, 0, 0))
        m.cyl("metal:9aa0a6", s * 5.7, -2.75, 0, 0.19, 0.1, seg=14)
    for x in (-3.6, -1.2, 1.2, 3.6):
        m.cyl("lamp:ffffff", x, -1.6, 4.66, 0.12, 0.03, seg=12)


@model("library_fin", ao=1.4)
def library_fin(m):
    """3 m of the library front, 6.4 m high: tall glass behind timber book-spine fins of different heights."""
    m.box("concrete:cfc9bd", -1.5, -0.12, 0, 1.5, 0.12, 0.4, b=0.01)
    m.box("concrete:e6e2d8", -1.5, -0.35, 5.7, 1.5, 0.12, 6.45, b=0.01)
    for x in (-1.5, 1.44):
        m.box("metal:4a5258", x, -0.08, 0.4, x + 0.06, 0.06, 5.7)
    for z in (2.6, 4.4):
        m.box("metal:4a5258", -1.5, -0.07, z - 0.03, 1.5, 0.05, z + 0.03)
    cols = ("b5653a", "c98f4a", "2f7f86", "d9a86a", "8a4b2c", "c9a063", "3f6f8f")
    for i in range(7):
        h = (4.9, 4.2, 5.2, 3.9, 5.0, 4.5, 5.25)[i]
        x = -1.28 + i * 0.425
        m.box("paint:" + cols[i], x - 0.05, -0.42, 5.7 - h * 0.62, x + 0.05, -0.1, 5.72)
