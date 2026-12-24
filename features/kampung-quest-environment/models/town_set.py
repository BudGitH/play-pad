"""The kampung town: floors of an HDB slab block (window bay, corridor bay, core, gable), its roof crown and solar
rows, a rainbow relief mural, the estate shophouses' upper floors and tiled roof, the community library's folded
roof and side walls, far-away blocks for the skyline.
Reference: the owner's HDB photos and Commons pictures listed in reference/reference.md (repainted slab blocks of
the 1970s and 80s: parapet bands, window hoods, ledges with condensers, breeze blocks at the stairs)."""
import bmesh
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

from envkit import arc, model, math
from street_set import tiled

WALL, BAND, TRIM = "plaster:@wall=f0dcc0", "plaster:@band=d9803a", "plaster:fbf7ee"
CONC, GREY = "concrete:e2ded5", "metal:c4cacd"


def opened(m, mat, x0, x1, z0, z1, holes, y, back):
    """A wall face at depth y with openings (x0, x1, z0, z1) cut in it, and their reveals back to depth `back`."""
    loops = [[(x0, z0), (x1, z0), (x1, z1), (x0, z1)]]
    loops += [[(a, c), (a, d), (b, d), (b, c)] for a, b, c, d in holes]
    bm = bmesh.new()
    pts = [p for lp in loops for p in lp]
    vs = [bm.verts.new((u, y, v)) for u, v in pts]
    for t in tessellate_polygon([[Vector((u, v, 0)) for u, v in lp] for lp in loops]):
        a, b, c = (pts[i] for i in t)
        cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(cr) > 1e-9:
            bm.faces.new([vs[i] for i in (t if cr > 0 else t[::-1])])
    for lp in loops[1:]:
        for (u0, v0), (u1, v1) in zip(lp, lp[1:] + lp[:1]):
            bm.faces.new([bm.verts.new(p) for p in ((u0, y, v0), (u0, back, v0), (u1, back, v1), (u1, y, v1))][::-1])
    m.add(bm, mat, recalc=False)


def slab(m, mat, x0, x1, z0, z1, y0, y1=0.0, ends=False):
    """A ledge on a wall: front, top and underside (and the ends), nothing at the back."""
    q = [((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)), ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)),
         ((x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0))]
    if ends:
        q += [((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)), ((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1))]
    for a in q:
        m.quad(mat, *a)


def condenser(m, x, y, z):
    """An air-conditioner's outdoor unit on brackets."""
    slab(m, "paint:eceeea", x - 0.4, x + 0.4, z, z + 0.56, y - 0.3, y, True)
    with m.fine():
        m.cyl("dark:4b5358", x - 0.1, y - 0.3, z + 0.28, 0.23, 0.02, seg=10, axis="y")
        for k in range(3):
            m.box("metal:dfe3e4", x - 0.33, y - 0.325, z + 0.14 + k * 0.13, x + 0.13, y - 0.318, z + 0.16 + k * 0.13)


@model("hdb_back", ground=False, ao=0.9)
def hdb_back(m):
    """One 4 m bay of an HDB block's window side, a 2.5 m floor: openings for two windows, hood, sills, ledge, pipe."""
    opened(m, WALL, -2, 2, 0, 2.5, [(-1.75, -0.25, 0.9, 2.12), (0.35, 1.45, 0.9, 2.12)], -0.17, 0)
    slab(m, TRIM, -2, 2, -0.12, 0.12, -0.27, -0.17)
    slab(m, CONC, -1.95, 1.6, 2.16, 2.25, -0.62, -0.17, True)
    for a, b in ((-1.82, -0.18), (0.28, 1.52)):
        slab(m, CONC, a, b, 0.82, 0.9, -0.28, -0.1, True)
    slab(m, CONC, -0.35, 1.62, 0.24, 0.32, -0.82, -0.17, True)
    condenser(m, 0.2, -0.3, 0.32)
    condenser(m, 1.12, -0.3, 0.32)
    m.box(BAND, 1.72, -0.34, -0.12, 1.98, -0.17, 2.38)
    m.cyl("paint:ece9e0", 1.63, -0.24, -0.12, 0.05, 2.5, seg=5)
    with m.fine():
        for k in range(4):
            m.cyl("metal:8a9096", -1.6 + k * 0.4, -0.3, 0.76, 0.03, 0.12, seg=6, axis="y")


@model("hdb_corr", ground=False, ao=1.1)
def hdb_corr(m):
    """One 4 m bay of an HDB corridor's front: slab edge, a parapet with a sunk panel, coping, rail, pier, lamp."""
    m.box(TRIM, -2, -0.06, -0.24, 2, 1.6, 0.0)
    opened(m, "plaster:@parapet=f6f0e4", -2, 2, 0, 0.92, [(-1.7, 1.45, 0.2, 0.76)], -0.05, 0.03)
    m.quad(BAND, (-1.7, 0.03, 0.2), (1.45, 0.03, 0.2), (1.45, 0.03, 0.76), (-1.7, 0.03, 0.76))
    m.quad("plaster:f1ece0", (2, 0.12, 0), (-2, 0.12, 0), (-2, 0.12, 0.92), (2, 0.12, 0.92))
    m.box(TRIM, -2, -0.09, 0.92, 2, 0.16, 1.0)
    m.box(WALL, 1.62, -0.24, -0.24, 2.0, 0.14, 2.26)
    m.box(TRIM, 1.58, -0.28, 0.92, 2.04, 0.14, 1.06)
    m.box("metal:9aa3a8", -2, 0.0, 1.2, 1.62, 0.05, 1.25)
    for x in (-1.6, -0.3, 1.0):
        m.box("metal:9aa3a8", x, 0.0, 1.0, x + 0.05, 0.05, 1.2)
    m.box("lamp:fff2d8", -0.4, 0.9, 2.2, 0.4, 1.0, 2.25)
    m.box("metal:9aa3a8", -0.03, 0.92, 2.25, 0.03, 0.98, 2.5)  # its stem, inside the slab but under the higher roof


@model("hdb_core", ground=False, ao=0.9)
def hdb_core(m):
    """One floor of the stair and lift core, 5.4 m wide: louvred stair openings between fins, a landing's edge."""
    wall = "plaster:@core=c96a3a"
    opened(m, wall, -2.7, 2.7, 0, 2.5, [(-2.2, -0.55, 0.7, 2.1), (0.55, 2.2, 0.7, 2.1)], -0.12, 0.2)
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.55, s * 2.2))
        m.quad("dark:3c444c", (x0, 0.2, 0.7), (x1, 0.2, 0.7), (x1, 0.2, 2.1), (x0, 0.2, 2.1))
        for k in range(5):
            z = 0.82 + k * 0.27
            m.quad(TRIM, (x0, -0.1, z), (x1, -0.1, z), (x1, 0.06, z + 0.17), (x0, 0.06, z + 0.17))
        m.box(TRIM, (x0 + x1) / 2 - 0.05, -0.14, 0.7, (x0 + x1) / 2 + 0.05, 0.05, 2.1)
        slab(m, TRIM, x0 - 0.12, x1 + 0.12, 2.1, 2.22, -0.42, -0.12, True)
        slab(m, TRIM, x0 - 0.08, x1 + 0.08, 0.6, 0.7, -0.26, -0.12, True)
    for x in (-2.7, 2.46):
        m.box(TRIM, x, -0.36, 0, x + 0.24, 0, 2.5)
    m.box(TRIM, -0.18, -0.3, 0, 0.18, -0.12, 2.5)


@model("hdb_gable", ground=False, ao=0.9)
def hdb_gable(m):
    """One floor of a block's end wall, 7.4 m wide: ribs, two small windows with hoods, ledges, a rain pipe."""
    opened(m, WALL, -3.7, 3.7, 0, 2.5, [(-1.35, -0.45, 0.9, 2.05), (0.45, 1.35, 0.9, 2.05)], -0.14, 0)
    for x in (-0.9, 0.9):
        m.quad("pane:6f8fa6", (x - 0.45, -0.01, 0.9), (x + 0.45, -0.01, 0.9), (x + 0.45, -0.01, 2.05), (x - 0.45, -0.01, 2.05))
        m.box(TRIM, x - 0.03, -0.05, 0.9, x + 0.03, 0, 2.05)
        slab(m, CONC, x - 0.62, x + 0.62, 2.08, 2.17, -0.5, -0.14, True)
        slab(m, CONC, x - 0.55, x + 0.55, 0.8, 0.9, -0.26, -0.14, True)
    slab(m, TRIM, -3.7, 3.7, -0.1, 0.1, -0.22, -0.14)
    for x, w in ((-3.7, 0.5), (-1.95, 0.24), (1.71, 0.24), (3.2, 0.5)):
        m.box(BAND, x, -0.34, 0, x + w, -0.14, 2.5)
    m.cyl("paint:ece9e0", 2.5, -0.21, 0, 0.055, 2.5, seg=5)


@model("hdb_mural", ground=False, ao=1.0)
def hdb_mural(m):
    """A relief mural for an end wall, 7.0 m wide and 17.5 m high: a rainbow over clouds, a sun, two kites."""
    m.box("plaster:cfe6f2", -3.5, -0.12, 0, 3.5, 0, 17.5)
    cols = ("e0483e", "f08a30", "f5cf3a", "54b26a", "3f8fd0", "7a5fc0")
    for i, c in enumerate(cols):
        r1, r0 = 6.4 - i * 0.62, 6.4 - (i + 1) * 0.62
        m.prism("plaster:" + c, arc(-3.3, 6.0, r1, 0, 90, 9) + arc(-3.3, 6.0, r0, 90, 0, 9), -0.12, -0.30 + i * 0.02)
        m.box("plaster:" + c, -3.3 + r0, -0.30 + i * 0.02, 2.2, -3.3 + r1, -0.12, 6.0)
    for x, z, s in ((-1.9, 3.4, 1.0), (1.6, 1.7, 1.15), (0.6, 14.0, 0.8)):
        for dx, dz, r in ((-0.75, 0, 0.55), (0, 0.3, 0.8), (0.8, 0, 0.6)):
            m.prism("plaster:ffffff", arc(x + dx * s, z + dz * s, r * s, 0, 360, 14)[:-1], -0.12, -0.4 - r * 0.06)
    m.prism("plaster:f7c534", arc(1.9, 15.2, 0.95, 0, 360, 16)[:-1], -0.12, -0.34)
    for x, z, c in ((-2.3, 14.6, "e0483e"), (2.4, 9.9, "2f7f86")):
        m.prism("plaster:" + c, [(x, z - 0.75), (x + 0.5, z + 0.1), (x, z + 0.55), (x - 0.5, z + 0.1)], -0.12, -0.36)
        m.sweep("plaster:ffffff", [(x, -0.2, z - 0.75), (x + 0.2, -0.2, z - 1.3), (x - 0.1, -0.2, z - 1.8), (x + 0.15, -0.2, z - 2.3)], 0.05, 5)


@model("hdb_crown", ao=1.4)
def hdb_crown(m):
    """What stands on the lift core: the motor room under a curved canopy between two tall fins."""
    m.box(WALL, -2.5, -2.6, 0, 2.5, 2.6, 2.7)
    for y in (-2.62, 2.6):
        for x in (-1.6, 0.4):
            m.box("dark:454d54", x, y, 1.2, x + 1.2, y + 0.02, 2.1)
    for x in (-3.0, 2.65):
        m.box(BAND, x, -3.3, 0, x + 0.35, 3.3, 4.3)
        m.box(TRIM, x - 0.05, -3.35, 4.3, x + 0.4, 3.35, 4.5)
    top = [(3.5 - 7 * i / 10, 4.0 + 1.0 * math.sin(math.pi * i / 10)) for i in range(11)]
    m.prism(TRIM, top + [(x, z - 0.22) for x, z in reversed(top)], -3.7, 3.7)
    m.cyl("metal:9aa3a8", 1.6, 1.4, 4.7, 0.04, 2.6, seg=6)
    m.box("metal:9aa3a8", 1.2, 1.38, 6.5, 2.0, 1.42, 6.54)


@model("hdb_solar", ao=0.8)
def hdb_solar(m):
    """Four metres of solar panels on a roof frame."""
    with m.at(z=0.75, rx=12):
        m.box("metal:c9ced2", -1.95, -1.9, -0.05, 1.95, 1.9, 0)
        for i in range(4):
            for j in range(2):
                x, y = -1.92 + i * 0.965, -1.86 + j * 1.88
                m.box("glass:1f3a66", x + 0.02, y, 0.0, x + 0.93, y + 1.83, 0.035)
    for x in (-1.6, 1.6):
        m.box("metal:9aa3a8", x - 0.04, -1.6, 0, x + 0.04, -1.5, 0.42)
        m.box("metal:9aa3a8", x - 0.04, 1.5, 0, x + 0.04, 1.6, 1.05)


@model("hdb_tank", ao=1.0)
def hdb_tank(m):
    """A pair of rooftop water tanks on a frame with a ladder."""
    for x in (-1.7, 1.7):
        m.lathe("plaster:eef0ec", [(0, 0.9), (1.35, 0.9), (1.4, 1.0), (1.4, 2.7), (1.3, 2.85), (0, 3.0)], 14, cx=x)
        for a in range(4):
            m.box("metal:9aa3a8", x + 1.0 * (1 if a % 2 else -1) - 0.07, (1 if a > 1 else -1) * 0.9 - 0.07, 0,
                  x + 1.0 * (1 if a % 2 else -1) + 0.07, (1 if a > 1 else -1) * 0.9 + 0.07, 0.92)
    with m.fine():
        for x in (-0.2, 0.2):
            m.box("metal:9aa3a8", x - 0.02, -1.0, 0, x + 0.02, -0.96, 2.9)
        for k in range(7):
            m.box("metal:9aa3a8", -0.2, -1.0, 0.3 + k * 0.38, 0.2, -0.97, 0.33 + k * 0.38)


@model("est_bay", ground=False, ao=1.1)
def est_bay(m):
    """6 m of an estate shophouse's upper floor (3.1 m): a balcony with a breeze-block front, a wide casement, hoods."""
    opened(m, WALL, -3, 3, 0, 3.1, [(-2.6, -0.1, 0.12, 2.6), (0.6, 2.5, 1.0, 2.45)], 0, 0.95)
    m.box("tiles:c9b8a0", -2.6, 0, 0.02, -0.1, 0.95, 0.12)
    for i in range(9):  # the balcony's front: a frame of breeze blocks
        x = -2.6 + i * 0.3125
        m.box(TRIM, x - 0.02, 0.02, 0.12, x + 0.03, 0.12, 1.0)
    for z in (0.12, 0.38, 0.66):
        m.box(TRIM, -2.6, 0.03, z, -0.1, 0.11, z + 0.05)
    m.box(BAND, -2.62, -0.04, 0.96, -0.08, 0.16, 1.06)
    slab(m, CONC, -2.95, 2.95, 2.66, 2.76, -0.75, 0, True)
    slab(m, TRIM, -3, 3, -0.16, 0.06, -0.14, 0)
    slab(m, CONC, 0.5, 2.6, 0.9, 1.0, -0.14, 0.1, True)
    m.box("plastic:a85a38", 0.7, -0.34, 0.62, 2.4, -0.04, 0.88)
    for i in range(6):
        m.ball("hedge:ffffff", 0.85 + i * 0.28, -0.2, 0.95, 0.17, 6, 4)
    with m.fine():
        for i in range(12):
            m.ball(("paint:e2357a", "paint:f2c53a", "paint:e8556a")[i % 3], 0.8 + i * 0.135, -0.3 + (i % 3) * 0.07, 1.04 + (i % 2) * 0.05, 0.045, 5, 3)
        m.cyl("wood:c9b37a", -1.35, 0.35, 2.3, 0.02, 2.3, seg=5, axis="x")
    m.box(WALL, -3.0, -0.12, 0, -2.76, 0, 3.1)


@model("est_rear", ground=False, ao=0.9)
def est_rear(m):
    """6 m of the back of an estate shophouse's upper floor: kitchen windows, vents, pipes, condensers on a ledge."""
    opened(m, WALL, -3, 3, 0, 3.1, [(-2.3, -0.9, 1.1, 2.3), (1.2, 2.2, 1.1, 2.3), (-0.3, 0.3, 1.75, 2.3)], -0.14, 0)
    m.quad("dark:49525a", (-0.3, -0.01, 1.75), (0.3, -0.01, 1.75), (0.3, -0.01, 2.3), (-0.3, -0.01, 2.3))
    for k in range(4):
        m.quad(TRIM, (-0.3, -0.13, 1.78 + k * 0.13), (0.3, -0.13, 1.78 + k * 0.13), (0.3, -0.03, 1.86 + k * 0.13), (-0.3, -0.03, 1.86 + k * 0.13))
    slab(m, TRIM, -3, 3, -0.1, 0.08, -0.22, -0.14)
    slab(m, CONC, -2.45, -0.75, 2.36, 2.44, -0.55, -0.14, True)
    slab(m, CONC, 1.05, 2.35, 2.36, 2.44, -0.55, -0.14, True)
    slab(m, CONC, 0.9, 2.9, 0.3, 0.38, -0.75, -0.14, True)
    condenser(m, 1.4, -0.28, 0.38)
    condenser(m, 2.4, -0.28, 0.38)
    for x, r in ((0.62, 0.07), (0.8, 0.045), (-2.7, 0.06)):
        m.cyl("paint:d9d4c8", x, -0.22, 0, r, 3.1, seg=6)


@model("est_side", ground=False, ao=0.9)
def est_side(m):
    """4 m of the end wall of an estate shophouse's upper floor: one shuttered window, a string course."""
    opened(m, WALL, -2, 2, 0, 3.1, [(-0.7, 0.7, 1.0, 2.35)], -0.14, 0)
    slab(m, TRIM, -2, 2, -0.1, 0.08, -0.22, -0.14)
    slab(m, CONC, -0.95, 0.95, 2.42, 2.5, -0.55, -0.14, True)
    slab(m, CONC, -0.85, 0.85, 0.9, 1.0, -0.26, -0.14, True)
    for s in (-1, 1):
        with m.at(s * 0.74, -0.15, 1.0, rz=s * 24):
            m.box("wood:@shutter=2f7f86", 0 if s > 0 else -0.66, -0.05, 0.02, 0.66 if s > 0 else 0, 0, 1.33)


@model("est_roof", ground=False, ao=1.2)
def est_roof(m):
    """6 m of a pitched clay-tile roof 13 m deep: battened slopes, ridge, gutters and rafter ends."""
    for s in (-1, 1):
        with m.at(rz=0 if s < 0 else 180):
            tiled(m, -3, 3, -6.9, 0, 0, 2.9, 14)
            m.box("metal:8a9096", -3, -7.02, -0.1, 3, -6.86, 0.04)
            m.box("wood:7a5232", -3, -6.8, -0.14, 3, -6.1, -0.04)
    m.prism("roof:9c4e30", arc(0, 2.9, 0.16, 0, 180, 5), -3, 3, plane="yz")


@model("est_gable", ground=False, ao=1.2)
def est_gable(m):
    """The end of the pitched roof: a rendered gable with a round vent, a barge board. Faces +X."""
    m.prism(WALL, [(-6.5, 0), (6.5, 0), (0, 2.75)], -0.2, 0.0, plane="yz")
    m.cyl(TRIM, 0, 0, 1.3, 0.55, 0.06, seg=16, axis="x")
    m.cyl("dark:49525a", 0.05, 0, 1.3, 0.42, 0.03, seg=16, axis="x")
    for s in (-1, 1):
        a = math.degrees(math.atan2(2.9, 6.9))
        with m.at(0, 0, 2.86, rx=s * a):
            m.box(TRIM, -0.02, -7.4 if s > 0 else 0, -0.32, 0.2, 0 if s > 0 else 7.4, 0.04)


@model("lib_roof", ground=False, ao=2.4, ao_gain=0.6)
def lib_roof(m):
    """The community library's folded roof, 24 x 28 m: five long pleats on a timber soffit."""
    n, w, y0, y1 = 5, 24.0, -15.5, 12.8
    prof = []
    for i in range(n):
        x = -w / 2 + i * w / n
        prof += [(x, 0.0), (x + w / n * 0.5, 1.7)]
    prof.append((w / 2, 0.0))
    under = [(x, z - 0.28) for x, z in prof]
    for (a, b), (c, d) in zip(zip(prof, prof[1:]), zip(under, under[1:])):
        m.quad("concrete:f3efe6", (a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1]))
        m.quad("wood:c08a54", (c[0], y1, c[1]), (d[0], y1, d[1]), (d[0], y0, d[1]), (c[0], y0, c[1]))
        for y, s in ((y0, 1), (y1, -1)):
            q = [(c[0], y, c[1]), (d[0], y, d[1]), (b[0], y, b[1]), (a[0], y, a[1])]
            m.quad("concrete:fbf8f0", *(q if s > 0 else [q[1], q[0], q[3], q[2]]))
    for s in (-1, 1):
        q = [(s * w / 2, y0, -0.28), (s * w / 2, y1, -0.28), (s * w / 2, y1, 0), (s * w / 2, y0, 0)]
        m.quad("concrete:fbf8f0", *(q if s > 0 else [q[1], q[0], q[3], q[2]]))
    for i in range(n):  # the glass gable under every pleat at the front
        x = -w / 2 + i * w / n
        m.prism("pane:8fb3c4", [(x + 0.35, -0.28), (x + w / n - 0.35, -0.28), (x + w / n / 2, 1.28)], y0 + 2.4, y0 + 2.45)
        m.box("wood:c08a54", x + w / n / 2 - 0.06, y0 + 2.3, -0.28, x + w / n / 2 + 0.06, y0 + 2.4, 1.3)


@model("lib_side", ground=False, ao=1.2)
def lib_side(m):
    """4 m of the library's side wall, 6 m high: a tall reading window behind timber louvres, a green wall panel."""
    opened(m, "concrete:ddd8cc", -2, 2, 0, 6, [(-0.2, 1.6, 0.8, 5.3)], -0.2, 0)
    m.quad("pane:7fa3b8", (-0.2, -0.02, 0.8), (1.6, -0.02, 0.8), (1.6, -0.02, 5.3), (-0.2, -0.02, 5.3))
    m.box("concrete:efebe1", -2.12, -0.42, 0, -1.8, -0.2, 6)
    for z in (2.3, 3.8):
        m.box("metal:4a5258", -0.2, -0.1, z, 1.6, -0.04, z + 0.06)
    for i in range(7):
        m.box(("wood:b8763f", "wood:c98f4a", "wood:9a5c30")[i % 3], -0.16 + i * 0.28, -0.44, 1.6 + (i % 3) * 0.35, -0.08 + i * 0.28, -0.22, 5.45)
    m.box("metal:4a5258", -0.3, -0.36, 5.3, 1.7, -0.3, 5.36)
    slab(m, "concrete:c9c3b6", -2, 2, 0, 0.35, -0.3, -0.2)
    m.box("dark:3f4a3a", -1.65, -0.27, 0.9, -0.45, -0.2, 5.0)
    for j in range(8):
        for i in range(3):
            m.ball(("leaf:6fae46", "leaf:4f8f3a", "leaf:8fbf4f", "leaf:3f7a3c")[(i + j * 2) % 4], -1.42 + i * 0.38, -0.28, 1.15 + j * 0.51, 0.27, 5, 3, 1.1)


def far(m, w, d, floors, gable):
    """A distant slab block: floor bands, a core tower, columns of windows, a stepped roof."""
    h = 3 + floors * 2.6
    m.box("skyline:@wall=f2e2cc", -w / 2, -d / 2, 0, w / 2, d / 2, h)
    for i in range(floors + 1):
        z = 3 + i * 2.6
        for s in (-1, 1):
            x, y0, y1 = s * (w / 2 + 0.05), s * d / 2, s * (d / 2 + 0.55)  # front and underside: all one sees from the ground
            m.quad("skyline:ffffff", (x, y1, z - 0.55), (-x, y1, z - 0.55), (-x, y1, z + 0.35), (x, y1, z + 0.35))
            m.quad("skyline:ffffff", (x, y0, z - 0.55), (-x, y0, z - 0.55), (-x, y1, z - 0.55), (x, y1, z - 0.55))
    for x in ([0] if w < 24 else [-w * 0.26, w * 0.26]):
        m.box("skyline:@band=d99a6a", x - 2.6, -d / 2 - 0.9, 0, x + 2.6, d / 2 + 0.9, h + 3.4)
        m.box("skyline:ffffff", x - 3.1, -d / 2 - 1.3, h + 3.4, x + 3.1, d / 2 + 1.3, h + 3.9)
    if gable:
        for s in (-1, 1):
            m.box("skyline:@band=d99a6a", s * w / 2 - 0.5, -d / 2 - 0.3, 0, s * w / 2 + 0.5, d / 2 + 0.3, h + 1.2)


@model("far_slab", ao=4, ao_gain=0.7)
def far_slab(m):
    """A far-away slab block, 44 m long, 12 floors."""
    far(m, 44, 11, 12, True)


@model("far_point", ao=4, ao_gain=0.7)
def far_point(m):
    """A far-away point block, 20 m square, 20 floors."""
    far(m, 20, 18, 20, True)
