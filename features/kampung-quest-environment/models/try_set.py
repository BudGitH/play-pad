"""What the hero holds while trying a shop's craft (PLAY-033): the tray and the things on it, before, during and after.
Every model stands on z = 0 (the tray's top, or the floor for the pump and the measuring board), faces -Y and has the
real size of a generous shop sample. Colour slots (@oil, @strap ...) are painted by the child's choice
(js/data/shop-visits.js `into`); a model `<name>_grow` rises inside `<name>` with every tap.
Reference page: reference/reference.md, "Things to try"."""
import math

from envkit import TAU, model, rrect

GOLD, CHROME, STEEL, GLASS = "gold:e0b04a", "chrome:ffffff", "metal:c4c9ce", "glass:dfeef2"
WOOD, WOODD = "dark:a8703c", "dark:6a4428"
CREAM, CLAY, CRUST, DOUGH = "plastic:f7f2e6", "dark:b8683c", "dark:c98d47", "dark:f1e0ba"


def shell(m, mat, prof, wall=0.004, seg=24, inner=None):
    """A cup or bowl: the outside, its lip, and the inside a wall thinner."""
    m.lathe(mat, [(0, prof[0][1])] + list(prof), seg)
    r, z = prof[-1]
    ins = [(max(0, a - wall), max(b, prof[0][1] + wall)) for a, b in prof[::-1]]
    ins[0] = (r - wall, z)
    m.lathe(mat, [(r, z), (r - wall / 2, z + wall / 2), (r - wall, z)], seg, inner=True)
    m.lathe(inner or mat, ins + [(0, prof[0][1] + wall)], seg, inner=True)


def heap(m, mat, r, z, n, size, seed=0, sz=0.7):
    """Loose bits spread over a round patch."""
    for i in range(n):
        a, q = i * 2.4 + seed, r * math.sqrt((i + 0.5) / n)
        m.ball(mat, q * math.cos(a), q * math.sin(a), z + size * sz * 0.6, size, 7, 5, sz)


def ring_dots(m, mat, r, z, n, size):
    """Beads or stitches round a circle."""
    for i in range(n):
        a = i * TAU / n
        m.ball(mat, r * math.cos(a), r * math.sin(a), z, size, 6, 4)


@model("try_tray", ground=False, ao=0.4)
def try_tray(m):
    """The round wooden tray, 0.4 m across, with a brass handle at each side; its top is z = 0."""
    m.lathe(WOOD, [(0, -0.016), (0.185, -0.016), (0.2, -0.002), (0.202, 0.024), (0.19, 0.026), (0.182, 0.002), (0, 0)], 32)
    m.lathe(GOLD, [(0.2035, 0.004), (0.2055, 0.008), (0.2035, 0.012)], 32)
    for s in (-1, 1):
        m.sweep(GOLD, [(s * 0.196, -0.045, 0.02), (s * 0.222, -0.04, 0.034), (s * 0.23, 0, 0.038), (s * 0.222, 0.04, 0.034), (s * 0.196, 0.045, 0.02)], 0.006, 7)


# ---------------------------------------------------------------------------------------------- scent, tea, coffee, honey
@model("try_bottle", ao=0.3, cull=False)
def try_bottle(m):
    """An attar bottle, 0.2 m high: a fluted glass body, gold collar, a big faceted stopper."""
    body = [(0.034, 0), (0.05, 0.01), (0.056, 0.045), (0.05, 0.085), (0.026, 0.108), (0.018, 0.118)]
    m.lathe(GLASS, [(0, 0)] + body, 12)
    m.lathe(GOLD, [(0.05, 0), (0.054, 0.004), (0.046, 0.012), (0.04, 0.012)], 24)
    m.lathe(GOLD, [(0.018, 0.114), (0.024, 0.118), (0.024, 0.128), (0.018, 0.132)], 20)
    with m.shade(0):
        m.lathe("plastic:@cap=e0b040", [(0, 0.13), (0.014, 0.132), (0.031, 0.158), (0.026, 0.182), (0, 0.2)], 8)
    for i in range(8):
        with m.at(rz=i * 45 + 22.5):
            m.sweep(GOLD, [(0.047, 0, 0.012), (0.0565, 0, 0.045), (0.051, 0, 0.084)], 0.0014, 4)


@model("try_bottle_grow", ao=0.0, ground=False)
def try_bottle_grow(m):
    """The oil in it: rises with every drop."""
    m.lathe("plastic:@oil=e8d9a0", [(0, 0), (0.03, 0.006), (0.046, 0.014), (0.051, 0.045), (0.045, 0.082), (0, 0.082)], 20)


@model("try_mug", ao=0.4, cull=False)
def try_mug(m):
    """A glass mug of pulled tea with a thick head of froth."""
    m.lathe("plastic:@tea=c98a4a", [(0, 0.006), (0.036, 0.006), (0.043, 0.085), (0, 0.085)], 20)
    m.lathe(DOUGH, [(0.0435, 0.084), (0.045, 0.1), (0.036, 0.112), (0, 0.114)], 20)
    heap(m, "plastic:fdf3dc", 0.032, 0.108, 9, 0.011)
    m.lathe(GLASS, [(0, 0), (0.042, 0), (0.048, 0.112)], 20)
    m.sweep(GLASS, [(0.046, 0, 0.09), (0.075, 0, 0.088), (0.08, 0, 0.055), (0.07, 0, 0.028), (0.044, 0, 0.026)], 0.006, 7)


@model("try_tea", ao=0.4, cull=False)
def try_tea(m):
    """A glass teapot with a flower open in it, and a small cup."""
    with m.at(-0.045, 0.02, 0):
        m.lathe("plastic:@tea=f2cf5a", [(0, 0.008), (0.045, 0.012), (0.064, 0.045), (0.058, 0.074), (0, 0.074)], 22)
        m.lathe(GLASS, [(0, 0), (0.05, 0), (0.07, 0.045), (0.055, 0.094), (0.04, 0.1)], 22)
        for i in range(9):
            with m.at(0, 0, 0.076, rz=i * 40):
                m.ball("dark:@tea=f2cf5a", 0.024, 0, 0, 0.012, 7, 5, 0.5)
        m.ball(GOLD, 0, 0, 0.08, 0.011, 9, 6)
        m.lathe(WOOD, [(0.043, 0.098), (0.045, 0.106), (0.016, 0.114), (0.013, 0.126), (0, 0.13)], 18)
        m.sweep(GLASS, [(0.06, 0, 0.03), (0.095, 0, 0.055), (0.115, 0, 0.092)], 0.009, 8)
        m.sweep(WOOD, [(-0.052, 0, 0.085), (-0.1, 0, 0.09), (-0.108, 0, 0.05), (-0.066, 0, 0.03)], 0.006, 7)
    with m.at(0.09, -0.055, 0):
        shell(m, CREAM, [(0.018, 0), (0.022, 0.004), (0.036, 0.04)], 0.003, 18)
        m.lathe("plastic:@tea=f2cf5a", [(0.031, 0.031), (0, 0.032)], 18)
        m.ball("dark:@bit=6fae4a", 0.008, 0, 0.034, 0.009, 8, 5, 0.5)
    with m.at(0.075, 0.07, 0):
        m.lathe(CREAM, [(0, 0), (0.03, 0), (0.036, 0.008), (0, 0.006)], 16)
        heap(m, "dark:@bit=6fae4a", 0.022, 0.006, 7, 0.009)


@model("try_dallah", ao=0.4)
def try_dallah(m):
    """The coffee pot with the long beak, three little cups and dates."""
    with m.at(-0.05, 0.03, 0):
        m.lathe(GOLD, [(0, 0), (0.05, 0), (0.056, 0.006), (0.058, 0.04), (0.046, 0.08), (0.03, 0.105), (0.034, 0.135), (0.044, 0.15), (0.04, 0.156)], 24)
        m.lathe(GOLD, [(0.042, 0.154), (0.03, 0.172), (0.01, 0.186), (0.008, 0.2), (0.013, 0.208), (0, 0.222)], 20)
        beak = [(-0.03, 0, 0.12), (-0.07, 0, 0.142), (-0.1, 0, 0.165), (-0.122, 0, 0.158)]
        m.loft(GOLD, [[(x, w * math.cos(t), z + h * math.sin(t)) for t in [k * TAU / 10 for k in range(10)]]
                      for (x, _, z), w, h in zip(beak, (0.018, 0.015, 0.01, 0.003), (0.024, 0.016, 0.009, 0.003))])
        m.sweep(GOLD, [(0.04, 0, 0.14), (0.082, 0, 0.142), (0.092, 0, 0.095), (0.078, 0, 0.05), (0.054, 0, 0.04)], 0.007, 8)
        ring_dots(m, GOLD, 0.057, 0.045, 18, 0.004)
    for x, y in ((0.045, -0.08), (0.1, -0.05), (0.115, 0.012)):
        with m.at(x, y, 0):
            shell(m, CREAM, [(0.012, 0), (0.016, 0.004), (0.028, 0.036)], 0.003, 16)
            m.lathe("plastic:d9a64a", [(0.022, 0.022), (0, 0.0225)], 14)
    m.lathe(CREAM, [(0, 0), (0.034, 0), (0.042, 0.01), (0, 0.006)], 18, cx=0.075, cy=0.095)
    with m.at(0.075, 0.095, 0):
        heap(m, "dark:@bit=8fae6a", 0.028, 0.006, 9, 0.01)


@model("try_honey", ao=0.4, cull=False)
def try_honey(m):
    """A big honey jar, the wooden dipper on its lid, a piece of comb."""
    with m.at(-0.045, 0.02, 0):
        m.lathe("plastic:@honey=e0982a", [(0, 0.006), (0.052, 0.008), (0.058, 0.03), (0.056, 0.095), (0, 0.098)], 22)
        m.lathe(GLASS, [(0, 0), (0.056, 0), (0.064, 0.012), (0.062, 0.11), (0.048, 0.125), (0.048, 0.136)], 22)
        m.lathe("dark:f3e3bb", [(0.052, 0.126), (0.07, 0.118), (0.06, 0.14), (0.05, 0.146), (0, 0.15)], 18)
        m.lathe("dark:b5472e", [(0.053, 0.125), (0.056, 0.13), (0.053, 0.135)], 20)
    with m.at(0.075, -0.06, 0.02, rz=35, ry=80):
        m.cyl(WOOD, 0, 0, -0.09, 0.005, 0.13, seg=8)
        for k in range(5):
            m.lathe(WOOD, [(0.004, 0.04 + k * 0.009), (0.015 - abs(k - 2) * 0.002, 0.044 + k * 0.009), (0.004, 0.048 + k * 0.009)], 12)
    m.lathe(CREAM, [(0, 0), (0.042, 0), (0.05, 0.008), (0, 0.006)], 18, cx=0.085, cy=0.06)
    with m.shade(0):
        for i in range(7):
            a = (i - 1) * TAU / 6
            x, y = (0, 0) if i == 0 else (0.023 * math.cos(a), 0.023 * math.sin(a))
            m.lathe("plastic:@honey=e0982a", [(0, 0.028), (0.0095, 0.028), (0.0125, 0.032), (0.0125, 0.006), (0, 0.006)], 6, cx=0.085 + x, cy=0.06 + y)


# ---------------------------------------------------------------------------------------------- food
@model("try_plate", ao=0.4)
def try_plate(m):
    """A plate of nasi padang: a dome of rice in the middle and three dishes round it."""
    m.lathe(CREAM, [(0, 0.004), (0.085, 0.004), (0.142, 0.02), (0.146, 0.024), (0.14, 0.026), (0.086, 0.01), (0, 0.01)], 30)
    m.lathe("plastic:3f7f78", [(0.128, 0.0215), (0.136, 0.0245), (0.137, 0.0255), (0.128, 0.0225)], 30)
    m.ball("dark:fdfaf0", 0, 0.025, 0.01, 0.052, 18, 10, 0.75)
    heap(m, "dark:fffdf4", 0.04, 0.035, 26, 0.006, 0.3, 1.2)
    for k, (slot, base) in enumerate((("a", "6b3a1e"), ("b", "3f7a35"), ("c", "f6e3a0"))):
        a = math.radians((210, 330, 90)[k])
        with m.at(0.075 * math.cos(a), 0.075 * math.sin(a) - 0.004, 0.01, rz=k * 40):
            m.ball(f"dark:@{slot}={base}", 0, 0, 0, 0.036, 12, 7, 0.4)
            for i in range(6):
                with m.at(0.02 * math.cos(i * 1.9), 0.02 * math.sin(i * 1.9), 0.012, rz=i * 50, ry=12):
                    m.box(f"dark:@{slot}={base}", -0.015, -0.01, 0, 0.015, 0.01, 0.014, b=0.005)
    m.ball("plastic:c8322a", 0.02, -0.075, 0.016, 0.017, 10, 7, 0.6)


def scoop(m, mat, z, r):
    """A ball of ice cream with the ragged skirt of the scoop."""
    m.ball(mat, 0, 0, z, r, 18, 12)
    for i in range(11):
        a = i * TAU / 11
        m.ball(mat, r * 0.86 * math.cos(a), r * 0.86 * math.sin(a), z - r * 0.52, r * 0.24, 7, 5, 0.75)


def cone(m):
    """A waffle cone in its little stand."""
    m.lathe(WOOD, [(0, 0), (0.05, 0), (0.052, 0.008), (0.012, 0.014), (0.01, 0.045), (0.034, 0.05), (0.034, 0.058), (0.028, 0.058)], 20)
    m.lathe(CRUST, [(0, 0.022), (0.008, 0.024), (0.036, 0.112), (0.04, 0.114), (0.036, 0.118), (0, 0.112)], 18)
    for i in range(9):
        for s in (-1, 1):
            m.sweep("dark:b0722f", [((0.0085 + 0.0285 * k / 4) * math.cos(i * TAU / 9 + s * k * 0.2), (0.0085 + 0.0285 * k / 4) * math.sin(i * TAU / 9 + s * k * 0.2), 0.024 + 0.022 * k) for k in range(5)], 0.0012, 3)


@model("try_cone1", ao=0.4)
def try_cone1(m):
    """One scoop."""
    cone(m)
    scoop(m, "dark:@s1=f6d368", 0.137, 0.04)


@model("try_cone2", ao=0.4)
def try_cone2(m):
    """Two scoops."""
    cone(m)
    scoop(m, "dark:@s1=f6d368", 0.137, 0.04)
    scoop(m, "dark:@s2=fbf6ea", 0.193, 0.037)


@model("try_cone3", ao=0.4)
def try_cone3(m):
    """Two scoops with something sprinkled over them and a wafer."""
    cone(m)
    scoop(m, "dark:@s1=f6d368", 0.137, 0.04)
    scoop(m, "dark:@s2=fbf6ea", 0.193, 0.037)
    for i in range(24):
        a, t = i * 2.4, 0.15 + 1.1 * i / 24
        r = 0.0375
        m.ball("plastic:@top=e86a8a", r * math.sin(t) * math.cos(a), r * math.sin(t) * math.sin(a), 0.193 + r * math.cos(t), 0.0046, 6, 4)
    with m.at(0.02, 0.012, 0.215, ry=22, rz=20):
        m.box(CRUST, -0.013, -0.003, 0, 0.013, 0.003, 0.06, b=0.002)


@model("try_dough", ao=0.4)
def try_dough(m):
    """A floured board with a round of dough and a rolling pin."""
    m.cyl(WOOD, 0, 0, 0, 0.135, 0.014, seg=28, b=0.004)
    m.lathe(DOUGH, [(0, 0.014), (0.062, 0.014), (0.076, 0.026), (0.07, 0.044), (0.045, 0.056), (0, 0.06)], 22, cx=-0.02, cy=0.02)
    heap(m, "dark:fbf6ea", 0.12, 0.013, 20, 0.007, 0.5, 0.3)
    with m.at(0.02, -0.095, 0.03, rz=-14):
        m.cyl(WOODD, -0.075, 0, 0, 0.016, 0.15, seg=12, axis="x")
        for s in (-1, 1):
            m.cyl(WOOD, s * 0.09 - 0.017, 0, 0, 0.007, 0.034, seg=8, axis="x")


@model("try_bun", ao=0.4)
def try_bun(m):
    """Three golden buns on a cloth, something sprinkled over them."""
    m.prism("dark:e9efe9", rrect(-0.13, -0.11, 0.13, 0.11, 0.02), 0, 0.004, plane="xy")
    for x, y, r in ((-0.05, 0.03, 0.055), (0.055, 0.04, 0.052), (0.008, -0.052, 0.056)):
        m.lathe(CRUST, [(0, 0.004), (r * 0.86, 0.004), (r, 0.02), (r * 0.92, 0.04), (r * 0.6, 0.056), (0, 0.062)], 20, cx=x, cy=y)
        with m.at(x, y, 0.004):
            for i in range(14):
                a, q = i * 2.4, r * 0.66 * math.sqrt((i + 0.5) / 14)
                m.ball("dark:@top=fbf6ea", q * math.cos(a), q * math.sin(a), 0.058 - 11 * q * q * 0.9, 0.0052, 6, 4, 0.7)


@model("try_flat", ao=0.4)
def try_flat(m):
    """A flat round loaf, blistered and brown, on a wooden peel."""
    m.prism(WOOD, rrect(-0.15, -0.14, 0.15, 0.14, 0.05, 5), 0, 0.012, plane="xy", b=0.003)
    m.lathe("dark:e2b878", [(0, 0.012), (0.12, 0.012), (0.132, 0.02), (0.126, 0.03), (0.1, 0.027), (0, 0.027)], 26)
    for i in range(11):
        a, q = i * 2.4 + 0.4, 0.105 * math.sqrt((i + 0.5) / 11)
        m.ball("dark:c08440", q * math.cos(a), q * math.sin(a), 0.026, 0.015, 9, 5, 0.28)
    heap(m, "dark:@top=f3e6c0", 0.108, 0.029, 42, 0.0042, 1.1, 0.8)


@model("try_bread", ao=0.4)
def try_bread(m):
    """Two slices of bread on the wire grill."""
    for i in range(9):
        m.cyl(STEEL, -0.13, -0.1 + i * 0.025, 0.012, 0.0025, 0.26, seg=5, axis="x")
    for x in (-0.13, 0.13):
        m.cyl(STEEL, x, -0.11, 0.012, 0.004, 0.22, seg=6, axis="y")
        for y in (-0.105, 0.105):
            m.cyl(STEEL, x, y, 0, 0.004, 0.012, seg=6)
    for x, y in ((-0.055, 0.012), (0.06, -0.012)):
        slice_(m, x, y, 0.0145, "dark:e6bc7c")


def slice_(m, x, y, z, mat):
    """A slice of bread lying flat: the crust and the crumb."""
    p = rrect(-0.048, -0.05, 0.048, 0.05, 0.014, 4)
    with m.at(x, y, z, rz=8):
        m.prism("dark:a8652c", p, 0, 0.016, plane="xy", b=0.003)
        m.prism(mat, [(a * 0.9, b * 0.9) for a, b in p], 0.0155, 0.0175, plane="xy")


@model("try_toast", ao=0.4)
def try_toast(m):
    """Kaya toast cut in two on a plate, the spread looking out, two soft eggs beside it."""
    m.lathe(CREAM, [(0, 0.004), (0.09, 0.004), (0.14, 0.018), (0.143, 0.022), (0.137, 0.023), (0.09, 0.01), (0, 0.01)], 28)
    for x, y, r in ((-0.045, 0.02, 12), (0.035, -0.012, -10)):
        with m.at(x, y, 0.01, rz=r):
            for k, (h, mat) in enumerate(((0.014, CRUST), (0.008, "plastic:@spread=8aa84a"), (0.014, CRUST))):
                z = (0, 0.014, 0.022)[k]
                m.box(mat, -0.033 - 0.002 * (k == 1), -0.05, z, 0.033 + 0.002 * (k == 1), 0.05, z + h, b=0.002)
    m.ball("plastic:fdf6e6", 0.09, 0.055, 0.024, 0.022, 12, 8, 0.85)
    m.ball("plastic:f0a83a", 0.09, 0.05, 0.036, 0.012, 10, 6, 0.7)


@model("try_dates", ao=0.4, cull=False)
def try_dates(m):
    """Three little dishes of dates: dark, golden, long; a glass of water."""
    for x, y, hexc, ln in ((-0.085, -0.035, "3a2018", 1.35), (0.0, -0.075, "c98d3a", 1.2), (0.088, -0.03, "8a4a24", 1.8)):
        with m.at(x, y, 0):
            shell(m, CREAM, [(0.024, 0), (0.03, 0.004), (0.044, 0.022)], 0.003, 18)
            for i in range(7):
                a, q = i * 2.4, 0.024 * math.sqrt((i + 0.4) / 7)
                with m.at(q * math.cos(a), q * math.sin(a), 0.014 + 0.007 * (i < 3), rz=i * 57, sx=ln):
                    m.ball("plastic:" + hexc, 0, 0, 0, 0.0115, 9, 6, 0.85)
    m.lathe("plastic:d4ecf4", [(0, 0.006), (0.024, 0.006), (0.029, 0.07), (0, 0.07)], 16, cx=-0.05, cy=0.08)
    m.lathe(GLASS, [(0, 0), (0.028, 0), (0.034, 0.09)], 16, cx=-0.05, cy=0.08)
    m.prism("dark:@pick=3a2018", rrect(0.0, 0.05, 0.11, 0.12, 0.012), 0, 0.022, plane="xy", b=0.004)
    m.prism("dark:f3e8cc", rrect(0.012, 0.062, 0.098, 0.108, 0.008), 0.0215, 0.024, plane="xy")


@model("try_sheets", ao=0.3)
def try_sheets(m):
    """The baking tin the thin sheets go into."""
    w, d = 0.13, 0.1
    m.box(STEEL, -w, -d, 0, w, d, 0.004)
    for x0, y0, x1, y1 in ((-w, -d, w, -d + 0.005), (-w, d - 0.005, w, d), (-w, -d, -w + 0.005, d), (w - 0.005, -d, w, d)):
        m.box(STEEL, x0, y0, 0, x1, y1, 0.045)
    m.sweep(STEEL, [(-w, -d, 0.045), (w, -d, 0.045), (w, d, 0.045), (-w, d, 0.045)], 0.004, 6, closed=True)


@model("try_sheets_grow", ground=False, ao=0.2)
def try_sheets_grow(m):
    """The pile of sheets: thicker with every layer, a little uneven at the edges."""
    for k in range(6):
        o = 0.002 * ((k * 5) % 3)
        m.box("dark:" + ("f3dfae" if k % 2 else "e9c983"), -0.123 + o, -0.093 + o, 0.004 + k * 0.006, 0.123 - o, 0.093 - o * 0.5, 0.0094 + k * 0.006)


@model("try_baklava", ao=0.4)
def try_baklava(m):
    """A round brass tray of baklava cut in diamonds, chopped nuts on every piece."""
    m.lathe(GOLD, [(0, 0), (0.145, 0), (0.155, 0.012), (0.15, 0.016), (0.143, 0.005), (0, 0.004)], 32)
    a, b = 0.026, 0.044
    for i in range(-5, 6):
        for j in range(-4, 5):
            x, y = (i + j) * a * 1.06, (i - j) * b * 0.53
            if math.hypot(x, y) > 0.112:
                continue
            for k, (z0, z1, mat, s) in enumerate(((0.004, 0.014, "dark:d99b4a", 1), (0.014, 0.018, "dark:@nut=8fae4a", 1.02), (0.018, 0.03, "dark:e0a24a", 1))):
                m.prism(mat, [(x - a * s * 0.94, y), (x, y - b * 0.47 * s), (x + a * s * 0.94, y), (x, y + b * 0.47 * s)], z0, z1, plane="xy")
            m.ball("dark:@nut=8fae4a", x, y, 0.031, 0.006, 6, 4, 0.7)


def basket(m, n):
    """A shopping basket with the first `n` things in it: a loaf or a packet, a box, fruit in front."""
    w, d, h = 0.15, 0.105, 0.09
    for z in (0.012, 0.036, 0.06, 0.086):
        k = 0.86 + 0.14 * z / h
        m.sweep(WOOD, [(x * k, y * k, z) for x, y in rrect(-w, -d, w, d, 0.03, 4)], 0.007 if z > 0.08 else 0.005, 6, closed=True)
    ring = rrect(-w, -d, w, d, 0.03, 4)
    m.prism(WOODD, [(x * 0.86, y * 0.86) for x, y in ring], 0, 0.008, plane="xy")
    for i in range(0, len(ring)):
        x, y = ring[i]
        m.sweep(WOODD, [(x * 0.86, y * 0.86, 0.004), (x, y, h)], 0.0035, 4)
    for s in (-1, 1):
        for k in range(1, 6):
            x = -w + 2 * w * k / 6
            m.sweep(WOODD, [(x * 0.86, s * d * 0.86, 0.004), (x, s * d, h)], 0.0035, 4)
    m.sweep(WOOD, [(0, -d, h), (0, -d * 0.95, 0.19), (0, 0, 0.225), (0, d * 0.95, 0.19), (0, d, h)], 0.008, 8)
    if n > 0:
        m.box("dark:@a=d39a4e", -0.115, 0.0, 0.01, -0.02, 0.075, 0.13, b=0.02, seg=3)
    if n > 1:
        m.box("dark:@b=f0d8b8", 0.015, 0.0, 0.01, 0.11, 0.07, 0.115, b=0.006)
        m.box("plastic:f7f2e6", 0.014, -0.0015, 0.05, 0.111, 0.0, 0.09)
    for x, y, z in () if n < 3 else ((-0.08, -0.05, 0.075), (-0.025, -0.055, 0.08), (0.03, -0.05, 0.076), (0.085, -0.052, 0.074), (0.0, -0.03, 0.1), (0.055, -0.035, 0.1)):
        m.ball("plastic:@c=f5d547", x, y, z, 0.03, 14, 9, 0.92)
        m.cyl("dark:5a4a2a", x, y, z + 0.024, 0.002, 0.01, seg=5)


@model("try_basket_0", ao=0.4)
def try_basket_0(m):
    """The empty basket."""
    basket(m, 0)


@model("try_basket_1", ao=0.4)
def try_basket_1(m):
    """With the loaf or packet."""
    basket(m, 1)


@model("try_basket_2", ao=0.4)
def try_basket_2(m):
    """With the box beside it."""
    basket(m, 2)


@model("try_basket_3", ao=0.4)
def try_basket_3(m):
    """Full."""
    basket(m, 3)


# ---------------------------------------------------------------------------------------------- made by hand
@model("try_measure", ao=0.4)
def try_measure(m):
    """The foot-measuring board on the floor: heel cup, a scale, the slide at the toes."""
    m.prism(WOOD, rrect(-0.13, -0.2, 0.13, 0.17, 0.02), 0, 0.016, plane="xy", b=0.003)
    m.prism(STEEL, rrect(-0.055, -0.17, 0.055, 0.14, 0.012), 0.0155, 0.018, plane="xy")
    for i in range(12):
        y = -0.155 + i * 0.022
        m.box("dark:2f3338", 0.03 if i % 2 else 0.018, y, 0.0175, 0.052, y + 0.003, 0.0188)
    m.lathe(STEEL, [(0.05, 0.016), (0.058, 0.016), (0.058, 0.05), (0.05, 0.05), (0.05, 0.016)], 14, a0=0, a1=180, cy=0.1)
    m.box("plastic:c0392b", -0.065, -0.165, 0.016, 0.065, -0.145, 0.045, b=0.004)


def sandal(m, x, s):
    """One sandal: sole, footbed, two crossed straps and a buckle."""
    out = [(-0.03, 0.11), (-0.036, 0.06), (-0.034, -0.01), (-0.046, -0.07), (-0.038, -0.118), (0.0, -0.135), (0.03, -0.112), (0.036, -0.05), (0.03, 0.02), (0.034, 0.075), (0.026, 0.112), (0, 0.124)]
    out = [(s * a, b) for a, b in out]
    with m.at(x, 0, 0):
        m.prism("dark:3a2a1e", out, 0, 0.012, plane="xy", b=0.002)
        m.prism("dark:c99a62", [(a * 0.95, b * 0.97) for a, b in out], 0.0115, 0.02, plane="xy", b=0.002)
        for y, q in ((-0.085, 14), (-0.045, -14)):
            with m.at(0, y, 0.016, rz=q * s):
                arc = [(-0.042, 0, 0), (-0.034, 0, 0.026), (0, 0, 0.038), (0.034, 0, 0.026), (0.042, 0, 0)]
                m.sweep("dark:@strap=8a5a34", arc, prof=[(-0.013, -0.002), (0.013, -0.002), (0.013, 0.002), (-0.013, 0.002)])
        arc = [(-0.034, 0.055, 0.016), (-0.036, 0.075, 0.05), (0, 0.115, 0.062), (0.036, 0.075, 0.05), (0.034, 0.055, 0.016)]
        m.sweep("dark:@strap=8a5a34", arc, prof=[(-0.002, -0.008), (0.002, -0.008), (0.002, 0.008), (-0.002, 0.008)])
        m.box(GOLD, s * 0.036 - 0.006, 0.058, 0.03, s * 0.036 + 0.006, 0.074, 0.046, b=0.002)


@model("try_sandals", ao=0.4)
def try_sandals(m):
    """A pair of leather sandals."""
    sandal(m, -0.055, 1)
    sandal(m, 0.055, -1)


@model("try_songkok", ao=0.4)
def try_songkok(m):
    """A songkok lying on its back on a cloth, so that the lining shows."""
    m.box("dark:e9efe9", -0.12, -0.1, 0, 0.12, 0.1, 0.004)
    with m.at(0, -0.02, 0.137, rx=-148):
        oval = lambda k, z: [(0.082 * k * math.cos(t), 0.1 * k * math.sin(t), z) for t in [i * TAU / 26 for i in range(26)]]  # noqa: E731
        m.loft("dark:26262e", [oval(1.0, 0), oval(0.99, 0.045), oval(0.95, 0.088), oval(0.9, 0.094)], caps=False)
        m.loft("dark:26262e", [oval(0.9, 0.094), oval(0.8, 0.088), oval(0.02, 0.086)], caps=False)
        m.loft("dark:@line=d9a83a", [oval(0.93, 0.002), oval(0.92, 0.07), oval(0.02, 0.072)][::-1], caps=False, recalc=False)
        m.sweep("dark:@line=d9a83a", oval(0.965, 0.0), 0.0042, 6, closed=True)
        m.sweep("dark:3a3a46", oval(0.965, 0.09), 0.003, 5, closed=True)


@model("try_kufi", ao=0.4)
def try_kufi(m):
    """A white knitted cap on a wooden block, bands and stars of coloured stitches."""
    m.lathe(WOOD, [(0, 0), (0.07, 0), (0.072, 0.012), (0.03, 0.02), (0.028, 0.05), (0, 0.05)], 20)
    prof = [(0.09, 0.05), (0.094, 0.055), (0.095, 0.1), (0.088, 0.128), (0.062, 0.146), (0, 0.153)]
    m.lathe("dark:fbf9f2", prof, 28)
    m.lathe("dark:e6e0d0", [(0, 0.05), (0.09, 0.05)], 28)
    for z in (0.062, 0.096):
        m.lathe("dark:@line=d9a83a", [(0.0945, z), (0.0968, z + 0.003), (0.0945, z + 0.006)], 28)
    for i in range(14):
        a = i * TAU / 14
        with m.at(0.0955 * math.cos(a), 0.0955 * math.sin(a), 0.082, rz=math.degrees(a) + 90, rx=0):
            with m.at(ry=45):
                m.box("dark:@line=d9a83a", -0.006, -0.0015, -0.006, 0.006, 0.0015, 0.006)
    ring_dots(m, "dark:@line=d9a83a", 0.055, 0.1475, 14, 0.0032)
    ring_dots(m, "dark:@line=d9a83a", 0.024, 0.1515, 8, 0.003)


@model("try_bell", ao=0.4)
def try_bell(m):
    """The desk bell and the guest book with its pen."""
    with m.at(-0.075, -0.01, 0):
        m.lathe(WOODD, [(0, 0), (0.062, 0), (0.064, 0.012), (0, 0.016)], 24)
        m.lathe(GOLD, [(0.052, 0.018), (0.056, 0.024), (0.046, 0.05), (0.026, 0.064), (0, 0.068)], 24)
        m.cyl(GOLD, 0, 0, 0.066, 0.005, 0.014, seg=8)
        m.ball(GOLD, 0, 0, 0.083, 0.009, 10, 7, 0.7)
    with m.at(0.075, 0.01, 0, rz=-10):
        m.box("dark:7a2a24", -0.072, -0.09, 0, 0.072, 0.09, 0.006)
        for s in (-1, 1):
            m.prism(CREAM, [(0, 0.006), (s * 0.066, 0.006), (s * 0.066, 0.012), (s * 0.02, 0.018), (0, 0.012)], -0.084, 0.084, plane="xz")
        for i in range(7):
            m.box("dark:8a94a4", 0.012, 0.056 - i * 0.02, 0.0135, 0.06, 0.0575 - i * 0.02, 0.0175 - 0.0)
        m.sweep("dark:24506a", [(-0.05, -0.07, 0.018), (-0.012, 0.05, 0.022)], 0.0035, 7)


@model("try_key", ao=0.4)
def try_key(m):
    """A room key with a big wooden tag on a cushion."""
    m.box("dark:7a2f38", -0.13, -0.1, 0, 0.13, 0.1, 0.034, b=0.016, seg=3)
    for x, y in ((-0.12, -0.09), (0.12, -0.09), (0.12, 0.09), (-0.12, 0.09)):
        m.ball(GOLD, x, y, 0.017, 0.011, 9, 6)
    with m.at(0, 0, 0.036, rz=22):
        m.sweep(GOLD, [(-0.085 + 0.022 * math.cos(t), 0.022 * math.sin(t), 0.004) for t in [i * TAU / 16 for i in range(16)]], 0.005, 7, closed=True)
        m.cyl(GOLD, -0.063, 0, 0.004, 0.0045, 0.095, seg=9, axis="x")
        for x, h in ((0.008, 0.02), (0.02, 0.026)):
            m.box(GOLD, x, -h, 0.0015, x + 0.008, 0, 0.0065)
        m.sweep("dark:c9b08a", [(-0.105, 0, 0.004), (-0.11, -0.035, 0.004), (-0.075, -0.06, 0.004)], 0.0025, 5)
        with m.at(-0.02, -0.065, 0, rz=-6):
            m.prism("plastic:@tag=2f7fa8", rrect(-0.058, -0.024, 0.066, 0.024, 0.02, 5), 0, 0.012, plane="xy", b=0.003)
            m.lathe(CREAM, [(0, 0.0118), (0.014, 0.0118), (0.014, 0.0132), (0, 0.0132)], 14, cx=0.024)


@model("try_book", ao=0.4)
def try_book(m):
    """An open picture book, its pages curving up from the spine."""
    m.box("plastic:@cover=8a5a2c", -0.165, -0.12, 0, 0.165, 0.12, 0.007, b=0.003)
    m.box("plastic:@cover=8a5a2c", -0.012, -0.12, 0, 0.012, 0.12, 0.011, b=0.003)
    for s in (-1, 1):
        top = [(0, 0.012), (0.02, 0.026), (0.055, 0.032), (0.1, 0.028), (0.156, 0.018)]
        m.prism(CREAM, [(0, 0.007)] + [(s * 0.156, 0.007)] + [(s * a, b) for a, b in top[::-1]], -0.112, 0.112, plane="xz")
    pic = [(0.022, 0.0272), (0.055, 0.0328), (0.1, 0.0288), (0.142, 0.0212)]
    for (a, za), (b, zb) in zip(pic, pic[1:]):  # the picture on the right page
        m.quad("dark:9fd0e4", (a, -0.01, za), (b, -0.01, zb), (b, 0.092, zb), (a, 0.092, za))
        m.quad("dark:8fbf5a", (a, -0.045, za + 0.0002), (b, -0.045, zb + 0.0002), (b, 0.02, zb + 0.0004), (a, 0.02, za + 0.0004))
    m.ball("plastic:@cover=8a5a2c", 0.075, 0.012, 0.031, 0.021, 12, 6, 0.16)
    m.ball("plastic:@cover=8a5a2c", 0.097, 0.032, 0.029, 0.012, 10, 6, 0.2)
    m.ball("plastic:f6d34a", 0.12, 0.072, 0.0265, 0.011, 10, 6, 0.2)
    for i in range(8):  # lines of writing on the left
        y, x1 = 0.082 - i * 0.02, -0.03 - 0.022 * (i % 4 == 3)
        q = [(-0.142, 0.0214), (-0.1, 0.029), (-0.055, 0.033), (x1, 0.0285)]
        for (a, za), (b, zb) in zip(q, q[1:]):
            m.quad("dark:5a5048", (a, y - 0.0028, za), (b, y - 0.0028, zb), (b, y + 0.0028, zb), (a, y + 0.0028, za))


@model("try_frame", ao=0.3, ground=False)
def try_frame(m):
    """A picture frame held up in both hands, 0.46 x 0.38 m; the picture itself is drawn by the game."""
    for x0, z0, x1, z1 in ((-0.23, -0.19, 0.23, -0.155), (-0.23, 0.155, 0.23, 0.19), (-0.23, -0.155, -0.195, 0.155), (0.195, -0.155, 0.23, 0.155)):
        m.box("plastic:@frame=b98448", x0, -0.022, z0, x1, 0.006, z1, b=0.006, seg=2)
    m.box("dark:a8895a", -0.2, 0.0, -0.16, 0.2, 0.005, 0.16)


@model("try_bar", ao=0.3, ground=False)
def try_bar(m):
    """The turned bar a cloth or rug hangs from."""
    m.cyl(WOOD, -0.27, 0, 0, 0.011, 0.54, seg=10, axis="x")
    for s in (-1, 1):
        m.ball(GOLD, s * 0.275, 0, 0, 0.018, 10, 7)


@model("try_clip", ao=0.3, ground=False)
def try_clip(m):
    """A clipboard for the drawing."""
    m.prism(WOOD, rrect(-0.18, -0.2, 0.18, 0.2, 0.015), 0.0, 0.008, plane="xz", b=0.002)
    m.box(STEEL, -0.06, -0.012, 0.165, 0.06, 0.0, 0.195, b=0.003)
    m.cyl(STEEL, -0.05, -0.012, 0.19, 0.006, 0.1, seg=8, axis="x")


@model("try_pump", ao=0.4)
def try_pump(m):
    """A bicycle wheel lying against a stand, and the foot pump's barrel."""
    with m.at(-0.04, 0.12, 0.31, rx=-6):
        m.sweep("dark:24262a", [(0.29 * math.cos(t), 0, 0.29 * math.sin(t)) for t in [i * TAU / 36 for i in range(36)]], 0.02, 9, closed=True, up=(0, 1, 0))
        m.sweep(CHROME, [(0.262 * math.cos(t), 0, 0.262 * math.sin(t)) for t in [i * TAU / 36 for i in range(36)]], 0.009, 7, closed=True, up=(0, 1, 0))
        m.cyl(CHROME, 0, -0.035, 0, 0.02, 0.07, seg=12, axis="y")
        for i in range(18):
            a, k = i * TAU / 18, 0.015 * (1 if i % 2 else -1)
            m.sweep(CHROME, [(0.018 * math.cos(a + 0.5), k, 0.018 * math.sin(a + 0.5)), (0.256 * math.cos(a), 0, 0.256 * math.sin(a))], 0.0016, 4)
    for s in (-1, 1):
        m.sweep(STEEL, [(-0.04 + s * 0.06, 0.05, 0.004), (-0.04 + s * 0.06, 0.2, 0.004), (-0.04 + s * 0.06, 0.165, 0.2)], 0.007, 6)
    m.box("plastic:2f6ab8", 0.27, -0.13, 0, 0.39, 0.03, 0.014, b=0.004)
    m.cyl("plastic:2f6ab8", 0.33, -0.05, 0.012, 0.022, 0.4, seg=14, b=0.004)
    m.lathe(CHROME, [(0.023, 0.405), (0.026, 0.41), (0.026, 0.42), (0.01, 0.424)], 14, cx=0.33, cy=-0.05)
    m.sweep("dark:2a2c30", [(0.31, -0.05, 0.03), (0.24, -0.09, 0.015), (0.12, -0.06, 0.02), (0.0, 0.05, 0.045)], 0.007, 7)


@model("try_pump_push", ground=False, ao=0.3)
def try_pump_push(m):
    """The pump's rod and handle: goes down with every push."""
    m.cyl(CHROME, 0.33, -0.05, -0.2, 0.007, 0.38, seg=8)
    m.cyl(WOOD, 0.24, -0.05, 0.18, 0.014, 0.18, seg=10, axis="x")


@model("try_bikebell", ao=0.4)
def try_bikebell(m):
    """A bicycle bell on a piece of handlebar."""
    m.box(WOODD, -0.1, -0.045, 0, 0.1, 0.045, 0.012, b=0.004)
    for x in (-0.075, 0.075):
        m.box(WOOD, x - 0.012, -0.02, 0.01, x + 0.012, 0.02, 0.05, b=0.003)
    m.cyl(CHROME, -0.12, 0, 0.045, 0.012, 0.24, seg=12, axis="x")
    m.lathe("dark:2a2c30", [(0, 0.056), (0.024, 0.056), (0.024, 0.066), (0, 0.066)], 14)
    m.lathe("plastic:@bell=cfd6dc", [(0.05, 0.066), (0.052, 0.072), (0.047, 0.092), (0.03, 0.108), (0, 0.113)], 24)
    m.lathe(CHROME, [(0.049, 0.064), (0.053, 0.067), (0.049, 0.07)], 24)
    m.ball(CHROME, 0, 0, 0.114, 0.006, 8, 5)
    m.sweep(CHROME, [(0.03, -0.02, 0.062), (0.06, -0.035, 0.064), (0.075, -0.04, 0.074)], 0.005, 6)


@model("try_top", ground=False, ao=0.3)
def try_top(m):
    """A gasing: a heavy turned top, its tip on z = 0."""
    m.lathe(STEEL, [(0, 0), (0.004, 0.003), (0.009, 0.022)], 12)
    m.lathe("plastic:@body=c8382e", [(0.009, 0.02), (0.03, 0.03), (0.082, 0.052), (0.09, 0.066)], 28)
    m.lathe(GOLD, [(0.09, 0.066), (0.093, 0.072), (0.09, 0.078)], 28)
    m.lathe("plastic:@body=c8382e", [(0.09, 0.078), (0.076, 0.092), (0.03, 0.104)], 28)
    m.lathe(CREAM, [(0.064, 0.0963), (0.058, 0.0985), (0.05, 0.1)], 28)
    m.lathe(WOOD, [(0.03, 0.104), (0.02, 0.112), (0.014, 0.13), (0.02, 0.146), (0.014, 0.156), (0, 0.158)], 18)
    for i in range(6):  # painted wedges, so that the turning shows
        with m.at(rz=i * 60):
            m.quad(CREAM, (0.076, -0.008, 0.0925), (0.076, 0.008, 0.0925), (0.036, 0.004, 0.1035), (0.036, -0.004, 0.1035))


def pot_(m):
    """A clay pot with a rim, on a saucer, full of soil."""
    m.lathe(CLAY, [(0, 0), (0.072, 0), (0.08, 0.01), (0.074, 0.012), (0, 0.006)], 24)
    m.lathe(CLAY, [(0.046, 0.006), (0.066, 0.085), (0.076, 0.086), (0.079, 0.108), (0.07, 0.11), (0.066, 0.096)], 24)
    m.lathe("dark:4a3322", [(0.068, 0.096), (0.05, 0.101), (0, 0.104)], 20)
    heap(m, "dark:3a271a", 0.055, 0.1, 16, 0.007, 0.2)


def leaf(m, x, y, z, rz, ln, tilt=35):
    """One bent leaf."""
    with m.at(x, y, z, rz=rz, ry=-tilt):
        for s in (-1, 1):
            m.quad("dark:4f9a3f", (0, 0, 0), (ln * 0.5, s * ln * 0.26, 0.004), (ln, 0, -0.006), (ln * 0.5, 0, -0.004), both=True)


@model("try_pot0", ao=0.4)
def try_pot0(m):
    """The pot with a seed on the soil and a little trowel."""
    pot_(m)
    m.ball("plastic:e8d9b0", 0.01, -0.02, 0.108, 0.0085, 9, 6, 0.6)
    with m.at(0.105, -0.05, 0.012, rz=70, ry=-4):
        m.cyl(WOOD, -0.1, 0, 0.004, 0.008, 0.075, seg=9, axis="x")
        m.box(STEEL, -0.028, -0.004, 0.001, 0.005, 0.004, 0.007)
        m.prism(STEEL, [(0.0, -0.02), (0.045, -0.018), (0.07, 0), (0.045, 0.018), (0.0, 0.02)], 0, 0.004, plane="xy")


@model("try_pot1", ao=0.4)
def try_pot1(m):
    """The sprout."""
    pot_(m)
    m.sweep("dark:6fae4a", [(0, 0, 0.1), (0.004, 0, 0.125), (0, 0, 0.15)], 0.0035, 6)
    leaf(m, 0, 0, 0.148, 0, 0.04)
    leaf(m, 0, 0, 0.148, 180, 0.04)


@model("try_pot2", ao=0.4)
def try_pot2(m):
    """In bloom: a tall flower with six leaves."""
    pot_(m)
    m.sweep("dark:4f8a3a", [(0, 0, 0.1), (0.008, 0, 0.16), (0, -0.004, 0.225)], 0.0042, 7)
    for i in range(6):
        leaf(m, 0.003, 0, 0.112 + i * 0.013, i * 137, 0.062 - i * 0.004, 30)
    with m.at(0, -0.012, 0.236, rx=62):
        for i in range(14):
            with m.at(rz=i * 360 / 14, z=0.002 * (i % 2)):
                m.prism("dark:@flower=f2b632", [(0.018, -0.006), (0.036, -0.011), (0.056, 0), (0.036, 0.011), (0.018, 0.006)], 0, 0.003, plane="xy")
        m.lathe("dark:6a4420", [(0, -0.004), (0.022, -0.003), (0.024, 0.005), (0.015, 0.011), (0, 0.012)], 16)


@model("try_tin", ao=0.4)
def try_tin(m):
    """An open first-aid tin: a crescent on the lid, plasters, a roll of bandage, a thermometer."""
    m.box("plastic:f4f6f4", -0.13, -0.07, 0, 0.13, 0.08, 0.006, b=0.002)
    for x0, y0, x1, y1 in ((-0.13, -0.07, 0.13, -0.065), (-0.13, 0.075, 0.13, 0.08), (-0.13, -0.07, -0.125, 0.08), (0.125, -0.07, 0.13, 0.08)):
        m.box("plastic:f4f6f4", x0, y0, 0, x1, y1, 0.055)
    m.sweep(STEEL, [(-0.13, -0.07, 0.055), (0.13, -0.07, 0.055), (0.13, 0.08, 0.055), (-0.13, 0.08, 0.055)], 0.0035, 6, closed=True)
    with m.at(0, 0.084, 0.055, rx=-14):
        m.box("plastic:f4f6f4", -0.13, 0, 0, 0.13, 0.012, 0.15, b=0.003)
        moon = [(0.034 * math.cos(t), 0.034 * math.sin(t)) for t in [math.radians(a) for a in range(50, 311, 20)]]
        moon += [(0.012 + 0.026 * math.cos(t), 0.026 * math.sin(t)) for t in [math.radians(a) for a in range(290, 69, -20)]]
        with m.at(0, 0, 0.078):
            m.prism("plastic:2f9e5b", moon, -0.003, 0.001, plane="xz")
    for i in range(3):
        with m.at(-0.08 + i * 0.014, -0.02 + i * 0.018, 0.03 + i * 0.006, rz=20 - i * 12, rx=8):
            m.prism("dark:e8b48a", rrect(-0.036, -0.012, 0.036, 0.012, 0.011, 4), 0, 0.003, plane="xy")
            m.box("dark:f6e2cc", -0.011, -0.01, 0.0028, 0.011, 0.01, 0.0042)
    for x, y in ((0.035, 0.03), (0.09, 0.028)):
        m.cyl("dark:fbf9f4", x, y, 0.006, 0.026, 0.05, seg=18, b=0.003)
        m.lathe("dark:e0dccf", [(0.012, 0.0562), (0.018, 0.0565), (0.012, 0.0568)], 14, cx=x, cy=y)
    m.cyl("plastic:9fd0e4", 0.02, -0.04, 0.014, 0.006, 0.085, seg=9, axis="x")
    m.ball("plastic:c8382e", 0.108, -0.04, 0.014, 0.0075, 9, 6)


@model("try_towel", ao=0.4)
def try_towel(m):
    """Rolled towels, a wooden comb and a shampoo bottle."""
    for x, y, z in ((-0.085, 0.03, 0.032), (-0.018, 0.03, 0.032), (-0.052, 0.03, 0.09)):
        m.cyl("dark:@towel=4a8ac8", x, y - 0.09, z, 0.032, 0.17, seg=16, axis="y", b=0.006)
        m.sweep("dark:f3efe4", [(x + (0.006 + 0.0022 * k) * math.cos(k * 0.8), y - 0.0915, z + (0.006 + 0.0022 * k) * math.sin(k * 0.8)) for k in range(10)], 0.0016, 4)
    m.cyl("plastic:f2ede2", 0.075, 0.045, 0, 0.028, 0.095, seg=18, b=0.006)
    m.lathe("plastic:@towel=4a8ac8", [(0.0285, 0.03), (0.0295, 0.032), (0.0295, 0.066), (0.0285, 0.068)], 18, cx=0.075, cy=0.045)
    m.cyl("dark:2f3338", 0.075, 0.045, 0.093, 0.01, 0.022, seg=10)
    m.box("dark:2f3338", 0.055, 0.036, 0.112, 0.082, 0.054, 0.121, b=0.003)
    with m.at(0.085, -0.065, 0.002, rz=18):
        m.box(WOOD, -0.06, 0, 0, 0.06, 0.014, 0.007, b=0.002)
        for i in range(17):
            m.box(WOOD, -0.057 + i * 0.007, -0.024, 0.001, -0.0535 + i * 0.007, 0.002, 0.006)


def cape_ring(z, rx, front, back, wave, n=60):
    """One round of the barber's cape: wide over the lap, close behind, in soft folds that deepen toward the hem."""
    out = []
    for i in range(n):
        t = i * TAU / n
        s, k = math.sin(t), 1 + wave * math.cos(12 * t + 0.6) + wave * 0.4 * math.cos(7 * t)
        out.append((rx * math.cos(t) * k, (-front if s > 0 else back) * abs(s) ** 0.86 * k, z))
    return out


# height above the feet's level of a sitting hero, half the width, how far forward, how far back, depth of the folds
CAPE = ((0.8, 0.094, 0.094, 0.094, 0), (0.775, 0.112, 0.118, 0.108, 0.01), (0.735, 0.17, 0.175, 0.12, 0.02), (0.68, 0.235, 0.235, 0.135, 0.022), (0.625, 0.29, 0.305, 0.14, 0.024),
        (0.58, 0.33, 0.375, 0.145, 0.026), (0.535, 0.366, 0.43, 0.15, 0.03), (0.47, 0.392, 0.47, 0.15, 0.032), (0.36, 0.402, 0.485, 0.152, 0.04), (0.2, 0.412, 0.495, 0.155, 0.055))


def cape_top(x, y):
    """How high the cape is at a point before the middle: between the two rounds the point lies between."""
    reach = [math.hypot(x / rx, y / front) for _, rx, front, _, _ in CAPE]
    for k in range(len(CAPE) - 1):
        if reach[k] >= 1 > reach[k + 1]:
            t = (reach[k] - 1) / (reach[k] - reach[k + 1])
            return CAPE[k][0] + (CAPE[k + 1][0] - CAPE[k][0]) * t
    return CAPE[0][0]


@model("try_cape", ground=False, ao=0.5)
def try_cape(m):
    """The barber's cape as it lies on somebody who sits, a paper collar round the neck (reference/barber.jpg)."""
    m.loft("dark:@cape=3f78c8", [cape_ring(*r) for r in CAPE], caps=False)
    m.lathe("plastic:fbf7ee", [(0.092, 0.785), (0.101, 0.79), (0.103, 0.815), (0.097, 0.826), (0.088, 0.826)], 28)


@model("try_cape_grow", ground=False, ao=0.2)
def try_cape_grow(m):
    """The little tufts of hair on it."""
    spots = [(-0.1, -0.22), (0.07, -0.25), (0.0, -0.29), (-0.17, -0.26), (0.15, -0.29), (-0.06, -0.35), (0.1, -0.38), (-0.14, -0.37), (0.02, -0.42), (0.2, -0.34), (0.17, -0.12), (-0.18, -0.1)]
    for i, (x, y) in enumerate(spots):
        z = cape_top(x, y) - 0.004
        for k in range(4):
            a, b = i * 1.7 + k * 0.5, 0.016 + 0.004 * (k % 3)
            m.sweep("dark:" + ("3a2a22" if (i + k) % 3 else "2a1e1a"), [(x + math.cos(a) * b * j + 0.004 * k, y + math.sin(a) * b * j * 0.7, z + 0.012 + 0.005 * (1 - j * j)) for j in (-1, 0, 1)], 0.0024, 4)


def cushion(m):
    """The jeweller's velvet cushion."""
    m.box("dark:24305a", -0.125, -0.1, 0, 0.125, 0.1, 0.036, b=0.017, seg=3)


@model("try_brooch_star", ao=0.4)
def try_brooch_star(m):
    """An eight-pointed star of gold with a pearl."""
    cushion(m)
    p = [((0.066 if i % 2 == 0 else 0.041) * math.cos(i * TAU / 16), (0.066 if i % 2 == 0 else 0.041) * math.sin(i * TAU / 16)) for i in range(16)]
    m.prism(GOLD, p, 0.035, 0.044, plane="xy", b=0.003)
    m.prism(GOLD, [(x * 0.62, y * 0.62) for x, y in p], 0.043, 0.05, plane="xy", b=0.003)
    m.ball(CREAM, 0, 0, 0.053, 0.012, 14, 9)


@model("try_brooch_moon", ao=0.4)
def try_brooch_moon(m):
    """A crescent with a little star."""
    cushion(m)
    o = [(0.064 * math.cos(math.radians(a)), 0.064 * math.sin(math.radians(a))) for a in range(40, 321, 14)]
    o += [(0.022 + 0.05 * math.cos(math.radians(a)), 0.05 * math.sin(math.radians(a))) for a in range(300, 59, -14)]
    m.prism(GOLD, o, 0.035, 0.046, plane="xy", b=0.003)
    m.prism(GOLD, [(0.03 + (0.022 if i % 2 == 0 else 0.01) * math.cos(i * TAU / 10), (0.022 if i % 2 == 0 else 0.01) * math.sin(i * TAU / 10)) for i in range(10)], 0.035, 0.045, plane="xy", b=0.002)


@model("try_brooch_flower", ao=0.4)
def try_brooch_flower(m):
    """Eight petals round a pearl."""
    cushion(m)
    for i in range(8):
        with m.at(0.038 * math.cos(i * TAU / 8), 0.038 * math.sin(i * TAU / 8), 0.038, rz=i * 45, sx=1.35):
            m.ball(GOLD, 0, 0, 0, 0.017, 12, 7, 0.55)
    m.ball(CREAM, 0, 0, 0.048, 0.015, 14, 9)


@model("try_mortar", ao=0.4)
def try_mortar(m):
    """A brass mortar with its pestle, the spice in it, two little bowls beside."""
    with m.at(-0.03, 0.02, 0):
        out = [(0.045, 0), (0.05, 0.008), (0.03, 0.02), (0.046, 0.04), (0.064, 0.085), (0.072, 0.092)]
        m.lathe(GOLD, [(0, 0)] + out, 24)
        m.lathe(GOLD, [(0.072, 0.092), (0.064, 0.095), (0.056, 0.086), (0.05, 0.066)], 24, inner=True)
        m.lathe("dark:@spice=8fae6a", [(0.052, 0.066), (0.03, 0.073), (0, 0.076)], 20)
        heap(m, "dark:@spice=8fae6a", 0.038, 0.071, 16, 0.006, 0.4)
        ring_dots(m, GOLD, 0.057, 0.066, 16, 0.0045)
    for x, y, s in ((0.1, -0.05, "c8382e"), (0.105, 0.05, "e0a52a")):
        with m.at(x, y, 0):
            shell(m, CREAM, [(0.02, 0), (0.026, 0.004), (0.038, 0.026)], 0.003, 16)
            m.lathe("dark:" + s, [(0.033, 0.02), (0.012, 0.031), (0, 0.033)], 14)


@model("try_mortar_push", ground=False, ao=0.2)
def try_mortar_push(m):
    """The pestle: stamps with every turn."""
    with m.at(-0.03, 0.02, 0.07, ry=18, rx=-8):
        m.lathe(GOLD, [(0, 0), (0.014, 0.004), (0.016, 0.018), (0.008, 0.036), (0.0075, 0.11), (0.013, 0.12), (0.01, 0.135), (0, 0.138)], 14)


@model("try_lantern", ao=0.3)
def try_lantern(m):
    """A brass lantern with six panes of coloured glass."""
    m.lathe(GOLD, [(0, 0), (0.066, 0), (0.07, 0.008), (0.056, 0.022), (0.05, 0.03)], 12)
    with m.shade(0):
        m.lathe("lamp:@glass=4a8ae0", [(0, 0.03), (0.046, 0.03), (0.056, 0.085), (0.046, 0.135), (0, 0.136)], 6)
        m.lathe(GOLD, [(0.05, 0.134), (0.062, 0.14), (0.045, 0.168), (0.02, 0.186), (0, 0.19)], 6)
    for i in range(6):
        a = i * TAU / 6
        m.sweep(GOLD, [(r * math.cos(a), r * math.sin(a), z) for r, z in ((0.047, 0.028), (0.058, 0.085), (0.047, 0.138))], 0.0035, 6)
    for z, r in ((0.031, 0.05), (0.085, 0.0585), (0.135, 0.05)):
        m.sweep(GOLD, [(r * math.cos(i * TAU / 6), r * math.sin(i * TAU / 6), z) for i in range(6)], 0.0032, 5, closed=True)
    m.ball(GOLD, 0, 0, 0.194, 0.009, 9, 6)
    m.sweep(GOLD, [(0.02 * math.cos(t), 0, 0.22 + 0.02 * math.sin(t)) for t in [i * TAU / 14 for i in range(14)]], 0.0028, 5, closed=True, up=(0, 1, 0))


# ---------------------------------------------------------------------------------------------- the potter, the camel
def wheel(m):
    """The potter's wheel head with a splash of slip."""
    m.cyl(WOODD, 0, 0, 0, 0.13, 0.018, seg=30, b=0.004)
    m.lathe("dark:a8653c", [(0.085, 0.0178), (0.08, 0.0205), (0, 0.021)], 24)
    for i in range(3):
        with m.at(rz=i * 120):
            m.box("dark:c98a5a", 0.095, -0.004, 0.0175, 0.122, 0.004, 0.0192)


@model("try_clay0", ao=0.4)
def try_clay0(m):
    """A lump of clay with a hollow pressed in the middle."""
    wheel(m)
    m.lathe(CLAY, [(0.064, 0.02), (0.07, 0.035), (0.062, 0.062), (0.045, 0.072), (0.025, 0.062), (0, 0.052)], 26)


@model("try_clay1", ao=0.4)
def try_clay1(m):
    """The sides pulled up, the potter's rings on them."""
    wheel(m)
    prof = [(0.045, 0.02)] + [(0.05 + 0.018 * math.sin(math.pi * k / 11) + 0.0012 * (k % 2), 0.028 + 0.0092 * k) for k in range(12)]
    shell(m, CLAY, prof, 0.007, 26)


@model("try_clay2", ao=0.4)
def try_clay2(m):
    """The glazed pot: a full belly, a neck, bands of the chosen glaze with a zigzag."""
    m.lathe("plastic:@glaze=2f6ab8", [(0, 0), (0.042, 0), (0.046, 0.008), (0.07, 0.05), (0.075, 0.078), (0.066, 0.108), (0.04, 0.13), (0.034, 0.142), (0.044, 0.162), (0.04, 0.165), (0.03, 0.148)], 30)
    m.lathe("dark:2a1a14", [(0.031, 0.148), (0, 0.146)], 20)
    for r, z in ((0.0745, 0.062), (0.0735, 0.096)):
        m.lathe(CREAM, [(r - 0.003, z - 0.003), (r + 0.0012, z), (r - 0.003, z + 0.003)], 30)
    zig = []
    for i in range(24):
        a = i * TAU / 24
        zig.append((0.0762 * math.cos(a), 0.0762 * math.sin(a), 0.079 + (0.009 if i % 2 else -0.009)))
    m.sweep(CREAM, zig, 0.002, 5, closed=True)


@model("try_camel", ao=0.4)
def try_camel(m):
    """A wooden camel on wheels, a saddle cloth with tassels on its back, a pull string."""
    wood = "dark:c79a5a"
    side = [(-0.1, 0.075), (-0.085, 0.062), (-0.05, 0.062), (0.04, 0.062), (0.062, 0.07), (0.082, 0.1), (0.092, 0.135), (0.09, 0.158), (0.112, 0.16), (0.13, 0.166),
            (0.132, 0.18), (0.112, 0.19), (0.088, 0.192), (0.072, 0.176), (0.064, 0.13), (0.045, 0.114), (0.025, 0.12), (0.0, 0.158), (-0.018, 0.166), (-0.036, 0.156), (-0.06, 0.12), (-0.095, 0.108), (-0.104, 0.09)]
    m.prism(wood, side, -0.026, 0.026, plane="xz", b=0.006, seg=2)
    for x in (-0.078, 0.045):
        for s in (-1, 1):
            m.box(wood, x - 0.009, s * 0.017 - 0.008, 0.016, x + 0.011, s * 0.017 + 0.008, 0.072, b=0.003)
    m.box(WOODD, -0.115, -0.034, 0.012, 0.085, 0.034, 0.02, b=0.002)
    for x in (-0.085, 0.055):
        for s in (-1, 1):
            m.cyl("plastic:b5342c", x, s * 0.036 - (0.01 if s < 0 else 0), 0.014, 0.0145, 0.01, seg=14, axis="y")
    ear = [(0.0, 0), (0.006, 0.012), (0.012, 0)]
    for s in (-1, 1):
        m.prism(wood, [(0.078 + a, 0.188 + b) for a, b in ear], s * 0.014, s * 0.02, plane="xz")
        m.ball("dark:2a1a14", 0.108, s * 0.0265, 0.178, 0.0035, 7, 5)
    cloth = [(-0.05, 0.07), (0.02, 0.07), (0.018, 0.122), (0.002, 0.16), (-0.018, 0.17), (-0.038, 0.16), (-0.053, 0.124)]
    m.prism("dark:@rug=b5342c", cloth, -0.031, 0.031, plane="xz", b=0.002)
    for s in (-1, 1):
        m.box(GOLD, -0.05, s * 0.0315 - 0.0008, 0.08, 0.02, s * 0.0315 + 0.0008, 0.087)
        for k in range(5):
            m.box(GOLD, -0.047 + k * 0.0145, s * 0.031 - 0.0015, 0.058, -0.042 + k * 0.0145, s * 0.031 + 0.0015, 0.071)
    m.sweep("dark:f3efe4", [(0.085, 0, 0.018), (0.12, -0.03, 0.004), (0.1, -0.075, 0.003), (0.03, -0.085, 0.003)], 0.0022, 5)


# ---------------------------------------------------------------------------------------------- the visit to the clinic
def heart_shape(r, n=30):
    """The outline of a heart about 2 r high."""
    pts = []
    for i in range(n):
        t = i * TAU / n
        pts.append((r * math.sin(t) ** 3, r * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16))
    return pts


def star_shape(r, k=0.5, n=5):
    """A star with n points."""
    return [(r * (1 if i % 2 == 0 else k) * math.sin(i * math.pi / n), r * (1 if i % 2 == 0 else k) * math.cos(i * math.pi / n)) for i in range(2 * n)]


def moon_shape(r, n=12):
    """A crescent, open to the right."""
    out = [(r * math.cos(a), r * math.sin(a)) for a in [math.radians(60 + 240 * i / n) for i in range(n + 1)]]
    inn = [(r * 0.42 + r * 0.8 * math.cos(a), r * 0.8 * math.sin(a)) for a in [math.radians(75 + 210 * i / n) for i in range(n + 1)]]
    return [(x + r * 0.2, z) for x, z in out + inn[::-1]]


@model("try_number", ground=False, ao=0.2)
def try_number(m):
    """The slip with one's number: a card 0.15 x 0.19 m, "12" in big figures, a little heart, a green band."""
    m.box("plastic:fffdf4", -0.075, -0.003, 0, 0.075, 0.003, 0.19, b=0.0015)
    m.box("plastic:1a8c7a", -0.0755, -0.0036, 0.15, 0.0755, 0.0036, 0.1905)
    m.prism("plastic:fffdf4", [(x, 0.17 + z) for x, z in heart_shape(0.012)], -0.0046, -0.0034, plane="xz")
    seg = {"1": "bc", "2": "abged"}
    w, h, t = 0.042, 0.042, 0.01
    for k, ch in enumerate("12"):
        x = -0.052 + k * 0.052
        for s in seg[ch]:
            a, b, dx, dz = {"a": (0, 2 * h, w, t), "g": (0, h, w, t), "d": (0, 0, w, t), "b": (w - t, h, t, h + t), "c": (w - t, 0, t, h + t), "e": (0, 0, t, h + t)}[s]
            m.box("dark:1d3a3a", x + a, -0.0044, 0.028 + b, x + a + dx, -0.0028, 0.028 + b + dz)


@model("try_heart", ground=False, ao=0.0)
def try_heart(m):
    """The heartbeat one hears: a plump red heart, 0.15 m, with a soft light on it. It beats with every tap."""
    pts = heart_shape(0.075, 36)
    rings = [[(x * k, y, z * k + 0.004 * (1 - k)) for x, z in pts] for y, k in ((0.03, 0.0001), (0.027, 0.42), (0.018, 0.76), (0.006, 0.96), (-0.004, 1.0), (-0.016, 0.9), (-0.028, 0.66), (-0.035, 0.36), (-0.037, 0.0001))]
    m.loft("plastic:e0354a", rings)
    with m.at(-0.028, -0.029, 0.03, ry=-34, sx=1.7):
        m.ball("plastic:ffc2c8", 0, 0, 0, 0.0085, 10, 6, 0.9)


@model("try_thermo", ground=False, ao=0.25)
def try_thermo(m):
    """A thermometer with a little window that lights up green, 0.2 m, lying across the hands."""
    m.prism("plastic:f6f8f8", rrect(-0.055, -0.021, 0.095, 0.021, 0.019, 5), -0.011, 0.011, plane="xz", b=0.004)
    m.loft("plastic:f6f8f8", [[(x, r * math.cos(a), r * 1.15 * math.sin(a)) for a in [i * TAU / 12 for i in range(12)]] for x, r in ((-0.05, 0.0105), (-0.066, 0.0075), (-0.094, 0.0055))])
    m.ball("chrome:ffffff", -0.097, 0, 0, 0.0062, 12, 8)
    m.box("dark:20343a", -0.034, -0.0126, -0.0125, 0.044, -0.0104, 0.0125, b=0.001)
    m.box("lamp:8fe6bc", -0.031, -0.0134, -0.0098, 0.041, -0.012, 0.0098)
    for i, up in enumerate((0.004, 0.006, 0.004)):
        m.box("dark:1d3a3a", -0.02 + i * 0.019, -0.0141, -up, -0.01 + i * 0.019, -0.0132, up)
    m.cyl("plastic:1a8c7a", 0.068, -0.0125, 0, 0.0095, 0.004, seg=14, axis="y")


@model("try_plaster", ao=0.35)
def try_plaster(m):
    """A plaster in one's own colour with stars on it, 0.19 m, ready on the tray, and a roll of gauze."""
    with m.at(0, -0.03, 0.004, rz=-12):
        m.prism("dark:@band=e0524a", rrect(-0.095, -0.032, 0.095, 0.032, 0.03, 6), 0, 0.006, plane="xy", b=0.0015)
        m.prism("dark:fbf1e4", rrect(-0.032, -0.027, 0.032, 0.027, 0.006, 3), 0.0055, 0.0095, plane="xy", b=0.001)
        for s in (-1, 1):
            m.prism("dark:fffdf4", [(s * 0.063 + x, y) for x, y in star_shape(0.016)], 0.0058, 0.0072, plane="xy")
            for x, y in ((0.046, 0.016), (0.046, -0.016), (0.08, 0.013), (0.08, -0.013)):
                m.cyl("dark:fbf1e4", s * x, y, 0.0056, 0.0022, 0.0012, seg=7)
        m.prism("dark:e0354a", [(x, y) for x, y in heart_shape(0.013, 20)], 0.0094, 0.0104, plane="xy")
    m.cyl("dark:fbf9f4", 0.08, 0.075, 0.001, 0.03, 0.055, seg=20, b=0.004)
    m.lathe("dark:d9d4c6", [(0.012, 0.0566), (0.02, 0.057), (0.012, 0.0572)], 14, cx=0.08, cy=0.075)


def sticker(m, shape, fill):
    """A round sticker, 0.13 m, with a white edge, a coloured field and a raised shape."""
    ring = [(0.065 * math.cos(i * TAU / 32), 0.065 * math.sin(i * TAU / 32)) for i in range(32)]
    m.prism("plastic:ffffff", ring, -0.003, 0.003, plane="xz", b=0.001)
    m.prism("plastic:@back=f2c03a", [(x * 0.88, z * 0.88) for x, z in ring], -0.0044, -0.0028, plane="xz")
    m.prism(fill, shape, -0.0085, -0.004, plane="xz", b=0.0015)


@model("try_sticker_star", ground=False, ao=0.1)
def try_sticker_star(m):
    """The brave star."""
    sticker(m, star_shape(0.044), "plastic:fffbe6")


@model("try_sticker_heart", ground=False, ao=0.1)
def try_sticker_heart(m):
    """The kind heart."""
    sticker(m, heart_shape(0.036), "plastic:fffbe6")


@model("try_sticker_moon", ground=False, ao=0.1)
def try_sticker_moon(m):
    """The quiet moon."""
    sticker(m, moon_shape(0.04), "plastic:fffbe6")
