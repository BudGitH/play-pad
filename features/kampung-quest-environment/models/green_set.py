"""The town's greenery and its kampung corner: flower beds, heliconia, fern, banana, coconut palm, bougainvillea, a
lotus pond with stepping stones, a pavilion, a stilt house with an attap roof, a well, a chicken coop, exercise
machines. Reference: reference/reference.md (Singapore roadside planting; stilt houses and wells of old kampungs)."""
from envkit import TAU, arc, math, model
from street_set import frond, tri

WOOD, DARKW, ATTAP = "wood:8a5a34", "wood:5a3a22", "wood:a88a58"


def blade(m, mat, x, y, z, a, ln, w, lift=1.1, droop=1.6, n=4):
    """A broad arching leaf from a point, seen from both sides, folded a little along its middle."""
    c, s = math.cos(a), math.sin(a)
    mid, d, h, t = [], 0.0, 0.0, lift
    for i in range(n + 1):
        mid.append((d, h))
        d += math.cos(t) * ln / n
        h += math.sin(t) * ln / n
        t -= droop / n
    prof = [0.12, 0.85, 1.0, 0.72, 0.05] if n == 4 else [math.sin(math.pi * (0.06 + 0.92 * i / n)) for i in range(n + 1)]
    for side in (-1, 1):
        for i in range(n):
            q = [(mid[i][0], 0, mid[i][1]), (mid[i + 1][0], 0, mid[i + 1][1]),
                 (mid[i + 1][0], side * w * prof[i + 1], mid[i + 1][1] + w * 0.25 * prof[i + 1]),
                 (mid[i][0], side * w * prof[i], mid[i][1] + w * 0.25 * prof[i])]
            p = [(x + c * u - s * v, y + s * u + c * v, z + k) for u, v, k in q]
            for t3 in ((p[0], p[1], p[2]), (p[0], p[2], p[3])):
                tri(m, mat, t3)
                tri(m, mat, t3[::-1])


def blossom(m, mat, x, y, z, r):
    """A tiny faceted blossom."""
    with m.shade(0):
        m.ball(mat, x, y, z, r, 4, 2)


@model("bed_ixora", ao=0.6)
def bed_ixora(m):
    """3 m of a roadside flower bed: a kerb, clipped ixora with red and yellow heads."""
    m.box("concrete:cfc9bd", -1.5, -0.55, 0, 1.5, 0.55, 0.14)
    m.box("soil:7a5a3c", -1.42, -0.47, 0.12, 1.42, 0.47, 0.17)
    for i in range(7):
        m.ball("hedge:e4ffd8", -1.2 + i * 0.4, 0.09 * (-1) ** i, 0.36, 0.33, 7, 4, 0.95)
    for i in range(16):
        x = -1.35 + i * 0.18
        blossom(m, ("paint:e8432f", "paint:f0622f", "paint:f2b32f")[(i // 3) % 3], x, -0.28 + (i * 0.37 % 0.56), 0.66 + 0.04 * math.sin(i * 2.1), 0.09)


@model("heliconia", ao=0.8)
def heliconia(m):
    """A clump of heliconia: tall paddle leaves, red and yellow lobster claws."""
    for i in range(9):
        a = i * 2.4
        blade(m, ("leaf:5fae3e", "leaf:4c9636", "leaf:78bf4c")[i % 3], 0.22 * math.cos(a), 0.22 * math.sin(a), 0, a, 1.5 + (i % 3) * 0.3, 0.17, 1.42, 1.0)
    for i in range(3):
        a = 0.6 + i * 2.1
        x, y = 0.35 * math.cos(a), 0.35 * math.sin(a)
        for k in range(4):
            with m.at(x, y, 0.95 + k * 0.13, rz=math.degrees(a) + 180 * (k % 2), ry=48):
                m.cyl("paint:e03a2a" if k < 3 else "paint:f2c53a", 0, 0, 0, 0.045, 0.24, 0.005, 4)


@model("fern_nest", ao=0.6)
def fern_nest(m):
    """A bird's nest fern: a rosette of glossy blades."""
    for i in range(12):
        a = i * 2.4
        blade(m, ("leaf:7cc653", "leaf:62b043", "leaf:92d266")[i % 3], 0, 0, 0.02, a, 0.75 + (i % 3) * 0.14, 0.1, 1.25, 1.5)


@model("banana", ao=0.9)
def banana(m):
    """A banana plant with a bunch of fruit, 3.4 m high."""
    m.lathe("bark:a8b06a", [(0.17, 0), (0.13, 1.0), (0.1, 2.0)], 7)
    for i in range(8):
        blade(m, ("leaf:7cc04a", "leaf:5faa3c")[i % 2], 0, 0, 1.9, i * 2.4, 1.9 - (i % 3) * 0.15, 0.3, 1.25, 1.75, 5)
    m.sweep("leaf:8a9a4a", [(0, 0, 2.0), (0.3, 0.05, 2.1), (0.45, 0.06, 1.75)], 0.03, 5)
    for k in range(3):
        for i in range(6):
            a = i * TAU / 6 + k * 0.5
            with m.at(0.45 + 0.06 * math.cos(a), 0.06 + 0.06 * math.sin(a), 1.68 - k * 0.14, rz=math.degrees(a), ry=60):
                m.cyl("paint:cfd04a" if k < 2 else "paint:e8c93a", 0, 0, 0, 0.032, 0.17, 0.015, 5)


@model("coconut", ao=1.2, ao_gain=0.6)
def coconut(m):
    """A leaning coconut palm, 8 m high, with nuts."""
    path = [(0, 0, 0), (0.25, 0, 1.5), (0.62, 0, 3.2), (0.95, 0, 5.0), (1.1, 0, 6.8)]
    for i, (a, b) in enumerate(zip(path, path[1:])):
        m.sweep("bark:b09a78", [a, b], 0.19 - i * 0.02, 8, caps=False)
    m.lathe("bark:8f7a5a", [(0.36, 0), (0.24, 0.3), (0.17, 0.5)], 8)
    with m.at(1.1, 0, 0):
        for i in range(12):
            frond(m, 6.8, i * 2.4, 0.95 - 0.12 * (i % 5), 2.7, 7, ("leaf:6fb043", "leaf:5a9a38", "leaf:86c052")[i % 3], 0.55)
        for i in range(5):
            m.ball("paint:8fb03c" if i % 2 else "paint:c98f3a", 0.2 * math.cos(i * 1.26), 0.2 * math.sin(i * 1.26), 6.6, 0.14, 7, 5, 1.15)


@model("bougainvillea", ao=0.7)
def bougainvillea(m):
    """A bougainvillea in a big clay pot: magenta bracts over green."""
    m.lathe("paint:b5633c", [(0, 0), (0.3, 0), (0.42, 0.5), (0.47, 0.5), (0.47, 0.58), (0.38, 0.58), (0.36, 0.5), (0, 0.5)], 12)
    for i in range(9):
        a = i * 2.4
        r = 0.18 + 0.3 * (i % 3) / 2
        m.ball(("leaf:5a9a3c", "leaf:6fae4a", "leaf:4d8a36")[i % 3], r * math.cos(a), r * math.sin(a), 0.85 + 0.09 * i, 0.25, 6, 4)
    for i in range(170):
        a, z = i * 2.4, 0.66 + 1.12 * (i / 170) ** 0.85
        r = 0.24 + 0.34 * math.sin(math.pi * min(1, (z - 0.45) / 1.45)) + 0.05 * math.sin(i * 1.7)
        blade(m, ("paint:e84a9c", "paint:f07ab8", "paint:c92f7a", "paint:d93a8a")[i % 4], r * math.cos(a), r * math.sin(a), z, a + 0.6 * math.sin(i * 2.9), 0.15, 0.062, 0.9 * math.sin(i * 1.3), 0.9, 2)


def blob(rx, ry, n, wob=0.09, ph=0.0):
    """An uneven round outline."""
    return [(rx * (1 + wob * math.sin(3 * t + ph)) * math.cos(t), ry * (1 + wob * math.cos(2 * t + ph)) * math.sin(t)) for t in (TAU * i / n for i in range(n))]


@model("lotus_pond", ao=0.8)
def lotus_pond(m):
    """A garden pond 11 x 7 m: a stone rim, still water, lily pads, pink lotus flowers, reeds."""
    out, inn = blob(5.5, 3.5, 26), blob(5.0, 3.05, 26)
    m.prism("concrete:c4bba8", out, 0, 0.24, plane="xy", holes=[inn])
    m.prism("dark:3f7f78", blob(5.02, 3.07, 26), 0.02, 0.1, plane="xy")
    for i in range(26):
        a = i * TAU / 26
        r = 1.02
        x, y = blob(5.3 * r, 3.3 * r, 26)[i]
        with m.shade(0):
            m.ball(("concrete:b8ae9a", "concrete:cfc6b4", "concrete:a39a88")[i % 3], x, y, 0.2, 0.26 + 0.06 * math.sin(i * 2.7), 6, 4, 0.55)
    for i in range(17):
        a, r = i * 2.4, 0.9 + 0.24 * i
        x, y = r * math.cos(a) * 0.95, r * math.sin(a) * 0.58
        q = 0.24 + 0.12 * (i % 3)
        m.cyl(("leaf:6fae4a", "leaf:57963c", "leaf:84bf58")[i % 3], x, y, 0.105, q, 0.02, seg=9)
        if i % 3 == 0:
            for k in range(7):
                blade(m, ("paint:f3a9c8", "paint:fbd3e2")[k % 2], x + 0.1, y, 0.13, k * TAU / 7, 0.24, 0.05, 0.9 + 0.2 * (k % 2), -0.5)
            m.ball("paint:f2c53a", x + 0.1, y, 0.2, 0.045, 6, 4)
    for i in range(12):
        x, y = -4.0 + 0.1 * i, 1.5 + 0.09 * ((i * 5) % 7)
        blade(m, "leaf:7a9a3f", x, y, 0.08, i * 1.3, 1.1 + 0.05 * (i % 4), 0.025, 1.5, 0.5)


@model("pond_bridge", ao=0.7)
def pond_bridge(m):
    """An arched timber footbridge, 8.4 m long, rising 0.5 m, with red-brown rails."""
    n = 14
    top = [(-4.2 + 8.4 * i / n, 0.02 + 0.5 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for s in (-0.72, 0.64):
        m.prism(DARKW, top + [(x, max(0.0, z - 0.2)) for x, z in reversed(top)], s, s + 0.08)
    for i in range(28):
        x = -4.05 + 8.1 * i / 27
        z = 0.02 + 0.5 * math.sin(math.pi * (x + 4.2) / 8.4)
        with m.at(x, 0, z, ry=-math.degrees(math.atan(0.5 * math.pi / 8.4 * math.cos(math.pi * (x + 4.2) / 8.4)))):
            m.box(("wood:b07a48", "wood:a06c3e")[i % 2], -0.135, -0.75, 0, 0.135, 0.75, 0.05)
    for s in (-0.7, 0.7):
        m.sweep("wood:8f3f2a", [(x, s, z + 0.9) for x, z in top[1:-1]], 0.045, 6)
        m.sweep("wood:8f3f2a", [(x, s, z + 0.5) for x, z in top[1:-1]], 0.025, 5)
        for i in range(1, n, 2):
            x, z = top[i]
            m.box("wood:8f3f2a", x - 0.045, s - 0.045, z, x + 0.045, s + 0.045, z + 0.98)


def thatch(m, x0, x1, y, z0, z1, n=5):
    """Two sloping sides of layered attap from the eaves (|y|, z0) up to the ridge z1."""
    for s in (-1, 1):
        for i in range(n):
            a, b = i / n, (i + 1) / n
            ya, za = y * (1 - a), z0 + (z1 - z0) * a
            yb, zb = y * (1 - b), z0 + (z1 - z0) * b
            up = 0.09
            q = [(x0, s * -ya, za + up), (x1, s * -ya, za + up), (x1, s * -yb, zb + 0.02), (x0, s * -yb, zb + 0.02)]
            f = [(x0, s * -ya, za - 0.03), (x1, s * -ya, za - 0.03), (x1, s * -ya, za + up), (x0, s * -ya, za + up)]
            mat = ("wood:b89a64", "wood:a8894f", "wood:c4a873")[i % 3]
            for p in (q, f):
                m.quad(mat, *(p if s > 0 else [p[1], p[0], p[3], p[2]]))
        w = [(x0, 0, z1 - 0.06), (x1, 0, z1 - 0.06), (x1, s * -y, z0 - 0.06), (x0, s * -y, z0 - 0.06)]
        m.quad("wood:7a5f3a", *(w if s > 0 else [w[1], w[0], w[3], w[2]]))
    m.prism("wood:8f7244", arc(0, z1, 0.14, 0, 180, 5), x0 - 0.05, x1 + 0.05, plane="yz")


@model("pondok", ao=1.2)
def pondok(m):
    """A garden pavilion 3.6 m square: a raised timber floor, four posts, benches, a hipped attap roof."""
    m.box("concrete:bdb5a5", -1.9, -1.9, 0, 1.9, 1.9, 0.12)
    m.box("wood:b07a48", -1.75, -1.75, 0.12, 1.75, 1.75, 0.2)
    for x in (-1.6, 1.6):
        for y in (-1.6, 1.6):
            m.box(DARKW, x - 0.08, y - 0.08, 0.2, x + 0.08, y + 0.08, 2.5)
    for a in (90, 180, 270):
        with m.at(rz=a):
            m.box("wood:a8703f", -1.5, -1.62, 0.58, 1.5, -1.2, 0.64)
            m.box("wood:8a5a34", -1.45, -1.6, 0.2, -1.35, -1.25, 0.58)
            m.box("wood:8a5a34", 1.35, -1.6, 0.2, 1.45, -1.25, 0.58)
            for z in (0.85, 1.05):
                m.box("wood:a8703f", -1.52, -1.66, z, 1.52, -1.6, z + 0.08)
    for i in range(5):
        k0, k1 = 2.55 * (1 - i / 5), 2.55 * (1 - (i + 1) / 5)
        z0, z1 = 2.35 + i * 0.36, 2.35 + (i + 1) * 0.36
        mat = ("wood:b89a64", "wood:a8894f")[i % 2]
        for a in range(4):
            with m.at(rz=a * 90):
                m.quad(mat, (-k0, -k0, z0 + 0.08), (k0, -k0, z0 + 0.08), (k1, -k1, z1), (-k1, -k1, z1))
                m.quad(mat, (-k0, -k0, z0 - 0.04), (k0, -k0, z0 - 0.04), (k0, -k0, z0 + 0.08), (-k0, -k0, z0 + 0.08))
    for a in range(4):
        with m.at(rz=a * 90):
            m.quad("wood:7a5f3a", (0, 0, 4.0), (0, 0, 4.0), (2.5, -2.5, 2.32), (-2.5, -2.5, 2.32))
    m.lathe("wood:6a4a2c", [(0.16, 4.1), (0.1, 4.35), (0.16, 4.45), (0, 4.7)], 8)


@model("hay_bale", ao=0.6)
def hay_bale(m):
    """A straw bale, 1.4 x 0.8 x 0.6 m: loose straw sticking out, two strings tied round it."""
    m.box("wood:f0d480", -0.7, -0.4, 0, 0.7, 0.4, 0.6, b=0.05)
    for k in (-0.36, 0.36):
        m.box("paint:b0532e", k - 0.012, -0.412, -0.0, k + 0.012, 0.412, 0.612)
    for i in range(44):
        side, u, w = i % 4, math.sin(i * 2.1), 0.5 + 0.45 * math.sin(i * 3.7)
        x, y, z, a = ((u * 0.66, -0.4, w * 0.56, -1.57), (u * 0.66, 0.4, w * 0.56, 1.57), (0.7, u * 0.36, w * 0.56, 0), (u * 0.66, 0.3 * math.sin(i), 0.59, i * 1.3))[side]
        blade(m, ("paint:e6c25a", "paint:f4dc8c", "paint:cfa845")[i % 3], x, y, z, a + 0.7 * math.sin(i * 1.9), 0.16 + 0.05 * (i % 3), 0.02, 0.5, -0.4)


def louvre_window(m, x, y, z, w=0.9, h=1.1, c="2f7f86"):
    """A window with a pair of open louvred shutters and a small lattice over it."""
    m.quad("pane:4f6f7c", (x - w / 2, y - 0.01, z), (x + w / 2, y - 0.01, z), (x + w / 2, y - 0.01, z + h), (x - w / 2, y - 0.01, z + h))
    for a in (-w / 2 - 0.06, w / 2):
        m.box("paint:f4efe2", x + a, y - 0.06, z - 0.06, x + a + 0.06, y, z + h + 0.06)
    for a in (z - 0.06, z + h):
        m.box("paint:f4efe2", x - w / 2, y - 0.06, a, x + w / 2, y, a + 0.06)
    for s in (-1, 1):
        with m.at(x + s * w / 2, y - 0.05, z, rz=s * 28):
            u0, u1 = (0, w / 2) if s > 0 else (-w / 2, 0)
            m.box("wood:" + c, u0, -0.04, 0, u1, 0, h)
            with m.fine():
                for k in range(6):
                    m.box("wood:" + c, u0 + 0.05, -0.065, 0.1 + k * 0.16, u1 - 0.05, -0.04, 0.17 + k * 0.16)


@model("kampung_house", ao=1.6, ao_gain=0.7)
def kampung_house(m):
    """A Malay stilt house, 9 x 7 m: posts on stone feet, plank walls, louvred windows, a front verandah with a turned
    rail, tiled steps, a two-step attap roof with carved barge boards and fascia."""
    f = 1.15
    for x in (-4.2, -1.4, 1.4, 4.2):
        for y in (-3.2, -1.2, 1.0, 3.2):
            m.cyl("concrete:bdb5a5", x, y, 0, 0.24, 0.2, 0.18, 8)
            m.box(DARKW, x - 0.09, y - 0.09, 0.2, x + 0.09, y + 0.09, f)
    m.box("wood:9a6a3e", -4.5, -3.5, f - 0.16, 4.5, 3.5, f)
    walls = "wood:@wall=d9a860"
    for i in range(15):  # planks with a shadow gap
        z = f + i * 0.175
        d = 0.02 * (i % 2)
        m.box(walls, -4.3 + d, -1.4 + d, z, 4.3 - d, 3.3 - d, z + 0.175)
    for x in (-4.32, 4.2):
        for y in (-1.42, 3.2):
            m.box("paint:f4efe2", x, y, f, x + 0.12, y + 0.12, f + 2.62)
    for x in (-2.9, 2.9):
        louvre_window(m, x, -1.42, f + 0.75)
    for s in (90, -90):
        for off in (-0.2, 1.9):
            with m.at(rz=s):
                louvre_window(m, off if s > 0 else -off, -4.32, f + 0.75)
    for x in (-2.4, 0, 2.4):
        with m.at(rz=180):
            louvre_window(m, x, -3.32, f + 0.75)
    m.box("wood:6a4226", -0.6, -1.47, f, 0.6, -1.4, f + 2.15)
    for s in (-1, 1):
        m.box("wood:2f7f86", min(0, s * 0.5), -1.51, f + 0.05, max(0, s * 0.5), -1.46, f + 2.05)
    for x in (-4.3, -1.3, 1.3, 4.3):  # verandah posts, rail, carved fascia
        m.box("paint:f4efe2", x - 0.07, -3.42, f, x + 0.07, -3.28, f + 2.3)
    for x0, x1, y0, y1 in ((-4.3, -1.3, -3.35, -3.35), (1.3, 4.3, -3.35, -3.35), (-4.3, -4.3, -3.35, -1.4), (4.3, 4.3, -3.35, -1.4)):
        n = max(3, round((abs(x1 - x0) + abs(y1 - y0)) / 0.3))
        m.box("paint:f4efe2", x0 - 0.04, y0 - 0.04, f + 0.8, x1 + 0.04, y1 + 0.04, f + 0.88)
        for i in range(1, n):
            x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
            m.box("paint:2f7f86", x - 0.03, y - 0.03, f, x + 0.03, y + 0.03, f + 0.8)
    for i in range(18):
        x = -4.42 + i * 0.52
        m.prism("paint:f4efe2", [(x, f + 2.3), (x, f + 2.12), (x + 0.26, f + 1.98), (x + 0.52, f + 2.12), (x + 0.52, f + 2.3)], -3.45, -3.4)
    for i in range(6):  # tiled steps
        z = f - i * f / 6
        m.box(("tiles:c96a4a", "tiles:e2c9a0")[i % 2], -1.1, -3.5 - (i + 1) * 0.28, 0, 1.1, -3.5 - i * 0.28, z - 0.02)
    for s in (-1, 1):
        m.prism("plaster:f4efe2", [(-3.5, 0), (-5.4, 0), (-5.4, 0.45), (-3.5, f + 0.3)], s * 1.1, s * 1.28, plane="yz")
    thatch(m, -4.95, 4.95, 4.3, f + 2.1, f + 4.4, 7)
    for s in (-1, 1):  # gable boards with a sun of slats
        m.prism(walls, [(-3.3, f + 2.55), (3.3, f + 2.55), (0, f + 4.25)], s * 4.28, s * 4.34, plane="yz")
        for k in range(7):
            a = math.pi * (k + 1) / 8
            with m.at(s * 4.36, 0, f + 2.6, rx=90 - math.degrees(a)):
                m.box("paint:f4efe2", -0.02, -0.04, 0.2, 0.02, 0.04, 1.25 + 0.3 * math.sin(a))
        for t in (-1, 1):
            with m.at(s * 4.98, 0, f + 4.42, rx=t * math.degrees(math.atan2(2.3, 4.3))):
                m.box("paint:f4efe2", -0.04, -4.95 if t > 0 else 0, -0.2, 0.04, 0 if t > 0 else 4.95, 0.04)


@model("kampung_well", ao=0.7)
def kampung_well(m):
    """A round brick well with a timber frame, a pulley and a bucket on a rope."""
    m.lathe("roof:b56a48", [(0.62, 0), (0.98, 0), (0.98, 0.75), (1.04, 0.75), (1.04, 0.85), (0.6, 0.85), (0.6, 0.1)], 18)
    m.cyl("pane:2f6f74", 0, 0, 0.02, 0.62, 0.3, seg=18)
    for x in (-0.95, 0.95):
        m.box(DARKW, x - 0.06, -0.06, 0.6, x + 0.06, 0.06, 2.2)
    m.box(DARKW, -1.15, -0.06, 2.1, 1.15, 0.06, 2.24)
    m.cyl("wood:a8703f", -0.12, 0, 1.96, 0.13, 0.24, seg=10, axis="x")
    m.cyl("wood:d9c79a", 0.0, -0.02, 1.02, 0.014, 0.95, seg=5)
    m.lathe("metal:9aa3a8", [(0, 0.86), (0.13, 0.86), (0.17, 1.12), (0.15, 1.12), (0.11, 0.9), (0, 0.9)], 10)
    thatch(m, -1.35, 1.35, 0.75, 2.15, 2.75, 3)


@model("chicken_coop", ao=0.8)
def chicken_coop(m):
    """A raised chicken coop, 2.2 x 1.3 m, with a ladder and slatted front."""
    for x in (-1.0, 1.0):
        for y in (-0.55, 0.55):
            m.box(DARKW, x - 0.05, y - 0.05, 0, x + 0.05, y + 0.05, 1.5)
    m.box("wood:9a6a3e", -1.1, -0.65, 0.5, 1.1, 0.65, 0.58)
    m.box("wood:c08f54", -1.05, 0.1, 0.58, 1.05, 0.6, 1.45)
    for i in range(13):
        if not 5 <= i <= 6:
            m.box("wood:c08f54", -1.02 + i * 0.165, -0.6, 0.58, -0.96 + i * 0.165, -0.56, 1.45)
    for x in (-1.05, 1.0):
        m.box("wood:c08f54", x, -0.6, 0.58, x + 0.05, 0.6, 1.45)
    with m.at(0, -0.6, 0.56, rx=-35):
        m.box("wood:a8703f", -0.17, -0.92, -0.04, 0.17, 0, 0)
        for k in range(5):
            m.box(DARKW, -0.17, -0.85 + k * 0.17, 0, 0.17, -0.82 + k * 0.17, 0.03)
    thatch(m, -1.35, 1.35, 0.95, 1.4, 1.95, 3)


@model("hen", ao=0.25)
def hen(m):
    """A hen, 0.36 m high, pecking about."""
    c = "paint:@hen=b5683a"
    m.ball(c, 0, 0.02, 0.2, 0.13, 8, 6, 0.86)
    with m.at(0, 0.12, 0.24, rx=-50):
        m.cyl(c, 0, 0, 0, 0.075, 0.17, 0.03, 6)
    with m.at(0, -0.08, 0.24, rx=22):
        m.cyl(c, 0, 0, 0, 0.065, 0.12, 0.04, 6)
    m.ball(c, 0, -0.13, 0.36, 0.05, 7, 5)
    m.box("paint:d9312a", -0.008, -0.17, 0.39, 0.008, -0.09, 0.44)
    with m.at(0, -0.17, 0.355, rx=95):
        m.cyl("paint:f2b32f", 0, 0, 0, 0.018, 0.04, 0.002, 4)
    for x in (-0.05, 0.05):
        m.box("paint:f2b32f", x - 0.008, -0.01, 0, x + 0.008, 0.01, 0.1)
        m.box("paint:f2b32f", x - 0.03, -0.06, 0, x + 0.03, 0.02, 0.008)


@model("fit_bike", ao=0.6)
def fit_bike(m):
    """An outdoor exercise bicycle."""
    fit_post(m)
    m.sweep("metal:e8902c", [(0, 0.5, 0.35), (0, 0.45, 0.72)], 0.05, 8)
    m.box("plastic:30383e", -0.16, 0.3, 0.72, 0.16, 0.66, 0.8, b=0.03)
    m.cyl("metal:4a5258", -0.03, 0.12, 0.38, 0.2, 0.06, seg=14, axis="x")
    for s in (-1, 1):
        m.box("plastic:30383e", s * 0.18 - 0.06, 0.12 + s * 0.16 - 0.05, 0.36, s * 0.18 + 0.06, 0.12 + s * 0.16 + 0.05, 0.4)
        m.sweep("metal:e8902c", [(0, -0.12, 1.02), (s * 0.24, -0.02, 1.12), (s * 0.26, 0.12, 1.1)], 0.022, 6)


def fit_post(m, h=1.35, c="1f7f8a"):
    """The machine's post on a rubber pad with a sign plate."""
    m.box("rubber:4a7f5a", -0.6, -0.55, 0, 0.6, 0.95, 0.04)
    m.cyl("metal:" + c, 0, -0.15, 0.04, 0.075, h, seg=10)
    m.box("paint:f4efe2", -0.17, -0.26, h - 0.3, 0.17, -0.23, h + 0.05)
    m.box("paint:e8902c", -0.13, -0.27, h - 0.1, 0.13, -0.255, h)
    m.box("metal:" + c, -0.05, -0.15, 0.3, 0.05, 0.55, 0.4)


@model("fit_waist", ao=0.6)
def fit_waist(m):
    """A waist twister: a round plate to stand on and a hoop to hold."""
    fit_post(m, 1.2, "c9472f")
    m.cyl("metal:c9ced2", 0, 0.5, 0.04, 0.3, 0.1, seg=16)
    m.sweep("metal:c9472f", [(0.42 * math.cos(TAU * i / 14), 0.45 + 0.42 * math.sin(TAU * i / 14), 1.12) for i in range(14)], 0.024, 6, closed=True)
    m.sweep("metal:c9472f", [(0, -0.12, 1.1), (0, 0.05, 1.12)], 0.03, 6)


@model("fit_walker", ao=0.6)
def fit_walker(m):
    """An air walker: two swinging footplates under a frame."""
    m.box("rubber:4a7f5a", -0.75, -0.7, 0, 0.75, 0.7, 0.04)
    for s in (-1, 1):
        m.sweep("metal:1f7f8a", [(s * 0.6, -0.45, 0.04), (s * 0.55, 0, 1.25), (s * 0.6, 0.45, 0.04)], 0.045, 8)
        with m.at(s * 0.2, 0, 1.2, rx=s * 16):
            m.box("metal:e8902c", -0.025, -0.025, -1.0, 0.025, 0.025, 0)
            m.box("plastic:30383e", -0.09, -0.2, -1.04, 0.09, 0.2, -1.0)
    m.cyl("metal:1f7f8a", -0.56, 0, 1.24, 0.05, 1.12, seg=8, axis="x")
    m.sweep("metal:e8902c", [(-0.3, -0.05, 1.25), (-0.3, -0.18, 1.5), (0.3, -0.18, 1.5), (0.3, -0.05, 1.25)], 0.025, 6)
