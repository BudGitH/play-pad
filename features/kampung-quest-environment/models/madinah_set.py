"""The Prophet's Mosque and Quba in Madinah, and the Hajj sites (Mina's tents, the Jamarat bridge), from photos
(reference/reference.md). Buildings only: no people, no lettering. Ornament is geometric. Play-scale sizes."""
import math

from envkit import arch_outline, model
from gelam_set import crescent, star
from haram_set import DARK, GOLD, GREY, WHITE, crest, moulding, portal, ring_arch, ring_flat

ROSE, CREAM = "marble:cdb9ab", "plaster:f1e8d8"


def dome(m, mat, seg=28, step=9):
    """A dome of radius 1 on a low drum with a gold finial and crescent; the caller scales it."""
    m.lathe("plaster:f3eee2", [(0.98, 0), (0.98, 0.2), (1.05, 0.23), (1.05, 0.29), (0.96, 0.32)], seg)
    prof = [(math.cos(math.radians(a)) ** 0.92, 0.32 + 0.98 * math.sin(math.radians(a))) for a in range(0, 86, step)] + [(0.06, 1.33), (0.0, 1.35)]
    m.lathe(mat, prof, seg)
    m.lathe(GOLD, [(0.07, 1.32), (0.1, 1.38), (0.05, 1.44), (0.07, 1.5), (0.025, 1.55), (0.02, 1.7), (0, 1.7)], 8)
    crescent(m, 0, 0, 1.78, 0.085, GOLD)


@model("dome_paint", ground=False, ao=0.5, smooth=50)
def dome_paint(m):
    """A painted dome (recolour "dome")."""
    dome(m, "paint:@dome=2f8f5a")


@model("dome_metal", ground=False, ao=0.5, smooth=50)
def dome_metal(m):
    """A silver dome (recolour "dome")."""
    dome(m, "metal:@dome=d5dce2")


@model("dome_gold", ground=False, ao=0.5, smooth=50)
def dome_gold(m):
    """A gold dome (recolour "dome")."""
    dome(m, "dome:@dome=e2b23c")


@model("dome_small", ground=False, ao=0.5, smooth=60)
def dome_small(m):
    """A light version of the silver dome for rows of small ones (recolour "dome")."""
    m.lathe("plaster:f3eee2", [(0.98, 0), (1.04, 0.29), (0.96, 0.32)], 14)
    m.lathe("metal:@dome=d5dce2", [(math.cos(math.radians(a)) ** 0.92, 0.32 + 0.98 * math.sin(math.radians(a))) for a in range(0, 86, 17)] + [(0.0, 1.33)], 14)
    m.lathe(GOLD, [(0.09, 1.28), (0.12, 1.42), (0.03, 1.6), (0, 1.85)], 5)


@model("nabawi_umbrella", ao=2.0, ao_gain=0.45)
def umbrella(m):
    """One of the courtyard's great folding umbrellas, open: 12.6 m square and 11.6 m high. A carved mast on a marble foot, eight
    ribs, a sail that sweeps down to a scalloped hem, a blue and gold pattern round the mast and along the hem."""
    m.lathe(ROSE, [(0.62, 0), (0.62, 0.9), (0.52, 1.02), (0.46, 1.1), (0, 1.1)], 8, a0=22.5, a1=382.5)
    m.lathe(GOLD, [(0.47, 1.05), (0.5, 1.12), (0.5, 1.26), (0.42, 1.32)], 8, a0=22.5, a1=382.5)
    m.lathe(CREAM, [(0.36, 1.2), (0.3, 1.6), (0.27, 7.0), (0.32, 7.1)], 12)
    m.lathe(GOLD, [(0.32, 7.05), (0.44, 7.3), (0.44, 7.45), (0.34, 7.6), (0.34, 8.1), (0.5, 8.4), (0.5, 8.55), (0.3, 8.6)], 12)
    m.lathe("metal:d9dcdc", [(0.24, 8.5), (0.2, 11.0), (0.3, 11.2), (0.1, 11.5), (0.04, 11.9), (0, 11.9)], 10)
    half, n = 6.3, 8
    z = lambda t: 11.1 - 1.9 * (1 - (1 - t) ** 2.2)  # noqa: E731  the sail's fall from mast to hem
    rows = [0.05, 0.22, 0.42, 0.62, 0.82, 1.0]
    sail = ["paint:d8c08c", "paint:f4efe2", "paint:f4efe2", "paint:f4efe2", "paint:5f86a8"]
    pt = lambda u, t: (half * t * u, -half * t, z(t) - 0.35 * t * abs(math.sin(math.pi * u * 2)) * (0.6 if t < 1 else 1))  # noqa: E731
    with m.shade(60):
        for k in range(4):
            with m.at(rz=k * 90):
                for i, (t0, t1) in enumerate(zip(rows, rows[1:])):
                    for j in range(n):
                        u0, u1 = -1 + 2 * j / n, -1 + 2 * (j + 1) / n
                        a, b, c, d = pt(u0, t1), pt(u1, t1), pt(u1, t0), pt(u0, t0)
                        m.quad(sail[i], a, b, c, d)
                        a, b, c, d = ((q[0], q[1] + 0.02, q[2] - 0.06) for q in (b, a, d, c))
                        m.quad(sail[i], a, b, c, d)
                for u in (-1, 0):
                    m.sweep("metal:cdd2d4", [(half * t * u, -half * t, z(t) - 0.1) for t in rows[::2] + [1.0]], 0.05, 4, caps=False)
                    m.sweep("metal:cdd2d4", [(0, -0.3, 8.3), (half * 0.5 * u, -half * 0.5, z(0.5) - 0.15)], 0.045, 4, caps=False)
                for j in range(n * 2):  # the hem
                    x = -half + half * (j + 0.5) / n
                    zz = pt(x / half, 1.0)[2]
                    q = half / n * 0.5
                    c = "paint:d8c08c" if j % 2 else "paint:f4efe2"
                    m.quad(c, (x - q, -half - 0.03, zz - 0.42), (x + q, -half - 0.03, zz - 0.42), (x + q, -half - 0.03, zz + 0.1), (x - q, -half - 0.03, zz + 0.1))
                    m.quad(c, (x + q, -half + 0.03, zz - 0.42), (x - q, -half + 0.03, zz - 0.42), (x - q, -half + 0.03, zz), (x + q, -half + 0.03, zz))


@model("nabawi_bay", ground=False, ao=2.4, ao_gain=0.6)
def nabawi_bay(m):
    """One 7 m bay of the north portico, 12.6 m high, 1.4 m thick, alike from both sides: an arch of rose and white stones on
    paired columns with brass capitals, a brass lamp, a row of small arched windows, a crest."""
    w, hw, sp = 3.5, 2.4, 4.4
    m.prism(CREAM, portal(w, 12, hw, sp), -0.6, 0.6)
    for s in (-1, 1):
        a, b = sorted((s * hw, s * w))
        m.box(ROSE, a - 0.02, -0.7, 0, b, 0.7, 1.3, b=0.02)
        for f in (-1, 1):
            m.lathe(WHITE, [(0.24, 1.3), (0.24, 1.42), (0.16, 1.54), (0.15, 3.7), (0.18, 3.76)], 8, cx=s * (hw + 0.24), cy=f * 0.6)
            m.lathe(GOLD, [(0.18, 3.76), (0.22, 3.9), (0.3, 4.16), (0.31, 4.22)], 8, cx=s * (hw + 0.24), cy=f * 0.6)
        m.box(WHITE, a - 0.05, -0.78, 4.22, b, 0.78, 4.4, b=0.015)
    for f in (0, 180):  # the court side carries the relief, the hall side flat stones
        with m.at(rz=f):
            ring_flat(m, hw, sp, -0.61, n=15, w=0.5) if f else ring_arch(m, hw, sp, -0.72, -0.58, n=13, w=0.5)
            star(m, -w + 0.55, -0.61, 7.4, 0.36, GOLD)
            star(m, w - 0.55, -0.61, 7.4, 0.36, GOLD)
            m.box(WHITE, -w, -0.95, 11.6, w, -0.5, 12.0)
    m.quad("art:girih_band", (-w, -0.62, 8.6), (w, -0.62, 8.6), (w, -0.62, 9.2), (-w, -0.62, 9.2))
    for x in (-2.2, -0.75, 0.75, 2.2):
        o = arch_outline(x - 0.42, x + 0.42, 9.6, 10.7, "round", 5)
        m.prism(WHITE, arch_outline(x - 0.58, x + 0.58, 9.5, 10.7, "round", 5), -0.72, -0.58, holes=[o])
        m.prism(DARK, o, -0.64, -0.6)
    for z0, z1 in ((8.42, 8.58), (9.22, 9.38)):
        m.box(WHITE, -w, -0.78, z0, w, -0.5, z1)
    crest(m, -w, w, -0.6, 12.0, 7, 0.9)
    m.cyl("metal:8a7a50", 0, 0, 6.2, 0.02, 1.3, seg=5)
    m.lathe(GOLD, [(0, 6.3), (0.1, 6.22), (0.26, 6.05), (0.27, 5.98)], 8)
    m.lathe("lamp:fff1d0", [(0.24, 5.98), (0.28, 5.55), (0.14, 5.25)], 8)
    m.lathe(GOLD, [(0.15, 5.27), (0.14, 5.2), (0, 5.05)], 8)


@model("nabawi_wall", ground=False, ao=2.4, ao_gain=0.6)
def nabawi_wall(m):
    """One 7 m panel of the outer wall, 12.6 m high, its face at y = 0: rose stone below with a pointed blind arch and a carved
    brass window, small windows above, string courses, a crest."""
    w = 3.5
    m.box(ROSE, -w, -0.1, 0, w, 0.2, 4.4)
    m.box("marble:b39f93", -w, -0.26, 0, w, 0.2, 0.8, b=0.02)
    m.box(CREAM, -w, -0.05, 4.4, w, 0.2, 12)
    for s in (-1, 1):
        m.box(WHITE, s * w - 0.26, -0.3, 0.8, s * w + 0.26, 0, 11.7, b=0.015)
    moulding(m, WHITE, 1.7, 0.2, 5.0, -0.28, 0.0)
    ring_flat(m, 1.3, 5.0, -0.12, n=11, w=0.4)
    for s in (-1, 1):
        m.box(WHITE, s * 1.6 - 0.3, -0.24, 0.8, s * 1.6 + 0.3, 0, 5.0)
    m.prism(DARK, arch_outline(-1.3, 1.3, 1.6, 5.0, "pointed", 9), -0.14, 0.0)
    m.quad("art:mashrabiya_gold", (-1.3, -0.15, 1.6), (1.3, -0.15, 1.6), (1.3, -0.15, 5.0), (-1.3, -0.15, 5.0))
    m.box(WHITE, -1.95, -0.34, 1.4, 1.95, 0, 1.6, b=0.015)
    for x in (-2.2, -0.75, 0.75, 2.2):
        o = arch_outline(x - 0.42, x + 0.42, 9.6, 10.7, "round", 5)
        m.prism(WHITE, arch_outline(x - 0.58, x + 0.58, 9.5, 10.7, "round", 5), -0.16, 0, holes=[o])
        m.prism(DARK, o, -0.08, -0.04)
    for z0, z1, o in ((8.5, 8.7, 0.3), (9.15, 9.3, 0.24), (11.6, 12.0, 0.45)):
        m.box(WHITE, -w, -o, z0, w, 0, z1)
    m.quad("art:girih_band", (-w, -0.06, 8.7), (w, -0.06, 8.7), (w, -0.06, 9.15), (-w, -0.06, 9.15))
    crest(m, -w, w, -0.1, 12.0, 7, 0.9)


def collar(m, z, r0, r1, seg, mat=WHITE):
    """A stepped (muqarnas-like) bracket ring that carries a balcony with a parapet and posts."""
    a = dict(a0=180 / seg, a1=360 + 180 / seg)
    m.lathe(mat, [(r0, z), (r0 * 1.08, z + 0.35), (r0 * 1.08, z + 0.5), (r0 * 1.2, z + 0.8), (r0 * 1.2, z + 0.95), (r1, z + 1.3), (r1, z + 2.3), (r1 * 0.94, z + 2.3), (r1 * 0.94, z + 1.4), (r0 * 0.7, z + 1.4)], seg, **a)
    m.lathe(GOLD, [(r1 * 1.01, z + 2.12), (r1 * 1.03, z + 2.16), (r1 * 1.03, z + 2.32), (r1 * 0.98, z + 2.36)], seg, **a)


@model("nabawi_minaret", ao=3.0, ao_gain=0.6)
def nabawi_minaret(m):
    """A minaret of the Prophet's Mosque, 68 m high on a 5.2 m square foot: a square rose base with tall arches, an eight-sided stage,
    a banded round stage, a slender lantern, a ribbed cone, a gold crescent."""
    r = 2.6
    m.box(ROSE, -r, -r, 0, r, r, 19.5, b=0.05)
    for z in (2, 9, 17):
        m.box(WHITE, -r - 0.05, -r - 0.05, z, r + 0.05, r + 0.05, z + 0.5)
    for k in range(4):
        with m.at(rz=k * 90):
            m.box(WHITE, -r - 0.1, -r - 0.1, 0, -r + 0.4, -r + 0.4, 19.5, b=0.03)
            for z in (3.2, 11.2):
                m.prism(WHITE, arch_outline(-1.15, 1.15, z, z + 4.4, "pointed", 6), -r - 0.16, -r + 0.05, holes=[arch_outline(-0.8, 0.8, z + 0.25, z + 4.4, "pointed", 6)])
                m.prism(DARK, arch_outline(-0.8, 0.8, z + 0.25, z + 4.4, "pointed", 6), -r - 0.08, -r + 0.02)
    m.box(WHITE, -r - 0.3, -r - 0.3, 19.3, r + 0.3, r + 0.3, 20.0, b=0.04)
    m.box(GOLD, -r - 0.34, -r - 0.34, 19.9, r + 0.34, r + 0.34, 20.15)
    collar(m, 20.1, r * 0.95, r * 1.36, 8)
    e = dict(a0=22.5, a1=382.5)
    m.lathe(CREAM, [(r * 0.86, 21.4), (r * 0.82, 35.0)], 8, **e)
    for k in range(8):
        with m.at(rz=k * 45):
            for z in (23.6, 29.0):
                m.prism(DARK, arch_outline(-0.4, 0.4, z, z + 3.0, "pointed", 4), -r * 0.8 - 0.05, -r * 0.7)
    collar(m, 35.0, r * 0.8, r * 1.16, 8)
    for i in range(9):  # bands of rose and cream round the upper shaft
        z = 36.4 + i * 1.3
        m.lathe(ROSE if i % 2 else CREAM, [(r * (0.64 - i * 0.008), z), (r * (0.632 - i * 0.008), z + 1.3)], 12)
    collar(m, 48.0, r * 0.57, r * 0.88, 8)
    m.lathe(DARK, [(r * 0.3, 49.4), (r * 0.3, 54.5)], 8)
    for k in range(8):
        t = math.radians(k * 45 + 22.5)
        m.cyl(WHITE, r * 0.48 * math.cos(t), r * 0.48 * math.sin(t), 49.3, 0.13, 5.0, seg=6)
    m.lathe(WHITE, [(r * 0.42, 54.0), (r * 0.62, 54.2), (r * 0.66, 54.6), (r * 0.6, 55.2)], 12)
    m.lathe("metal:9fb0ac", [(r * 0.6, 55.1), (r * 0.52, 56.8), (r * 0.3, 60.0), (r * 0.09, 62.4), (0, 62.5)], 12)
    m.lathe(GOLD, [(0.24, 62.2), (0.42, 62.7), (0.2, 63.3), (0.3, 63.9), (0.1, 64.5), (0.07, 65.8), (0, 65.8)], 10)
    crescent(m, 0, 0, 66.7, 0.85, GOLD)


@model("nabawi_column", ground=False, ao=1.2)
def nabawi_column(m):
    """A column of the prayer hall, 4.4 m high and 1 m thick: a grey marble plinth with a brass grille, a white shaft, a carved brass
    capital under a square block."""
    e = dict(a0=22.5, a1=382.5)
    m.lathe(GREY, [(0.64, 0), (0.64, 0.75), (0.56, 0.84)], 8, **e)
    m.lathe(GOLD, [(0.65, 0.2), (0.65, 0.6)], 8, **e)
    m.lathe(WHITE, [(0.56, 0.82), (0.5, 0.95), (0.42, 1.06), (0.4, 3.3), (0.43, 3.36)], 16)
    m.lathe(GOLD, [(0.43, 3.34), (0.5, 3.45), (0.45, 3.55), (0.58, 3.85), (0.76, 4.08), (0.78, 4.14)], 16)
    m.box(WHITE, -0.7, -0.7, 4.12, 0.7, 0.7, 4.4, b=0.02)


@model("nabawi_arch", ground=False, ao=1.4, ao_gain=0.6)
def nabawi_arch(m):
    """The arch between two hall columns, 6 m from centre to centre and 4.6 m high, 0.7 m thick, of dark and white stones."""
    w, hw = 3.0, 2.42
    m.prism("plaster:f6f1e6", portal(w, 4.6, hw, 0.2, rise=1.3), -0.3, 0.3)
    for f in (0, 180):
        with m.at(rz=f):
            ring_flat(m, hw, 0.2, -0.31, n=13, w=0.42, rise=1.3)


@model("nabawi_chandelier", ground=False, ao=0.8)
def nabawi_chandelier(m):
    """A hall chandelier hanging from z = 0 (the ceiling) to 2.1 m below: a brass hoop with eight lamps round a glass bowl."""
    m.cyl(GOLD, 0, 0, -1.6, 0.025, 1.6, seg=4)
    m.lathe(GOLD, [(0, -0.1), (0.2, -0.07), (0.22, 0)], 8)
    m.lathe(GOLD, [(0.7, -1.72), (0.78, -1.72), (0.78, -1.56), (0.7, -1.56), (0.7, -1.72)], 16)
    for k in range(8):
        c, s = math.cos(math.radians(k * 45)), math.sin(math.radians(k * 45))
        m.lathe("lamp:fff1d0", [(0.04, -1.58), (0.1, -1.4), (0, -1.24)], 5, cx=c * 0.74, cy=s * 0.74)
        if k % 2 == 0:
            m.sweep(GOLD, [(0, 0, -1.0), (c * 0.74, s * 0.74, -1.6)], 0.015, 3, caps=False)
    m.lathe("lamp:fff1d0", [(0, -2.1), (0.2, -2.02), (0.34, -1.8), (0.3, -1.64)], 10)
    m.lathe(GOLD, [(0.32, -1.66), (0.3, -1.56), (0, -1.5)], 10)


@model("qibla_bay", ground=False, ao=1.6, ao_gain=0.6)
def qibla_bay(m):
    """7 m of the qibla wall, 9 m high, its face at y = 0: a green tile dado, a blind arch of two-coloured stones on slim columns, a
    carved band."""
    m.box("plaster:f6f1e6", -3.5, 0, 0, 3.5, 0.2, 9)
    m.box("paint:2f6e5a", -3.5, -0.05, 0, 3.5, 0, 2.3)
    m.box(WHITE, -3.5, -0.12, 2.3, 3.5, 0, 2.48)
    m.prism("paint:e9e0c8", arch_outline(-2.3, 2.3, 2.48, 4.2, "pointed", 9, rise=2.9), -0.03, 0)
    ring_flat(m, 2.3, 4.2, -0.08, n=13, w=0.45, rise=1.26)
    moulding(m, WHITE, 2.75, 0.12, 4.2, -0.12, 0.0, 1.26, 9)
    star(m, 0, -0.035, 4.9, 0.8, GOLD)
    for s in (-1, 1):
        m.lathe(WHITE, [(0.26, 0.0), (0.26, 0.3), (0.17, 0.42), (0.16, 3.8)], 8, cx=s * 2.95, cy=-0.12)
        m.lathe(GOLD, [(0.16, 3.78), (0.2, 3.9), (0.32, 4.15), (0.33, 4.22)], 8, cx=s * 2.95, cy=-0.12)
    m.quad("art:girih_band", (-3.5, -0.02, 8.1), (3.5, -0.02, 8.1), (3.5, -0.02, 8.75), (-3.5, -0.02, 8.75))


@model("mihrab", ground=False, ao=1.6, ao_gain=0.6)
def mihrab(m):
    """The mihrab, 7 m wide and 9.2 m high, its face at y = 0 and its niche 0.55 m deep: striped marble, a gilded shell of ribs in
    the arch, columns of dark marble with gold capitals, a gold frame."""
    hw, sp = 1.75, 3.6
    m.prism("marble:f6f3ea", portal(3.5, 9.2, hw, sp, n=12), -0.3, 0.4)
    head = arch_outline(-hw, hw, 0, sp, "pointed", 12, rise=hw * 1.35)
    m.prism("marble:3f6a5a", head, 0.24, 0.3)
    for i in range(5):  # striped marble in the niche
        x = -1.4 + i * 0.7
        m.box("marble:7d3f34" if i % 2 else "marble:e9dcc0", x - 0.3, 0.17, 0.1, x + 0.3, 0.25, 2.9)
    m.box(GOLD, -hw, 0.12, 2.9, hw, 0.25, 3.1)
    for i in range(9):
        a = math.radians(20 + 140 * i / 8)
        m.sweep(GOLD, [(0, 0.2, 3.7), (1.55 * math.cos(a), 0.2, 3.7 + (1.0 + 0.95 * math.sin(a) ** 2) * math.sin(a))], 0.045, 5, caps=False)
    ring_arch(m, hw, sp, -0.4, -0.28, n=15, w=0.5)
    for s in (-1, 1):
        m.lathe("marble:2f4a40", [(0.26, 0), (0.26, 0.35), (0.17, 0.5), (0.16, 3.1)], 10, cx=s * (hw + 0.28), cy=-0.42)
        m.lathe(GOLD, [(0.17, 3.08), (0.22, 3.2), (0.33, 3.5), (0.34, 3.6)], 10, cx=s * (hw + 0.28), cy=-0.42)
        m.box(GOLD, s * 3.3 - 0.09, -0.36, 0, s * 3.3 + 0.09, -0.28, 8.6)
        star(m, s * 2.6, -0.31, 6.6, 0.42, GOLD)
    m.box(GOLD, -3.4, -0.36, 8.5, 3.4, -0.28, 8.7)
    m.quad("art:girih_band", (-3.2, -0.315, 7.5), (3.2, -0.315, 7.5), (3.2, -0.315, 8.15), (-3.2, -0.315, 8.15))


@model("minbar", ground=False, ao=1.2)
def minbar(m):
    """The minbar: a straight flight of eight white marble steps climbing to +Y between carved parapets, a gate arch at the foot, a
    ribbed gold cone on four columns over the top step. 2.2 m wide, 5 m long, 7 m high."""
    for i in range(8):
        m.box(WHITE, -0.75, -2.5 + i * 0.5, 0, 0.75, 2.5, 0.4 * (i + 1))
        m.box("paint:2f6e5a", -0.45, -2.5 + i * 0.5, 0.4 * (i + 1), 0.45, -2.0 + i * 0.5, 0.4 * (i + 1) + 0.01)
    for s in (-1, 1):
        m.prism(WHITE, [(-2.5, 0), (2.5, 0), (2.5, 4.3), (1.5, 4.3), (-2.5, 1.1)], s * 0.9 - 0.15, s * 0.9 + 0.15, plane="yz")
        m.sweep(GOLD, [(s * 0.9, -2.5, 1.14), (s * 0.9, 1.5, 4.34), (s * 0.9, 2.5, 4.34)], 0.06, 6)
        for y in (1.55, 2.4):
            m.lathe(WHITE, [(0.1, 3.2), (0.08, 5.3), (0.13, 5.4)], 8, cx=s * 0.85, cy=y)
        m.lathe(WHITE, [(0.13, 0), (0.1, 0.2), (0.09, 2.6), (0.14, 2.7)], 8, cx=s * 0.85, cy=-2.45)
    m.box(WHITE, -1.05, -2.6, 2.7, 1.05, -2.3, 3.05, b=0.02)
    crest(m, -1.05, 1.05, -2.45, 3.05, 5, 0.42)
    m.box(WHITE, -1.08, 1.35, 5.4, 1.08, 2.6, 5.62, b=0.02)
    m.box(GOLD, -1.1, 1.33, 5.5, 1.1, 2.62, 5.56)
    m.lathe(GOLD, [(0.62, 5.6), (0.66, 5.8), (0.42, 6.4), (0.14, 6.9), (0.05, 7.05), (0, 7.05)], 10, cy=1.97)
    crescent(m, 0, 1.97, 7.2, 0.12, GOLD)


@model("green_dome", ground=False, ao=2.0, ao_gain=0.5, smooth=50)
def green_dome(m):
    """The Green Dome: a painted dome 11.4 m across on a square cream base with small arched windows, 13 m high in all."""
    g = "paint:3f8a5c"
    m.box(CREAM, -6.2, -6.2, 0, 6.2, 6.2, 2.7, b=0.04)
    m.box(WHITE, -6.45, -6.45, 2.5, 6.45, 6.45, 2.95, b=0.03)
    for k in range(4):
        with m.at(rz=k * 90):
            for i in range(5):
                x = -4.4 + i * 2.2
                m.prism(DARK, arch_outline(x - 0.4, x + 0.4, 0.6, 1.5, "round", 5), -6.24, -6.1)
    m.lathe(CREAM, [(5.55, 2.9), (5.5, 4.3), (5.75, 4.4), (5.75, 4.65)], 32)
    for k in range(16):
        with m.at(rz=k * 22.5):
            m.prism(DARK, arch_outline(-0.3, 0.3, 3.15, 3.75, "round", 5), -5.56, -5.4)
    prof = [(5.5 * math.cos(math.radians(a)) ** 0.9 * (1.02 if 8 < a < 40 else 1), 4.6 + 6.3 * math.sin(math.radians(a))) for a in range(0, 86, 7)]
    m.lathe(g, prof + [(0.3, 10.95), (0, 11.0)], 36)
    m.lathe(GOLD, [(0.34, 10.9), (0.5, 11.15), (0.24, 11.5), (0.34, 11.8), (0.1, 12.1), (0.07, 12.6), (0, 12.6)], 10)
    crescent(m, 0, 0, 12.95, 0.4, GOLD)


@model("quba_bay", ground=False, ao=2.2, ao_gain=0.6)
def quba_bay(m):
    """One 6 m bay of Quba's white arcade, 9.8 m high and 0.8 m thick: a grey stone dado, a lobed arch moulding, a crest."""
    w, hw, sp = 3.0, 2.4, 4.4
    m.prism("plaster:f8f5ec", portal(w, 9, hw, sp), -0.36, 0.36)
    for s in (-1, 1):
        a, b = sorted((s * hw, s * w))
        m.box("marble:9c9a92", a - 0.02, -0.42, 0, b, 0.42, 2.9, b=0.02)
        m.box(WHITE, a - 0.04, -0.47, 2.9, b, 0.47, 3.05)
    for f in (0, 180):
        with m.at(rz=f):
            moulding(m, "marble:8b8a84", hw, 0.24, sp, -0.46, -0.34)
            m.box(WHITE, -w, -0.5, 8.6, w, -0.3, 9.0)
    crest(m, -w, w, 0, 9.0, 6, 0.8)


@model("mina_tent", ao=1.2, ao_gain=0.5)
def mina_tent(m):
    """One of Mina's fire-proof tents, 4.9 m square and 4.6 m high: a white sail drawn up to one mast, walls with a door flap, a cooler box."""
    c, h = 2.42, 2.35
    cloth = "plastic:@tent=f4f1e8"
    prof = [(1.0, h), (0.66, h + 0.32), (0.4, h + 0.75), (0.2, h + 1.4), (0.07, h + 2.1)]
    pt = lambda k, t: (k[0] * c * t, k[1] * c * t)  # noqa: E731
    ring = [(-1, -1), (0, -0.94), (1, -1), (0.94, 0), (1, 1), (0, 0.94), (-1, 1), (-0.94, 0)]
    with m.shade(50):
        m.loft(cloth, [[(*pt(k, t), z - (0.12 if i % 2 and t > 0.3 else 0)) for i, k in enumerate(ring)] for t, z in prof], caps=False)
    m.lathe("plastic:b9bec2", [(0.17, h + 2.05), (0.1, h + 2.2), (0.03, h + 2.3), (0, h + 2.3)], 6)
    m.box("plastic:e6e1d3", -c + 0.12, -c + 0.12, 0, c - 0.12, c - 0.12, h - 0.02)
    m.box("plastic:c9c2ae", -0.62, -c + 0.07, 0, 0.62, -c + 0.14, 2.0)
    m.box("plastic:8d8878", -0.03, -c + 0.05, 0, 0.03, -c + 0.09, 2.0)
    m.box("plastic:c9c4b4", c - 0.14, -0.9, 0.75, c + 0.06, -0.1, 1.45, b=0.02)


@model("jamarat_bridge", ao=5.0, ao_gain=0.6)
def jamarat_bridge(m):
    """The Jamarat bridge at play scale: three curved decks 62 x 32 m on round columns over the three walls, ribbed parapets, two round
    stair towers, white sails over the top deck. The middle stays open for the walls (18 m apart along x)."""
    c0, c1 = "concrete:ddd4c0", "plaster:efe7d6"

    def deck(w, d, z):
        n = 24
        out = [(w * math.copysign(abs(math.cos(t)) ** 0.42, math.cos(t)), d * math.copysign(abs(math.sin(t)) ** 0.55, math.sin(t))) for t in (2 * math.pi * i / n for i in range(n))]
        oval = lambda cx, k: [(cx + 4.4 * k * math.cos(math.radians(a)), 11.4 * k * math.sin(math.radians(a))) for a in range(0, 360, 30)]  # noqa: E731
        m.prism(c0, out, z, z + 0.9, plane="xy", holes=[oval(x, 1) for x in (-18, 0, 18)])
        for a, b in zip(out, out[1:] + out[:1]):
            ln = math.hypot(b[0] - a[0], b[1] - a[1])
            with m.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, rz=math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))):
                m.box(c1, -ln / 2 - 0.1, -0.2, z - 0.3, ln / 2 + 0.1, 0.2, z + 1.9)
                m.box("plaster:cdbfa2", -ln / 2 - 0.1, -0.26, z + 0.05, ln / 2 + 0.1, -0.2, z + 0.3)
        for x in (-18, 0, 18):
            pts = oval(x, 1.04)
            for a, b in zip(pts, pts[1:] + pts[:1]):
                ln = math.hypot(b[0] - a[0], b[1] - a[1])
                with m.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, rz=math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))):
                    m.box(c1, -ln / 2, -0.12, z + 0.9, ln / 2, 0.12, z + 1.9)
    for z in (6.5, 13.0):
        deck(31, 16, z)
    for x in (-27, -9, 9, 27):  # columns: the game's colliders stand at the same places
        for y in (-13.8, 13.8):
            m.lathe(c1, [(0.95, 0), (0.95, 0.4), (0.7, 0.6), (0.7, 5.2), (1.5, 6.5)], 12, cx=x, cy=y)
            m.lathe(c1, [(0.6, 7.4), (0.6, 11.9), (1.3, 13.0)], 12, cx=x, cy=y)
    for s in (-1, 1):
        with m.at(s * 33.2, 0, 0):
            m.lathe(c0, [(3.2, 0), (3.2, 17.5), (3.5, 17.7), (3.5, 18.6), (0, 18.6)], 20)
            for i in range(8):
                with m.at(rz=i * 45):
                    m.box(DARK, -0.35, -3.26, 2.0, 0.35, -3.18, 15.5)
    for x in (-24.5, -9, 9, 24.5):  # sails on masts over the top deck
        for y in (-11.5, 11.5):
            m.cyl("metal:d7dadb", x, y, 13.9, 0.12, 5.4, seg=8)
            prof = [(1.0, 18.0), (0.6, 18.4), (0.3, 19.2), (0.06, 20.6)]
            ring = [(-1, -1), (0, -0.88), (1, -1), (0.88, 0), (1, 1), (0, 0.88), (-1, 1), (-0.88, 0)]
            with m.shade(50):
                rs = [[(x + k[0] * 5.2 * t, y + k[1] * 3.6 * t, z) for k in ring] for t, z in prof]
                m.loft("plastic:f7f5ee", rs + [[(p[0], p[1], p[2] - 0.12) for p in r] for r in rs[::-1]], caps=False)
