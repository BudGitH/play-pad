"""What makes a shop's room feel lived in (PLAY-033): hanging lamps, tables heaped with goods, dress forms, chests of small
drawers, a library ladder, a ceiling fan, cloth hung on the wall, and the baskets, boxes and pots on top of the shelves.
The same material and colours as shops_set.py. Lamps hang from z = 0 (the ceiling), everything else stands on z = 0.
Reference page: reference/reference.md, "Shop interiors"."""
import math

from envkit import TAU, model
from shops_set import (BATIK, BRIGHT, CREAM, DARK, EARTH, GOLD, GRAIN, GRAIN2, STEEL, WOOD2, bottles, boxes, bun, c, carton,
                       cloths, frame, jars, loaf, pic, pick, pot, shoe, skirt, teddy, tray)

BULB = "lamp:ffe0a8"
WEAVE = pic("c79a5c", "weave")


# ---------------------------------------------------------------------------------------------- lamps, from the ceiling down
def cord(m, x, y, ln):
    """The rose on the ceiling and the flex."""
    m.lathe(DARK, [(0, -0.03), (0.035, -0.03), (0.045, 0)], 8, cx=x, cy=y)
    m.cyl(DARK, x, y, -ln, 0.006, ln - 0.02, seg=5)


@model("lamp_rattan", ground=False, ao=0.2)
def lamp_rattan(m):
    """A woven dome, 0.52 m across, a warm bulb in it."""
    cord(m, 0, 0, 0.52)
    ring = [(0.05, -0.5), (0.14, -0.53), (0.22, -0.62), (0.26, -0.76)]
    for i in range(14):
        a, b = i * TAU / 14, (i + 1) * TAU / 14
        for (r0, z0), (r1, z1) in zip(ring, ring[1:]):
            p = [(r1 * math.cos(a), r1 * math.sin(a), z1), (r1 * math.cos(b), r1 * math.sin(b), z1), (r0 * math.cos(b), r0 * math.sin(b), z0), (r0 * math.cos(a), r0 * math.sin(a), z0)]
            u = (i % 4) / 4
            m.quad(WEAVE, *p, uv=((u, 0), (u + 0.25, 0), (u + 0.25, 0.4), (u, 0.4)))
            m.quad(pic("f0c98a", "weave"), *p[::-1], uv=((u, 0.4), (u + 0.25, 0.4), (u + 0.25, 0), (u, 0)))
    m.lathe(WOOD2, [(0.255, -0.765), (0.268, -0.765), (0.268, -0.745), (0.255, -0.745), (0.255, -0.765)], 14)
    m.ball(BULB, 0, 0, -0.68, 0.06, 10, 7)


@model("lamp_globe", ground=False, ao=0.2)
def lamp_globe(m):
    """An opal globe on a brass rod."""
    m.lathe(GOLD, [(0, -0.04), (0.05, -0.04), (0.06, 0)], 10)
    m.cyl(GOLD, 0, 0, -0.44, 0.009, 0.42, seg=6)
    m.lathe(GOLD, [(0.012, -0.4), (0.05, -0.44), (0.075, -0.5), (0.06, -0.505), (0, -0.5)], 12)
    m.ball(BULB, 0, 0, -0.62, 0.14, 14, 10)


@model("lamp_enamel", ground=False, ao=0.2)
def lamp_enamel(m):
    """An enamelled shade, green outside, white inside, 0.4 m across."""
    cord(m, 0, 0, 0.5)
    m.lathe(c("@shade=2f5f50"), [(0.03, -0.47), (0.045, -0.52), (0.09, -0.57), (0.2, -0.64), (0.205, -0.66)], 16)
    m.lathe(CREAM, [(0.205, -0.66), (0.195, -0.645), (0.09, -0.585), (0.03, -0.55)], 16)
    m.ball(BULB, 0, 0, -0.62, 0.045, 9, 6)


@model("lamp_brass", ground=False, ao=0.2)
def lamp_brass(m):
    """A pierced brass lantern on a chain: glowing panes between brass ribs, a pointed foot."""
    m.lathe(GOLD, [(0, -0.03), (0.04, -0.03), (0.05, 0)], 8)
    m.cyl(GOLD, 0, 0, -0.4, 0.007, 0.38, seg=5)
    prof = [(0.03, -0.38), (0.1, -0.46), (0.15, -0.58), (0.13, -0.7), (0.05, -0.79), (0, -0.84)]
    m.lathe(BULB, [(r * 0.93, z) for r, z in prof[::-1]], 8)
    for i in range(8):
        a = i * TAU / 8
        m.sweep(GOLD, [((r + 0.003) * math.cos(a), (r + 0.003) * math.sin(a), z) for r, z in prof[:-1]], 0.008, 4)
    for r, z in ((0.105, -0.46), (0.155, -0.58), (0.135, -0.7)):
        m.lathe(GOLD, [(r - 0.004, z - 0.01), (r + 0.004, z - 0.01), (r + 0.004, z + 0.01), (r - 0.004, z + 0.01), (r - 0.004, z - 0.01)], 8)
    m.lathe(GOLD, [(0, -0.92), (0.012, -0.88), (0.05, -0.8), (0.055, -0.785)], 8)


@model("bulb_string", ground=False, ao=0.1)
def bulb_string(m):
    """Five bare bulbs on a sagging wire, 2.4 m wide, as over the date sellers' heaps."""
    p = [(-1.2 + 0.3 * i, 0, -0.02 - 0.16 * (1 - ((i - 4) / 4) ** 2)) for i in range(9)]
    m.sweep(DARK, p, 0.006, 4)
    for i in (0, 2, 4, 6, 8):
        x, _, z = p[i]
        x *= 0.96
        m.cyl(DARK, x, 0, z - 0.09, 0.016, 0.09, seg=6)
        m.ball(BULB, x, 0, z - 0.13, 0.045, 9, 7, 1.15)


@model("fan_ceiling", ground=False, ao=0.3)
def fan_ceiling(m):
    """A three-bladed ceiling fan on its rod, 1.3 m across."""
    m.lathe(CREAM, [(0, -0.06), (0.04, -0.06), (0.07, 0)], 10)
    m.cyl(CREAM, 0, 0, -0.34, 0.014, 0.3, seg=7)
    m.lathe(CREAM, [(0, -0.46), (0.07, -0.45), (0.12, -0.4), (0.12, -0.36), (0.06, -0.32), (0, -0.32)], 14)
    for i in range(3):
        with m.at(0, 0, -0.41, rz=i * 120 + 20):
            m.box(STEEL, 0.09, -0.02, -0.006, 0.2, 0.02, 0.006)
            with m.at(0.18, 0, 0, rx=9):
                m.tbox(GRAIN2, 0, -0.07, -0.006, 0.48, 0.07, 0.006)


# ---------------------------------------------------------------------------------------------- on top of the shelves (z = 0 is their top)
@model("top_baskets", ao=0.4, wall=True)
def top_baskets(m):
    """Two wicker baskets with cloth in them, a hat box."""
    for x, w, h in ((-0.3, 0.17, 0.24), (0.08, 0.15, 0.2)):
        for i in range(10):
            a, b = i * TAU / 10, (i + 1) * TAU / 10
            p = [(x + r * math.cos(t), -0.18 + r * math.sin(t) * 0.8, z) for r, z, t in ((w * 0.8, 0, a), (w * 0.8, 0, b), (w, h, b), (w, h, a))]
            m.quad(WEAVE, *p, uv=((0, 0), (0.25, 0), (0.25, 0.6), (0, 0.6)))
        m.ball(pick(BATIK, int(h * 100)), x, -0.18, h - 0.02, w * 0.92, 9, 5, 0.5)
    m.cyl(c("e0cda8"), 0.36, -0.18, 0, 0.13, 0.16, seg=14)
    m.cyl(c("8a3048"), 0.36, -0.18, 0.13, 0.135, 0.045, seg=14)


@model("top_boxes", ao=0.4, wall=True)
def top_boxes(m):
    """Cartons kept up high, no two stacks alike."""
    for x, w, h, k in ((-0.34, 0.26, 0.22, 0), (-0.06, 0.24, 0.16, 2), (0.27, 0.32, 0.2, 4)):
        carton(m, x, -0.32, 0, w, 0.27, h, k, "c9a87a")
    carton(m, -0.08, -0.3, 0.16, 0.2, 0.22, 0.13, 3, "b5a48a")
    carton(m, 0.3, -0.3, 0.2, 0.22, 0.24, 0.14, 1, "c9a87a")


@model("top_cloth", ao=0.4, wall=True)
def top_cloth(m):
    """Rolls of cloth and a pile of folded lengths."""
    for i in range(3):
        m.cyl(pick(BATIK, i + 2), -0.46, -0.08 - 0.11 * i, 0.055, 0.055, 0.5, seg=9, axis="x")
    m.cyl(pick(BATIK, 6), -0.44, -0.135, 0.15, 0.055, 0.46, seg=9, axis="x")
    cloths(m, 0.12, 0.44, -0.32, -0.04, 0, 5, 3)


@model("top_pots", ao=0.4, wall=True)
def top_pots(m):
    """Big jars and a tray stood on edge."""
    pot(m, -0.34, -0.18, 0, 1.35, c("7a4028"), 1)
    pot(m, -0.05, -0.18, 0, 1.3, c("2f6a66"), 0)
    pot(m, 0.17, -0.16, 0, 0.9, c("c98f4a"), 1)
    with m.at(0.36, -0.07, 0.15, rx=78):
        m.lathe(GOLD, [(0, 0), (0.13, 0), (0.15, 0.012), (0.14, 0.014), (0, 0.006)], 16)


# ---------------------------------------------------------------------------------------------- tables in the middle of the room
def table(m, w=1.0, d=0.62, h=0.74, cloth=None):
    """A sturdy table, its middle on the origin; with a cloth over it down to the floor, or on turned legs with a shelf."""
    if cloth is None:
        m.tbox(GRAIN, -w / 2, -d / 2, h - 0.05, w / 2, d / 2, h, sx=1.0, sy=0.4)
        m.tbox(GRAIN2, -w / 2 + 0.05, -d / 2 + 0.05, h - 0.15, w / 2 - 0.05, d / 2 - 0.05, h - 0.05, skip="+z -z")
        m.tbox(GRAIN2, -w / 2 + 0.06, -d / 2 + 0.06, 0.16, w / 2 - 0.06, d / 2 - 0.06, 0.19, sy=0.5)
        for x in (-1, 1):
            for y in (-1, 1):
                m.lathe(WOOD2, [(0.03, 0), (0.035, 0.1), (0.024, 0.2), (0.034, 0.42), (0.026, h - 0.15)], 7, cx=x * (w / 2 - 0.09), cy=y * (d / 2 - 0.09))
        return
    mat = pic("ffffff", f"batik|{cloth}")
    m.tbox(mat, -w / 2, -d / 2, h - 0.012, w / 2, d / 2, h, sx=1.0, sy=1.0, skip="-z -x +x -y +y")
    n = 9
    for s in range(4):  # the four falls, in soft folds
        along, off = (w, d / 2) if s % 2 == 0 else (d, w / 2)
        k = n if s % 2 == 0 else 6
        with m.at(rz=s * 90):
            for i in range(k):
                a, b = -along / 2 + along * i / k, -along / 2 + along * (i + 1) / k
                fa, fb = 0.035 * (i % 2), 0.035 * ((i + 1) % 2)
                if i == 0:
                    fa = 0.02
                if i == k - 1:
                    fb = 0.02
                m.quad(mat, (a, -off - fa, 0.01), (b, -off - fb, 0.01), (b, -off, h), (a, -off, h), uv=((i / k, 0), ((i + 1) / k, 0), ((i + 1) / k, 0.74), (i / k, 0.74)))


@model("table_cloth", ao=0.5)
def table_cloth(m):
    """Batik folded in steps, a stand with scarves."""
    table(m)
    for i, (x, n) in enumerate(((-0.33, 5), (0.0, 7), (0.33, 4))):
        cloths(m, x - 0.15, x + 0.15, -0.27, -0.02, 0.74, n, i * 2 + 1)
        cloths(m, x - 0.15, x + 0.15, 0.02, 0.27, 0.74, n - 1, i * 2 + 4)
    for i in range(3):
        cloths(m, -0.38 + i * 0.27, -0.14 + i * 0.27, -0.2, 0.2, 0.19, 3, i + 7)


@model("table_books", ao=0.5)
def table_books(m):
    """Books in piles, one lying open."""
    table(m)
    for i in range(9):
        x, y = -0.38 + (i % 5) * 0.185, (-0.17 if i < 5 else 0.12) + 0.02 * (i % 2)
        for k in range(3 + (i * 5) % 5):
            m.cbox(pick(BRIGHT + ("8a5a2a", "e0d0a8", "3a3f3a"), i * 7 + k * 3 + i // 4), x, y, 0.76 + k * 0.038, 0.155, 0.215, 0.034, rz=((i + k * 3) % 5 - 2) * 5)
            m.cbox(CREAM, x + 0.004, y, 0.76 + k * 0.038, 0.15, 0.219, 0.024, rz=((i + k * 3) % 5 - 2) * 5)
    for s in (-1, 1):
        with m.at(0.36, 0.12, 0.75, ry=s * 7):
            m.box(CREAM, min(0, s * 0.13), -0.1, 0, max(0, s * 0.13), 0.1, 0.016)
    for i in range(4):
        m.cbox(pick(BRIGHT, i), -0.3 + i * 0.2, 0, 0.27, 0.16, 0.24, 0.16)


@model("table_bread", ao=0.5)
def table_bread(m):
    """Baskets of buns and loaves on a cloth, a tiered stand of cakes."""
    table(m, cloth=4)
    tray(m, -0.48, -0.28, -0.05, 0.02, 0.74, 0.08)
    tray(m, -0.48, 0.04, -0.05, 0.29, 0.74, 0.08)
    for k in range(6):
        bun(m, -0.4 + (k % 3) * 0.135, -0.2 + 0.135 * (k // 3), 0.77, 0.07, pick(("b9763a", "a5622a", "cf9550"), k))
    for k in range(3):
        loaf(m, -0.4 + k * 0.14, 0.165, 0.76, 0.12, 0.2, 0.14, pick(("b9763a", "a5622a", "cf9550"), k))
    for z, r, n in ((0.76, 0.19, 9), (0.92, 0.14, 6), (1.07, 0.09, 4)):
        m.cyl(CREAM, 0.24, 0, z, r, 0.012, seg=16)
        for k in range(n):
            a = k * TAU / n
            x, y = 0.24 + (r - 0.04) * math.cos(a), (r - 0.04) * math.sin(a)
            m.cyl(pick(("e8b9c0", "6a3f24", "f4e6c8"), k), x, y, z + 0.012, 0.03, 0.045, seg=7)
            m.ball(c("a9323a"), x, y, z + 0.062, 0.012, 5, 3)
    m.cyl(GOLD, 0.24, 0, 0.74, 0.008, 0.42, seg=6)


@model("table_scent", ao=0.5)
def table_scent(m):
    """Attar on a stepped stand: large flasks round a burner, small flacons in front, boxes tied with gold."""
    table(m, cloth=5)
    m.tbox(GRAIN2, -0.4, 0.0, 0.74, 0.4, 0.26, 0.86)
    with m.at(0, 0.0, 0):
        bottles(m, -0.4, 0.4, 0.74, 3, 1.15)
    with m.at(0, 0.32, 0):
        bottles(m, -0.42, -0.1, 0.86, 1, 1.9)
        bottles(m, 0.12, 0.42, 0.86, 5, 1.9)
    m.lathe(GOLD, [(0, 0.86), (0.07, 0.86), (0.03, 0.9), (0.03, 0.95), (0.08, 1.0), (0.075, 1.05), (0.03, 1.1), (0.012, 1.15), (0, 1.17)], 10, cy=0.13)


@model("table_shoes", ao=0.5)
def table_shoes(m):
    """Shoes on a two-stepped stand, a stool to try them on underneath."""
    table(m)
    m.tbox(GRAIN2, -0.45, 0.02, 0.74, 0.45, 0.29, 0.88)
    cols = ("8a4a2a", "2f3338", "b5653a", "a93a30", "33588a", "d0983a")
    for k in range(4):
        for s in (-1, 1):
            shoe(m, -0.34 + k * 0.226 + s * 0.05, -0.16, 0.74, pick(cols, k), strap=k % 2 == 0)
            shoe(m, -0.34 + k * 0.226 + s * 0.05, 0.16, 0.88, pick(cols, k + 5), strap=k % 2 == 1)
    for i in range(3):
        carton(m, -0.26 + i * 0.26, -0.2, 0.19, 0.24, 0.3, 0.13, i * 2, "c9a87a")
        carton(m, -0.24 + i * 0.26, -0.2, 0.32, 0.22, 0.3, 0.12, i + 3, "b5a48a")


@model("bench_lamps", ao=0.4)
def bench_lamps(m):
    """A lantern seller's bench, 1.2 m wide, against the wall behind it like the date bins: two steps of lit brass lamps."""
    m.tbox(GRAIN2, -0.6, -0.7, 0, 0.6, -0.02, 0.6, skip="-y -z")
    skirt(m, 1.2, -0.715, 0.6, 9)
    m.tbox(GRAIN2, -0.6, -0.36, 0.6, 0.6, 0, 0.8)
    for i in range(7):
        back = i > 3
        x, y, z = (-0.4 + (i - 4) * 0.4, -0.18, 0.8) if back else (-0.45 + i * 0.3, -0.54, 0.6)
        s, n = 1.25 if back else 0.95, 4 if i % 2 else 8
        prof = [(0.05 * s, 0.02), (0.085 * s, 0.07 * s), (0.075 * s, 0.17 * s), (0.03 * s, 0.24 * s)]
        m.lathe(BULB if i % 3 else "lamp:ff9a5a", [(r * 0.92, z + h) for r, h in prof], n, cx=x, cy=y)
        for k in range(n):
            a = k * TAU / n
            m.sweep(GOLD, [(x + r * math.cos(a), y + r * math.sin(a), z + h) for r, h in prof], 0.006, 4)
        m.lathe(GOLD, [(0.07 * s, z), (0.055 * s, z + 0.02), (0, z + 0.02)], 10, cx=x, cy=y)
        m.lathe(GOLD, [(0.04 * s, z + 0.23 * s), (0.02 * s, z + 0.28 * s), (0.006, z + 0.31 * s), (0, z + 0.33 * s)], 8, cx=x, cy=y)


@model("table_toys", ao=0.5)
def table_toys(m):
    """A toy castle of blocks, teddies, balls and spinning tops on a bright cloth."""
    table(m, cloth=7)
    teddy(m, -0.36, 0.05, 0.74, c("b5803f"))
    teddy(m, -0.2, 0.16, 0.74, c("e0d0a8"))
    for i, (x, z, h) in enumerate(((0.08, 0, 0.14), (0.24, 0, 0.14), (0.4, 0, 0.14), (0.08, 0.14, 0.12), (0.4, 0.14, 0.12), (0.24, 0.14, 0.05))):
        m.box(pick(BRIGHT, i), x - 0.06, 0.02, 0.74 + z, x + 0.06, 0.14, 0.74 + z + h)
    for x in (0.08, 0.4):
        m.lathe(pick(BRIGHT, 3), [(0.075, 1.0), (0, 1.13)], 8, cx=x, cy=0.08)
    for i in range(4):
        m.ball(pick(BRIGHT, i * 2 + 1), -0.36 + i * 0.22, -0.2, 0.8, 0.06, 10, 7)


@model("table_gifts", ao=0.5)
def table_gifts(m):
    """Boxes and jars built up on a cloth, for the shops that sell a bit of everything."""
    table(m, cloth=3)
    with m.at(0, 0.02, 0):
        boxes(m, -0.45, 0.45, 0.74, 0.3, 2, w=0.15)
    with m.at(0, 0.32, 0):
        jars(m, -0.45, 0.45, 0.74, 0.34, 1, ("c9722a", "8a2f1f", "d9a42b", "5a7a3a"), r=0.06)


# ---------------------------------------------------------------------------------------------- walls and corners
@model("dress_forms", ao=0.5)
def dress_forms(m):
    """Two dress forms on turned stands, no heads: two long baju in batik; 1.1 m wide."""
    for x, mat, sleeve in ((-0.28, pic("ffffff", "batik|2"), "7a2c3c"), (0.28, pic("ffffff", "batik|9"), "24506a")):
        prof = [(0.215, 0.24, 0), (0.2, 0.55, 0.2), (0.165, 0.86, 0.42), (0.15, 0.98, 0.5), (0.17, 1.14, 0.62), (0.185, 1.24, 0.7), (0.15, 1.31, 0.75), (0.055, 1.35, 0.8), (0.045, 1.4, 0.84)]
        n = 14
        for (r0, z0, v0), (r1, z1, v1) in zip(prof, prof[1:]):
            for i in range(n):
                a, b = i * TAU / n, (i + 1) * TAU / n
                w = 0.012 * (z0 < 0.6)
                q = lambda r, t, z, k: (x + (r + w * (k % 2)) * math.cos(t), -0.25 + (r + w * (k % 2)) * 0.68 * math.sin(t), z)  # noqa: E731,B023
                m.quad(mat, q(r0, a, z0, i), q(r0, b, z0, i + 1), q(r1, b, z1, i + 1), q(r1, a, z1, i), uv=((i / n, v0), ((i + 1) / n, v0), ((i + 1) / n, v1), (i / n, v1)))
        m.lathe(GOLD, [(0.046, 1.395), (0.046, 1.41), (0, 1.43)], 8, cx=x, cy=-0.25)
        m.cyl(WOOD2, x, -0.25, 0.04, 0.022, 0.3, seg=7)
        m.lathe(WOOD2, [(0.17, 0), (0.16, 0.03), (0.03, 0.06), (0, 0.06)], 12, cx=x, cy=-0.25)
        for s in (-1, 1):  # the sleeves
            m.sweep(c(sleeve), [(x + s * 0.16, -0.25, 1.27), (x + s * 0.23, -0.26, 1.08), (x + s * 0.25, -0.29, 0.84)], prof=[(-0.05, -0.05), (0.05, -0.05), (0.05, 0.05), (-0.05, 0.05)])


@model("drawers", wall=True, ao=0.4)
def drawers(m):
    """An apothecary's chest: thirty little drawers with brass knobs, jars on two boards over it; the shelves' height."""
    rows = frame(m, rows=6, tags=False)
    for j in range(6):
        for i in range(5):
            x, z = -0.376 + i * 0.188, 0.2 + j * 0.2
            m.tbox(GRAIN, x - 0.09, -0.36, z - 0.094, x + 0.09, -0.33, z + 0.094, sx=0.5, sy=0.3, skip="+y", turn=(i * 0.3 + j * 0.17))
            m.box(CREAM, x - 0.035, -0.363, z + 0.02, x + 0.035, -0.36, z + 0.055)
            m.ball(GOLD, x, -0.372, z - 0.03, 0.014, 6, 4)
    for i, (z, h) in enumerate(rows):
        if i == 3:
            jars(m, -0.46, 0.46, z + 0.03, h - 0.03, 2, ("c9722a", "7a4028", "d9a42b", "5a7a3a", "e0c080"), r=0.06)
        elif i > 3:
            jars(m, -0.46, 0.46, z, h, i, ("8a2f1f", "d9a42b", "4f6f4a", "c98f5a", "e0c080"), r=0.075)


@model("wall_batik", wall=True, ground=False, ao=0.3)
def wall_batik(m):
    """Three lengths of batik hung from a carved rail, 1.7 m wide, 1.5 m long (z = 0 is their hem)."""
    m.tbox(GRAIN2, -0.9, -0.06, 1.52, 0.9, 0, 1.58, skip="+y")
    for i in range(3):
        x = -0.58 + i * 0.58
        mat = pic("ffffff", f"batik|{(0, 13, 6)[i]}")
        for k in range(4):
            a, b = x - 0.25 + 0.125 * k, x - 0.125 + 0.125 * k
            for j in range(2):
                m.quad(mat, (a, -0.02 - 0.02 * (k % 2), 0.76 * j), (b, -0.02 - 0.02 * ((k + 1) % 2), 0.76 * j), (b, -0.03, 0.76 * (j + 1)), (a, -0.03, 0.76 * (j + 1)),
                       uv=((k / 4, 0), ((k + 1) / 4, 0), ((k + 1) / 4, 1), (k / 4, 1)))


@model("ladder", ao=0.3)
def ladder(m):
    """A bookseller's ladder leaning on the shelves: its feet 0.75 m from the wall, its top on the shelf's edge, 2.5 m up."""
    for s in (-1, 1):
        m.sweep(WOOD2, [(s * 0.2, -0.75, 0), (s * 0.17, -0.42, 2.5)], prof=[(-0.02, -0.035), (0.02, -0.035), (0.02, 0.035), (-0.02, 0.035)])
    for i in range(8):
        t = 0.1 + i * 0.115
        m.cyl(WOOD2, -0.19, -0.75 + 0.33 * t, 2.5 * t, 0.014, 0.38, seg=6, axis="x")


@model("counter_bits", ao=0.3)
def counter_bits(m):
    """A vase of flowers and a bowl of sweets for a counter's end, 0.3 m wide."""
    pot(m, 0, 0, 0, 0.75, c("2f6a66"), 1)
    for i in range(7):
        a = i * 2.4
        x, y, z = 0.09 * math.cos(a), 0.09 * math.sin(a), 0.33 + 0.03 * (i % 3)
        m.sweep(c("4f7f4a"), [(0, 0, 0.18), (x, y, z)], 0.005, 3)
        m.ball(pick(("c9607a", "e8b04a", "f0e2c8"), i), x, y, z, 0.032, 7, 5)
    pot(m, 0.2, 0.02, 0, 0.7, pick(EARTH, 1), 2)


@model("wall_goods", wall=True, ground=False, ao=0.3)
def wall_goods(m):
    """Small things on a peg rail for a narrow side wall, 1.2 m wide, 1.3 m high (z = 0 is the lowest hem): woven bags, strings
    of beads, sashes, little brass pans."""
    m.tbox(GRAIN2, -0.6, -0.045, 1.22, 0.6, 0, 1.28, skip="+y")
    for i in range(7):
        x = -0.51 + i * 0.17
        m.cyl(WOOD2, x, -0.09, 1.25, 0.01, 0.06, seg=5, axis="y")
        kind = i % 3
        if kind == 0:
            m.sweep(WOOD2, [(x - 0.055, -0.075, 0.93), (x, -0.075, 1.24), (x + 0.055, -0.075, 0.93)], 0.006, 4)
            m.tbox(WEAVE, x - 0.08, -0.11, 0.7, x + 0.08, -0.02, 0.94, sx=0.5, sy=0.5, grain="x", skip="+y")
            m.box(pick(BATIK, i), x - 0.082, -0.112, 0.78, x + 0.082, -0.02, 0.83)
        elif kind == 1:
            m.tbox(pic("ffffff", f"batik|{i * 3 % 16}"), x - 0.05, -0.08, 0.2, x + 0.05, -0.05, 1.24, sx=0.4, sy=1.0, grain="x", skip="+y")
        else:
            for k in range(3):
                xx = x - 0.04 + 0.04 * k
                m.sweep(pick(("d9a441", "7a2c3c", "2f6a66", "e0d0a8"), i + k), [(xx, -0.07 - 0.01 * k, 1.24), (xx - 0.018, -0.06, 0.9), (xx, -0.06, 0.62 - 0.05 * k), (xx + 0.018, -0.06, 0.9), (xx + 0.004, -0.07, 1.24)], 0.008, 4)
