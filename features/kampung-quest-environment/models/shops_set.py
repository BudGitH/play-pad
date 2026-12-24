"""Shop furniture and goods for the shops of both cities (PLAY-033): filled shelf units, sloping bins, racks, counters.
A room is put together from these by the game (world/shop-room.js), so twenty kinds of shop share about thirty pieces.
Every piece stands on z = 0 with its back on y = 0 and faces -Y. All of it is the one material "shop" (lit from inside,
one draw call), colours per vertex. References: date and spice stalls, lantern and cloth shops (reference/reference.md)."""
import math

from envkit import TAU, model


def c(h):
    """The shop material in a colour."""
    return "shop:" + h


WOOD, WOOD2 = c("@shelf=a8743f"), c("7a5230")
STEEL, GOLD, CREAM, DARK = c("c9ccd0"), c("d9a441"), c("f6f0e2"), c("2f3338")
BRIGHT = ("c8453a", "2f7d8f", "e0a030", "4f8f5a", "7a4f9a", "d9702f", "2f5f9a", "c94f86")
BATIK = ("b5432f", "1f5f7a", "d99a2b", "5a2f6a", "2f7d5a", "8a2f4a", "e8d9b0", "33456f")
EARTH = ("b5653a", "8a4a2a", "d9a066", "3f7f78", "c98f5a", "e8dcc0")


def pick(seq, i):
    """A colour of a list, shuffled the same way every time."""
    return c(seq[(i * 7 + i // 3) % len(seq)])


# ---------------------------------------------------------------------------------------------- shelves and their fillings
def frame(m, w=1.0, h=2.05, d=0.34, rows=5, back=True):
    """An open shelf unit; returns [(z of the board's top, free height above it)]."""
    for s in (-1, 1):
        x = s * (w / 2 - 0.015)
        m.box(WOOD, x - 0.015, -d, 0, x + 0.015, 0, h)
    if back:
        m.box(WOOD2, -w / 2 + 0.03, -0.015, 0.1, w / 2 - 0.03, 0, h)
    m.box(WOOD, -w / 2, -d - 0.02, h, w / 2, 0, h + 0.05)
    m.box(WOOD2, -w / 2 + 0.03, -d + 0.03, 0, w / 2 - 0.03, 0, 0.1)
    step = (h - 0.12) / rows
    out = []
    for i in range(rows):
        z = 0.1 + i * step
        m.box(WOOD, -w / 2 + 0.03, -d, z, w / 2 - 0.03, 0, z + 0.025)
        out.append((z + 0.025, step - 0.025))
    return out


def books(m, x0, x1, z, h, seed, d=0.2):
    """A row of books, a few leaning."""
    x, i = x0, seed
    while x < x1 - 0.03:
        t = 0.028 + 0.012 * ((i * 5) % 4)
        hh = h * (0.62 + 0.07 * ((i * 3) % 4))
        m.cbox(pick(BRIGHT + ("8a5a2a", "e8dcc0"), i), x + t / 2, -0.03 - d / 2, z + hh / 2, t - 0.003, d, hh, ry=9 if i % 9 == 8 else 0)
        x += t + (0.02 if i % 9 == 8 else 0)
        i += 1


def folded(m, x0, x1, z, h, seed, cols=BATIK, d=0.28):
    """Folded cloth in piles."""
    n = max(1, round((x1 - x0) / 0.3))
    w = (x1 - x0) / n
    for i in range(n):
        k = 3 + (i + seed) % 3
        for j in range(k):
            t = min(0.06, h * 0.86 / 5)
            m.box(pick(cols, i * 5 + j + seed), x0 + w * i + 0.015, -d - 0.02 + 0.004 * (j % 2), z + j * t, x0 + w * (i + 1) - 0.015, -0.03, z + (j + 1) * t - 0.006)


def rolls(m, x0, x1, z, seed, cols=BATIK, r=0.062, rows=2, d=0.3):
    """Bolts of cloth lying with their ends to the customer."""
    n = int((x1 - x0) / (2 * r + 0.004))
    for j in range(rows):
        for i in range(n - j):
            m.cyl(pick(cols, i + j * 3 + seed), x0 + r + (2 * r + 0.004) * (i + j / 2), -d - 0.01, z + r + j * r * 1.74, r, d, seg=7, axis="y")


def jars(m, x0, x1, z, h, seed, cols, lid="d9a441", r=0.055):
    """Round jars with lids."""
    n = int((x1 - x0) / (2 * r + 0.025))
    w = (x1 - x0) / n
    for i in range(n):
        hh = min(h * 0.72, 0.2)
        x = x0 + w * (i + 0.5)
        m.cyl(pick(cols, i + seed), x, -0.15, z, r, hh, seg=8)
        m.cyl(c(lid), x, -0.15, z + hh, r * 0.86, 0.03, seg=8)


def bottles(m, x0, x1, z, seed, s=1.0):
    """Little perfume bottles with gold stoppers, two rows."""
    cols = ("d98a5a", "c9566f", "8a6fc9", "5aa6b5", "e8c46a", "7fb58a", "f0b8c8")
    n = int((x1 - x0) / (0.115 * s))
    for row, y in enumerate((-0.24, -0.11)):
        for i in range(n):
            x = x0 + 0.115 * s * (i + 0.5 + 0.25 * row)
            hh = (0.08 + 0.03 * ((i + row + seed) % 3)) * s
            if (i + row) % 2:
                m.cyl(pick(cols, i + row * 4 + seed), x, y, z, 0.034 * s, hh, r2=0.018 * s, seg=5)
            else:
                m.box(pick(cols, i + row * 4 + seed), x - 0.034 * s, y - 0.022 * s, z, x + 0.034 * s, y + 0.022 * s, z + hh)
            m.box(GOLD, x - 0.013 * s, y - 0.013 * s, z + hh, x + 0.013 * s, y + 0.013 * s, z + hh + 0.035 * s)


def boxes(m, x0, x1, z, h, seed, cols, w=0.13):
    """Small cartons, some two high, with a white label."""
    n = int((x1 - x0) / w)
    w = (x1 - x0) / n
    for i in range(n):
        two = (i + seed) % 3 == 0
        hh = h * (0.36 if two else 0.7)
        for k in range(2 if two else 1):
            m.box(pick(cols, i + seed + k * 3), x0 + w * i + 0.006, -0.25, z + k * hh, x0 + w * (i + 1) - 0.006, -0.05, z + (k + 1) * hh - 0.004)
            m.box(CREAM, x0 + w * i + 0.02, -0.253, z + k * hh + hh * 0.3, x0 + w * (i + 1) - 0.02, -0.25, z + k * hh + hh * 0.68)


@model("shelf_cloth", wall=True, ground=True, ao=0.5)
def shelf_cloth(m):
    """Bolts of batik above, folded lengths below."""
    for i, (z, h) in enumerate(frame(m)):
        if i % 2:
            rolls(m, -0.46, 0.46, z, i * 4)
        else:
            folded(m, -0.46, 0.46, z, h, i * 3)


@model("shelf_books", wall=True, ao=0.5)
def shelf_books(m):
    """A bookcase, full, two books lying across."""
    for i, (z, h) in enumerate(frame(m, rows=6)):
        books(m, -0.46, 0.34 if i % 2 else 0.46, z, h, i * 11)
        if i % 2:
            for k in range(3):
                m.box(pick(BRIGHT, i + k), 0.31, -0.24, z + 0.045 * k, 0.46, -0.05, z + 0.045 * k + 0.042)


def shoe(m, x, y, z, mat, s=1.0, strap=False):
    """One shoe or sandal, its toe to the customer."""
    if strap:
        m.box(c("6a4426"), x - 0.042 * s, y - 0.12 * s, z, x + 0.042 * s, y + 0.12 * s, z + 0.02)
        m.box(mat, x - 0.046 * s, y - 0.06 * s, z + 0.018, x + 0.046 * s, y - 0.025 * s, z + 0.055)
        m.box(mat, x - 0.046 * s, y + 0.045 * s, z + 0.018, x + 0.046 * s, y + 0.065 * s, z + 0.05)
        return
    prof = [(-0.13, 0), (0.12, 0), (0.12, 0.085), (0.05, 0.09), (0.0, 0.055), (-0.1, 0.045), (-0.135, 0.02)]
    m.prism(mat, [(y + a * s, z + b * s) for a, b in prof], x - 0.04 * s, x + 0.04 * s, plane="yz")
    m.box(CREAM, x - 0.043 * s, y - 0.137 * s, z, x + 0.043 * s, y + 0.123 * s, z + 0.014)


@model("shelf_shoes", wall=True, ao=0.5)
def shelf_shoes(m):
    """Pairs of shoes and sandals, boxes on the lowest board."""
    cols = ("8a4a2a", "2f3338", "b5653a", "c8453a", "2f5f9a", "e0a030", "5a3a24", "4f8f5a")
    for i, (z, h) in enumerate(frame(m)):
        if i == 0:
            boxes(m, -0.46, 0.46, z, h, 3, ("d98a4a", "8a9aa6", "c8453a", "e8dcc0"), w=0.3)
            continue
        for k in range(4):
            for s in (-1, 1):
                shoe(m, -0.345 + k * 0.23 + s * 0.05, -0.18, z, pick(cols, k + i * 4), strap=(k + i) % 2 == 0)


@model("shelf_jars", wall=True, ao=0.5)
def shelf_jars(m):
    """Jars of spices, honey, tea and dried fruit."""
    for i, (z, h) in enumerate(frame(m)):
        jars(m, -0.46, 0.46, z, h, i * 3, ("c9722a", "8a2f1f", "d9a42b", "5a7a3a", "e8c98a", "7a4a2a", "b5432f"), r=0.075 if i < 2 else 0.055)


@model("shelf_tins", wall=True, ao=0.5)
def shelf_tins(m):
    """A cafe's shelf: tins, stacked cups, bowls, a tray."""
    for i, (z, h) in enumerate(frame(m)):
        if i % 2:
            for k in range(6):
                x = -0.39 + k * 0.156
                for j in range(2 if k % 2 else 3):
                    m.cyl(CREAM if j % 2 else c("3a6a9a"), x, -0.16, z + j * 0.06, 0.036, 0.055, r2=0.05, seg=8)
        else:
            jars(m, -0.46, 0.46, z, h, i, ("c8453a", "e0a030", "2f7d5a", "e8dcc0"), lid="c9ccd0", r=0.07)


@model("shelf_bottles", wall=True, ao=0.4)
def shelf_bottles(m):
    """Attar and perfume bottles, the largest on top."""
    for i, (z, _h) in enumerate(frame(m, rows=6)):
        bottles(m, -0.46, 0.46, z, i * 2, 1.0 if i < 4 else 1.6)


@model("shelf_boxes", wall=True, ao=0.4)
def shelf_boxes(m):
    """A pharmacy's shelf: cartons and tubs."""
    for i, (z, h) in enumerate(frame(m, rows=6)):
        if i % 3 == 2:
            jars(m, -0.46, 0.46, z, h, i, ("ffffff", "e6eef2", "f2c84b", "5aa6b5"), lid="2f7d8f", r=0.045)
        else:
            boxes(m, -0.46, 0.46, z, h, i * 5, ("ffffff", "5aa6b5", "e6eef2", "4f8f5a", "e8743c", "2f5f9a"))


def bun(m, x, y, z, r, mat, sz=0.62):
    """A round bun."""
    m.ball(mat, x, y, z + r * sz * 0.7, r, 8, 5, sz)


@model("shelf_bread", wall=True, ao=0.5)
def shelf_bread(m):
    """Baker's shelves: loaves, buns, long sticks, a cake."""
    crust = ("c98a45", "b5722f", "dba35c")
    for i, (z, _h) in enumerate(frame(m)):
        m.box(c("d9b27a"), -0.45, -0.32, z, 0.45, -0.02, z + 0.03)
        zz = z + 0.03
        if i % 3 == 0:
            for k in range(4):
                x = -0.33 + k * 0.22
                m.box(pick(crust, k + i), x - 0.085, -0.29, zz, x + 0.085, -0.05, zz + 0.1, b=0.03)
        elif i % 3 == 1:
            for k in range(10):
                bun(m, -0.36 + (k % 5) * 0.18, -0.24 + 0.15 * (k // 5), zz, 0.075, pick(crust, k + i))
        else:
            for k in range(6):
                m.cyl(pick(crust, k), -0.4 + k * 0.155, -0.3, zz + 0.045, 0.045, 0.26, seg=7, axis="y")


def pot(m, x, y, z, s, mat, kind=0):
    """A turned pot: 0 round with a neck, 1 tall jar, 2 bowl."""
    prof = [[(0, 0), (0.06, 0), (0.1, 0.07), (0.085, 0.14), (0.045, 0.17), (0.06, 0.2), (0.045, 0.2), (0, 0.16)],
            [(0, 0), (0.055, 0), (0.075, 0.1), (0.07, 0.2), (0.04, 0.24), (0.05, 0.27), (0, 0.25)],
            [(0, 0), (0.05, 0), (0.105, 0.09), (0.095, 0.09), (0.05, 0.03), (0, 0.03)]][kind]
    m.lathe(mat, [(a * s, b * s) for a, b in prof], 10, cx=x, cy=y, cz=z)


@model("shelf_pots", wall=True, ao=0.5)
def shelf_pots(m):
    """Glazed bowls, jars and vases."""
    for i, (z, _h) in enumerate(frame(m, rows=4)):
        for k in range(4):
            pot(m, -0.34 + k * 0.227, -0.17, z, 1.0 if i else 1.25, pick(EARTH, k * 2 + i), (k + i) % 3)


@model("shelf_hats", wall=True, ao=0.5)
def shelf_hats(m):
    """Songkok, white kufi and embroidered caps on their boards, folded sarongs below."""
    cols = ("1c1c22", "f6f0e2", "1f3a2f", "2b2f5a", "f6f0e2", "5a1f2a")
    for i, (z, h) in enumerate(frame(m)):
        if i == 0:
            folded(m, -0.46, 0.46, z, h, 2)
            continue
        for k in range(4):
            x, mat = -0.345 + k * 0.23, pick(cols, k + i * 5)
            m.cyl(mat, x, -0.17, z, 0.09, 0.115, r2=0.08, seg=12)
            m.cyl(GOLD if (k + i) % 2 else CREAM, x, -0.17, z + 0.012, 0.0915, 0.02, r2=0.091, seg=12)


@model("shelf_toys", wall=True, ao=0.5)
def shelf_toys(m):
    """Blocks, balls, cars, boats, teddies and spinning tops."""
    for i, (z, h) in enumerate(frame(m, rows=4)):
        for k in range(4):
            x, y, a, b = -0.34 + k * 0.227, -0.18, pick(BRIGHT, k + i * 3), pick(BRIGHT, k + i * 3 + 2)
            kind = (k + i * 2) % 5
            if kind == 0:
                m.ball(a, x, y, z + 0.09, 0.09, 10, 7)
            elif kind == 1:
                m.box(a, x - 0.09, y - 0.05, z + 0.03, x + 0.09, y + 0.05, z + 0.085)
                m.box(b, x - 0.045, y - 0.045, z + 0.085, x + 0.05, y + 0.045, z + 0.14)
                for s in (-0.055, 0.055):
                    m.cyl(DARK, x + s, y - 0.056, z + 0.03, 0.03, 0.112, seg=8, axis="y")
            elif kind == 2:
                teddy(m, x, y, z, c("b5803f") if k % 2 else c("e8dcc0"))
            elif kind == 3:
                for j, (xx, zz) in enumerate(((-0.05, 0), (0.05, 0), (0, 0.09))):
                    m.box(pick(BRIGHT, j + i + k), x + xx - 0.044, y - 0.044, z + zz, x + xx + 0.044, y + 0.044, z + zz + 0.088)
            else:
                m.lathe(a, [(0, 0), (0.02, 0.02), (0.085, 0.1), (0.075, 0.12), (0.015, 0.13), (0.012, 0.19), (0, 0.19)], 10, cx=x, cy=y, cz=z)


def teddy(m, x, y, z, mat):
    """A sitting teddy bear."""
    m.ball(mat, x, y, z + 0.075, 0.065, 8, 6, 1.1)
    m.ball(mat, x, y - 0.005, z + 0.185, 0.055, 8, 6)
    for s in (-1, 1):
        m.ball(mat, x + s * 0.042, y, z + 0.235, 0.02, 6, 4)
        m.ball(mat, x + s * 0.05, y - 0.06, z + 0.03, 0.03, 6, 4)
        m.ball(mat, x + s * 0.065, y - 0.02, z + 0.115, 0.026, 6, 4)
    m.ball(CREAM, x, y - 0.045, z + 0.17, 0.022, 6, 4)


# ---------------------------------------------------------------------------------------------- racks, tables, walls
@model("rack_clothes", ao=0.5)
def rack_clothes(m):
    """A rail of baju, thobes and scarves, 1.2 m wide."""
    for s in (-1, 1):
        m.cyl(STEEL, s * 0.58, -0.3, 0, 0.014, 1.62, seg=6)
        m.box(STEEL, s * 0.58 - 0.015, -0.52, 0, s * 0.58 + 0.015, -0.08, 0.03)
    m.cyl(STEEL, -0.58, -0.3, 1.62, 0.014, 1.16, seg=6, axis="x")
    for i in range(8):
        x, mat, ln = -0.49 + i * 0.14, pick(BATIK + ("f6f0e2", "f6f0e2"), i), (0.72, 1.05, 0.86)[i % 3]
        ring = lambda w, z, t: [(x - t, -0.3 - w, z), (x + t, -0.3 - w, z), (x + t, -0.3 + w, z), (x - t, -0.3 + w, z)]  # noqa: E731
        m.loft(mat, [ring(0.05, 1.56, 0.012), ring(0.21, 1.47, 0.026), ring(0.2, 1.2, 0.032), ring(0.24, 1.5 - ln, 0.044)])
        m.sweep(STEEL, [(x, -0.3, 1.56), (x, -0.3, 1.63)], 0.005, 4)


def bins(m, cols, piece, w=1.2, n=3, seed=0):
    """A sloping table of boxes heaped with something, a cloth skirt under it (the date sellers' counters)."""
    m.box(c("@skirt=1f5f52"), -w / 2, -0.72, 0, w / 2, -0.02, 0.62)
    for i in range(n):
        for j in range(2):
            x0, x1 = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
            y0, y1 = -0.76 + 0.38 * j, -0.4 + 0.38 * j
            z0, z1 = 0.62 + 0.13 * j, 0.72 + 0.13 * j
            m.box(c("@bin=2f7f72"), x0, y0, z0 - 0.02, x1, y0 + 0.02, z1 + 0.03)
            for x in (x0, x1 - 0.015):
                m.prism(c("@bin=2f7f72"), [(y0, z0 - 0.02), (y1, z0 - 0.02), (y1, z1 + 0.11), (y0, z1 + 0.03)], x, x + 0.015, plane="yz")
            mat = pick(cols, i + j * n + seed)
            m.loft(mat, [[(x0 + 0.015, y0 + 0.02, z1), (x1 - 0.015, y0 + 0.02, z1), (x1 - 0.015, y1, z1 + 0.08), (x0 + 0.015, y1, z1 + 0.08)],
                         [(x0 + 0.1, y0 + 0.1, z1 + 0.07), (x1 - 0.1, y0 + 0.1, z1 + 0.07), (x1 - 0.1, y1 - 0.06, z1 + 0.14), (x0 + 0.1, y1 - 0.06, z1 + 0.14)]])
            for k in range(16):
                u, v = (k * 0.618 + i * 0.3) % 1, (k * 0.7549 + j * 0.4) % 1
                rise = 0.07 * min(1, 4 * min(u, 1 - u, v, 1 - v))
                piece(m, mat, x0 + 0.03 + (x1 - x0 - 0.06) * u, y0 + 0.04 + (y1 - y0 - 0.06) * v, z1 + 0.08 * v + rise, k)
    m.box(c("@skirt=1f5f52"), -w / 2, -0.4, 0.6, w / 2, -0.0, 0.73)


def date_(m, mat, x, y, z, k):
    m.cbox(mat, x, y, z + 0.008, 0.045, 0.024, 0.022, rz=k * 47)


@model("bins_dates", ao=0.4)
def bins_dates(m):
    """Six kinds of dates in sloping boxes, a set of scales."""
    bins(m, ("4a2a18", "8a5a24", "6a3a1c", "b5803a", "3a2014", "9a6a30"), date_)
    m.box(c("3a6a9a"), -0.14, -0.3, 0.86, 0.14, -0.06, 0.98)
    m.cyl(STEEL, 0, -0.18, 0.98, 0.13, 0.02, r2=0.16, seg=12)


@model("bins_nuts", ao=0.4)
def bins_nuts(m):
    """Nuts, sweets and dried fruit in the same boxes."""
    bins(m, ("d9b27a", "e8743c", "c98f5a", "8fae5a", "e8dcc0", "c9455a"), date_, seed=2)


@model("bins_beads", ao=0.4)
def bins_beads(m):
    """Prayer beads, little boxes and bracelets."""
    bins(m, ("2f5f52", "5a2f6a", "7a2a2a", "2f3b5a", "3a3a3a", "6a4a24"), lambda *_: None)
    for i in range(12):
        x, y, z = -0.5 + (i % 6) * 0.2, -0.6 + 0.38 * (i // 6), 0.84 + 0.13 * (i // 6)
        m.lathe(pick(("d9a441", "e8dcc0", "4f8f8a", "b5432f", "2f3338"), i), [(0.045, 0), (0.06, 0.012), (0.075, 0)], 10, cx=x, cy=y, cz=z)


@model("sacks_spice", ao=0.5)
def sacks_spice(m):
    """Six open sacks with cones of spice, buds and herbs, 1.2 m wide."""
    cols = ("d9641f", "8a2f3f", "c9a23a", "5f7f3a", "a86fb5", "7a3f1f")
    for i in range(6):
        x, y, r = -0.4 + (i % 3) * 0.4, -0.55 + 0.36 * (i // 3), 0.175
        z = 0.42 + 0.2 * (i // 3)
        m.cyl(pick(("d9c8a0", "c9b48a"), i), x, y, 0, r * 0.92, z, r2=r, seg=11)
        m.lathe(CREAM, [(r * 0.9, z - 0.02), (r * 1.06, z - 0.02), (r * 1.08, z + 0.03), (r * 0.94, z + 0.035)], 11, cx=x, cy=y)
        m.lathe(c(cols[i]), [(r * 0.96, z), (r * 0.6, z + 0.1), (r * 0.18, z + 0.19), (0, z + 0.205)], 11, cx=x, cy=y)


@model("rugs_wall", wall=True, ground=False, ao=0.5)
def rugs_wall(m):
    """Two carpets hung on the wall, 1.9 m wide, 1.9 m high, and rolled ones standing at the side."""
    for s, a, b, e in ((-1, "8a2430", "e8cfa0", "2b3f6a"), (1, "1f4f5a", "e8b46a", "8a2f2f")):
        x = s * 0.42 - 0.12
        rug(m, x, -0.02, 0.15, 0.78, 1.8, a, b, e)
    for k in range(3):
        m.cyl(pick(BATIK, k + 1), 0.8 + (k % 2) * 0.12, -0.12 - 0.14 * k, 0, 0.075, 1.5 - 0.12 * k, seg=9)


def rug(m, x, y, z, w, h, a, b, e):
    """A hanging carpet: border, field, medallion and corner pieces, a fringe."""
    m.box(c(a), x - w / 2, y - 0.015, z, x + w / 2, y, z + h)
    m.box(c(b), x - w / 2 + 0.06, y - 0.019, z + 0.06, x + w / 2 - 0.06, y - 0.015, z + h - 0.06)
    m.box(c(e), x - w / 2 + 0.1, y - 0.023, z + 0.1, x + w / 2 - 0.1, y - 0.019, z + h - 0.1)
    cz = z + h / 2
    for r, col, o in ((0.3, a, 0.027), (0.22, b, 0.031), (0.13, e, 0.035)):
        m.prism(c(col), [(x - r * w, cz), (x, cz - r * h * 0.62), (x + r * w, cz), (x, cz + r * h * 0.62)], y - o, y - o + 0.004)
    for sx in (-1, 1):
        for sz in (-1, 1):
            px, pz = x + sx * (w / 2 - 0.1), cz + sz * (h / 2 - 0.1)
            m.prism(c(a), [(px, pz), (px - sx * 0.2, pz), (px, pz - sz * 0.26)], y - 0.027, y - 0.023)
    for k in range(9):
        m.box(CREAM, x - w / 2 + 0.02 + k * (w - 0.06) / 8, y - 0.012, z - 0.06, x - w / 2 + 0.04 + k * (w - 0.06) / 8, y - 0.004, z)


@model("mats_stack", ao=0.5)
def mats_stack(m):
    """Prayer mats folded in piles, one spread over the front, 1.2 m wide."""
    for i in range(3):
        for j in range(6 + i % 2):
            m.box(pick(("1f5a4a", "7a2a2a", "2f3b6a", "8a6a2a", "5a2f6a"), i * 3 + j), -0.58 + i * 0.4, -0.52, j * 0.085, -0.22 + i * 0.4, -0.04, j * 0.085 + 0.078, b=0.015)


@model("hang_lanterns", ground=False, ao=0.3)
def hang_lanterns(m):
    """Seven coloured glass and brass lanterns on chains from a beam at z = 0 (hung from the ceiling), 1.9 m wide."""
    m.box(WOOD2, -0.95, -0.03, -0.04, 0.95, 0.03, 0)
    cols = ("e8743c", "3fa0b5", "e0b030", "b5456f", "5a9a5a", "6a5fc0", "e8dcc0")
    for i in range(7):
        x, ln, r = -0.81 + i * 0.27, (0.34, 0.62, 0.44)[i % 3], (0.1, 0.085, 0.12)[i % 3]
        m.sweep(GOLD, [(x, 0, -0.04), (x, 0, -ln)], 0.005, 4)
        m.lathe(GOLD, [(0, -0.07), (r * 0.72, -0.07), (r * 0.5, -0.05), (0.012, 0)], 9, cx=x, cz=-ln)
        m.lathe(c(cols[i]), [(r * 0.5, -0.07 - r * 1.9), (r * 0.98, -0.07 - r * 1.2), (r, -0.07 - r * 0.7), (r * 0.7, -0.07)], 9, cx=x, cz=-ln)
        m.lathe(GOLD, [(0, -0.16 - r * 2), (r * 0.3, -0.1 - r * 2), (r * 0.52, -0.07 - r * 1.86)], 9, cx=x, cz=-ln)
        m.lathe(GOLD, [(r * 1.0, -0.085 - r * 1.0), (r * 1.03, -0.075 - r * 0.85), (r * 1.01, -0.062 - r * 0.72)], 9, cx=x, cz=-ln)


@model("frames_wall", wall=True, ground=False, ao=0.3)
def frames_wall(m):
    """Nine framed pictures on a wall, 1.8 m wide, 1.6 m high: boats, hills, tiles and plain colour."""
    sky, sea = c("a9d4e8"), c("3f86a8")
    for i in range(9):
        w, h = ((0.5, 0.42), (0.42, 0.5), (0.54, 0.4))[i % 3]
        x, z = -0.6 + (i % 3) * 0.6, 0.27 + (i // 3) * 0.55
        m.box(WOOD2 if i % 2 else GOLD, x - w / 2, -0.03, z - h / 2, x + w / 2, 0, z + h / 2)
        m.box(CREAM, x - w / 2 + 0.03, -0.034, z - h / 2 + 0.03, x + w / 2 - 0.03, -0.03, z + h / 2 - 0.03)
        a, b, y = w / 2 - 0.075, h / 2 - 0.075, -0.038
        m.box(sky if i % 3 else c(BATIK[i % 8]), x - a, y, z - b, x + a, -0.034, z + b)
        if i % 3 == 1:
            m.box(sea, x - a, y - 0.003, z - b, x + a, y, z - b * 0.2)
            m.prism(CREAM, [(x - 0.05, z - b * 0.1), (x + 0.07, z - b * 0.1), (x - 0.05, z + b * 0.75)], y - 0.006, y - 0.003)
            m.prism(WOOD2, [(x - 0.09, z - b * 0.12), (x + 0.1, z - b * 0.12), (x + 0.06, z - b * 0.36), (x - 0.06, z - b * 0.36)], y - 0.006, y - 0.003)
        elif i % 3 == 2:
            m.prism(c("4f8f5a"), [(x - a, z - b), (x + a, z - b), (x + a, z - b * 0.2), (x + a * 0.3, z + b * 0.35), (x - a * 0.35, z - b * 0.3), (x - a, z)], y - 0.003, y)
        else:
            m.prism(c("e0a030"), [(x - a * 0.7, z), (x, z - b * 0.8), (x + a * 0.7, z), (x, z + b * 0.8)], y - 0.003, y)
            m.prism(CREAM, [(x - a * 0.35, z), (x, z - b * 0.4), (x + a * 0.35, z), (x, z + b * 0.4)], y - 0.006, y - 0.003)


@model("easel", ao=0.5)
def easel(m):
    """A painter's easel with a half-finished kite picture, a stool with pots of paint."""
    for a, b in (((-0.3, -0.62, 0), (-0.05, -0.36, 1.75)), ((0.3, -0.62, 0), (0.05, -0.36, 1.75)), ((0, -0.02, 0), (0, -0.33, 1.7))):
        m.sweep(WOOD, [a, b], 0.018, 5)
    m.box(WOOD, -0.36, -0.6, 0.74, 0.36, -0.5, 0.78)
    with m.at(0, -0.57, 0.78, rx=-12):
        m.box(CREAM, -0.34, -0.015, 0, 0.34, 0.01, 0.8)
        m.box(c("bfe0ee"), -0.3, -0.018, 0.04, 0.3, -0.015, 0.76)
        for x, z, col in ((-0.1, 0.5, "c8453a"), (0.14, 0.34, "e0a030")):
            m.prism(c(col), [(x - 0.09, z), (x, z - 0.13), (x + 0.09, z), (x, z + 0.1)], -0.021, -0.018)
            m.sweep(DARK, [(x, -0.02, z - 0.13), (x + 0.04, -0.02, z - 0.2), (x, -0.02, z - 0.28)], 0.004, 4)
    m.cyl(WOOD2, 0.55, -0.42, 0, 0.14, 0.45, seg=9)
    for i, col in enumerate(("c8453a", "e0a030", "2f7d8f", "4f8f5a")):
        m.cyl(c(col), 0.55 + 0.07 * math.cos(i * TAU / 4), -0.42 + 0.07 * math.sin(i * TAU / 4), 0.45, 0.035, 0.07, seg=7)


@model("bicycle", ao=0.4)
def bicycle(m):
    """A town bicycle on its stand, along x, 1.65 m long, wheels 0.66 m."""
    frame_, y = c("@bike=2f7d8f"), -0.3
    for x in (-0.52, 0.52):
        with m.at(x, y, 0.33, rx=90):
            m.lathe(DARK, [(0.3, -0.018), (0.33, -0.012), (0.33, 0.012), (0.3, 0.018), (0.3, -0.018)], 18)
            m.lathe(STEEL, [(0.285, -0.008), (0.3, -0.008), (0.3, 0.008), (0.285, 0.008), (0.285, -0.008)], 18)
            m.cyl(STEEL, 0, 0, -0.04, 0.02, 0.08, seg=6)
            for k in range(4):
                a = k * TAU / 8
                m.sweep(STEEL, [(-0.29 * math.cos(a), -0.29 * math.sin(a), 0), (0.29 * math.cos(a), 0.29 * math.sin(a), 0)], 0.003, 3)
    p = dict(rear=(-0.52, y, 0.33), crank=(-0.08, y, 0.3), seat=(-0.2, y, 0.8), head=(0.34, y, 0.82), front=(0.52, y, 0.33))
    for a, b in (("rear", "crank"), ("rear", "seat"), ("crank", "seat"), ("crank", "head"), ("seat", "head"), ("head", "front")):
        m.sweep(frame_, [p[a], p[b]], 0.017, 6)
    m.sweep(STEEL, [(-0.2, y, 0.8), (-0.23, y, 0.92)], 0.012, 5)
    m.box(c("6a4426"), -0.35, y - 0.06, 0.91, -0.1, y + 0.06, 0.96, b=0.02)
    m.sweep(STEEL, [(0.34, y, 0.82), (0.31, y, 0.98)], 0.012, 5)
    m.sweep(STEEL, [(0.2, y - 0.27, 0.99), (0.31, y - 0.2, 1.0), (0.31, y + 0.2, 1.0), (0.2, y + 0.27, 0.99)], 0.011, 5)
    m.box(WOOD, 0.42, y - 0.15, 0.72, 0.68, y + 0.15, 0.93)
    m.cyl(STEEL, -0.08, y - 0.05, 0.3, 0.07, 0.1, seg=10, axis="y")
    m.sweep(DARK, [(-0.3, y, 0.33), (-0.36, y - 0.14, 0)], 0.01, 4)


@model("tyres_wall", wall=True, ground=False, ao=0.4)
def tyres_wall(m):
    """Wheels, a pump and tools hung on a pegboard, 1.8 m wide, 1.3 m high."""
    m.box(c("d9b27a"), -0.9, -0.02, 0, 0.9, 0, 1.3)
    for x, z, r in ((-0.52, 0.72, 0.31), (0.14, 0.86, 0.25), (0.64, 0.42, 0.2)):
        with m.at(x, -0.05, z, rx=90):
            m.lathe(DARK, [(r - 0.035, -0.02), (r, -0.014), (r, 0.014), (r - 0.035, 0.02), (r - 0.035, -0.02)], 16)
            m.lathe(STEEL, [(r - 0.05, 0.004), (r - 0.036, 0.004), (r - 0.036, 0.012), (r - 0.05, 0.012)], 16)
    for i in range(5):
        x = 0.02 + i * 0.09
        m.box(pick(BRIGHT, i), x - 0.014, -0.045, 0.14, x + 0.014, -0.02, 0.28)
        m.box(STEEL, x - 0.007, -0.04, 0.28, x + 0.007, -0.025, 0.42)
    m.cyl(c("c8453a"), -0.1, -0.06, 0.05, 0.025, 0.42, seg=7)


# ---------------------------------------------------------------------------------------------- counters
def till(m, x, y, z):
    """A small till with its screen to the keeper, and a card reader."""
    m.box(DARK, x - 0.17, y - 0.14, z, x + 0.17, y + 0.16, z + 0.1)
    with m.at(x, y + 0.02, z + 0.1, rx=-18):
        m.box(DARK, -0.15, -0.02, 0, 0.15, 0.01, 0.2)
    m.box(c("dfe6e8"), x - 0.32, y - 0.12, z, x - 0.24, y + 0.02, z + 0.035)


@model("counter_shop", ao=0.6)
def counter_shop(m):
    """A panelled wooden counter 1.7 x 0.6 x 0.95 m with a till, paper bags and a little plant."""
    m.box(c("@counter=8a5a34"), -0.85, -0.6, 0.08, 0.85, 0, 0.9)
    m.box(DARK, -0.82, -0.56, 0, 0.82, -0.03, 0.08)
    m.box(c("@top=d9b27a"), -0.9, -0.65, 0.9, 0.9, 0.03, 0.95)
    for i in range(4):
        x = -0.63 + i * 0.42
        m.box(c("@panel=a8743f"), x - 0.17, -0.615, 0.2, x + 0.17, -0.6, 0.78)
    till(m, 0.42, -0.28, 0.95)
    for i in range(3):
        m.box(c("e8d3a4"), -0.72 + 0.03 * i, -0.45 + 0.09 * i, 0.95, -0.5 + 0.03 * i, -0.4 + 0.09 * i, 1.22 - 0.02 * i)
    m.cyl(c("f0e8d8"), -0.2, -0.42, 0.95, 0.06, 0.1, r2=0.07, seg=8)
    for a in range(6):
        t = a * TAU / 6
        m.sweep(c("5f9a4a"), [(-0.2, -0.42, 1.04), (-0.2 + 0.05 * math.cos(t), -0.42 + 0.05 * math.sin(t), 1.16), (-0.2 + 0.11 * math.cos(t), -0.42 + 0.11 * math.sin(t), 1.17)], 0.012, 4)


@model("counter_plain", ao=0.6)
def counter_plain(m):
    """A tiled worktop 2.6 x 0.7 x 1.0 m for the kitchen stations of the cafes."""
    m.box(c("@counter=2f7d8f"), -1.3, -0.68, 0.08, 1.3, 0, 0.94)
    m.box(DARK, -1.26, -0.62, 0, 1.26, -0.03, 0.08)
    m.box(c("e8e6e0"), -1.34, -0.74, 0.94, 1.34, 0.02, 1.0)
    for i in range(9):
        for j in range(2):
            x, z = -1.16 + i * 0.29, 0.31 + j * 0.36
            m.box(c("@tile=f3ead6"), x - 0.125, -0.69, z - 0.16, x + 0.125, -0.68, z + 0.16)
            m.prism(c("@mark=d99a2b"), [(x - 0.09, z), (x, z - 0.12), (x + 0.09, z), (x, z + 0.12)], -0.693, -0.69)


def case(m, w=1.7):
    """A glass showcase on a wooden base; its two boards are at z = 0.46 and 0.72."""
    m.box(c("@counter=5a3a24"), -w / 2, -0.55, 0, w / 2, 0, 0.42)
    m.box(CREAM, -w / 2 + 0.03, -0.53, 0.42, w / 2 - 0.03, -0.02, 0.46)
    m.box(CREAM, -w / 2 + 0.03, -0.32, 0.7, w / 2 - 0.03, -0.02, 0.72)
    m.box(c("eaf2f2"), -w / 2, -0.03, 0.42, w / 2, 0, 0.98)
    for s in (-1, 1):
        for y in (-0.55, -0.02):
            m.box(GOLD, s * (w / 2 - 0.01) - 0.012, y, 0.42, s * (w / 2 - 0.01) + 0.012, y + 0.024, 0.98)
    for y in (-0.55, -0.026):
        m.box(GOLD, -w / 2, y, 0.965, w / 2, y + 0.026, 0.99)
    m.box(c("@top=d9b27a"), -w / 2, -0.26, 0.99, w / 2, 0.02, 1.02)
    till(m, w / 2 - 0.3, -0.12, 1.02)


@model("case_gold", ao=0.35)
def case_gold(m):
    """Necklaces on velvet stands, rings and bangles in the glass case."""
    case(m)
    for i in range(6):
        x = -0.68 + i * 0.27
        velvet = c("5a1f2f") if i % 2 else c("1f2f4a")
        m.prism(velvet, [(x - 0.09, 0.46), (x + 0.09, 0.46), (x + 0.05, 0.66), (x - 0.05, 0.66)], -0.46, -0.4)
        m.sweep(GOLD, [(x + 0.045 * k, -0.468, 0.64 - 0.13 * (1 - k * k)) for k in (-1, -0.6, -0.2, 0.2, 0.6, 1)], 0.008, 5)
        m.ball(GOLD, x, -0.47, 0.5, 0.016, 6, 4)
        m.box(velvet, x - 0.1, -0.3, 0.72, x + 0.1, -0.06, 0.75)
        for k in range(3):
            m.lathe(GOLD, [(0.018, 0), (0.026, 0.008), (0.034, 0)], 9, cx=x - 0.06 + 0.06 * k, cy=-0.18, cz=0.752)


@model("case_attar", ao=0.35)
def case_attar(m):
    """Attar bottles in the glass case."""
    case(m)
    with m.at(0, -0.2, 0):
        bottles(m, -0.78, 0.78, 0.46, 1, 1.3)
    bottles(m, -0.78, 0.78, 0.72, 4, 1.2)


@model("case_cakes", ao=0.35)
def case_cakes(m):
    """Cakes, tarts and sweets in the glass case."""
    case(m)
    icing = ("f3c4d0", "fbf4e6", "6a3f24", "e8d06a", "bfe0c8")
    for i in range(5):
        x = -0.66 + i * 0.33
        m.cyl(c("d9a566"), x, -0.38, 0.46, 0.11, 0.05, seg=12)
        m.cyl(pick(icing, i), x, -0.38, 0.51, 0.112, 0.06, r2=0.105, seg=12)
        for k in range(5):
            m.ball(c("c8453a") if i % 2 else CREAM, x + 0.07 * math.cos(k * TAU / 5), -0.38 + 0.07 * math.sin(k * TAU / 5), 0.58, 0.018, 6, 4)
    for i in range(12):
        x = -0.72 + i * 0.13
        m.cyl(c("c98a45"), x, -0.2, 0.72, 0.045, 0.03, r2=0.055, seg=8)
        m.ball(pick(icing + ("c8453a",), i), x, -0.2, 0.755, 0.04, 7, 4, 0.7)


@model("case_ice", ao=0.4)
def case_ice(m):
    """An ice cream chest, 1.7 m wide: ten tubs, a stack of cones, sprinkles, a giant cone on the end."""
    m.box(c("@counter=f3c4d0"), -0.85, -0.7, 0, 0.85, 0, 0.86, b=0.02)
    m.box(CREAM, -0.85, -0.72, 0.3, 0.85, -0.7, 0.36)
    m.box(c("dfe6e8"), -0.8, -0.66, 0.86, 0.8, -0.2, 0.9)
    m.box(CREAM, -0.85, -0.2, 0.86, 0.85, 0.02, 1.05)
    for i in range(10):
        x, y = -0.64 + (i % 5) * 0.32, -0.54 + 0.22 * (i // 5)
        mat = c(("f7a8c0", "8a5a34", "fbf0c8", "a8d8a0", "e8743c", "c9b0e8", "f2d24a", "f6f0e2", "d9455a", "8fd0d8")[i])
        m.ball(mat, x, y, 0.9, 0.12, 10, 5, 0.55)
        m.ball(mat, x + 0.04, y - 0.02, 0.94, 0.06, 8, 5, 0.7)
    for i in range(3):
        m.cyl(c("d9a566"), -0.62 + 0.12 * i, -0.1, 1.05, 0.03, 0.2, r2=0.05, seg=8)
    m.lathe(c("d9a566"), [(0, 1.05), (0.09, 1.4), (0, 1.4)], 10, cx=0.6, cy=-0.1)
    for z, r, col in ((1.42, 0.11, "f7a8c0"), (1.54, 0.09, "fbf0c8"), (1.64, 0.065, "8a5a34")):
        m.ball(c(col), 0.6, -0.1, z, r, 10, 6, 0.85)


# ---------------------------------------------------------------------------------------------- cafe, salon, inn, plants
@model("kopi_table", ao=0.6)
def kopi_table(m):
    """A round marble-topped kopitiam table with cups on it, 0.7 m across (the chairs are kopi_chair)."""
    m.cyl(c("f0ece4"), 0, 0, 0.72, 0.36, 0.035, seg=18)
    m.cyl(WOOD2, 0, 0, 0.69, 0.33, 0.03, seg=14)
    m.lathe(WOOD2, [(0.2, 0), (0.18, 0.05), (0.06, 0.12), (0.045, 0.4), (0.09, 0.69), (0, 0.69), (0, 0)], 9)
    for a, col in ((0.6, "3a6a9a"), (3.4, "4f8f5a")):
        x, y = 0.2 * math.cos(a), 0.2 * math.sin(a)
        m.cyl(CREAM, x, y, 0.755, 0.07, 0.012, seg=10)
        m.cyl(c(col), x, y, 0.767, 0.032, 0.06, r2=0.045, seg=9)
        m.cyl(c("5a3420"), x, y, 0.822, 0.04, 0.004, seg=9)


@model("kopi_chair", ao=0.5)
def kopi_chair(m):
    """A bentwood cafe chair, its seat 0.45 m up, facing -Y."""
    m.cyl(WOOD, 0, 0, 0.43, 0.2, 0.03, seg=14)
    for a in (45, 135, 225, 315):
        x, y = math.cos(math.radians(a)), math.sin(math.radians(a))
        m.sweep(WOOD2, [(0.14 * x, 0.14 * y, 0.43), (0.2 * x, 0.2 * y, 0)], 0.014, 5)
    pts = [(-0.17, 0.12, 0.44), (-0.18, 0.19, 0.7), (-0.1, 0.21, 0.88), (0.1, 0.21, 0.88), (0.18, 0.19, 0.7), (0.17, 0.12, 0.44)]
    m.sweep(WOOD2, pts, 0.014, 5)
    m.sweep(WOOD2, [(-0.09, 0.14, 0.45), (-0.07, 0.2, 0.76), (0.07, 0.2, 0.76), (0.09, 0.14, 0.45)], 0.011, 5)


@model("salon_place", ao=0.6)
def salon_place(m):
    """A barber's place on the wall: a lit mirror, a shelf with bottles and combs, a big chair on a chrome foot."""
    m.box(WOOD2, -0.5, -0.04, 0.95, 0.5, 0, 2.0)
    m.box(c("cfe3ea"), -0.44, -0.045, 1.02, 0.44, -0.04, 1.94)
    for s in (-1, 1):
        m.box(c("fff4dc"), s * 0.47 - 0.02, -0.06, 1.05, s * 0.47 + 0.02, -0.04, 1.9)
    m.box(c("f0ece4"), -0.55, -0.32, 0.86, 0.55, 0, 0.92)
    m.box(WOOD, -0.5, -0.28, 0.5, 0.5, 0, 0.86)
    bottles(m, -0.46, 0.1, 0.92, 2, 1.5)
    red = c("@chair=b5323a")
    m.cyl(STEEL, 0, -1.0, 0, 0.27, 0.04, seg=14)
    m.cyl(STEEL, 0, -1.0, 0.04, 0.05, 0.36, seg=8)
    m.box(red, -0.27, -1.26, 0.4, 0.27, -0.74, 0.54, b=0.03)
    with m.at(0, -1.22, 0.52, rx=8):
        m.box(red, -0.26, -0.1, 0, 0.26, 0.0, 0.62, b=0.03)
        m.box(red, -0.14, -0.1, 0.66, 0.14, -0.02, 0.84, b=0.03)
    for s in (-1, 1):
        m.box(CREAM, s * 0.31 - 0.04, -1.2, 0.66, s * 0.31 + 0.04, -0.8, 0.71, b=0.015)
        m.box(STEEL, s * 0.31 - 0.015, -1.02, 0.44, s * 0.31 + 0.015, -0.98, 0.66)


@model("inn_keys", wall=True, ground=False, ao=0.4)
def inn_keys(m):
    """The key rack behind an inn's desk, 1.6 m wide: pigeon-holes with keys and letters, a round clock over it."""
    m.box(WOOD2, -0.8, -0.03, 0, 0.8, 0, 0.9)
    for i in range(7):
        m.box(WOOD, -0.8 + i * 0.26, -0.16, 0, -0.76 + i * 0.26, -0.03, 0.9)
    for j in range(4):
        m.box(WOOD, -0.8, -0.16, j * 0.287, 0.8, -0.03, j * 0.287 + 0.03)
    for k in range(18):
        x, z = -0.65 + (k % 6) * 0.26, 0.05 + 0.287 * (k // 6)
        if k % 4 == 1:
            m.cbox(CREAM, x, -0.1, z + 0.08, 0.012, 0.11, 0.15, ry=14)
        elif k % 5:
            m.box(GOLD, x - 0.008, -0.15, z + 0.06, x + 0.008, -0.14, z + 0.16)
            m.box(pick(BRIGHT, k), x - 0.025, -0.152, z + 0.01, x + 0.025, -0.138, z + 0.07)
    with m.at(0, -0.02, 1.25, rx=90):
        m.cyl(WOOD2, 0, 0, 0, 0.21, 0.04, seg=18)
        m.cyl(CREAM, 0, 0, 0.04, 0.18, 0.006, seg=18)
    m.box(DARK, -0.008, -0.07, 1.25, 0.008, -0.066, 1.39)
    m.box(DARK, 0, -0.07, 1.242, 0.1, -0.066, 1.258)


@model("sofa", ao=0.6)
def sofa(m):
    """A two-seat rattan sofa with cushions, 1.4 m wide, its seat 0.42 m up."""
    m.box(WOOD, -0.7, -0.72, 0.12, 0.7, -0.02, 0.3, b=0.02)
    for x in (-0.62, 0.62):
        for y in (-0.66, -0.08):
            m.cyl(WOOD2, x, y, 0, 0.03, 0.12, seg=6)
    m.box(c("@cushion=2f7d8f"), -0.6, -0.7, 0.3, -0.005, -0.18, 0.43, b=0.035)
    m.box(c("@cushion=2f7d8f"), 0.005, -0.7, 0.3, 0.6, -0.18, 0.43, b=0.035)
    m.box(WOOD, -0.7, -0.14, 0.3, 0.7, -0.02, 0.86, b=0.03)
    for s in (-1, 1):
        m.box(WOOD, s * 0.65 - 0.05, -0.72, 0.3, s * 0.65 + 0.05, -0.1, 0.6, b=0.025)
        with m.at(s * 0.3, -0.2, 0.44, rx=12):
            m.box(c("e8c46a") if s < 0 else c("c8653a"), -0.18, -0.07, 0, 0.18, 0.05, 0.34, b=0.04)


def leafy(m, x, y, z, r, n, mat, lift=0.9):
    """A pot plant's leaves: n blades that rise and bend outwards."""
    for i in range(n):
        a = i * TAU / n + (i % 2) * 0.3
        ca, sa, k = math.cos(a), math.sin(a), r * (0.8 + 0.3 * (i % 3) / 2)
        pts = [(x, y, z), (x + ca * k * 0.45, y + sa * k * 0.45, z + k * lift), (x + ca * k, y + sa * k, z + k * lift * 0.8)]
        w = r * 0.16
        prev = None
        for (px, py, pz), ww in zip(pts, (0.4, 1.0, 0.1)):
            now = ((px - sa * w * ww, py + ca * w * ww, pz), (px + sa * w * ww, py - ca * w * ww, pz))
            if prev:
                m.quad(mat, prev[0], prev[1], now[1], now[0], both=True)
            prev = now


@model("plants_steps", ao=0.5)
def plants_steps(m):
    """Pot plants on three steps, 1.2 m wide: palms, ferns, flowers and a cactus."""
    greens = ("5f9a4a", "3f7f3a", "7ab04a", "4f8f5a")
    for j in range(3):
        m.box(WOOD, -0.6, -0.78 + j * 0.26, 0.2 * j, 0.6, -0.52 + j * 0.26, 0.2 * j + 0.2)
        for i in range(4):
            x, y, z = -0.45 + i * 0.3, -0.65 + j * 0.26, 0.2 * j + 0.2
            m.cyl(pick(("b5653a", "3f7f78", "f0e8d8", "d99a2b"), i + j * 3), x, y, z, 0.07, 0.13, r2=0.09, seg=9)
            m.cyl(c("4a3424"), x, y, z + 0.122, 0.082, 0.006, seg=9)
            if (i + j) % 4 == 3:
                m.ball(c("4f8f5a"), x, y, z + 0.2, 0.07, 8, 6, 1.3)
                m.ball(c("e8567a"), x, y, z + 0.3, 0.025, 6, 4)
            else:
                leafy(m, x, y, z + 0.12, 0.17 + 0.03 * j, 7, pick(greens, i + j))
                if (i + j) % 4 == 1:
                    for k in range(5):
                        m.ball(pick(("e8567a", "f2c84b", "ffffff"), i), x + 0.08 * math.cos(k * 1.26), y + 0.08 * math.sin(k * 1.26), z + 0.29, 0.03, 6, 4)


@model("kites_wall", wall=True, ground=False, ao=0.3)
def kites_wall(m):
    """Three moon kites (wau) on a wall, 1.9 m wide, 1.7 m high."""
    for x, z, s, a, b in ((-0.55, 0.95, 1.0, "c8453a", "f2c84b"), (0.5, 1.05, 0.9, "2f7d8f", "f6f0e2"), (0.05, 0.35, 0.62, "4f8f5a", "e8743c")):
        wing = [(x + s * 0.44 * math.cos(math.radians(t)), z + s * (0.17 + 0.2 * math.sin(math.radians(t)) * (1 if t < 180 else 0.75))) for t in range(0, 360, 24)]
        m.prism(c(a), wing, -0.02, -0.008)
        moon = [(x + s * 0.3 * math.cos(math.radians(t)), z - s * 0.24 + s * 0.24 * math.sin(math.radians(t))) for t in range(180, 361, 18)]
        inner = [(x + s * 0.17 * math.cos(math.radians(t)), z - s * 0.2 + s * 0.12 * math.sin(math.radians(t))) for t in range(360, 179, -18)]
        m.prism(c(a), moon + inner, -0.02, -0.008)
        m.box(WOOD2, x - 0.012 * s, -0.03, z - 0.5 * s, x + 0.012 * s, -0.018, z + 0.44 * s)
        for k, r in ((0, 0.12), (1, 0.07), (-1, 0.07)):
            px, pz = x + k * 0.23 * s, z + 0.17 * s
            m.prism(c(b), [(px - r * s, pz), (px, pz - r * s), (px + r * s, pz), (px, pz + r * s)], -0.026, -0.02)
