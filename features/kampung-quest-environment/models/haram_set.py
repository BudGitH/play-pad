"""Masjid al-Haram, from photos of the King Abdulaziz gate, the mataf arcades and the kiswah (reference/reference.md).
Architecture only: no people, no lettering. The gold work is geometric (stars, roundels, borders), drawn in the game's
art sheet, because a picture of real verses would be garbled at this size. Sizes follow the game's play scale."""
import math

import bmesh

from envkit import arch_outline, model
from gelam_set import crescent, star

WHITE, GREY, PALE = "marble:f3f1ea", "marble:bdbdb6", "plaster:efece2"
GOLD, DARK = "gold:dca845", "pane:22302f"
LIGHT, DUSK = "marble:e6e6e0", "pane:3d5257"  # the outside is light grey stone: it stands in its own shade half the day


def ring_arch(m, hw, spring, y0, y1, n=13, w=0.42, rise=1.35, kind="pointed"):
    """The voussoirs of an arch: n stones, grey and white in turn, standing proud of the wall between y0 and y1."""
    inn = arch_outline(-hw, hw, 0, spring, kind, 14, rise=hw * rise)[2:]
    out = arch_outline(-hw - w, hw + w, 0, spring, kind, 14, rise=(hw + w) * rise)[2:]
    k = len(inn) - 1
    at = lambda line, t: tuple(line[int(t)][c] + (line[min(k, int(t) + 1)][c] - line[int(t)][c]) * (t - int(t)) for c in (0, 1))  # noqa: E731
    for i in range(n):
        a, b = k * i / n, k * (i + 1) / n
        mid = (a + b) / 2
        m.prism(GREY if i % 2 else WHITE, [at(inn, a), at(out, a), at(out, mid), at(out, b), at(inn, b), at(inn, mid)], y0, y1)


def ring_flat(m, hw, spring, y, n=13, w=0.42, rise=1.35, mats=(WHITE, GREY)):
    """The same two-coloured stones as `ring_arch`, as flat faces lying on the wall: for arches that repeat hundreds of times."""
    inn = arch_outline(-hw, hw, 0, spring, "pointed", 14, rise=hw * rise)[2:]
    out = arch_outline(-hw - w, hw + w, 0, spring, "pointed", 14, rise=(hw + w) * rise)[2:]
    k = len(inn) - 1
    at = lambda line, t: tuple(line[int(t)][c] + (line[min(k, int(t) + 1)][c] - line[int(t)][c]) * (t - int(t)) for c in (0, 1))  # noqa: E731
    for i in range(n):
        q = [(p[0], y, p[1]) for p in (at(inn, k * (i + 1) / n), at(inn, k * i / n), at(out, k * i / n), at(out, k * (i + 1) / n))]
        m.quad(mats[i % 2], *q)


def portal(w, h, hw, spring, rise=1.35, n=10):
    """The outline of a wall 2w wide and h high with a pointed doorway 2hw wide, open to the ground."""
    head = arch_outline(-hw, hw, 0, spring, "pointed", n, rise=hw * rise)[2:]
    return [(hw, 0), (w, 0), (w, h), (-w, h), (-w, 0), (-hw, 0)] + head[::-1]


def moulding(m, mat, hw, w, spring, y0, y1, rise=1.35, n=14):
    """A plain moulding w wide round the arch of a doorway 2hw wide, standing out from the wall (y1) to y0."""
    inn = arch_outline(-hw, hw, 0, spring, "pointed", n, rise=hw * rise)[2:]
    out = arch_outline(-hw - w, hw + w, 0, spring, "pointed", n, rise=(hw + w) * rise)[2:]
    rows = [[(x, y, z) for x, z in line] for line, y in ((out, y1), (out, y0), (inn, y0), (inn, y1))]
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rows]
    for a, b in zip(vs, vs[1:]):
        for k in range(len(a) - 1):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    m.add(bm, mat, recalc=False)


@model("haram_crest", ground=False, ao=0.6)
def haram_crest(m):
    """One 1 m module of the parapet crest: a leaf-shaped battlement."""
    m.prism(PALE, [(-0.4, 0), (0.4, 0), (0.4, 0.22), (0.24, 0.34), (0.3, 0.52), (0, 0.9), (-0.3, 0.52), (-0.24, 0.34), (-0.4, 0.22)], -0.1, 0.1)


def crest(m, x0, x1, y, z, n, h=0.9):
    w = (x1 - x0) / n
    for i in range(n):
        m.use("haram_crest", x0 + w * (i + 0.5), y, z, sx=w, sz=h / 0.9)


@model("haram_bay", ground=False, ao=2.2, ao_gain=0.6)
def haram_bay(m):
    """One bay of the arcade round the mataf, 6.6 m wide, 9 m high, 1.2 m thick, the same from both sides: a pointed arch
    of grey and white stones between slim columns, a medallion on each pier, a carved frieze."""
    w, hw, sp = 3.3, 2.4, 4.4
    m.prism(PALE, portal(w, 9, hw, sp), -0.5, 0.5)
    for s in (-1, 1):
        a, b = sorted((s * hw, s * w))
        m.box(GREY, a - 0.02, -0.6, 0, b + (0.02 if s > 0 else 0), 0.6, 1.15, b=0.02)
        m.box(WHITE, a - 0.02, -0.57, 1.15, b, 0.57, 1.27)
        for f in (-1, 1):
            m.lathe(WHITE, [(0.24, 1.27), (0.24, 1.4), (0.15, 1.52), (0.14, 3.75), (0.17, 3.8)], 8, cx=s * (hw + 0.24), cy=f * 0.5)
            m.lathe(GOLD, [(0.17, 3.8), (0.2, 3.9), (0.29, 4.18), (0.3, 4.24)], 8, cx=s * (hw + 0.24), cy=f * 0.5)
        m.box(WHITE, a - 0.04, -0.66, 4.24, b, 0.66, 4.42, b=0.015)
    for f in (0, 180):
        with m.at(rz=f):
            ring_flat(m, hw, sp, -0.51) if f else ring_arch(m, hw, sp, -0.6, -0.49, n=11)
            for s in (-1, 1):
                star(m, s * (w - 0.55), -0.51, 7.05, 0.34, GOLD)
            m.quad("art:girih_band", (-w, -0.52, 7.75), (w, -0.52, 7.75), (w, -0.52, 8.4), (-w, -0.52, 8.4))
            for z0, z1, o in ((7.62, 7.75, 0.6), (8.4, 8.52, 0.6), (8.75, 9.0, 0.75)):
                m.box(WHITE, -w, -o, z0, w, -0.45, z1)


@model("haram_upper", ground=False, ao=2.0, ao_gain=0.6)
def haram_upper(m):
    """The gallery over the arcade, 6.6 m wide and 5.4 m high, its front to -Y (the back only shows a plain wall over the roof):
    three round-headed windows, a balustrade, a crest."""
    w = 3.3
    m.box(PALE, -w, -0.35, 0, w, 0.35, 4.5)
    for x in (-2.05, 0, 2.05):
        o = arch_outline(x - 0.62, x + 0.62, 1.1, 2.6, "round", 5)
        m.prism(WHITE, arch_outline(x - 0.8, x + 0.8, 1.0, 2.6, "round", 5), -0.46, -0.3, holes=[o])
        m.prism(DARK, o, -0.37, -0.34)
        m.box(WHITE, x - 0.03, -0.41, 1.1, x + 0.03, -0.36, 3.2)
        m.box(WHITE, x - 0.62, -0.41, 2.56, x + 0.62, -0.36, 2.64)
    m.quad("art:girih_band", (-w, -0.365, 3.6), (w, -0.365, 3.6), (w, -0.365, 4.1), (-w, -0.365, 4.1))
    m.box(WHITE, -w, -0.45, 0.0, w, -0.3, 0.7)
    m.box(WHITE, -w, -0.55, 4.25, w, 0.45, 4.5)
    m.box(WHITE, -w, -0.42, 3.48, w, -0.3, 3.6)
    crest(m, -w, w, 0, 4.5, 7, 0.8)


@model("haram_wall", ground=False, ao=2.4, ao_gain=0.6)
def haram_wall(m):
    """One 6 m panel of the outer wall, 16 m high, its face at y = 0: grey stone below with a tall window under a
    two-coloured arch, three small windows above, string courses, a crest."""
    w = 3.0
    m.box(LIGHT, -w, -0.12, 0, w, 0.3, 8.0)
    m.box("marble:bfc0b9", -w, -0.3, 0, w, 0.3, 0.9, b=0.02)
    m.box(PALE, -w, -0.06, 8.0, w, 0.3, 14.6)
    for s in (-1, 1):
        m.box(WHITE, s * w - 0.28, -0.3, 0.9, s * w + 0.28, 0, 14.0, b=0.015)
    with m.at(z=1.6):
        ring_flat(m, 1.25, 3.1, -0.13, n=9, w=0.34, rise=1.2)
        o = arch_outline(-1.25, 1.25, 0, 3.1, "pointed", 8, rise=1.5)
        m.prism(DUSK, o, -0.15, -0.1)
        for s in (-1, 1):
            m.box(WHITE, s * 1.42 - 0.17, -0.26, -0.1, s * 1.42 + 0.17, -0.1, 3.1)
        m.box(WHITE, -1.75, -0.34, -0.3, 1.75, -0.08, -0.08, b=0.015)
        m.quad("art:mashrabiya_white", (-1.25, -0.17, 0), (1.25, -0.17, 0), (1.25, -0.17, 3.1), (-1.25, -0.17, 3.1))
    for x in (-1.6, 0, 1.6):
        o = arch_outline(x - 0.42, x + 0.42, 9.6, 11.2, "round", 5)
        m.prism(WHITE, arch_outline(x - 0.58, x + 0.58, 9.5, 11.2, "round", 5), -0.18, 0, holes=[o])
        m.prism(DUSK, o, -0.09, -0.05)
    m.quad("art:girih_band", (-w, -0.075, 12.7), (w, -0.075, 12.7), (w, -0.075, 13.4), (-w, -0.075, 13.4))
    for z0, z1, o in ((7.9, 8.25, 0.42), (8.9, 9.05, 0.25), (12.5, 12.68, 0.25), (14.0, 14.3, 0.45), (14.3, 14.6, 0.6)):
        m.box(WHITE, -w, -o, z0, w, 0.0, z1)
    crest(m, -w, w, -0.15, 14.6, 6, 1.3)


@model("haram_gate", ao=3.5, ao_gain=0.6)
def haram_gate(m):
    """The great gate, 16 m wide, 3.6 m deep, 24 m high, its front to -Y: one tall arch between grey piers with slim columns
    on their inner edges, a row of windows and carved panels above, a cornice on brackets, a crest."""
    w, hw, sp, d = 8.0, 4.6, 6.6, 1.8
    m.prism(PALE, portal(w, 21.6, hw, sp, n=14), -d + 0.15, d - 0.15)
    for f in (0, 180):
        with m.at(rz=f):
            y = -d
            for s in (-1, 1):
                a, b = sorted((s * (hw + 0.95), s * w))
                m.box(LIGHT, a, y - 0.12, 0, b, y + 0.3, 14.2, b=0.03)
                m.box("marble:bfc0b9", a - 0.08, y - 0.28, 0, b + 0.08, y + 0.3, 1.2, b=0.03)
                m.box(WHITE, a + 0.35, y - 0.2, 3.2, b - 0.35, y, 12.4, b=0.02)
                m.quad("art:girih_tall", (a + 0.55, y - 0.215, 3.4), (b - 0.55, y - 0.215, 3.4), (b - 0.55, y - 0.215, 12.2), (a + 0.55, y - 0.215, 12.2))
                m.lathe(WHITE, [(0.34, 0), (0.34, 0.5), (0.24, 0.7), (0.21, 5.6), (0.25, 5.7)], 12, cx=s * (hw + 0.45), cy=y - 0.05)
                m.lathe(GOLD, [(0.25, 5.7), (0.3, 5.85), (0.44, 6.3), (0.46, 6.42)], 12, cx=s * (hw + 0.45), cy=y - 0.05)
                m.box(WHITE, s * (hw + 0.45) - 0.5, y - 0.5, 6.42, s * (hw + 0.45) + 0.5, y + 0.3, 6.62, b=0.02)
            ring_arch(m, hw, sp, y - 0.16, y + 0.2, n=17, w=0.8)
            moulding(m, WHITE, hw + 0.8, 0.22, sp, y - 0.1, y + 0.18)
            for s in (-1, 1):
                star(m, s * 4.6, y + 0.12, 12.3, 0.8, GOLD)
            m.box(WHITE, -w - 0.15, y - 0.3, 14.2, w + 0.15, y + 0.3, 14.6, b=0.02)
            for i in range(7):  # the window row
                x = (i - 3) * 1.95
                o = arch_outline(x - 0.55, x + 0.55, 15.3, 17.0, "round", 6)
                m.prism(WHITE, arch_outline(x - 0.75, x + 0.75, 15.15, 17.0, "round", 6), y - 0.12, y + 0.2, holes=[o])
                m.prism(DUSK, o, y + 0.05, y + 0.12)
                m.box(WHITE, x - 0.04, y - 0.02, 15.3, x + 0.04, y + 0.08, 17.5)
            m.quad("art:girih_band", (-w, y + 0.13, 18.5), (0, y + 0.13, 18.5), (0, y + 0.13, 19.5), (-w, y + 0.13, 19.5))
            m.quad("art:girih_band", (0, y + 0.13, 18.5), (w, y + 0.13, 18.5), (w, y + 0.13, 19.5), (0, y + 0.13, 19.5))
            m.box(WHITE, -w - 0.1, y - 0.1, 18.2, w + 0.1, y + 0.3, 18.45)
            m.box(WHITE, -w - 0.1, y - 0.1, 19.55, w + 0.1, y + 0.3, 19.8)
            for i in range(17):  # brackets under the cornice
                x = -w + 0.5 + i * (2 * w - 1) / 16
                m.prism(WHITE, [(y + 0.2, 20.1), (y - 0.55, 20.95), (y + 0.2, 20.95)], x - 0.14, x + 0.14, plane="yz")
            m.box(WHITE, -w - 0.5, y - 0.7, 20.95, w + 0.5, y + 0.3, 21.35, b=0.03)
            crest(m, -w - 0.3, w + 0.3, y - 0.45, 21.6, 14, 1.5)
    m.box(WHITE, -w - 0.6, -d - 0.8, 21.35, w + 0.6, d + 0.8, 21.6, b=0.03)
    for s in (-1, 1):  # two lanterns hang inside the arch
        m.cyl("metal:8a7a50", s * 2.3, 0, 7.6, 0.03, 3.0, seg=5)
        m.lathe(GOLD, [(0, 7.75), (0.12, 7.62), (0.4, 7.45), (0.42, 7.36)], 8, cx=s * 2.3)
        m.lathe("lamp:fff1d0", [(0.36, 7.36), (0.44, 6.7), (0.22, 6.25)], 8, cx=s * 2.3)
        m.lathe(GOLD, [(0.24, 6.27), (0.24, 6.2), (0.05, 6.0), (0, 5.9)], 8, cx=s * 2.3)


@model("haram_minaret", ao=3.5, ao_gain=0.6)
def haram_minaret(m):
    """A minaret of the Haram, 72 m high on a 5.2 m square foot: a grey stone base, a roofed eight-sided gallery, a fluted white
    shaft, a second gallery, a ribbed cap with a gold crescent."""
    r = 2.6
    m.box(LIGHT, -r, -r, 0, r, r, 21.5, b=0.05)
    m.box("marble:bfc0b9", -r - 0.15, -r - 0.15, 0, r + 0.15, r + 0.15, 1.2, b=0.04)
    for k in range(4):
        with m.at(rz=k * 90):
            m.box(WHITE, -r - 0.1, -r - 0.1, 0, -r + 0.45, -r + 0.45, 21.5, b=0.03)
            for z in (4.0, 13.0):
                o = arch_outline(-0.75, 0.75, z, z + 3.6, "pointed", 6)
                m.prism(WHITE, arch_outline(-1.05, 1.05, z - 0.25, z + 3.6, "pointed", 6), -r - 0.12, -r + 0.05, holes=[o])
                m.prism(DUSK, o, -r - 0.03, -r + 0.02)
            for z in (10.4, 20.7):
                m.box(WHITE, -r - 0.2, -r - 0.2, z, r + 0.2, -r + 0.1, z + 0.5)
    m.lathe(PALE, [(r * 1.08, 21.5), (r * 1.0, 24.0), (r * 1.05, 26.0)], 8, a0=22.5, a1=382.5)
    gallery(m, 26.0, r * 1.02, r * 1.62, 3.6)
    m.lathe(PALE, [(r * 0.86, 31.0), (r * 0.8, 33.0), (r * 0.84, 33.2), (r * 0.84, 33.6), (r * 0.72, 33.8), (r * 0.62, 46.5)], 16)
    for k in range(16):  # flutes: slim ribs up the shaft
        a = math.radians(k * 22.5)
        m.sweep(WHITE, [(r * 0.725 * math.cos(a), r * 0.725 * math.sin(a), 33.8), (r * 0.63 * math.cos(a), r * 0.63 * math.sin(a), 46.5)], 0.09, 4, caps=False)
    gallery(m, 46.5, r * 0.66, r * 1.18, 2.8)
    m.lathe(PALE, [(r * 0.56, 50.6), (r * 0.5, 56.5), (r * 0.6, 57.0), (r * 0.62, 57.5), (r * 0.5, 57.7)], 12)
    m.lathe(WHITE, [(r * 0.52, 57.7), (r * 0.62, 58.8), (r * 0.62, 60.0), (r * 0.5, 61.8), (r * 0.26, 63.8), (r * 0.1, 65.0), (r * 0.09, 65.4)], 12)
    m.lathe(GOLD, [(0.24, 65.3), (0.42, 65.8), (0.24, 66.4), (0.13, 66.7), (0.3, 67.2), (0.12, 67.8), (0.08, 69.6), (0, 69.6)], 10)
    crescent(m, 0, 0, 70.4, 0.85, GOLD)


def gallery(m, z, r0, r1, h):
    """An eight-sided minaret gallery from height z: a flared skirt, a carved parapet, columns, a sloping canopy."""
    a = dict(a0=22.5, a1=382.5)
    m.lathe(WHITE, [(r0, z - 0.2), (r0 * 1.1, z + 0.2), (r1 * 0.94, z + 1.0), (r1, z + 1.05), (r1, z + 1.25), (r0 * 0.8, z + 1.25)], 8, **a)
    m.lathe(WHITE, [(r1 * 0.98, z + 1.2), (r1 * 0.98, z + 2.0), (r1 * 0.92, z + 2.0), (r1 * 0.92, z + 1.2)], 8, **a)
    m.lathe(DARK, [(r0 * 0.78, z + 1.2), (r0 * 0.78, z + 1.2 + h)], 8, **a)
    for k in range(8):
        t = math.radians(k * 45 + 22.5)
        m.cyl(WHITE, r1 * 0.93 * math.cos(t), r1 * 0.93 * math.sin(t), z + 1.2, 0.13, h - 0.2, seg=6)
    top = z + 1.0 + h
    m.lathe(WHITE, [(r1 * 0.86, top - 0.35), (r1 * 1.0, top - 0.35), (r1 * 1.12, top), (r1 * 1.12, top + 0.14), (r0 * 0.85, top + 0.75), (r0 * 0.7, top + 0.75)], 8, **a)


@model("haram_column", ground=False, ao=1.4)
def haram_column(m):
    """A hall column, 9 m high: a grey eight-sided plinth with a cool-air grille, a white shaft, a gilded bell capital."""
    a = dict(a0=22.5, a1=382.5)
    m.lathe(GREY, [(0.72, 0), (0.72, 1.5), (0.66, 1.58)], 8, **a)
    m.lathe(GOLD, [(0.735, 1.0), (0.735, 1.3)], 8, **a)
    m.lathe(WHITE, [(0.66, 1.55), (0.6, 1.7), (0.46, 1.86), (0.43, 7.3), (0.48, 7.36)], 14)
    m.lathe(GOLD, [(0.48, 7.34), (0.56, 7.5), (0.5, 7.62), (0.62, 8.0), (0.86, 8.42), (0.9, 8.5)], 14)
    m.box(WHITE, -0.92, -0.92, 8.48, 0.92, 0.92, 8.72, b=0.02)
    m.box(PALE, -1.05, -1.05, 8.72, 1.05, 1.05, 9.0, b=0.02)


@model("haram_chandelier", ground=False, ao=0.9)
def haram_chandelier(m):
    """A ring chandelier hanging from z = 0 (the ceiling) to 2.3 m below it, lamps on two gold hoops, a gold rose above."""
    m.quad("art:rose_gold", (-1.9, 1.9, -0.02), (1.9, 1.9, -0.02), (1.9, -1.9, -0.02), (-1.9, -1.9, -0.02))
    m.lathe(GOLD, [(0, -0.22), (0.3, -0.18), (0.34, -0.03)], 14)
    m.cyl(GOLD, 0, 0, -1.9, 0.035, 1.75, seg=6)
    for r, z, n in ((1.05, -1.5, 10), (0.6, -1.05, 6)):
        m.lathe(GOLD, [(r - 0.05, z), (r + 0.05, z), (r + 0.05, z + 0.16), (r - 0.05, z + 0.16), (r - 0.05, z)], 24)
        for k in range(n):
            t = math.radians(k * 360 / n)
            c, s = math.cos(t), math.sin(t)
            m.lathe("lamp:fff1d0", [(0, z + 0.12), (0.085, z + 0.2), (0.11, z + 0.36), (0.05, z + 0.5), (0, z + 0.52)], 7, cx=c * r, cy=s * r)
            if k % 2 == 0:
                m.sweep(GOLD, [(0, 0, z + 0.75), (c * r * 0.6, s * r * 0.6, z + 0.22), (c * r, s * r, z + 0.08)], 0.02, 4, caps=False)
    m.lathe("lamp:fff1d0", [(0, -2.3), (0.2, -2.16), (0.3, -1.95), (0.22, -1.8)], 12)
    m.lathe(GOLD, [(0.24, -1.82), (0.24, -1.74), (0, -1.6)], 12)


@model("kaaba", ao=3.0, ao_gain=0.5)
def kaaba(m):
    """The Kaaba in its kiswah, 10 x 12 m and 13.1 m high on a sloping marble foot, the door wall to +Y with the Black Stone at
    its +X end: the gold belt, the panels under it, the door and its curtain, the stone's silver frame, the golden spout."""
    k = "kiswah:1c1c20"
    x, y, top = 5.0, 6.0, 13.1
    m.loft("marble:e8e4da", [[(s * a, t * b, z) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for a, b, z in ((x + 0.62, y + 0.62, 0), (x + 0.55, y + 0.55, 0.35), (x + 0.12, y + 0.12, 0.95), (x, y, 0.95))], caps=False)
    n = 15  # the cloth hangs in very shallow folds
    ring = []
    for (ax, ay), (bx, by) in zip(((-x, -y), (x, -y), (x, y), (-x, y)), ((x, -y), (x, y), (-x, y), (-x, -y))):
        nx, ny = (by - ay), -(bx - ax)
        q = math.hypot(nx, ny)
        for i in range(n):
            t = i / n
            f = 0.035 * math.sin(math.pi * t * n) ** 2 * (1 if i % 2 else 0) + 0.03
            ring.append((ax + (bx - ax) * t + nx / q * f, ay + (by - ay) * t + ny / q * f))
    with m.shade(70):
        m.loft(k, [[(px, py, z) for px, py in ring] for z in (0.95, 6.0, top)], caps=False)
    m.box("marble:d9d5ca", -x + 0.5, -y + 0.5, top - 0.75, x - 0.5, y - 0.5, top - 0.7)  # the roof inside its parapet
    m.prism(k, [(-x - 0.03, -y - 0.03), (x + 0.03, -y - 0.03), (x + 0.03, y + 0.03), (-x - 0.03, y + 0.03)], top - 0.78, top, plane="xy", holes=[[(-x + 0.5, -y + 0.5), (x - 0.5, -y + 0.5), (x - 0.5, y - 0.5), (-x + 0.5, y - 0.5)]])
    o = 0.085
    for rz, half, off in ((0, x, y), (90, y, x), (180, x, y), (270, y, x)):
        with m.at(rz=rz):
            f = -off - o
            m.quad("artLit:kiswah_belt", (-half - o, f, 8.75), (half + o, f, 8.75), (half + o, f, 10.15), (-half - o, f, 10.15))
            for i in range(5):  # the square panels and lanterns under the belt (the door wall keeps one side clear for the curtain)
                px = -half + (2 * half) * (i + 0.5) / 5
                if rz == 180 and -4.2 < px < 0.2:
                    continue
                m.card("artLit:kiswah_panel" if i % 2 == 0 else "artLit:kiswah_lamp", px, f, 7.75, 1.25 if i % 2 == 0 else 0.72, 1.1)
    with m.at(rz=180):  # the door wall: here x runs the other way, so the door stands at x = -2.2
        f = -y - 0.1
        dx = -2.2
        m.box(GOLD, dx - 1.12, f - 0.05, 2.15, dx + 1.12, f + 0.1, 5.75, b=0.03)
        m.quad("artLit:kaaba_door", (dx - 0.95, f - 0.06, 2.3), (dx + 0.95, f - 0.06, 2.3), (dx + 0.95, f - 0.06, 5.55), (dx - 0.95, f - 0.06, 5.55))
        m.box("gold:b88a35", dx - 0.03, f - 0.09, 2.3, dx + 0.03, f - 0.05, 5.55)
        m.box(GOLD, dx - 0.4, f - 0.16, 3.72, dx + 0.4, f - 0.06, 3.86, b=0.02)
        g = f - 0.13
        # the curtain: a whole top, drawn open in a point over the door
        lo, hi, wd = 2.0, 8.6, 1.75
        v = lambda z: (z - lo) / (hi - lo)  # noqa: E731
        u = lambda q: (q + wd) / (2 * wd)  # noqa: E731
        for s in (-1, 1):
            edge = [(0.92, 2.0), (0.62, 3.6), (0.3, 5.0), (0.0, 5.9)]
            for (e0, z0), (e1, z1) in zip(edge, edge[1:]):
                p = [(s * e0, z0), (s * wd, z0), (s * wd, z1), (s * e1, z1)]
                p = p if s > 0 else [p[1], p[0], p[3], p[2]]
                m.quad("artLit:kiswah_curtain", *[(dx + q, g, z) for q, z in p], uv=[(u(q), v(z)) for q, z in p])
        m.quad("artLit:kiswah_curtain", (dx - wd, g, 5.9), (dx + wd, g, 5.9), (dx + wd, g, hi), (dx - wd, g, hi), uv=((0, v(5.9)), (1, v(5.9)), (1, 1), (0, 1)))
    with m.at(x + 0.02, y + 0.02, 1.62, rz=135):  # the Black Stone in its silver frame, on the corner
        for rr, dd, mat in ((0.4, 0.0, "metal:d9dde0"), (0.33, 0.07, "metal:b9c0c6")):
            pts = [(rr * math.cos(math.radians(a)), rr * 1.35 * math.sin(math.radians(a))) for a in range(0, 360, 20)]
            hole = [(p[0] * 0.66, p[1] * 0.66) for p in pts]
            m.prism(mat, pts, -0.12 - dd, 0.42, holes=[hole])
        m.ball("paint:1c1512", 0, 0.12, 0, 0.25, 14, 8, 1.35)
    with m.at(-x, 0, 12.35, rz=-90):  # the golden rain spout over the Hijr
        m.box(GOLD, -0.2, -1.75, 0, 0.2, 0.3, 0.05)
        for s in (-1, 1):
            m.box(GOLD, s * 0.2 - 0.03, -1.75, 0, s * 0.2 + 0.03, 0.3, 0.3, b=0.01)
        m.box("gold:c08f3a", -0.26, -1.82, -0.45, 0.26, -1.76, 0.04, b=0.01)
    with m.fine():  # brass rings along the foot, where the cloth is tied
        for s in (-1, 1):
            for i in range(12):
                m.ball(GOLD, s * (x + 0.32), -y + 0.5 + i, 0.72, 0.06, 6, 5)
            for i in range(10):
                m.ball(GOLD, -x + 0.5 + i, s * (y + 0.32), 0.72, 0.06, 6, 5)


@model("hijr_wall", ao=1.2)
def hijr_wall(m):
    """Hijr Ismail: the low white half-ring wall beside the Kaaba, 1.45 m high, with a grey coping and a lamp at each end. The
    origin is the ring's centre; it opens to +X."""
    r, n = 5.6, 24
    prof = [(-0.62, 0), (-0.62, 0.22), (-0.55, 0.26), (-0.55, 1.12), (-0.62, 1.18), (-0.62, 1.36), (-0.5, 1.45), (0.5, 1.45), (0.62, 1.36), (0.62, 1.18), (0.55, 1.12), (0.55, 0.26), (0.62, 0.22), (0.62, 0)]
    rings = []
    for i in range(n + 1):
        a = math.radians(90 + 180 * i / n)
        rings.append([((r + o) * math.cos(a), (r + o) * math.sin(a), z) for o, z in prof])
    with m.shade(40):
        m.loft("marble:f6f4ee", rings)
    for i in range(12):  # inlaid grey panels, outside and inside
        a0, a1 = (math.radians(90 + 180 * (i + k) / 12) for k in (0.14, 0.86))
        for q in (r + 0.565, r - 0.565):
            p = [(q * math.cos(a0), q * math.sin(a0), 0.4), (q * math.cos(a1), q * math.sin(a1), 0.4), (q * math.cos(a1), q * math.sin(a1), 0.98), (q * math.cos(a0), q * math.sin(a0), 0.98)]
            m.quad("marble:b9c0b6", *(p if q > r else [p[1], p[0], p[3], p[2]]))
    for s in (-1, 1):
        m.lathe(GOLD, [(0.2, 1.45), (0.2, 1.52), (0.08, 1.58), (0.08, 1.7), (0.18, 1.74)], 8, cy=s * r)
        m.lathe("lamp:fff1d0", [(0.16, 1.74), (0.19, 2.0), (0.12, 2.14)], 8, cy=s * r)
        m.lathe(GOLD, [(0.16, 2.12), (0.05, 2.3), (0, 2.42)], 8, cy=s * r)


def rock(m, mat, cx, cy, cz, sx, sy, sz, seed, sub=2):
    """A weathered boulder: a sphere cut by shifting waves, so its faces look split rather than round."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        k = 1 + 0.16 * math.sin(3.1 * x + seed) + 0.13 * math.sin(4.3 * y + seed * 1.7) + 0.12 * math.sin(5.1 * z + seed * 2.3) + 0.06 * math.sin(9 * (x + y) + seed)
        v.co = (cx + x * sx * k, cy + y * sy * k, max(cz + z * sz * k, 0))
    m.add(bm, mat)


@model("safa_rock", ao=1.4)
def safa_rock(m):
    """The bare rock of Safa (or Marwa) kept behind a low marble kerb, 6.4 m wide and 2.3 m deep, up to 1.9 m high."""
    with m.shade(18):
        for i, (x, y, sx, sy, sz, c) in enumerate(((-1.7, 0.1, 1.5, 0.95, 1.35, "8a6a52"), (0.2, 0.2, 1.5, 0.9, 1.75, "96755b"), (1.9, 0.1, 1.2, 0.9, 1.15, "7f614b"), (-0.6, -0.45, 1.0, 0.5, 0.7, "a08066"), (1.0, -0.5, 0.8, 0.45, 0.6, "8f6e56"))):
            rock(m, "rockFace:" + c, x, y, 0.12, sx, sy, sz, i * 1.9 + 0.4)
    m.box("marble:f3f1ea", -3.2, -1.2, 0, 3.2, -1.0, 0.5, b=0.02)
    for s in (-1, 1):
        m.box("marble:f3f1ea", s * 3.1 - 0.1, -1.2, 0, s * 3.1 + 0.1, 1.1, 0.5, b=0.02)


@model("holy_lamp", ao=0.9)
def holy_lamp(m):
    """A street lamp of the holy cities, 8 m high: a white mast on a stone foot, two curved arms with lanterns, a gold star on top."""
    m.lathe("concrete:cfc6b2", [(0.3, 0), (0.3, 0.45), (0.2, 0.55), (0, 0.55)], 8, a0=22.5, a1=382.5)
    m.lathe("metal:dfe3e2", [(0.13, 0.5), (0.11, 1.3), (0.06, 7.6), (0, 7.6)], 8)
    m.lathe(GOLD, [(0.12, 1.25), (0.16, 1.3), (0.16, 1.42), (0.11, 1.48)], 8)
    m.lathe(GOLD, [(0.06, 7.5), (0.12, 7.6), (0.05, 7.75), (0.09, 7.9), (0, 8.1)], 8)
    for s in (-1, 1):
        m.sweep("metal:dfe3e2", [(0, 0, 7.1), (s * 0.35, 0, 7.55), (s * 0.8, 0, 7.6), (s * 1.0, 0, 7.4)], 0.035, 5)
        m.lathe(GOLD, [(0.05, 7.42), (0.2, 7.3), (0.21, 7.24)], 8, cx=s)
        m.lathe("lamp:fff4dc", [(0.19, 7.24), (0.22, 6.98), (0.1, 6.78), (0, 6.76)], 8, cx=s)


@model("maqam", ao=1.0)
def maqam(m):
    """Maqam Ibrahim: a gold-latticed glass lantern on a marble foot, under a ribbed gold dome with a crescent, 3.4 m high."""
    a = dict(a0=22.5, a1=382.5)
    m.lathe(GREY, [(1.12, 0), (1.12, 0.12), (1.02, 0.16), (1.02, 0.55), (1.08, 0.6), (1.08, 0.72), (0, 0.72)], 8, **a)
    m.lathe(GOLD, [(0.92, 0.72), (0.92, 0.98), (0.82, 1.02), (0.0, 1.02)], 8, **a)
    m.lathe("glass:cfe0e6", [(0.72, 1.0), (0.72, 2.25)], 16)
    m.lathe("gold:b88a35", [(0.4, 1.02), (0.4, 1.3), (0.34, 1.34), (0, 1.34)], 12)
    m.box("metal:c9ccd0", -0.2, -0.24, 1.33, 0.2, 0.24, 1.5, b=0.03)
    for k in range(8):
        t = math.radians(k * 45 + 22.5)
        m.cyl(GOLD, 0.82 * math.cos(t), 0.82 * math.sin(t), 1.0, 0.045, 1.3, seg=8)
        with m.at(rz=k * 45), m.fine():
            for i in range(3):
                m.sweep(GOLD, [(-0.3 + i * 0.3 - 0.15, -0.75, 1.05), (-0.3 + i * 0.3 + 0.15, -0.75, 2.25)], 0.012, 4, caps=False)
                m.sweep(GOLD, [(-0.3 + i * 0.3 + 0.15, -0.75, 1.05), (-0.3 + i * 0.3 - 0.15, -0.75, 2.25)], 0.012, 4, caps=False)
    m.lathe(GOLD, [(0.7, 2.24), (0.94, 2.26), (0.98, 2.36), (0.94, 2.46), (0.8, 2.5)], 8, **a)
    m.lathe(GOLD, [(0.74, 2.48), (0.8, 2.62), (0.72, 2.84), (0.48, 3.04), (0.2, 3.16), (0.07, 3.22), (0.1, 3.28), (0.03, 3.36), (0.025, 3.5), (0, 3.5)], 16)
    crescent(m, 0, 0, 3.6, 0.13, GOLD)


@model("zamzam_station", ao=1.2)
def zamzam_station(m):
    """The Zamzam taps: a 6.8 m marble counter with six steel taps (0.5 m apart from the game's water streams), a tiled back with
    a star band, a canopy on four columns, cup holders. The taps face -Y; the counter's back is at y = 1.6."""
    m.box(WHITE, -3.4, 0.4, 0, 3.4, 1.6, 0.9, b=0.02)
    m.box(GREY, -3.45, 0.35, 0, 3.45, 1.62, 0.16)
    m.box("marble:7f8a86", -3.2, 0.44, 0.9, 3.2, 0.78, 0.92)
    m.box(WHITE, -3.4, 1.2, 0.9, 3.4, 1.6, 2.5, b=0.02)
    m.quad("art:girih_band", (-3.3, 1.19, 1.75), (3.3, 1.19, 1.75), (3.3, 1.19, 2.35), (-3.3, 1.19, 2.35))
    for i in range(6):
        x = -2.5 + i
        m.cyl("chrome:dfe3e6", x, 0.7, 0.9, 0.055, 0.34, seg=10)
        m.sweep("chrome:dfe3e6", [(x, 0.72, 1.2), (x, 0.58, 1.24), (x, 0.46, 1.2), (x, 0.44, 1.13)], 0.03, 6)
        m.cbox("paint:2f7f6a", x, 0.7, 1.28, 0.16, 0.05, 0.04, b=0.01)
        if i < 5:
            m.lathe("chrome:c9ced2", [(0.07, 0.0), (0.07, 0.5), (0.055, 0.5), (0.055, 0.02)], 8, cx=x + 0.5, cy=1.0, cz=0.92)
    for x in (-3.4, 3.4):
        m.lathe(WHITE, [(0.24, 0), (0.24, 0.3), (0.16, 0.42), (0.14, 3.0), (0.24, 3.22), (0.24, 3.4)], 12, cx=x, cy=-0.7)
    m.box(WHITE, -3.8, -1.2, 3.4, 3.8, 2.0, 3.62, b=0.02)
    m.box(PALE, -3.95, -1.35, 3.62, 3.95, 2.15, 3.82, b=0.02)
    m.box("paint:2f7f6a", -3.82, -1.22, 3.44, 3.82, 2.02, 3.56)
    crest(m, -3.8, 3.8, -1.25, 3.82, 12, 0.42)
    with m.at(rz=180):
        crest(m, -3.8, 3.8, -2.05, 3.82, 12, 0.42)


@model("zamzam_coolers", ao=0.8)
def zamzam_coolers(m):
    """Three cream water jugs on a steel stand with a drip tray and two tubes of cups, 2.1 m wide."""
    m.box("metal:c3c8cc", -1.05, -0.28, 0.42, 1.05, 0.28, 0.5, b=0.01)
    for x in (-0.98, 0.98):
        for y in (-0.22, 0.22):
            m.box("metal:aeb4b8", x - 0.03, y - 0.03, 0, x + 0.03, y + 0.03, 0.45)
    m.box("metal:9aa1a6", -1.0, -0.42, 0.3, 1.0, -0.2, 0.34)
    for x in (-0.62, 0, 0.62):
        m.lathe("plastic:e9d9a8", [(0.24, 0.5), (0.26, 0.54), (0.25, 1.05), (0.22, 1.12), (0, 1.12)], 16, cx=x)
        m.lathe("plastic:2f7f6a", [(0.262, 0.72), (0.262, 0.86)], 16, cx=x)
        m.lathe("plastic:b98d3a", [(0.24, 1.1), (0.24, 1.18), (0.08, 1.24), (0.08, 1.3), (0, 1.3)], 16, cx=x)
        m.box("plastic:3a3f42", x - 0.03, -0.33, 0.6, x + 0.03, -0.24, 0.68)
    for x in (-0.31, 0.31):
        m.cyl("plastic:ffffff", x, -0.12, 0.5, 0.045, 0.52, seg=8)


@model("haram_lamp", ao=1.0)
def haram_lamp(m):
    """A courtyard floodlight, 11 m high: a tapered white mast on a marble foot, a gold collar, a ring of eight lamps."""
    m.lathe(GREY, [(0.55, 0), (0.55, 0.5), (0.42, 0.62), (0, 0.62)], 8, a0=22.5, a1=382.5)
    m.lathe("metal:e4e6e4", [(0.2, 0.6), (0.17, 1.4), (0.09, 10.4), (0, 10.4)], 10)
    m.lathe(GOLD, [(0.2, 1.3), (0.24, 1.36), (0.24, 1.5), (0.18, 1.56)], 10)
    m.lathe(GOLD, [(0.1, 10.0), (0.2, 10.1), (0.2, 10.25), (0.1, 10.4), (0.05, 10.9), (0, 11.0)], 10)
    m.lathe("metal:e4e6e4", [(0.82, 10.2), (0.9, 10.2), (0.9, 10.3), (0.82, 10.3), (0.82, 10.2)], 20)
    for k in range(8):
        a = math.radians(k * 45)
        c, s = math.cos(a), math.sin(a)
        if k % 2 == 0:
            m.sweep("metal:e4e6e4", [(0.1 * c, 0.1 * s, 10.25), (0.85 * c, 0.85 * s, 10.25)], 0.03, 5)
        with m.at(0.95 * c, 0.95 * s, 10.18, rz=k * 45 + 90):
            m.cbox("metal:c9cdd0", 0, 0, 0, 0.42, 0.24, 0.2, b=0.02, rx=-25)
            m.cbox("lamp:fff4dc", 0, -0.02, -0.11, 0.34, 0.18, 0.03, rx=-25)


# ------------------------------------------------------------------ the clock tower and the hotels at its foot
STONE, TRIM = "plaster:e9dcc0", "plaster:f6eedb"


@model("hotel_shop", ao=1.8)
def hotel_shop(m):
    """6 m of a hotel's street front, 7.4 m high, its face at y = 0: a shop window and door under a striped awning, two arched
    windows over a string course."""
    w = 3.0
    front(m, w)
    room = "shop:@room=f3ead6"  # a glass bay 0.45 m deep; the game puts the shop's goods in it (world/shop-room.js)
    m.box(room, -2.45, -0.04, 0.55, 0.9, -0.02, 3.1)
    m.box("shop:e8dcc4", -2.45, -0.45, 0.55, 0.9, -0.02, 0.58)
    m.box("lamp:fff1d0", -2.3, -0.4, 3.05, 0.75, -0.3, 3.08)
    m.box("glass:c4d6d8", -2.45, -0.452, 0.58, 0.9, -0.448, 3.05)
    for x in (-2.45, 0.9):
        m.box("glass:c4d6d8", x - 0.002, -0.45, 0.58, x + 0.002, -0.04, 3.05)
    m.box("marble:8f8a7e", -2.52, -0.5, 0, 0.97, 0, 0.55, b=0.02)
    for x in (-2.45, -0.8, 0.9):
        m.box("metal:8a7345", x - 0.03, -0.48, 0.55, x + 0.03, -0.42, 3.1)
    m.box(DARK, 1.15, -0.05, 0.05, 2.45, 0, 2.75)
    for x in (1.15, 1.8, 2.45):
        m.box("metal:8a7345", x - 0.05, -0.12, 0, x + 0.05, 0, 2.75)
    m.box("metal:8a7345", -2.5, -0.5, 3.08, 0.95, 0, 3.17)
    m.box("metal:8a7345", 0.95, -0.12, 3.05, 2.5, 0, 3.15)
    m.box("paint:@sign=1f5f4a", -2.5, -0.16, 3.2, 2.5, 0, 3.75, b=0.02)
    for i in range(10):
        x0 = -2.6 + i * 0.52
        m.quad("paint:@awning=b5482f" if i % 2 else "paint:f4ecd8", (x0, -1.5, 2.75), (x0 + 0.52, -1.5, 2.75), (x0 + 0.52, -0.12, 3.25), (x0, -0.12, 3.25), both=True)
        m.quad("paint:@awning=b5482f" if i % 2 else "paint:f4ecd8", (x0, -1.5, 2.5), (x0 + 0.52, -1.5, 2.5), (x0 + 0.52, -1.5, 2.75), (x0, -1.5, 2.75), both=True)


@model("hotel_lobby", ao=1.8)
def hotel_lobby(m):
    """6 m of a hotel's street front with its entrance: glass doors under a tall arch, a canopy with lamps, planters."""
    w = 3.0
    front(m, w, windows=False)
    o = arch_outline(-1.9, 1.9, 0, 3.4, "pointed", 9, rise=2.3)
    moulding(m, TRIM, 1.9, 0.34, 3.4, -0.26, 0.0, 2.3 / 1.9)
    for s in (-1, 1):
        m.box(TRIM, s * 2.07 - 0.17, -0.26, 0, s * 2.07 + 0.17, 0, 3.42, b=0.015)
    m.prism(DARK, o, -0.05, 0.0)
    for x in (-1.0, 0, 1.0):
        m.box("metal:b08a45", x - 0.04, -0.1, 0, x + 0.04, 0, 3.4)
    for z in (2.6, 3.4):
        m.box("metal:b08a45", -1.9, -0.12, z, 1.9, 0, z + 0.09)
    m.box("metal:b08a45", -2.5, -1.9, 3.0, 2.5, -0.1, 3.22, b=0.03)
    m.box("lamp:fff1d0", -1.8, -1.5, 2.98, 1.8, -0.5, 3.0)
    for s in (-1, 1):
        m.box("marble:8f8a7e", s * 2.55 - 0.36, -0.95, 0, s * 2.55 + 0.36, -0.25, 0.6, b=0.03)
        m.ball("hedge:ffffff", s * 2.55, -0.6, 0.98, 0.46, 10, 7)


def front(m, w, windows=True):
    """The stone frame shared by the hotel fronts."""
    m.box(STONE, -w, -0.02, 0, w, 0.25, 7.2)
    for s in (-1, 1):
        m.box(TRIM, s * w - 0.3, -0.28, 0, s * w + 0.3, 0, 7.0, b=0.02)
        m.box("marble:b8ab90", s * w - 0.36, -0.36, 0, s * w + 0.36, 0, 0.7, b=0.02)
    for z0, z1, o in (((3.95, 4.2, 0.34),) if windows else ()) + ((6.7, 6.9, 0.32), (6.9, 7.2, 0.55)):
        m.box(TRIM, -w, -o, z0, w, 0, z1, b=0.015)
    for x in ((-1.45, 0, 1.45) if windows else ()):
        o = arch_outline(x - 0.45, x + 0.45, 4.5, 5.75, "round", 6)
        m.prism(TRIM, arch_outline(x - 0.62, x + 0.62, 4.4, 5.75, "round", 6), -0.14, 0, holes=[o])
        m.prism(DARK, o, -0.05, -0.01)
        m.box(TRIM, x - 0.03, -0.09, 4.5, x + 0.03, 0, 6.1)


@model("clock_crown", ground=False, ao=6, ao_gain=0.55)
def clock_crown(m):
    """The top of the clock tower from its shaft up, 28 m square and 62 m high: a clock house with four faces (the game draws the
    dials), corner towers with gold caps, a stepped lantern, a tall gold spire that carries a crescent."""
    g, r = "gold:d9a441", 13.2
    m.box(STONE, -r, -r, 0, r, r, 22, b=0.1)
    m.box(TRIM, -r - 1.2, -r - 1.2, -1.2, r + 1.2, r + 1.2, 0.3, b=0.1)
    m.box(g, -r - 0.9, -r - 0.9, 0.3, r + 0.9, r + 0.9, 0.8)
    m.box(TRIM, -r - 0.9, -r - 0.9, 20.8, r + 0.9, r + 0.9, 22.2, b=0.1)
    m.box(g, -r - 1.1, -r - 1.1, 22.2, r + 1.1, r + 1.1, 22.8)
    for k in range(4):
        with m.at(rz=k * 90):
            pts = [(9.4 * math.cos(math.radians(a)), 10.8 + 9.4 * math.sin(math.radians(a))) for a in range(0, 360, 10)]
            hole = [(8.6 * math.cos(math.radians(a)), 10.8 + 8.6 * math.sin(math.radians(a))) for a in range(0, 360, 10)]
            m.prism(g, pts, -r - 0.7, -r + 0.2, holes=[hole])
            m.box("paint:1f6a4c", -9.6, -r - 0.12, 1.2, 9.6, -r + 0.1, 20.4)
            for sx in (-1, 1):
                for z in (2.6, 19.0):
                    star(m, sx * 8.6, -r - 0.13, z, 1.0, g)
            m.box(TRIM, r - 2.6, -r - 1.3, 0.3, r + 1.3, -r + 2.6, 25.5, b=0.08)  # a corner tower
            m.box(g, r - 2.8, -r - 1.5, 25.5, r + 1.5, -r + 2.8, 26.0)
            for z in (4, 11, 18):
                o = arch_outline(r - 1.45, r + 0.15, z, z + 3.4, "pointed", 5)
                m.prism(DARK, o, -r - 1.36, -r - 1.2)
            m.lathe(TRIM, [(1.9, 25.6), (1.8, 28.0), (2.0, 28.3)], 8, a0=22.5, a1=382.5, cx=r - 0.65, cy=-r + 0.65)
            m.lathe(g, [(2.0, 28.3), (2.2, 29.2), (1.8, 30.6), (0.9, 31.8), (0.25, 32.8), (0.1, 34.5), (0, 34.5)], 12, cx=r - 0.65, cy=-r + 0.65)
            for i in range(7):
                x = -8.4 + i * 2.8
                m.prism(TRIM, [(x - 1.0, 22.8), (x + 1.0, 22.8), (x + 1.0, 23.8), (x, 25.2), (x - 1.0, 23.8)], -r - 0.8, -r - 0.3)
    a = dict(a0=22.5, a1=382.5)
    m.lathe(STONE, [(10.4, 22.2), (10.2, 28.5), (10.8, 28.9), (10.8, 29.6), (7.3, 30.85)], 8, **a)
    for k in range(8):
        with m.at(rz=k * 45):
            for x in (-2.1, 2.1):
                o = arch_outline(x - 1.1, x + 1.1, 23.6, 26.2, "pointed", 5)
                m.prism(DARK, o, -9.75, -9.45)
    m.lathe(g, [(10.85, 28.95), (10.95, 29.1), (10.95, 29.4), (10.85, 29.55)], 8, **a)
    m.lathe(STONE, [(7.4, 30.0), (7.1, 35.0), (7.5, 35.4), (7.5, 36.0), (5.2, 36.4)], 8, **a)
    for k in range(8):
        with m.at(rz=k * 45):
            m.prism(DARK, arch_outline(-1.2, 1.2, 30.9, 33.2, "pointed", 5), -6.95, -6.55)
    m.lathe(g, [(5.6, 36.2), (5.9, 37.4), (5.2, 39.2), (3.6, 41.2), (2.2, 42.6), (1.5, 44.5), (1.9, 45.2), (1.9, 45.8), (1.3, 46.4), (0.62, 54.2), (0.9, 54.7), (0.5, 55.3), (0.3, 57.0), (0, 57.0)], 16)
    crescent(m, 0, 0, 59.6, 2.6, g)
