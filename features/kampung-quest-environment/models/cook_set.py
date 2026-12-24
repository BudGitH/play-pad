"""Cooking stations and food for the stalls and cafes of both cities (PLAY-033).
Counter pieces stand on a worktop (z = 0 is the top of it, 0.66 m deep, the customer at -Y, the cook at +Y); floor pieces
stand on the ground. Fire, smoke and steam are drawn by the game (world/cook-fx.js) at the places listed in world/cook.js.
References: hawker griddles, a charcoal satay grill, a clay bread oven, a chicken shawarma spit (see reference/reference.md)."""
import math

from envkit import TAU, model

STEEL = "metal:c9ccd0"
BRIGHT = "metal:e3e6e8"
IRON = "dark:2a2826"
SOOT = "dark:3a3532"
TIMBER = "wood:a8743f"
CREAM = "plastic:f6f0e2"


def bowl(m, mat, x, y, z, r, food=None, n=12):
    """A bowl, with something heaped in it."""
    m.lathe(mat, [(0, 0), (r * 0.5, 0), (r, r * 0.55), (r * 0.93, r * 0.55), (r * 0.8, r * 0.36), (0, r * 0.36)], n, cx=x, cy=y, cz=z)
    if food:
        m.lathe(food, [(r * 0.86, r * 0.42), (r * 0.6, r * 0.6), (0, r * 0.72)], n, cx=x, cy=y, cz=z)


def plate(m, x, y, z, r=0.12, mat="plastic:fbfaf5"):
    """A flat plate."""
    m.lathe(mat, [(0, 0), (r * 0.6, 0), (r, 0.018), (r * 0.96, 0.022), (r * 0.6, 0.008), (0, 0.008)], 14, cx=x, cy=y, cz=z)


def stack(m, x, y, z, r, n, mat="plastic:fbfaf5", step=0.02):
    """A stack of plates or bowls."""
    prof = [(0, 0)]
    for i in range(n):
        prof += [(r * 0.8, i * step), (r, (i + 0.8) * step)]
    m.lathe(mat, prof + [(r * 0.7, n * step - 0.006), (0, n * step - 0.006)], 12, cx=x, cy=y, cz=z)


def tray(m, x, y, w, d, z=0.0, h=0.035, mat=BRIGHT):
    """A shallow steel tray."""
    m.box(mat, x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + h * 0.35)
    for a, b, c, e in ((-w / 2, -d / 2, w / 2, -d / 2 + 0.012), (-w / 2, d / 2 - 0.012, w / 2, d / 2), (-w / 2, -d / 2, -w / 2 + 0.012, d / 2), (w / 2 - 0.012, -d / 2, w / 2, d / 2)):
        m.box(mat, x + a, y + b, z, x + c, y + e, z + h)


def heap(m, mats, x, y, z, w, d, n, r, sz=0.8, rise=0.05):
    """Pieces of food piled in a w x d patch."""
    for i in range(n):
        u, v = (i * 0.618 + 0.1) % 1, (i * 0.7549 + 0.3) % 1
        k = 1 - max(abs(u - 0.5), abs(v - 0.5)) * 2
        m.ball(mats[i % len(mats)], x + (u - 0.5) * w * 0.86, y + (v - 0.5) * d * 0.86, z + r * sz * 0.7 + k * rise, r * (0.85 + 0.3 * ((i * 0.37) % 1)), 7, 4, sz)


def bottle(m, x, y, z, c, h=0.2, r=0.032, cap="plastic:d8362b"):
    """A sauce bottle."""
    m.lathe("plastic:" + c, [(0, 0), (r, 0), (r, h * 0.62), (r * 0.4, h * 0.8), (r * 0.4, h * 0.9), (0, h * 0.9)], 8, cx=x, cy=y, cz=z)
    m.cyl(cap, x, y, z + h * 0.88, r * 0.45, h * 0.14, seg=8)


def pan(m, x, y, z, r, food=None, handle=0.0, n=18):
    """A wok: a round-bottomed iron bowl, handle turned `handle` degrees (None: two ears)."""
    m.lathe(IRON, [(0, 0), (r * 0.42, r * 0.05), (r * 0.78, r * 0.2), (r, r * 0.42), (r * 0.965, r * 0.425), (r * 0.74, r * 0.23), (r * 0.4, r * 0.09), (0, r * 0.05)], n, cx=x, cy=y, cz=z)
    if food:
        m.lathe(food, [(r * 0.8, r * 0.27), (r * 0.5, r * 0.36), (0, r * 0.4)], n, cx=x, cy=y, cz=z)
    if handle is None:
        for s in (-1, 1):
            m.sweep(IRON, [(x + s * r * 0.95, y - 0.05, z + r * 0.42), (x + s * (r + 0.05), y - 0.03, z + r * 0.48), (x + s * (r + 0.05), y + 0.03, z + r * 0.48), (x + s * r * 0.95, y + 0.05, z + r * 0.42)], 0.01, 6)
    else:
        with m.at(x, y, z, rz=handle):
            m.sweep(TIMBER, [(r * 0.96, 0, r * 0.42), (r + 0.1, 0, r * 0.52), (r + 0.26, 0, r * 0.6)], 0.015, 7)


def burner(m, x, y, z, r=0.13):
    """A gas ring with four pan rests."""
    m.lathe(IRON, [(r * 0.55, 0), (r, 0), (r, 0.035), (r * 0.8, 0.05), (r * 0.55, 0.035)], 16, cx=x, cy=y, cz=z)
    for i in range(4):
        with m.at(x, y, z, rz=45 + i * 90):
            m.box(IRON, r * 0.75, -0.012, 0, r * 1.55, 0.012, 0.085)


def ladle(m, x, y, z, ln=0.36, a=0.0, hook=False):
    """A steel ladle; hanging (bowl down) or lying."""
    with m.at(x, y, z, rz=a):
        if hook:
            m.box(BRIGHT, -0.008, -0.004, -ln, 0.008, 0.004, 0)
            m.ball(BRIGHT, 0, -0.02, -ln - 0.02, 0.045, 8, 5, 0.6)
        else:
            m.box(BRIGHT, 0, -0.008, 0.02, ln, 0.008, 0.028)
            m.ball(BRIGHT, ln + 0.03, 0, 0.03, 0.045, 8, 5, 0.6)


def noodles(m, x, y, z, r, c="plastic:f0cf6a", n=9):
    """Loops of noodles on top of a dish."""
    for i in range(n):
        a = i * 2.4
        q = r * (0.25 + 0.6 * ((i * 0.618) % 1))
        cx, cy = x + q * 0.5 * math.cos(a), y + q * 0.5 * math.sin(a)
        m.sweep(c, [(cx + 0.45 * r * math.cos(t), cy + 0.38 * r * math.sin(t), z + 0.014 * math.sin(3 * t + i) + 0.01 * (i % 3)) for t in [a + k * TAU * 0.7 / 6 for k in range(7)]], 0.0085, 4, caps=False)


# ---------------------------------------------------------------------- the counter-top stations
@model("cook_griddle", ao=0.4)
def cook_griddle(m):
    """A prata station, 1.7 m: an iron griddle over a gas slot, prata at three stages, dough balls in oil, a spatula."""
    m.box(STEEL, -0.85, -0.33, 0, 0.25, 0.33, 0.1, b=0.012)
    m.box(SOOT, -0.76, -0.335, 0.03, 0.16, -0.32, 0.075)
    m.box(IRON, -0.83, -0.31, 0.1, 0.23, 0.31, 0.135, b=0.008)
    m.box(BRIGHT, -0.86, -0.36, 0.1, 0.26, -0.33, 0.24)
    for i, (x, y, r, c, d) in enumerate(((-0.6, 0.0, 0.17, "e2a94a", "a8662a"), (-0.22, 0.06, 0.16, "eec77a", "c98a3e"), (0.08, -0.14, 0.13, "f3dcaa", "ddb06a"))):
        m.lathe("paint:" + c, [(0, 0), (r, 0), (r * 1.02, 0.008), (r * 0.9, 0.02), (r * 0.5, 0.013), (r * 0.3, 0.021), (0, 0.015)], 14, cx=x, cy=y, cz=0.135)
        with m.fine():
            for k in range(7):
                a = k * 2.4 + i
                q = r * (0.2 + 0.6 * ((k * 0.618) % 1))
                m.cyl("paint:" + d, x + q * math.cos(a), y + q * math.sin(a), 0.15, 0.022 + 0.006 * (k % 3), 0.006, seg=7)
    with m.at(-0.42, -0.2, 0.14, rz=62):
        m.box(BRIGHT, -0.06, -0.045, 0, 0.06, 0.045, 0.006)
        m.box(TIMBER, 0.06, -0.013, 0.004, 0.27, 0.013, 0.028, b=0.005)
    tray(m, 0.57, 0.0, 0.54, 0.6, 0, 0.045)
    for i in range(12):
        m.ball("paint:f6e6bf", 0.38 + (i % 4) * 0.127, -0.2 + (i // 4) * 0.2, 0.05, 0.057, 10, 6, 0.75)


@model("cook_wok", ao=0.4)
def cook_wok(m):
    """A wok range, 1.7 m: two gas rings in a steel hob with a splash back, noodles in one wok, rice in the other, sauces."""
    m.box(STEEL, -0.85, -0.33, 0, 0.55, 0.33, 0.1, b=0.012)
    m.box(BRIGHT, -0.85, -0.36, 0, 0.55, -0.33, 0.34)
    for i in range(4):
        m.cyl("plastic:d8362b", -0.7 + i * 0.36, -0.36, 0.05, 0.022, -0.02, seg=10, axis="y")
    for x, food, bits in ((-0.5, "paint:c98a3e", None), (0.2, "paint:f3dfae", ("paint:e8742c", "paint:4f9d3f", "paint:f2c230"))):
        burner(m, x, 0, 0.1, 0.13)
        pan(m, x, 0, 0.18, 0.27, food, 90 if x < 0 else 62)
        if bits:
            with m.fine():
                heap(m, bits, x, 0, 0.27, 0.32, 0.32, 14, 0.02, 0.8, 0.02)
        else:
            noodles(m, x, 0, 0.285, 0.17, "paint:d99a3a", 11)
            with m.fine():
                heap(m, ("leaf:5aa83c", "paint:e8582c", "paint:f7d9a0"), x, 0, 0.27, 0.3, 0.3, 9, 0.022, 0.6, 0.03)
    for i, c in enumerate(("3a2418", "c8352b", "e8a92f")):
        bottle(m, 0.63 + i * 0.08, -0.2, 0, c, 0.2)
    bowl(m, STEEL, 0.7, 0.12, 0, 0.11, "leaf:6ab84a")


@model("cook_satay", ao=0.4)
def cook_satay(m):
    """A charcoal satay grill, 1.9 m: an iron trough of coals, sixteen skewers across it, a brush in a tin, a leaf fan."""
    for a, b, c, d in ((-0.95, -0.17, 0.75, -0.14), (-0.95, 0.14, 0.75, 0.17), (-0.95, -0.17, -0.92, 0.17), (0.72, -0.17, 0.75, 0.17)):
        m.box(SOOT, a, b, 0.05, c, d, 0.2)
    m.box(SOOT, -0.95, -0.17, 0.05, 0.75, 0.17, 0.07)
    for x in (-0.86, 0.66):
        for y in (-0.13, 0.13):
            m.box(IRON, x - 0.015, y - 0.015, 0, x + 0.015, y + 0.015, 0.06)
    for i in range(46):
        x, y = -0.88 + ((i * 0.618) % 1) * 1.56, -0.11 + ((i * 0.7549) % 1) * 0.22
        with m.shade(0):
            m.ball(("beacon:ff6a1e", "dark:4a423c", "beacon:ff8a2a", "dark:6a625c")[i % 4], x, y, 0.105, 0.034 + 0.01 * (i % 3), 5, 3, 0.8)
    for i in range(16):
        x = -0.86 + i * 0.097
        with m.at(x, 0, 0.215, rz=3 * math.sin(i * 2.2)):
            m.box("wood:d9b77a", -0.0045, -0.13, -0.004, 0.0045, 0.36, 0.005)
            for k in range(4):
                c = ("b5602a", "c97a34", "a04e22", "d08a3e")[(i + k) % 4]
                m.ball("paint:" + c, 0.004 * math.sin(k * 3), -0.105 + k * 0.058, 0.0, 0.031, 7, 4, 0.72)
    m.cyl(STEEL, 0.86, 0.1, 0, 0.055, 0.12, seg=12)
    m.cyl("wood:d9b77a", 0.87, 0.1, 0.05, 0.008, 0.2, seg=6)
    bowl(m, "plastic:fbfaf5", 0.86, -0.14, 0, 0.075, "paint:a8662a")


@model("cook_soup", ao=0.4)
def cook_soup(m):
    """Two tall stock pots on gas rings, 1.4 m: broth with a noodle basket in one, a lid ajar on the other, bowls ready."""
    for x, r, h, c in ((-0.42, 0.24, 0.4, "paint:d9a23a"), (0.16, 0.21, 0.34, "paint:b5602a")):
        burner(m, x, 0.02, 0, 0.12)
        m.lathe(BRIGHT, [(0, 0.085), (r, 0.085), (r, 0.085 + h), (r + 0.015, 0.09 + h), (r - 0.012, 0.09 + h), (r - 0.015, 0.03 + h), (0, 0.03 + h)], 20, cx=x, cy=0.02)
        m.cyl(c, x, 0.02, 0.02 + h, r - 0.014, 0.02, seg=20)
        for s in (-1, 1):
            m.sweep(STEEL, [(x + s * r, -0.05, h - 0.02), (x + s * (r + 0.05), -0.03, h - 0.01), (x + s * (r + 0.05), 0.07, h - 0.01), (x + s * r, 0.09, h - 0.02)], 0.01, 6)
    with m.at(-0.42, 0.02, 0.46, rx=-24):
        m.lathe("wood:c99a63", [(0, -0.1), (0.05, -0.09), (0.085, 0.06), (0.075, 0.06), (0.04, -0.06)], 12)
        m.box(TIMBER, -0.012, 0.07, 0.03, 0.012, 0.34, 0.052, b=0.004)
        noodles(m, 0, 0, 0.03, 0.09, "paint:f2d67a", 6)
    with m.fine():
        heap(m, ("leaf:5aa83c", "paint:f2c230", "paint:e8742c"), 0.16, 0.02, 0.37, 0.28, 0.28, 11, 0.018, 0.5, 0.0)
    for k, (x, y) in enumerate(((0.5, -0.14), (0.5, 0.14))):
        bowl(m, "plastic:fbfaf5", x, y, 0, 0.115, "paint:e0ac4a", 14)
        noodles(m, x, y, 0.066, 0.08, "paint:f2d67a", 5)
        with m.fine():
            heap(m, ("leaf:5aa83c", "paint:c86a2e", "paint:fbf3dc"), x, y, 0.07, 0.14, 0.14, 5, 0.018, 0.6, 0.01)


@model("cook_teh", ao=0.4)
def cook_teh(m):
    """A tea-puller's counter, 1.6 m: a steel urn with taps, a cloth strainer, condensed-milk tins, a row of frothy glasses."""
    m.lathe(BRIGHT, [(0, 0), (0.17, 0), (0.17, 0.03), (0.2, 0.05), (0.2, 0.5), (0.17, 0.55), (0.06, 0.6), (0.03, 0.62), (0.03, 0.66), (0, 0.66)], 20, cx=-0.55, cy=0.06)
    m.cyl("dark:22282d", -0.55, 0.06, 0.65, 0.03, 0.03, seg=10)
    for x in (-0.63, -0.47):
        m.cyl("chrome:d8a83a", x, -0.13, 0.12, 0.018, -0.07, seg=8, axis="y")
        m.cyl("chrome:d8a83a", x, -0.19, 0.06, 0.012, 0.06, seg=8)
    for i in range(5):
        x = -0.2 + i * 0.14
        for y in ((-0.2, -0.04) if i % 2 == 0 else (-0.2,)):
            m.lathe("paint:c98a4a", [(0, 0.008), (0.036, 0.008), (0.042, 0.095), (0, 0.095)], 10, cx=x, cy=y)
            m.lathe("paint:f3dfc0", [(0.042, 0.095), (0.043, 0.112), (0.02, 0.122), (0, 0.122)], 10, cx=x, cy=y)
            with m.fine():
                m.sweep("glass:dfeaf0", [(x + 0.042, y, 0.09), (x + 0.07, y, 0.075), (x + 0.07, y, 0.045), (x + 0.042, y, 0.03)], 0.006, 5)
    for i in range(6):
        x, y, z = 0.36 + (i % 3) * 0.095, 0.2, (i // 3) * 0.1
        m.cyl("paint:f4efe2", x, y, z, 0.043, 0.095, seg=10)
        m.cyl("paint:2a63b0", x, y, z + 0.025, 0.0445, 0.04, seg=10)
    m.lathe(STEEL, [(0, 0), (0.09, 0), (0.1, 0.22), (0.09, 0.22), (0, 0.2)], 14, cx=-0.17, cy=0.18)
    m.sweep(STEEL, [(-0.17, 0.27, 0.18), (-0.17, 0.33, 0.16), (-0.17, 0.33, 0.07), (-0.17, 0.26, 0.05)], 0.01, 6)
    with m.at(0.08, 0.2, 0.0):
        m.box(STEEL, -0.1, -0.02, 0, -0.08, 0.02, 0.36)
        m.sweep(STEEL, [(-0.09, 0, 0.36), (0.09, 0, 0.36)], 0.008, 6)
        m.lathe("paint:b98a5a", [(0, 0.12), (0.03, 0.14), (0.07, 0.35), (0.06, 0.35)], 10)
    tray(m, 0.55, -0.12, 0.4, 0.3, 0, 0.03)
    for i in range(6):
        m.box(("paint:e24f7a", "paint:3f9f5a", "paint:f2c230")[i % 3], 0.4 + (i % 3) * 0.11, -0.22 + (i // 3) * 0.13, 0.012, 0.49 + (i % 3) * 0.11, -0.13 + (i // 3) * 0.13, 0.055, b=0.006)


@model("cook_lauk", ao=0.5)
def cook_lauk(m):
    """A glass food case, 1.7 m: eight trays of dishes on two levels under a lamp (curries, greens, fried chicken, egg)."""
    m.box(STEEL, -0.85, -0.33, 0, 0.85, 0.3, 0.06, b=0.01)
    m.box(STEEL, -0.85, 0.02, 0.06, 0.85, 0.3, 0.16)
    foods = (("paint:c8402e", "paint:a8321f"), ("leaf:5aa83c", "leaf:3f8a34"), ("paint:d98a2e", "paint:c0701f"), ("paint:f2c230", "paint:fbf3dc"),
             ("paint:8a4a22", "paint:a8602e"), ("paint:e8742c", "leaf:5aa83c"), ("paint:f7e6b8", "paint:e0b85a"), ("paint:b5402a", "paint:e8a92f"))
    for i, f in enumerate(foods):
        x, y, z = -0.63 + (i % 4) * 0.42, (-0.15, 0.16)[i // 4], (0.06, 0.16)[i // 4]
        tray(m, x, y, 0.38, 0.27, z, 0.06)
        heap(m, f, x, y, z + 0.02, 0.34, 0.24, 13, 0.036, 0.7, 0.03)
    for x in (-0.84, 0.84):
        m.box(BRIGHT, x - 0.012, -0.33, 0.06, x + 0.012, -0.3, 0.48)
        m.box(BRIGHT, x - 0.012, 0.27, 0.06, x + 0.012, 0.3, 0.52)
    m.box(BRIGHT, -0.86, -0.35, 0.48, 0.86, 0.31, 0.51)
    m.box("glass:cfe3ea", -0.83, -0.325, 0.07, 0.83, -0.318, 0.48)
    m.box("lamp:ffe2b0", -0.7, -0.05, 0.462, 0.7, 0.0, 0.478)
    stack(m, -0.6, 0.1, 0.51, 0.12, 9)
    stack(m, -0.3, 0.1, 0.51, 0.12, 6, "plastic:f2a63a")


@model("cook_rice", ao=0.4)
def cook_rice(m):
    """Nasi lemak things, 1.2 m: a big rice pot with its lid off, banana leaves, wrapped packets, egg and peanuts, sambal."""
    m.lathe("paint:f4f1e8", [(0, 0), (0.2, 0), (0.22, 0.04), (0.22, 0.3), (0.235, 0.32), (0.2, 0.32), (0.2, 0.26), (0, 0.26)], 20, cx=-0.36, cy=0.02)
    m.cyl("paint:d8362b", -0.36, 0.02, 0.1, 0.224, 0.05, seg=20)
    m.lathe("paint:fffdf6", [(0.2, 0.26), (0.16, 0.31), (0.06, 0.35), (0, 0.35)], 16, cx=-0.36, cy=0.02)
    m.box("plastic:7fb8e0", -0.5, -0.02, 0.33, -0.3, 0.02, 0.345)
    for i in range(6):
        x, y, z = 0.1 + (i % 3) * 0.17, 0.16, 0.0 if i < 3 else 0.085
        with m.at(x + (0.085 if i > 2 else 0), y, z):
            m.prism("leaf:4f9d3f", [(-0.075, 0), (0.075, 0), (0.0, 0.1)], -0.08, 0.08, b=0.006)
            m.box("paint:e8d9a8", -0.02, -0.084, 0.0, 0.02, 0.084, 0.012)
    m.box("leaf:5fae45", 0.0, -0.3, 0, 0.6, -0.02, 0.006)
    for i, (x, f, c) in enumerate(((0.1, "paint:c8352b", "plastic:fbfaf5"), (0.29, "paint:b5702e", "plastic:fbfaf5"), (0.48, "paint:c9a26a", "plastic:fbfaf5"))):
        bowl(m, c, x, -0.16, 0.006, 0.08, f)
    with m.fine():
        for i in range(4):
            m.ball("paint:fffaf0", -0.02 + i * 0.06, -0.05 + 0.02 * (i % 2), 0.03, 0.026, 8, 5, 0.8)


@model("cook_steamer", ao=0.4)
def cook_steamer(m):
    """Bamboo steamers, 1 m: two towers over a boiling pan, one with the lid off showing dumplings."""
    m.box(STEEL, -0.5, -0.3, 0, 0.5, 0.3, 0.09, b=0.012)
    for x, n, lid in ((-0.24, 4, True), (0.24, 3, False)):
        for i in range(n):
            z = 0.09 + i * 0.105
            m.lathe("wood:d3a45e", [(0, z + 0.02), (0.19, z + 0.02), (0.19, z), (0.215, z), (0.215, z + 0.1), (0.195, z + 0.1), (0.195, z + 0.03), (0, z + 0.03)], 20, cx=x)
            m.lathe("wood:a8743f", [(0.216, z + 0.03), (0.22, z + 0.035), (0.22, z + 0.06), (0.216, z + 0.065)], 20, cx=x)
        z = 0.09 + n * 0.105
        if lid:
            m.lathe("wood:c4934c", [(0.215, z), (0.21, z + 0.03), (0.1, z + 0.075), (0.02, z + 0.085), (0.02, z + 0.11), (0, z + 0.11)], 20, cx=x)
        else:
            for k in range(7):
                a = k * TAU / 6
                q = 0 if k == 6 else 0.12
                m.ball("paint:fbf3dc", x + q * math.cos(a), q * math.sin(a), z - 0.045, 0.05, 9, 5, 0.85)
                m.ball("paint:e8742c", x + q * math.cos(a), q * math.sin(a), z - 0.005, 0.014, 6, 3, 0.7)


@model("cook_fry", ao=0.4)
def cook_fry(m):
    """A deep fryer, 1.5 m: oil in an iron pan on a ring, a wire skimmer, golden banana fritters draining on a rack."""
    burner(m, -0.42, 0, 0, 0.15)
    pan(m, -0.42, 0, 0.08, 0.3, None, None, 20)
    m.cyl("paint:d9972e", -0.42, 0, 0.165, 0.235, 0.012, seg=20)
    heap(m, ("paint:e0a03a", "paint:c9802a", "paint:eab85a"), -0.42, 0, 0.165, 0.34, 0.34, 12, 0.042, 0.55, 0.0)
    tray(m, 0.3, 0, 0.78, 0.58, 0, 0.05)
    heap(m, ("paint:e0a03a", "paint:c9802a", "paint:eab85a", "paint:d9902f"), 0.12, 0, 0.02, 0.4, 0.5, 26, 0.046, 0.6, 0.07)
    heap(m, ("paint:b5602a", "paint:c97a34"), 0.5, 0, 0.02, 0.28, 0.5, 14, 0.042, 0.9, 0.05)
    with m.at(-0.3, 0.14, 0.24, rz=70):
        m.lathe(BRIGHT, [(0, 0), (0.07, 0.015), (0.08, 0.03), (0.07, 0.022), (0, 0.008)], 12)
        m.box(TIMBER, 0.07, -0.01, 0.02, 0.34, 0.01, 0.038)


@model("cook_kuih", ao=0.4)
def cook_kuih(m):
    """Kuih and cakes, 1.5 m: trays of layered cubes, green rolls and golden puffs, a glass dome on a stand."""
    for i, x in enumerate((-0.5, 0.0)):
        tray(m, x, 0, 0.46, 0.58, 0, 0.03)
    for i in range(3):
        for j in range(4):
            x, y = -0.64 + i * 0.14, -0.2 + j * 0.135
            for k, c in enumerate((("e24f7a", "fbf3e2", "e24f7a"), ("3f9f5a", "fbf3e2", "3f9f5a"), ("8a5ac8", "fbf3e2", "f2c230"), ("f2a63a", "fbf3e2", "c8602a"))[j]):
                m.box("paint:" + c, x - 0.05, y - 0.045, 0.012 + k * 0.024, x + 0.05, y + 0.045, 0.036 + k * 0.024)
            if j % 2:
                m.cyl("paint:7fbf3f", x + 0.5 - 0.045, y - 0.05, 0.045, 0.033, 0.1, seg=8, axis="y")
            else:
                m.ball("paint:e0a03a", x + 0.5 - 0.005, y, 0.045, 0.045, 9, 5, 0.75)
    m.lathe("wood:c99a63", [(0, 0), (0.1, 0), (0.03, 0.03), (0.025, 0.12), (0.2, 0.14), (0.2, 0.155), (0, 0.155)], 18, cx=0.52)
    m.lathe("paint:8a4a2a", [(0, 0.155), (0.14, 0.155), (0.145, 0.25), (0, 0.255)], 16, cx=0.52)
    m.lathe("paint:fbf3e2", [(0, 0.255), (0.147, 0.25), (0.14, 0.275), (0, 0.28)], 16, cx=0.52)
    for k in range(8):
        a = k * TAU / 8
        m.ball("paint:e2364a", 0.52 + 0.1 * math.cos(a), 0.1 * math.sin(a), 0.29, 0.018, 7, 4)


@model("cook_till", ao=0.4)
def cook_till(m):
    """Paying and helping oneself, 0.9 m: a small till, a payment stand, chopsticks and spoons in tins, sauces, napkins."""
    m.box("dark:3a4148", -0.44, -0.12, 0, -0.12, 0.2, 0.09, b=0.01)
    with m.at(-0.28, 0.0, 0.09, rx=-28):
        m.box("dark:2a2f34", -0.13, -0.005, 0, 0.13, 0.03, 0.17, b=0.008)
        m.box("lamp:bfe6ff", -0.11, 0.031, 0.02, 0.11, 0.034, 0.15)
    m.box("plastic:fbfaf5", -0.03, -0.24, 0, 0.13, -0.2, 0.012)
    with m.at(0.05, -0.22, 0.01, rx=-14):
        m.box("plastic:fbfaf5", -0.075, -0.006, 0, 0.075, 0.006, 0.2)
        with m.fine():
            for i in range(25):
                if (i * 7 + i // 5 * 3) % 5 < 3:
                    m.box("dark:22282d", -0.055 + (i % 5) * 0.022, -0.009, 0.05 + (i // 5) * 0.022, -0.033 + (i % 5) * 0.022, -0.006, 0.072 + (i // 5) * 0.022)
    for i, c in enumerate(("d8362b", "2f8f5b")):
        x = 0.22 + i * 0.12
        m.lathe("plastic:" + c, [(0, 0), (0.045, 0), (0.052, 0.12), (0.045, 0.12), (0, 0.1)], 10, cx=x, cy=-0.16)
        for k in range(7):
            a = k * 2.4
            with m.at(x + 0.02 * math.cos(a), -0.16 + 0.02 * math.sin(a), 0.05, rx=8 * math.sin(a), ry=8 * math.cos(a)):
                m.box("wood:d9b77a" if i else BRIGHT, -0.004, -0.004, 0, 0.004, 0.004, 0.19)
    for i, c in enumerate(("c8352b", "3a2418", "e8a92f")):
        bottle(m, 0.2 + i * 0.085, 0.08, 0, c, 0.18, 0.03, "plastic:f4efe2")
    m.box("plastic:fbfaf5", -0.42, -0.28, 0, -0.26, -0.18, 0.08, b=0.008)


@model("cook_prep", ao=0.4)
def cook_prep(m):
    """Getting the food ready, 1.2 m: a chopping board with sliced cucumber and tomato, baskets of limes, onions and eggs."""
    m.box("wood:d3a45e", -0.56, -0.2, 0, -0.08, 0.16, 0.035, b=0.01)
    for i in range(9):
        m.cyl("paint:cfe8a0" if i % 3 else "paint:e8402e", -0.5 + i * 0.045, -0.08 + 0.015 * (i % 2), 0.035 + 0.004 * (i % 2), 0.028, 0.009, seg=10)
    m.cyl("paint:4f9d3f", -0.5, 0.06, 0.062, 0.027, 0.24, seg=10, axis="x")
    for x, mats, r in ((0.1, ("paint:8ac03f", "paint:6fae35"), 0.034), (0.33, ("paint:b5486a", "paint:c96a84"), 0.042), (0.53, ("paint:e0b48a", "paint:edc8a2"), 0.03)):
        m.lathe("wood:b98a4e", [(0, 0), (0.08, 0), (0.105, 0.08), (0.095, 0.08), (0.07, 0.03), (0, 0.03)], 12, cx=x)
        heap(m, mats, x, 0, 0.04, 0.15, 0.15, 9, r, 0.95, 0.03)


# ---------------------------------------------------------------------- behind the cook
@model("cook_hood", ground=False, ao=0.8)
def cook_hood(m):
    """An extractor hood, 2.2 x 0.75 m, its rim at z = 0, with a duct going up 1 m."""
    m.loft(BRIGHT, [[(-1.1, -0.38, 0), (1.1, -0.38, 0), (1.1, 0.37, 0), (-1.1, 0.37, 0)], [(-1.1, -0.38, 0.12), (1.1, -0.38, 0.12), (1.1, 0.37, 0.12), (-1.1, 0.37, 0.12)], [(-0.35, -0.05, 0.48), (0.35, -0.05, 0.48), (0.35, 0.37, 0.48), (-0.35, 0.37, 0.48)]])
    m.box(STEEL, -0.24, 0.02, 0.48, 0.24, 0.35, 1.0)
    for i in range(6):
        m.box("dark:6a7076", -1.0 + i * 0.34, -0.3, -0.006, -0.72 + i * 0.34, 0.3, 0.0)
    for x in (-0.75, 0.75):
        m.box("lamp:fff1cf", x - 0.12, -0.34, -0.008, x + 0.12, -0.31, 0.0)


@model("cook_rack", ground=False, ao=0.6)
def cook_rack(m):
    """A kitchen wall, 3.6 m wide: a shelf of jars, tins and stacked bowls over a rail of ladles, pans and a towel. Back at y = 0."""
    m.box(BRIGHT, -1.8, -0.28, 0.5, 1.8, 0, 0.53)
    for x in (-1.6, 0, 1.6):
        m.box(STEEL, x - 0.012, -0.24, 0.3, x + 0.012, 0, 0.5)
    for i in range(5):
        x = -1.68 + i * 0.17
        m.cyl("glass:dfeaf0", x, -0.14, 0.53, 0.062, 0.19, seg=10)
        m.cyl("paint:" + ("c8402e", "e0a03a", "7a4a26", "e8d9a8", "4f9d3f")[i], x, -0.14, 0.535, 0.055, 0.14, seg=10)
        m.cyl("paint:d8362b", x, -0.14, 0.72, 0.064, 0.03, seg=10)
    for i in range(3):
        stack(m, -0.65 + i * 0.27, -0.14, 0.53, 0.115, 6 + i * 2, ("plastic:fbfaf5", "plastic:7fb8e0", "plastic:f2a63a")[i], 0.022)
    for i in range(8):
        x, z = 0.35 + (i % 4) * 0.17, 0.53 + (i // 4) * 0.15
        m.cyl(("paint:f2c230", "paint:c8352b", "paint:2f8f5b", "paint:e8742c")[(i * 3) % 4], x, -0.14, z, 0.07, 0.14, seg=10)
        m.cyl("paint:fbfaf5", x, -0.14, z + 0.045, 0.0715, 0.045, seg=10)
    m.lathe(STEEL, [(0, 0.53), (0.15, 0.53), (0.15, 0.74), (0.02, 0.79), (0.02, 0.81), (0, 0.81)], 14, cx=1.3, cy=-0.14)
    m.cyl(STEEL, -1.75, -0.07, 0.32, 0.01, 3.5, seg=6, axis="x")
    for i in range(6):
        ladle(m, -1.5 + i * 0.2, -0.08, 0.32, 0.26 + 0.05 * (i % 2), 0, True)
    for i, r in enumerate((0.14, 0.11, 0.16)):
        with m.at(0.1 + i * 0.36, -0.05, 0.02, rx=90):
            m.lathe(IRON, [(0, 0), (r * 0.8, 0), (r, 0.04), (r * 0.95, 0.04), (r * 0.75, 0.012), (0, 0.012)], 14)
            m.box(IRON, -0.012, r, 0.02, 0.012, 0.3, 0.035)
    m.box("paint:f4efe2", 1.25, -0.09, -0.02, 1.55, -0.07, 0.34)
    m.box("paint:d8362b", 1.25, -0.092, 0.04, 1.55, -0.068, 0.08)


@model("cook_gas", ao=0.5)
def cook_gas(m):
    """A gas bottle with its hose, and a stool of crates beside it."""
    m.lathe("paint:c8352b", [(0, 0.03), (0.13, 0.03), (0.15, 0.07), (0.15, 0.42), (0.12, 0.5), (0.04, 0.54), (0, 0.54)], 14)
    m.lathe("paint:a82a22", [(0.1, 0), (0.12, 0), (0.12, 0.05), (0.1, 0.05)], 14)
    m.lathe("paint:a82a22", [(0.09, 0.5), (0.1, 0.5), (0.1, 0.62), (0.09, 0.62)], 14)
    m.sweep("dark:2a2f34", [(0, 0, 0.56), (0.08, 0.06, 0.6), (0.2, 0.1, 0.45), (0.24, 0.12, 0.2), (0.2, 0.14, 0.02)], 0.012, 6)
    for k in range(2):
        m.box(("plastic:2a63b0", "plastic:f2c230")[k], 0.32, -0.18, k * 0.22, 0.7, 0.18, k * 0.22 + 0.2, b=0.012)


# ---------------------------------------------------------------------- Makkah and Madinah
@model("cook_tannour", ao=0.9)
def cook_tannour(m):
    """A bread oven, 1.5 x 1.1 m, 0.95 m high: a tiled block round a clay mouth, flat loaves on its wall and in a heap beside it."""
    mouth = [[(-0.24 + 0.4 * math.cos(-t * TAU / 18), 0.05 + 0.4 * math.sin(-t * TAU / 18)) for t in range(18)]]
    m.prism("tilework:3f8f9a", [(-0.75, -0.5), (0.75, -0.5), (0.75, 0.5), (-0.75, 0.5)], 0, 0.88, plane="xy", holes=mouth)
    m.prism("limestone:e6d8bd", [(-0.79, -0.54), (0.79, -0.54), (0.79, 0.54), (-0.79, 0.54)], 0.88, 0.95, plane="xy", holes=mouth)
    m.lathe("soil:d9a878", [(0.42, 0.95), (0.44, 1.0), (0.38, 1.03), (0.32, 1.0), (0.4, 0.75), (0.42, 0.5), (0.3, 0.42), (0, 0.42)], 20, cx=-0.24, cy=0.05, inner=True)
    m.cyl("beacon:ff5a14", -0.24, 0.05, 0.43, 0.3, 0.02, seg=16)
    for k in range(5):
        a = 0.9 + k * 0.75
        with m.at(-0.24 + 0.375 * math.cos(a), 0.05 + 0.375 * math.sin(a), 0.78, rz=math.degrees(a) - 90, rx=80):
            m.lathe("paint:e3b46a", [(0, 0), (0.1, 0), (0.11, 0.012), (0.05, 0.022), (0, 0.018)], 10)
    for k in range(6):
        m.lathe("paint:" + ("e3b46a", "d9a052", "edc684")[k % 3], [(0, 0), (0.165, 0), (0.175, 0.014), (0.12, 0.028), (0.05, 0.02), (0, 0.026)], 14, cx=0.48 + 0.02 * math.sin(k * 2), cy=-0.2 + 0.02 * math.cos(k * 3), cz=0.95 + k * 0.026)
    for k in range(3):
        m.ball("paint:f6e6bf", 0.36 + k * 0.14, 0.3, 0.985, 0.055, 9, 5, 0.75)
    with m.at(0.2, 0.42, 0.97, rz=165):
        m.box("wood:c99a63", 0, -0.012, 0, 0.7, 0.012, 0.024)


@model("cook_spit", ao=0.7)
def cook_spit(m):
    """A chicken shawarma grill, 0.8 x 0.7 m, 1.95 m high: a steel cabinet, a glowing heater, the drip tray and the bread. The spit
    itself (cook_spit_meat) turns, so the game adds it."""
    m.box(STEEL, -0.4, -0.32, 0, 0.4, 0.35, 0.86, b=0.015)
    m.box(BRIGHT, -0.43, -0.36, 0.86, 0.43, 0.38, 0.9, b=0.008)
    m.box(STEEL, -0.34, -0.33, 0.12, 0.34, -0.32, 0.74, b=0.008)
    m.box(BRIGHT, -0.36, 0.26, 0.9, 0.36, 0.34, 1.86)
    for s in (-1, 1):
        m.box(BRIGHT, s * 0.36 - 0.015, 0.02, 0.9, s * 0.36 + 0.015, 0.34, 1.86)
    for k in range(3):
        m.box("beacon:ff5a1e", -0.24, 0.24, 1.0 + k * 0.27, 0.24, 0.262, 1.22 + k * 0.27)
        for j in range(5):
            m.box(IRON, -0.24 + j * 0.12 - 0.004, 0.232, 1.0 + k * 0.27, -0.24 + j * 0.12 + 0.004, 0.24, 1.22 + k * 0.27)
    m.box(BRIGHT, -0.38, -0.12, 1.86, 0.38, 0.35, 1.93, b=0.01)
    m.lathe(STEEL, [(0, 0.9), (0.24, 0.9), (0.26, 0.935), (0.24, 0.935), (0.22, 0.91), (0, 0.91)], 18, cy=0.02)
    for k in range(5):
        m.lathe("paint:edd2a0", [(0, 0), (0.1, 0), (0.105, 0.008), (0, 0.016)], 12, cx=-0.31, cy=-0.24, cz=0.9 + k * 0.016)
    bowl(m, "plastic:fbfaf5", 0.31, -0.25, 0.9, 0.07, "leaf:6ab84a")


@model("cook_spit_meat", ao=0.4)
def cook_spit_meat(m):
    """The stacked chicken on its spit, 0.92 m high, turning round z; its foot at the drip tray."""
    m.cyl(BRIGHT, 0, 0, 0, 0.012, 0.94, seg=6)
    prof = [(0, 0.08)]
    for i in range(12):
        z = 0.08 + i * 0.058
        r = 0.09 + 0.085 * math.sin((i + 1.5) / 13 * math.pi * 0.72)
        prof += [(r + 0.012, z + 0.012), (r + 0.018, z + 0.036), (r - 0.004, z + 0.054)]
    with m.shade(20):
        m.lathe("paint:c9803a", prof + [(0, 0.78)], 14)
    for i in range(34):
        a, z = i * 2.4, 0.12 + 0.62 * ((i * 0.7549) % 1)
        r = 0.105 + 0.085 * math.sin((z / 0.72) * math.pi * 0.72)
        with m.at(r * math.cos(a), r * math.sin(a), z, rz=math.degrees(a)):
            m.box("paint:" + ("8a4a1f", "e0a050", "a85a26")[i % 3], -0.008, -0.045, -0.012, 0.008, 0.045, 0.014, b=0.004)
    m.ball("paint:c8352b", 0, 0, 0.81, 0.05, 9, 5, 0.8)
    m.ball("paint:e8a92f", 0, 0, 0.86, 0.035, 8, 5, 0.7)


@model("cook_sand", ao=0.5)
def cook_sand(m):
    """Coffee on hot sand, 1.3 m: a brass tray of sand over coals, four long-handled pots, a beaked coffee pot, little cups, dates."""
    m.box("chrome:c9963a", -0.62, -0.3, 0, 0.2, 0.3, 0.1, b=0.012)
    m.box("sand:e8c98a", -0.58, -0.26, 0.1, 0.16, 0.26, 0.108)
    for i, (x, y) in enumerate(((-0.42, -0.1), (-0.42, 0.14), (-0.12, -0.12), (-0.1, 0.13))):
        m.lathe("chrome:c07a3a", [(0, 0.1), (0.062, 0.1), (0.066, 0.13), (0.045, 0.2), (0.055, 0.215), (0.045, 0.215), (0.035, 0.19), (0, 0.19)], 12, cx=x, cy=y)
        m.cyl("paint:4a2a16", x, y, 0.19, 0.037, 0.012, seg=10)
        with m.at(x, y, 0.2, rz=70 + i * 14):
            m.box(TIMBER, 0.05, -0.009, 0, 0.26, 0.009, 0.018, b=0.004)
    with m.at(0.38, 0.12, 0):
        m.lathe("chrome:d8a83a", [(0, 0), (0.085, 0), (0.1, 0.03), (0.095, 0.08), (0.045, 0.16), (0.045, 0.19), (0.075, 0.24), (0.06, 0.26), (0.02, 0.32), (0.012, 0.37), (0, 0.38)], 16)
        m.sweep("chrome:d8a83a", [(0.07, 0, 0.2), (0.12, 0, 0.23), (0.17, 0, 0.21), (0.19, 0, 0.17)], 0.018, 7)
        m.sweep("chrome:d8a83a", [(-0.05, 0, 0.23), (-0.13, 0, 0.22), (-0.14, 0, 0.12), (-0.09, 0, 0.05)], 0.011, 6)
    for i in range(6):
        x, y = 0.29 + (i % 3) * 0.085, -0.24 + (i // 3) * 0.09
        m.lathe("plastic:fbfaf5", [(0, 0), (0.018, 0), (0.032, 0.045), (0.026, 0.045), (0, 0.012)], 10, cx=x, cy=y)
        m.cyl("paint:c98a3a", x, y, 0.03, 0.024, 0.006, seg=8)
    bowl(m, "chrome:c9963a", 0.57, -0.06, 0, 0.09, "paint:6a3a1c")
    with m.fine():
        heap(m, ("paint:5a2f16", "paint:7a4522"), 0.57, -0.06, 0.045, 0.13, 0.13, 10, 0.02, 0.8, 0.01)
