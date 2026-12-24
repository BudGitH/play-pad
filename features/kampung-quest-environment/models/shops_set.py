"""Shop furniture and goods for the shops of both cities (PLAY-033): filled shelf units, sloping bins, racks, counters.
A room is put together from these by the game (world/shop-room.js), so twenty kinds of shop share about thirty pieces.
Every piece stands on z = 0 with its back on y = 0 and faces -Y. All of it is the one material "shop" (lit from inside,
one draw call), colours per vertex, with pictures from the game's shop sheet where a part names one: `pic(colour, picture)`
(wood grain, batik, book spines, cartons, wicker: world/shop-art.js). The rooms round them are in shopfit_set.py and the
game's world/shop-finish.js. References: date and spice stalls, an old bookshop, lantern and cloth shops (reference.md)."""
import math

from envkit import TAU, model


def c(h):
    """The shop material in a colour."""
    return "shop:" + h


def pic(h, picture):
    """The shop material with a picture of the shop sheet, tinted."""
    return f"shop:{h}|{picture}"


SHELF = "@shelf=8a5a34"  # the shop's own wood: recoloured per trade (world/shop-trades.js)
WOOD, WOOD2 = c(SHELF), c("6a4428")
GRAIN, GRAIN2 = pic(SHELF, "wood"), pic("6a4428", "wood")
STEEL, GOLD, CREAM, DARK = c("c9ccd0"), c("d9a441"), c("f6f0e2"), c("2f3338")
BRIGHT = ("b5473a", "2f6f80", "d0983a", "4a7f52", "6a4a86", "c06a34", "33588a", "a94f76")
BATIK = ("8a3a28", "24506a", "c98f35", "4f2f60", "2b6a52", "74283e", "e0d0a8", "33456f")
EARTH = ("b5653a", "8a4a2a", "d9a066", "3f7f78", "c98f5a", "e8dcc0")


def pick(seq, i):
    """A colour of a list, shuffled the same way every time."""
    return c(seq[(i * 7 + i // 3) % len(seq)])


# ---------------------------------------------------------------------------------------------- shelves and their fillings
def frame(m, w=1.0, h=2.62, d=0.34, rows=6, tags=True):
    """A tall shelf unit, its top 2.76 m up: plinth, grained sides and boards, a boarded back, a moulded cornice, price tags on
    the boards. Returns [(z of a board's top, free height above it)]."""
    for s in (-1, 1):
        x = s * (w / 2 - 0.0175)
        m.tbox(GRAIN, x - 0.0175, -d, 0, x + 0.0175, 0, h, sy=0.2, skip="+y -z +z", turn=0.3 + s * 0.2)
    m.card(pic("@back=5a3a22", "boards"), 0, -0.012, h / 2 + 0.05, w - 0.07, h - 0.1)
    m.tbox(GRAIN2, -w / 2 + 0.035, -d + 0.03, 0, w / 2 - 0.035, -0.02, 0.1, skip="+y -z -x +x")
    step = (h - 0.12) / rows
    out = []
    for i in range(rows):
        z = 0.1 + i * step
        m.tbox(GRAIN, -w / 2 + 0.035, -d, z, w / 2 - 0.035, -0.012, z + 0.028, skip="+y -x +x", turn=i * 0.37)
        out.append((z + 0.028, step - 0.028))
        for k in range(3) if tags else ():
            x = -0.3 + k * 0.3 + 0.02 * (i % 2)
            m.box(CREAM, x - 0.03, -d - 0.004, z + 0.003, x + 0.03, -d, z + 0.026)
    for k, (o, z0, z1) in enumerate(((0.02, h - 0.02, h + 0.05), (0.05, h + 0.05, h + 0.1), (0.035, h + 0.1, h + 0.14))):
        m.tbox(GRAIN, -w / 2, -d - o, z0, w / 2, 0, z1, skip="+y -x +x" if k else "+y +z -x +x", turn=k * 0.4)
        for s in (-1, 1):
            m.quad(WOOD, *[(s * w / 2, y, z) for y, z in (((0, z0), (-d - o, z0), (-d - o, z1), (0, z1)) if s < 0 else ((-d - o, z0), (0, z0), (0, z1), (-d - o, z1)))])
    return out


def books(m, x0, x1, z, h, seed, d=0.2):
    """A row of books: one block with painted spines, two or three real ones leaning at its end."""
    n = 2 + seed % 2
    end = x1 - 0.05 * n - 0.03
    m.box(c("d9ccb0"), x0, -d - 0.045, z, end, -0.03, z + h * 0.8)
    m.card(pic("ffffff", f"spines|{seed % 4}"), (x0 + end) / 2, -d - 0.05, z + h * 0.45, end - x0, h * 0.9)
    for i in range(n):
        m.cbox(pick(BRIGHT + ("8a5a2a", "e8dcc0"), i + seed), end + 0.03 + i * 0.048, -0.03 - d / 2, z + h * 0.39, 0.034, d, h * 0.72, ry=9)


def cloths(m, x0, x1, y0, y1, z, n, seed, t=0.055, s=0.5):
    """A pile of folded lengths of printed cloth."""
    for j in range(n):
        o = 0.012 * ((j * 3 + seed) % 3)
        k = seed * 3 + j * 5
        mat = pick(BATIK, k) if j % 2 else pic("ffffff", f"batik|{k % 16}")  # every second one plain: a calmer pile
        m.tbox(mat, x0 + o, y0 - o * 0.5, z + j * t, x1 - 0.012 + o * 0.5, y1, z + (j + 1) * t - 0.005,
               sx=s, sy=s, grain="x", skip="+y -z", turn=j * 0.37 + seed * 0.2)


def folded(m, x0, x1, z, h, seed, d=0.28):
    """Folded cloth in piles."""
    n = max(1, round((x1 - x0) / 0.31))
    w = (x1 - x0) / n
    for i in range(n):
        cloths(m, x0 + w * i + 0.012, x0 + w * (i + 1) - 0.012, -d - 0.02, -0.03, z, 4 + (i + seed) % 3, i * 2 + seed)


def bolts(m, x0, x1, z, h, seed, d=0.27):
    """Bolts of printed cloth standing side by side, their fronts rounded."""
    n = round((x1 - x0) / 0.105)
    w = (x1 - x0) / n
    for i in range(n):
        a, b, hh = x0 + w * i + 0.004, x0 + w * (i + 1) - 0.004, h * (0.84 + 0.05 * ((i * 5 + seed) % 3))
        mat = pick(BATIK, i * 3 + seed) if i % 3 == 1 else pic("ffffff", f"batik|{(i * 7 + seed) % 16}")
        ring = [(a, -0.03), (a, -d + 0.02), (a + 0.022, -d), (b - 0.022, -d), (b, -d + 0.02), (b, -0.03)]
        u = [0, 0.4, 0.45, 0.62, 0.67, 1.0]
        for k in range(5):
            (xa, ya), (xb, yb) = ring[k], ring[k + 1]
            m.quad(mat, (xa, ya, z), (xb, yb, z), (xb, yb, z + hh), (xa, ya, z + hh), uv=((u[k], 0), (u[k + 1], 0), (u[k + 1], 0.8), (u[k], 0.8)))
        m.quad(c("efe4cc"), (a, -d + 0.01, z + hh - 0.002), (b, -d + 0.01, z + hh - 0.002), (b, -0.03, z + hh - 0.002), (a, -0.03, z + hh - 0.002))


def rolls(m, x0, x1, z, seed, r=0.062, rows=2, d=0.3):
    """Rolls of cloth lying with their ends to the customer: the cloth, its pale core, the hole of the tube."""
    n = int((x1 - x0) / (2 * r + 0.004))
    for j in range(rows):
        for i in range(n - j):
            x, zz = x0 + r + (2 * r + 0.004) * (i + j / 2), z + r + j * r * 1.74
            m.cyl(pick(BATIK, i + j * 3 + seed), x, -d - 0.01, zz, r, d, seg=9, axis="y")
            m.cyl(CREAM, x, -d - 0.013, zz, r * 0.62, 0.003, seg=7, axis="y")
            m.cyl(pick(BATIK, i + j * 3 + seed + 1), x, -d - 0.016, zz, r * 0.4, 0.003, seg=6, axis="y")


def jars(m, x0, x1, z, h, seed, cols, lid="d9a441", r=0.055, label=True):
    """Glass jars: their contents, the shoulder, a lid, a paper label."""
    n = int((x1 - x0) / (2 * r + 0.02))
    w = (x1 - x0) / n
    hh = min(h * 0.7, 0.24)
    for i in range(n):
        x = x0 + w * (i + 0.5)
        m.lathe(pick(cols, i + seed), [(0, 0), (r * 0.94, 0), (r, 0.012), (r, hh * 0.8), (r * 0.72, hh)], 10, cx=x, cy=-0.16, cz=z)
        m.lathe(c(lid), [(r * 0.78, hh * 0.97), (r * 0.8, hh * 1.17), (r * 0.7, hh * 1.2), (0, hh * 1.2)], 10, cx=x, cy=-0.16, cz=z)
        if label:
            m.card(pic("ffffff", f"carton|{(i + seed) % 6}"), x, -0.162 - r, z + hh * 0.42, r * 1.05, hh * 0.44)


GLASS = ("b5702a", "8a3048", "2f6f74", "6a4488", "d9a044", "7a8f4a", "c9607a")


def bottles(m, x0, x1, z, seed, s=1.0):
    """Attar and perfume: square flacons, round flasks with a long neck, slim vials, all with gold stoppers."""
    step = 0.105 * s
    n = int((x1 - x0) / step)
    for row, y in enumerate((-0.25, -0.12)):
        for i in range(n):
            x, mat, k = x0 + step * (i + 0.5 + 0.2 * row), pick(GLASS, i + row * 4 + seed), (i + row * 2 + seed) % 3
            top = z + (0.1, 0.085, 0.14)[k] * s + 0.03 * s * row
            if k == 0:
                m.box(mat, x - 0.036 * s, y - 0.02 * s, z, x + 0.036 * s, y + 0.02 * s, top, b=0.006 * s)
                m.box(CREAM, x - 0.02 * s, y - 0.0225 * s, z + 0.03 * s, x + 0.02 * s, y - 0.02 * s, z + 0.07 * s)
            elif k == 1:
                r = 0.04 * s
                m.lathe(mat, [(0, 0), (r * 0.6, 0), (r, r * 0.8), (r * 0.8, r * 1.6), (r * 0.25, r * 2.1), (r * 0.2, top - z)], 8, cx=x, cy=y, cz=z)
            else:
                m.cyl(mat, x, y, z, 0.021 * s, top - z, r2=0.016 * s, seg=6)
            m.lathe(GOLD, [(0.012 * s, 0), (0.013 * s, 0.016 * s), (0.02 * s, 0.028 * s), (0, 0.05 * s)], 6, cx=x, cy=y, cz=top)


def carton(m, x, y, z, w, d, h, k, side="e6dcc6"):
    """A box with a printed front; (x, y) is the middle of its front edge."""
    m.box(c(side), x - w / 2, y, z, x + w / 2, y + d, z + h)
    m.card(pic("ffffff", f"carton|{k % 6}"), x, y - 0.002, z + h / 2, w, h)


def boxes(m, x0, x1, z, h, seed, w=0.13):
    """Small printed cartons, some two high."""
    n = int((x1 - x0) / w)
    w = (x1 - x0) / n
    for i in range(n):
        two = (i + seed) % 3 == 0
        hh = h * (0.42 if two else 0.72 + 0.1 * ((i * 5 + seed) % 2))
        for k in range(2 if two else 1):
            carton(m, x0 + w * (i + 0.5), -0.27, z + k * hh, w - 0.008, 0.2, hh - 0.004, i // 2 + seed + k * 3, ("d9ccb0", "8fa8a8", "c98f6a")[(i + seed) % 3])


@model("shelf_cloth", wall=True, ground=True, ao=0.5)
def shelf_cloth(m):
    """Batik: rolls on top, bolts standing in the middle, folded lengths below."""
    for i, (z, h) in enumerate(frame(m)):
        if i in (1, 3):
            bolts(m, -0.46, 0.46, z, h, i * 3)
        elif i == 5:
            rolls(m, -0.46, 0.46, z, i * 4)
        else:
            folded(m, -0.46, 0.46, z, h, i * 3)


@model("shelf_cloth_b", wall=True, ground=True, ao=0.5)
def shelf_cloth_b(m):
    """The unit beside it: rolls below, a length of songket hung open across two boards."""
    for i, (z, h) in enumerate(frame(m)):
        if i in (0, 4):
            rolls(m, -0.46, 0.46, z, i * 3 + 1)
        elif i == 5:
            bolts(m, -0.46, 0.46, z, h, 5)
        elif i in (2, 3):
            folded(m, -0.46, -0.16, z, h, i * 5 + 2)
            folded(m, 0.18, 0.46, z, h, i * 5 + 4)
            m.tbox(pic("ffffff", "batik|7" if i == 2 else "batik|2"), -0.13, -0.33, z, 0.15, -0.3, z + h * 0.94, sx=0.28, sy=0.36, grain="x", skip="+y -z")
        else:
            folded(m, -0.46, 0.46, z, h, i * 3 + 7)


@model("shelf_books", wall=True, ao=0.5)
def shelf_books(m):
    """A bookcase, full, some books lying across."""
    for i, (z, h) in enumerate(frame(m, rows=7)):
        books(m, -0.46, 0.27 if i % 2 else 0.46, z, h, i)
        if i % 2:
            for k in range(4):
                m.box(pick(BRIGHT, i + k), 0.29, -0.25 + 0.01 * (k % 2), z + 0.045 * k, 0.45, -0.05, z + 0.045 * k + 0.041)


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
        if i in (0, 5):
            boxes(m, -0.46, 0.46, z, h, 3, w=0.23)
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
                    m.cyl(CREAM if j % 2 else c("2f5f8a"), x, -0.16, z + j * 0.06, 0.036, 0.055, r2=0.05, seg=8)
        else:
            jars(m, -0.46, 0.46, z, h, i, ("c8453a", "e0a030", "2f7d5a", "e8dcc0"), lid="c9ccd0", r=0.07, label=i != 2)


@model("shelf_bottles", wall=True, ao=0.4)
def shelf_bottles(m):
    """Attar and perfume: gift boxes on the lowest board, small flacons, big flasks on top."""
    for i, (z, h) in enumerate(frame(m, rows=7, tags=False)):
        if i == 0:
            boxes(m, -0.46, 0.46, z, h, 1, w=0.18)
        else:
            bottles(m, -0.46, 0.46, z, i * 2, 1.05 if i < 5 else 1.7)


@model("shelf_boxes", wall=True, ao=0.4)
def shelf_boxes(m):
    """A pharmacy's shelf: cartons and tubs."""
    for i, (z, h) in enumerate(frame(m, rows=7)):
        if i % 3 == 2:
            jars(m, -0.46, 0.46, z, h, i, ("f4f1e8", "e0e8ea", "e0b84a", "5a98a5"), lid="2f7080", r=0.045)
        else:
            boxes(m, -0.46, 0.46, z, h, i * 5)


CRUST = ("b9763a", "a5622a", "cf9550", "8f5224")


def bun(m, x, y, z, r, mat, sz=0.62):
    """A round bun."""
    m.ball(mat, x, y, z + r * sz * 0.7, r, 9, 6, sz)


def loaf(m, x, y, z, w, d, h, mat):
    """A tin loaf, its top risen."""
    p = [(-w / 2, 0), (w / 2, 0), (w / 2, h * 0.55), (w * 0.56, h * 0.72), (w * 0.4, h * 0.95), (0, h * 1.06), (-w * 0.4, h * 0.95), (-w * 0.56, h * 0.72), (-w / 2, h * 0.55)]
    m.prism(mat, [(x + a, z + b) for a, b in p], y - d / 2, y + d / 2)


def tray(m, x0, y0, x1, y1, z, h=0.06):
    """A shallow wicker basket."""
    w = pic("c79a5c", "weave")
    m.tbox(w, x0, y0, z, x1, y1, z + 0.015, sx=0.4, sy=0.4, skip="-z")
    for a, b, cc, d in ((x0, y0, x1, y0 + 0.014), (x0, y1 - 0.014, x1, y1), (x0, y0, x0 + 0.014, y1), (x1 - 0.014, y0, x1, y1)):
        m.tbox(w, a, b, z, cc, d, z + h, sx=0.4, sy=0.4, skip="-z", grain="x" if cc - a > d - b else "y")


@model("shelf_bread", wall=True, ao=0.5)
def shelf_bread(m):
    """Baker's shelves: baskets of loaves, buns and long sticks, a row of cakes."""
    for i, (z, _h) in enumerate(frame(m)):
        kind = i % 4
        if kind == 3:
            for k in range(4):
                x = -0.345 + k * 0.23
                m.cyl(CREAM, x, -0.17, z, 0.1, 0.012, seg=12)
                m.cyl(pick(("e8b9c0", "6a3f24", "f4e6c8", "c98a45"), k + i), x, -0.17, z + 0.012, 0.085, 0.09, r2=0.08, seg=12)
                m.ball(c("a9323a"), x, -0.17, z + 0.115, 0.018, 6, 4)
            continue
        for a, b in ((-0.46, -0.01), (0.01, 0.46)):
            tray(m, a, -0.33, b, -0.03, z)
            for k in range(6) if kind == 1 else range(5) if kind == 2 else range(3):
                if kind == 0:
                    loaf(m, a + 0.08 + k * 0.145, -0.18, z + 0.02, 0.125, 0.24, 0.15, pick(CRUST, k + i))
                elif kind == 1:
                    bun(m, a + 0.085 + (k % 3) * 0.14, -0.25 + 0.135 * (k // 3), z + 0.03, 0.07, pick(CRUST, k + i))
                else:
                    m.cyl(pick(CRUST, k), a + 0.06 + k * 0.082, -0.34, z + 0.065 + 0.02 * (k % 2), 0.036, 0.3, seg=8, axis="y")


def pot(m, x, y, z, s, mat, kind=0):
    """A turned pot: 0 round with a neck, 1 tall jar, 2 bowl."""
    prof = [[(0, 0), (0.06, 0), (0.1, 0.07), (0.085, 0.14), (0.045, 0.17), (0.06, 0.2), (0.045, 0.2), (0, 0.16)],
            [(0, 0), (0.055, 0), (0.075, 0.1), (0.07, 0.2), (0.04, 0.24), (0.05, 0.27), (0, 0.25)],
            [(0, 0), (0.05, 0), (0.105, 0.09), (0.095, 0.09), (0.05, 0.03), (0, 0.03)]][kind]
    m.lathe(mat, [(a * s, b * s) for a, b in prof], 10, cx=x, cy=y, cz=z)


@model("shelf_pots", wall=True, ao=0.5)
def shelf_pots(m):
    """Glazed bowls, jars and vases."""
    for i, (z, _h) in enumerate(frame(m, rows=5)):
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
    for i, (z, h) in enumerate(frame(m, rows=6)):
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
        x, mat, ln = -0.49 + i * 0.14, pick(BATIK + ("efe6d2", "efe6d2"), i), (0.72, 1.05, 0.86)[i % 3]
        ring = lambda w, z, t: [(x - t, -0.3 - w, z), (x + t, -0.3 - w, z), (x + t, -0.3 + w, z), (x - t, -0.3 + w, z)]  # noqa: E731
        m.loft(mat, [ring(0.05, 1.56, 0.012), ring(0.21, 1.47, 0.026), ring(0.2, 1.2, 0.032), ring(0.24, 1.5 - ln, 0.044)])
        m.sweep(STEEL, [(x, -0.3, 1.56), (x, -0.3, 1.63)], 0.005, 4)


def skirt(m, w, y, h, k):
    """A bench's front: a printed cloth hung in soft folds over boards, a plain hem."""
    mat = pic("ffffff", f"batik|{k}")
    n = 10
    for i in range(n):
        a, b = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
        fa, fb = 0.03 * (i % 2), 0.03 * ((i + 1) % 2)
        u = ((i % 5) / 5, (i % 5 + 1) / 5)
        m.quad(mat, (a, y - fa, 0.05), (b, y - fb, 0.05), (b, y - 0.005, h), (a, y - 0.005, h), uv=((u[0], 0), (u[1], 0), (u[1], 1), (u[0], 1)))
    m.tbox(GRAIN2, -w / 2, y - 0.02, h - 0.05, w / 2, y + 0.02, h)


def bins(m, cols, piece, w=1.2, n=3, seed=0, cloth=0):
    """A sloping table of wooden boxes heaped with something, a printed cloth hung in front (the date sellers' counters)."""
    m.tbox(GRAIN2, -w / 2, -0.7, 0, w / 2, -0.02, 0.62, skip="-y -z")
    skirt(m, w, -0.715, 0.62, cloth)
    for i in range(n):
        for j in range(2):
            x0, x1 = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
            y0, y1 = -0.76 + 0.38 * j, -0.4 + 0.38 * j
            z0, z1 = 0.62 + 0.13 * j, 0.72 + 0.13 * j
            m.tbox(GRAIN, x0, y0, z0 - 0.02, x1, y0 + 0.02, z1 + 0.03, turn=i * 0.3)
            for x in (x0, x1 - 0.015):
                m.prism(WOOD, [(y0, z0 - 0.02), (y1, z0 - 0.02), (y1, z1 + 0.11), (y0, z1 + 0.03)], x, x + 0.015, plane="yz")
            mat = pick(cols, i + j * n + seed)
            m.loft(mat, [[(x0 + 0.015, y0 + 0.02, z1), (x1 - 0.015, y0 + 0.02, z1), (x1 - 0.015, y1, z1 + 0.08), (x0 + 0.015, y1, z1 + 0.08)],
                         [(x0 + 0.1, y0 + 0.1, z1 + 0.07), (x1 - 0.1, y0 + 0.1, z1 + 0.07), (x1 - 0.1, y1 - 0.06, z1 + 0.14), (x0 + 0.1, y1 - 0.06, z1 + 0.14)]])
            for k in range(16):
                u, v = (k * 0.618 + i * 0.3) % 1, (k * 0.7549 + j * 0.4) % 1
                rise = 0.07 * min(1, 4 * min(u, 1 - u, v, 1 - v))
                piece(m, mat, x0 + 0.03 + (x1 - x0 - 0.06) * u, y0 + 0.04 + (y1 - y0 - 0.06) * v, z1 + 0.08 * v + rise, k)
    m.tbox(GRAIN2, -w / 2, -0.4, 0.6, w / 2, -0.0, 0.73)


def date_(m, mat, x, y, z, k):
    m.cbox(mat, x, y, z + 0.008, 0.045, 0.024, 0.022, rz=k * 47, b=0.006)


@model("bins_dates", ao=0.4)
def bins_dates(m):
    """Six kinds of dates in sloping boxes, a set of scales."""
    bins(m, ("4a2a18", "8a5a24", "6a3a1c", "b5803a", "3a2014", "9a6a30"), date_)
    m.box(c("3a6a9a"), -0.14, -0.3, 0.86, 0.14, -0.06, 0.98)
    m.cyl(STEEL, 0, -0.18, 0.98, 0.13, 0.02, r2=0.16, seg=12)


@model("bins_nuts", ao=0.4)
def bins_nuts(m):
    """Nuts, sweets and dried fruit in the same boxes."""
    bins(m, ("d9b27a", "e8743c", "c98f5a", "8fae5a", "e8dcc0", "c9455a"), date_, seed=2, cloth=11)


@model("bins_beads", ao=0.4)
def bins_beads(m):
    """Prayer beads, little boxes and bracelets."""
    bins(m, ("2f5f52", "5a2f6a", "7a2a2a", "2f3b5a", "3a3a3a", "6a4a24"), lambda *_: None, cloth=5)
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
    """Four carpets hung over each other on a rail, 1.9 m wide, 2.5 m high, and rolled ones standing at the side."""
    m.tbox(GRAIN2, -0.96, -0.05, 2.5, 0.96, -0.01, 2.55, skip="+y")
    for k, x in enumerate((-0.54, 0.3)):
        rug(m, x, -0.02, 1.1, 0.8, 1.4, k)
        rug(m, x + 0.02, -0.045, 0.12, 0.8, 1.28, k + 1)
    for k in range(3):
        m.cyl(pick(BATIK, k + 1), 0.82 + (k % 2) * 0.1, -0.12 - 0.14 * k, 0, 0.075, 1.5 - 0.12 * k, seg=10)
        m.cyl(CREAM, 0.82 + (k % 2) * 0.1, -0.12 - 0.14 * k, 1.5 - 0.12 * k, 0.045, 0.002, seg=8)


def rug(m, x, y, z, w, h, k):
    """A hanging carpet, its fringe below."""
    m.box(c("4a2a20"), x - w / 2, y - 0.012, z, x + w / 2, y, z + h)
    m.card(pic("ffffff", f"rug|{k}"), x, y - 0.014, z + h / 2, w, h)
    for i in range(12):
        xx = x - w / 2 + 0.02 + i * (w - 0.06) / 11
        m.box(CREAM, xx, y - 0.01, z - 0.06, xx + 0.02, y - 0.004, z)


@model("mats_stack", ao=0.5)
def mats_stack(m):
    """Prayer mats folded in piles, one spread over the front of the middle pile, 1.2 m wide."""
    for i in range(3):
        cloths(m, -0.58 + i * 0.4, -0.21 + i * 0.4, -0.52, -0.04, 0, 6 + i % 2, i * 3 + 1, t=0.085, s=0.6)
    m.card(pic("ffffff", "rug|1"), 0, -0.545, 0.33, 0.34, 0.5)
    m.box(c("4a2a20"), -0.17, -0.543, 0.08, 0.17, -0.53, 0.58)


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
    """Nine framed pictures on a wall, 1.8 m wide, 1.6 m high: a kampung house, boats, hills, kites, batik."""
    for i in range(9):
        w, h = ((0.52, 0.42), (0.46, 0.46), (0.54, 0.4))[i % 3]
        x, z = -0.6 + (i % 3) * 0.6, 0.27 + (i // 3) * 0.55
        wood = GRAIN2 if i % 2 else pic("c79a4a", "wood")
        for a0, z0, a1, z1 in ((-w / 2, h / 2 - 0.035, w / 2, h / 2), (-w / 2, -h / 2, w / 2, -h / 2 + 0.035), (-w / 2, -h / 2 + 0.035, -w / 2 + 0.035, h / 2 - 0.035), (w / 2 - 0.035, -h / 2 + 0.035, w / 2, h / 2 - 0.035)):
            m.tbox(wood, x + a0, -0.035, z + z0, x + a1, 0, z + z1, sy=0.12, skip="+y", turn=i * 0.21)
        m.card(pic("ffffff", f"view|{(i * 5 + i // 3) % 6}"), x, -0.018, z, w - 0.07, h - 0.07)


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
    m.tbox(pic("@counter=7a4c2c", "wood"), -0.85, -0.6, 0.08, 0.85, 0, 0.9, sx=1.7, sy=0.8, skip="-z +z")
    m.box(DARK, -0.82, -0.56, 0, 0.82, -0.03, 0.08)
    m.tbox(pic("@top=b98a55", "wood"), -0.9, -0.65, 0.9, 0.9, 0.03, 0.95, sx=1.8, sy=0.5)
    m.tbox(GRAIN2, -0.87, -0.625, 0.08, 0.87, -0.6, 0.17, skip="+y -z")
    m.tbox(GRAIN2, -0.87, -0.625, 0.84, 0.87, -0.6, 0.9, skip="+y +z")
    for i in range(4):
        m.card(pic("@counter=7a4c2c", "panel"), -0.63 + i * 0.42, -0.604, 0.505, 0.41, 0.67)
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
            m.card(pic("ffffff", "@tiles=floor|star|#2f6f80|#d99a2b|#f3ead6"), x, -0.684, z, 0.284, 0.35)


def case(m, w=1.7):
    """A glass showcase on a wooden base; its two boards are at z = 0.46 and 0.72."""
    m.tbox(pic("@counter=5a3a24", "wood"), -w / 2, -0.55, 0, w / 2, 0, 0.42, sx=1.7, sy=0.5, skip="-z")
    for i in range(4):
        m.card(pic("@counter=5a3a24", "panel"), -0.63 + i * 0.42, -0.553, 0.21, 0.4, 0.38)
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


def salon_wall(m):
    """A barber's place on the wall: a lit mirror, a drawer unit with bottles, combs in a jar and folded towels."""
    m.box(WOOD2, -0.5, -0.04, 0.95, 0.5, 0, 2.0, b=0.012)
    m.box(c("cfe3ea"), -0.44, -0.045, 1.02, 0.44, -0.04, 1.94)
    for s in (-1, 1):
        m.box(c("fff4dc"), s * 0.47 - 0.02, -0.06, 1.05, s * 0.47 + 0.02, -0.04, 1.9)
    m.box(c("f0ece4"), -0.55, -0.32, 0.86, 0.55, 0, 0.92, b=0.012)
    m.box(WOOD, -0.5, -0.28, 0.5, 0.5, 0, 0.86)
    for x0, x1 in ((-0.48, -0.01), (0.01, 0.48)):
        m.box(WOOD2, x0, -0.292, 0.56, x1, -0.28, 0.82, b=0.004)
        m.box(GOLD, (x0 + x1) / 2 - 0.05, -0.306, 0.68, (x0 + x1) / 2 + 0.05, -0.292, 0.695)
    bottles(m, -0.46, 0.1, 0.92, 2, 1.5)
    with m.at(0.2, -0.2, 0.92):
        m.cyl(c("9fc8dc"), 0, 0, 0, 0.032, 0.13, seg=12)
        for k, h in enumerate(("2f3338", "b5303a", "2f3338")):
            m.cbox(c(h), -0.014 + k * 0.014, 0, 0.15, 0.006, 0.026, 0.13, ry=-9 + k * 9)
    for k in range(3):
        m.box(c(("f6f0e2", "9fc0dc", "f6f0e2")[k]), 0.29, -0.27, 0.92 + k * 0.032, 0.49, -0.09, 0.95 + k * 0.032, b=0.01)


@model("salon_mirror", ao=0.6)
def salon_mirror(m):
    """The barber's place without its chair."""
    salon_wall(m)


def cushion(m, col, w, x0, z0, x1, z1, b=0.03):
    """A leather cushion `w` wide with rounded edges, its long side from (y, z) x0, z0 to x1, z1."""
    m.box(col, -w / 2, x0, z0, w / 2, x1, z1, b=b, seg=3)


@model("salon_chair", ao=0.6)
def salon_chair(m):
    """A barber's chair that turns on its foot (its axis is x = y = 0): one sits facing -Y, the seat 0.54 m up."""
    red, seam, studs = c("@chair=b3303a"), c("8c222b"), c("e8c25a")
    m.lathe(c("8f979d"), [(0, 0), (0.3, 0), (0.3, 0.02), (0.27, 0.036), (0, 0.036)], 28)
    m.lathe(STEEL, [(0.2, 0.034), (0.19, 0.052), (0.088, 0.066), (0.085, 0.2), (0.065, 0.21), (0.065, 0.35)], 20)
    m.box(WOOD2, -0.21, -0.19, 0.34, 0.21, 0.19, 0.405, b=0.012)
    cushion(m, red, 0.54, -0.27, 0.4, 0.25, 0.54, 0.042)
    for k in range(11):
        m.ball(studs, -0.235 + k * 0.047, -0.27, 0.428, 0.007, 6, 4)
    with m.at(0, 0.18, 0.5, rx=-11):
        m.box(red, -0.25, 0.0, 0.03, 0.25, 0.085, 0.55, b=0.04, seg=3)
        m.box(WOOD2, -0.235, 0.075, 0.045, 0.235, 0.1, 0.535, b=0.012)
        m.box(WOOD, -0.19, 0.1, 0.09, 0.19, 0.106, 0.49, b=0.005)
        for x in (-0.12, 0, 0.12):
            m.sweep(seam, [(x, 0.012, 0.06), (x, -0.003, 0.09), (x, -0.003, 0.49), (x, 0.012, 0.52)], 0.005, 5)
        m.box(STEEL, -0.02, 0.035, 0.53, 0.02, 0.05, 0.64)
        m.box(red, -0.13, 0.0, 0.59, 0.13, 0.085, 0.71, b=0.038, seg=3)
    for s in (-1, 1):
        x = s * 0.31
        m.box(CREAM, x - 0.04, -0.2, 0.685, x + 0.04, 0.2, 0.73, b=0.02, seg=2)
        for y, d in ((-0.13, -0.03), (0.11, 0.03)):
            m.sweep(STEEL, [(s * 0.25, y, 0.43), (x, y, 0.455), (x, y + d, 0.57), (x, y, 0.69)], 0.013, 8)
        m.sweep(STEEL, [(s * 0.155, -0.18, 0.39), (s * 0.155, -0.27, 0.34), (s * 0.155, -0.4, 0.17)], 0.014, 8)
    with m.at(0, -0.39, 0.165, rx=-9):
        m.box(c("8f979d"), -0.175, -0.24, 0, 0.175, 0.02, 0.022, b=0.006)
        for k in range(5):
            m.box(STEEL, -0.15, -0.215 + k * 0.045, 0.022, 0.15, -0.2 + k * 0.045, 0.027)
    m.sweep(STEEL, [(0.06, 0.03, 0.25), (0.2, 0.14, 0.26), (0.27, 0.2, 0.3)], 0.011, 7)
    m.ball(DARK, 0.275, 0.205, 0.305, 0.024, 10, 7)


@model("salon_place", ao=0.6)
def salon_place(m):
    """A mirror with its chair turned to it, as one piece of furniture."""
    salon_wall(m)
    m.use("salon_chair", 0, -1.0, 0, 180)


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
