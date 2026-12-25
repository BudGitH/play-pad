"""Block 483 and its playground, from features/kampung-quest-towns/reference/playground-483.png (drawn after two photos of
the real playground and the owner's photo of the block next door): the climbing frame with its purple and green slides,
the compass that turns, the block's columns with teal diamonds, their lattice crown and the timber zone sign.

Axes as in the kit: Z up, front = -Y. The game's coordinates are (x, z, -y); its ride lines are in block-play.js."""
import math

from envkit import TAU, model
from pasir_set import grid

POST, DECK, RAIL = "metal:23252b", "metal:3a3d44", "metal:b9c0c6"
GREEN, DGREEN, PURPLE, LILAC = "plastic:1f9d57", "plastic:157a42", "plastic:5b2d8e", "plastic:7a48b0"
YELLOW, RED, WHITE, WALL = "plastic:f2c21a", "plastic:c8352c", "plastic:fbfaf5", "plastic:d9c9a4"
A, B, C = 1.5, 1.5, 1.1  # deck heights


def flower(m, x, y, z, col, eye):
    """A five-petal flower on a post, 0.5 m across, seen from both sides."""
    for k in range(5):
        a = TAU * k / 5 + 0.3
        m.cyl(col, x + 0.13 * math.cos(a), y - 0.03, z + 0.13 * math.sin(a), 0.115, 0.06, seg=10, axis="y")
    m.ball(eye, x, y, z, 0.075, 8, 6)


def slide(m, line, half, col, lip):
    """An open chute along [(x, y, z)] (y falls or rises away from the deck), with rolled sides."""
    prof = [(-half - 0.06, 0.24), (-half, 0.26), (-half + 0.05, 0.05), (0, 0), (half - 0.05, 0.05), (half, 0.26), (half + 0.06, 0.24)]
    n = len(line)
    side = []
    for i in range(n):
        a, b = line[max(0, i - 1)], line[min(n - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dy)
        side.append((-dy / ln, dx / ln))
    inner = [[(p[0] + s[0] * u, p[1] + s[1] * u, p[2] + h) for u, h in prof] for p, s in zip(line, side)]
    under = [[(p[0] + s[0] * u * 1.02, p[1] + s[1] * u * 1.02, p[2] + min(h, 0.24) - 0.07) for u, h in prof] for p, s in zip(line, side)]
    with m.shade(60):
        grid(m, col, inner, True)
        grid(m, lip, under)
    for k in (0, -1):
        grid(m, lip, [[r[k], u[k]] for r, u in zip(inner, under)], k == 0)
    grid(m, lip, [inner[-1], under[-1]], True)


def ease(line, step=12):
    """Points between the corners of a chute, rounded (Catmull-Rom)."""
    p = [line[0]] + line + [line[-1]]
    out = []
    for i in range(1, len(p) - 2):
        for k in range(step):
            t = k / step
            out.append(tuple(0.5 * (2 * p[i][c] + (p[i + 1][c] - p[i - 1][c]) * t + (2 * p[i - 1][c] - 5 * p[i][c] + 4 * p[i + 1][c] - p[i + 2][c]) * t * t
                                    + (3 * p[i][c] - p[i - 1][c] - 3 * p[i + 1][c] + p[i + 2][c]) * t ** 3) for c in range(3)))
    return out + [line[-1]]


PURPLE_LINE = [(0.65, -0.62, 1.5), (0.63, -0.95, 1.46), (0.5, -1.75, 0.95), (0.33, -2.6, 0.42), (0.27, -3.0, 0.33), (0.22, -3.4, 0.33)]
GREEN_LINE = [(-2.35, 0.62, 1.5), (-2.33, 0.95, 1.46), (-2.2, 1.45, 1.08), (-2.1, 1.85, 0.93), (-1.95, 2.45, 0.46), (-1.88, 2.9, 0.34), (-1.82, 3.4, 0.33)]


def roof(m, x0, x1, eave, ridge, col, white):
    """A saddle roof along x, 2 m deep, with a yellow bargeboard on the gables and a scalloped snow edge if `white`."""
    for s in (-1, 1):
        m.prism(col, [(s * 1.02, eave), (s * 1.02, eave + 0.05), (0, ridge + 0.05), (0, ridge - 0.02)][:: s], x0, x1, plane="yz")
        for x in (x0, x1):
            m.sweep(YELLOW, [(x, s * 1.04, eave + 0.0), (x, 0, ridge + 0.02)], 0.045, 6)
        if white:
            n = 9
            w = (x1 - x0) / n
            for k in range(n):
                m.cbox(WHITE, x0 + (k + 0.5) * w, s * 0.96, eave + 0.115, w * 0.94, 0.15, 0.03, b=0.012, rx=-s * math.degrees(math.atan2(ridge - eave, 1.02)))
    for x in (x0 + 0.04, x1 - 0.04):
        m.prism(col, [(-0.95, eave + 0.02), (0.95, eave + 0.02), (0, ridge - 0.02)], x - 0.02, x + 0.02, plane="yz")


def frame(m):
    """Posts, decks, bridge and stairs."""
    for x0, x1, h in ((0, 1.3, 3.8), (-3.0, -1.7, 3.5)):
        for x in (x0, x1):
            for y in (-0.65, 0.65):
                m.cyl(POST, x, y, 0, 0.055, h, seg=8)
        m.box(DECK, x0, -0.65, 1.4, x1, 0.65, 1.5)
    for y in (-0.65, 0.65):
        m.cyl(POST, -4.3, y, 0, 0.055, 2.75, seg=8)
    m.box(DECK, -4.3, -0.65, 1.0, -3.0, 0.65, 1.1)
    n = 9
    for k in range(n):  # the bridge's planks, a gentle hump
        x = -1.7 + (k + 0.5) * 1.7 / n
        z = 1.44 + 0.07 * math.sin(math.pi * (k + 0.5) / n)
        m.box(DECK, x - 0.088, -0.52, z - 0.05, x + 0.088, 0.52, z + 0.01)
    for s in (-1, 1):
        arch = lambda h: [(-1.7 + 1.7 * i / 6, s * 0.52, h + 0.07 * math.sin(math.pi * i / 6)) for i in range(7)]
        m.sweep(RAIL, arch(2.35), 0.028, 6)
        m.sweep(RAIL, arch(1.62), 0.02, 6)
        for i in range(1, 11):
            x = -1.7 + i * 1.7 / 11
            z = 0.07 * math.sin(math.pi * i / 11)
            m.cyl(RAIL, x, s * 0.52, 1.62 + z, 0.011, 0.73, seg=5)
    for k in range(7):  # stairs: 7 treads
        x, z = 1.38 + k * 0.245, 1.5 - (k + 1) * 1.5 / 8
        m.box(DECK, x, -0.45, z - 0.045, x + 0.25, 0.45, z)
    for s in (-1, 1):
        m.prism(POST, [(1.33, 1.5), (1.33, 1.22), (2.95, 0), (3.2, 0), (3.2, 0.06)], s * 0.47 - 0.025, s * 0.47 + 0.025)
        for h in (0.5, 0.92):
            m.sweep(RAIL, [(1.33, s * 0.47, 1.5 + h), (3.1, s * 0.47, 0.13 + h)], 0.024, 6)
        for i in range(9):
            t = i / 8
            m.cyl(RAIL, 1.36 + 1.72 * t, s * 0.47, 1.44 - 1.34 * t, 0.012, 0.95, seg=5)
        m.cyl(POST, 2.15, s * 0.53, 0, 0.05, 2.85 if s > 0 else 1.75, seg=8)


def porthole_panel(m, x0, x1, y, z0, holes, col):
    """A panel with a rounded top and yellow-rimmed portholes."""
    w = x1 - x0
    top = [(x0, z0), (x1, z0), (x1, z0 + 0.85), (x1 - w * 0.22, z0 + 1.02), (x0 + w * 0.22, z0 + 1.02), (x0, z0 + 0.85)]
    m.prism(col, top, y - 0.025, y + 0.025, b=0.01)
    for x in holes:
        with m.at(x=x, y=y, z=z0 + 0.52, rx=90):
            m.cyl(YELLOW, 0, 0, -0.04, 0.19, 0.08, seg=16)
            m.cyl("plastic:bfe3f2", 0, 0, -0.046, 0.12, 0.092, seg=14)


def panels(m):
    """Everything coloured between the posts."""
    f, k = -0.65, 0.65
    m.prism(PURPLE, [(0.07, 1.5), (0.27, 1.5), (0.27, 2.2), (0.45, 2.36), (0.85, 2.36), (1.03, 2.2), (1.03, 1.5), (1.23, 1.5), (1.23, 2.65), (0.07, 2.65)], f - 0.025, f + 0.025)
    porthole_panel(m, -2.93, -1.77, f, 1.5, (-2.65, -2.05), GREEN)
    m.prism(GREEN, [(-2.93, 1.5), (-2.75, 1.5), (-2.75, 2.2), (-2.55, 2.36), (-2.15, 2.36), (-1.95, 2.2), (-1.95, 1.5), (-1.77, 1.5), (-1.77, 2.55), (-2.93, 2.55)], k - 0.025, k + 0.025)
    m.box(GREEN, 0.07, k + 0.005, 1.02, 1.23, k + 0.05, 2.2, b=0.015)  # the compass's board; the needle turns (b483_compass)
    with m.at(x=0.65, y=k + 0.045, z=1.6, rx=-90):
        m.cyl(WHITE, 0, 0, 0, 0.4, 0.02, seg=24)
    m.box(GREEN, -4.24, f - 0.025, 1.1, -3.06, f + 0.025, 2.1, b=0.015)
    for x0 in (-4.24, -3.3):  # purple boards and hoops at the top of the climbing wall
        m.box(PURPLE, x0, k - 0.025, 1.1, x0 + 0.24, k + 0.025, 2.2, b=0.012)
    for x in (-3.96, -3.34):
        m.sweep(RAIL, [(x, k, 1.1), (x, k, 2.0), (x, k + 0.14, 2.2), (x, k + 0.32, 2.08), (x, k + 0.36, 1.7), (x, k + 0.3, 0.92)], 0.022, 6)
    for x, c in ((-3.92, YELLOW), (-3.65, RED), (-3.38, YELLOW)):  # beads to turn on the front board
        m.ball(c, x, f - 0.06, 1.62, 0.085, 8, 6)
    m.sweep(POST, [(-4.12, f - 0.06, 1.62), (-3.18, f - 0.06, 1.62)], 0.012, 5)


def ways_up(m):
    """The climbing wall, the red ladder, the rope net and the yellow corkscrew."""
    m.prism(WALL, [(0.68, 1.1), (0.62, 1.04), (1.5, 0), (1.58, 0)], -4.2, -3.1, plane="yz")
    holds = ((-3.95, 0.18, RED), (-3.4, 0.26, GREEN), (-3.7, 0.42, YELLOW), (-4.0, 0.55, GREEN), (-3.35, 0.62, RED), (-3.75, 0.76, RED), (-3.42, 0.9, YELLOW), (-4.02, 0.92, GREEN))
    for x, t, c in holds:
        m.ball(c, x, 1.58 - 0.9 * t + 0.02, 1.1 * t + 0.02, 0.085, 8, 6, sz=0.75)
    top, foot = (-4.32, 1.08), (-5.1, 0.02)
    for y in (-0.36, 0.36):
        m.sweep(RED, [(foot[0], y, foot[1]), (top[0], y, top[1]), (top[0], y, top[1] + 0.75)], 0.032, 6)
    for k in range(1, 6):
        t = k / 6
        m.sweep(RED, [(foot[0] + (top[0] - foot[0]) * t, -0.36, foot[1] + (top[1] - foot[1]) * t), (foot[0] + (top[0] - foot[0]) * t, 0.36, foot[1] + (top[1] - foot[1]) * t)], 0.026, 6)
    m.cyl(POST, -5.5, 0.65, 0, 0.055, 2.5, seg=8)
    for z in (0.12, 2.2):
        m.sweep(RAIL, [(-5.5, 0.65, z), (-4.3, 0.65, z)], 0.026, 6)
    rope = "rubber:2b2d33"
    for i in range(1, 5):
        m.cyl(rope, -5.5 + i * 0.24, 0.65, 0.12, 0.015, 2.08, seg=5)
    for i in range(1, 8):
        m.sweep(rope, [(-5.5, 0.65, 0.12 + i * 0.26), (-4.3, 0.65, 0.12 + i * 0.26)], 0.015, 5)
    m.cyl(POST, -2.35, -0.3, 0, 0.035, 1.4, seg=6)
    turn = [(-2.35 + 0.17 * math.cos(a * 0.55), -0.3 + 0.17 * math.sin(a * 0.55), 0.15 + a * 0.032) for a in range(38)]
    m.sweep(YELLOW, turn, 0.045, 6)


@model("b483_play", ao=1.2, ao_gain=0.55)
def b483_play(m):
    """The climbing frame, 8.7 x 6.8 m: tower A (x 0..1.3) with stairs and the purple slide, the bridge, tower B
    (x -3..-1.7) with the green slide at the back, platform C (x -4.3..-3) with wall, ladder and net."""
    frame(m)
    panels(m)
    ways_up(m)
    roof(m, -0.27, 1.57, 3.72, 4.42, PURPLE, True)
    roof(m, -3.27, -1.43, 3.42, 4.04, GREEN, False)
    slide(m, ease(PURPLE_LINE), 0.31, LILAC, PURPLE)
    slide(m, ease(GREEN_LINE), 0.31, GREEN, DGREEN)
    for x, y in ((0.25, -3.0), (-1.86, 3.0)):
        m.cyl(POST, x, y, 0, 0.05, 0.27, seg=8)
    flower(m, -4.3, -0.65, 2.92, YELLOW, POST)
    flower(m, -4.3, 0.65, 2.92, GREEN, YELLOW)
    flower(m, 2.15, 0.53, 3.0, GREEN, YELLOW)
    flower(m, -5.5, 0.65, 2.66, YELLOW, POST)


@model("b483_compass", ground=False, ao=0.2)
def b483_compass(m):
    """The turning disc of the compass, 0.74 m across, about its own middle; faces +Y (the back of the frame)."""
    with m.at(rx=-90):
        m.cyl(RED, 0, 0, 0, 0.37, 0.03, seg=24)
        for k in range(8):
            a, r = TAU * k / 8, 0.32 if k % 2 == 0 else 0.2
            p = [(r * math.cos(a), r * math.sin(a)), (0.075 * math.cos(a + 0.4), 0.075 * math.sin(a + 0.4)), (0, 0), (0.075 * math.cos(a - 0.4), 0.075 * math.sin(a - 0.4))]
            m.prism(YELLOW if k == 6 else WHITE, p, 0.03, 0.045, plane="xy")
        m.cyl(YELLOW, 0, 0, 0.03, 0.05, 0.04, seg=10)


@model("b483_column", ground=False, ao=0.6)
def b483_column(m):
    """One floor (2.5 m) of a facade column, 1 m wide: white, a blue-grey panel and a raised teal diamond."""
    w = "plaster:@trim=f4f3ee"
    m.box(w, -0.5, -0.32, 0, 0.5, 0.1, 2.5)
    m.prism("tiles:@panel=a4adbf", [(-0.34, 0.95), (0.34, 0.95), (0.34, 2.3), (-0.34, 2.3)], -0.36, -0.3)
    m.prism("tiles:@gem=3f9e8a", [(0, 0.12), (0.26, 0.47), (0, 0.82), (-0.26, 0.47)], -0.4, -0.3)


@model("b483_crown", ground=False, ao=0.6)
def b483_crown(m):
    """The lattice on top of a column, 1.9 x 1.1 m: two open diamonds in a white frame."""
    w = "plaster:@trim=f4f3ee"
    for x in (-0.48, 0.48):
        box = [(x - 0.47, 0), (x + 0.47, 0), (x + 0.47, 1.1), (x - 0.47, 1.1)]
        gem = [(x, 0.13), (x + 0.36, 0.55), (x, 0.97), (x - 0.36, 0.55)]
        m.prism(w, box, -0.32, -0.1, holes=(gem,))


@model("b483_zone", ao=0.8)
def b483_zone(m):
    """The timber zone sign at the corner, 3 m wide, with a little gabled roof."""
    t, d = "wood:a0623a", "wood:7a4526"
    for x in (-1.25, 1.25):
        m.box(d, x - 0.09, -0.09, 0, x + 0.09, 0.09, 1.25, b=0.02)
    m.box(t, -1.55, -0.06, 0.55, 1.55, 0.06, 1.05, b=0.02)
    for s in (-1, 1):
        m.prism(d, [(0, 1.62), (0, 1.54), (s * 0.7, 1.08), (s * 0.78, 1.1)][:: s], -0.28, 0.28)
    m.prism(t, [(-0.55, 1.05), (0.55, 1.05), (0, 1.52)], -0.05, 0.05)
    m.mark("sign", 0, -0.065, 0.8)
