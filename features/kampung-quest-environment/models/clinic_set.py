"""The neighbourhood clinic (PLAY-033): front desk, beam seats, toy corner, the partition of the doctor's room with its
sliding door, couch, desk, scale with height rod, eye chart, sink, water, plant, posters and light panels.
Everything stands on z = 0 and faces -Y (wall pieces hang with their back at y = 0). Metres. Shapes instead of letters:
the youngest visitors cannot read yet. Reference page: reference/reference.md, "The clinic"."""
import math

from envkit import TAU, model, rrect
from shops_set import c, leafy, pic

TEAL, TEALD, WHITE, PALE = c("1a8c7a"), c("14695c"), c("fbfaf6"), c("dcece8")
SEAT, SEATD = c("@seat=1a8c7a"), c("@seatd=14695c")  # the hall of the clinic is teal, the barber's waiting bench navy
STEEL, INK, SUN, CORAL, SKY = c("aab4b6"), c("1f3636"), c("f2c14a"), c("ef7f6a"), c("8ec4e0")
WOOD, SCREEN, PAPER = pic("d2a56c", "wood"), "lamp:9fd8e8", c("fffdf4")
CHROME, GLASS, FROST = "chrome:ffffff", "glass:dfeef2", c("e6f3f1")


def star(r, k=0.46, n=5):
    return [(r * (1 if i % 2 == 0 else k) * math.sin(i * math.pi / n), r * (1 if i % 2 == 0 else k) * math.cos(i * math.pi / n)) for i in range(2 * n)]


def heart(r, n=26):
    """A heart of height about 2 r."""
    pts = []
    for i in range(n):
        t = i * TAU / n
        pts.append((r * math.sin(t) ** 3, r * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16))
    return pts


def moon(r, n=12):
    out = [(r * math.cos(a), r * math.sin(a)) for a in [math.radians(60 + 240 * i / n) for i in range(n + 1)]]
    inn = [(r * 0.42 + r * 0.8 * math.cos(a), r * 0.8 * math.sin(a)) for a in [math.radians(75 + 210 * i / n) for i in range(n + 1)]]
    return out + inn[::-1]


def house(r):
    return [(-r * 0.75, -r * 0.8), (r * 0.75, -r * 0.8), (r * 0.75, r * 0.1), (r, r * 0.1), (0, r), (-r, r * 0.1), (-r * 0.75, r * 0.1)]


def sign(m, mat, pts, x, y, z, t=0.004):
    """A flat shape on a wall, its face at y - t."""
    m.prism(mat, [(x + a, z + b) for a, b in pts], y - t, y, plane="xz")


def screen(m, x, y, z, w=0.46, h=0.29, turn=0):
    """A flat screen on its foot, lit from within; it looks toward -Y before `turn`."""
    with m.at(x, y, z, rz=turn):
        m.cyl(STEEL, 0, 0.02, 0, 0.09, 0.012, seg=14)
        m.box(STEEL, -0.02, 0.02, 0.01, 0.02, 0.035, 0.2)
        m.box(INK, -w / 2, -0.012, 0.12, w / 2, 0.02, 0.12 + h, b=0.006)
        m.box(SCREEN, -w / 2 + 0.014, -0.0135, 0.134, w / 2 - 0.014, -0.011, 0.106 + h)


@model("clinic_desk", ao=0.5)
def clinic_desk(m):
    """The front desk, 2.8 x 0.65 m: a high part (1.05) and a low one for children (0.74), light ribs, wood tops."""
    m.box(TEAL, -0.55, -0.3, 0.1, 1.4, 0.0, 1.0)
    m.box(TEAL, -1.4, -0.3, 0.1, -0.55, 0.0, 0.7)
    m.box(INK, -1.36, -0.27, 0, 1.36, 0.0, 0.1)
    for i in range(12):
        x = -0.46 + i * 0.162
        m.box(WHITE, x, -0.312, 0.16, x + 0.05, -0.3, 0.94, b=0.004)
    for i in range(5):
        x = -1.33 + i * 0.162
        m.box(WHITE, x, -0.312, 0.16, x + 0.05, -0.3, 0.64, b=0.004)
    m.tbox(WOOD, -0.6, -0.36, 1.0, 1.44, 0.02, 1.05, sy=0.3)
    m.tbox(WOOD, -1.44, -0.36, 0.7, -0.6, 0.34, 0.74, sy=0.3)
    m.tbox(WOOD, -0.6, 0.0, 0.72, 1.44, 0.34, 0.76, sy=0.3)
    for x in (-1.4, 1.36):
        m.box(WHITE, x, 0.0, 0, x + 0.04, 0.32, 0.72)
    screen(m, 0.5, 0.16, 0.76, turn=180)
    m.box(WHITE, 0.3, 0.2, 0.76, 0.7, 0.32, 0.775)
    m.box(WHITE, 1.0, 0.04, 0.76, 1.3, 0.3, 0.9, b=0.01)  # the printer of the numbers
    m.box(PAPER, 1.08, 0.02, 0.88, 1.22, 0.05, 0.96)
    m.lathe("gold:e0b04a", [(0, 1.052), (0.055, 1.052), (0.055, 1.062), (0.045, 1.075), (0.03, 1.092), (0, 1.1)], 18, cx=-0.35, cy=-0.2)
    m.cyl("gold:e0b04a", -0.35, -0.2, 1.1, 0.006, 0.014, seg=8)
    m.cyl(c("cfe9f2"), 1.2, -0.2, 1.05, 0.032, 0.12, seg=12)  # hand gel
    m.cyl(TEAL, 1.2, -0.2, 1.17, 0.012, 0.04, seg=8)
    m.box(TEAL, 1.185, -0.25, 1.2, 1.215, -0.19, 1.212)
    for k, col in enumerate((SUN, CORAL, SKY)):  # leaflets in a stand
        m.box(col, 0.72 + k * 0.1, -0.24, 1.055, 0.8 + k * 0.1, -0.225, 1.2)
    m.box(STEEL, 0.7, -0.26, 1.05, 1.02, -0.2, 1.08)
    m.box(PAPER, -1.2, -0.25, 0.741, -0.95, -0.02, 0.746)  # the paper to draw on, and its pencils
    for k, col in enumerate((CORAL, TEAL, SUN)):
        with m.at(-0.88 + k * 0.035, -0.12, 0.748, rz=8 - k * 9):
            m.cyl(col, 0, -0.07, 0, 0.005, 0.14, seg=6, axis="y")


def seat_shell(m, x):
    """One moulded seat on the beam: 0.45 m high, a gentle back."""
    prof = [(-0.25, 0.44), (-0.23, 0.452), (0.08, 0.448), (0.17, 0.47), (0.215, 0.56), (0.26, 0.86)]
    under = [(0.28, 0.855), (0.236, 0.55), (0.185, 0.452), (0.09, 0.424), (-0.23, 0.428)]
    pts = prof + under
    m.prism(SEAT, [(y, z) for y, z in pts], x - 0.24, x + 0.24, plane="yz", b=0.012)
    m.box(SEATD, x - 0.15, 0.236, 0.62, x + 0.15, 0.246, 0.8)


def beam(m, n):
    w = n * 0.55
    m.box(STEEL, -w / 2, -0.03, 0.35, w / 2, 0.05, 0.42, b=0.008)
    for s in (-1, 1):
        x = s * (w / 2 - 0.35)
        m.box(STEEL, x - 0.03, -0.02, 0.03, x + 0.03, 0.04, 0.36)
        m.box(STEEL, x - 0.035, -0.26, 0, x + 0.035, 0.26, 0.035, b=0.01)
    for i in range(n):
        x = -w / 2 + 0.275 + i * 0.55
        seat_shell(m, x)
        m.box(STEEL, x - 0.05, -0.04, 0.4, x + 0.05, 0.06, 0.435)


@model("clinic_seats4", ao=0.4)
def clinic_seats4(m):
    """Four seats on a steel beam, 2.2 m."""
    beam(m, 4)


@model("clinic_seats3", ao=0.4)
def clinic_seats3(m):
    """Three seats on a steel beam, 1.65 m."""
    beam(m, 3)


@model("clinic_couch", ao=0.5)
def clinic_couch(m):
    """The couch, 1.85 x 0.65 m, top 0.72; the head end (+x) raised; a roll of paper, drawers, a step in front."""
    m.box(WHITE, -0.9, -0.29, 0.06, 0.9, 0.29, 0.6, b=0.008)
    m.box(INK, -0.86, -0.25, 0, 0.86, 0.25, 0.06)
    for i in range(3):
        x = 0.02 + i * 0.29
        m.box(PALE, x, -0.302, 0.14, x + 0.26, -0.29, 0.54, b=0.006)
        m.box(STEEL, x + 0.08, -0.318, 0.45, x + 0.18, -0.302, 0.465)
    m.box(TEAL, -0.925, -0.325, 0.6, 0.42, 0.325, 0.72, b=0.035, seg=3)
    with m.at(0.42, 0, 0.6, ry=-24):
        m.box(TEAL, 0.0, -0.325, 0, 0.5, 0.325, 0.12, b=0.035, seg=3)
        m.box(PAPER, 0.02, -0.22, 0.121, 0.48, 0.22, 0.125)
    m.box(PAPER, -0.925, -0.22, 0.721, 0.41, 0.22, 0.725)
    m.box(PAPER, -0.931, -0.22, 0.45, -0.925, 0.22, 0.722)
    m.box(WHITE, 0.36, -0.2, 0.0, 0.44, 0.2, 0.62)
    with m.at(-0.5, -0.5, 0):  # the step
        for x in (-0.2, 0.17):
            m.box(STEEL, x, -0.14, 0, x + 0.03, 0.14, 0.2)
        m.box(TEALD, -0.22, -0.15, 0.2, 0.22, 0.15, 0.235, b=0.01)
        for k in range(5):
            m.box(STEEL, -0.19, -0.12 + k * 0.055, 0.235, 0.19, -0.105 + k * 0.055, 0.239)


@model("clinic_table", wall=True, ao=0.5)
def clinic_table(m):
    """The doctor's desk against a wall, 1.4 x 0.65 x 0.74: a screen, keyboard, stethoscope, model teeth, a pen pot."""
    m.tbox(WOOD, -0.7, -0.65, 0.7, 0.7, 0, 0.74, sy=0.3)
    m.box(WHITE, -0.66, -0.6, 0.04, -0.24, -0.02, 0.7, b=0.006)
    for i in range(3):
        m.box(PALE, -0.63, -0.612, 0.08 + i * 0.205, -0.27, -0.6, 0.265 + i * 0.205, b=0.005)
        m.box(STEEL, -0.5, -0.63, 0.2 + i * 0.205, -0.4, -0.612, 0.212 + i * 0.205)
    m.box(WHITE, 0.64, -0.6, 0, 0.68, -0.02, 0.7)
    screen(m, 0.12, -0.22, 0.74, 0.54, 0.33)
    m.box(WHITE, -0.12, -0.48, 0.74, 0.34, -0.34, 0.758, b=0.004)
    m.box(INK, 0.4, -0.46, 0.74, 0.46, -0.36, 0.765, b=0.01)
    loop = [(-0.52 + 0.1 * math.cos(a), -0.36 + 0.13 * math.sin(a), 0.75) for a in [i * TAU / 16 for i in range(15)]]
    m.sweep(TEALD, loop + [(-0.38, -0.5, 0.75), (-0.3, -0.52, 0.752)], 0.0075, 6)
    m.cyl(CHROME, -0.27, -0.53, 0.74, 0.028, 0.016, seg=14)
    for s in (-1, 1):
        m.sweep(CHROME, [(-0.41, -0.36 + s * 0.012, 0.752), (-0.36, -0.36 + s * 0.05, 0.756), (-0.3, -0.36 + s * 0.045, 0.756)], 0.004, 5)
    m.cyl(SUN, 0.58, -0.14, 0.74, 0.04, 0.1, seg=12)
    for k, col in enumerate((INK, CORAL, TEAL)):
        with m.at(0.57 + k * 0.012, -0.14, 0.78, rx=8 - 8 * k, ry=10 - 9 * k):
            m.cyl(col, 0, 0, 0, 0.005, 0.14, seg=6)
    for s, z in ((-1, 0.77), (1, 0.8)):  # a set of big model teeth and a brush
        for i in range(7):
            a = math.radians(200 + i * 23.3)
            m.box(PAPER, -0.52 + 0.06 * math.cos(a) - 0.011, -0.12 + 0.06 * math.sin(a) - 0.009, z - 0.012, -0.52 + 0.06 * math.cos(a) + 0.011, -0.12 + 0.06 * math.sin(a) + 0.009, z + 0.012, b=0.004)
        m.cyl(CORAL, -0.52, -0.12, z - 0.028 if s < 0 else z + 0.012, 0.075, 0.016, seg=16)


@model("clinic_stool", ao=0.3)
def clinic_stool(m):
    """A round stool on five castors, 0.46 m high."""
    m.cyl(TEAL, 0, 0, 0.4, 0.18, 0.07, seg=20, b=0.02)
    m.cyl(STEEL, 0, 0, 0.08, 0.025, 0.33, seg=10)
    for i in range(5):
        with m.at(rz=i * 72):
            m.box(STEEL, 0, -0.018, 0.06, 0.23, 0.018, 0.085, b=0.006)
            m.ball(INK, 0.22, 0, 0.032, 0.032, 8, 6)


@model("clinic_scale", ao=0.4)
def clinic_scale(m):
    """The scale with its height rod, 2 m: one stands on the plate with the back to the rod (at +y)."""
    m.box(WHITE, -0.22, -0.26, 0.015, 0.22, 0.2, 0.07, b=0.02)
    m.box(INK, -0.17, -0.21, 0.07, 0.17, 0.12, 0.076)
    for s in (-1, 1):  # where the feet go
        m.prism(SUN, [(s * 0.075 + 0.036 * math.cos(a), -0.04 + 0.09 * math.sin(a)) for a in [i * TAU / 14 for i in range(14)]], 0.076, 0.079, plane="xy")
    m.box(WHITE, -0.045, 0.2, 0.0, 0.045, 0.24, 2.0, b=0.008)
    for i in range(33):
        z = 0.35 + i * 0.05
        long = 0.05 if i % 5 == 0 else 0.026
        m.box(INK if i % 5 else CORAL, -0.04, 0.198, z, -0.04 + long, 0.2, z + 0.006)
    m.box(TEAL, -0.13, 0.17, 1.98, 0.13, 0.25, 2.16, b=0.02)
    m.box("lamp:ffe6a0", -0.1, 0.167, 2.01, 0.1, 0.17, 2.13)
    sign(m, INK, star(0.04), 0, 0.168, 2.07)


@model("clinic_scale_bar", ground=False, ao=0.2)
def clinic_scale_bar(m):
    """The bar that comes down on the head: its underside is z = 0."""
    m.box(CORAL, -0.075, 0.18, -0.02, 0.075, 0.26, 0.07, b=0.012)
    m.box(CORAL, -0.09, -0.14, 0, 0.09, 0.2, 0.022, b=0.008)


@model("clinic_chart", ground=False, wall=True, ao=0.2)
def clinic_chart(m):
    """The eye chart, a light box of 0.6 x 0.95 m with shapes that get smaller: a star, two hearts, three moons, houses."""
    m.box(WHITE, -0.3, -0.05, 0, 0.3, 0, 0.95, b=0.012)
    m.box("lamp:fffdf2", -0.27, -0.0525, 0.03, 0.27, -0.049, 0.92)
    rows = ((star, 0.105, 1, 0.76), (heart, 0.062, 2, 0.55), (moon, 0.045, 3, 0.4), (house, 0.032, 4, 0.27), (star, 0.022, 5, 0.17), (heart, 0.014, 6, 0.1))
    for shape, r, n, z in rows:
        for i in range(n):
            x = (i - (n - 1) / 2) * min(0.2, 0.46 / n)
            sign(m, INK, shape(r), x, -0.0525, z, 0.0025)
    for z in (0.33, 0.21):
        m.box(CORAL if z > 0.3 else TEAL, -0.25, -0.0545, z, 0.25, -0.0525, z + 0.006)


@model("clinic_sink", wall=True, ao=0.5)
def clinic_sink(m):
    """A wash basin on a small cabinet, tap, mirror, soap and a towel."""
    m.box(PALE, -0.26, -0.4, 0.08, 0.26, 0, 0.74, b=0.006)
    m.box(WHITE, -0.005, -0.41, 0.1, 0.005, -0.4, 0.72)
    m.box(WHITE, -0.3, -0.46, 0.74, 0.3, 0, 0.78, b=0.01)
    m.lathe(WHITE, [(0.2, 0.78), (0.2, 0.84), (0.185, 0.84), (0.16, 0.79), (0, 0.782)], 22, cy=-0.24)
    m.sweep(CHROME, [(0, -0.05, 0.78), (0, -0.05, 1.0), (0, -0.09, 1.04), (0, -0.17, 1.03), (0, -0.19, 0.98)], 0.011, 8)
    m.box(TEAL, 0.21, -0.12, 0.78, 0.27, -0.06, 0.9, b=0.012)
    m.box(WHITE, -0.25, -0.02, 1.15, 0.25, 0, 1.8, b=0.008)
    m.box(CHROME, -0.225, -0.022, 1.175, 0.225, -0.019, 1.775)
    m.box(SUN, -0.268, -0.32, 0.36, -0.258, -0.1, 0.68, b=0.004)


@model("clinic_curtain", ground=False, ao=0.4)
def clinic_curtain(m):
    """A curtain gathered at one end of its rail (2 m long, 2.2 m up): folds 0.5 m wide, 1.9 m long."""
    m.cyl(STEEL, -1.0, 0, 2.2, 0.014, 2.0, seg=8, axis="x")
    for x in (-1.0, 1.0):
        m.cyl(STEEL, x, 0, 2.2, 0.008, 1.05, seg=6)
    n = 22
    for i in range(n):
        x0, x1 = 0.42 + i * 0.5 / n, 0.42 + (i + 1) * 0.5 / n
        y0, y1 = 0.05 * math.sin(i * 1.9), 0.05 * math.sin((i + 1) * 1.9)
        col = c("a8d8cc") if i % 4 < 2 else c("f4faf8")
        m.quad(col, (x0, y0, 0.28), (x1, y1, 0.28), (x1, y1, 2.19), (x0, y0, 2.19), both=True)


def panel(m, x0, x1, posts):
    """A run of partition: teal to 1 m, frosted panes between wooden posts to 2.4, a header."""
    m.box(TEAL, x0, -0.04, 0, x1, 0.04, 1.0)
    m.box(TEALD, x0, -0.05, 0, x1, 0.05, 0.1)
    m.tbox(WOOD, x0, -0.055, 1.0, x1, 0.055, 1.05, sy=0.3)
    m.box(FROST, x0, -0.01, 1.05, x1, 0.01, 2.4)
    for x in posts:
        m.tbox(WOOD, x - 0.03, -0.04, 1.05, x + 0.03, 0.04, 2.4, sx=0.3)
    for i in range(int((x1 - x0) / 0.24)):  # a frieze of dots along the glass, so nobody walks into it
        x = x0 + 0.12 + i * 0.24
        for s in (-1, 1):
            m.box([SUN, CORAL, SKY][i % 3], x - 0.025, s * 0.0105 - 0.001, 1.47, x + 0.025, s * 0.0105 + 0.001, 1.52, b=0.0)


@model("clinic_front", ao=0.6)
def clinic_front(m):
    """The wall of the doctor's room toward the waiting hall, 4.6 m: an opening of 1.15 m from x = -1.75 to -0.6."""
    panel(m, -2.3, -1.75, (-2.27, -1.78))
    panel(m, -0.6, 2.3, (-0.57, 0.35, 1.3, 2.27))
    m.tbox(WOOD, -2.3, -0.06, 2.4, 2.3, 0.06, 2.56, sy=0.4)
    m.box(STEEL, -1.75, -0.085, 2.33, 0.65, -0.06, 2.4)  # the rail of the sliding door
    with m.at(0.02, -0.075, 0):  # the door, pushed open in front of the panes
        m.box(WHITE, -0.6, -0.022, 0.015, 0.6, 0.014, 2.33, b=0.006)
        m.box(TEAL, -0.6, -0.025, 0.015, 0.6, -0.021, 0.3)
        m.box(FROST, -0.14, -0.026, 1.15, 0.14, -0.02, 1.95)
        m.box(STEEL, -0.52, -0.06, 0.95, -0.49, -0.03, 1.3, b=0.008)
        sign(m, CORAL, heart(0.13), 0, -0.022, 0.75)
    m.box(TEAL, -1.52, -0.09, 2.42, -0.83, -0.06, 2.54)  # the plate over the door: a stethoscope of one line
    m.sweep(WHITE, [(-1.3, -0.094, 2.52), (-1.27, -0.094, 2.46), (-1.2, -0.094, 2.45), (-1.14, -0.094, 2.48), (-1.05, -0.094, 2.5), (-1.0, -0.094, 2.47)], 0.006, 5)


@model("clinic_side", ao=0.6)
def clinic_side(m):
    """The other wall of the doctor's room, 4.3 m, no opening."""
    panel(m, -2.15, 2.15, (-2.12, -1.06, 0, 1.06, 2.12))
    m.tbox(WOOD, -2.15, -0.06, 2.4, 2.15, 0.06, 2.56, sy=0.4)


@model("clinic_toys", ao=0.4)
def clinic_toys(m):
    """The toy corner: a soft mat of big squares, 2 x 1.5 m, a low table with a bead maze, two stools, blocks, a drum."""
    for i in range(4):
        for j in range(3):
            m.box((SUN, SKY, CORAL, c("9fd0a0"))[(i + j * 3) % 4], -1 + i * 0.5, -0.75 + j * 0.5, 0, -0.504 + i * 0.5, -0.254 + j * 0.5, 0.016)
    m.cyl(WHITE, -0.1, 0.1, 0.38, 0.36, 0.035, seg=28, b=0.01)
    for i in range(3):
        a = i * TAU / 3 + 0.5
        m.cyl(WOOD, -0.1 + 0.25 * math.cos(a), 0.1 + 0.25 * math.sin(a), 0.016, 0.022, 0.37, seg=8)
    for k, (col, h, y) in enumerate(((CORAL, 0.3, -0.06), (TEAL, 0.24, 0.02), (SKY, 0.34, 0.1))):  # the wires of the bead maze
        pts = [(-0.32 + i * 0.044, 0.1 + y + 0.05 * math.sin(i * (0.7 + k * 0.2)), 0.42 + h * abs(math.sin(i * math.pi / 10 * (1 + (k == 1)))) * 0.8) for i in range(11)]
        m.sweep(col, pts, 0.006, 6)
        for q in (3, 4, 7):
            m.ball((SUN, WHITE, INK)[(q + k) % 3], *pts[q], 0.026, 9, 7)
    m.box(WOOD, -0.36, 0.0, 0.412, 0.16, 0.22, 0.424)
    for x, y, col in ((-0.72, -0.1, CORAL), (0.5, 0.28, TEAL)):
        m.cyl(col, x, y, 0.23, 0.15, 0.05, seg=20, b=0.012)
        for i in range(3):
            a = i * TAU / 3
            m.cyl(WHITE, x + 0.1 * math.cos(a), y + 0.1 * math.sin(a), 0.016, 0.018, 0.22, seg=7)
    for i, (x, y, z, r) in enumerate(((0.62, -0.42, 0, 10), (0.76, -0.4, 0, -14), (0.69, -0.41, 0.11, 30), (0.42, -0.52, 0, 40), (0.82, -0.12, 0, 20))):
        m.cbox((CORAL, TEAL, SUN, SKY, WHITE)[i], x, y, 0.071 + z, 0.11, 0.11, 0.11, b=0.008, rz=r)
    m.lathe(CORAL, [(0, 0.016), (0.1, 0.016), (0.1, 0.15), (0, 0.15)], 18, cx=-0.68, cy=0.5)
    m.lathe(PAPER, [(0.102, 0.135), (0.104, 0.152), (0, 0.154)], 18, cx=-0.68, cy=0.5)


@model("clinic_water", wall=True, ao=0.4)
def clinic_water(m):
    """The water dispenser, 0.32 m wide: a blue bottle on a white stand, a stack of paper cups."""
    m.box(WHITE, -0.16, -0.36, 0, 0.16, -0.04, 1.0, b=0.015)
    m.box(TEALD, -0.12, -0.365, 0.62, 0.12, -0.35, 0.86)
    m.box(STEEL, -0.12, -0.4, 0.6, 0.12, -0.35, 0.62)
    for x, col in ((-0.05, SKY), (0.05, CORAL)):
        m.box(col, x - 0.016, -0.39, 0.8, x + 0.016, -0.362, 0.83)
    m.lathe(c("8ccbe8"), [(0.05, 1.0), (0.055, 1.04), (0.13, 1.1), (0.135, 1.16), (0.128, 1.18), (0.135, 1.2), (0.135, 1.36), (0.11, 1.42), (0, 1.43)], 18, cy=-0.2)
    m.cyl(PAPER, 0.19, -0.2, 0.75, 0.036, 0.2, r2=0.04, seg=10)
    m.box(WHITE, 0.155, -0.24, 0.73, 0.235, -0.16, 0.75)


@model("clinic_plant", ao=0.3)
def clinic_plant(m):
    """A big leafy plant in a white pot, 1.3 m."""
    m.lathe(WHITE, [(0, 0), (0.15, 0), (0.2, 0.36), (0.185, 0.36), (0.17, 0.33), (0, 0.33)], 18)
    m.cyl(c("4a3424"), 0, 0, 0.32, 0.175, 0.012, seg=14)
    m.cyl(c("6a5a3a"), 0, 0, 0.33, 0.018, 0.5, seg=7)
    leafy(m, 0, 0, 0.42, 0.42, 9, c("3f8a4a"))
    leafy(m, 0, 0, 0.72, 0.34, 8, c("5aa352"))


@model("clinic_number", ground=False, wall=True, ao=0.1)
def clinic_number(m):
    """The board that shows whose turn it is: 0.9 x 0.34 m, a lit "12"."""
    m.box(INK, -0.45, -0.06, 0, 0.45, 0, 0.34, b=0.01)
    lit = "lamp:ffd27a"
    seg = {"1": "bc", "2": "abged"}
    for k, ch in enumerate("12"):
        x = 0.06 + k * 0.17
        for s in seg[ch]:
            bx = {"a": (0, 0.27, 0.1, 0.018), "g": (0, 0.165, 0.1, 0.018), "d": (0, 0.06, 0.1, 0.018), "b": (0.086, 0.175, 0.018, 0.1), "c": (0.086, 0.07, 0.018, 0.1), "e": (0, 0.07, 0.018, 0.1), "f": (0, 0.175, 0.018, 0.1)}[s]
            m.box(lit, x + bx[0], -0.0625, bx[1], x + bx[0] + bx[2], -0.059, bx[1] + bx[3])
    sign(m, "lamp:7fe0c4", heart(0.085), -0.24, -0.06, 0.18)


def poster(m, bg):
    m.box(WHITE, -0.3, -0.02, 0, 0.3, 0, 0.8, b=0.004)
    m.box(bg, -0.275, -0.0225, 0.025, 0.275, -0.0195, 0.775)


@model("clinic_poster_wash", ground=False, wall=True, ao=0.1)
def clinic_poster_wash(m):
    """Wash your hands: a drop, soap and bubbles, no words needed."""
    poster(m, SKY)
    drop = [(0, 0.17)] + [(0.1 * math.cos(a), -0.02 + 0.1 * math.sin(a)) for a in [math.radians(35 - i * 25) for i in range(11)]]
    sign(m, WHITE, drop, 0, -0.022, 0.52)
    m.prism(SUN, [(x * 1.0, 0.2 + z) for x, z in rrect(-0.16, -0.08, 0.16, 0.08, 0.05)], -0.028, -0.022, plane="xz")
    for x, z, r in ((-0.18, 0.4, 0.035), (0.17, 0.42, 0.045), (0.2, 0.62, 0.028), (-0.2, 0.6, 0.04), (0.06, 0.33, 0.025), (-0.08, 0.36, 0.03)):
        sign(m, WHITE, [(r * math.cos(i * TAU / 14), r * math.sin(i * TAU / 14)) for i in range(14)], x, -0.022, z)


@model("clinic_poster_teeth", ground=False, wall=True, ao=0.1)
def clinic_poster_teeth(m):
    """Brush your teeth: a smiling tooth's shape and a brush with its paste."""
    poster(m, TEAL)
    tooth = [(-0.13, 0.1), (-0.09, 0.15), (0, 0.12), (0.09, 0.15), (0.13, 0.1), (0.12, -0.02), (0.07, -0.16), (0.03, -0.03), (-0.03, -0.03), (-0.07, -0.16), (-0.12, -0.02)]
    sign(m, WHITE, tooth, 0, -0.022, 0.54)
    m.prism(CORAL, [(x, 0.2 + z) for x, z in rrect(-0.21, -0.022, 0.21, 0.022, 0.02)], -0.028, -0.022, plane="xz")
    for i in range(6):
        m.box(WHITE, 0.06 + i * 0.024, -0.028, 0.222, 0.078 + i * 0.024, -0.022, 0.27)
    sign(m, SKY, [(0.07 * math.cos(i * TAU / 16) * 1.0, 0.018 * math.sin(i * TAU / 16)) for i in range(16)], 0.13, -0.022, 0.285)


@model("clinic_poster_plate", ground=False, wall=True, ao=0.1)
def clinic_poster_plate(m):
    """A good plate: half greens and fruit, a quarter rice, a quarter fish or beans."""
    poster(m, SUN)
    disc = lambda r, a0=0, a1=360, n=30: ([] if a1 - a0 >= 360 else [(0, 0)]) + [(r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n if a1 - a0 >= 360 else n + 1)]  # noqa: E731
    sign(m, WHITE, disc(0.22), 0, -0.022, 0.42, 0.003)
    for a0, a1, col in ((92, 268, c("5aa352")), (-88, -2, c("f6e2b0")), (2, 88, c("c9744a"))):
        sign(m, col, disc(0.18, a0, a1, 14), 0, -0.025, 0.42, 0.003)
    for x, z in ((-0.09, 0.5), (-0.12, 0.38), (-0.05, 0.33)):
        sign(m, CORAL, disc(0.026, n=12), x, -0.028, z, 0.003)


@model("clinic_light", ground=False, ao=0.1)
def clinic_light(m):
    """A flat light panel in the ceiling, 1.2 x 0.6 m; its frame touches z = 0."""
    m.box(WHITE, -0.62, -0.32, -0.035, 0.62, 0.32, 0, b=0.006)
    m.box("lamp:ffffff", -0.58, -0.28, -0.038, 0.58, 0.28, -0.034)
