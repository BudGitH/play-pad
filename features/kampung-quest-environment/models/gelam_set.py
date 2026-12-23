"""Gelam Bay's landmarks, from photos of Masjid Sultan, the old istana, the bay and its gardens (reference/reference.md).
Own designs in the same spirit, with generic names: a golden-domed mosque, a yellow heritage house, a patterned street
gate, and across the water a hotel of three towers under a sky deck, a petal-shaped museum, an observation wheel,
steel garden trees, a river boat."""
import math

from envkit import arch_outline, model
from street_set import TRIM, lantern, shutter, tri

CREAM, BAND, GOLD, GREEN = "plaster:f6eedc", "paint:b7603f", "dome:e2b23c", "paint:2f6f5a"


def onion(m, x, y, z, r, seg=28):
    """A golden onion dome on a drum with a ring of dark glass bottle-ends, a finial with a crescent."""
    m.lathe(CREAM, [(r * 0.98, -r * 0.62), (r * 0.98, -0.02), (r * 1.06, 0.0), (r * 1.06, r * 0.05), (r * 0.9, r * 0.09)], seg, cx=x, cy=y, cz=z)
    m.lathe("plastic:20352f", [(r * 0.93, r * 0.06), (r * 0.93, r * 0.16), (r * 0.9, r * 0.18)], seg, cx=x, cy=y, cz=z)
    prof = [(0.90, 0.16), (1.0, 0.34), (1.05, 0.55), (1.045, 0.78), (0.97, 1.02), (0.82, 1.25), (0.60, 1.46), (0.36, 1.63), (0.16, 1.76), (0.05, 1.9), (0.0, 1.98)]
    m.lathe(GOLD, [(a * r, b * r) for a, b in prof], seg, cx=x, cy=y, cz=z)
    m.lathe(GOLD, [(0, 1.9 * r), (0.05 * r, 1.93 * r), (0.09 * r, 2.02 * r), (0.03 * r, 2.12 * r), (0.055 * r, 2.2 * r), (0.015 * r, 2.28 * r), (0.012 * r, 2.45 * r), (0, 2.45 * r)], 10, cx=x, cy=y, cz=z)
    crescent(m, x, y, z + 2.6 * r, 0.17 * r)


def crescent(m, x, y, z, r, mat=GOLD):
    """An upright crescent (its horns up), facing the front."""
    out = [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in range(130, 411, 20)]
    c, q = 0.36 * r, 0.77 * r
    a1 = math.atan2(out[-1][1] - c, out[-1][0])
    a0 = math.atan2(out[0][1] - c, out[0][0])
    inn = [(q * math.cos(a1 + (a0 - 2 * math.pi - a1) * i / 12), c + q * math.sin(a1 + (a0 - 2 * math.pi - a1) * i / 12)) for i in range(1, 12)]
    with m.at(x, y, z):
        m.prism(mat, out + inn, -0.1 * r - 0.01, 0.1 * r + 0.01)


def bays(m, x0, x1, y, z0, h, n, rz=0):
    """A wall face of n arched windows (face at y), turned round the middle of the building."""
    w = (x1 - x0) / n
    with m.at(rz=rz):
        for i in range(n):
            m.use("gelam_bay", x0 + w * (i + 0.5), y, z0, sx=w / 2.8, sz=h / 3.2)


@model("gelam_bay", ground=False, ao=1.2)
def gelam_bay(m):
    """One 2.8 x 3.2 m bay: a pointed window in a moulded surround, green glazing bars, a thin pilaster on its left."""
    w, h, kind = 2.8, 3.2, "pointed"
    hw, sp = w * 0.31, h * 0.60
    m.prism(TRIM, arch_outline(-hw - 0.16, hw + 0.16, 0, sp, kind, 5), -0.10, 0.02, holes=[arch_outline(-hw, hw, 0.05, sp, kind, 5)])
    m.prism("pane:24423b", arch_outline(-hw, hw, 0.05, sp, kind, 5), -0.02, 0.01)
    m.box(GREEN, -0.03, -0.05, 0.05, 0.03, 0, sp + hw * 0.9)
    for zz in (h * 0.2, h * 0.4, sp):
        m.box(GREEN, -hw, -0.045, zz - 0.025, hw, 0, zz + 0.025)
    for x in (-w / 2, w / 2):
        m.box(TRIM, x - 0.12, -0.16, -0.35, x + 0.12, 0.02, h + 0.1, b=0.015)


@model("gelam_merlon", ground=False, ao=0.6)
def gelam_merlon(m):
    """One pointed battlement, 0.72 of a 1 m module wide, 0.55 m high."""
    m.prism(CREAM, [(-0.36, 0), (0.36, 0), (0.36, 0.28), (0, 0.55), (-0.36, 0.28)], -0.09, 0.09)


def merlons(m, x0, x1, y, z, n, h=0.55):
    """A row of pointed battlements."""
    w = (x1 - x0) / n
    for i in range(n):
        m.use("gelam_merlon", x0 + w * (i + 0.5), y, z, sx=w, sz=h / 0.55)


@model("gelam_minaret", ao=1.6)
def gelam_minaret(m):
    """The mosque's corner minaret, 17.5 m high."""
    minaret(m, 0, 0, 17.5, 0.95)


def minaret(m, x, y, h, r):
    """A slim octagonal minaret with two balconies and a small onion dome."""
    m.box(CREAM, x - r * 1.25, y - r * 1.25, 0, x + r * 1.25, y + r * 1.25, h * 0.42, b=0.03)
    m.box(BAND, x - r * 1.32, y - r * 1.32, h * 0.40, x + r * 1.32, y + r * 1.32, h * 0.415)
    m.lathe(CREAM, [(r * 1.0, h * 0.42), (r * 0.95, h * 0.64), (r * 1.35, h * 0.665), (r * 1.4, h * 0.68), (r * 1.4, h * 0.70), (r * 0.85, h * 0.70), (r * 0.8, h * 0.85), (r * 1.15, h * 0.87), (r * 1.15, h * 0.885), (0, h * 0.885)], 8, cx=x, cy=y)
    for z in (0.5, 0.58, 0.75, 0.81):
        rr = r * (1.0 if z < 0.65 else 0.86)
        m.lathe(BAND, [(rr, h * z), (rr + 0.03, h * z + 0.03), (rr + 0.03, h * z + 0.14), (rr, h * z + 0.17)], 8, cx=x, cy=y)
    for zz, rr in ((0.70, 1.36), (0.885, 1.1)):
        for k in range(8):
            a = math.radians(k * 45 + 22.5)
            m.cyl(TRIM, x + rr * r * 0.96 * math.cos(a), y + rr * r * 0.96 * math.sin(a), h * zz, 0.045, 0.62, seg=5)
        m.lathe(TRIM, [(rr * r * 0.93, h * zz + 0.6), (rr * r * 1.02, h * zz + 0.6), (rr * r * 1.02, h * zz + 0.7), (rr * r * 0.93, h * zz + 0.7)], 8, a0=22.5, a1=382.5, cx=x, cy=y)
    m.lathe(CREAM, [(r * 0.5, h * 0.885), (r * 0.5, h * 0.95)], 8, cx=x, cy=y)
    onion(m, x, y, h * 0.965, r * 0.62, 14)


@model("masjid_gelam", ao=2.6, ao_gain=0.65)
def masjid(m):
    """The mosque: 26 m wide, 20 m deep, two storeys of pointed arches, a gold dome front and back, corner minarets,
    a stepped porch in the middle of the front (-Y)."""
    w, d, h = 13.0, 10.0, 9.4
    m.box("terrazzo:d8cfbd", -w - 0.8, -d - 0.8, 0, w + 0.8, d + 0.8, 0.45, b=0.03)
    m.box(CREAM, -w, -d, 0.45, w, d, h)
    for z, o in ((4.75, 0.22), (8.75, 0.25), (9.25, 0.4)):
        m.box(TRIM, -w - o, -d - o, z, w + o, d + o, z + 0.18, b=0.02)
    m.box(BAND, -w - 0.03, -d - 0.03, 4.5, w + 0.03, d + 0.03, 4.72)
    m.box(BAND, -w - 0.03, -d - 0.03, 8.5, w + 0.03, d + 0.03, 8.7)
    for s in (-1, 1):
        a, b = sorted((s * 4.2, s * (w - 0.6)))
        bays(m, a, b, -d, 0.95, 3.2, 3)
        bays(m, a, b, -d, 5.3, 2.9, 3)
        bays(m, -d + 0.8, d - 0.8, -w, 0.95, 3.2, 5, rz=s * 90)
        bays(m, -d + 0.8, d - 0.8, -w, 5.3, 2.9, 5, rz=s * 90)
        merlons(m, *sorted((s * 4.4, s * w)), -d, h + 0.03, 9)
        with m.at(rz=s * 90):
            merlons(m, -d, d, -w, h + 0.03, 19)
    # the front pavilion: a taller block carrying the great dome, with a deep central arch
    y = -d - 1.2
    m.box(CREAM, -4.0, y, 0.45, 4.0, -d + 4, 11.2)
    m.box(TRIM, -4.25, y - 0.25, 10.6, 4.25, -d + 4.25, 10.8, b=0.02)
    m.box(TRIM, -4.4, y - 0.4, 11.0, 4.4, -d + 4.4, 11.25, b=0.02)
    m.box(BAND, -4.03, y - 0.03, 10.3, 4.03, -d + 4.03, 10.55)
    merlons(m, -4.2, 4.2, y - 0.1, 11.25, 11, 0.6)
    m.prism(TRIM, arch_outline(-2.5, 2.5, 0.45, 5.6, "pointed", 9), y - 0.14, y + 0.02, holes=[arch_outline(-2.1, 2.1, 0.5, 5.6, "pointed", 9)])
    m.prism("plastic:1d3a34", arch_outline(-2.1, 2.1, 0.5, 5.6, "pointed", 9), y - 0.02, y + 0.01)
    for s in (-1, 1):  # tall timber doors with gold star panels
        m.box("wood:7a4a26", min(0, s * 1.35) + 0.02, y - 0.09, 0.5, max(0, s * 1.35) - 0.02, y - 0.02, 3.9, b=0.01)
        for z in (1.2, 2.3, 3.3):
            star(m, s * 0.68, y - 0.095, z, 0.34)
        m.box(TRIM, s * 3.3 - 0.35, y - 0.2, 0.45, s * 3.3 + 0.35, y + 0.02, 10.3, b=0.02)
        for k in range(4):
            star(m, s * 3.3, y - 0.205, 2.2 + k * 2.2, 0.26, "paint:2f7f6a")
    m.box(GREEN, -2.1, y - 0.1, 3.9, 2.1, y - 0.02, 4.1)
    star(m, 0, y - 0.03, 5.9, 0.95)
    # porch: a scalloped canopy on slim columns (the wudu stays indoors)
    for s in (-1, 1):
        for yy in (y - 3.0, y - 0.5):
            m.lathe(TRIM, [(0.26, 0.45), (0.26, 0.6), (0.15, 0.72), (0.14, 3.2), (0.28, 3.42), (0.28, 3.55)], 12, cx=s * 2.7, cy=yy)
    m.box("terrazzo:d8cfbd", -3.4, y - 3.7, 0, 3.4, y, 0.45, b=0.02)
    m.box("terrazzo:c9bfac", -3.0, y - 4.1, 0, 3.0, y - 3.7, 0.15)
    m.box("terrazzo:c9bfac", -3.2, y - 3.9, 0, 3.2, y - 3.7, 0.30)
    m.box(CREAM, -3.1, y - 3.4, 3.5, 3.1, y, 3.85, b=0.02)
    m.box(TRIM, -3.3, y - 3.6, 3.85, 3.3, y, 4.0, b=0.02)
    merlons(m, -3.2, 3.2, y - 3.45, 4.0, 11, 0.4)
    onion(m, 0, -d + 1.4, 12.9, 3.1)
    onion(m, 0, d - 4.0, 11.4, 2.6)
    m.box(CREAM, -3.2, d - 7.2, h, 3.2, d - 0.8, 10.4)
    m.lathe(CREAM, [(3.0, 10.4), (2.6, 11.2)], 24, cy=d - 4.0)
    for x, yy in ((-w + 0.8, -d + 0.8), (w - 0.8, -d + 0.8), (-w + 0.8, d - 0.8), (w - 0.8, d - 0.8)):
        k = 1 if yy < 0 else 0.84
        m.use("gelam_minaret", x, yy, 0, sx=k, sy=k, sz=k)


def star(m, x, y, z, r, mat="gold:d9b23a"):
    """An eight-pointed star of two crossed squares, a flat relief facing the front."""
    pts = []
    for k in range(16):
        q = r if k % 2 == 0 else r * 0.765
        pts.append((x + q * math.cos(math.radians(22.5 * k)), z + q * math.sin(math.radians(22.5 * k))))
    m.prism(mat, pts, y - 0.03, y + 0.02)


@model("heritage_house", ao=2.0, ao_gain=0.65)
def heritage(m):
    """The yellow heritage house: 18 m wide, 11 m deep, a columned carriage porch, tall shutters, hipped tiled roof."""
    y_, w, d, h = "plaster:@wall=f2c84f", 9.0, 5.5, 7.6
    m.box("concrete:cfc9bd", -w - 0.5, -d - 0.5, 0, w + 0.5, d + 0.5, 0.5, b=0.02)
    m.box(y_, -w, -d, 0.5, w, d, h)
    for z, o in ((3.95, 0.12), (7.2, 0.14), (7.42, 0.3)):
        m.box(TRIM, -w - o, -d - o, z, w + o, d + o, z + 0.2, b=0.015)
    for s in (0, 1):
        with m.at(rz=180 * s):
            for x in (-7.3, -4.9, 4.9, 7.3) + ((-2.2, 0, 2.2) if s else ()):
                m.use("shutter_flat", x, -d, 1.0, sx=1.15)
                m.use("shutter_arch", x, -d, 4.55, sx=1.15, sz=1.13)
            for x in (-w + 0.2, -6.1, -3.7, 3.7, 6.1, w - 0.2):
                m.box(TRIM, x - 0.16, -d - 0.1, 0.5, x + 0.16, -d + 0.02, 7.2, b=0.012)
    for s in (-1, 1):
        with m.at(rz=s * 90):
            for x in (-3.2, 0, 3.2):
                m.use("shutter_flat", x, -w, 1.0, sx=1.15)
                m.use("shutter_arch", x, -w, 4.55, sx=1.15, sz=1.13)
    # the entrance under the porch: a double door with a fanlight between two tall windows
    m.prism(TRIM, arch_outline(-1.15, 1.15, 0.5, 3.0, "round", 12), -d - 0.12, -d + 0.02, holes=[arch_outline(-0.95, 0.95, 0.5, 2.85, "round", 12)])
    m.prism("pane:2b3d42", arch_outline(-0.95, 0.95, 0.5, 2.85, "round", 12), -d - 0.03, -d + 0.01)
    for s in (-1, 1):
        m.box("wood:7a4a26", min(0, s * 0.94) + 0.012, -d - 0.1, 0.5, max(0, s * 0.94) - 0.012, -d - 0.02, 2.75, b=0.01)
        for z in (0.75, 1.75):
            m.box("wood:93603a", s * 0.48 - 0.32, -d - 0.12, z, s * 0.48 + 0.32, -d - 0.09, z + 0.8, b=0.012)
        m.ball("gold:d9b23a", s * 0.12, -d - 0.13, 1.6, 0.035)
        m.use("shutter_flat", s * 2.1, -d, 1.0, sx=1.0)
    # the porch: four pairs of columns carry a balcony room
    y0 = -d - 4.0
    m.box("concrete:cfc9bd", -3.4, y0 - 0.2, 0, 3.4, -d, 0.2, b=0.02)
    for x in (-2.9, 2.9):
        for yy in (y0 + 0.3, y0 + 2.2):
            m.lathe(TRIM, [(0.32, 0.2), (0.32, 0.42), (0.21, 0.52), (0.18, 3.35), (0.3, 3.55), (0.3, 3.75)], 14, cx=x, cy=yy)
    m.box(TRIM, -3.4, y0, 3.75, 3.4, -d, 4.15, b=0.02)
    m.box(y_, -3.1, y0 + 0.3, 4.15, 3.1, -d + 0.1, 7.6)
    with m.at(0, y0 + 0.3, 0):
        for x in (-1.9, 0, 1.9):
            shutter(m, x, 4.8, 1.05, 1.6, arched=True, louvres=9, open_=0 if x else 60)
    m.box(TRIM, -3.3, y0 + 0.05, 7.2, 3.3, -d + 0.1, 7.45, b=0.015)
    m.prism(TRIM, [(-3.5, 7.6), (3.5, 7.6), (0, 9.35)], y0 + 0.02, y0 + 0.32)
    m.prism(y_, [(-2.7, 7.75), (2.7, 7.75), (0, 9.05)], y0 - 0.03, y0 + 0.02)
    star(m, 0, y0 - 0.05, 8.2, 0.34, "gold:d9b23a")
    for s in (-1, 1):
        m.prism("roof:@roof=b5603c", [(s * 3.75, 7.55), (0, 9.5), (0, 9.62), (s * 3.75, 7.67)], y0 - 0.2, -d + 3.0)
    # the hipped roof
    e, rz, rx = 0.7, 10.6, 4.5
    a = [(-w - e, -d - e, 7.55), (w + e, -d - e, 7.55), (w + e, d + e, 7.55), (-w - e, d + e, 7.55)]
    r0, r1 = (-rx, 0, rz), (rx, 0, rz)
    for f in ((a[0], a[1], r1, r0), (a[2], a[3], r0, r1)):
        m.quad("roof:@roof=b5603c", *f)
    for f in ((a[1], a[2], r1), (a[3], a[0], r0)):
        tri(m, "roof:@roof=b5603c", f)
    m.quad(TRIM, a[3], a[2], a[1], a[0])
    for p, q in ((a[0], r0), (a[3], r0), (a[1], r1), (a[2], r1), (r0, r1)):
        m.sweep("roof:9a4f30", [p, q], 0.13, 6)
    with m.fine():
        for i in range(34):
            x = -w - e + (2 * (w + e)) * (i + 0.5) / 34
            for s in (-1, 1):
                t = min(1, (w + e - abs(x)) / (w + e - rx))
                if t > 0.03:
                    m.sweep("roof:@roof=b5603c", [(x, s * (d + e), 7.6), (x, s * (d + e) * (1 - t), 7.6 + (rz - 7.55) * t)], 0.06, 5, caps=False, up=(1, 0, 0))


@model("street_gate", ao=1.6)
def street_gate(m):
    """The pedestrian street's gate, 9 m wide: a bronze lattice arch with a pointed opening 5.6 m wide, star panels."""
    c, g = "paint:5a4636", "gold:c9973a"
    for s in (-1, 1):
        x = s * 3.65
        m.box("terrazzo:8a7a68", x - 0.75, -0.55, 0, x + 0.75, 0.55, 0.5, b=0.02)
        m.box(c, x - 0.62, -0.4, 0.5, x + 0.62, 0.4, 6.4, b=0.02)
        for f in (-1, 1):
            for k in range(4):
                with m.at(rz=0 if f < 0 else 180):
                    star(m, x * (1 if f < 0 else -1), -0.41, 1.4 + k * 1.3, 0.46, g)
        onion_ball(m, x, 0, 6.4, 0.42)
    n = 26
    xs = [-3.05 + 6.1 * i / n for i in range(n + 1)]

    def low(x):
        t = min(1, abs(x) / 2.8)
        return 4.0 + 2.0 * (1 - t ** 1.7)
    m.loft(c, [[(x, -0.35, low(x)), (x, 0.35, low(x)), (x, 0.35, 7.2 - 0.8 * abs(x) / 3.05), (x, -0.35, 7.2 - 0.8 * abs(x) / 3.05)] for x in xs])
    for y in (-0.38, 0.38):
        m.sweep(g, [(x, y, low(x) + 0.04) for x in xs], 0.06, 6)
        m.sweep(g, [(x, y, 7.2 - 0.8 * abs(x) / 3.05) for x in xs], 0.06, 6)
    crescent(m, 0, 0, 7.75, 0.36, g)
    m.cyl(g, 0, 0, 7.15, 0.04, 0.3, seg=6)
    lantern(m, 0, 0, 5.98, 1.1)


def onion_ball(m, x, y, z, r):
    """A small finial."""
    m.lathe("gold:c9973a", [(0, 0), (r, 0), (r * 0.8, r * 0.25), (r * 1.05, r * 0.7), (r * 0.7, r * 1.3), (r * 0.15, r * 1.9), (0, r * 2.2)], 12, cx=x, cy=y, cz=z)


# ---------------------------------------------------------------------------------------------- the bay
@model("bay_hotel", ao=8, ao_gain=0.5)
def bay_hotel(m):
    """Three splayed towers, 62 m high, with a long boat-shaped garden deck across their tops (front = the bay)."""
    for k in (-1, 0, 1):
        cx = k * 27
        for s in (-1, 1):  # two slabs per tower: the back one straight, the front one sweeping out at the foot
            rings = []
            for i in range(9):
                z = 58 * i / 8
                spread = (6.5 if s < 0 else 1.2) * (1 - i / 8) ** 2.2
                y = s * 3.0 + s * spread
                w = 9.2
                rings.append([(cx - w, y - 2.6, z), (cx + w, y - 2.6, z), (cx + w, y + 2.6, z), (cx - w, y + 2.6, z)])
            m.loft("plaster:eef0ee", rings)
            for i in range(17):  # balconies: a dark glass band per floor pair
                z = 2.2 + i * 3.35
                t = (1 - z / 58) if z < 58 else 0
                y = s * 3.0 + s * (6.5 if s < 0 else 1.2) * t ** 2.2 + s * 2.62
                y0, y1 = min(y, y - s * 0.4), max(y, y - s * 0.4) + 0.02
                m.box("plastic:6f93a6", cx - 8.8, y0, z, cx + 8.8, y1, z + 1.7)
                for j in range(5 if s < 0 else 0):  # some of the rooms on the bay side are in
                    if (i * 7 + j * 5 + k * 3 + i * j) % 5 < 2:
                        m.box("pane:6f93a6", cx - 8.6 + j * 3.5, y0 - 0.05, z + 0.1, cx - 5.6 + j * 3.5, y0, z + 1.6)
        m.box("plastic:7fa3b4", cx - 7.5, -1.5, 2, cx + 7.5, 1.5, 57)
    m.box("neon:9fd8ff", -44, -7.6, 57.4, 50, -7.3, 57.9)
    n = 24
    deck = []
    for i in range(n + 1):
        t = i / n
        x = -46 + 98 * t
        w = 7.2 * math.sin(math.pi * min(1, 0.10 + 0.88 * t)) ** 0.55
        y = -1.5 + 3.5 * math.sin(math.pi * t)
        deck.append([(x, y - w, 61.6), (x, y - w * 0.55, 58.2), (x, y + w * 0.55, 58.2), (x, y + w, 61.6), (x, y + w, 62.6), (x, y - w, 62.6)])
    with m.shade(50):
        m.loft("plastic:f3f5f4", deck)
    for i in range(1, 22):
        t = i / 22
        y = -1.5 + 3.5 * math.sin(math.pi * t)
        m.ball("leaf:4f8f3f", -46 + 98 * t, y + 2.2 * (-1) ** i, 63.6, 1.4 + 0.3 * (i % 3), 7, 5)


@model("bay_museum", ao=6, ao_gain=0.55)
def bay_museum(m):
    """A white museum like an open flower: ten boat-shaped petals of different lengths round a glass heart."""
    for k in range(10):
        a = math.radians(k * 36 + 8)
        ln = (13, 17, 20, 18, 14, 11, 10, 12, 15, 12)[k]
        rise = (11, 14.5, 17, 15, 11.5, 9, 8.5, 9.5, 12, 10)[k]
        c, s = math.cos(a), math.sin(a)
        rings = []
        for i in range(9):
            t = i / 8
            r = 3.2 + (ln - 3.2) * t
            z = 3.0 + rise * t ** 1.55
            w = 0.9 + 2.9 * math.sin(math.pi * (0.10 + 0.62 * t))
            keel = 2.4 * (1 - 0.45 * t)
            row = []
            for u, v in ((-w, 0), (-w * 0.62, -keel * 0.72), (0, -keel), (w * 0.62, -keel * 0.72), (w, 0), (0, -0.25)):
                row.append((c * r - s * u, s * r + c * u, z + v))
            rings.append(row)
        with m.shade(45):
            m.loft("plastic:f4f6f7", rings)
        tip = rings[-1]
        m.quad("plastic:7fa3b4", *[(p[0] * 1.002, p[1] * 1.002, p[2] - 0.2) for p in (tip[1], tip[3], tip[4], tip[0])])
    m.lathe("pane:7fa3b4", [(0, 0), (4.6, 0), (4.0, 3.2), (3.0, 5.2), (0, 5.6)], 20)
    m.lathe("concrete:d8d3c8", [(0, 0), (11, 0), (11, 0.5), (0, 0.5)], 30)


@model("bay_wheel", ao=4, ao_gain=0.4)
def bay_wheel(m):
    """An observation wheel 44 m across on two raking legs, with 28 glass capsules."""
    r, z = 22.0, 27.0
    for y in (-0.9, 0.9):
        m.sweep("metal:e6e9ea", [(r * math.cos(math.radians(a)), y, z + r * math.sin(math.radians(a))) for a in range(0, 360, 8)], 0.22, 6, closed=True, up=(0, 1, 0))
    for k in range(28):
        a = math.radians(k * 360 / 28)
        c, s = math.cos(a), math.sin(a)
        m.sweep("metal:c3c8cc", [(c * r, -0.9, z + s * r), (c * r, 0.9, z + s * r)], 0.12, 5)
        m.sweep("metal:c3c8cc", [(0, 0.5 * (-1) ** k, z), (c * r, 0.0, z + s * r)], 0.05, 4)
        with m.at(c * (r + 1.3), 0, z + s * (r + 1.3)):
            m.lathe(("neon:7fd0ff", "neon:c79bff", "neon:ff9ed0", "neon:ffd27a")[k % 4] if k % 2 else "plastic:9fc4d4", [(0, -0.9), (0.8, -0.7), (0.95, 0.0), (0.8, 0.7), (0, 0.9)], 10)
    m.cyl("metal:e6e9ea", 0, -2.2, z, 0.9, 4.4, seg=14, axis="y")
    for s in (-1, 1):
        for y in (-1, 1):
            m.sweep("metal:e6e9ea", [(s * 11, y * 5.5, 0), (0, y * 1.9, z)], 0.55, 8, up=(0, 1, 0))
    m.box("plaster:f3f0e8", -17, -7, 0, 17, 7, 4.2, b=0.2)
    m.box("pane:7fa3b4", -17.05, -7.05, 1.0, 17.05, 7.05, 3.0)


@model("garden_tree", ao=2.5, ao_gain=0.5)
def garden_tree(m):
    """A steel garden tree 14 m high: a planted trunk in a lattice of rods that flares into a wide crown."""
    m.lathe("concrete:cfc9bd", [(0, 0), (2.3, 0), (2.3, 0.45), (1.9, 0.5), (0, 0.5)], 20)
    prof = [(0.95, 0.5), (0.8, 4.0), (0.75, 8.0), (0.95, 10.5)]
    m.lathe("hedge:ffffff", prof, 12)
    with m.fine():
        for i in range(60):
            a = i * 2.4
            zz = 0.8 + (i * 0.618 % 1) * 8.8
            m.ball(("paint:e24f7a", "leaf:7fae3f", "paint:b45fd0", "leaf:4f8f3f")[i % 4], 0.86 * math.cos(a), 0.86 * math.sin(a), zz, 0.16, 6, 4)
    for k in range(12):
        m.use("garden_rod", rz=k * 30)


@model("garden_rod", ground=False, ao=2.0)
def garden_rod(m):
    """A twelfth of the garden tree's lattice: two rods that flare into the crown, the hoops between them, a lamp."""
    path = [(1.15, 0.5), (0.95, 5.0), (1.1, 9.0), (1.9, 11.2), (3.4, 12.6), (5.2, 13.4), (6.0, 13.7)]
    for k in range(2):
        a, a2 = math.radians(k * 15), math.radians(k * 15 + 15)
        c, s = math.cos(a), math.sin(a)
        m.sweep("neon:@rod=b0598f", [(c * (r + (0.5 * k if r > 5.9 else 0)), s * (r + (0.5 * k if r > 5.9 else 0)), z) for r, z in path], 0.055, 5)
        for r, z in ((3.4, 12.6), (5.2, 13.4)):
            m.sweep("neon:@rod=b0598f", [(c * r, s * r, z), (math.cos(a2) * r, math.sin(a2) * r, z)], 0.035, 4)
    m.ball("lamp:ffffff", 4.3, 0, 12.95, 0.1, 6, 5)


@model("bumboat", ground=False, ao=1.4)
def bumboat(m):
    """A river boat 12 m long: a tyre-hung timber hull with a painted bow, a slatted cabin with a curved roof."""
    rings = []
    for i in range(13):
        t = i / 12
        x = -6 + 12 * t
        w = 1.75 * math.sin(math.pi * (0.16 + 0.80 * t)) ** 0.6
        sheer = 0.95 + 0.85 * abs(t - 0.45) ** 1.8 * 2.2
        rings.append([(x, -w, sheer), (x, -w * 0.82, 0.05), (x, 0, -0.45), (x, w * 0.82, 0.05), (x, w, sheer), (x, w * 0.9, sheer), (x, 0, sheer - 0.25), (x, -w * 0.9, sheer)])
    m.loft("paint:@hull=7a3a26", rings)
    for s in (-1, 1):
        m.sweep("paint:f3e2b8", [(r[0][0], s * abs(r[0][1]) * 1.01, r[0][2] + 0.02) for r in rings], 0.07, 6)
        for i in range(2, 10, 2):
            r = rings[i][0]
            with m.at(r[0], s * (abs(r[1]) + 0.05), r[2] - 0.45, rx=90):
                m.lathe("dark:23262a", [(0.16, -0.07), (0.3, -0.07), (0.3, 0.07), (0.16, 0.07), (0.16, -0.07)], 12)
    m.box("wood:b98350", -3.4, -1.2, 0.72, 3.2, 1.2, 0.84)
    for x in (-3.2, -1.6, 0, 1.6, 3.0):
        for s in (-1, 1):
            m.box("paint:2f6f5a", x - 0.05, s * 1.22 - 0.05, 0.84, x + 0.05, s * 1.22 + 0.05, 2.5)
    pts = [(-1.5 + 3.0 * i / 8, 2.5 + 0.3 * math.sin(math.pi * i / 8)) for i in range(9)]
    m.prism("paint:@roof=c8453a", pts + [(y, z + 0.06) for y, z in reversed(pts)], -3.6, 3.4, plane="yz")
    for s in (-1, 1):
        for x0, x1 in ((-2.8, -1.5), (-0.1, 2.6)):  # the gap amidships is the way aboard
            m.box("wood:a8703f", x0, s * 0.95 - 0.2, 1.2, x1, s * 0.95 + 0.2, 1.26)
            for x in (x0 + 0.1, x1 - 0.1):
                m.box("wood:8a5a34", x - 0.03, s * 0.95 - 0.16, 0.84, x + 0.03, s * 0.95 + 0.16, 1.2)
        for x in (-2.0, 0, 2.0):
            lantern(m, x, s * 1.4, 2.52, 0.55)


@model("bay_rail", ao=0.6)
def bay_rail(m):
    """3 m of the waterfront railing: steel uprights, a wide timber top, tension wires, a foot light."""
    m.box("wood:a8703f", -1.5, -0.08, 1.02, 1.5, 0.08, 1.08, b=0.012)
    for x in (-1.45, 0, 1.45):
        m.prism("metal:8f959b", [(-0.05, 0), (0.05, 0), (0.05, 1.02), (-0.02, 1.02)], x - 0.012, x + 0.012, plane="yz")
    for z in (0.2, 0.36, 0.52, 0.68, 0.84):
        m.sweep("chrome:d5dadd", [(-1.5, 0.0, z), (1.5, 0.0, z)], 0.006, 4, caps=False)
    m.box("concrete:cfc9bd", -1.5, -0.16, 0, 1.5, 0.16, 0.1)


@model("cable_pavilion", ao=1.8)
def pavilion(m):
    """A small bayfront shelter: a leaf-shaped roof on a leaning mast, a round bench under it (seat at 0.46 m)."""
    m.sweep("metal:e6e9ea", [(0.5, 0, 0), (0.1, 0, 3.4)], 0.11, 10, up=(0, 1, 0))
    n = 10
    rows = []
    for i in range(n + 1):
        t = i / n
        x = -3.2 + 6.4 * t
        w = 2.4 * math.sin(math.pi * (0.04 + 0.92 * t)) ** 0.8
        rows.append([(x, -w + 2 * w * j / 6, 3.3 + 0.5 * math.sin(math.pi * t) - 0.35 * abs(j / 3 - 1) ** 2 + 0.25 * t) for j in range(7)])
    with m.shade(60):
        m.loft("plastic:f3f5f4", [list(reversed([(x, y, z + 0.07) for x, y, z in r])) for r in rows], closed=False, caps=False, recalc=False)
        m.loft("wood:c79a68", rows, closed=False, caps=False, recalc=False)
    m.lathe("concrete:cfc9bd", [(1.05, 0), (1.45, 0), (1.45, 0.38), (1.05, 0.38), (1.05, 0)], 24)
    m.lathe("wood:a8703f", [(0.98, 0.38), (1.52, 0.38), (1.52, 0.46), (0.98, 0.46), (0.98, 0.38)], 24)


@model("bay_jetty", ground=False, ao=1.0)
def jetty(m):
    """The boat jetty: a 12 m timber walk out from the quay (y = 0, the water side is -Y) on round piles, rails on
    both sides with an opening at the boat's berth (right-hand side, y -11 .. -7), a small vaulted roof over the end."""
    for i in range(24):
        m.box("wood:a97848", -1.8, -(i + 1) * 0.5 + 0.02, -0.06, 1.8, -i * 0.5 - 0.02, 0.1)
    for x in (-1.5, 1.5):
        m.box("wood:7a5433", x - 0.09, -12, -0.3, x + 0.09, 0.2, -0.06)
        for y in (-1.5, -6.5, -11.6):
            m.cyl("concrete:9a958a", x, y, -2.2, 0.16, 1.95, seg=10)
    m.box("rubber:2b2f33", 1.8, -11, -0.35, 1.9, -7, 0.06)

    def rail(x, y0, y1):
        n = max(1, round((y1 - y0) / 1.5))
        for k in range(n + 1):
            y = y0 + (y1 - y0) * k / n
            m.cyl("metal:e6e9ea", x, y, 0.1, 0.03, 1.0, seg=8)
        for z in (0.45, 0.78):
            m.cyl("metal:c3c8cc", x, y0, z, 0.012, y1 - y0, seg=6, axis="y")
        m.box("wood:c98f55", x - 0.045, y0 - 0.04, 1.08, x + 0.045, y1 + 0.04, 1.13)
    rail(-1.7, -11.9, -0.1)
    rail(1.7, -6.9, -0.1)
    rail(1.7, -11.9, -11.1)
    for x in (-1.55, 1.55):
        for y in (-11.5, -7.3):
            m.cyl("metal:e6e9ea", x, y, 0.1, 0.05, 2.5, seg=8)
    pts = [(-1.95 + 3.9 * i / 8, 2.55 + 0.5 * math.sin(math.pi * i / 8)) for i in range(9)]
    m.prism("plastic:f3f5f4", pts + [(x, z + 0.06) for x, z in reversed(pts)], -12.1, -6.8)
    m.box("lamp:ffffff", -0.05, -10.5, 2.98, 0.05, -8.4, 3.01)


@model("boat_hut", ao=1.2)
def boat_hut(m):
    """The boat-ride ticket hut: a round-cornered timber booth with a striped awning (its counter faces -Y)."""
    m.box("wood:b9824e", -1.3, -0.9, 0, 1.3, 0.9, 1.05, b=0.03)
    for i in range(9):
        m.box("wood:9a6a3e", -1.26 + i * 0.3, -0.915, 0.08, -1.22 + i * 0.3, -0.9, 1.0)
    m.box("terrazzo:e9e4d8", -1.4, -1.05, 1.05, 1.4, 0.95, 1.12, b=0.01)
    for x in (-1.2, 1.2):
        for y in (-0.8, 0.8):
            m.box("wood:8a5a34", x - 0.05, y - 0.05, 1.12, x + 0.05, y + 0.05, 2.5)
    m.box("wood:c79a68", -1.25, 0.76, 1.12, 1.25, 0.82, 2.5)
    for i in range(8):
        x = -1.6 + i * 0.4
        m.prism("paint:2f8f9e" if i % 2 else "paint:fbf6ea", [(-1.5, 2.42), (0, 2.95), (1.1, 2.75), (1.1, 2.81), (0, 3.02), (-1.5, 2.49)], x, x + 0.4, plane="yz")
        m.box("paint:2f8f9e" if i % 2 else "paint:fbf6ea", x, -1.52, 2.22, x + 0.4, -1.49, 2.47)
    m.lathe("plastic:e8432f", [(0.24, 1.55), (0.36, 1.55), (0.36, 1.63), (0.24, 1.63), (0.24, 1.55)], 14, cx=0.75, cy=0.66)
    m.box("plastic:2a86a0", -0.9, 0.7, 1.45, -0.1, 0.76, 2.05, b=0.01)
