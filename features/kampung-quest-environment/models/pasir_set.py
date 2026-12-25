"""Pasir Ris, from the reference page of features/kampung-quest-towns (section "Pasir Ris"): the mall under three slim
towers, the pink caterpillar station, the water park, the mangrove boardwalk and bird tower, the park and jetty pieces
and the indoor games at Downtown East. Own designs, no names, no logos, no text.

Axes as in the kit: Z up, front = -Y. Ride lines (RAFT_PATH, RACER_PATH) are in these axes, in each slide's own
coordinates (the game's are (x, z, -y))."""
import math

import bmesh
from mathutils import Vector

from envkit import TAU, model
from street_set import frond

RENDER, WHITE, TIMBER = "plaster:@wall=eeeadd", "plaster:f8f6ef", "wood:b98c60"
PARK, PARKD, DECK = "wood:a07a4e", "wood:74522f", "wood:b48d5e"
CONC, FRAME, DARK = "concrete:cfc9bd", "metal:eef1f2", "dark:2e3438"
MANGROVE = ("leaf:4a7f45", "leaf:58924b", "leaf:3f703f")


# ---------------------------------------------------------------------------------------------- shared helpers
def grid(m, mat, rows, flip=False):
    """A skin through rows of points; a face's normal is (next column) x (next row), or the reverse with `flip`."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rows]
    for a, b in zip(vs, vs[1:]):
        for j in range(len(a) - 1):
            q = (a[j], a[j + 1], b[j + 1], b[j])
            bm.faces.new(q[::-1] if flip else q)
    m.add(bm, mat, recalc=False)


def spline(ctrl, step):
    """Catmull-Rom through plan points, resampled every `step` metres or a little less. Returns [(x, y)], length."""
    p = [ctrl[0]] + list(ctrl) + [ctrl[-1]]
    dense = []
    for i in range(1, len(p) - 2):
        for k in range(24):
            t = k / 24
            dense.append(tuple(0.5 * (2 * p[i][c] + (p[i + 1][c] - p[i - 1][c]) * t
                                      + (2 * p[i - 1][c] - 5 * p[i][c] + 4 * p[i + 1][c] - p[i + 2][c]) * t * t
                                      + (3 * p[i][c] - p[i - 1][c] - 3 * p[i + 1][c] + p[i + 2][c]) * t ** 3) for c in (0, 1)))
    dense.append(tuple(ctrl[-1]))
    s = [0.0]
    for a, b in zip(dense, dense[1:]):
        s.append(s[-1] + math.dist(a, b))
    n = math.ceil(s[-1] / step)
    out, j = [], 0
    for i in range(n + 1):
        d = s[-1] * i / n
        while j < len(s) - 2 and s[j + 1] < d:
            j += 1
        k = (d - s[j]) / max(1e-9, s[j + 1] - s[j])
        out.append(tuple(dense[j][c] + (dense[j + 1][c] - dense[j][c]) * k for c in (0, 1)))
    return out, s[-1]


def raft_line():
    """The raft slide's centre line on the flume floor: from the origin at 8.4 m, one big bend, out at 0.5 m."""
    plan, ln = spline([(0, 0), (3, 0), (7, -0.3), (10.6, -2), (11.2, -4.8), (9.2, -6.6), (6.4, -7.5), (5.8, -9.1),
                       (8, -10.1), (11.5, -9.8), (15.6, -9.8)], 0.62)
    out = []
    for i, (x, y) in enumerate(plan):
        u = min(1, max(0, (ln * i / (len(plan) - 1) - 0.8) / (ln - 3.0)))
        f = u - 0.6 * math.sin(TAU * u) / TAU
        out.append([round(x, 3), round(y, 3), round(8.4 - 7.9 * f, 3)])
    return out


RACER_LANE = 0.62  # lane pitch; the first lane is the front one (-y)


def racer_z(t):
    """Height of the racer's lanes at t = 0 (start) .. 1 (run-out)."""
    u = min(1, max(0, (t - 0.04) / 0.86))
    return 8.6 - 8.2 * (u - 0.85 * math.sin(TAU * u) / TAU)


RAFT_PATH = raft_line()
RACER_PATH = [[round(-12 * i / 44, 3), round(-1.5 * RACER_LANE, 3), round(racer_z(i / 44), 3)] for i in range(45)]


def flight(m, mat, x0, x1, y0, y1, z0, z1, n, thick=0.26):
    """A solid flight of n steps from (x0, z0) up to (x1, z1), between y0 and y1."""
    run, rise = (x1 - x0) / n, (z1 - z0) / n
    p = [(x0, z0)]
    for i in range(n):
        p += [(x0 + run * i, z0 + rise * (i + 1)), (x0 + run * (i + 1), z0 + rise * (i + 1))]
    p.append((x1, z1 - thick))
    if z0 < 0.01:
        p.append((x0 + run * thick / rise + run * 0.5, z0))
    else:
        p.append((x0, z0 - thick * 0.7))
    m.prism(mat, p, y0, y1)


def handrail(m, mat, a, b, h=0.85, r=0.03, posts=3):
    """A sloped or level rail from a to b (points at foot height) on a few posts."""
    a, b = Vector(a), Vector(b)
    m.sweep(mat, [tuple(a + Vector((0, 0, h))), tuple(b + Vector((0, 0, h)))], r, 6)
    for i in range(posts):
        q = a.lerp(b, i / max(1, posts - 1))
        m.box(mat, q.x - r * 0.8, q.y - r * 0.8, q.z - 0.02, q.x + r * 0.8, q.y + r * 0.8, q.z + h)


def picket(m, mat, x0, y0, x1, y1, z, h=1.0, step=0.36, post=1.8, t=0.035):
    """A timber guard rail along x or y: top rail, foot rail, posts and upright bars."""
    ln = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / ln, (y1 - y0) / ln
    wx, wy = abs(uy), abs(ux)
    for zz, k in ((h - 0.08, 1.4), (0.12, 0.8)):
        m.box(mat, min(x0, x1) - wx * t * k, min(y0, y1) - wy * t * k, z + zz, max(x0, x1) + wx * t * k, max(y0, y1) + wy * t * k, z + zz + 0.08)
    n = max(1, round(ln / post))
    for i in range(n + 1):
        d = ln * i / n
        m.box(mat, x0 + ux * d - 0.058, y0 + uy * d - 0.058, z, x0 + ux * d + 0.058, y0 + uy * d + 0.058, z + h + 0.03)
    k = max(1, round(ln / step))
    for i in range(k):
        d = ln * (i + 0.5) / k
        m.box(mat, x0 + ux * d - 0.022, y0 + uy * d - 0.022, z + 0.19, x0 + ux * d + 0.022, y0 + uy * d + 0.022, z + h - 0.075)


def bush(m, x, y, z, r, mat="leaf:5a9a3c", seg=8, rings=5):
    """A clipped round shrub."""
    with m.shade(50):
        m.ball(mat, x, y, z, r, seg, rings, 0.9)


def pyramid(m, mat, under, hx, hy, z0, z1, t=0.1, cx=0, cy=0, ridge=0.0):
    """A hipped roof with its eaves at z0 and apex (or ridge of half-length `ridge`) at z1, closed underneath."""
    a = [(cx - hx, cy - hy), (cx + hx, cy - hy), (cx + hx, cy + hy), (cx - hx, cy + hy)]
    lo = [(x, y, z0) for x, y in a]
    hi = [(x, y, z0 + t) for x, y in a]
    r0, r1 = (cx - ridge, cy, z1), (cx + ridge, cy, z1)
    for i, (p, q) in enumerate(((0, 1), (1, 2), (2, 3), (3, 0))):
        grid(m, mat, [[lo[p], lo[q]], [hi[p], hi[q]]])
        tops = [(r0, r1), (r1, r1), (r1, r0), (r0, r0)][i]
        grid(m, mat, [[hi[p], hi[q]], [tops[0], tops[1]]])
    grid(m, under, [[lo[3], lo[2]], [lo[0], lo[1]]])


# ---------------------------------------------------------------------------------------------- the mall and towers
@model("pr_tower", ao=1.6, ao_gain=0.6)
def pr_tower(m):
    """A slim residential tower on the podium deck: 9 x 10 m, 26 m high, window bands, slab edges, vertical fins."""
    floor, top = 2.65, 24.2
    m.box("pane:7f9aa8", -4.2, -4.7, 0, 4.2, 4.7, top)
    for k in range(10):
        z = k * floor
        m.box(WHITE, -4.42, -4.92, z, 4.42, 4.92, z + (0.35 if k < 9 else 0.4))
        if k < 9:  # the window sill line
            m.box("metal:cfd7db", -4.24, -4.74, z + 1.12, 4.24, 4.74, z + 1.19)
    fins_x = [-4.36, -2.9, -1.45, 0.0, 1.45, 2.9, 4.36]
    fins_y = [-4.0, -2.55, 2.55, 4.0]
    for i, x in enumerate(fins_x):
        for s in (-1, 1):
            mat = TIMBER if i % 3 == 0 else WHITE
            m.box(mat, x - 0.08, min(s * 4.66, s * 5.0), 0, x + 0.08, max(s * 4.66, s * 5.0), top + 0.62)
    for i, y in enumerate(fins_y):
        for s in (-1, 1):
            mat = TIMBER if i % 3 == 1 else WHITE
            m.box(mat, min(s * 4.16, s * 4.5), y - 0.08, 0, max(s * 4.16, s * 4.5), y + 0.08, top + 0.62)
    for s in (-1, 1):  # the stair core shows as a plain strip on each side, with a timber edge
        m.box(RENDER, min(s * 4.15, s * 4.455), -1.2, 0, max(s * 4.15, s * 4.455), 1.2, top + 0.55)
        m.box(TIMBER, min(s * 4.4, s * 4.49), -0.14, 0.4, max(s * 4.4, s * 4.49), 0.14, top + 0.3)
        for k in range(9):
            for y in (-0.72, 0.72):
                m.box("pane:7f9aa8", min(s * 4.4, s * 4.465), y - 0.26, k * floor + 1.1, max(s * 4.4, s * 4.465), y + 0.26, k * floor + 2.0)
    # roof: parapet, lift house, tanks
    roof = 9 * floor + 0.395  # the top slab's face
    m.prism(WHITE, [(-4.3, -4.8), (4.3, -4.8), (4.3, 4.8), (-4.3, 4.8)], roof, top + 0.95, plane="xy",
            holes=[[(-4.08, -4.58), (4.08, -4.58), (4.08, 4.58), (-4.08, 4.58)]])
    m.box(RENDER, -2.0, -0.6, roof, 2.0, 2.8, 25.75)
    m.box("concrete:cfc6b4", -2.2, -0.8, 25.74, 2.2, 3.0, 26.0)
    m.box(DARK, -0.55, -0.62, roof, 0.55, -0.58, 25.3)
    for x in (-2.6, 2.6):
        m.cyl("metal:c3cbd0", x, -2.7, roof, 0.75, 1.15, seg=12)
        m.cyl("metal:9aa3a9", x, -2.7, roof + 1.14, 0.8, 0.1, seg=12)
    m.box("metal:aab2b8", -1.0, -3.4, roof, 1.0, -2.0, top + 0.95, b=0.05)


def mullions(m, x0, x1, y, z0, z1, n, mat=FRAME):
    """n + 1 slim posts along a glass wall in x."""
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        m.box(mat, x - 0.05, y - 0.07, z0, x + 0.05, y + 0.07, z1)


@model("pr_podium", ao=1.8, ao_gain=0.55)
def pr_podium(m):
    """The mall's podium, 42 x 26 m, deck at 9 m: an open ground floor (mall x -12..21, y -13..3; bus hall y 4..13;
    double-height loggia x -21..-12), timber slats over the upper glass, planted deck edge."""
    pane = "pane:93b4c0"
    # ---- ground floor, front: glass shopfront with the 5 m entrance at x = 4.5
    for a, b, n in ((-12.0, 1.92, 5), (7.08, 20.7, 5)):
        m.box(CONC, a + 0.1, -12.98, 0, b - 0.1, -12.72, 0.14)
        m.box("glass:b4d2da", a, -12.865, 0.13, b, -12.835, 4.01)
        mullions(m, a, b, -12.85, 0.13, 4.03, n)
        m.box(FRAME, a, -12.89, 3.05, b, -12.81, 3.13)
    for x in (-11.78, 1.78, 7.22, 20.75):
        m.box(WHITE, x - 0.22, -12.93, 0, x + 0.22, -12.55, 4.41)
    m.box(WHITE, -11.99, -12.94, 4.0, 20.98, -12.65, 4.62)
    m.box(TIMBER, 1.9, -13.0, 3.86, 7.1, -12.7, 4.02)
    # ---- the mall's west side: glass onto the loggia
    m.box(CONC, -12.02, -12.75, 0, -11.8, 3.3, 0.14)
    m.box("glass:b4d2da", -11.925, -12.75, 0.13, -11.895, 3.3, 4.01)
    for i in range(7):
        y = -12.45 + 15.8 * i / 6
        m.box(FRAME, -11.98, y - 0.05, 0.13, -11.84, y + 0.05, 4.03)
    m.box(WHITE, -12.05, -12.66, 4.0, -11.75, 3.45, 4.57)
    # ---- east end wall, west end wall of the bus hall
    m.box(RENDER, 20.7, -12.7, 0, 20.95, 3.5, 4.55)
    m.box(RENDER, 20.7, 3.5, 0, 20.95, 12.72, 4.9)
    m.box(RENDER, -20.95, 3.5, 0, -20.7, 12.72, 4.9)
    for y in (-10.0, -6.0, -2.0, 7.0, 10.0):
        m.box(pane, 20.9, y - 1.3, 1.2, 21.0, y + 1.3, 3.4)
        m.box(FRAME, 20.93, y - 1.42, 1.06, 21.0, y + 1.42, 1.2)
    for y in (7.0, 10.0):
        m.box(pane, -21.0, y - 1.3, 1.2, -20.9, y + 1.3, 3.4)
    # ---- columns: behind the mall (y 3.5) and the bus bays (+Y)
    for x in (-20.72, -12.0, -4.0, 4.0, 12.0, 20.68):
        m.box(WHITE, x - 0.25, 3.25, 0, x + 0.25, 3.75, 4.82)
    for x in (-20.72, -12.2, -5.6, 1.0, 7.6, 14.2, 20.72):
        m.box(WHITE, x - 0.25, 12.45, 0, x + 0.25, 12.96, 4.82)
        m.box("metal:e7a0b5", x - 0.262, 12.438, 0.02, x + 0.262, 12.972, 0.5)
    # ---- ceilings (mall 4.4, bus hall 4.8) and lights
    m.box("plaster:f2efe6", -12.0, -12.68, 4.4, 20.9, 3.5, 4.86)
    m.box("plaster:e6e2d8", -20.93, 3.5, 4.8, 20.93, 12.93, 5.02)
    m.box(WHITE, -20.97, 12.7, 4.78, 20.97, 12.98, 5.3)
    for x in (-8.5, -2.0, 4.5, 11.0, 17.5):
        for y in (-9.0, -4.0, 0.5):
            m.box("lamp:fff4dc", x - 0.9, y - 0.16, 4.37, x + 0.9, y + 0.16, 4.41)
    for x in (-15.5, -8.5, -2.0, 4.5, 11.0, 17.5):
        m.box("lamp:fff4dc", x - 0.14, 6.0, 4.77, x + 0.14, 10.5, 4.81)
    # ---- the upper storey
    m.box(RENDER, -12.0, -12.7, 4.84, 20.9, 12.9, 8.62)
    m.box(RENDER, -20.9, 3.5, 5.0, -11.9, 12.9, 8.62)
    m.box(WHITE, -12.0, -12.95, 4.55, 21.0, -12.68, 5.9)
    m.box(pane, -11.9, -12.76, 5.89, 20.8, -12.69, 8.61)
    mullions(m, -11.9, 20.8, -12.75, 5.87, 8.62, 12)
    for i in range(37):
        x = -11.7 + 32.5 * i / 36
        m.box(TIMBER, x - 0.11, -13.0, 5.89, x + 0.11, -12.86, 8.62)
    m.box(TIMBER, -11.85, -12.9, 7.2, 20.85, -12.82, 7.3)
    # sides and back of the upper storey
    m.box(pane, 20.86, -11.6, 5.9, 20.96, 11.6, 7.9)
    for i in range(12):
        y = -11.6 + 23.2 * i / 11
        m.box(TIMBER, 20.9, y - 0.1, 5.5, 21.0, y + 0.1, 8.62)
    m.box(pane, -20.9, 12.85, 5.9, 20.9, 12.95, 7.7)
    mullions(m, -20.9, 20.9, 12.93, 5.8, 7.8, 14, WHITE)
    m.box(pane, -20.98, 4.6, 5.9, -20.86, 11.8, 7.7)
    m.box(pane, -19.6, 3.44, 5.9, -13.2, 3.56, 7.7)
    # ---- the loggia: six tall round columns
    for x in (-20.45, -16.45, -12.55):
        for y in (-12.45, -4.6):
            m.lathe(WHITE, [(0.52, 0), (0.52, 0.22), (0.36, 0.34), (0.32, 7.9), (0.5, 8.35), (0.5, 8.62)], 16, cx=x, cy=y)
    for x in (-18.45, -14.5):
        for y in (-8.5, -0.5):
            m.cyl("lamp:fff4dc", x, y, 8.56, 0.32, 0.05, seg=12)
    # ---- the deck: slab, paving, parapet, planters
    m.box(WHITE, -21.0, -13.0, 8.6, 21.0, 13.0, 8.975)
    m.box("concrete:d8d2c4", -20.8, -12.8, 8.95, 20.8, 12.8, 9.0)
    m.prism(WHITE, [(-21, -13), (21, -13), (21, 13), (-21, 13)], 8.965, 9.6, plane="xy",
            holes=[[(-20.75, -12.75), (20.75, -12.75), (20.75, 12.75), (-20.75, 12.75)]])
    for x0, y0, x1, y1 in ((-20.77, -12.77, 20.77, -11.85), (-20.77, -11.87, -19.85, 12.77), (19.85, -11.87, 20.77, 12.77)):
        m.box("wood:a07a4e", x0, y0, 8.99, x1, y1, 9.42)
    spots = [(-19.9 + 39.8 * i / 13, -12.22) for i in range(14)]
    spots += [(s * 20.22, -9.2 + 3.7 * i) for s in (-1, 1) for i in range(6)]
    for i, (x, y) in enumerate(spots):
        bush(m, x, y, 9.82, 0.55, ("leaf:5a9a3c", "leaf:4a7f45", "leaf:6fae4a")[i % 3], 9, 6)
    # ---- the plain sign board
    m.box("paint:@sign=1f6a5c", -0.5, -13.0, 4.62, 9.5, -12.93, 5.82, b=0.012)
    m.mark("sign", 4.5, -13.01, 5.22)


@model("pr_mall_bench", ao=0.7)
def pr_mall_bench(m):
    """A planter bench: a round tiled tub of greenery inside a ring of timber seat (2.2 m across, seat 0.45 m)."""
    m.lathe("terrazzo:d8cfbd", [(0.82, 0), (0.82, 0.38)], 18)
    m.lathe(TIMBER, [(0.82, 0.375), (1.1, 0.375), (1.1, 0.45), (0.68, 0.45)], 18)
    m.lathe(WHITE, [(0.68, 0.44), (0.68, 0.72), (0.58, 0.72), (0.58, 0.64)], 18)
    m.lathe("soil:6b4a33", [(0.585, 0.65), (0, 0.66)], 18)
    bush(m, 0, 0, 0.98, 0.42, "leaf:4a7f45", 9, 6)
    for k in range(4):
        a = k * TAU / 4 + 0.5
        bush(m, 0.33 * math.cos(a), 0.33 * math.sin(a), 0.76, 0.23, ("leaf:6fae4a", "leaf:5a9a3c")[k % 2], 7, 4)
    m.mark("seat", 0, -0.94, 0.45)


def stall(m, stripe):
    """A 2.6 m market stall: counter with goods, four poles, a striped canopy with a scalloped valance."""
    m.box(PARK, -1.2, -0.45, 0, 1.2, 0.45, 0.82, b=0.02)
    m.box(DECK, -1.3, -0.55, 0.81, 1.3, 0.52, 0.89, b=0.012)
    m.box(stripe, -1.1, -0.47, 0.2, 1.1, -0.44, 0.66)
    for x in (-1.25, 1.25):
        for y, h in ((-0.62, 2.12), (0.6, 2.42)):
            m.cyl("metal:aab2b8", x, y, 0, 0.03, h, seg=6)
    for i in range(8):
        x0, x1 = -1.3 + 2.6 * i / 8, -1.3 + 2.6 * (i + 1) / 8
        mat = stripe if i % 2 == 0 else "paint:fbf7ee"
        m.prism(mat, [(-0.85, 2.02), (0.72, 2.46), (0.72, 2.51), (-0.85, 2.07)], x0, x1, plane="yz")
        m.prism(mat, [(x0, 2.05), (x0, 1.91), ((x0 + x1) / 2, 1.82), (x1, 1.91), (x1, 2.05)], -0.87, -0.84)
    for i, (mat, r) in enumerate((("paint:e8732f", 0.085), ("paint:8fb03c", 0.095), ("paint:d8413a", 0.08))):
        x = -0.78 + 0.78 * i
        m.box("wood:8a5a34", x - 0.3, -0.42, 0.88, x + 0.3, 0.08, 0.99)
        for dx, dy, dz in ((-0.14, -0.11, 0), (0.06, -0.13, 0), (-0.06, 0.0, 0.05), (0.15, -0.01, 0.02)):
            m.ball(mat, x + dx, -0.11 + dy, 1.04 + dz, r, 5, 4)
    m.mark("counter", 0, -0.3, 0.89)
    m.mark("keeper", 0, 0.75, 0)


@model("pr_market_stall", ao=0.8)
def pr_market_stall(m):
    """The market stall with a red and white canopy."""
    stall(m, "paint:d8413a")


@model("pr_market_stall_b", ao=0.8)
def pr_market_stall_b(m):
    """The market stall with a blue and white canopy."""
    stall(m, "paint:2f74c0")


@model("pr_slat_ceiling", ground=False, ao=0.7, ao_gain=0.5)
def pr_slat_ceiling(m):
    """A 4 x 4 m ceiling module of curved timber slats hanging below z = 0 (0.5 m at the deepest)."""
    for i in range(8):
        y = -1.75 + 0.5 * i
        low = [(x, -0.33 - 0.17 * math.sin(TAU * x / 4 + i * 0.55)) for x in (-2 + 4 * k / 8 for k in range(9))]
        m.prism(TIMBER if i % 3 else "wood:a5784e", low + [(2.0, -0.035), (-2.0, -0.035)], y - 0.045, y + 0.045)
    for x in (-1.4, 1.4):
        m.box(PARKD, x - 0.05, -1.9, -0.05, x + 0.05, 1.9, 0.0)


# ---------------------------------------------------------------------------------------------- the station
def section(w, h, deg, x):
    """A point of the station roof's cross-section: half width w, crown h, deg 0 (+y) .. 180 (-y)."""
    a = math.radians(deg)
    c, s = math.cos(a), max(0.0, math.sin(a))
    return (x, math.copysign(w * abs(c) ** 0.8, c), h * s ** 0.8)


def bay_size(x):
    """The shell's half width and crown at x in the 4.2 m bay: full in the middle, pinched at the joints."""
    k = max(0.0, math.cos(math.pi * x / 4.2))
    return 6.3 + 0.7 * k ** 0.7, 4.9 + 1.7 * k ** 0.55


@model("pr_station_rib", ground=False, ao=2.0, ao_gain=0.5)
def pr_station_rib(m):
    """One 4.2 m bay of the caterpillar barrel roof (x -2.1..2.1), springing at z = 0, crown 6.6 m, grey-blue hump panels (colour slot hump)."""
    half = [0, 7, 14, 20, 25, 29, 32, 34, 44, 58, 74, 90]
    degs = half + [180 - d for d in reversed(half[:-1])]

    def rows(inset):
        out = []
        for d in degs:
            t = min(d, 180 - d)
            b = 1.35 * math.sqrt(max(0.0, 1 - (t / 34) ** 2))
            xs = [-2.1, -(b + (2.1 - b) * 0.7), -(b + (2.1 - b) * 0.36), -b, 0.0]
            xs += [-v for v in reversed(xs[:-1])]
            row = []
            for x in xs:
                w, h = bay_size(x)
                row.append(section(w - inset, h - inset, d, x))
            out.append(row)
        return out

    outer, inner = rows(0.0), rows(0.13)
    cut = half.index(34)
    n = len(degs) - 1
    for skin, metal, flip in ((outer, "metal:e6eaec", True), (inner, "metal:ccd3d7", False)):
        for a, b in ((0, cut), (n - cut, n)):
            part = skin[a:b + 1]
            grid(m, metal, [r[:4] for r in part], flip)
            grid(m, "paint:@hump=a9b7c4", [r[3:6] for r in part], flip)
            grid(m, metal, [r[5:] for r in part], flip)
        grid(m, metal, skin[cut:n - cut + 1], flip)
    for i, flip in ((0, False), (n, True)):  # the underside of the two springing edges
        grid(m, "metal:aeb6bb", [outer[i], inner[i]], flip)
    w, h = bay_size(-2.01)
    m.sweep("metal:9aa2a8", [(x, y, z + 0.008) for x, y, z in (section(w - 0.03, h - 0.03, d, -2.01) for d in degs)], 0.085, 6, up=(1, 0, 0))


@model("pr_station_end", ground=False, ao=1.6, ao_gain=0.5)
def pr_station_end(m):
    """The end arch: a thick pale hood flaring from the joint's section (x = 0) to the full 14 x 6.6 m at x = 1.3."""
    degs = [0, 6, 14, 24, 36, 50, 66, 82, 90, 98, 114, 130, 144, 156, 166, 174, 180]
    xs = [0.0, 0.3, 0.7, 1.3]
    ks = [0.0, 0.55, 0.85, 1.0]
    w0, h0 = bay_size(2.1)
    size = [(w0 + (7.0 - w0) * k, h0 + (6.6 - h0) * k) for k in ks]
    outer = [[section(w, h, d, x) for x, (w, h) in zip(xs, size)] for d in degs]
    inner = [[section(w - 0.13 - 0.32 * k, h - 0.13 - 0.32 * k, d, x) for x, (w, h), k in zip(xs, size, ks)] for d in degs]
    grid(m, "metal:e6eaec", outer, True)
    grid(m, "metal:ccd3d7", inner)
    grid(m, "metal:f1f3f4", [[r[-1] for r in outer], [r[-1] for r in inner]])  # the lip
    for i, flip in ((0, False), (-1, True)):
        grid(m, "metal:aeb6bb", [outer[i], inner[i]], flip)
    m.sweep("paint:@hump=a9b7c4", [(x, y, z + 0.008) for x, y, z in (section(6.79, 6.39, d, 1.31) for d in degs)], 0.075, 6, up=(1, 0, 0))


# ---------------------------------------------------------------------------------------------- the water park
@model("pr_slide_tower", ao=1.4, ao_gain=0.6)
def pr_slide_tower(m):
    """The slides' tower, 4.6 x 4.6 m: four flights (ten steps each) at the back up to the deck at 8.4 m, slide gates
    in the front half of both sides, a yellow tent roof."""
    post, step, rail = "paint:e8f4f6", "concrete:e6e1d5", "paint:1f9fb5"
    for x in (-2.19, 2.19):
        for y in (-2.19, 0.05, 2.19):
            m.cyl(post, x, y, 0, 0.11, 8.35, seg=8)
    m.cyl(post, 0, -2.19, 0, 0.11, 8.2, seg=8)
    for s in (-1, 1):
        m.sweep(post, [(s * 2.19, -2.19, 0.3), (s * 2.19, 0.05, 4.1)], 0.05, 6)
        m.sweep(post, [(s * 2.19, -2.19, 4.1), (s * 2.19, 0.05, 8.1)], 0.05, 6)
        m.sweep(post, [(s * 2.19, -2.19, 4.1), (s * 2.19, 0.05, 4.1)], 0.05, 6)
    m.sweep(post, [(-2.19, -2.19, 4.1), (2.19, -2.19, 4.1)], 0.06, 6)
    # flights: lane A (y 0.15..1.13) goes +x, lane B (1.19..2.17) goes -x
    for i in range(4):
        z0, z1 = i * 2.1, (i + 1) * 2.1
        a = i % 2 == 0
        y0, y1 = (0.15, 1.13) if a else (1.19, 2.17)
        x0, x1 = (-1.5, 1.5) if a else (1.5, -1.5)
        flight(m, step, x0, x1, y0, y1, z0, z1, 10)
        for y in (y0 + 0.04, y1 - 0.04):
            handrail(m, rail, (x0 + (x1 - x0) * 0.04, y, z0 + 0.2), (x1, y, z1), 0.8, 0.028, 3)
        if i < 3:
            lx0, lx1 = (1.5, 2.3) if a else (-2.3, -1.5)
            m.box(step, lx0, 0.14, z1 - 0.16, lx1, 2.18, z1 - 0.001)
            x = 2.27 if a else -2.27
            handrail(m, rail, (x, 0.17, z1), (x, 2.15, z1), 0.85, 0.028, 3)
    # the deck with the stair opening over the last flight
    m.box(DECK, -2.3, -2.3, 8.2, 2.3, 1.17, 8.4)
    m.box(DECK, -2.3, 1.165, 8.2, -1.5, 2.3, 8.4)
    m.box(post, -1.51, 2.2, 8.2, 2.3, 2.3, 8.4)
    handrail(m, rail, (-1.45, 1.13, 8.4), (2.25, 1.13, 8.4), 0.95, 0.035, 4)
    handrail(m, rail, (-2.25, 2.25, 8.4), (2.25, 2.25, 8.4), 0.95, 0.035, 5)
    handrail(m, rail, (-2.25, -2.25, 8.4), (2.25, -2.25, 8.4), 0.95, 0.035, 6)
    for s in (-1, 1):  # the gates are y -2.25..0.15; rail behind them
        handrail(m, rail, (s * 2.25, 0.21, 8.4), (s * 2.25, 2.18, 8.4), 0.95, 0.035, 3)
    # roof on four poles
    for x in (-2.19, 2.19):
        for y in (-2.19, 2.19):
            m.cyl(post, x, y, 8.36, 0.08, 2.67, seg=8)
    for i in range(4):
        with m.at(rz=90 * i):
            for k in range(6):
                x0, x1 = -2.5 + 5 * k / 6, -2.5 + 5 * (k + 1) / 6
                mat = "paint:f2b431" if (k + i) % 2 == 0 else "paint:f8c84a"
                grid(m, mat, [[(x0, -2.5, 11.0), (x1, -2.5, 11.0)], [(0, 0, 12.6), (0, 0, 12.6)]])
                m.prism(mat, [(x0, 11.02), (x0, 10.82), ((x0 + x1) / 2, 10.68), (x1, 10.82), (x1, 11.02)], -2.505, -2.47)
    grid(m, "paint:d99a22", [[(-2.48, 2.48, 11.0), (2.48, 2.48, 11.0)], [(-2.48, -2.48, 11.0), (2.48, -2.48, 11.0)]])
    m.cyl(post, 0, 0, 12.5, 0.04, 0.55, seg=6)
    m.ball("paint:e8432f", 0, 0, 13.1, 0.13, 8, 6)
    m.mark("deck", 0, -1.1, 8.4)
    m.mark("stairs", -1.9, 0.64, 0)
    m.mark("raft_start", 2.3, -1.1, 0)
    m.mark("racer_start", -2.3, -1.1, 0)


def frames(path):
    """(point, side, up) along a ride line; side = heading x up."""
    p = [Vector(q) for q in path]
    out = []
    for i, q in enumerate(p):
        t = p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]
        t.z = 0
        out.append((q, t.normalized().cross(Vector((0, 0, 1))), Vector((0, 0, 1))))
    return out


@model("pr_raft_slide", ao=1.2, ao_gain=0.6)
def pr_raft_slide(m):
    """The open flume, 2.5 m wide, from 8.4 m at the origin (heading +x) down to 0.5 m, on posts."""
    inner = [(-1.1, 0.72), (-0.98, 0.3), (-0.66, 0.05), (0, 0), (0.66, 0.05), (0.98, 0.3), (1.1, 0.72)]
    outer = [(-1.24, 0.74), (-1.11, 0.22), (-0.74, -0.09), (0, -0.14), (0.74, -0.09), (1.11, 0.22), (1.24, 0.74)]
    fr = frames(RAFT_PATH)

    def put(f, s, u):
        return tuple(f[0] + f[1] * s + f[2] * u)

    ins = [[put(f, s, u) for s, u in inner] for f in fr]
    outs = [[put(f, s, u) for s, u in outer] for f in fr]
    with m.shade(50):
        grid(m, "plastic:7fdbea", ins)
        grid(m, "plastic:1f9fb5", outs, True)
    grid(m, "plastic:e9fbfd", [[r[0], s[0]] for r, s in zip(outs, ins)])  # the two rims
    grid(m, "plastic:e9fbfd", [[s[-1], r[-1]] for r, s in zip(outs, ins)])
    grid(m, "plastic:1f9fb5", [ins[0], outs[0]], True)
    grid(m, "plastic:1f9fb5", [ins[-1], outs[-1]])
    post = "paint:e8f4f6"
    for i in range(6, len(fr) - 2, 7):
        q, side, _ = fr[i]
        if q.z < 1.0:
            continue
        for s in ((-0.55, 0.55) if q.z > 4 else (0.0,)):
            p = q + side * s
            m.cyl(post, p.x, p.y, 0, 0.11, q.z - 0.09, seg=8)
            m.cyl(CONC, p.x, p.y, 0, 0.24, 0.12, seg=8)
        a, b = q + side * -0.8 + Vector((0, 0, -0.14)), q + side * 0.8 + Vector((0, 0, -0.14))
        m.sweep(post, [tuple(a), tuple(b)], 0.08, 6)
    m.mark("start", 0, 0, 8.4)
    m.mark("end", *RAFT_PATH[-1])


@model("pr_racer", ao=1.0, ao_gain=0.6)
def pr_racer(m):
    """Four coloured racing lanes side by side, 12 m long toward -x, from 8.6 m at the origin down to 0.4 m."""
    n, half = 32, 2 * RACER_LANE
    xs = [(-12 * i / n, racer_z(i / n)) for i in range(n + 1)]

    def strip(mat, a, b):
        """A ribbon from (y, lift) a to b, facing (b - a) x (+x): up when b is at -y of a."""
        grid(m, mat, [[(x, a[0], z + a[1]), (x, b[0], z + b[1])] for x, z in xs], True)

    colours = ("plastic:e8554a", "plastic:f2b932", "plastic:4aa85a", "plastic:3a86d8")
    for k, mat in enumerate(colours):
        y0 = -half + k * RACER_LANE
        strip(mat, (y0 + RACER_LANE - 0.04, 0), (y0 + 0.04, 0))
    for k in range(5):
        y = -half + k * RACER_LANE
        h = 0.3 if k in (0, 4) else 0.16
        a, b = y - 0.04, y + 0.04
        strip("plastic:f6fafb", (b, h), (a, h))
        strip("plastic:f6fafb", (a, h), (a, -0.14 if k == 0 else 0))
        strip("plastic:f6fafb", (b, -0.14 if k == 4 else 0), (b, h))
    strip("plastic:1f9fb5", (-half - 0.04, -0.14), (half + 0.04, -0.14))
    for i, flip in ((0, False), (n, True)):  # the cut ends
        x, z = xs[i]
        grid(m, "plastic:1f9fb5", [[(x, -half - 0.04, z - 0.14), (x, half + 0.04, z - 0.14)],
                                   [(x, -half - 0.04, z + 0.005), (x, half + 0.04, z + 0.005)]], flip)
    post = "paint:e8f4f6"
    for d in (2.6, 5.0, 7.4):
        z = racer_z(d / 12) - 0.14
        for y in (-half + 0.25, half - 0.25):
            m.cyl(post, -d, y, 0, 0.1, z - 0.04, seg=8)
        m.box(post, -d - 0.1, -half + 0.1, z - 0.14, -d + 0.1, half - 0.1, z + 0.02)
    m.box(CONC, -12.3, -half - 0.1, 0, -10.8, half + 0.1, 0.24)
    m.mark("start", 0, 0, 8.6)
    m.mark("end", -12, 0, 0.4)


def ring(m, mat, rad, r, z, n=20, seg=8):
    """A torus lying flat."""
    with m.shade(60):
        m.sweep(mat, [(rad * math.cos(TAU * i / n), rad * math.sin(TAU * i / n), z) for i in range(n)], r, seg, closed=True)


@model("pr_raft", ao=0.5)
def pr_raft(m):
    """A round four-seat raft, 1.5 m across."""
    ring(m, "plastic:f2b431", 0.56, 0.19, 0.19, 18, 8)
    m.lathe("plastic:2f86d0", [(0, 0.06), (0.5, 0.06), (0.5, 0.14), (0, 0.14)], 16)
    for k in range(4):
        a = k * TAU / 4 + TAU / 8
        with m.at(rz=math.degrees(a)):
            m.box("plastic:e8554a", 0.13, -0.17, 0.135, 0.4, 0.17, 0.24, b=0.04)
            m.sweep("plastic:23282d", [(0.56, -0.1, 0.365), (0.56, -0.07, 0.43), (0.56, 0.07, 0.43), (0.56, 0.1, 0.365)], 0.018, 4)
        m.mark(f"seat{k}", 0.27 * math.cos(a), 0.27 * math.sin(a), 0.24)


@model("pr_tube", ao=0.4)
def pr_tube(m):
    """A swim ring, 0.9 m across, in two colours."""
    def at(a, b):
        r = 0.32 + 0.13 * math.cos(b)
        return (r * math.cos(a), r * math.sin(a), 0.13 + 0.13 * math.sin(b))

    with m.shade(60):
        for k in range(6):
            rows = [[at(TAU * (k * 4 + i) / 24, TAU * j / 8) for j in range(9)] for i in range(5)]
            grid(m, "plastic:e8554a" if k % 2 == 0 else "plastic:fbf7ee", rows, True)


@model("pr_mat", ao=0.3)
def pr_mat(m):
    """A racer's mat, 1.2 m long toward -x (its travel), with a curled nose and two hand grips."""
    m.box("rubber:2f74c0", -0.45, -0.27, 0, 0.62, 0.27, 0.045, b=0.018)
    nose = [(-0.44, 0.0), (-0.54, 0.035), (-0.585, 0.11), (-0.55, 0.14), (-0.51, 0.08), (-0.43, 0.043)]
    m.prism("rubber:2f74c0", nose, -0.268, 0.268)
    m.box("rubber:f2b932", -0.3, -0.06, 0.035, 0.5, 0.06, 0.052)
    for y in (-0.19, 0.19):
        m.sweep("plastic:23282d", [(-0.4, y, 0.035), (-0.38, y, 0.1), (-0.27, y, 0.1), (-0.25, y, 0.035)], 0.016, 5)


@model("pr_splash_bucket", ao=0.9)
def pr_splash_bucket(m):
    """A big tipping bucket on a frame, 4 m high."""
    post, red = "paint:1f9fb5", "paint:e8554a"
    for x in (-1.25, 1.25):
        for s in (-1, 1):
            m.sweep(post, [(x, s * 0.8, 0.05), (x, 0, 3.55)], 0.09, 8)
            m.cyl(CONC, x, s * 0.8, 0, 0.2, 0.14, seg=8)
        m.sweep(post, [(x, -0.52, 1.25), (x, 0.52, 1.25)], 0.05, 6)
        m.ball("paint:f2b431", x, 0, 3.6, 0.17, 10, 6)
    for s in (-1, 1):  # the axle stubs the bucket swings on
        m.sweep("metal:c9d0d4", [(s * 0.82, 0, 3.3), (s * 1.18, 0, 3.55)], 0.06, 6)
    with m.at(0, 0, 3.3, rx=14):
        with m.shade(50):
            m.lathe(red, [(0, -0.72), (0.52, -0.72), (0.82, 0.55), (0.9, 0.56), (0.9, 0.64), (0.76, 0.64)], 14)
            m.lathe("paint:b83a34", [(0.76, 0.64), (0.47, -0.62), (0, -0.62)], 14, inner=True)
        m.lathe("paint:fbf7ee", [(0.672, -0.12), (0.719, 0.08)], 14)
        m.lathe("plastic:7fdbea", [(0.7, 0.42), (0, 0.44)], 14)
        for x in (-0.86, 0.86):
            m.box("metal:9aa2a8", x - 0.13, -0.07, 0.18, x + 0.13, 0.07, 0.32)
    m.sweep("paint:f2b431", [(1.25, 0, 3.6), (1.25, 0, 4.02), (1.1, 0, 4.14), (0.45, 0, 4.14), (0.3, 0, 4.0)], 0.055, 6, up=(0, 1, 0))
    m.mark("pour", 0, -0.95, 3.7)


@model("pr_mushroom", ao=0.9)
def pr_mushroom(m):
    """A water mushroom 2.6 m high: a dome the water sheets off."""
    m.lathe("concrete:d8d3c8", [(0.6, 0), (0.55, 0.14), (0.25, 0.18)], 16)
    with m.shade(60):
        m.lathe("paint:f8f4ea", [(0.26, 0.15), (0.17, 0.6), (0.19, 1.75), (0.34, 2.08)], 12)
        m.lathe("paint:e8554a", [(1.45, 1.95), (1.42, 2.08), (1.2, 2.3), (0.82, 2.48), (0.4, 2.58), (0, 2.6)], 16)
        m.lathe("paint:f6d8c8", [(0.3, 2.06), (1.35, 1.95), (1.45, 1.95)], 16, inner=True)
    for r, z, n, q in ((1.08, 2.345, 5, 0.17), (0.56, 2.53, 3, 0.13)):
        for i in range(n):
            a = TAU * i / n + r
            with m.at(r * math.cos(a), r * math.sin(a), z, rz=math.degrees(a), ry=26 if r > 0.8 else 14):
                m.cyl("paint:fbf7ee", 0, 0, 0, q, 0.045, q * 0.85, seg=6)
    for i in range(10):
        a = TAU * i / 10
        m.ball("plastic:9fe4f0", 1.43 * math.cos(a), 1.43 * math.sin(a), 1.91, 0.06, 4, 3, 1.6)


# ---------------------------------------------------------------------------------------------- the park
@model("pr_bird_tower", ao=1.4, ao_gain=0.65)
def pr_bird_tower(m):
    """The timber bird tower: decks 5.2 x 5.2 m at 3.2, 6.4 and 9.0 m, stairs between them, a hipped roof."""
    for x in (-2.48, 2.48):
        for y in (-2.48, 2.48):
            m.box(PARKD, x - 0.15, y - 0.15, 0, x + 0.15, y + 0.15, 11.45)
            m.box(CONC, x - 0.26, y - 0.26, 0, x + 0.26, y + 0.26, 0.12)
    # stairs: back lane +x, front lane -x, back lane +x
    lanes = ((1.22, 2.3), (-2.3, -1.22), (1.22, 2.3))
    runs = ((-1.8, 1.8, 0.0, 3.2, 15), (1.8, -1.8, 3.2, 6.4, 15), (-1.5, 1.5, 6.4, 9.0, 12))
    for (y0, y1), (x0, x1, z0, z1, n) in zip(lanes, runs):
        flight(m, PARK, x0, x1, y0, y1, z0, z1, n, 0.24)
        for y in (y0 + 0.05, y1 - 0.05):
            handrail(m, PARKD, (x0 + (x1 - x0) / n, y, z0 + (z1 - z0) / n), (x1, y, z1), 0.85, 0.035, 3)
    # decks with the stair openings
    for (y0, y1), (x0, x1, _, z, _n) in zip(lanes, runs):
        back = y0 > 0
        a, b = (-2.6, y0 - 0.02) if back else (y1 + 0.02, 2.6)
        m.box(DECK, -2.6, a, z - 0.16, 2.6, b, z)
        c, d = (y0 - 0.03, 2.6) if back else (-2.6, y1 + 0.03)
        lo, hi = min(x0, x1), max(x0, x1)
        m.box(DECK, -2.6, c, z - 0.158, lo, d, z - 0.002)
        m.box(DECK, hi, c, z - 0.158, 2.6, d, z - 0.002)
        edge = y1 if back else y0
        m.box(PARKD, lo, min(edge, edge * 2.6 / 2.3), z - 0.155, hi, max(edge, edge * 2.6 / 2.3), z - 0.005)
        # guard round the opening: along its inner side and across its low end, open where the stair arrives
        inner = y0 - 0.07 if back else y1 + 0.07
        picket(m, PARK, lo, inner, hi, inner, z, 0.95, 0.4, 1.8)
        picket(m, PARK, x0, inner + (0.1 if back else -0.1), x0, 2.43 if back else -2.43, z, 0.95, 0.4, 1.8)
    # beams and the outer rails
    for z in (3.2, 6.4, 9.0):
        for s in (-1, 1):
            m.box(PARKD, -2.62, s * 2.55 - 0.08, z - 0.3, 2.62, s * 2.55 + 0.08, z - 0.155)
            m.box(PARKD, s * 2.55 - 0.08, -2.62, z - 0.3, s * 2.55 + 0.08, 2.62, z - 0.155)
            picket(m, PARK, -2.45, s * 2.53, 2.45, s * 2.53, z, 1.0, 0.45, 1.7)
            picket(m, PARK, s * 2.53, -2.45, s * 2.53, 2.45, z, 1.0, 0.45, 1.7)
    for s in (-1, 1):
        m.sweep(PARKD, [(s * 2.48, -2.48, 0.4), (s * 2.48, 2.48, 2.9)], 0.06, 4, up=(1, 0, 0))
        m.sweep(PARKD, [(s * 2.48, 2.48, 3.4), (s * 2.48, -2.48, 6.1)], 0.06, 4, up=(1, 0, 0))
        m.box(PARKD, -2.62, s * 2.48 - 0.08, 11.25, 2.62, s * 2.48 + 0.08, 11.42)
        m.box(PARKD, s * 2.48 - 0.08, -2.62, 11.25, s * 2.48 + 0.08, 2.62, 11.42)
    pyramid(m, "roof:6e4a30", PARKD, 3.15, 3.15, 11.4, 13.4, 0.14)
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.sweep("roof:5a3b25", [(sx * 3.15, sy * 3.15, 11.55), (0, 0, 13.41)], 0.08, 5)
    m.ball("wood:5a3a22", 0, 0, 13.5, 0.14, 8, 6)
    m.mark("lookout", 0, -1.6, 9.0)
    m.mark("stairs", -2.15, 1.76, 0)


def planks(m, x0, x1, y0, y1, z, n, t=0.07):
    """Deck boards across the walk, their tops at z, a finger's gap between them."""
    w = (x1 - x0) / n
    for i in range(n):
        mat = DECK if i % 3 else PARK
        m.box(mat, x0 + w * i + 0.004, y0, z - t, x0 + w * (i + 1) - 0.004, y1, z)


@model("pr_boardwalk", ao=0.6, ao_gain=0.65)
def pr_boardwalk(m):
    """4 m of boardwalk (x -2..2), 2 m wide, deck at 0.9 m, timber rails both sides."""
    planks(m, -2, 2, -1.0, 1.0, 0.9, 14)
    for s in (-1, 1):
        m.box(PARKD, -2, s * 0.72 - 0.07, 0.69, 2, s * 0.72 + 0.07, 0.84)
        for x in (-1.0, 1.0):
            m.cyl(PARKD, x, s * 0.72, 0, 0.09, 0.7, seg=8)
        for x in (-1.5, -0.5, 0.5, 1.5):
            m.box(PARK, x - 0.055, s * 1.02 - 0.055, 0.66, x + 0.055, s * 1.02 + 0.055, 1.9)
        m.box(PARK, -2, s * 1.02 - 0.07, 1.89, 2, s * 1.02 + 0.07, 1.96)
        m.box(PARK, -2, s * 1.02 - 0.03, 1.38, 2, s * 1.02 + 0.03, 1.46)


def slope(x):
    """The ramp's deck height: 0 (a boards' lip) at x = -2, 0.9 at x = 2."""
    return 0.012 + 0.888 * (x + 2) / 4


@model("pr_boardwalk_ramp", ao=0.6, ao_gain=0.65)
def pr_boardwalk_ramp(m):
    """4 m of ramp from the ground (x = -2) up to the boardwalk's 0.9 m (x = 2)."""
    for i in range(14):
        a, b = -2 + 4 * i / 14 + 0.004, -2 + 4 * (i + 1) / 14 - 0.004
        m.prism(DECK if i % 3 else PARK, [(a, max(0, slope(a) - 0.07)), (b, max(0, slope(b) - 0.07)), (b, slope(b)), (a, slope(a))], -1.0, 1.0)
    for s in (-1, 1):
        m.prism(PARKD, [(-1.68, 0), (-1.1, 0), (2, slope(2) - 0.2), (2, slope(2) - 0.06), (-1.68, slope(-1.68) - 0.06)], s * 0.72 - 0.07, s * 0.72 + 0.07)
        m.cyl(PARKD, 1.0, s * 0.72, 0, 0.09, slope(1.0) - 0.2, seg=8)
        for x in (-1.5, -0.5, 0.5, 1.5):
            m.box(PARK, x - 0.055, s * 1.02 - 0.055, max(0, slope(x) - 0.24), x + 0.055, s * 1.02 + 0.055, slope(x) + 1.0)
        for h, t in ((0.99, 0.07), (0.48, 0.07)):
            m.prism(PARK, [(-2, slope(-2) + h), (2, slope(2) + h), (2, slope(2) + h + t), (-2, slope(-2) + h + t)], s * 1.02 - 0.05, s * 1.02 + 0.05)


@model("pr_boardwalk_end", ao=0.6, ao_gain=0.65)
def pr_boardwalk_end(m):
    """A 4 x 4 m viewing platform at 0.9 m: the boardwalk joins in the middle of its -x side."""
    planks(m, -2, 2, -2.0, 2.0, 0.9, 14)
    for y in (-1.6, 0.0, 1.6):
        m.box(PARKD, -2, y - 0.07, 0.69, 2, y + 0.07, 0.84)
        for x in (-1.6, 1.6):
            m.cyl(PARKD, x, y, 0, 0.1, 0.7, seg=8)
    for s in (-1, 1):
        picket(m, PARK, -1.94, s * 1.94, 1.94, s * 1.94, 0.9, 1.04, 0.64, 1.3)
        picket(m, PARK, -1.94, s * 1.06, -1.94, s * 1.84, 0.9, 1.04, 0.45, 1.0)
    picket(m, PARK, 1.94, -1.84, 1.94, 1.84, 0.9, 1.04, 0.78, 1.3)
    m.mark("lookout", 1.4, 0, 0.9)


def root(m, x, y, a, reach, high, r=0.055):
    """One stilt root arching from the trunk down into the mud."""
    c, s = math.cos(a), math.sin(a)
    pts = [(x, y, high), (x + c * reach * 0.5, y + s * reach * 0.5, high * 0.92), (x + c * reach * 0.85, y + s * reach * 0.85, high * 0.55), (x + c * reach, y + s * reach, 0.0)]
    m.sweep("bark:7a5c40", pts, r, 4)


def clump(m, x, y, z, r, i, seg=7, rings=5):
    """One faceted mass of a mangrove's crown."""
    with m.shade(55):
        m.ball(MANGROVE[i % 3], x, y, z, r, seg, rings, 0.78)


@model("pr_mangrove_a", ao=1.4, ao_gain=0.6)
def pr_mangrove_a(m):
    """A mangrove 5.3 m high on stilt roots, a broad round crown."""
    for i in range(8):
        root(m, 0, 0, i * TAU / 8 + 0.3, 0.75 + 0.3 * (i % 3) / 2, 1.0 + 0.35 * (i % 2))
    m.sweep("bark:8a6a4a", [(0, 0, 0.8), (0.06, 0.02, 2.2), (-0.05, 0, 3.6)], 0.14, 6)
    for x, y, z in ((0.9, 0.2, 4.0), (-0.95, -0.1, 3.9), (0.1, 0.9, 3.9)):
        m.sweep("bark:8a6a4a", [(0, 0, 2.6), (x * 0.8, y * 0.8, z - 0.2)], 0.07, 4)
    for i, (x, y, z, r) in enumerate(((0, 0, 4.35, 1.25), (1.15, 0.2, 3.9, 0.9), (-1.2, -0.1, 3.85, 0.95),
                                      (0.15, -1.0, 3.8, 0.85), (0.1, 1.1, 3.9, 0.85), (-0.55, 0.4, 4.55, 0.75), (0.65, -0.4, 4.5, 0.72))):
        clump(m, x, y, z, r, i, 8, 5)


@model("pr_mangrove_b", ao=1.4, ao_gain=0.6)
def pr_mangrove_b(m):
    """A taller mangrove, 6.8 m, with a forked trunk and tiered crown."""
    for i in range(9):
        root(m, 0, 0, i * TAU / 9, 0.7 + 0.35 * (i % 3) / 2, 1.2 + 0.4 * (i % 2))
    m.sweep("bark:8a6a4a", [(0, 0, 0.9), (0, 0, 2.0)], 0.17, 6)
    m.sweep("bark:8a6a4a", [(0, 0, 1.9), (0.35, 0.05, 3.6), (0.3, 0, 5.4)], 0.11, 5)
    m.sweep("bark:8a6a4a", [(0, 0, 1.9), (-0.6, -0.05, 3.1), (-0.95, -0.1, 4.2)], 0.09, 5)
    for i, (x, y, z, r) in enumerate(((0.3, 0, 5.8, 1.28), (1.2, 0.35, 5.0, 0.82), (-0.45, 0.2, 5.25, 0.85),
                                      (-1.15, -0.1, 4.45, 1.0), (-0.45, -0.7, 4.05, 0.7), (0.85, -0.6, 5.35, 0.72), (0.4, 0.8, 5.3, 0.7))):
        clump(m, x, y, z, r, i + 1, 8, 5)


@model("pr_maze_poles", ao=0.6)
def pr_maze_poles(m):
    """A 3 m run of the pole maze: slanting timber poles 2 m high."""
    for i in range(14):
        x = -1.5 + 3 * (i + 0.5) / 14
        lean = (7, -5, 9, -8, 4, -6, 8)[i % 7]
        h = 2.0 - (0.14 if i % 4 == 2 else 0.04 * (i % 3))
        dx = h * math.tan(math.radians(lean)) / 2
        m.sweep((PARK, PARKD, DECK)[i % 3], [(x - dx, 0.04 * (-1) ** i, 0), (x + dx, 0.04 * (-1) ** i, h)], 0.058, 6, up=(0, 1, 0))
    m.box("soil:8a6a48", -1.5, -0.2, 0, 1.5, 0.2, 0.03)


@model("pr_play_pavilion", ao=1.2, ao_gain=0.65)
def pr_play_pavilion(m):
    """A play hut on a timber deck 1.4 m up, wide steps in front, a hipped roof."""
    for x in (-2.1, 0, 2.1):
        for y in (-1.5, 1.5):
            m.box(PARKD, x - 0.1, y - 0.1, 0, x + 0.1, y + 0.1, 1.28)
    m.box(PARKD, -2.3, -1.72, 1.16, 2.3, 1.72, 1.3)
    planks(m, -2.35, 2.35, -1.8, 1.8, 1.4, 14, 0.105)
    for i in range(6):  # seven risers of 0.2 m
        z = 1.2 - 0.2 * i
        y = -1.8 - 0.3 * i
        m.box(DECK if i % 2 else PARK, -1.3, y - 0.3, z - 0.07, 1.3, y, z)
    for x in (-1.36, 1.36):
        m.prism(PARKD, [(-1.72, 1.3), (-1.72, 1.02), (-3.3, 0), (-3.72, 0), (-3.72, 0.14)], x - 0.06, x + 0.06, plane="yz")
        handrail(m, PARKD, (x, -3.5, 0.2), (x, -1.85, 1.4), 0.85, 0.04, 3)
        picket(m, PARK, x + (0.89 if x > 0 else -0.89), -1.72, x, -1.72, 1.4, 0.95, 0.3, 1.0)
    for s in (-1, 1):
        picket(m, PARK, s * 2.25, -1.62, s * 2.25, 1.62, 1.4, 0.95, 0.36, 1.75)
    picket(m, PARK, -2.25, 1.72, 2.25, 1.72, 1.4, 0.95, 0.36, 2.25)
    for x in (-1.75, 1.75):
        for y in (-1.3, 1.3):
            m.box(PARKD, x - 0.09, y - 0.09, 1.39, x + 0.09, y + 0.09, 3.45)
    for y in (-1.3, 1.3):
        m.box(PARK, -1.9, y - 0.06, 3.3, 1.9, y + 0.06, 3.46)
    for x in (-1.75, 1.75):
        m.box(PARK, x - 0.06, -1.4, 3.3, x + 0.06, 1.4, 3.46)
    pyramid(m, "roof:8d7355", PARKD, 2.5, 2.1, 3.42, 4.65, 0.12, ridge=0.55)
    m.sweep("roof:6f573c", [(-0.62, 0, 4.66), (0.62, 0, 4.66)], 0.09, 6)
    m.mark("deck", 0, 0, 1.4)
    m.mark("steps", 0, -3.9, 0)


@model("pr_palm", ao=1.2, ao_gain=0.6)
def pr_palm(m):
    """A leaning coconut palm, 7.5 m."""
    path = [(0, 0, 0), (0.18, 0, 1.35), (0.52, 0, 2.9), (0.95, 0, 4.45), (1.35, 0, 5.7), (1.6, 0, 6.6)]
    rings = [[(x + (0.2 - i * 0.022) * math.cos(TAU * k / 8), y + (0.2 - i * 0.022) * math.sin(TAU * k / 8), z) for k in range(8)]
             for i, (x, y, z) in enumerate(path)]
    for i, (a, b) in enumerate(zip(rings, rings[1:])):  # banded: neighbouring joints share their rings
        grid(m, "bark:b09a78" if i % 2 else "bark:a58f6e", [a + a[:1], b + b[:1]])
    m.lathe("bark:8f7a5a", [(0.38, 0), (0.25, 0.28), (0.18, 0.5)], 8)
    with m.at(1.6, 0, 0):
        for i in range(12):
            frond(m, 6.65, i * 2.4, 1.0 - 0.13 * (i % 5), 2.75, 7, ("leaf:6fb043", "leaf:4a8a3a", "leaf:86c052")[i % 3], 0.55)
        for i in range(5):
            m.ball("paint:8fb03c" if i % 2 else "paint:c98f3a", 0.2 * math.cos(i * 1.26), 0.2 * math.sin(i * 1.26), 6.43, 0.15, 7, 5, 1.15)
        m.ball("leaf:5a9a38", 0, 0, 6.67, 0.22, 7, 5, 1.2)


@model("pr_jetty", ao=0.7, ao_gain=0.65)
def pr_jetty(m):
    """4 m of jetty (x -2..2), 3 m wide, deck at 0.9 m, on piles."""
    planks(m, -2, 2, -1.45, 1.45, 0.9, 13, 0.08)
    for s in (-1, 1):
        m.box(PARKD, -2, s * 1.45 - 0.05, 0.76, 2, s * 1.45 + 0.05, 0.89)
        m.box(PARKD, -2, s * 0.6 - 0.07, 0.65, 2, s * 0.6 + 0.07, 0.83)
        for x in (-1.0, 1.0):
            m.cyl("wood:6a4a2e", x, s * 1.29, 0, 0.14, 0.84, seg=10)
    for x in (-1.0, 1.0):
        m.box(PARKD, x - 0.09, -1.45, 0.53, x + 0.09, 1.45, 0.66)
    for s in (-1, 1):  # one mooring post a side
        m.lathe("wood:6a4a2e", [(0.12, 0), (0.12, 1.3), (0.15, 1.33), (0.15, 1.4), (0, 1.45)], 10, cx=0, cy=s * 1.55)
        with m.at(0, s * 1.55, 0):
            ring(m, "paint:e8dcc0", 0.13, 0.03, 1.16, 10, 5)


@model("pr_kitchen_bed", ao=0.5)
def pr_kitchen_bed(m):
    """A raised vegetable bed, 2.4 x 1.2 m: chilli plants and leafy greens."""
    for y in (-0.55, 0.55):
        m.box(PARK, -1.2, y - 0.05, 0, 1.2, y + 0.05, 0.42, b=0.012)
    for x in (-1.15, 1.15):
        m.box(PARKD, x - 0.05, -0.5, 0, x + 0.05, 0.5, 0.415)
    m.box("soil:6b4a33", -1.11, -0.51, 0.25, 1.11, 0.51, 0.36)
    for i, x in enumerate((-0.82, -0.3, 0.22)):  # chillies
        y = 0.16 * (-1) ** i
        m.cyl("leaf:5a7a34", x, y, 0.35, 0.018, 0.24, seg=4)
        with m.shade(0):
            m.ball("leaf:4f8f3f", x, y, 0.68, 0.2, 6, 4, 0.85)
        for k in range(4):
            a = k * TAU / 4 + i
            with m.at(x + 0.16 * math.cos(a), y + 0.16 * math.sin(a), 0.66 - 0.03 * (k % 2), rx=180 + 12 * math.sin(a), ry=12 * math.cos(a)):
                m.cyl("paint:e03a2a" if k % 3 else "paint:f08a2a", 0, 0, 0, 0.022, 0.13, 0.004, 5)
    for i in range(8):  # greens
        x = 0.62 + 0.3 * (i % 2)
        y = -0.36 + 0.24 * (i // 2)
        for k in range(3):
            a = k * TAU / 3 + i
            c, s = math.cos(a), math.sin(a)
            tip = (x + 0.14 * c, y + 0.14 * s, 0.53)
            l, r = (x + 0.06 * c - 0.055 * s, y + 0.06 * s + 0.055 * c, 0.47), (x + 0.06 * c + 0.055 * s, y + 0.06 * s - 0.055 * c, 0.47)
            foot = (x, y, 0.355)
            mat = ("leaf:7cc04a", "leaf:92d266")[i % 2]
            grid(m, mat, [[foot, l], [r, tip]])
            grid(m, mat, [[foot, r], [l, tip]])
    for x, y in ((-0.55, -0.28), (-0.05, -0.3), (-0.6, 0.3), (0.0, 0.32)):
        with m.shade(0):
            m.ball("leaf:6fae4a", x, y, 0.39, 0.12, 6, 3, 0.6)


@model("pr_bike_stand", ao=0.5)
def pr_bike_stand(m):
    """A bike rental rack with three empty slots (the bikes stand with their front wheel toward +y)."""
    m.box(CONC, -1.45, -0.5, 0, 1.45, 0.5, 0.05)
    for k, x in enumerate((-0.9, 0.0, 0.9)):
        for dx in (-0.09, 0.09):
            m.sweep("metal:aab2b8", [(x + dx, -0.25, 0.04), (x + dx, -0.13, 0.38), (x + dx, 0.12, 0.45), (x + dx, 0.3, 0.3), (x + dx, 0.32, 0.04)], 0.022, 5)
        m.box("paint:2f9f6a", x - 0.13, 0.33, 0.04, x + 0.13, 0.45, 0.82, b=0.025)
        m.box("lamp:9fe8a0", x - 0.045, 0.32, 0.66, x + 0.045, 0.34, 0.74)
        m.mark(f"bike{k}", x, -0.05, 0.05)
    for x in (-1.36, 1.36):
        m.cyl("metal:8a9298", x, 0.39, 0.04, 0.035, 1.35, seg=8)
    m.sweep("metal:8a9298", [(-1.36, 0.39, 1.36), (1.36, 0.39, 1.36)], 0.03, 8)
    m.box("paint:2f9f6a", -0.45, 0.36, 1.33, 0.45, 0.42, 1.7, b=0.015)
    for x in (-0.18, 0.18):  # a pictured bicycle: two wheels and a frame
        with m.at(x, 0.352, 1.51, rx=90):
            ring(m, "paint:fbf7ee", 0.095, 0.014, 0, 8, 3)
    m.sweep("paint:fbf7ee", [(-0.18, 0.352, 1.51), (-0.04, 0.352, 1.62), (0.11, 0.352, 1.62), (0.18, 0.352, 1.51), (0.0, 0.352, 1.51), (-0.04, 0.352, 1.62)], 0.012, 4)


# ---------------------------------------------------------------------------------------------- Downtown East indoors
@model("pr_bowling_lane", ao=0.5, ao_gain=0.6)
def pr_bowling_lane(m):
    """A bowling lane 1.6 x 12 m: the bowler stands at -y, the pins at +y under a masking hood."""
    m.box("wood:d9a868", -0.525, -4.2, 0, 0.525, 4.3, 0.12)
    m.box("wood:b98650", -0.8, -6.0, 0, 0.8, -4.195, 0.121)
    m.box("wood:e8c48a", -0.525, 4.295, 0, 0.525, 5.5, 0.119)
    for s in (-1, 1):
        m.box("plastic:4a5258", min(s * 0.52, s * 0.765), -4.2, 0, max(s * 0.52, s * 0.765), 5.9, 0.045)
        m.box("paint:2f74c0", min(s * 0.755, s * 0.8), -4.2, 0, max(s * 0.755, s * 0.8), 6.0, 0.17, b=0.012)
        m.box("paint:2f3a55", min(s * 0.74, s * 0.8), 5.2, 0.16, max(s * 0.74, s * 0.8), 6.0, 0.72)
    m.box(DARK, -0.53, 5.495, 0, 0.53, 5.9, 0.03)
    m.box("rubber:23282d", -0.76, 5.86, 0, 0.76, 5.99, 0.73)
    m.box("paint:2f3a55", -0.8, 4.9, 0.71, 0.8, 6.0, 1.18, b=0.02)
    for x, mat in ((-0.45, "neon:e8559a"), (0.0, "neon:f2c53a"), (0.45, "neon:4fc8e8")):
        m.prism(mat, [(x + 0.15 * math.cos(TAU * i / 10 + TAU / 4) * (1 if i % 2 == 0 else 0.45),
                       0.945 + 0.15 * math.sin(TAU * i / 10 + TAU / 4) * (1 if i % 2 == 0 else 0.45)) for i in range(10)], 4.88, 4.905)
    m.box("paint:a83a34", -0.525, -4.19, 0.11, 0.525, -4.14, 0.127)
    for i in range(-3, 4):
        x, y = i * 0.14, -1.6 - abs(i) * 0.22
        m.prism("paint:7a3a22", [(x - 0.035, y), (x + 0.035, y), (x, y + 0.2)], 0.11, 0.126, plane="xy")
    for i in range(-2, 3):
        m.cyl("paint:7a3a22", i * 0.18, -3.4, 0.11, 0.022, 0.016, seg=6)
    k = 0
    for row in range(4):
        for i in range(row + 1):
            m.mark(f"pin{k}", (i - row / 2) * 0.3, 4.45 + row * 0.262, 0.119)
            k += 1
    m.mark("bowl", 0, -4.45, 0.12)


@model("pr_pin", ao=0.2)
def pr_pin(m):
    """A bowling pin, 0.38 m."""
    with m.shade(60):
        m.lathe("plastic:fbfaf4", [(0, 0), (0.031, 0), (0.05, 0.04), (0.06, 0.11), (0.052, 0.17), (0.03, 0.23), (0.023, 0.262)], 12)
        for z0, z1, r0, r1, mat in ((0.262, 0.278, 0.023, 0.023, "plastic:e0433a"), (0.278, 0.29, 0.023, 0.0245, "plastic:fbfaf4"),
                                    (0.29, 0.304, 0.0245, 0.028, "plastic:e0433a")):
            m.lathe(mat, [(r0, z0), (r1, z1)], 12)
        m.lathe("plastic:fbfaf4", [(0.028, 0.304), (0.035, 0.34), (0.028, 0.368), (0.012, 0.38), (0, 0.38)], 12)


def bowl_ball(m, x, y, z, mat, seg=14, rings=9, holes=True):
    """A bowling ball, 0.22 m, with three finger holes on top."""
    with m.shade(60):
        m.ball(mat, x, y, z, 0.11, seg, rings)
    if holes:
        for a, e in ((-20, 16), (20, 16), (0, -16)):
            with m.at(x, y, z, rx=e, ry=a):
                m.cyl("dark:1c2024", 0, 0, 0.102, 0.016, 0.0095, seg=6)


@model("pr_ball", ao=0.2)
def pr_ball(m):
    """A bowling ball (recolourable), its origin under it."""
    bowl_ball(m, 0, 0, 0.11, "plastic:@ball=2f74c0")


@model("pr_ball_rack", ao=0.4)
def pr_ball_rack(m):
    """A two-shelf ball rack with six balls."""
    for x in (-0.55, 0.55):
        for y in (-0.16, 0.16):
            m.box("metal:8a9298", x - 0.025, y - 0.025, 0, x + 0.025, y + 0.025, 0.74)
        m.box("metal:8a9298", x - 0.03, -0.16, 0.74, x + 0.03, 0.16, 0.77)
    for z in (0.22, 0.62):
        for x in (-0.55, 0.55):
            m.box("metal:8a9298", x - 0.022, -0.14, z - 0.035, x + 0.022, 0.14, z - 0.01)
        for y in (-0.085, 0.085):
            m.sweep("chrome:d5dade", [(-0.55, y, z), (0.55, y, z)], 0.022, 6)
    cols = ("plastic:2f74c0", "plastic:e0433a", "plastic:4aa85a", "plastic:8a55b8", "plastic:f2a02f", "plastic:e8559a")
    for i, mat in enumerate(cols):
        x, z = -0.34 + 0.34 * (i % 3), (0.32 if i < 3 else 0.72)
        bowl_ball(m, x, 0, z, mat, 8, 5, holes=False)
        if i >= 3:
            for dx in (-0.025, 0.025):
                m.cyl("dark:1c2024", x + dx, -0.045, z + 0.09, 0.014, 0.014, seg=5)


@model("pr_arcade_a", ao=0.7)
def pr_arcade_a(m):
    """A basketball hoop machine, 1.1 x 2.4 m: a sloping return, netted sides, a backboard and hoop."""
    frame, side = "paint:e8633a", "paint:2f3a55"
    m.prism("rubber:3a4a6a", [(-1.15, 0.78), (1.05, 1.12), (1.05, 1.18), (-1.15, 0.84)], -0.506, 0.506, plane="yz")
    for x in (-0.53, 0.53):
        for part in ([(-1.2, 0), (-1.0, 0), (-0.98, 0.7075), (-1.2, 0.68)], [(0.97, 0.951), (1.0, 0), (1.2, 0), (1.2, 0.98)],
                     [(-1.2, 0.68), (-0.98, 0.7075), (0.97, 0.951), (1.2, 0.98), (1.2, 1.35), (-1.2, 1.0)]):
            m.prism(side, part, x - 0.03, x + 0.03, plane="yz")
        for y in (-1.15, 1.15):
            m.cyl(frame, x, y, 0.95, 0.035, 1.45 if y > 0 else 0.5, seg=8)
        m.sweep(frame, [(x, -1.15, 1.45), (x, 1.15, 2.4)], 0.03, 6)
        for k in (1, 2, 3):
            y = -1.15 + 2.3 * k / 4
            m.sweep("metal:aab2b8", [(x, y, 1.02 + 0.36 * k / 4), (x, y, 1.45 + 0.95 * k / 4)], 0.01, 4)
    m.box(side, -0.53, -1.2, 0.7, 0.53, -1.14, 0.95, b=0.012)
    m.box("paint:f2c53a", -0.4, -1.212, 0.76, 0.4, -1.19, 0.89)
    m.box("paint:fbfaf4", -0.45, 1.08, 1.6, 0.45, 1.13, 2.3, b=0.012)
    for z in (1.72, 2.18):
        m.box("metal:8a9298", -0.53, 1.125, z, 0.53, 1.17, z + 0.05)
    for x0, z0, x1, z1 in ((-0.18, 1.78, 0.18, 1.81), (-0.18, 2.05, 0.18, 2.08), (-0.18, 1.8, -0.15, 2.06), (0.15, 1.8, 0.18, 2.06)):
        m.box("paint:e0433a", x0, 1.068, z0, x1, 1.085, z1)
    m.box("metal:8a9298", -0.04, 1.02, 1.8, 0.04, 1.09, 1.85)
    with m.at(0, 0.86, 0):
        ring(m, "paint:f2702f", 0.17, 0.018, 1.825, 12, 4)
        for i in range(6):
            a, b = TAU * i / 6, TAU * (i + 0.5) / 6
            m.sweep("paint:fbfaf4", [(0.17 * math.cos(a), 0.17 * math.sin(a), 1.82), (0.11 * math.cos(b), 0.11 * math.sin(b), 1.58),
                                     (0.17 * math.cos(a + TAU / 6), 0.17 * math.sin(a + TAU / 6), 1.82)], 0.006, 3)
    m.box(side, -0.57, 1.1, 2.36, 0.57, 1.24, 2.66, b=0.03)
    m.box("neon:f2a02f", -0.46, 1.085, 2.42, 0.46, 1.105, 2.6)
    for x, y in ((-0.28, -0.98), (0.02, -0.99), (0.31, -0.97)):
        m.ball("paint:e8732f", x, y, 0.836 + (y + 1.15) * 0.155 + 0.12, 0.12, 7, 4)
    m.mark("throw", 0, -1.5, 0)
    m.mark("hoop", 0, 0.86, 1.82)


@model("pr_arcade_b", ao=0.6)
def pr_arcade_b(m):
    """A dance floor machine: a 3 x 3 pad of lit squares and arrows, a screen cabinet with speakers behind."""
    m.box("metal:5a626a", -0.9, -1.15, 0, 0.9, 0.65, 0.16, b=0.02)
    for i in range(3):
        for j in range(3):
            x, y = -0.54 + 0.54 * i, -0.79 + 0.54 * j
            arrow = (i + j) % 2 == 1
            m.box("plastic:e8559a" if (i, j) in ((0, 1), (2, 1)) else "plastic:4fc8e8" if arrow else "plastic:c9d0d4",
                  x - 0.24, y - 0.24, 0.14, x + 0.24, y + 0.24, 0.176)
            if arrow:
                a = math.atan2(j - 1, i - 1) - math.pi / 2
                pts = [(x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a))
                       for u, v in ((-0.06, -0.16), (0.06, -0.16), (0.06, 0.02), (0.15, 0.02), (0, 0.17), (-0.15, 0.02), (-0.06, 0.02))]
                m.prism("lamp:fff4dc", pts, 0.17, 0.183, plane="xy")
    m.box("paint:3a2f6a", -0.85, 0.66, 0, 0.85, 1.15, 1.95, b=0.05)
    m.box(DARK, -0.62, 0.645, 0.95, 0.62, 0.67, 1.8)
    m.box("neon:4a7fe0", -0.57, 0.635, 1.0, 0.57, 0.65, 1.75)
    for k, (x, mat) in enumerate(((-0.28, "lamp:ffe27a"), (0.02, "lamp:ff8ac0"), (0.3, "lamp:8ff0c0"))):
        z = 1.2 + 0.14 * k
        m.prism(mat, [(x - 0.09, z), (x, z + 0.11), (x + 0.09, z), (x + 0.03, z), (x + 0.03, z - 0.1), (x - 0.03, z - 0.1), (x - 0.03, z)], 0.622, 0.637)
    m.box("paint:2a2250", -0.8, 0.55, 1.95, 0.8, 1.15, 2.3, b=0.04)
    m.box("neon:e8559a", -0.68, 0.535, 2.02, 0.68, 0.56, 2.23)
    for x in (-0.48, 0.48):
        m.cyl("chrome:d5dade", x, 0.63, 0.55, 0.22, 0.035, seg=14, axis="y")
        m.cyl(DARK, x, 0.618, 0.55, 0.16, 0.02, seg=14, axis="y")
    for x in (-0.55, 0.55):
        m.cyl("chrome:d5dade", x, 0.5, 0.14, 0.028, 0.92, seg=8)
    m.sweep("chrome:d5dade", [(-0.57, 0.5, 1.06), (0.57, 0.5, 1.06)], 0.028, 8)
    m.mark("stand", 0, -0.25, 0.18)


@model("pr_arcade_c", ao=0.5, ao_gain=0.55, cull=False)
def pr_arcade_c(m):
    """A claw machine: prizes behind glass, a three-finger claw, a ledge with a stick and button."""
    body = "paint:e8559a"
    m.box(body, -0.55, -0.45, 0, 0.55, 0.45, 0.85, b=0.035)
    m.box(DARK, -0.42, -0.462, 0.12, -0.1, -0.44, 0.45)
    m.box("plastic:fbfaf4", 0.1, -0.462, 0.28, 0.4, -0.44, 0.55)
    m.box("plastic:f2c53a", -0.55, -0.58, 0.78, 0.55, -0.43, 0.88, b=0.02)
    m.cyl("metal:c9d0d4", -0.18, -0.515, 0.875, 0.014, 0.1, seg=6)
    m.ball("plastic:e0433a", -0.18, -0.515, 0.99, 0.035, 6, 4)
    m.cyl("plastic:4fc8e8", 0.18, -0.515, 0.875, 0.045, 0.035, seg=8)
    for x in (-0.52, 0.52):
        for y in (-0.42, 0.42):
            m.box("chrome:d5dade", x - 0.025, y - 0.025, 0.84, x + 0.025, y + 0.025, 1.92)
    m.card("glass:bfe0ea", 0, -0.42, 1.38, 1.0, 1.06)
    for s in (-1, 1):
        a, b = (s * 0.52, -0.42 * s), (s * 0.52, 0.42 * s)
        m.quad("glass:bfe0ea", (a[0], a[1], 0.85), (b[0], b[1], 0.85), (b[0], b[1], 1.91), (a[0], a[1], 1.91))
    m.box("paint:8a55b8", -0.5, 0.38, 0.84, 0.5, 0.44, 1.91)
    m.box(body, -0.55, -0.45, 1.9, 0.55, 0.45, 2.18)
    m.box("neon:f2a02f", -0.42, -0.462, 1.95, 0.42, -0.44, 2.13)
    cols = ("paint:f2c53a", "paint:4fc8e8", "paint:8fd06a", "paint:e0433a", "paint:b98ae0")
    for i, (x, y, z) in enumerate(((-0.33, -0.2, 0.96), (0.05, -0.24, 0.95), (0.36, -0.12, 0.96), (-0.3, 0.16, 0.97), (0.3, 0.2, 0.97))):
        with m.shade(60):
            m.ball(cols[i], x, y, z, 0.125, 7, 4)
            if i % 2 == 0:
                for dx in (-0.065, 0.065):
                    m.ball(cols[i], x + dx, y, z + 0.1, 0.045, 4, 3)
    m.cyl(DARK, 0.06, -0.02, 1.55, 0.008, 0.36, seg=4)
    m.cyl("chrome:d5dade", 0.06, -0.02, 1.47, 0.055, 0.09, seg=6)
    for k in range(3):
        a = k * TAU / 3
        c, s = math.cos(a), math.sin(a)
        m.sweep("chrome:d5dade", [(0.06 + 0.04 * c, -0.02 + 0.04 * s, 1.49), (0.06 + 0.13 * c, -0.02 + 0.13 * s, 1.39), (0.06 + 0.07 * c, -0.02 + 0.07 * s, 1.29)], 0.012, 4)
    m.mark("play", 0, -0.95, 0)


@model("pr_east_gate", ao=1.4, ao_gain=0.55)
def pr_east_gate(m):
    """The arrival canopy, 18 x 6 m, 6.5 m high: slender white columns under a thin wavy roof, a plain hanging sign."""
    def wave(x):
        return 6.12 + 0.28 * math.sin(TAU * x / 9.0 + 0.6)

    xs = [-9 + 18 * i / 36 for i in range(37)]

    def edge(y, dz):
        return [(x, y, wave(x) + dz) for x in xs]

    with m.shade(50):
        grid(m, "paint:fbfbf7", [edge(-3.0, 0.1), edge(3.0, 0.1)])
        grid(m, "paint:e9ecea", [edge(-3.0, -0.08), edge(3.0, -0.08)], True)
    grid(m, TIMBER, [edge(-3.0, -0.08), edge(-3.0, 0.1)])
    grid(m, TIMBER, [edge(3.0, -0.08), edge(3.0, 0.1)], True)
    for x, flip in ((-9, True), (9, False)):
        z = wave(x)
        grid(m, TIMBER, [[(x, -3, z - 0.08), (x, 3, z - 0.08)], [(x, -3, z + 0.1), (x, 3, z + 0.1)]], flip)
    for x in (-7.8, -2.9, 2.9, 7.8):
        for y in (-2.2, 2.2):
            h = wave(x) - 0.045
            m.lathe("paint:fbfbf7", [(0.2, 0), (0.2, 0.1), (0.12, 0.22), (0.085, h - 0.5), (0.2, h)], 10, cx=x, cy=y)
    for y in (-1.6, 0.0, 1.6):
        for x in (-5.4, 0.0, 5.4):
            m.cyl("lamp:fff4dc", x, y, wave(x) - 0.11, 0.17, 0.05, seg=10)
    m.box("paint:@sign=1f6a5c", -2.95, -2.36, 4.35, 2.95, -2.26, 5.2, b=0.02)
    for x in (-2.9, 2.9):
        for z in (4.47, 5.08):
            m.box("metal:c9d0d4", x - 0.04, -2.28, z - 0.04, x + 0.04, -2.2, z + 0.04)
    m.mark("sign", 0, -2.37, 4.775)
