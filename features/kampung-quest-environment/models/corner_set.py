"""The kampung's mini-mart (PLAY-033): white steel shelving with a red price rail and real goods on it, glass-door
fridges, rice sacks, fruit crates out on the five-foot way, the till counter and a stack of baskets.
Everything stands on z = 0, its back at y = 0 and its front toward -Y. Metres. No brands: plain packets with prints.
Reference page: reference/reference.md, "The mini-mart"."""
import math

from envkit import TAU, model
from shops_set import CREAM, DARK, STEEL, WOOD2, boxes, c, carton, jars, leafy, pic, pick, till

WHITE, RED, GLASS = c("f3f5f5"), c("d63a34"), "glass:dfeef2"
PACK = ("e23b3b", "f2b13c", "2f9e5b", "2a7fc4", "8e4ac8", "f06292", "3bb5b0", "e8742c")
H = 1.74


def rack(m, rows=5, w=1.0, d=0.42):
    """One metre of steel shelving seen from its front: uprights, a pegged back, boards with a price rail. [(z, free height)]"""
    for s in (-1, 1):
        m.box(WHITE, s * w / 2 - (0.02 if s > 0 else 0), -0.05, 0, s * w / 2 + (0 if s > 0 else 0.02), 0, H)
    m.box(WHITE, -w / 2 + 0.02, -0.012, 0.1, w / 2 - 0.02, 0, H)
    m.box(DARK, -w / 2, -d + 0.03, 0, w / 2, 0, 0.1)
    step = (H - 0.12) / rows
    out = []
    for i in range(rows):
        z, dd = 0.1 + i * step, d if i < 2 else d - 0.05
        m.box(WHITE, -w / 2, -dd, z, w / 2, -0.012, z + 0.022)
        m.box(RED, -w / 2, -dd - 0.008, z - 0.012, w / 2, -dd, z + 0.03)
        for k in range(4):
            m.box(CREAM, -0.42 + k * 0.25, -dd - 0.01, z - 0.007, -0.33 + k * 0.25, -dd - 0.007, z + 0.025)
        out.append((z + 0.022, step - 0.03, dd))
    m.box(RED, -w / 2, -d + 0.02, H, w / 2, 0, H + 0.05)
    return out


def tins(m, z, d, seed, r=0.042, h=0.11, two=True):
    """Tins in rows, two high, with a printed band."""
    n = int(0.94 / (2 * r + 0.012))
    w = 0.94 / n
    for i in range(n):
        high = 2 if two and (i + seed) % 3 else 1
        for k in range(high):
            x, mat, z0 = -0.47 + w * (i + 0.5), pick(PACK, i // 2 + seed + k), z + k * (h + 0.004)
            m.lathe(mat, [(r, 0.0), (r, h - 0.01)], 8, cx=x, cy=-d + 0.07, cz=z0)
            m.lathe(STEEL, [(r, h - 0.01), (r * 0.9, h)] + ([(0, h)] if k == high - 1 else []), 8, cx=x, cy=-d + 0.07, cz=z0)


def drinks(m, z, d, seed, h=0.27, r=0.042):
    """Bottles with a cap and a label."""
    n = int(0.94 / (2 * r + 0.014))
    w = 0.94 / n
    for i in range(n):
        x, mat = -0.47 + w * (i + 0.5), pick(PACK, i // 3 + seed)
        m.lathe(mat, [(r, 0), (r, h * 0.2)], 7, cx=x, cy=-d + 0.07, cz=z)
        m.lathe(CREAM, [(r, h * 0.2), (r, h * 0.44)], 7, cx=x, cy=-d + 0.07, cz=z)
        m.lathe(mat, [(r, h * 0.44), (r, h * 0.62), (r * 0.4, h * 0.86), (r * 0.38, h * 0.92)], 7, cx=x, cy=-d + 0.07, cz=z)
        m.lathe(CREAM if i // 3 % 2 else RED, [(r * 0.44, h * 0.9), (r * 0.42, h), (0, h)], 6, cx=x, cy=-d + 0.07, cz=z)


def bags(m, z, d, h, seed):
    """Crisps and biscuits in fat bags with a sealed top."""
    for i in range(6):
        x, mat = -0.4 + i * 0.16, pick(PACK, i + seed)
        hh = min(h * 0.86, 0.24)
        with m.at(x, -d + 0.09, z, rx=-6):
            m.ball(mat, 0, 0, hh * 0.46, 0.074, 8, 6, hh / 0.16)
            m.box(mat, -0.07, -0.006, hh * 0.86, 0.07, 0.006, hh, b=0.003)
            m.box(CREAM, -0.036, -0.074, hh * 0.32, 0.036, -0.066, hh * 0.58, b=0.004)


@model("mart_dry", wall=True, ao=0.45)
def mart_dry(m):
    """Noodles, cereals, flour: printed cartons and tubs."""
    for i, (z, h, d) in enumerate(rack(m)):
        with m.at(0, -d + 0.31, 0):
            if i == 2:
                jars(m, -0.46, 0.46, z, h * 1.05, 3, ("e6c98a", "b5702a", "f4f1e8", "8a4a2a"), lid="d63a34", r=0.055)
            else:
                boxes(m, -0.47, 0.47, z, h * 1.05, i * 4 + 1, w=0.16)


@model("mart_tins", wall=True, ao=0.45)
def mart_tins(m):
    """Tins of milk, beans and sardines, sauces in bottles on the top boards."""
    for i, (z, h, d) in enumerate(rack(m)):
        if i < 3:
            tins(m, z, d, i * 3)
        else:
            drinks(m, z, d, i * 2 + 1, h=0.24, r=0.034)


@model("mart_drinks", wall=True, ao=0.45)
def mart_drinks(m):
    """Bottles of cordial and water, packets of juice."""
    for i, (z, h, d) in enumerate(rack(m)):
        if i == 3:
            for k in range(8):
                carton(m, -0.41 + k * 0.117, -d + 0.03, z, 0.09, 0.1, 0.2, k // 2 + 2, "e6dcc6")
        else:
            drinks(m, z, d, i + 2, h=0.29)


@model("mart_snacks", wall=True, ao=0.45)
def mart_snacks(m):
    """Crisps, biscuits and nuts."""
    for i, (z, h, d) in enumerate(rack(m)):
        bags(m, z, d, h, i * 3 + 1)


@model("mart_fridge", wall=True, ao=0.4, cull=False)
def mart_fridge(m):
    """A glass-door fridge, 1 x 0.72 x 2.1 m: lit inside, milk, eggs, tofu, juice; a long handle."""
    m.box(WHITE, -0.5, -0.66, 0, -0.45, 0, 2.1)
    m.box(WHITE, 0.45, -0.66, 0, 0.5, 0, 2.1)
    m.box(WHITE, -0.45, -0.66, 1.86, 0.45, 0, 2.1)
    m.box(DARK, -0.45, -0.62, 0, 0.45, 0, 0.18)
    m.box(c("dce8ee"), -0.45, -0.05, 0.18, 0.45, 0, 1.86)
    m.box("lamp:e6f4ff", -0.43, -0.6, 1.82, 0.43, -0.5, 1.86)
    m.box("lamp:cfeaff", -0.42, -0.664, 1.9, 0.42, -0.66, 2.06)
    for i in range(5):  # a wave of ice along the lit head
        m.cyl(c("3a8ac4"), -0.32 + i * 0.16, -0.667, 1.98, 0.035, 0.003, seg=10, axis="y")
    for i in range(4):
        z = 0.2 + i * 0.41
        m.box(STEEL, -0.45, -0.56, z, 0.45, -0.05, z + 0.012)
        if i == 0:
            for k in range(4):
                m.box(c("e9e4d2"), -0.42 + k * 0.215, -0.5, z + 0.012, -0.23 + k * 0.215, -0.2, z + 0.1, b=0.006)
                for q in range(6):
                    m.ball(c("d9a878"), -0.385 + k * 0.215 + (q % 3) * 0.06, -0.45 + (q // 3) * 0.08, z + 0.105, 0.026, 7, 5, 1.2)
        elif i == 2:
            for k in range(8):
                x = -0.385 + k * 0.11
                m.box(CREAM, x - 0.042, -0.5, z + 0.012, x + 0.042, -0.41, z + 0.22)
                m.prism(CREAM, [(-0.5, z + 0.22), (-0.41, z + 0.22), (-0.455, z + 0.275)], x - 0.042, x + 0.042, plane="yz")
                m.box(pick(PACK, k // 2 + 3), x - 0.043, -0.502, z + 0.06, x + 0.043, -0.499, z + 0.16)
        else:
            with m.at(0, -0.1, 0):
                drinks(m, z + 0.012, 0.42, i * 2, h=0.29)
    m.quad(GLASS, (-0.45, -0.66, 0.2), (0.45, -0.66, 0.2), (0.45, -0.66, 1.84), (-0.45, -0.66, 1.84))
    for x0, x1, z0, z1 in ((-0.46, -0.42, 0.18, 1.87), (0.42, 0.46, 0.18, 1.87), (-0.42, 0.42, 0.18, 0.23), (-0.42, 0.42, 1.82, 1.87)):
        m.box(STEEL, x0, -0.68, z0, x1, -0.655, z1)
    m.box(DARK, 0.36, -0.72, 0.75, 0.385, -0.7, 1.35, b=0.006)
    for z in (0.8, 1.3):
        m.box(DARK, 0.365, -0.71, z - 0.012, 0.38, -0.66, z + 0.012)


@model("mart_sacks", ao=0.5)
def mart_sacks(m):
    """Sacks of rice lying crosswise on a pallet, 1.1 x 0.7 m, one standing open with a scoop."""
    for i in range(5):
        m.box(WOOD2, -0.55, -0.7 + i * 0.15, 0.06, 0.55, -0.6 + i * 0.15, 0.085)
    for x in (-0.5, 0, 0.45):
        m.box(WOOD2, x - 0.04, -0.7, 0, x + 0.04, 0, 0.06)
    for k, (x, y, z, r, col) in enumerate(((-0.28, -0.36, 0.17, 0, "f0e6cc"), (0.28, -0.36, 0.17, 3, "e6d8b4"), (-0.26, -0.36, 0.335, -4, "f4ecd8"), (0.29, -0.35, 0.335, 2, "f0e6cc"), (0.0, -0.36, 0.5, 5, "e6d8b4"))):
        with m.at(x, y, z, rz=r):
            m.box(c(col), -0.26, -0.3, -0.08, 0.26, 0.3, 0.08, b=0.055, seg=3)
            m.box(pick(PACK, k * 2 + 1), -0.14, -0.13, 0.0795, 0.14, 0.13, 0.082)
            m.box(pick(PACK, k * 2 + 1), -0.12, -0.3035, -0.04, 0.12, -0.3, 0.04)


def crate(m, tilt=-14):
    """A slatted crate tilted toward the customer on a trestle, 0.84 x 0.6; returns the context of its bed."""
    for x in (-0.36, 0.36):
        for y, h in ((-0.5, 0.36), (-0.1, 0.5)):
            m.box(WOOD2, x - 0.025, y - 0.025, 0, x + 0.025, y + 0.025, h)
        m.box(WOOD2, x - 0.02, -0.5, 0.1, x + 0.02, -0.1, 0.14)
    m.box(WOOD2, -0.36, -0.32, 0.1, 0.36, -0.28, 0.13)
    with m.at(0, -0.56, 0.36, rx=-tilt):
        wood = pic("c99a60", "wood")
        m.tbox(wood, -0.42, 0, 0, 0.42, 0.56, 0.02, sx=0.6, sy=0.4)
        for z in (0.03, 0.105):
            m.tbox(wood, -0.42, -0.016, z, 0.42, 0, z + 0.06, sy=0.2)
            m.tbox(wood, -0.42, 0.544, z, 0.42, 0.56, z + 0.06, sy=0.2)
            for s in (-1, 1):
                m.tbox(wood, s * 0.42 - 0.008, 0, z, s * 0.42 + 0.008, 0.56, z + 0.06, sy=0.2, grain="y")
        for x in (-0.41, 0.41):
            for y in (0.0, 0.53):
                m.box(WOOD2, x - 0.012, y, 0.02, x + 0.012, y + 0.03, 0.17)
    return m.at(0, -0.56, 0.36, rx=-tilt)


@model("mart_fruit", ao=0.45)
def mart_fruit(m):
    """A crate of round fruit in the colour of the shop's choice, heaped, each with its stalk; a price card."""
    with crate(m):
        k = 0
        for lay, (nx, ny) in enumerate(((7, 4), (6, 3), (4, 2))):
            for j in range(ny):
                for i in range(nx):
                    x, y = (i - (nx - 1) / 2 + 0.12 * (j % 2)) * 0.113, 0.28 + (j - (ny - 1) / 2) * 0.125
                    k += 1
                    m.ball("dark:@fruit=e8862a" if k % 4 else "dark:@ripe=f0a040", x, y, 0.085 + lay * 0.082, 0.056, 8, 5, 0.94)
                    if lay or j == 0:
                        m.cyl(c("5a7a34"), x, y, 0.133 + lay * 0.082, 0.006, 0.012, seg=3)
        with m.at(0.3, 0.0, 0.17, rx=20):
            m.box(CREAM, -0.09, -0.008, 0, 0.09, 0, 0.13, b=0.004)
            m.box(RED, -0.07, -0.0095, 0.045, 0.07, -0.008, 0.085)


@model("mart_bananas", ao=0.45)
def mart_bananas(m):
    """A crate with hands of bananas and a pineapple or two."""
    with crate(m):
        m.box(c("7aa04a"), -0.4, 0.02, 0.02, 0.4, 0.54, 0.05)
        for q, (x, y, z, r) in enumerate(((-0.27, 0.16, 0.07, 10), (-0.02, 0.15, 0.07, -8), (-0.25, 0.38, 0.09, 4), (0.0, 0.38, 0.1, -12), (-0.13, 0.27, 0.16, 20))):
            with m.at(x, y, z, rz=r):
                for i in range(6):
                    a = math.radians(-50 + i * 20)
                    p = [(math.sin(a) * t, -0.02 + math.cos(a) * -t * 0.4, 0.09 * math.sin(math.pi * (0.12 + 0.8 * t / 0.17)) + 0.012) for t in (0.02, 0.06, 0.1, 0.14, 0.17)]
                    m.sweep(pick(("f2c832", "e9bb2a", "f5d44a"), i + q), p, 0.019, 7)
                m.cyl(c("6a7a2a"), 0, -0.015, 0.05, 0.02, 0.05, seg=7)
        for x, y in ((0.27, 0.17), (0.3, 0.4)):
            for i in range(5):
                m.lathe(pick(("c9902a", "b57f24"), i), [(0.052, 0), (0.07, 0.022), (0.052, 0.046)], 10, cx=x, cy=y, cz=0.05 + i * 0.04)
            leafy(m, x, y, 0.245, 0.09, 7, c("4f8a3a"))


@model("mart_greens", ao=0.45)
def mart_greens(m):
    """A crate of cabbages, bunches of kangkung, aubergines and long chillies."""
    with crate(m):
        for i, (x, y) in enumerate(((-0.3, 0.14), (-0.29, 0.38), (-0.12, 0.27))):
            m.ball(c("a8cf7a"), x, y, 0.11, 0.085, 11, 8, 0.9)
            for k in range(5):
                a = k * TAU / 5 + i
                m.ball(c("7fb45a"), x + 0.035 * math.cos(a), y + 0.035 * math.sin(a), 0.095, 0.075, 8, 6, 0.8)
        for i in range(5):
            m.sweep(c("4a2a5e"), [(0.02 + i * 0.055, 0.06, 0.06), (0.025 + i * 0.055, 0.14, 0.066), (0.02 + i * 0.055, 0.22, 0.06)], 0.026, 8)
            m.cyl(c("5a8a3a"), 0.02 + i * 0.055, 0.225, 0.045, 0.02, 0.03, seg=6)
        for i in range(9):
            m.sweep(c("d6342a"), [(0.3 + (i % 5) * 0.022, 0.05, 0.05 + 0.02 * (i // 5)), (0.31 + (i % 5) * 0.02, 0.13, 0.056 + 0.02 * (i // 5)), (0.3 + (i % 5) * 0.022, 0.2, 0.048 + 0.02 * (i // 5))], 0.0095, 5)
        for i in range(3):
            leafy(m, 0.08 + i * 0.14, 0.42, 0.04, 0.12, 9, c(("4f8f3a", "5fa04a", "467f38")[i]))
            m.cyl(c("d63a34"), 0.08 + i * 0.14, 0.42, 0.07, 0.022, 0.012, seg=8)


@model("mart_till", ao=0.5)
def mart_till(m):
    """The till counter, 2.1 x 0.75 x 0.95 m: a belt, a scanner, the till, sweets and mints before it, paper bags."""
    m.box(WHITE, -1.05, -0.7, 0.08, 1.05, 0, 0.9, b=0.01)
    m.box(DARK, -1.02, -0.66, 0, 1.02, -0.04, 0.08)
    m.box(RED, -1.055, -0.705, 0.74, 1.055, 0.005, 0.84)
    m.box(c("e4e7e8"), -1.08, -0.75, 0.9, 1.08, 0.04, 0.95, b=0.008)
    m.box(DARK, 0.1, -0.62, 0.95, 1.0, -0.16, 0.957)
    m.box(STEEL, -0.16, -0.6, 0.95, 0.06, -0.2, 0.957)
    m.box("lamp:ff8a7a", -0.09, -0.41, 0.957, -0.01, -0.39, 0.9585)
    till(m, -0.55, -0.26, 0.95)
    for i in range(3):  # sweets in a stand on the front, low enough for a child to see
        z = 0.2 + i * 0.17
        m.box(STEEL, 0.05, -0.84, z, 0.95, -0.7, z + 0.01)
        m.box(STEEL, 0.05, -0.845, z, 0.95, -0.84, z + 0.05)
        for k in range(9):
            m.box(pick(PACK, k + i * 3), 0.075 + k * 0.096, -0.82, z + 0.01, 0.155 + k * 0.096, -0.74, z + 0.1, b=0.006)
    for x in (0.06, 0.94):
        m.box(STEEL, x - 0.01, -0.72, 0.12, x + 0.01, -0.7, 0.72)
    for k in range(2):
        m.box(c("d9b98a"), -0.98, -0.6 + k * 0.05, 0.95, -0.76, -0.57 + k * 0.05, 1.24)
    for k in range(3):
        with m.at(0.5 + k * 0.17, -0.4, 0.957, rz=k * 25 - 20):
            [lambda: carton(m, 0, -0.03, 0, 0.12, 0.07, 0.17, 3, "e6dcc6"), lambda: m.lathe(pick(PACK, 4), [(0, 0), (0.04, 0), (0.04, 0.15), (0.015, 0.2), (0.015, 0.23), (0, 0.23)], 10), lambda: m.ball(c("e0a030"), 0, 0, 0.045, 0.048, 9, 7)][k]()


@model("mart_baskets", ao=0.5)
def mart_baskets(m):
    """Shopping baskets in one another by the door, their handles folded out."""
    for k in range(5):
        z = k * 0.075
        lo, hi = 0.0, 0.2
        ring = lambda w, d, zz: [(-w, -d, zz), (w, -d, zz), (w, d, zz), (-w, d, zz)]  # noqa: E731
        m.loft(RED, [ring(0.18, 0.12, z + lo), ring(0.22, 0.155, z + hi)], caps=False)
        m.loft(c("a82a26"), [ring(0.21, 0.145, z + hi), ring(0.17, 0.11, z + lo + 0.012)], caps=False)
        m.box(c("a82a26"), -0.18, -0.12, z, 0.18, 0.12, z + 0.012)
        for s in (-1, 1):
            m.box(RED, -0.235, s * 0.155 - 0.012, z + hi - 0.015, 0.235, s * 0.155 + 0.012, z + hi + 0.012, b=0.004)
            m.box(RED, s * 0.22 - 0.012, -0.16, z + hi - 0.015, s * 0.22 + 0.012, 0.16, z + hi + 0.012, b=0.004)
    for s in (-1, 1):
        m.sweep(DARK, [(-0.2, s * 0.02, 0.5), (-0.17, s * 0.13, 0.56), (0.17, s * 0.13, 0.56), (0.2, s * 0.02, 0.5)], 0.009, 6)
