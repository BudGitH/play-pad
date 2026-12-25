"""The furniture of the family's four-room HDB flat (PLAY-037): living room, dining, kitchen, a child's bedroom and the
bathroom's dressing. Reference page: features/kampung-quest-home-makeover/reference/home.png (draw_home.py), after
photographs of lived-in Singapore flats.

Axes as in the kit: Z up, front = -Y; what stands against a wall has its back on y = 0. No letters, no brands.
The seating heights are part of the game's rules: sofa3 0.44, dining_chair and desk_chair 0.46, bar_stool 0.50."""
import math

import bmesh
from mathutils import Matrix, Vector

from envkit import TAU, Model, arc, model, rrect

HONEY, WOOD, WOODD, RATTAN, BIND = "wood:c08a52", "wood:9a6436", "wood:6e4426", "wood:d2a262", "wood:a87438"
STEEL, CHROME, GOLD, BLACK = "metal:c9ccd0", "chrome:e8ebee", "gold:d9a441", "plastic:2b2f35"
CREAM, WHITE, IVORY = "paint:f4ecdc", "plastic:f7f5ef", "plastic:efe8d8"


def pa(h):
    return "paint:" + h


def pl(h):
    return "plastic:" + h


TEAL, TEALD, MINT, MUSTARD, CORAL, RED, INDIGO = "3f8f8a", "2f6f6b", "8fc7b5", "e0a33a", "e8735a", "c8473a", "33568a"
GREEN, PLUM, PINK, SKY, YELLOW, TERRA = "4f8a4a", "7a4a78", "e98fa8", "8cc4e2", "f2c440", "c0653f"
BRIGHT = (RED, INDIGO, MUSTARD, GREEN, PLUM, TEAL, CORAL, SKY, YELLOW, PINK)


# ---------------------------------------------------------------------------------------------- helpers
def late(m, draw):
    """Glass, added after the rest is baked: the kit's occlusion would otherwise take a pane for a wall and drop what
    stands behind it."""
    done, place = m.finish, m.m.copy()

    def finish():
        done()
        g = Model(m.name, ground=False, ao=0.02, ao_gain=0.2, cull=False)
        g.m = place
        draw(g)
        g.finish()
        m.soup += g.soup
        return m

    m.finish = finish


def depth(m, have, want):
    """Draw a piece in its own measure and bring it to the depth the flat allows it (handles and knobs included)."""
    m.m = Matrix.Diagonal((1, want / have, 1, 1))


def tube(m, mat, path, r=0.02, seg=8, prof=None, closed=False, caps=True, up=None):
    """The kit's sweep, with an "up" along which the tube does not turn itself inside out at a bend."""
    pts = [Vector(q) for q in path]
    dirs = [(b - a).normalized() for a, b in zip(pts, pts[1:]) if (b - a).length > 1e-6]
    ts = [dirs[0]] + [(a + b).normalized() for a, b in zip(dirs, dirs[1:])] + [dirs[-1]]

    def steady(axis):
        last, axis = None, Vector(axis)
        for t in ts:
            side = t.cross(axis)
            if last is not None and side.length < 0.25:
                side = last - t * last.dot(t)
            side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
            if last is not None and side.dot(last) < 0.2:
                return False
            last = side
        return True

    if up is None:
        up = next((a for a in ((0, 0, 1), (1, 0, 0), (0, 1, 0), (1, 1, 1)) if steady(a)), (0, 0, 1))
    m.sweep(mat, path, r, seg, prof, closed, caps, up)


def surf(m, mat, rows, both=True, closed=False):
    """A thin skin through rows of points (equal length); `both` gives it its second side."""
    for side in ((False, True) if both else (False,)):
        bm = bmesh.new()
        v = [[bm.verts.new(p) for p in r] for r in rows]
        n = len(v[0])
        for a, b in zip(v, v[1:]):
            for j in range(n if closed else n - 1):
                k = (j + 1) % n
                q = [a[j], a[k], b[k], b[j]]
                if len({tuple(round(c, 6) for c in u.co) for u in q}) < 3:
                    continue
                bm.faces.new(q[::-1] if side else q)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        if both:
            bm.normal_update()
            for u in bm.verts:
                u.co += u.normal * 0.0008
        m.add(bm, mat, recalc=False)


def flat(m, mat, pts, y0, y1, b=0.0):
    """A flat piece seen from the front: outline in (x, z), from y0 (front) to y1."""
    m.prism(mat, pts, y0, y1, plane="xz", b=b)


def disc(cx, cz, r, n=14, sz=1.0, a0=0.0):
    return [(cx + r * math.cos(a0 + TAU * i / n), cz + r * sz * math.sin(a0 + TAU * i / n)) for i in range(n)]


def star(cx, cz, r0, r1, n=5):
    return [(cx + (r0 if i % 2 == 0 else r1) * math.cos(math.pi / 2 + i * math.pi / n),
             cz + (r0 if i % 2 == 0 else r1) * math.sin(math.pi / 2 + i * math.pi / n)) for i in range(2 * n)]


def ring(m, mat, cx, cy, cz, R, r, seg=24, sides=6, axis="z"):
    """A torus round the axis named."""
    at = dict(z=lambda a: (cx + R * math.cos(a), cy + R * math.sin(a), cz),
              y=lambda a: (cx + R * math.cos(a), cy, cz + R * math.sin(a)),
              x=lambda a: (cx, cy + R * math.cos(a), cz + R * math.sin(a)))[axis]
    tube(m, mat, [at(TAU * i / seg) for i in range(seg)], r, sides, closed=True, up=dict(z=(0, 0, 1), y=(0, 1, 0), x=(1, 0, 0))[axis])


def icopatch(m, cx, cy, cz, r, mats, which, sub=3):
    """An evenly faceted sphere whose faces take the material `which(face)` picks: a moon, a ball."""
    src = bmesh.new()
    bmesh.ops.create_icosphere(src, subdivisions=sub, radius=1.0)
    groups = [[] for _ in mats]
    for f in src.faces:
        groups[which(f)].append([tuple(v.co) for v in f.verts])
    src.free()
    for mat, faces in zip(mats, groups):
        bm, made = bmesh.new(), {}
        for face in faces:
            q = []
            for d in face:
                if d not in made:
                    made[d] = bm.verts.new((cx + r * d[0], cy + r * d[1], cz + r * d[2]))
                q.append(made[d])
            bm.faces.new(q)
        m.add(bm, mat, recalc=False)


def patchy(m, cx, cy, cz, r, seg, rings, mats, which):
    """A sphere whose faces take the material `which(direction)` picks: a globe, a toy ball."""
    def p(i, j):
        t, a = math.pi * j / rings, TAU * i / seg
        return (math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), -math.cos(t))

    for k, mat in enumerate(mats):
        bm = bmesh.new()
        made = {}

        def v(i, j):
            key = (0, j) if j in (0, rings) else (i % seg, j)
            if key not in made:
                d = p(*key)
                made[key] = bm.verts.new((cx + r * d[0], cy + r * d[1], cz + r * d[2]))
            return made[key]

        for j in range(rings):
            for i in range(seg):
                d = p(i + 0.5, j + 0.5)
                if which(d) != k:
                    continue
                q = [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)]
                bm.faces.new(list(dict.fromkeys(q)))
        m.add(bm, mat, recalc=False)


def legs(m, mat, x, y0, y1, h, r0=0.02, r1=0.032, seg=10):
    """Four turned, tapered legs."""
    for sx in (-1, 1):
        for y in (y0, y1):
            m.lathe(mat, [(r0, 0), (r1, h)], seg, cx=sx * x, cy=y)


def pillow(m, mat, w, h, t, n=6):
    """A soft cushion about the origin, its faces to -Y and +Y."""
    s = [math.sin(math.pi / 2 * (2 * i / n - 1)) for i in range(n + 1)]

    def p(u, v, side):
        fat = max(0.0, (1 - u ** 4) * (1 - v ** 4)) ** 0.42
        return (u * w / 2 * (1 - 0.07 * (1 - v * v)), side * t / 2 * fat, v * h / 2 * (1 - 0.07 * (1 - u * u)))

    bm = bmesh.new()
    for side in (-1, 1):
        g = [[bm.verts.new(p(u, v, side)) for u in s] for v in s]
        for j in range(n):
            for i in range(n):
                q = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]]
                bm.faces.new(q if side < 0 else q[::-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    m.add(bm, mat, recalc=False)


def pot_(m, mat, cx, cy, z, r, h, rim=True, soil=True, seg=16):
    """A flower pot with its inside and the soil in it."""
    m.lathe(mat, [(0, z), (r * 0.68, z), (r * 0.72, z + 0.012), (r, z + h - 0.03)] + ([(r * 1.08, z + h - 0.03), (r * 1.08, z + h), (r * 0.93, z + h)] if rim else [(r, z + h), (r * 0.93, z + h)]), seg, cx=cx, cy=cy)
    m.lathe(mat, [(r * 0.93, z + h), (r * 0.86, z + h - 0.06)], seg, cx=cx, cy=cy, inner=True)
    if soil:
        m.lathe("soil:6b4a33", [(r * 0.9, z + h - 0.045), (r * 0.5, z + h - 0.025), (0, z + h - 0.018)], seg, cx=cx, cy=cy)


def cup(m, mat, cx, cy, z, r, h, seg=10):
    """An open cup, inside and out."""
    m.lathe(mat, [(0, z), (r * 0.75, z), (r, z + h), (r * 0.86, z + h)], seg, cx=cx, cy=cy)
    m.lathe(mat, [(r * 0.86, z + h), (r * 0.66, z + h * 0.2), (0, z + h * 0.18)], seg, cx=cx, cy=cy, inner=True)


def fruit(m, cx, cy, cz, k):
    col, r, sz = ((RED, 0.042, 0.95), ("f0932f", 0.043, 1.0), ("8fb83a", 0.042, 0.95), (YELLOW, 0.038, 1.15))[k % 4]
    m.ball(pl(col), cx, cy, cz, r, 8, 6, sz)
    m.cyl(WOODD, cx, cy, cz + r * sz - 0.008, 0.004, 0.02, seg=4)


def banana(m, x, y, z, turn):
    with m.at(x, y, z, rz=turn):
        pts = [(-0.075 + 0.0375 * i, 0, 0.022 * ((i - 2) / 2) ** 2) for i in range(5)]
        for a, b, r in zip(pts, pts[1:], (0.012, 0.018, 0.018, 0.012)):
            tube(m, pl("f2cf3a"), [a, b], r, 6)
        m.cyl(WOODD, 0.075, 0, 0.022, 0.006, 0.018, seg=4)


# ============================================================================================== living room
@model("sofa3", ao=0.6)
def sofa3(m):
    """A three-seater, 2.30 x 0.85: seats at x -0.62, 0, 0.62 with their tops at 0.44, the front edge at y -0.85 and the
    back cushions' face 0.42 behind it; batik cushions against the arms."""
    f = "paint:@fabric=3f8f8a"
    legs(m, WOODD, 1.06, -0.77, -0.08, 0.125, 0.018, 0.03)
    m.box(f, -1.13, -0.815, 0.12, 1.13, -0.02, 0.3, b=0.03, seg=2)
    m.box(f, -0.937, -0.2, 0.27, 0.937, -0.004, 0.82, b=0.05, seg=2)
    for s in (-1, 1):
        m.box(f, min(s * 0.93, s * 1.15), -0.843, 0.117, max(s * 0.93, s * 1.15), 0, 0.62, b=0.085, seg=3)
    for x in (-0.62, 0.0, 0.62):
        m.box(f, x - 0.307, -0.85, 0.288, x + 0.307, -0.3, 0.44, b=0.055, seg=3)
        m.box(f, x - 0.305, -0.43, 0.425, x + 0.305, -0.17, 0.9, b=0.095, seg=3)
        m.ball("paint:@button=2f6f6b", x, -0.429, 0.68, 0.016, 8, 4, 1.0)
    for s, base, motif, dot in ((-1, RED, "f4ecdc", INDIGO), (1, MUSTARD, INDIGO, "f4ecdc")):
        with m.at(s * 0.873, -0.555, 0.588, rz=-90 * s, rx=-7):
            pillow(m, pa(base), 0.27, 0.3, 0.12)
            for d in (-1, 1):
                y0, y1 = sorted((d * 0.045, d * 0.0635))
                flat(m, pa(motif), [(0, -0.075), (0.065, 0), (0, 0.075), (-0.065, 0)], y0, y1)
                y0, y1 = sorted((d * 0.05, d * 0.067))
                flat(m, pa(dot), disc(0, 0, 0.022, 8), y0, y1)
                for u, v in ((-0.075, 0.085), (0.075, 0.085), (-0.075, -0.085), (0.075, -0.085)):
                    y0, y1 = sorted((d * 0.035, d * 0.058))
                    flat(m, pa(motif), disc(u, v, 0.016, 6), y0, y1)


@model("armchair_rattan", ao=0.6)
def armchair_rattan(m):
    """A cane armchair, 0.80 x 0.78: a hooped back to 0.90, a mustard seat with its top at 0.44 and its back cushion 0.42
    behind the front edge."""
    for s in (-1, 1):
        x = s * 0.362
        tube(m, RATTAN, [(x, -0.715, 0.004), (x, -0.735, 0.3), (x, -0.745, 0.54), (x, -0.71, 0.615), (x, -0.62, 0.635), (x, -0.3, 0.645), (x, -0.075, 0.665)], 0.032, 8, up=(1, 0, 0))
        tube(m, RATTAN, [(x, -0.035, 0.004), (x, -0.075, 0.45), (x * 0.94, -0.095, 0.72), (x * 0.8, -0.105, 0.82)], 0.03, 8)
        for z in (0.13, 0.33):
            tube(m, BIND, [(x, -0.722, z), (x, -0.04 - 0.02 * z, z)], 0.017, 6)
        tube(m, BIND, [(x, -0.72, 0.34), (x, -0.4, 0.635)], 0.012, 5)
        tube(m, BIND, [(x, -0.4, 0.34), (x, -0.72, 0.6)], 0.012, 5)
        tube(m, BIND, [(x, -0.4, 0.34), (x, -0.1, 0.65)], 0.012, 5)
        tube(m, BIND, [(x, -0.09, 0.34), (x, -0.4, 0.635)], 0.012, 5)
        ring(m, BIND, x, -0.744, 0.515, 0.033, 0.009, 10, 5)
        ring(m, BIND, x, -0.085, 0.655, 0.03, 0.011, 10, 5, "y")
    hoop = [(x, -0.105, z) for x, z in ((-0.29, 0.815), (-0.25, 0.845), (-0.16, 0.866), (0, 0.87), (0.16, 0.866), (0.25, 0.845), (0.29, 0.815))]
    tube(m, RATTAN, hoop, 0.03, 8)
    for z in (0.33, 0.13):
        for y in (-0.715, -0.05):
            tube(m, RATTAN, [(-0.362, y, z), (0.362, y, z)], 0.022 if z > 0.2 else 0.017, 8)
    for i in range(13):
        x = -0.264 + i * 0.044
        top = 0.868 - 0.05 * (x / 0.29) ** 2
        tube(m, HONEY, [(x, -0.07, 0.31), (x, -0.105, top)], 0.011, 5)
    for z, y in ((0.5, -0.083), (0.68, -0.094)):
        tube(m, BIND, [(-0.34, y, z), (0.34, y, z)], 0.012, 5)
    m.box(HONEY, -0.34, -0.72, 0.31, 0.34, -0.07, 0.342, b=0.008)
    m.box(pa(MUSTARD), -0.31, -0.77, 0.335, 0.31, -0.24, 0.44, b=0.045, seg=3)
    m.box(pa(MUSTARD), -0.29, -0.35, 0.43, 0.29, -0.11, 0.855, b=0.09, seg=3)
    for x in (-0.1, 0.1):
        m.ball(pa("b9822a"), x, -0.349, 0.66, 0.015, 8, 4)


def jar(m, late_glass, x, y, z, lid):
    """A biscuit jar full of raya tarts, its lid on."""
    for k in range(3):
        for i in range(3):
            a = TAU * i / 3 + k * 0.8
            cx, cy = x + 0.033 * math.cos(a), y + 0.033 * math.sin(a)
            m.cyl(pa("e6b45a"), cx, cy, z + 0.006 + k * 0.036, 0.029, 0.034, 0.025, seg=8)
            m.cyl(pa("c9572c"), cx, cy, z + 0.04 + k * 0.036, 0.012, 0.006, seg=5)
    m.cyl(pa("e6b45a"), x, y, z + 0.006, 0.02, 0.1, seg=8)
    m.lathe(lid, [(0, z + 0.146), (0.072, z + 0.146), (0.079, z + 0.155), (0.079, z + 0.176), (0.068, z + 0.183), (0.02, z + 0.185), (0.02, z + 0.196), (0, z + 0.198)], 16, cx=x, cy=y)
    late_glass.append(lambda g: g.lathe("glass:dfeef2", [(0, z + 0.001), (0.07, z + 0.001), (0.078, z + 0.015), (0.078, z + 0.13), (0.066, z + 0.149)], 16, cx=x, cy=y))


@model("coffee_table", ao=0.5)
def coffee_table(m):
    """1.0 x 0.55 x 0.40: two jars of biscuits, a remote, a folded newspaper, a shelf under."""
    glass = []
    legs(m, WOODD, 0.44, -0.215, 0.215, 0.36, 0.019, 0.03)
    m.box(HONEY, -0.5, -0.275, 0.355, 0.5, 0.275, 0.4, b=0.018)
    m.box(WOOD, -0.455, -0.23, 0.13, 0.455, 0.23, 0.155, b=0.008)
    m.box(WOOD, -0.43, -0.22, 0.3, 0.43, -0.2, 0.358)
    m.box(WOOD, -0.43, 0.2, 0.3, 0.43, 0.22, 0.358)
    jar(m, glass, -0.33, 0.05, 0.399, pl(RED))
    jar(m, glass, -0.14, 0.09, 0.399, GOLD)
    with m.at(0.06, -0.09, 0.399, rz=14):
        m.box(BLACK, -0.026, -0.1, 0, 0.026, 0.1, 0.02, b=0.008)
        for j in range(5):
            for i in (-1, 1):
                m.cyl(pl(RED if j == 0 and i < 0 else "c9ccd0"), i * 0.011, 0.07 - j * 0.028, 0.018, 0.0065, 0.005, seg=6)
    with m.at(0.3, 0.02, 0.399, rz=-8):
        m.box(pa("f1eee4"), -0.13, -0.16, 0, 0.13, 0.16, 0.009, b=0.003)
        m.box(pa("e6e2d6"), -0.128, -0.155, 0.008, 0.128, 0.05, 0.017, b=0.003)
        m.box(pa("9aa0a4"), -0.105, 0.0, 0.0165, 0.105, 0.028, 0.0185)
        m.box(pa(SKY), -0.105, -0.13, 0.0165, -0.01, -0.03, 0.0185)
        for j in range(5):
            m.box(pa("b9bdbf"), 0.01, -0.126 + j * 0.022, 0.0165, 0.105, -0.117 + j * 0.022, 0.0185)
    for x in (-0.2, 0.18):
        for k in range(3):
            m.box(pa(BRIGHT[(k * 3 + int(x > 0)) % 10]), x - 0.1 + 0.012 * k, -0.15, 0.154 + k * 0.022, x + 0.1 - 0.01 * k, 0.13, 0.174 + k * 0.022, b=0.003)
    late(m, lambda g: [f(g) for f in glass])


@model("tv_unit", ao=0.6)
def tv_unit(m):
    """A console 1.8 x 0.45 x 0.50 with drawers round an open middle, a flat TV 1.15 x 0.66 on it (mark "screen"), a game
    pad, a speaker and a router."""
    depth(m, 0.466, 0.45)
    legs(m, WOODD, 0.83, -0.39, -0.06, 0.105, 0.017, 0.03)
    for z0, z1 in ((0.1, 0.128), (0.468, 0.5)):
        m.box(WOOD, -0.9, -0.45, z0, 0.9, 0, z1, b=0.008, seg=1)
    for x0, x1 in ((-0.898, -0.868), (-0.318, -0.29), (0.29, 0.318), (0.868, 0.898)):
        m.box(WOOD, x0, -0.446, 0.126, x1, -0.004, 0.47)
    m.box(WOODD, -0.89, -0.022, 0.126, 0.89, -0.006, 0.47)
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.318, s * 0.868))
        m.box(WOODD, x0, -0.43, 0.126, x1, -0.02, 0.47)
        for z in (0.134, 0.306):
            m.box(CREAM, x0 + 0.008, -0.448, z, x1 - 0.008, -0.426, z + 0.156, b=0.008)
            m.box(GOLD, (x0 + x1) / 2 - 0.07, -0.466, z + 0.078, (x0 + x1) / 2 + 0.07, -0.452, z + 0.092, b=0.004)
            for k in (-0.06, 0.06):
                m.box(GOLD, (x0 + x1) / 2 + k - 0.006, -0.456, z + 0.08, (x0 + x1) / 2 + k + 0.006, -0.446, z + 0.09)
    # the router and the game box in the middle
    m.box(WOOD, -0.292, -0.43, 0.29, 0.292, -0.02, 0.306)
    m.box(WHITE, -0.22, -0.36, 0.306, 0.02, -0.2, 0.345, b=0.01)
    for x in (-0.19, -0.01):
        m.cyl(BLACK, x, -0.215, 0.34, 0.008, 0.11, 0.005, seg=6)
    for i in range(4):
        m.box("lamp:7fe08a", -0.17 + i * 0.035, -0.363, 0.318, -0.155 + i * 0.035, -0.357, 0.328)
    m.box(BLACK, 0.05, -0.4, 0.127, 0.25, -0.18, 0.2, b=0.012)
    m.box(pl(SKY), 0.07, -0.404, 0.16, 0.19, -0.398, 0.17)
    for i, col in enumerate((RED, GREEN, SKY, MUSTARD)):
        m.box(pl(col), -0.24 + i * 0.034, -0.4, 0.127, -0.212 + i * 0.034, -0.24, 0.255, b=0.003)
    # the set
    m.box(BLACK, -0.22, -0.25, 0.498, 0.22, -0.07, 0.516, b=0.006)
    m.box(BLACK, -0.045, -0.153, 0.512, 0.045, -0.125, 0.6, b=0.004)
    m.box(BLACK, -0.575, -0.165, 0.555, 0.575, -0.12, 1.215, b=0.008)
    m.box(pl("0e131a"), -0.557, -0.169, 0.578, 0.557, -0.163, 1.197)
    m.ball("lamp:ff6a5a", 0.5, -0.1655, 0.566, 0.005, 6, 4)
    m.mark("screen", 0, -0.172, 0.8875)
    # game pad, speaker
    with m.at(-0.72, -0.28, 0.499, rz=12):
        pad = pl(INDIGO)
        m.box(pad, -0.075, -0.035, 0, 0.075, 0.045, 0.036, b=0.016, seg=3)
        for s in (-1, 1):
            m.ball(pad, s * 0.062, -0.04, 0.019, 0.036, 12, 8, 0.52)
            m.cyl(BLACK, s * 0.03, -0.006, 0.033, 0.014, 0.012, seg=10)
        for dx, dy, col in ((0.056, 0.022, RED), (0.07, 0.008, YELLOW), (0.042, 0.008, SKY)):
            m.cyl(pl(col), dx, dy, 0.033, 0.0065, 0.007, seg=8)
        m.box(WHITE, -0.066, 0.01, 0.033, -0.04, 0.019, 0.04)
        m.box(WHITE, -0.0575, 0.0015, 0.033, -0.0485, 0.0275, 0.041)
    m.lathe(pa(CORAL), [(0, 0.499), (0.068, 0.499), (0.078, 0.515), (0.078, 0.665), (0.066, 0.688), (0, 0.69)], 18, cx=0.74, cy=-0.24)
    for z in (0.535, 0.565, 0.595, 0.625):
        ring(m, pa("c85a44"), 0.74, -0.24, z, 0.0775, 0.004, 14, 3)
    for x in (-0.022, 0.022):
        m.cyl(WHITE, 0.74 + x, -0.24, 0.686, 0.01, 0.008, seg=8)
    late(m, lambda g: g.box("glass:283848", -0.557, -0.172, 0.578, 0.557, -0.1705, 1.197))


def plate_up(m, x, y, z, r, rim, motif, ring_col="f7f5ef"):
    """A display plate standing on edge, leaning back on its little foot."""
    m.box(WOODD, x - 0.05, y - 0.03, z, x + 0.05, y + 0.02, z + 0.022)
    with m.at(x, y, z + 0.012, rx=-10):
        m.cyl(pl(ring_col), 0, -0.012, r, r, 0.014, seg=16, axis="y")
        ring(m, pl(rim), 0, -0.012, r, r * 0.86, 0.008, 16, 4, "y")
        flat(m, pl(motif), star(0, r, r * 0.55, r * 0.3, 8), -0.0165, -0.008)
        flat(m, pl(rim), disc(0, r, r * 0.17, 10), -0.02, -0.012)


@model("show_cabinet", ao=0.6)
def show_cabinet(m):
    """A glass-door cabinet 1.2 x 0.4 x 1.9: the good plates, a teapot and cups, folded cloth; cupboards below."""
    depth(m, 0.428, 0.4)
    m.box(WOODD, -0.575, -0.37, 0, 0.575, -0.01, 0.095, b=0.008)
    m.box(WOOD, -0.598, -0.384, 0.09, 0.598, -0.002, 0.75, b=0.006)
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.008, s * 0.57))
        m.box(HONEY, x0, -0.398, 0.125, x1, -0.38, 0.715, b=0.008)
        m.box(WOOD, x0 + 0.08, -0.404, 0.2, x1 - 0.08, -0.392, 0.64, b=0.006)
        m.ball(GOLD, s * 0.045, -0.41, 0.46, 0.019, 10, 6)
    m.box(WOODD, -0.6, -0.4, 0.745, 0.6, 0, 0.778, b=0.008)
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.57, s * 0.597))
        m.box(WOOD, x0, -0.375, 0.776, x1, -0.002, 1.82)
    m.box(CREAM, -0.572, -0.022, 0.776, 0.572, -0.004, 1.82)
    for z in (1.1, 1.46):
        m.box(WOOD, -0.572, -0.355, z, 0.572, -0.018, z + 0.025, b=0.004)
    # the doors' frames
    for x0, x1 in ((-0.597, -0.002), (0.002, 0.597)):
        for a, b in ((x0, x0 + 0.042), (x1 - 0.042, x1)):
            m.box(HONEY, a, -0.398, 0.778, b, -0.374, 1.815, b=0.006)
        for z0, z1 in ((0.779, 0.822), (1.772, 1.814)):
            m.box(HONEY, x0 + 0.04, -0.396, z0, x1 - 0.04, -0.376, z1, b=0.004)
        cx = (x0 + x1) / 2
        tube(m, HONEY, [(x0 + 0.035 + (x1 - x0 - 0.07) * i / 10, -0.386, 1.68 + 0.095 * math.sin(math.pi * i / 10)) for i in range(11)], 0.009, 4)
        m.ball(GOLD, cx + (0.277 if cx < 0 else -0.277), -0.408, 1.3, 0.015, 8, 5)
    m.box(WOODD, -0.6, -0.4, 1.816, 0.6, 0, 1.862, b=0.012)
    m.box(WOOD, -0.575, -0.38, 1.86, 0.575, -0.004, 1.9, b=0.014)
    # top shelf: three plates
    for x, rim, motif in ((-0.36, INDIGO, "4f7fc0"), (0.0, TEAL, MUSTARD), (0.36, CORAL, GREEN)):
        plate_up(m, x, -0.1, 1.484, 0.122 if x == 0 else 0.108, rim, motif)
    # middle: teapot, cups on saucers, a folded cloth
    m.lathe(pl(TEAL), [(0, 1.124), (0.055, 1.124), (0.06, 1.14), (0.1, 1.18), (0.105, 1.215), (0.075, 1.27), (0.045, 1.285), (0, 1.29)], 14, cx=-0.32, cy=-0.19)
    m.lathe(GOLD, [(0, 1.286), (0.04, 1.287), (0.014, 1.3), (0.016, 1.315), (0, 1.322)], 8, cx=-0.32, cy=-0.19)
    ring(m, GOLD, -0.32, -0.19, 1.2, 0.104, 0.004, 14, 3)
    tube(m, pl(TEAL), [(-0.23, -0.19, 1.19), (-0.19, -0.19, 1.225), (-0.165, -0.19, 1.275)], 0.014, 7)
    tube(m, pl(TEAL), [(-0.41, -0.19, 1.25), (-0.465, -0.19, 1.235), (-0.465, -0.19, 1.19), (-0.415, -0.19, 1.165)], 0.012, 6)
    for x, y in ((-0.04, -0.24), (0.11, -0.16)):
        m.lathe(pl("f7f5ef"), [(0, 1.124), (0.04, 1.125), (0.062, 1.136), (0.04, 1.134), (0, 1.133)], 10, cx=x, cy=y)
        cup(m, pl("f7f5ef"), x, y, 1.132, 0.038, 0.066, 10)
        ring(m, GOLD, x, y, 1.19, 0.037, 0.0035, 10, 3)
        ring(m, pl("f7f5ef"), x + 0.043, y, 1.165, 0.017, 0.006, 8, 3, "y")
    for k, col in enumerate((PLUM, "e8c24a", PINK)):
        m.box(pa(col), 0.25 + 0.008 * k, -0.33, 1.124 + k * 0.032, 0.52 - 0.01 * k, -0.08, 1.158 + k * 0.032, b=0.012)
    # bottom: folded cloth
    for x0, cols in ((-0.45, (RED, "f4ecdc", INDIGO)), (0.08, (MUSTARD, GREEN, CORAL, "f4ecdc"))):
        for k, col in enumerate(cols):
            m.box(pa(col), x0 + 0.006 * (k % 2), -0.34, 0.777 + k * 0.042, x0 + 0.36 - 0.008 * k, -0.08, 0.821 + k * 0.042, b=0.015)

    def panes(g):
        for x0, x1 in ((-0.557, -0.042), (0.042, 0.557)):
            g.quad("glass:dfeef2", (x0, -0.386, 0.818), (x1, -0.386, 0.818), (x1, -0.386, 1.776), (x0, -0.386, 1.776))
    late(m, panes)


@model("keep_shelf", ground=False, ao=0.35, wall=True)
def keep_shelf(m):
    """A wall shelf 1.6 x 0.24 x 1.1 of twelve empty cells, 4 x 3; marks k0..k11 in the middle of each cell's floor, row by
    row from the top left."""
    m.box(CREAM, -0.799, -0.012, 0.001, 0.799, 0, 1.099)
    for i in range(5):
        x = -0.8 + i * 0.39375
        m.box(HONEY, x, -0.24, 0.002, x + 0.025, -0.001, 1.098, b=0.005)
    for i in range(4):
        z = i * 1.075 / 3
        m.box(HONEY, -0.798, -0.2375, z, 0.798, -0.011, z + 0.025, b=0.005)
    for row in range(3):
        for col in range(4):
            m.mark(f"k{row * 4 + col}", -0.8 + col * 0.39375 + 0.025 + 0.36875 / 2, -0.125, (2 - row) * 1.075 / 3 + 0.025)


def weed(m, x, y, z, n, h, col, seed, w=0.016):
    """A tuft of water plant."""
    for i in range(n):
        a = i * 2.4 + seed
        hh = h * (0.6 + 0.4 * ((i * 7 + seed) % 5) / 4)
        c, s = math.cos(a), math.sin(a)
        rows = []
        for k in range(5):
            t = k / 4
            r = 0.008 + 0.035 * t + 0.012 * math.sin(t * 5 + i)
            ww = w * (0.45 + 0.55 * math.sin(math.pi * (0.15 + 0.8 * t))) * (1 - 0.8 * t ** 4)
            rows.append([(x + c * r + s * ww, y + s * r - c * ww, z + hh * t), (x + c * r - s * ww, y + s * r + c * ww, z + hh * t)])
        surf(m, "leaf:" + col, rows)


@model("fish_tank", ao=0.4)
def fish_tank(m):
    """A 0.9 x 0.4 tank on its cabinet, 1.25 high in all: gravel, plants, a castle, water; no fish. Marks "water" and
    "lid"."""
    depth(m, 0.425, 0.4)
    m.box(WOODD, -0.43, -0.375, 0, 0.43, -0.015, 0.045)
    m.box(WOOD, -0.45, -0.39, 0.04, 0.45, 0, 0.65, b=0.012)
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.008, s * 0.415))
        m.box(HONEY, x0, -0.402, 0.085, x1, -0.384, 0.6, b=0.008)
        m.box(WOOD, x0 + 0.06, -0.408, 0.15, x1 - 0.06, -0.398, 0.535, b=0.005)
        m.ball(GOLD, s * 0.04, -0.41, 0.4, 0.016, 10, 6)
    m.box(BLACK, -0.448, -0.398, 0.648, 0.448, -0.002, 0.692, b=0.008)
    for x in (-0.434, 0.434):
        for y in (-0.385, -0.015):
            m.box(BLACK, x - 0.009, y - 0.009, 0.69, x + 0.009, y + 0.009, 1.186)
    m.box(pa("5aa6cc"), -0.428, -0.019, 0.69, 0.428, -0.0165, 1.15)
    m.box(pa("c9a676"), -0.43, -0.381, 0.69, 0.43, -0.02, 0.722, b=0.006)
    cols = ("d8b98a", "a98a64", "eadbb8", "b9926a", "8f9a9a")
    for i in range(46):
        x = -0.41 + 0.82 * ((i * 0.6180339) % 1)
        y = -0.365 + 0.33 * ((i * 0.7548777) % 1)
        with m.shade(0 if i % 3 else 50):
            m.ball(pa(cols[i % 5]), x, y, 0.723, 0.016 + 0.009 * ((i * 5) % 3) / 2, 5, 3, 0.65)
    weed(m, -0.31, -0.18, 0.715, 9, 0.33, "4f8f3f", 1, 0.02)
    weed(m, -0.21, -0.09, 0.715, 7, 0.24, "78b04a", 3)
    weed(m, -0.08, -0.07, 0.715, 6, 0.18, "3f8a5a", 5, 0.012)
    weed(m, 0.37, -0.1, 0.715, 7, 0.27, "5fae3e", 2, 0.015)
    weed(m, -0.36, -0.31, 0.715, 5, 0.11, "9ac05a", 4, 0.012)
    stone = pa("c3ae92")
    m.box(stone, 0.11, -0.22, 0.718, 0.29, -0.13, 0.83, b=0.006)
    for x, r, h in ((0.1, 0.042, 0.16), (0.3, 0.042, 0.14), (0.2, 0.033, 0.2)):
        y = -0.175 if x != 0.2 else -0.15
        m.cyl(stone, x, y, 0.718, r, h, seg=10)
        m.lathe(pa(CORAL if x != 0.2 else PLUM), [(0, 0.718 + h), (r * 1.3, 0.718 + h), (0, 0.718 + h + 0.07)], 10, cx=x, cy=y)
        m.box(pa("3a3f44"), x - 0.008, y - r - 0.002, 0.718 + h - 0.05, x + 0.008, y - r + 0.01, 0.718 + h - 0.022)
    flat(m, pa("3a3f44"), [(0.175, 0.72), (0.225, 0.72), (0.225, 0.755)] + arc(0.2, 0.755, 0.025, 20, 160, 5) + [(0.175, 0.755)], -0.224, -0.214)
    for x in (0.135, 0.165, 0.235, 0.265):
        m.box(stone, x - 0.009, -0.219, 0.826, x + 0.009, -0.2, 0.848)
    for x, y, r in ((0.0, -0.27, 0.04), (0.06, -0.3, 0.025), (-0.17, -0.3, 0.03)):
        m.ball(pa("7f8a8c"), x, y, 0.722, r, 8, 5, 0.7)
    for i in (-1, 0, 1):
        tube(m, pa(CORAL), [(-0.01, -0.12, 0.71), (i * 0.03 - 0.01, -0.12, 0.78), (i * 0.055 - 0.01, -0.12, 0.82 + 0.02 * (i == 0))], 0.008, 5)
    for y0, y1 in ((-0.398, -0.378), (-0.022, -0.002)):
        m.box(BLACK, -0.445, y0, 1.152, 0.445, y1, 1.186)
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.427, s * 0.446))
        m.box(BLACK, x0, -0.38, 1.153, x1, -0.02, 1.185)
    m.box(BLACK, -0.45, -0.4, 1.184, 0.45, 0, 1.25, b=0.022)
    m.box("lamp:dff6ff", -0.34, -0.33, 1.176, 0.34, -0.08, 1.188)
    m.mark("water", 0, -0.2, 0.935)
    m.mark("lid", 0, -0.2, 1.25)

    def panes(g):
        g.box("glass:dfeef2", -0.425, -0.391, 1.13, 0.425, -0.387, 1.155)
        for s in (-1, 1):
            x0, x1 = sorted((s * 0.435, s * 0.439))
            g.box("glass:dfeef2", x0, -0.376, 1.13, x1, -0.024, 1.152)
        g.box("glass:8fd0e8", -0.437, -0.389, 0.693, 0.437, -0.0215, 1.128)
    late(m, panes)


# ---------------------------------------------------------------------------------------------- pictures
def framed(m, x, z, w, h, frame, ground, layers, t=0.034):
    """A picture on the wall made of flat pieces: `ground` behind, then `layers`, each a list of (colour, outline) in the
    inner card's own units (-0.5 .. 0.5), every layer 3 mm in front of the one behind."""
    iw, ih = w - 2 * t, h - 2 * t
    for x0, x1, z0, z1, d in ((-w / 2, w / 2, h / 2 - t, h / 2, 0.042), (-w / 2, w / 2, -h / 2, -h / 2 + t, 0.042),
                              (-w / 2, -w / 2 + t, -h / 2 + t - 0.003, h / 2 - t + 0.003, 0.04), (w / 2 - t, w / 2, -h / 2 + t - 0.003, h / 2 - t + 0.003, 0.04)):
        m.box(frame, x + x0, -d, z + z0, x + x1, 0, z + z1, b=0.005)
    m.box(ground, x - iw / 2 - 0.006, -0.019, z - ih / 2 - 0.006, x + iw / 2 + 0.006, -0.001, z + ih / 2 + 0.006)
    for k, layer in enumerate(layers):
        for col, pts in layer:
            flat(m, pa(col), [(x + u * iw, z + v * ih) for u, v in pts], -0.022 - 0.003 * k, -0.014)


def view(seed=0):
    hill = [(-0.5, -0.5), (0.5, -0.5), (0.5, -0.04), (0.28, 0.12), (0.05, -0.1), (-0.2, 0.16), (-0.5, -0.06)]
    near = [(-0.5, -0.5), (0.5, -0.5), (0.5, -0.22), (0.22, -0.3), (-0.06, -0.16), (-0.5, -0.28)]
    house = [(-0.29, -0.3), (-0.11, -0.3), (-0.11, -0.13), (-0.29, -0.13)]
    roof = [(-0.33, -0.13), (-0.07, -0.13), (-0.2, 0.02)]
    sun = disc(0.24 - 0.5 * (seed % 2), 0.27, 0.1, 12, 1.25)
    return [[("8fc07a", hill), ("f7d25a", sun)], [("4f8a4a", near)], [("f7f5ef", house), ("c8473a", roof)]]


def mosque():
    body = [(-0.3, -0.34), (0.3, -0.34), (0.3, -0.08), (0.17, -0.08), (0.19, 0.04), (0.14, 0.14), (0.04, 0.21), (0.0, 0.29),
            (-0.04, 0.21), (-0.14, 0.14), (-0.19, 0.04), (-0.17, -0.08), (-0.3, -0.08)]
    tower = lambda x: [(x - 0.035, -0.34), (x + 0.035, -0.34), (x + 0.035, 0.2), (x + 0.06, 0.2), (x + 0.06, 0.24), (x + 0.025, 0.24), (x, 0.38), (x - 0.025, 0.24), (x - 0.06, 0.24), (x - 0.06, 0.2), (x - 0.035, 0.2)]  # noqa: E731
    ground = [(-0.5, -0.5), (0.5, -0.5), (0.5, -0.34), (-0.5, -0.34)]
    return [[("f7d9a0", disc(0.22, 0.3, 0.09, 12, 1.0))], [("33456f", body), ("33456f", tower(-0.39)), ("33456f", tower(0.39)), ("2b2f55", ground)]]


def family(three=True):
    back, veils, faces, extra = [("8fb06a", [(-0.5, -0.5), (0.5, -0.5), (0.5, -0.36), (-0.5, -0.36)])], [], [], []
    who = ((-0.25, 1.0, INDIGO, "cap"), (0.02, 0.92, PLUM, "veil"), (0.26, 0.62, CORAL, "kid")) if three else ((-0.18, 0.95, TEAL, "veil"), (0.2, 0.66, MUSTARD, "cap"))
    bodies = []
    for x, k, col, kind in who:
        bodies.append((col, [(x - 0.13 * k, -0.36), (x + 0.13 * k, -0.36), (x + 0.075 * k, -0.36 + 0.44 * k), (x - 0.075 * k, -0.36 + 0.44 * k)]))
        hz = -0.36 + 0.55 * k
        if kind == "veil":
            veils.append(("e98fa8", disc(x, hz + 0.01 * k, 0.125 * k, 14, 1.15)))
        faces.append(("d59f76", disc(x, hz, 0.08 * k, 12, 1.2)))
        if kind == "cap":
            extra.append(("2b2f35", [(x - 0.082 * k, hz + 0.055 * k), (x + 0.082 * k, hz + 0.055 * k), (x + 0.07 * k, hz + 0.14 * k), (x - 0.07 * k, hz + 0.14 * k)]))
    return [back, bodies, veils, faces, extra]


def bloom():
    petals = [("f4ecdc", disc(0.2 * math.cos(TAU * i / 6), 0.06 + 0.2 * math.sin(TAU * i / 6), 0.095, 8, 0.9)) for i in range(6)]
    return [[("4f8a4a", [(-0.025, -0.4), (0.025, -0.4), (0.025, -0.02), (-0.025, -0.02)])], petals, [("f2c440", disc(0, 0.06, 0.12, 12, 0.9))]]


@model("frames_home", ground=False, ao=0.15, wall=True)
def frames_home(m):
    """Seven framed pictures on a wall, 1.6 x 1.0: hills, a mosque against the evening, the family, a flower."""
    framed(m, -0.6, 0.69, 0.4, 0.46, GOLD, pa("e8a85a"), mosque())
    framed(m, -0.58, 0.22, 0.4, 0.32, WOOD, pa("9fd0ea"), view(1))
    framed(m, -0.06, 0.74, 0.62, 0.52, HONEY, pa("f4ecdc"), family())
    framed(m, -0.11, 0.2, 0.4, 0.4, pl("f7f5ef"), pa("9fd0ea"), view(0))
    framed(m, 0.56, 0.78, 0.48, 0.36, WOOD, pa("f6c9a0"), view(1))
    framed(m, 0.32, 0.27, 0.34, 0.42, GOLD, pa("cfe6f2"), family(False))
    framed(m, 0.67, 0.38, 0.26, 0.32, HONEY, pa("e8735a"), bloom(), t=0.026)


# ---------------------------------------------------------------------------------------------- fans, curtains, window
@model("fan_motor", ground=False, ao=0.2)
def fan_motor(m):
    """The ceiling fan's canopy, rod and motor; the rod's top at z = 0, the motor's foot at -0.44."""
    c = pl("f1ede2")
    m.lathe(c, [(0, -0.05), (0.035, -0.048), (0.072, -0.02), (0.075, 0)], 18)
    m.cyl(c, 0, 0, -0.31, 0.016, 0.27, seg=10)
    m.lathe(c, [(0, -0.44), (0.095, -0.44), (0.125, -0.415), (0.128, -0.37), (0.1, -0.33), (0.04, -0.3), (0.025, -0.28), (0, -0.28)], 24)
    ring(m, GOLD, 0, 0, -0.39, 0.128, 0.006, 24, 4)


@model("fan_blades", ground=False, ao=0.15)
def fan_blades(m):
    """Its four blades and the lamp under them, 1.3 across; the origin on the axis at the motor's foot."""
    m.lathe(pl("f1ede2"), [(0, -0.03), (0.085, -0.03), (0.1, -0.016), (0.096, 0.002), (0, 0.002)], 24)
    m.lathe("lamp:fff2d0", [(0, -0.082), (0.04, -0.076), (0.068, -0.055), (0.076, -0.028), (0, -0.028)], 20)
    for i in range(4):
        with m.at(rz=i * 90 + 20):
            m.box(STEEL, 0.07, -0.022, -0.016, 0.2, 0.022, -0.006, b=0.003)
            with m.at(0, 0, -0.019, rx=9):
                m.prism("wood:a8703c", [(0.165, -0.048), (0.3, -0.066), (0.6, -0.075)] + arc(0.6, -0.025, 0.05, -90, 0, 4) + arc(0.6, 0.025, 0.05, 0, 90, 4) + [(0.3, 0.066), (0.165, 0.048)], -0.005, 0.005, plane="xy", b=0.003)


@model("stand_fan", ao=0.4)
def stand_fan(m):
    """A standing fan, 1.28 high, its cage facing -Y."""
    teal = pl(TEAL)
    m.lathe(teal, [(0, 0), (0.215, 0), (0.23, 0.015), (0.2, 0.038), (0.06, 0.055), (0.035, 0.085), (0, 0.085)], 24)
    for i in range(3):
        m.box(WHITE, -0.075 + i * 0.055, -0.175, 0.028, -0.035 + i * 0.055, -0.13, 0.055, b=0.006)
    m.cyl(teal, 0, 0, 0.06, 0.028, 0.5, seg=12)
    m.cyl(CHROME, 0, 0, 0.55, 0.017, 0.43, seg=10)
    m.cyl(teal, 0, 0, 0.53, 0.036, 0.09, seg=12, b=0.01)
    m.box(teal, -0.04, -0.015, 0.95, 0.04, 0.075, 1.04, b=0.02)
    m.lathe(teal, [(0, 1.01), (0.05, 1.015), (0.085, 1.06)], 4)
    with m.at(0, 0.0, 1.06, rx=-90):
        m.lathe(teal, [(0.055, -0.0), (0.09, 0.025), (0.09, 0.1), (0.065, 0.135), (0, 0.145)], 20)
        m.cyl(STEEL, 0, 0, -0.07, 0.009, 0.08, seg=8)
        m.lathe(pl("f7f5ef"), [(0, -0.085), (0.038, -0.078), (0.046, -0.05), (0.03, -0.035), (0, -0.035)], 16)
    for k in range(3):
        a0 = k * TAU / 3 + 0.5
        for sgn in (1, -1):
            outline = [(0.035 * math.cos(a0), 1.06 + 0.035 * math.sin(a0))]
            outline += [(r * math.cos(a0 + d), 1.06 + r * math.sin(a0 + d)) for r, d in ((0.14, -0.05), (0.176, 0.3), (0.172, 0.75), (0.13, 1.05))]
            outline += [(0.035 * math.cos(a0 + 1.0), 1.06 + 0.035 * math.sin(a0 + 1.0))]
        flat(m, pl(SKY), outline, -0.063, -0.055)
    for y, r, wire in ((-0.12, 0.13, 0.0035), (-0.105, 0.195, 0.004), (-0.064, 0.22, 0.008), (-0.02, 0.195, 0.004), (-0.005, 0.12, 0.0035)):
        ring(m, CHROME, 0, y, 1.06, r, wire, 20, 3 if wire < 0.006 else 5, "y")
    for i in range(14):
        a = TAU * i / 14
        c, s = math.cos(a), math.sin(a)
        for prof in (((0.05, -0.126), (0.13, -0.12), (0.195, -0.105), (0.22, -0.064)), ((0.22, -0.064), (0.195, -0.02), (0.12, -0.005), (0.075, 0.02))):
            tube(m, CHROME, [(r * c, y, 1.06 + r * s) for r, y in prof], 0.0032, 3, caps=False, up=(0, 1, 0))
    with m.at(0, -0.128, 1.06, rx=-90):
        m.lathe(teal, [(0, -0.012), (0.04, -0.009), (0.056, 0.0), (0.05, 0.012), (0, 0.012)], 20)


@model("curtain_living", ground=False, ao=0.2)
def curtain_living(m):
    """A sheer white curtain with gathered side drapes on a rail, for a window 3.2 wide and 2.2 high; z = 0 is the floor."""
    m.cyl(GOLD, -1.74, -0.105, 2.245, 0.015, 3.48, seg=10, axis="x")
    for s in (-1, 1):
        m.ball(GOLD, s * 1.765, -0.105, 2.245, 0.034, 12, 8)
    for x in (-1.69, 0.0, 1.69):
        m.box(GOLD, x - 0.012, -0.115, 2.225, x + 0.012, 0, 2.245)
        m.box(GOLD, x - 0.025, -0.012, 2.19, x + 0.025, 0, 2.27, b=0.004)
    for s in (-1, 1):  # the drapes, caught back half way down
        levels = ((0.02, 0.27, 0.0), (0.45, 0.25, 0.01), (0.82, 0.18, 0.04), (1.0, 0.13, 0.065), (1.18, 0.19, 0.04), (1.6, 0.255, 0.01), (2.23, 0.275, 0.0))
        cols, per = 6, 6
        for f in range(cols):
            rows = []
            for z, half, pull in levels:
                cx = s * (1.45 + pull)
                rows.append([(cx - half + 2 * half * (f * per + i) / (cols * per), -0.108 - 0.034 * math.sin(math.pi * i / per) * (0.6 + 0.4 * half / 0.275) + 0.008 * math.sin(math.pi * i / per * 2), z) for i in range(per + 1)])
            surf(m, "paint:@drape=e8735a" if f % 2 else "paint:@drape2=e0a33a", rows, both=False)
        x = s * 1.515
        tube(m, "paint:@tie=2f6f6b", [(x - 0.15, -0.085, 1.0), (x - 0.12, -0.14, 0.99), (x, -0.165, 0.975), (x + 0.12, -0.14, 0.99), (x + 0.15, -0.085, 1.0)], prof=[(-0.006, -0.035), (0.006, -0.035), (0.006, 0.035), (-0.006, 0.035)])
        m.ball(GOLD, x, -0.172, 0.975, 0.022, 10, 6)
        tube(m, GOLD, [(x, -0.172, 0.97), (x, -0.165, 0.86)], 0.005, 4)
        m.lathe(GOLD, [(0, 0.78), (0.026, 0.8), (0.012, 0.86), (0, 0.87)], 8, cx=x, cy=-0.165)
        for i in range(6):
            ring(m, GOLD, s * (1.21 + i * 0.1), -0.105, 2.243, 0.02, 0.0045, 8, 3, "x")

    def sheer(g):
        n = 96
        top = [(-1.6 + 3.2 * i / n, -0.066 - 0.016 * math.sin(i * math.pi / 4), 2.228) for i in range(n + 1)]
        rows = [[(x, y - (0.004 if z < 1 else 0), z) for x, y, _ in top] for z in (0.035, 1.1)] + [top]
        surf(g, "glass:ffffff", rows, both=False)
    late(m, sheer)


@model("win_grille", ground=False, ao=0.25)
def win_grille(m):
    """A window 1.6 x 1.35: aluminium frame, two sashes, a painted grille of diamonds; the origin at the middle of its
    foot."""
    al, paint = "metal:d6dade", pl("f4f2ea")
    m.box(al, -0.8, -0.095, 0, 0.8, 0, 0.04, b=0.008)
    for x0, x1 in ((-0.8, -0.752), (0.752, 0.8)):
        m.box(al, x0, -0.052, 0.038, x1, 0, 1.31, b=0.004)
    m.box(al, -0.8, -0.054, 1.308, 0.8, 0, 1.35, b=0.004)
    m.box(al, -0.026, -0.036, 0.038, 0.026, 0, 1.31, b=0.003)
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.026, s * 0.752))
        for z0, z1 in ((0.039, 0.068), (1.28, 1.309)):
            m.box(al, x0, -0.033, z0, x1, -0.004, z1)
    m.box(pa("bcdcee"), -0.755, -0.007, 0.038, 0.755, -0.001, 1.312)
    for cx, cz, r in ((-0.5, 1.08, 0.1), (-0.39, 1.1, 0.075), (-0.6, 1.06, 0.065), (0.38, 0.86, 0.085), (0.48, 0.88, 0.06)):
        flat(m, pa("f4fbff"), disc(cx, cz, r, 12, 0.6), -0.009 - 0.0008 * r * 10, -0.004)
    for x0, z0, w, h in ((-0.73, 0.06, 0.24, 0.34), (-0.47, 0.06, 0.18, 0.22), (0.45, 0.06, 0.28, 0.27)):
        m.box(pa("d9d6cd"), x0, -0.012, z0, x0 + w, -0.004, z0 + h)
        for i in range(int(h / 0.06)):
            m.box(pa("8fb0c8"), x0 + 0.02, -0.0145, z0 + 0.02 + i * 0.06, x0 + w - 0.02, -0.01, z0 + 0.045 + i * 0.06)
    # the grille
    for z in (0.085, 0.33, 1.02, 1.265):
        m.box(paint, -0.768, -0.071, z - 0.009, 0.768, -0.058, z + 0.009, b=0.003)
    for i in range(9):
        x = -0.756 + i * 0.189
        m.box(paint, x - 0.007, -0.074, 0.075, x + 0.007, -0.062, 1.275, b=0.003)
    for x in (-0.756 + 0.189 * k for k in (1, 3, 5, 7)):
        for w, h, d in ((0.19, 0.345, 0.0), (0.105, 0.19, 0.0015)):
            out = [(x, 0.675 - h), (x + w, 0.675), (x, 0.675 + h), (x - w, 0.675)]
            tube(m, paint, [(u, -0.076 - d, v) for u, v in out], 0.0085, 4, closed=True, up=(0, 1, 0))
        flat(m, paint, disc(x, 0.675, 0.028, 8), -0.083, -0.07)
    for x in (-0.758, 0.758):
        for z in (0.085, 0.675, 1.265):
            m.box(paint, x - 0.012, -0.064, z - 0.012, x + 0.012, -0.045, z + 0.012)
    m.box(paint, -0.766, -0.069, 0.668, -0.7, -0.06, 0.682)
    m.box(paint, 0.7, -0.069, 0.668, 0.766, -0.06, 0.682)

    def panes(g):
        for x0, x1 in ((-0.752, -0.026), (0.026, 0.752)):
            g.box("glass:cfe6f2", x0, -0.022, 0.066, x1, -0.019, 1.282)
    late(m, panes)


# ---------------------------------------------------------------------------------------------- corners of the living room
def reel(m, x, y, z, col):
    m.cyl(HONEY, x, y, z, 0.027, 0.008, seg=10)
    m.cyl(pa(col), x, y, z + 0.007, 0.022, 0.048, seg=10)
    m.cyl(HONEY, x, y, z + 0.054, 0.027, 0.009, seg=10)


@model("sewing_table", ao=0.4)
def sewing_table(m):
    """A sewing table 0.9 x 0.5 x 0.75: the machine, cloth over the edge, cotton reels."""
    for x in (-0.405, 0.405):
        for y in (-0.45, -0.055):
            m.lathe(WOODD, [(0.018, 0), (0.028, 0.72)], 8, cx=x, cy=y)
    m.box(HONEY, -0.45, -0.5, 0.718, 0.45, 0, 0.75, b=0.012)
    m.box(WOOD, -0.4, -0.46, 0.615, 0.4, -0.04, 0.72, b=0.004)
    m.box(HONEY, -0.02, -0.475, 0.63, 0.3, -0.455, 0.705, b=0.005)
    m.ball(GOLD, 0.14, -0.482, 0.668, 0.015, 8, 5)
    w = pl("f4f1e8")
    m.box(w, -0.24, -0.3, 0.749, 0.17, -0.13, 0.8, b=0.014)
    m.box(w, 0.07, -0.275, 0.795, 0.165, -0.155, 1.0, b=0.028, seg=2)
    m.box(w, -0.23, -0.27, 0.925, 0.12, -0.16, 1.02, b=0.032, seg=2)
    m.box(w, -0.245, -0.27, 0.85, -0.17, -0.16, 0.945, b=0.022)
    m.cyl(CHROME, -0.207, -0.215, 0.805, 0.005, 0.05, seg=6)
    m.box(CHROME, -0.23, -0.235, 0.8, -0.185, -0.205, 0.808)
    m.box(CHROME, -0.245, -0.25, 0.799, -0.15, -0.18, 0.803)
    m.cyl(STEEL, 0.162, -0.215, 0.935, 0.062, 0.032, seg=20, b=0.008, axis="x")
    m.cyl(CHROME, 0.19, -0.215, 0.935, 0.02, 0.016, seg=12, axis="x")
    m.ball(pl(TEAL), 0.115, -0.278, 0.9, 0.018, 10, 6)
    for i, x in enumerate((-0.13, -0.07, -0.01)):
        m.box(pl((TEAL, CORAL, MUSTARD)[i]), x, -0.276, 0.955, x + 0.035, -0.268, 0.975)
    m.cyl(STEEL, 0.02, -0.215, 1.015, 0.005, 0.085, seg=5)
    reel(m, 0.02, -0.215, 1.022, RED)
    tube(m, pa(RED), [(0.0, -0.22, 1.05), (-0.12, -0.245, 1.025), (-0.215, -0.272, 0.93), (-0.208, -0.22, 0.85)], 0.0022, 3)
    cloth = [(-0.13, 0.749), (-0.502, 0.749), (-0.502, 0.56), (-0.512, 0.52), (-0.524, 0.56), (-0.518, 0.762), (-0.5, 0.766), (-0.13, 0.762)]
    m.prism(pa(PINK), [(y, z) for y, z in cloth], -0.42, -0.1, plane="yz")
    for i in range(3):
        x = -0.38 + i * 0.1
        for j in range(3):
            flat(m, pa("fbe3ea"), disc(x + 0.045 * (j % 2), 0.59 + j * 0.055, 0.016, 8), -0.528 + 0.0015 * j, -0.515)
    m.box(pa(SKY), -0.42, -0.14, 0.749, -0.27, -0.02, 0.79, b=0.012)
    m.box(pa("f4ecdc"), -0.41, -0.135, 0.786, -0.28, -0.025, 0.815, b=0.01)
    for x, y, col in ((0.27, -0.37, INDIGO), (0.345, -0.31, YELLOW), (0.285, -0.2, GREEN), (0.39, -0.41, RED), (0.365, -0.17, PLUM)):
        reel(m, x, y, 0.749, col)
    m.ball(pa(RED), 0.24, -0.09, 0.765, 0.045, 12, 8, 0.65)
    for i in range(5):
        a = i * 1.3
        px, py = 0.24 + 0.022 * math.cos(a), -0.09 + 0.022 * math.sin(a)
        m.cyl(STEEL, px, py, 0.778, 0.0025, 0.03, seg=4)
        m.ball(pl(BRIGHT[i]), px, py, 0.81, 0.006, 6, 4)


@model("prayer_corner", ao=0.45)
def prayer_corner(m):
    """A low shelf against the wall: a closed book on its folding wooden stand, prayer beads, two rolled mats and folded
    white prayer clothes."""
    for x in (-0.432, 0.432):
        m.box(WOOD, x - 0.018, -0.338, 0, x + 0.018, -0.002, 0.41, b=0.005)
    m.box(WOOD, -0.45, -0.34, 0.06, 0.45, 0, 0.1, b=0.006)
    m.box(HONEY, -0.45, -0.34, 0.405, 0.45, 0, 0.45, b=0.014)
    m.box(WOODD, -0.42, -0.014, 0.098, 0.42, -0.003, 0.41)
    for x, col, stripe in ((-0.3, GREEN, "e8d9a8"), (-0.14, INDIGO, "c9ccd0")):
        m.cyl(pa(col), x, -0.31, 0.172, 0.074, 0.28, seg=14, axis="y")
        for y in (-0.285, -0.075):
            m.cyl(pa(stripe), x, y, 0.172, 0.077, 0.022, seg=14, axis="y")
        for r in (0.05, 0.025):
            ring(m, pa(stripe), x, -0.31, 0.172, r, 0.004, 12, 3, "y")
        ring(m, pa("f4ecdc"), x, -0.18, 0.172, 0.0755, 0.006, 14, 3, "y")
    for i, (z0, z1, inset) in enumerate(((0.099, 0.165, 0.0), (0.162, 0.215, 0.012), (0.212, 0.255, 0.03))):
        m.box(pa("fbfaf6" if i != 1 else "f1eee6"), 0.04 + inset, -0.31 + inset, z0, 0.38 - inset, -0.03 - inset, z1, b=0.02)
    for i in range(9):
        m.ball(pa("e4dccb"), 0.085 + i * 0.031, -0.279, 0.251, 0.01, 6, 4)
    bar = [(-0.135, 0.449), (-0.098, 0.449), (0.14, 0.612), (0.125, 0.628), (0.103, 0.628)]
    for y0, y1, s in ((-0.29, -0.25, 1), (-0.245, -0.205, -1), (-0.2, -0.16, 1), (-0.155, -0.115, -1), (-0.11, -0.07, 1)):
        m.prism(WOODD, [(s * x, z) for x, z in bar], y0, y1, plane="xz", b=0.003)
    for s in (-1, 1):
        m.ball(GOLD, 0, -0.291 if s < 0 else -0.069, 0.531, 0.012, 8, 5)
    m.box("wood:1f6a4a", -0.15, -0.3, 0.624, 0.15, -0.065, 0.638, b=0.004)
    m.box(pa("f1e7c8"), -0.14, -0.292, 0.637, 0.14, -0.07, 0.668)
    m.box("wood:1f6a4a", -0.15, -0.3, 0.667, 0.15, -0.065, 0.682, b=0.004)
    m.box("wood:1f6a4a", -0.152, -0.3, 0.63, -0.138, -0.066, 0.676, b=0.003)
    for x0, x1, y0, y1 in ((-0.115, 0.125, -0.276, -0.266), (-0.115, 0.125, -0.098, -0.088), (-0.115, -0.105, -0.268, -0.096), (0.115, 0.125, -0.268, -0.096)):
        m.box(GOLD, x0, y0, 0.68, x1, y1, 0.685)
    m.prism(GOLD, [(0.005, -0.215), (0.038, -0.182), (0.005, -0.149), (-0.028, -0.182)], 0.68, 0.686, plane="xy")
    for i in range(18):
        a = TAU * i / 18
        m.ball(pl("7a5a3a"), 0.3 + 0.065 * math.cos(a), -0.2 + 0.05 * math.sin(a), 0.459, 0.012, 5, 3)
    tube(m, pa(GREEN), [(0.3, -0.25, 0.459), (0.3, -0.29, 0.455), (0.315, -0.315, 0.452)], 0.006, 4)
    cup(m, pl("f7f5ef"), -0.31, -0.17, 0.449, 0.055, 0.075)
    for i, (dx, dy) in enumerate(((0, 0), (0.03, 0.01), (-0.025, 0.015), (0.005, -0.025))):
        tube(m, pa("4f7f4a"), [(-0.31, -0.17, 0.47), (-0.31 + dx * 1.4, -0.17 + dy * 1.4, 0.575 + 0.012 * i)], 0.004, 3)
        m.ball(pa("f7f2e4" if i % 2 else PINK), -0.31 + dx * 1.4, -0.17 + dy * 1.4, 0.585 + 0.012 * i, 0.021, 8, 5, 0.8)


def carriage(m, x, y, col, engine=False):
    """One wagon of a wooden train, on four wheels."""
    m.box(WOOD, x - 0.072, y - 0.045, 0.028, x + 0.072, y + 0.045, 0.052, b=0.006)
    for dx in (-0.045, 0.045):
        for s in (-1, 1):
            m.cyl(WOODD, x + dx, y + s * 0.045 - 0.012, 0.028, 0.028, 0.024, seg=10, axis="y")
            m.cyl(GOLD, x + dx, y + s * 0.06 - 0.003, 0.028, 0.008, 0.006, seg=6, axis="y")
    if engine:
        m.cyl(pl(col), x - 0.065, y, 0.09, 0.04, 0.085, seg=14, b=0.006, axis="x")
        m.box(pl(col), x + 0.012, y - 0.042, 0.05, x + 0.07, y + 0.042, 0.148, b=0.008)
        m.box(pl(YELLOW), x + 0.004, y - 0.048, 0.146, x + 0.078, y + 0.048, 0.162, b=0.005)
        m.box(pl("bfe3f2"), x + 0.026, y - 0.045, 0.098, x + 0.056, y - 0.04, 0.128)
        m.cyl(BLACK, x - 0.045, y, 0.125, 0.013, 0.035, 0.019, seg=10)
        m.ball(GOLD, x - 0.008, y, 0.128, 0.014, 8, 5)
    else:
        m.box(pl(col), x - 0.066, y - 0.042, 0.05, x + 0.066, y + 0.042, 0.098, b=0.008)
        for i in range(3):
            if col == GREEN:
                m.cyl(pl((RED, YELLOW, SKY)[i]), x - 0.035 + i * 0.035, y, 0.095, 0.017, 0.045, seg=10)
            else:
                m.box(pl((GREEN, CORAL, YELLOW)[i]), x - 0.055 + i * 0.038, y - 0.025, 0.096, x - 0.022 + i * 0.038, y + 0.025, 0.128, b=0.004)
    tube(m, STEEL, [(x + 0.07, y, 0.042), (x + 0.1, y, 0.042)], 0.006, 4)


@model("toy_box", ao=0.45)
def toy_box(m):
    """An open box of toys, 0.6 x 0.4."""
    blue = pa(SKY)
    m.box(blue, -0.3, -0.4, 0.0, 0.3, -0.375, 0.32, b=0.009)
    m.box(blue, -0.3, -0.025, 0.0, 0.3, 0, 0.32, b=0.009)
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.275, s * 0.298))
        m.box(blue, x0, -0.377, 0.002, x1, -0.023, 0.318, b=0.007)
    m.box(HONEY, -0.28, -0.38, 0.02, 0.28, -0.02, 0.05)
    flat(m, pa(YELLOW), star(0.0, 0.17, 0.085, 0.038), -0.408, -0.395)
    for x, col in ((-0.19, CORAL), (0.19, "f4ecdc")):
        flat(m, pa(col), disc(x, 0.13, 0.042, 12), -0.406, -0.395)
    for i in (0, 1, 2, 3, 6, 7, 10, 11):
        x, y = -0.2 + (i % 4) * 0.135, -0.31 + (i // 4) * 0.12
        with m.at(x, y, 0.048 + 0.095 / 2, rz=i * 23):
            m.cbox(pa(BRIGHT[i % 10]), 0, 0, 0, 0.095, 0.095, 0.095, b=0.01)
    for i, (x, y, z, r) in enumerate(((0.08, -0.2, 0.19, 30), (0.17, -0.12, 0.2, -20), (0.19, -0.27, 0.185, 12), (0.14, -0.2, 0.27, 40), (-0.02, -0.11, 0.19, 8))):
        with m.at(x, y, z, rz=r, rx=i * 7 - 12):
            m.cbox(pa((YELLOW, GREEN, CORAL, RED, PLUM)[i]), 0, 0, 0, 0.09, 0.09, 0.09, b=0.01)
    patchy(m, -0.14, -0.21, 0.27, 0.12, 14, 10, (pl(RED), pl("f7f5ef")), lambda d: 1 if abs(d[2]) < 0.2 else 0)
    brown = pa("c08a52")
    m.ball(brown, 0.06, -0.085, 0.3, 0.07, 10, 7)
    for s in (-1, 1):
        m.ball(brown, 0.06 + s * 0.055, -0.08, 0.365, 0.028, 8, 5)
        m.ball(BLACK, 0.06 + s * 0.026, -0.15, 0.315, 0.008, 6, 4)
    m.ball(pa("f1dcb4"), 0.06, -0.145, 0.28, 0.028, 8, 5)
    m.ball(BLACK, 0.06, -0.171, 0.29, 0.008, 6, 4)
    m.cyl(brown, 0.06, -0.085, 0.14, 0.05, 0.16, seg=8)


@model("toy_train", ao=0.4)
def toy_train(m):
    """The wooden train that runs round the play rug: its engine looks to -X, three wagons 0.18 apart."""
    carriage(m, -0.18, 0, RED, True)
    carriage(m, 0.0, 0, GREEN)
    carriage(m, 0.18, 0, INDIGO)


@model("pet_fish", ground=False, ao=0.1, ao_gain=0.5)
def pet_fish(m):
    """A goldfish 0.1 long that looks to +X, its middle at the origin. Recolour "fish"."""
    col, pale = "plastic:@fish=f2803a", "plastic:fbe6c8"
    def two(*pts):
        for tri in (pts, pts[::-1]):
            bm = bmesh.new()
            bm.faces.new([bm.verts.new(p) for p in tri])
            bm.normal_update()
            m.add(bm, col, recalc=False)

    def ring_(x, w, h, dz=0.0):
        return [(x, w * math.cos(a), dz + h * math.sin(a)) for a in (i * math.pi / 5 for i in range(10))]
    body = [(0.052, 0.002, 0.003), (0.046, 0.009, 0.011), (0.03, 0.0145, 0.02), (0.01, 0.0155, 0.024), (-0.012, 0.011, 0.018), (-0.028, 0.005, 0.009)]
    m.loft(col, [ring_(*r) for r in body])
    m.loft(pale, [ring_(x, w + 0.0006, h + 0.0006) for x, w, h in ((0.026, 0.0148, 0.0208), (0.018, 0.0152, 0.0224))])
    for s in (-1, 1):
        two((-0.026, 0, 0), (-0.056, 0.004, s * 0.026), (-0.046, 0, s * 0.004))
        two((0.016, s * 0.014, -0.006), (-0.004, s * 0.026, -0.016), (0.0, s * 0.014, -0.004))
        m.ball(BLACK, 0.038, s * 0.0115, 0.005, 0.0032, 6, 4)
    two((0.018, 0, 0.022), (-0.004, 0, 0.038), (-0.014, 0, 0.016))


# ---------------------------------------------------------------------------------------------- plants
def leaf(m, mat, ln, w, cup_=0.22, droop=0.25, notch=False, rib=None):
    """A broad leaf from the origin along +Y, lying flat, folded up a little, its tip hanging."""
    ts = [0.0, 0.07, 0.17, 0.3, 0.36, 0.42, 0.5, 0.56, 0.62, 0.72, 0.8, 0.9, 1.0]
    wd = [0.12, 0.7, 0.95, 1.0, 0.99, 0.96, 0.9, 0.84, 0.76, 0.6, 0.46, 0.25, 0.0]
    if ln < 0.1:  # a small leaf needs few points
        ts, wd = [0.0, 0.2, 0.55, 0.82, 1.0], [0.15, 0.9, 0.92, 0.55, 0.0]
    mid = [(0, t * ln, -droop * ln * t * t) for t in ts]
    for s in (-1, 1):
        edge = []
        for i, t in enumerate(ts):
            k = wd[i] * (0.42 if notch and i in (4, 7) else 1.0)
            back = -0.12 * ln if i == 1 else 0.0
            edge.append((s * w * k, t * ln + back + (0.05 * ln if notch and i in (4, 7) else 0), mid[i][2] + cup_ * w * k))
        surf(m, mat, [mid, edge] if s > 0 else [edge, mid])
    if rib:
        tube(m, rib, [(x, y, z + 0.002) for x, y, z in mid[:-2]], 0.0035, 3, caps=False)


@model("plant_monstera", ao=0.45)
def plant_monstera(m):
    """A monstera in a terracotta pot, about 1.2 high: split leaves on arching stems."""
    pot_(m, pl(TERRA), 0, 0, 0, 0.19, 0.34)
    ring(m, pa("f4ecdc"), 0, 0, 0.21, 0.174, 0.007, 24, 4)
    stems = ((-20, 0.2, 0.98, 0.3, 30), (55, 0.27, 0.72, 0.28, 12), (130, 0.17, 1.02, 0.27, 38), (195, 0.3, 0.68, 0.29, 10),
             (262, 0.24, 0.86, 0.31, 22), (320, 0.3, 0.55, 0.26, 4), (95, 0.09, 1.12, 0.22, 55), (232, 0.12, 0.56, 0.2, 14))
    for i, (a, r, z, size, lift) in enumerate(stems):
        t = math.radians(a)
        c, s = math.cos(t), math.sin(t)
        tube(m, "leaf:5a8a3a", [(0.04 * c, 0.04 * s, 0.29), (r * 0.35 * c, r * 0.35 * s, 0.29 + (z - 0.29) * 0.65), (r * c, r * s, z)], 0.0085, 5)
        with m.at(r * c, r * s, z, rz=a - 90, rx=lift - 18):
            leaf(m, ("leaf:4f8f3a", "leaf:6aa84a", "leaf:3f7a32")[i % 3], size, size * 0.52, notch=True, rib="leaf:a8cc6a", droop=0.28)


@model("plant_snake", ao=0.45)
def plant_snake(m):
    """A snake plant in a white pot, about 1.1 high: stiff blades with yellow edges."""
    pot_(m, pl("f4f1e8"), 0, 0, 0, 0.14, 0.3)
    ring(m, pl(TEAL), 0, 0, 0.14, 0.119, 0.008, 24, 4)
    for i in range(13):
        a = i * 2.39996
        r = 0.02 + 0.075 * ((i % 13) / 13) ** 0.5
        h = 0.8 - 0.42 * (i / 13) + 0.06 * ((i * 5) % 3 - 1)
        x, y = r * math.cos(a), r * math.sin(a)
        face = a + 1.3 + 0.5 * (i % 3)
        lean = 0.09 + 0.2 * (r / 0.1)
        rows = []
        for k in range(7):
            t = k / 6
            w = 0.036 * (0.62 + 0.55 * math.sin(math.pi * min(1, t * 1.15))) * (1 - t ** 3) + 0.0012
            tw = face + 0.7 * t
            cx, cy = x + math.cos(a) * lean * h * t * t * 1.0, y + math.sin(a) * lean * h * t * t * 1.0
            ux, uy = math.cos(tw), math.sin(tw)
            nx, ny = -uy, ux
            rows.append([(cx + ux * w * u + nx * w * 0.35 * (abs(u) - 0.5), cy + uy * w * u + ny * w * 0.35 * (abs(u) - 0.5), 0.262 + h * t) for u in (-1, -0.7, 0, 0.7, 1)])
        surf(m, "leaf:d8cc58", [p[:2] for p in rows])
        surf(m, "leaf:d8cc58", [p[3:] for p in rows])
        surf(m, ("leaf:4a7f3a", "leaf:628f3f", "leaf:39702f")[i % 3], [p[1:4] for p in rows])


@model("plant_hang", ground=False, ao=0.35)
def plant_hang(m):
    """A trailing plant in a hanging pot; its hook at z = 0, the longest trail to -1.0."""
    ring(m, STEEL, 0, 0, -0.022, 0.018, 0.0045, 14, 5, "x")
    m.cyl(STEEL, 0, 0, -0.008, 0.028, 0.008, seg=10)
    for i in range(3):
        a = TAU * i / 3 + 0.5
        tube(m, pa("e8ddc4"), [(0, 0, -0.038), (0.128 * math.cos(a), 0.128 * math.sin(a), -0.455), (0.108 * math.cos(a), 0.108 * math.sin(a), -0.56), (0, 0, -0.63)], 0.0048, 4)
    m.ball(pa("e8ddc4"), 0, 0, -0.04, 0.012, 8, 5)
    pot_(m, pl("f4ecdc"), 0, 0, -0.62, 0.118, 0.17, seg=14)
    ring(m, pl(TEAL), 0, 0, -0.54, 0.109, 0.007, 14, 4)
    m.ball(pa("e8ddc4"), 0, 0, -0.64, 0.02, 8, 5)
    m.lathe(pa("e8ddc4"), [(0, -0.72), (0.022, -0.7), (0.008, -0.64)], 8)
    greens = ("leaf:5fae3e", "leaf:4c9636", "leaf:86c052")
    for i in range(14):
        a = i * 2.39996
        r = 0.02 + 0.06 * (i % 3) / 2
        with m.at(r * math.cos(a), r * math.sin(a), -0.465 + 0.03 * ((i * 7) % 4) / 3, rz=math.degrees(a) - 90, rx=8 + 12 * (i % 3)):
            leaf(m, greens[i % 3], 0.085, 0.038, 0.3, 0.5)
    for k, (a, ln) in enumerate(((200, 0.46), (250, 0.27), (300, 0.53), (345, 0.34), (150, 0.3), (60, 0.24))):
        t = math.radians(a)
        c, s = math.cos(t), math.sin(t)
        pts = [(0.07 * c, 0.07 * s, -0.462), (0.135 * c, 0.135 * s, -0.438), (0.155 * c, 0.155 * s, -0.5)]
        n = int(ln / 0.065)
        for i in range(1, n + 1):
            pts.append(((0.158 + 0.018 * math.sin(i * 1.7 + k)) * c - 0.015 * s * math.sin(i * 2.1), (0.158 + 0.018 * math.sin(i * 1.7 + k)) * s + 0.015 * c * math.sin(i * 2.1), -0.5 - i * ln / n))
        tube(m, "leaf:6a8a3a", pts, 0.0035, 3)
        for i, p in enumerate(pts[1:]):
            with m.at(*p, rz=a - 90 + (55 if i % 2 else -55), rx=-22):
                leaf(m, greens[(i + k) % 3], 0.066, 0.03, 0.3, 0.3)


# ---------------------------------------------------------------------------------------------- on the walls
@model("wall_clock", ground=False, ao=0.15)
def wall_clock(m):
    """A round clock 0.38 across."""
    m.cyl(WOOD, 0, -0.032, 0.19, 0.17, 0.032, seg=32, axis="y")
    ring(m, WOOD, 0, -0.036, 0.19, 0.171, 0.019, 24, 6, "y")
    m.cyl(pa("fbfaf4"), 0, -0.038, 0.19, 0.155, 0.01, seg=32, axis="y")
    for i in range(12):
        a = TAU * i / 12
        x, z = 0.127 * math.sin(a), 0.19 + 0.127 * math.cos(a)
        flat(m, pa(INDIGO if i % 3 else CORAL), disc(x, z, 0.008 if i % 3 else 0.015, 8), -0.0415, -0.036)
    for ang, ln, w, y, col in ((-58, 0.082, 0.009, -0.0445, "2b2f35"), (62, 0.12, 0.0065, -0.048, "2b2f35"), (180, 0.11, 0.0025, -0.0515, RED)):
        a = math.radians(ang)
        d, n = (math.sin(a), math.cos(a)), (math.cos(a), -math.sin(a))
        pts = [(d[0] * t + n[0] * s, 0.19 + d[1] * t + n[1] * s) for t, s in ((-0.02, -w), (ln, -w * 0.5), (ln, w * 0.5), (-0.02, w))]
        flat(m, pa(col), pts, y, y + 0.003 + 0.004)
    m.cyl(GOLD, 0, -0.056, 0.19, 0.012, 0.02, seg=12, axis="y")
    ring(m, GOLD, 0, -0.045, 0.19, 0.154, 0.0045, 24, 3, "y")


@model("ac_unit", ground=False, ao=0.25)
def ac_unit(m):
    """A split air-conditioner's indoor unit, 0.86 x 0.22 x 0.29."""
    m.box(WHITE, -0.43, -0.212, 0, 0.43, 0, 0.29, b=0.055, seg=4)
    m.box(pl("eef0ee"), -0.39, -0.22, 0.1, 0.39, -0.205, 0.232, b=0.006)
    m.box(pl("3a4046"), -0.37, -0.215, 0.05, 0.37, -0.19, 0.088, b=0.004)
    with m.at(0, -0.216, 0.052, rx=-28):
        m.box(WHITE, -0.375, -0.006, -0.022, 0.375, 0.005, 0.016, b=0.004)
    for i in range(14):
        x = -0.338 + i * 0.052
        m.box(pl("b9bfc4"), x, -0.15, 0.284, x + 0.028, -0.05, 0.293)
    m.box("lamp:7fe08a", 0.29, -0.2225, 0.118, 0.32, -0.216, 0.128)
    m.box("lamp:8ad0ff", 0.335, -0.2225, 0.118, 0.35, -0.216, 0.128)
    for k, col in enumerate((SKY, PINK)):
        tube(m, pa(col), [(-0.27 + k * 0.05, -0.214, 0.06), (-0.27 + k * 0.05, -0.232, 0.035), (-0.265 + k * 0.055, -0.232, 0.003)], prof=[(-0.008, -0.0015), (0.008, -0.0015), (0.008, 0.0015), (-0.008, 0.0015)])


def circle(r, n=32):
    return [(r * math.cos(TAU * i / n), r * math.sin(TAU * i / n)) for i in range(n)]


def petal(cx, cy, a, ln, w, n=10):
    """A leaf shape lying from (cx, cy) towards angle a."""
    c, s = math.cos(a), math.sin(a)
    pts = [(ln * (0.5 - 0.5 * math.cos(TAU * i / n)), w * math.sin(TAU * i / n)) for i in range(n)]
    return [(cx + c * u - s * v, cy + s * u + c * v) for u, v in pts]


@model("rug_round", ao=0.05)
def rug_round(m):
    """A round rug 1.6 across, 1.5 cm: rings and a flower."""
    def band(col, r0, r1, z0=0.008, z1=0.012):
        m.prism(pa(col), circle(r1, 36), z0, z1, plane="xy", holes=(circle(r0, 36),))

    m.prism(pa("f4ecdc"), circle(0.8, 40), 0, 0.009, plane="xy")
    band(TEAL, 0.73, 0.77)
    band(CORAL, 0.53, 0.68)
    band(MUSTARD, 0.36, 0.46)
    m.prism(pa(TEAL), circle(0.3, 28), 0.008, 0.012, plane="xy")
    for i in range(8):
        m.prism(pa("f4ecdc"), petal(0.055 * math.cos(TAU * i / 8), 0.055 * math.sin(TAU * i / 8), TAU * i / 8, 0.2, 0.05), 0.011, 0.015, plane="xy")
    m.prism(pa(MUSTARD), circle(0.05, 16), 0.011, 0.015, plane="xy")
    for i in range(18):
        a = TAU * i / 18
        cx, cy = 0.605 * math.cos(a), 0.605 * math.sin(a)
        m.prism(pa("f4ecdc"), [(cx + u, cy + v) for u, v in circle(0.028, 8)], 0.011, 0.015, plane="xy")


@model("rug_batik", ao=0.05)
def rug_batik(m):
    """A batik rug 2.0 x 1.4, 1.5 cm: a border of diamonds round kawung flowers."""
    def rect(x, y):
        return [(-x, -y), (x, -y), (x, y), (-x, y)]

    def frame_(col, x0, y0, x1, y1, z1=0.012):
        m.prism(pa(col), rect(x1, y1), 0.008, z1, plane="xy", holes=(rect(x0, y0),))

    m.prism(pa("f4ecdc"), rrect(-1.0, -0.7, 1.0, 0.7, 0.04), 0, 0.009, plane="xy")
    frame_(INDIGO, 0.79, 0.49, 0.94, 0.64)
    frame_(RED, 0.73, 0.43, 0.76, 0.46)
    for i in range(13):
        for s in (-1, 1):
            x, y = -0.81 + i * 0.135, s * 0.565
            m.prism(pa("f4ecdc" if i % 2 else MUSTARD), [(x - 0.045, y), (x, y - 0.052), (x + 0.045, y), (x, y + 0.052)], 0.011, 0.015, plane="xy")
    for j in range(5):
        for s in (-1, 1):
            x, y = s * 0.865, -0.3 + j * 0.15
            m.prism(pa("f4ecdc" if j % 2 else MUSTARD), [(x - 0.052, y), (x, y - 0.045), (x + 0.052, y), (x, y + 0.045)], 0.011, 0.015, plane="xy")
    for i, x in enumerate((-0.46, 0.0, 0.46)):
        for j, y in enumerate((-0.2, 0.2)):
            col = (RED, MUSTARD)[(i + j) % 2]
            for k in range(4):
                a = math.pi / 4 + k * math.pi / 2
                px, py = x + 0.03 * math.cos(a), y + 0.03 * math.sin(a)
                m.prism(pa(col), petal(px, py, a, 0.19, 0.06, 10), 0.008, 0.012, plane="xy")
                m.prism(pa("f4ecdc"), petal(px + 0.04 * math.cos(a), py + 0.04 * math.sin(a), a, 0.09, 0.018, 8), 0.011, 0.015, plane="xy")
            m.prism(pa(TEAL), [(x + u, y + v) for u, v in circle(0.028, 10)], 0.008, 0.012, plane="xy")
    for x in (-0.23, 0.23):
        for y in (-0.37, 0.0, 0.37):
            m.prism(pa(TEAL), [(x - 0.04, y), (x, y - 0.04), (x + 0.04, y), (x, y + 0.04)], 0.008, 0.012, plane="xy")
    for x in (-0.66, 0.66):
        for y in (-0.2, 0.0, 0.2):
            m.prism(pa(INDIGO), [(x + u, y + v) for u, v in circle(0.024, 8)], 0.008, 0.012, plane="xy")
    for s in (-1, 1):
        for i in range(22):
            y = -0.66 + i * 0.063
            x0, x1 = sorted((s * 0.99, s * 1.035))
            m.box(pa("e4d8bc"), x0, y - 0.009, 0, x1, y + 0.009, 0.006)


# ============================================================================================== dining
@model("dining_table", ao=0.6)
def dining_table(m):
    """1.5 x 0.9, its top at 0.75: a bright runner, a woven food cover, a jug of water and glasses."""
    for x in (-0.695, 0.695):
        for y in (-0.395, 0.395):
            m.lathe(WOOD, [(0.022, 0), (0.028, 0.03), (0.03, 0.45), (0.036, 0.6), (0.036, 0.71)], 10, cx=x, cy=y)
    for y in (-0.395, 0.395):
        m.box(WOOD, -0.67, y - 0.014, 0.63, 0.67, y + 0.014, 0.71, b=0.004)
    for x in (-0.695, 0.695):
        m.box(WOOD, x - 0.014, -0.37, 0.631, x + 0.014, 0.37, 0.709, b=0.004)
    m.box(HONEY, -0.75, -0.45, 0.705, 0.75, 0.45, 0.75, b=0.016)
    m.box(pa(CORAL), -0.63, -0.17, 0.747, 0.63, 0.17, 0.754)
    for y in (-0.135, 0.135):
        m.box(pa("f4ecdc"), -0.625, y - 0.012, 0.752, 0.625, y + 0.012, 0.757)
    for x in (-0.53, 0.18, 0.54):
        m.prism(pa(MUSTARD), [(x - 0.06, 0), (x, -0.075), (x + 0.06, 0), (x, 0.075)], 0.752, 0.757, plane="xy")
        m.prism(pa(TEAL), [(x - 0.028, 0), (x, -0.035), (x + 0.028, 0), (x, 0.035)], 0.755, 0.76, plane="xy")
    for s in (-1, 1):
        for i in range(9):
            x0, x1 = sorted((s * 0.628, s * 0.665))
            m.box(pa("f4ecdc"), x0, -0.16 + i * 0.038, 0.749, x1, -0.146 + i * 0.038, 0.753)
    # the food cover
    cx = -0.2
    bands = [(0.215, 0.756), (0.21, 0.775), (0.195, 0.81), (0.17, 0.845), (0.135, 0.875), (0.085, 0.9), (0.03, 0.914), (0, 0.916)]
    cols = (RATTAN, "paint:c8473a", RATTAN, "paint:e0a33a", RATTAN, "paint:4f8a4a", "paint:c8473a")
    for a, b, col in zip(bands, bands[1:], cols):
        m.lathe(col, [a, b], 20, cx=cx)
    for i in range(10):
        a = TAU * i / 10
        tube(m, BIND, [(cx + (r + 0.002) * math.cos(a), (r + 0.002) * math.sin(a), z) for r, z in bands[:-1]], 0.004, 4)
    ring(m, BIND, cx, 0, 0.76, 0.216, 0.008, 20, 4)
    m.lathe(WOODD, [(0.022, 0.91), (0.012, 0.93), (0.03, 0.945), (0.022, 0.962), (0, 0.968)], 12, cx=cx)
    # the jug and two glasses
    for x, y in ((0.36, 0.04),):
        ring(m, pl(TEAL), x, y, 0.953, 0.056, 0.006, 20, 5)
        m.lathe(pl(TEAL), [(0, 0.962), (0.05, 0.957), (0.05, 0.968), (0.015, 0.974), (0.012, 0.99), (0, 0.992)], 16, cx=x, cy=y)
        tube(m, pl(TEAL), [(x + 0.055, y, 0.94), (x + 0.11, y, 0.91), (x + 0.11, y, 0.83), (x + 0.062, y, 0.79)], 0.01, 6)
    for x, y, col in ((0.3, -0.24, "f2c440"), (0.47, -0.19, "e8735a"), (-0.6, 0.25, "8cc4e2")):
        cup(m, pl(col), x, y, 0.749, 0.036, 0.095)

    def jug(g):
        g.lathe("glass:dfeef2", [(0, 0.755), (0.055, 0.755), (0.072, 0.775), (0.076, 0.83), (0.056, 0.92), (0.058, 0.955)], 18, cx=0.36, cy=0.04)
        g.lathe("glass:7fc4e0", [(0, 0.76), (0.053, 0.76), (0.069, 0.78), (0.072, 0.83), (0.06, 0.885), (0, 0.887)], 18, cx=0.36, cy=0.04)
    late(m, jug)


def chair_back(m, post, rail, top):
    """Posts, rails and three slats, between 0.155 and 0.198 behind the seat's centre."""
    for x in (-0.187, 0.187):
        m.box(post, x - 0.022, 0.158, 0, x + 0.022, 0.198, top - 0.008, b=0.007)
    m.box(rail, -0.207, 0.155, top - 0.085, 0.207, 0.183, top, b=0.01)
    m.box(rail, -0.17, 0.156, 0.53, 0.17, 0.182, 0.575, b=0.006)
    for x in (-0.09, 0.0, 0.09):
        m.box(rail, x - 0.022, 0.157, 0.57, x + 0.022, 0.18, top - 0.08, b=0.006)


@model("dining_chair", ao=0.45)
def dining_chair(m):
    """Seat 0.42 x 0.42 with its top at 0.46, slats 0.155 to 0.18 behind the seat's centre, back to 0.93."""
    for x in (-0.182, 0.182):
        m.lathe(WOOD, [(0.017, 0), (0.025, 0.41)], 10, cx=x, cy=-0.178)
    chair_back(m, WOOD, WOOD, 0.93)
    m.box(WOOD, -0.21, -0.208, 0.39, 0.21, 0.208, 0.436, b=0.01)
    m.box(pa(MUSTARD), -0.208, -0.21, 0.428, 0.208, 0.152, 0.46, b=0.014, seg=3)
    for x in (-0.182, 0.182):
        m.box(WOOD, x - 0.011, -0.17, 0.17, x + 0.011, 0.17, 0.2)
    m.box(WOOD, -0.175, -0.012, 0.172, 0.175, 0.012, 0.198)


@model("sideboard", ao=0.6)
def sideboard(m):
    """1.3 x 0.45 x 0.85: a rice dispenser, a radio and a bowl of fruit on it."""
    depth(m, 0.474, 0.45)
    legs(m, WOODD, 0.59, -0.39, -0.06, 0.105, 0.018, 0.03)
    m.box(WOOD, -0.648, -0.43, 0.1, 0.648, -0.002, 0.82, b=0.008)
    m.box(HONEY, -0.65, -0.45, 0.815, 0.65, 0, 0.85, b=0.012)
    for x in (-0.424, 0.0, 0.424):
        m.box(CREAM, x - 0.2, -0.446, 0.66, x + 0.2, -0.424, 0.795, b=0.008)
        m.box(GOLD, x - 0.05, -0.462, 0.722, x + 0.05, -0.444, 0.736, b=0.004)
        m.box(HONEY, x - 0.2, -0.446, 0.14, x + 0.2, -0.424, 0.635, b=0.008)
        m.box(WOOD, x - 0.13, -0.452, 0.21, x + 0.13, -0.44, 0.565, b=0.006)
        m.ball(GOLD, x + 0.165, -0.458, 0.42, 0.017, 10, 6)
    m.box(WHITE, -0.57, -0.34, 0.849, -0.29, -0.08, 1.33, b=0.035, seg=2)
    m.box(pl(CORAL), -0.575, -0.345, 1.325, -0.285, -0.075, 1.37, b=0.016)
    m.box(pl(CORAL), -0.54, -0.348, 0.99, -0.32, -0.335, 1.24, b=0.005)
    m.box(pa("fbf6e4"), -0.515, -0.352, 1.03, -0.455, -0.344, 1.2)
    m.box(pa("f1ead0"), -0.508, -0.355, 1.04, -0.462, -0.35, 1.12)
    m.box(BLACK, -0.415, -0.362, 1.13, -0.345, -0.344, 1.155, b=0.006)
    m.box(pl("3a4046"), -0.48, -0.348, 0.87, -0.38, -0.335, 0.955)
    m.box(pl(TEAL), -0.1, -0.29, 0.849, 0.25, -0.13, 1.06, b=0.03, seg=2)
    m.cyl(CREAM, -0.005, -0.302, 0.953, 0.072, 0.016, seg=18, axis="y")
    for r in (0.052, 0.033, 0.015):
        ring(m, pl("8a8478"), -0.005, -0.304, 0.953, r, 0.0045, 12, 3, "y")
    m.box("lamp:ffe2a0", 0.1, -0.296, 0.98, 0.225, -0.285, 1.025)
    m.box(pl(RED), 0.15, -0.299, 0.982, 0.156, -0.29, 1.023)
    for x in (0.125, 0.2):
        m.cyl(CHROME, x, -0.312, 0.915, 0.025, 0.025, seg=14, b=0.004, axis="y")
    tube(m, CHROME, [(-0.07, -0.21, 1.055), (-0.05, -0.21, 1.1), (0.2, -0.21, 1.1), (0.22, -0.21, 1.055)], 0.009, 6)
    tube(m, CHROME, [(0.22, -0.15, 1.05), (0.34, -0.13, 1.28)], 0.0045, 5)
    m.ball(CHROME, 0.34, -0.13, 1.28, 0.008, 6, 4)
    bowl = pl("f4f1e8")
    m.lathe(bowl, [(0, 0.849), (0.075, 0.849), (0.08, 0.865), (0.165, 0.935), (0.152, 0.94)], 18, cx=0.45, cy=-0.22)
    m.lathe(bowl, [(0.152, 0.94), (0.08, 0.882), (0, 0.878)], 18, cx=0.45, cy=-0.22, inner=True)
    ring(m, pl(INDIGO), 0.45, -0.22, 0.915, 0.142, 0.005, 18, 3)
    for i, (dx, dy, dz) in enumerate(((-0.065, -0.02, 0.0), (0.055, -0.05, 0.0), (0.03, 0.055, 0.0), (-0.045, 0.055, 0.0), (0.0, 0.0, 0.044))):
        fruit(m, 0.45 + dx, -0.22 + dy, 0.918 + dz, i)
    banana(m, 0.45, -0.29, 0.94, 8)


# ============================================================================================== kitchen
def towel(m, x0, x1, col, stripe, y_bar, z_bar, drop, back):
    """A towel thrown over a bar."""
    prof = [(y_bar - 0.018, z_bar - drop), (y_bar - 0.01, z_bar - drop), (y_bar - 0.01, z_bar + 0.008), (y_bar + 0.006, z_bar + 0.008),
            (y_bar + 0.006, z_bar - back), (y_bar + 0.013, z_bar - back), (y_bar + 0.012, z_bar + 0.012), (y_bar + 0.002, z_bar + 0.018), (y_bar - 0.014, z_bar + 0.016), (y_bar - 0.018, z_bar + 0.008)]
    m.prism(pa(col), prof, x0, x1, plane="yz")
    for k in (0.04, 0.085):
        m.box(pa(stripe), x0 - 0.0015, y_bar - 0.0205, z_bar - drop + k, x1 + 0.0015, y_bar - 0.012, z_bar - drop + k + 0.022)


@model("kitchen_run", ao=0.55)
def kitchen_run(m):
    """A run of kitchen 2.9 long, 0.65 deep: sink, rack, spice jars, rice cooker, kettle, hob with wok and pot under a
    hood; worktop at 0.88, tiles, cupboards from 1.5 to 2.15. Recolour "front"."""
    depth(m, 0.66, 0.65)
    front, side = "paint:@front=8fc7b5", "paint:@carcass=e8e0cc"
    m.box(pl("3a3f44"), -1.44, -0.565, 0, 1.44, -0.012, 0.102)
    m.box(side, -1.448, -0.6, 0.1, 1.448, -0.002, 0.7)
    for x0, x1, y0, y1 in ((-1.448, -1.31, -0.6, -0.002), (-0.81, 1.448, -0.6, -0.002), (-1.31, -0.81, -0.6, -0.53), (-1.31, -0.81, -0.13, -0.002)):
        m.box(side, x0, y0, 0.7, x1, y1, 0.842)
    w = 2.9 / 6
    for i in range(6):
        x = -1.45 + i * w
        m.box(front, x + 0.008, -0.618, 0.125, x + w - 0.008, -0.598, 0.828, b=0.007)
        m.box(front, x + 0.065, -0.624, 0.19, x + w - 0.065, -0.612, 0.66, b=0.006)
        m.box(CHROME, x + 0.12, -0.648, 0.736, x + w - 0.12, -0.634, 0.75, b=0.004)
        for dx in (0.135, w - 0.135):
            m.box(CHROME, x + dx - 0.006, -0.638, 0.737, x + dx + 0.006, -0.616, 0.749)
    m.prism("marble:efe8d8", [(-1.45, -0.65), (1.45, -0.65), (1.45, 0), (-1.45, 0)], 0.84, 0.88, plane="xy",
            holes=([(-1.30, -0.52), (-0.82, -0.52), (-0.82, -0.14), (-1.30, -0.14)],))
    # sink and tap
    m.box(STEEL, -1.304, -0.524, 0.7005, -0.816, -0.136, 0.72)
    for y0, y1 in ((-0.524, -0.514), (-0.146, -0.136)):
        m.box(STEEL, -1.304, y0, 0.718, -0.816, y1, 0.884, b=0.003)
    for x0, x1 in ((-1.304, -1.294), (-0.826, -0.816)):
        m.box(STEEL, x0, -0.515, 0.719, x1, -0.145, 0.883, b=0.002)
    ring(m, CHROME, -1.06, -0.33, 0.722, 0.028, 0.005, 10, 3)
    m.cyl(CHROME, -1.06, -0.08, 0.878, 0.028, 0.04, seg=12, b=0.006)
    tube(m, CHROME, [(-1.06, -0.08, 0.91), (-1.06, -0.08, 1.1), (-1.06, -0.13, 1.155), (-1.06, -0.23, 1.155), (-1.06, -0.28, 1.11), (-1.06, -0.28, 1.08)], 0.015, 8)
    tube(m, CHROME, [(-1.04, -0.08, 0.915), (-0.975, -0.08, 0.94)], 0.008, 6)
    m.box(pl(YELLOW), -1.29, -0.11, 0.878, -1.2, -0.04, 0.905, b=0.01)
    m.lathe(pl(GREEN), [(0, 0.879), (0.03, 0.879), (0.032, 0.99), (0.012, 1.01), (0.012, 1.035), (0, 1.037)], 12, cx=-1.37, cy=-0.09)
    m.cyl(WHITE, -1.37, -0.09, 1.035, 0.016, 0.02, seg=8)
    # dish rack
    for y in (-0.47, -0.17):
        tube(m, CHROME, [(-0.76, y, 0.882), (-0.76, y, 0.98), (-0.43, y, 0.98), (-0.43, y, 0.882)], 0.006, 5)
    for x in (-0.76, -0.43):
        for z in (0.905, 0.98):
            tube(m, CHROME, [(x, -0.47, z), (x, -0.17, z)], 0.005, 4)
    for y in (-0.36, -0.28):
        tube(m, CHROME, [(-0.76, y, 0.905), (-0.43, y, 0.905)], 0.005, 4)
    for i, col in enumerate(("f7f5ef", CORAL, "f7f5ef", TEAL)):
        x = -0.71 + i * 0.055
        m.cyl(pl(col), x, -0.32, 0.996, 0.095, 0.014, seg=14, axis="x")
        m.cyl(pl("e8e4da"), x - 0.003, -0.32, 0.996, 0.055, 0.02, seg=10, axis="x")
    cup(m, pl(MUSTARD), -0.47, -0.22, 0.908, 0.036, 0.08)
    # spice jars at the back, a board with vegetables
    for i, col in enumerate((RED, YELLOW, "7a4a22", GREEN, "e8e0c8")):
        x = -0.34 + i * 0.074
        m.cyl(pa(col), x, -0.072, 0.879, 0.03, 0.085, seg=8)
        m.cyl(pl("f7f5ef"), x, -0.072, 0.962, 0.024, 0.014, seg=8)
        m.cyl(HONEY, x, -0.072, 0.974, 0.032, 0.022, seg=8, b=0.005)
    m.box(HONEY, -0.38, -0.56, 0.879, -0.06, -0.34, 0.9, b=0.008)
    for x, y, a in ((-0.3, -0.47, 20), (-0.27, -0.42, -12)):
        with m.at(x, y, 0.918, rz=a):
            m.cyl(pl("e8662f"), -0.07, 0, 0, 0.02, 0.14, 0.006, seg=10, axis="x")
            m.cyl("leaf:4f9d3f", -0.095, 0, 0, 0.008, 0.028, seg=6, axis="x")
    for x, y in ((-0.14, -0.49), (-0.12, -0.4), (-0.17, -0.44)):
        m.ball(pl("d23a2a"), x, y, 0.928, 0.03, 8, 5, 0.95)
        m.cyl("leaf:4f9d3f", x, y, 0.952, 0.008, 0.012, seg=5)
    m.lathe(pl("f7f5ef"), [(0, 0.879), (0.115, 0.879), (0.13, 0.9), (0.132, 1.02), (0.12, 1.05)], 18, cx=0.11, cy=-0.25)
    m.lathe(pl(CORAL), [(0.125, 1.045), (0.118, 1.075), (0.08, 1.1), (0.02, 1.11), (0, 1.11)], 18, cx=0.11, cy=-0.25)
    m.cyl(BLACK, 0.11, -0.25, 1.104, 0.028, 0.022, seg=10, b=0.006)
    m.box(BLACK, 0.065, -0.39, 0.92, 0.155, -0.372, 0.99, b=0.008)
    m.box("lamp:ffb060", 0.095, -0.393, 0.955, 0.125, -0.388, 0.975)
    with m.at(0.32, -0.16, 0.879):
        m.lathe(pl(TEAL), [(0, 0), (0.07, 0), (0.078, 0.015), (0.062, 0.16), (0.045, 0.18), (0, 0.183)], 18)
        m.cyl(BLACK, 0, 0, 0.178, 0.018, 0.028, seg=8, b=0.006)
        tube(m, pl(TEAL), [(-0.06, 0, 0.09), (-0.1, 0, 0.14), (-0.118, 0, 0.165)], 0.013, 6)
        tube(m, BLACK, [(0.04, 0, 0.17), (0.075, 0, 0.215), (0.11, 0, 0.17), (0.095, 0, 0.08), (0.065, 0, 0.06)], 0.012, 6)
    # hob
    m.box(pl("1d2024"), 0.41, -0.585, 0.878, 1.13, -0.08, 0.894, b=0.005)
    for x, y in ((0.6, -0.34), (0.96, -0.28)):
        ring(m, STEEL, x, y, 0.897, 0.085, 0.006, 16, 3)
        m.cyl(pl("4a4f55"), x, y, 0.89, 0.04, 0.02, seg=14, b=0.005)
        for k in range(4):
            a = k * math.pi / 2 + math.pi / 4
            tube(m, pl("2f3338"), [(x + 0.04 * math.cos(a), y + 0.04 * math.sin(a), 0.912), (x + 0.115 * math.cos(a), y + 0.115 * math.sin(a), 0.916), (x + 0.115 * math.cos(a), y + 0.115 * math.sin(a), 0.89)], 0.008, 4)
    for x in (0.66, 0.74, 0.86, 0.94):
        m.cyl(STEEL, x, -0.555, 0.89, 0.022, 0.022, seg=12, b=0.005)
    iron = "metal:3a3d44"
    m.lathe(iron, [(0.06, 0.918), (0.14, 0.945), (0.195, 1.01), (0.182, 1.012)], 18, cx=0.6, cy=-0.34)
    m.lathe(iron, [(0.182, 1.012), (0.13, 0.956), (0, 0.935)], 18, cx=0.6, cy=-0.34, inner=True)
    m.lathe(iron, [(0, 0.917), (0.062, 0.919)], 18, cx=0.6, cy=-0.34)
    m.lathe(pa("d2641e"), [(0.135, 0.962), (0.07, 0.972), (0, 0.978)], 18, cx=0.6, cy=-0.34)
    for i in range(11):
        a, r = i * 2.4, 0.03 + 0.07 * (i % 3) / 2
        m.ball(("leaf:5aa83c", "paint:c8352c", "paint:f2c230")[i % 3], 0.6 + r * math.cos(a), -0.34 + r * math.sin(a), 0.978, 0.022, 5, 3, 0.6)
    tube(m, iron, [(0.47, -0.47, 0.995), (0.42, -0.53, 1.02)], 0.012, 6)
    tube(m, BLACK, [(0.42, -0.53, 1.02), (0.37, -0.6, 1.045)], 0.019, 8)
    tube(m, HONEY, [(0.62, -0.37, 0.975), (0.73, -0.45, 1.05), (0.8, -0.5, 1.09)], 0.012, 6)
    m.lathe(pl(RED), [(0, 0.915), (0.1, 0.915), (0.112, 0.93), (0.112, 1.05), (0.105, 1.055)], 16, cx=0.96, cy=-0.28)
    m.lathe(CHROME, [(0.118, 1.05), (0.115, 1.062), (0.07, 1.085), (0, 1.09)], 16, cx=0.96, cy=-0.28)
    m.cyl(BLACK, 0.96, -0.28, 1.087, 0.022, 0.028, seg=10, b=0.006)
    for s in (-1, 1):
        x = 0.96 + s * 0.11
        tube(m, BLACK, [(x - s * 0.008, -0.31, 1.02), (x + s * 0.028, -0.31, 1.02), (x + s * 0.028, -0.25, 1.02), (x - s * 0.008, -0.25, 1.02)], 0.008, 5)
    # tiles
    m.box(pa("d6cfbe"), -1.448, -0.012, 0.88, 1.448, 0, 1.503)
    tw, th = 2.9 / 20, 0.62 / 4
    for i in range(20):
        for j in range(4):
            x, z = -1.45 + i * tw, 0.882 + j * th
            col = TEAL if (i + 2 * j) % 8 == 0 else "e8a25a" if (i + 2 * j) % 8 == 4 else "f6efdc"
            m.quad(pl(col), (x + 0.003, -0.015, z), (x + tw - 0.003, -0.015, z), (x + tw - 0.003, -0.015, z + th - 0.006), (x + 0.003, -0.015, z + th - 0.006))
    # wall cupboards
    for x0, x1, n in ((-1.45, -0.5, 2), (-0.498, 0.4, 2), (1.15, 1.45, 1)):
        m.box(side, x0 + 0.001, -0.33, 1.5, x1 - 0.001, -0.001, 2.148, b=0.004)
        dw = (x1 - x0) / n
        for i in range(n):
            a = x0 + i * dw
            m.box(front, a + 0.006, -0.348, 1.505, a + dw - 0.006, -0.328, 2.144, b=0.007)
            m.box(front, a + 0.055, -0.354, 1.56, a + dw - 0.055, -0.342, 2.09, b=0.006)
            hx = a + dw - 0.04 if i == 0 else a + 0.04
            m.box(CHROME, hx - 0.007, -0.374, 1.54, hx + 0.007, -0.346, 1.66, b=0.005)
    m.box("lamp:ffe8c0", -1.38, -0.25, 1.488, 0.33, -0.19, 1.502)
    # hood
    m.box(STEEL, 0.403, -0.5, 1.55, 1.147, -0.001, 1.595, b=0.006)
    m.loft(STEEL, [[(0.42, -0.485, 1.593), (1.13, -0.485, 1.593), (1.13, -0.006, 1.593), (0.42, -0.006, 1.593)],
                   [(0.63, -0.26, 1.76), (0.92, -0.26, 1.76), (0.92, -0.004, 1.76), (0.63, -0.004, 1.76)]])
    m.box(STEEL, 0.64, -0.25, 1.758, 0.91, -0.002, 2.149, b=0.004)
    for x in (0.56, 0.99):
        m.box("lamp:fff1cf", x - 0.05, -0.4, 1.544, x + 0.05, -0.32, 1.552)
    for x in (0.7, 0.775, 0.85):
        m.cyl(BLACK, x, -0.508, 1.573, 0.012, 0.012, seg=8, axis="y")
    towel(m, -0.83 + 0.0, -0.67, "f2c440", "c8473a", -0.641, 0.742, 0.3, 0.12)
    towel(m, 1.11, 1.29, "e8735a", "f4ecdc", -0.641, 0.742, 0.33, 0.1)


@model("fridge", ao=0.55)
def fridge(m):
    """0.70 x 0.70 x 1.75 with magnets; the door's face at z 1.25 is left clear for a drawing: mark "art"."""
    depth(m, 0.722, 0.7)
    body, door = pl("cfd9dd"), pl("e9eff1")
    m.box(pl("3a3f44"), -0.33, -0.63, 0, 0.33, -0.02, 0.05)
    m.box(body, -0.35, -0.645, 0.042, 0.35, 0, 1.75, b=0.03, seg=3)
    m.box(door, -0.346, -0.68, 0.06, 0.346, -0.64, 0.6, b=0.016, seg=3)
    m.box(door, -0.346, -0.68, 0.615, 0.346, -0.64, 1.742, b=0.016, seg=3)
    tube(m, CHROME, [(0.285, -0.676, 0.76), (0.285, -0.708, 0.8), (0.285, -0.708, 1.2), (0.285, -0.676, 1.24)], 0.014, 8)
    tube(m, CHROME, [(-0.18, -0.676, 0.52), (-0.14, -0.708, 0.52), (0.14, -0.708, 0.52), (0.18, -0.676, 0.52)], 0.014, 8)
    y0, y1 = -0.69, -0.678
    flat(m, pl(RED), disc(-0.23, 1.6, 0.045, 14), y0, y1)
    m.cyl("leaf:4f9d3f", -0.23, -0.685, 1.643, 0.008, 0.026, seg=5)
    flat(m, pl(YELLOW), star(-0.04, 1.62, 0.056, 0.026), y0, y1)
    flat(m, pl(GREEN), [(0.1, 1.53), (0.2, 1.51), (0.23, 1.6), (0.16, 1.66), (0.11, 1.61)], y0, y1)
    flat(m, pl(PINK), [(-0.14, 1.445), (-0.085, 1.5), (-0.095, 1.53), (-0.118, 1.535), (-0.14, 1.515), (-0.162, 1.535), (-0.185, 1.53), (-0.195, 1.5)], y0, y1)
    flat(m, pl(SKY), disc(0.05, 1.475, 0.04, 12, 0.6), y0, y1)
    flat(m, pl(SKY), [(0.085, 1.475), (0.12, 1.45), (0.12, 1.5)], y0 + 0.001, y1)
    m.box(pa("fffaf0"), -0.27, -0.684, 0.76, -0.08, -0.678, 1.04)
    for i, col in enumerate((RED, INDIGO, GREEN, INDIGO, MUSTARD)):
        m.box(pa(col), -0.245, -0.686, 0.79 + i * 0.038, -0.11 - 0.012 * (i % 3), -0.682, 0.801 + i * 0.038)
    flat(m, pl(CORAL), disc(-0.175, 1.04, 0.028, 10), -0.697, -0.682)
    flat(m, pl(INDIGO), [(0.02, 0.88), (0.11, 0.88), (0.11, 0.93), (0.065, 0.975), (0.02, 0.93)], y0, y1)
    flat(m, pl(YELLOW), [(0.05, 0.89), (0.08, 0.89), (0.08, 0.925), (0.05, 0.925)], -0.693, -0.684)
    flat(m, pl(MUSTARD), disc(0.17, 0.74, 0.04, 6), y0, y1)
    flat(m, pl(TEAL), disc(-0.02, 0.71, 0.034, 3, 1.0, math.pi / 2), y0, y1)
    m.mark("art", 0, -0.68, 1.25)


@model("bar_dress", ao=0.35)
def bar_dress(m):
    """Things to stand on a bar counter, 1.2 long, the origin on the counter: fruit, a cake under its dome, a cup of
    straws, a little herb pot."""
    m.lathe(WOOD, [(0, 0), (0.09, 0), (0.1, 0.012), (0.17, 0.075), (0.155, 0.082)], 18, cx=-0.41)
    m.lathe(WOOD, [(0.155, 0.082), (0.095, 0.03), (0, 0.024)], 18, cx=-0.41, inner=True)
    for i, (dx, dy, dz) in enumerate(((-0.075, -0.02, 0), (0.06, -0.055, 0), (0.05, 0.06, 0), (-0.045, 0.065, 0), (0.0, 0.01, 0.045), (-0.01, -0.07, 0.002))):
        fruit(m, -0.41 + dx, dy, 0.068 + dz, i + 1)
    banana(m, -0.4, -0.1, 0.092, 6)
    banana(m, -0.38, -0.066, 0.125, -14)
    cake = 0.04
    m.lathe(WHITE, [(0, 0), (0.075, 0), (0.08, 0.008), (0.028, 0.02), (0.024, 0.07), (0.05, 0.08), (0.175, 0.086), (0.18, 0.098), (0, 0.098)], 20, cx=cake)
    m.lathe(pa("f6c7d4"), [(0.125, 0.097), (0.125, 0.17), (0.12, 0.176)], 20, cx=cake)
    m.lathe(pa("fbf0d8"), [(0.121, 0.174), (0.11, 0.19), (0, 0.192)], 20, cx=cake)
    ring(m, pa("fbf0d8"), cake, 0, 0.14, 0.126, 0.007, 20, 3)
    for i in range(12):
        a = TAU * i / 12
        m.ball(pa("fbf0d8"), cake + 0.108 * math.cos(a), 0.108 * math.sin(a), 0.176, 0.015, 5, 3)
    for i in range(6):
        a = TAU * i / 6 + 0.3
        m.ball(pl("d23a3a"), cake + 0.062 * math.cos(a), 0.062 * math.sin(a), 0.201, 0.018, 7, 4, 1.1)
    m.ball(pl("a9222a"), cake, 0, 0.207, 0.022, 10, 6)
    cup(m, pl(SKY), 0.4, 0.01, 0, 0.052, 0.125, 14)
    ring(m, WHITE, 0.4, 0.01, 0.075, 0.046, 0.005, 14, 3)
    for dx, dy, col in ((-0.055, 0.0, RED), (0.0, 0.045, YELLOW), (0.05, -0.01, GREEN), (0.01, -0.05, PINK)):
        tube(m, pl(col), [(0.4 - dx * 0.35, 0.01 - dy * 0.35, 0.028), (0.4 + dx * 0.8, 0.01 + dy * 0.8, 0.215)], 0.0065, 6)
    pot_(m, pl(TERRA), 0.545, 0.01, 0, 0.05, 0.085, seg=10)
    for i in range(12):
        a = i * 2.4
        m.ball(("leaf:5fae3e", "leaf:78bf4c")[i % 2], 0.545 + 0.03 * math.cos(a) * (i % 3) / 2, 0.01 + 0.03 * math.sin(a) * (i % 3) / 2, 0.078 + 0.011 * (i % 4), 0.022, 6, 4)

    def dome(g):
        g.lathe("glass:dfeef2", [(0.158, 0.099), (0.158, 0.165), (0.14, 0.215), (0.1, 0.25), (0.05, 0.266), (0, 0.27)], 20, cx=cake)
    m.lathe(CHROME, [(0, 0.268), (0.018, 0.268), (0.008, 0.28), (0.02, 0.293), (0, 0.302)], 12, cx=cake)
    ring(m, CHROME, cake, 0, 0.101, 0.158, 0.004, 20, 3)
    late(m, dome)


@model("bar_stool", ao=0.45)
def bar_stool(m):
    """A stool with a round seat 0.36 across, its top at 0.50."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            tube(m, WOOD, [(sx * 0.152, sy * 0.152, 0.006), (sx * 0.1, sy * 0.1, 0.445)], 0.02, 8)
            m.cyl(BLACK, sx * 0.152, sy * 0.152, 0, 0.022, 0.012, seg=8)
    ring(m, STEEL, 0, 0, 0.17, 0.183, 0.012, 32, 6)
    ring(m, WOOD, 0, 0, 0.36, 0.156, 0.009, 24, 5)
    m.lathe(HONEY, [(0, 0.428), (0.155, 0.428), (0.172, 0.445), (0.17, 0.466), (0, 0.466)], 30)
    m.lathe(pa(CORAL), [(0, 0.462), (0.17, 0.462), (0.18, 0.474), (0.176, 0.49), (0.158, 0.498), (0.12, 0.5), (0, 0.5)], 30)


@model("washer", ao=0.5)
def washer(m):
    """A front loader 0.6 x 0.6 x 0.85, a basket of clothes on top."""
    depth(m, 0.64, 0.6)
    w = pl("f1f3f2")
    for x in (-0.25, 0.25):
        for y in (-0.54, -0.06):
            m.cyl(BLACK, x, y, 0, 0.03, 0.02, seg=8)
    m.box(w, -0.3, -0.59, 0.016, 0.3, 0, 0.85, b=0.022, seg=3)
    m.box(STEEL, -0.278, -0.602, 0.695, 0.278, -0.575, 0.825, b=0.008)
    m.cyl(WHITE, 0.14, -0.622, 0.76, 0.042, 0.025, seg=20, b=0.007, axis="y")
    m.box(BLACK, 0.136, -0.627, 0.768, 0.144, -0.618, 0.8)
    m.box(pl("22303c"), -0.04, -0.606, 0.735, 0.065, -0.598, 0.79)
    m.box("lamp:8ad0ff", -0.025, -0.609, 0.752, 0.03, -0.604, 0.772)
    for i in range(3):
        m.cyl(CHROME, -0.02 + i * 0.03, -0.61, 0.716, 0.009, 0.012, seg=8, axis="y")
    m.box(WHITE, -0.26, -0.612, 0.715, -0.09, -0.598, 0.805, b=0.008)
    m.box(pl("aeb6ba"), -0.23, -0.618, 0.775, -0.12, -0.608, 0.79, b=0.003)
    m.cyl(pa("2b3d52"), 0, -0.596, 0.38, 0.18, 0.012, seg=24, axis="y")
    for k, (dx, dz, r, col) in enumerate(((-0.06, -0.07, 0.07, CORAL), (0.05, -0.085, 0.065, SKY), (0.075, -0.015, 0.05, "f4ecdc"), (-0.02, -0.02, 0.055, MUSTARD))):
        flat(m, pa(col), disc(dx, 0.38 + dz, r, 9, 0.8, k), -0.6 - 0.0012 * k, -0.592)
    ring(m, CHROME, 0, -0.603, 0.38, 0.205, 0.032, 24, 6, "y")
    m.box(CHROME, -0.235, -0.64, 0.35, -0.2, -0.61, 0.43, b=0.008)
    m.box(pl("aeb6ba"), 0.17, -0.601, 0.07, 0.25, -0.585, 0.12, b=0.004)
    basket = RATTAN
    m.lathe(basket, [(0, 0.849), (0.165, 0.849), (0.175, 0.86), (0.232, 1.045), (0.218, 1.05)], 20, cy=-0.29)
    m.lathe(basket, [(0.218, 1.05), (0.165, 0.89), (0, 0.885)], 20, cy=-0.29, inner=True)
    for r, z in ((0.19, 0.9), (0.208, 0.955), (0.227, 1.045)):
        ring(m, BIND, 0, -0.29, z, r, 0.009, 20, 4)
    for i in range(14):
        a = TAU * i / 14
        tube(m, BIND, [(0.178 * math.cos(a), -0.29 + 0.178 * math.sin(a), 0.862), (0.228 * math.cos(a), -0.29 + 0.228 * math.sin(a), 1.035)], 0.006, 4)
    for x, y, z, r, col, sz in ((-0.09, -0.28, 1.0, 0.115, PINK, 0.65), (0.085, -0.24, 1.02, 0.12, SKY, 0.6), (0.03, -0.38, 1.01, 0.1, YELLOW, 0.6),
                                (-0.02, -0.21, 1.06, 0.09, "f7f5ef", 0.55), (0.07, -0.33, 1.08, 0.08, PLUM, 0.55), (0.0, -0.29, 0.93, 0.16, TEAL, 0.5)):
        m.ball(pa(col), x, y, z, r, 10, 7, sz)
    tube(m, pa(SKY), [(0.11, -0.34, 1.06), (0.14, -0.43, 1.08), (0.165, -0.485, 1.045), (0.18, -0.51, 0.93)], prof=[(-0.045, -0.009), (0.045, -0.009), (0.045, 0.009), (-0.045, 0.009)])


def hung(m, x, y, w, drop, col, band=None, back=None):
    """A piece of washing thrown over a rod at y (the rods are at z = -0.37)."""
    zr, back = -0.37, back or drop * 0.85
    n = 5
    top = zr + 0.022

    def edge(i, side, d):
        return (x - w / 2 + w * i / n, y + side * (0.024 + 0.008 * math.sin(i * 1.9 + x * 9)), zr - d)

    for side, d in ((-1, drop), (1, back)):
        cuts = [0.0, 1.0] if not band else [0.0, 0.62, 0.74, 0.84, 0.9, 1.0]
        for k, (a, b) in enumerate(zip(cuts, cuts[1:])):
            rows = []
            for t in (a, b):
                if t == 0:
                    rows.append([(x - w / 2 + w * i / n, y, top) for i in range(n + 1)])
                    if b > 0:
                        rows.append([(x - w / 2 + w * i / n, y + side * 0.019, zr + 0.004) for i in range(n + 1)])
                else:
                    rows.append([edge(i, side, d * t) for i in range(n + 1)])
            surf(m, pa(band if band and k % 2 else col), rows if side > 0 else rows[::-1])


@model("ceiling_rack", ground=False, ao=0.25)
def ceiling_rack(m):
    """A pulley drying rack 1.4 x 0.6 hung from a ceiling at z = 0, washing on it down to -0.9."""
    for x in (-0.55, 0.55):
        m.box(STEEL, x - 0.05, -0.34, -0.018, x + 0.05, -0.26, 0, b=0.004)
        for s in (-1, 1):
            m.box(STEEL, x + s * 0.02 - 0.004, -0.32, -0.075, x + s * 0.02 + 0.004, -0.28, -0.016)
        m.cyl(pl("3a3f44"), x - 0.014, -0.3, -0.055, 0.026, 0.028, seg=10, b=0.006, axis="x")
        for dy in (-0.024, 0.024):
            tube(m, pa("e8ddc4"), [(x, -0.3 + dy, -0.055), (x, -0.3 + dy * 0.2, -0.366)], 0.0055, 4)
        ring(m, STEEL, x, -0.3, -0.37, 0.018, 0.005, 8, 3, "x")
    tube(m, pa("e8ddc4"), [(0.55, -0.32, -0.04), (0.66, -0.36, -0.01), (0.66, -0.36, -0.5)], 0.0055, 4)
    m.cyl(HONEY, 0.66, -0.36, -0.55, 0.016, 0.055, seg=8, b=0.005)
    for x in (-0.678, 0.678):
        m.box(WOOD, x - 0.022, -0.6, -0.392, x + 0.022, -0.0, -0.348, b=0.008)
    for y in (-0.57, -0.435, -0.3, -0.165, -0.03):
        m.cyl(CHROME, -0.697, y, -0.37, 0.012, 1.394, seg=6, axis="x")
    hung(m, -0.45, -0.435, 0.3, 0.45, SKY, back=0.3)
    for s in (-1, 1):  # a shirt's sleeves
        tube(m, pa(SKY), [(-0.45 + s * 0.14, -0.462, -0.42), (-0.45 + s * 0.2, -0.47, -0.55), (-0.45 + s * 0.215, -0.47, -0.66)], prof=[(-0.04, -0.004), (0.04, -0.004), (0.04, 0.004), (-0.04, 0.004)])
    hung(m, -0.06, -0.165, 0.36, 0.53, PLUM, band="f2c440", back=0.45)
    hung(m, 0.36, -0.435, 0.3, 0.36, "f7f5ef", band="8cc4e2")
    hung(m, 0.45, -0.165, 0.24, 0.5, MUSTARD, band="c8473a", back=0.36)
    hung(m, -0.34, -0.03, 0.3, 0.46, CORAL, back=0.4)
    hung(m, 0.14, -0.57, 0.16, 0.22, PINK)
    for x, col in ((-0.05, "f7f5ef"), (0.03, GREEN)):
        tube(m, pa(col), [(x, -0.3, -0.355), (x, -0.325, -0.4), (x, -0.325, -0.52), (x + 0.03, -0.325, -0.56)], prof=[(-0.024, -0.004), (0.024, -0.004), (0.024, 0.004), (-0.024, 0.004)])
    for x in (-0.54, -0.36, -0.2, 0.08, 0.3, 0.43):
        y = -0.435 if x in (-0.54, -0.36, 0.3, 0.43) else -0.165
        m.box(pl(GREEN if x > 0 else YELLOW), x - 0.008, y - 0.01, -0.365, x + 0.008, y + 0.01, -0.325, b=0.003)


@model("bin_kitchen", ao=0.45)
def bin_kitchen(m):
    """A pedal bin, 0.58 high."""
    teal = pl(TEAL)
    m.lathe(BLACK, [(0, 0), (0.148, 0), (0.15, 0.03), (0, 0.03)], 28, cy=-0.172)
    m.lathe(teal, [(0.146, 0.028), (0.168, 0.5), (0.162, 0.51)], 28, cy=-0.172)
    ring(m, CHROME, 0, -0.172, 0.508, 0.166, 0.007, 28, 5)
    m.lathe(CHROME, [(0.17, 0.51), (0.166, 0.53), (0.13, 0.552), (0.06, 0.566), (0, 0.568)], 28, cy=-0.172)
    m.cyl(BLACK, 0, -0.172, 0.564, 0.026, 0.018, seg=12, b=0.006)
    m.box(BLACK, -0.05, -0.365, 0.008, 0.05, -0.3, 0.03, b=0.008)
    m.box(BLACK, -0.012, -0.31, 0.01, 0.012, -0.29, 0.024)
    m.box(BLACK, -0.04, -0.012, 0.47, 0.04, -0.0, 0.52, b=0.004)
    flat(m, pl("f4f1e8"), disc(0, 0.3, 0.04, 12), -0.338, -0.32)


# ============================================================================================== the child's bedroom
def cloud(inset=0.0):
    """The headboard's outline in (y, z): three humps."""
    k = 1 - inset / 0.575
    pts = [(-0.575, 0.22), (0.575, 0.22)]
    for cy, cz, r, a0, a1 in ((0.34, 0.68, 0.235, -8, 108), (0.0, 0.76, 0.29, 36, 144), (-0.34, 0.68, 0.235, 72, 188)):
        pts += [(cy + r * math.cos(math.radians(a0 + (a1 - a0) * i / 10)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / 10))) for i in range(11)]
    return [(y * k, 0.6 + (z - 0.6) * k) for y, z in pts] if inset else pts


@model("bed_frame", ao=0.55)
def bed_frame(m):
    """A child's single bed without its bedding, 2.0 x 1.15: slats' top at 0.38, a cloud of a headboard at -x to 1.05,
    drawers under the front."""
    for x in (-0.962, 0.962):
        for y in (-0.53, 0.53):
            m.box(WOOD, x - 0.035, y - 0.035, 0, x + 0.035, y + 0.035, 0.378, b=0.01)
    white, blue = pl("fbfaf6"), pa("bfe0f2")
    m.prism(white, cloud(), -1.0, -0.945, plane="yz", b=0.012, seg=2)
    m.prism(blue, cloud(0.075), -0.95, -0.937, plane="yz", b=0.004)
    for y, z, r, col in ((-0.28, 0.66, 0.05, YELLOW), (0.02, 0.83, 0.065, YELLOW), (0.3, 0.63, 0.045, PINK)):
        pts = [(y + u, z + v - 0.0) for u, v in [(p[0], p[1]) for p in star(0, 0, r, r * 0.48)]]
        m.prism(pa(col), pts, -0.94, -0.928, plane="yz")
    for s in (-1, 1):
        y0, y1 = sorted((s * 0.532, s * 0.575))
        m.box(HONEY, -0.95, y0, 0.235, 0.962, y1, 0.376, b=0.012)
        y0, y1 = sorted((s * 0.5, s * 0.536))
        m.box(WOODD, -0.94, y0, 0.325, 0.95, y1, 0.356)
    m.box(HONEY, 0.955, -0.573, 0.18, 1.0, 0.573, 0.5, b=0.018, seg=3)
    for i in range(12):
        x = -0.925 + i * 0.1585
        m.box("wood:e0bc88", x, -0.531, 0.354, x + 0.105, 0.531, 0.38, b=0.005)
    for x in (-0.46, 0.46):
        m.box(WOOD, x - 0.43, -0.53, 0.035, x + 0.43, -0.12, 0.2)
        m.box(pa(SKY), x - 0.445, -0.548, 0.032, x + 0.445, -0.515, 0.222, b=0.014)
        flat(m, pa("fbfaf6"), disc(x, 0.135, 0.05, 12, 0.7), -0.553, -0.542)
        m.ball(GOLD, x, -0.555, 0.135, 0.02, 10, 6)
        for dx in (-0.34, 0.34):
            m.cyl(BLACK, x + dx - 0.012, -0.5, 0.022, 0.022, 0.024, seg=10, axis="x")


@model("wardrobe_kid", ao=0.6)
def wardrobe_kid(m):
    """2.0 x 0.6 x 2.1: four coloured doors with stickers, a box on top."""
    m.box(pl("5a5f66"), -0.97, -0.53, 0, 0.97, -0.02, 0.065)
    m.box(CREAM, -1.0, -0.562, 0.06, 1.0, 0, 2.1, b=0.012)
    for i, col in enumerate((SKY, YELLOW, MINT, CORAL)):
        x = -0.975 + i * 0.4875
        m.box(pa(col), x + 0.006, -0.582, 0.11, x + 0.482, -0.556, 2.05, b=0.01)
        m.box(pa(col), x + 0.055, -0.588, 0.16, x + 0.433, -0.576, 0.62, b=0.006)
        hx = x + (0.44 if i % 2 == 0 else 0.048)
        m.box(pl("f7f5ef"), hx - 0.012, -0.602, 0.98, hx + 0.012, -0.578, 1.16, b=0.008)
    y0, y1 = -0.588, -0.578
    flat(m, pa("f7f5ef"), star(-0.75, 1.62, 0.1, 0.045), y0, y1)
    flat(m, pa(RED), [(-0.7, 1.33), (-0.64, 1.39), (-0.645, 1.43), (-0.675, 1.445), (-0.7, 1.415), (-0.725, 1.445), (-0.755, 1.43), (-0.76, 1.39)], y0, y1)
    for i in range(7):
        a = TAU * i / 7
        flat(m, pa("f7f5ef"), disc(-0.22 + 0.055 * math.cos(a), 1.66 + 0.055 * math.sin(a), 0.032, 8), y0 - 0.001 * (i % 2), y1)
    flat(m, pa(CORAL), disc(-0.22, 1.66, 0.035, 10), y0 - 0.004, y1)
    flat(m, pa("f7f5ef"), [(-0.34, 1.28), (-0.17, 1.33), (-0.26, 1.42)], y0, y1)
    moon = arc(0.25, 1.6, 0.095, 60, 300, 12) + arc(0.29, 1.6, 0.08, 270, 90, 10)
    flat(m, pa(INDIGO), moon, y0, y1)
    flat(m, pa(YELLOW), star(0.36, 1.42, 0.05, 0.022), y0, y1)
    flat(m, pa("f7f5ef"), [(0.7, 1.36), (0.78, 1.36), (0.78, 1.55), (0.74, 1.66), (0.7, 1.55)], y0, y1)
    for s in (-1, 1):
        flat(m, pa(INDIGO), [(0.74 + s * 0.038, 1.36), (0.74 + s * 0.095, 1.33), (0.74 + s * 0.038, 1.45)], y0 + 0.002, y1)
    flat(m, pa(SKY), disc(0.74, 1.52, 0.022, 10), y0 - 0.004, y1)
    flat(m, pa(MUSTARD), [(0.71, 1.362), (0.74, 1.27), (0.77, 1.362)], y0 - 0.002, y1)
    carton = pa("c9a06a")
    m.box(carton, -0.62, -0.47, 2.098, 0.0, -0.09, 2.31, b=0.01)
    m.box(pa("b5894f"), -0.633, -0.483, 2.27, 0.013, -0.077, 2.325, b=0.008)
    m.box(pa(RED), -0.34, -0.488, 2.1, -0.28, -0.074, 2.329)
    for i, col in enumerate((TEAL, CORAL, PLUM)):
        m.box(pa(col), 0.34 - 0.02 * i, -0.44 + 0.02 * i, 2.098 + i * 0.055, 0.78 + 0.02 * i, -0.1, 2.152 + i * 0.055, b=0.02)


def pencil(m, a, b, col):
    tube(m, pl(col), [a, b], 0.006, 6)
    d = [b[i] - a[i] for i in range(3)]
    ln = math.sqrt(sum(v * v for v in d))
    tip = [b[i] + d[i] / ln * 0.018 for i in range(3)]
    tube(m, pa("e8cfa0"), [b, tip], prof=[(0.0055 * math.cos(TAU * i / 6), 0.0055 * math.sin(TAU * i / 6)) for i in range(6)], caps=False)


@model("desk_kid", ao=0.5)
def desk_kid(m):
    """1.3 x 0.6, its top at 0.745: a jointed lamp, books, pencils, a globe and an open drawing pad (mark "pad")."""
    white = pl("f7f5ef")
    for x in (-0.61, 0.61):
        for y in (-0.555, -0.045):
            m.box(white, x - 0.025, y - 0.025, 0, x + 0.025, y + 0.025, 0.718, b=0.012)
    m.box(white, -0.6, -0.055, 0.5, 0.6, -0.035, 0.7, b=0.004)
    m.box(HONEY, -0.65, -0.6, 0.713, 0.65, 0, 0.745, b=0.01)
    m.box(pa(MINT), 0.2, -0.552, 0.45, 0.586, -0.056, 0.716, b=0.008)
    for z in (0.458, 0.586):
        m.box(white, 0.22, -0.568, z, 0.566, -0.546, z + 0.12, b=0.008)
        m.box(pl(CORAL), 0.34, -0.586, z + 0.055, 0.446, -0.564, z + 0.075, b=0.006)
    # the lamp
    m.lathe(pl(CORAL), [(0, 0.744), (0.078, 0.744), (0.08, 0.76), (0.05, 0.772), (0, 0.774)], 14, cx=-0.51, cy=-0.13)
    tube(m, pl(CORAL), [(-0.51, -0.13, 0.765), (-0.54, -0.11, 0.95), (-0.44, -0.16, 1.09)], 0.011, 8)
    for p in ((-0.54, -0.11, 0.95), (-0.44, -0.16, 1.09)):
        m.ball(CHROME, *p, 0.018, 10, 6)
    with m.at(-0.43, -0.17, 1.085, ry=-25, rx=12):
        m.lathe(pl(CORAL), [(0.09, -0.08), (0.045, -0.005), (0.02, 0.014), (0, 0.016)], 14)
        m.lathe(pl("fff4e0"), [(0.087, -0.079), (0.04, -0.012), (0, -0.005)], 14, inner=True)
        m.ball("lamp:ffe8b0", 0, 0, -0.045, 0.032, 10, 7)
    for i, (col, rz) in enumerate(((INDIGO, 3), (RED, -5), (GREEN, 8))):
        with m.at(-0.19, -0.13, 0.744 + i * 0.036, rz=rz):
            m.box(pa(col), -0.13 + 0.01 * i, -0.09, 0, 0.13 - 0.012 * i, 0.09, 0.036, b=0.005)
            m.box(pa("f4ecd8"), -0.12 + 0.01 * i, -0.094, 0.006, 0.12 - 0.012 * i, 0.084, 0.03)
            m.box(pa(col), -0.125 + 0.01 * i, -0.096, 0.0005, -0.11 + 0.01 * i, -0.086, 0.0355)
    cup(m, pl(YELLOW), 0.1, -0.11, 0.744, 0.044, 0.1, 12)
    for dx, dy, col in ((-0.04, 0, RED), (0.0, 0.035, GREEN), (0.038, -0.005, INDIGO), (0.008, -0.035, PLUM), (-0.022, 0.024, CORAL)):
        pencil(m, (0.1 - dx * 0.4, -0.11 - dy * 0.4, 0.766), (0.1 + dx * 0.95, -0.11 + dy * 0.95, 0.9), col)
    gx, gy, gz = 0.45, -0.17, 0.925
    m.lathe(WOODD, [(0, 0.744), (0.072, 0.744), (0.062, 0.766), (0.014, 0.774), (0.012, 0.81), (0, 0.81)], 18, cx=gx, cy=gy)

    def land(d):
        x, y, z = d
        v = math.sin(3.1 * x + 1.3) * math.sin(2.7 * y - 0.4) + math.sin(3.7 * z + 2.0 * x) * 0.55
        return 1 if v > 0.34 or z > 0.93 else 0

    patchy(m, gx, gy, gz, 0.108, 18, 12, (pl("3f93c8"), pl("86bc55")), land)
    arm = [(gx + 0.122 * math.cos(math.radians(a)), gy, gz + 0.122 * math.sin(math.radians(a))) for a in range(-110, 81, 19)]
    tube(m, GOLD, arm, 0.006, 5, up=(0, 1, 0))
    m.cyl(GOLD, gx, gy, 0.8, 0.007, 0.03, seg=6)
    m.cyl(GOLD, gx + 0.018, gy, gz + 0.1, 0.006, 0.02, seg=6)
    # the pad, open and empty for the game's drawing
    for x0, x1 in ((-0.28, -0.092), (-0.088, 0.1)):
        m.box(pa("fdfcf6"), x0, -0.54, 0.744, x1, -0.27, 0.753, b=0.002)
    for i in range(10):
        ring(m, CHROME, -0.09, -0.522 + i * 0.026, 0.751, 0.008, 0.0022, 6, 3, "y")
    with m.at(0.155, -0.42, 0.751, rz=14):
        m.cyl(pl(SKY), 0, -0.06, 0, 0.0075, 0.1, seg=8, axis="y")
        m.cyl(pl("3f93c8"), 0, 0.038, 0, 0.0075, 0.024, 0.001, seg=8, axis="y")
    m.mark("pad", -0.09, -0.405, 0.753)


@model("desk_chair", ao=0.45)
def desk_chair(m):
    """A child's chair, seat 0.42 wide with its top at 0.46."""
    white = pl("f7f5ef")
    for x in (-0.175, 0.175):
        tube(m, white, [(x * 1.06, -0.19, 0.004), (x * 0.95, -0.16, 0.425)], 0.022, 8)
    chair_back(m, white, pa(SKY), 0.86)
    m.box(white, -0.21, -0.205, 0.405, 0.21, 0.205, 0.438, b=0.012)
    m.box(pa(CORAL), -0.207, -0.21, 0.43, 0.207, 0.152, 0.46, b=0.014, seg=3)
    for x in (-0.176, 0.176):
        m.box(white, x - 0.01, -0.175, 0.16, x + 0.01, 0.17, 0.186)
    flat(m, pa(YELLOW), star(0, 0.82, 0.03, 0.014), 0.148, 0.16)


def book(m, x, w, h, z, col, k):
    """A book standing on a shelf: its spine with a band or two, no lettering."""
    m.box(pa(col), x, -0.248, z, x + w, -0.04, z + h, b=0.005)
    band = "f4ecdc" if col != "f4ecdc" else INDIGO
    for t in ((0.14, 0.8), (0.78,), (0.2, 0.26))[k % 3]:
        m.box(pa(band), x + 0.004, -0.251, z + h * t, x + w - 0.004, -0.246, z + h * t + 0.012)


@model("book_shelf", ao=0.5)
def book_shelf(m):
    """0.9 x 0.3 x 1.5: books, a robot and a model bus."""
    for x in (-0.433, 0.433):
        m.box(HONEY, x - 0.017, -0.3, 0, x + 0.017, -0.001, 1.496, b=0.006)
    m.box(pa(MINT), -0.425, -0.016, 0.02, 0.425, -0.002, 1.48)
    for z in (0.05, 0.41, 0.77, 1.13, 1.472):
        m.box(HONEY, -0.42, -0.296 if z < 1.4 else -0.3, z, 0.42, -0.012, z + 0.028, b=0.004)
    m.box(WOODD, -0.42, -0.27, 0, 0.42, -0.02, 0.052)
    for k, z in enumerate((0.077, 0.437, 0.797)):
        x = -0.412
        for i in range((13, 8, 10)[k]):
            w, h = 0.046 + 0.015 * ((i + k) % 3), 0.21 + 0.027 * ((i * 2 + k) % 4)
            if x + w > 0.4:
                break
            book(m, x, w, h, z, BRIGHT[(i * 3 + k) % 10] if (i + k) % 7 else "f4ecdc", i + k)
            x += w + 0.003
        if k == 1:  # two leaning, a ball and a little box beside them
            with m.at(x + 0.102, -0.15, z, ry=-22):
                m.box(pa(RED), -0.02, -0.092, 0, 0.022, 0.092, 0.25, b=0.005)
            m.box(pa(MUSTARD), 0.17, -0.24, z - 0.001, 0.39, -0.06, z + 0.13, b=0.012)
            m.box(pa("f4ecdc"), 0.165, -0.245, z + 0.11, 0.395, -0.055, z + 0.145, b=0.008)
        if k == 2 and x < 0.3:
            m.ball(pl(CORAL), x + 0.07, -0.15, z + 0.065, 0.065, 10, 7)
    # the robot
    z = 1.157
    tin, red = "metal:b9c0c6", pl(RED)
    for x in (-0.262, -0.178):
        m.box(red, x - 0.022, -0.21, z, x + 0.022, -0.13, z + 0.03, b=0.008)
        m.cyl(tin, x, -0.165, z + 0.025, 0.014, 0.04, seg=8)
    m.box(tin, -0.3, -0.22, z + 0.06, -0.14, -0.11, z + 0.19, b=0.018)
    m.box(pl(SKY), -0.265, -0.225, z + 0.095, -0.175, -0.216, z + 0.155)
    for i, col in enumerate((RED, YELLOW, GREEN)):
        m.cyl(pl(col), -0.245 + i * 0.025, -0.23, z + 0.112, 0.008, 0.008, seg=8, axis="y")
    m.cyl(tin, -0.22, -0.165, z + 0.185, 0.02, 0.02, seg=8)
    m.box(tin, -0.275, -0.215, z + 0.2, -0.165, -0.12, z + 0.28, b=0.02)
    for x in (-0.245, -0.195):
        m.cyl("lamp:8ae0ff", x, -0.224, z + 0.245, 0.016, 0.012, seg=10, axis="y")
    m.box(BLACK, -0.245, -0.219, z + 0.208, -0.195, -0.212, z + 0.22)
    m.cyl(tin, -0.22, -0.165, z + 0.278, 0.004, 0.03, seg=5)
    m.ball(red, -0.22, -0.165, z + 0.31, 0.012, 8, 5)
    for s in (-1, 1):
        x = -0.22 + s * 0.095
        tube(m, tin, [(-0.22 + s * 0.075, -0.165, z + 0.165), (x, -0.165, z + 0.15), (x + s * 0.008, -0.18, z + 0.085)], 0.014, 6)
        m.ball(red, x + s * 0.008, -0.18, z + 0.078, 0.019, 8, 5)
    # the bus
    m.box(pl(RED), 0.02, -0.235, z + 0.024, 0.37, -0.115, z + 0.175, b=0.025, seg=3)
    m.box(pl("f4f1e8"), 0.028, -0.239, z + 0.085, 0.362, -0.111, z + 0.098)
    for i in range(5):
        x = 0.045 + i * 0.062
        m.box(pl("bfe3f2"), x, -0.2405, z + 0.105, x + 0.048, -0.109, z + 0.152, b=0.004)
        m.box(pl("bfe3f2"), x, -0.2395, z + 0.045, x + 0.048, -0.11, z + 0.078, b=0.004)
    m.box(pl("bfe3f2"), 0.366, -0.22, z + 0.1, 0.372, -0.13, z + 0.155)
    for y in (-0.185,):
        m.box("lamp:fff1c0", 0.368, -0.215, z + 0.045, 0.373, -0.195, z + 0.065)
        m.box("lamp:fff1c0", 0.368, -0.155, z + 0.045, 0.373, -0.135, z + 0.065)
    for x in (0.085, 0.3):
        for y in (-0.242, -0.126):
            m.cyl(BLACK, x, y, z + 0.03, 0.031, 0.018, seg=10, b=0.004, axis="y")
            m.cyl(CHROME, x, y - (0.003 if y < -0.2 else -0.017), z + 0.03, 0.013, 0.004, seg=10, axis="y")


@model("kite_wall", ground=False, ao=0.15, wall=True)
def kite_wall(m):
    """A wau bulan on the wall, 0.9 wide: the crescent tail, broad wings, cut-paper flowers, tassels."""
    stick = WOODD
    for pts in ([(0, 0.02), (0, 1.04)], [(-0.4, 0.68), (0.4, 0.68)], [(-0.4, 0.3), (-0.2, 0.08), (0, 0.04), (0.2, 0.08), (0.4, 0.3)]):
        tube(m, stick, [(x, -0.007, z) for x, z in pts], 0.008, 5, up=(0, 1, 0))
    def crescent(rx, rz, cz, rx2, rz2, cz2, a0=188, a1=352, n=20):
        out = [(rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + rz * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
        return out + [(rx2 * math.cos(math.radians(a1 - (a1 - a0) * i / n)), cz2 + rz2 * math.sin(math.radians(a1 - (a1 - a0) * i / n))) for i in range(n + 1)]

    flat(m, pa("2f5fa8"), crescent(0.45, 0.45, 0.45, 0.35, 0.25, 0.485), -0.017, -0.006)
    flat(m, pa(YELLOW), crescent(0.425, 0.4, 0.45, 0.385, 0.29, 0.475, 196, 344), -0.02, -0.014)
    for i in range(7):
        a = math.radians(212 + i * 19.3)
        flat(m, pa("c8473a" if i % 2 == 0 else "f4ecdc"), disc(0.4 * math.cos(a), 0.45 + 0.34 * math.sin(a), 0.019, 8), -0.023, -0.017)
    half = [(0.06, 0.96), (0.19, 0.93), (0.33, 0.85), (0.45, 0.72), (0.43, 0.62), (0.34, 0.565), (0.22, 0.58), (0.12, 0.54), (0.075, 0.45), (0.045, 0.2)]
    wing = [(0.0, 0.98)] + half + [(-x, z) for x, z in reversed(half)]
    flat(m, pa(RED), wing, -0.02, -0.008)
    inner = [(x * 0.82, 0.73 + (z - 0.73) * 0.76) for x, z in wing]
    flat(m, pa("f4ecdc"), inner, -0.023, -0.016)
    core = [(x * 0.72, 0.735 + (z - 0.735) * 0.66) for x, z in wing]
    flat(m, pa(GREEN), core, -0.026, -0.019)
    for s in (-1, 1):
        for cx, cz, r, c1, c2 in ((0.19, 0.74, 0.07, YELLOW, RED), (0.34, 0.69, 0.042, "2f5fa8", YELLOW)):
            for i in range(6):
                a = TAU * i / 6
                flat(m, pa(c1), petal(s * cx + 0.012 * math.cos(a), cz + 0.012 * math.sin(a), a, r, r * 0.27, 8), -0.0295 - 0.0007 * (i % 2), -0.022)
            flat(m, pa(c2), disc(s * cx, cz, r * 0.3, 8), -0.033, -0.026)
    for i in range(8):
        a = TAU * i / 8 + math.pi / 8
        flat(m, pa(PINK), petal(0.02 * math.cos(a), 0.66 + 0.02 * math.sin(a), a, 0.1, 0.025, 8), -0.0305 - 0.0007 * (i % 2), -0.022)
    flat(m, pa(YELLOW), disc(0, 0.66, 0.035, 12), -0.035, -0.027)
    flat(m, pa("2f5fa8"), [(-0.016, 0.06), (0.016, 0.06), (0.022, 0.5), (0.012, 0.99), (-0.012, 0.99), (-0.022, 0.5)], -0.037, -0.012)
    flat(m, pa(MUSTARD), [(0, 1.12), (0.035, 1.06), (0.09, 1.04), (0.035, 1.0), (0.025, 0.965), (-0.025, 0.965), (-0.035, 1.0), (-0.09, 1.04), (-0.035, 1.06)], -0.03, -0.006)
    flat(m, pa(RED), disc(0, 1.04, 0.022, 8), -0.04, -0.028)
    for s in (-1, 1):
        for x, z in ((0.43, 0.63), (0.425, 0.39)):
            tube(m, pa("f4ecdc"), [(s * x, -0.012, z), (s * (x + 0.006), -0.014, z - 0.06)], 0.003, 4)
            m.lathe(pa(YELLOW if z > 0.5 else PINK), [(0, z - 0.14), (0.022, z - 0.125), (0.009, z - 0.07), (0.012, z - 0.055), (0, z - 0.045)], 8, cx=s * (x + 0.006), cy=-0.024)


@model("poster_space", ground=False, ao=0.15, wall=True)
def poster_space(m):
    """A framed picture of space, 0.6 x 0.45."""
    def c(x, y, r, n=14):
        return disc(x, y, r, n, 1.4)

    rocket = [(-0.075, -0.2), (0.075, -0.2), (0.075, 0.12), (0.045, 0.25), (0.0, 0.35), (-0.045, 0.25), (-0.075, 0.12)]
    layers = [[("e8735a", c(-0.27, 0.17, 0.11)), ("8cc4e2", c(0.29, -0.22, 0.075)), ("f7f5ef", rocket),
               ("c8473a", [(-0.15, -0.3), (-0.078, -0.2), (-0.078, -0.04)]), ("c8473a", [(0.078, -0.04), (0.078, -0.2), (0.15, -0.3)]),
               ("f2c440", [(-0.055, -0.2), (0.055, -0.2), (0.0, -0.4)])],
              [("e0a33a", [(-0.43, 0.11), (-0.4, 0.075), (-0.11, 0.24), (-0.14, 0.27)]), ("33568a", c(0.0, 0.08, 0.035)), ("f7f5ef", c(0.3, -0.19, 0.022, 10))]]
    layers[0] += [("f2c440", star(x, y, 0.045, 0.02)) for x, y in ((0.25, 0.27), (0.4, 0.07), (-0.34, -0.25), (-0.22, -0.05), (0.17, 0.05))]
    layers[0] += [("f7f5ef", c(x, y, 0.009, 6)) for x, y in ((-0.1, 0.38), (0.4, 0.38), (-0.42, -0.02), (0.22, -0.4), (-0.2, -0.38), (0.12, 0.3))]
    framed(m, 0, 0.225, 0.6, 0.45, pl("f7f5ef"), pa("1f2a5a"), layers)


@model("poster_animals", ground=False, ao=0.15, wall=True)
def poster_animals(m):
    """A framed picture of animals, 0.6 x 0.45: an elephant, a giraffe, a bird."""
    def c(x, y, r, n=12, sz=1.4):
        return disc(x, y, r, n, sz)

    grass = [(-0.5, -0.5), (0.5, -0.5), (0.5, -0.24), (0.25, -0.2), (0.0, -0.28), (-0.25, -0.22), (-0.5, -0.27)]
    body = [("8a8fb8", c(-0.2, -0.08, 0.15)), ("8a8fb8", [(-0.33, -0.34), (-0.27, -0.34), (-0.26, -0.12), (-0.32, -0.12)]),
            ("8a8fb8", [(-0.15, -0.34), (-0.09, -0.34), (-0.09, -0.14), (-0.15, -0.14)]),
            ("e0a33a", [(0.18, -0.35), (0.215, -0.35), (0.225, -0.14), (0.3, -0.14), (0.31, -0.35), (0.345, -0.35), (0.35, 0.0), (0.31, 0.02), (0.36, 0.28), (0.31, 0.29), (0.25, 0.03), (0.18, -0.02)])]
    heads = [("9ea3c8", c(-0.06, 0.04, 0.095)), ("9ea3c8", [(-0.0, 0.03), (0.035, -0.02), (0.035, -0.19), (0.075, -0.2), (0.07, -0.16), (0.062, -0.01), (0.03, 0.09)]),
             ("e0a33a", c(0.355, 0.3, 0.05, 10, 1.2))]
    bits = [("b5b0d0", c(-0.11, 0.03, 0.055, 10, 1.5)), ("8a4a2a", c(0.27, -0.06, 0.022, 7)), ("8a4a2a", c(0.305, 0.07, 0.018, 7)),
            ("8a4a2a", c(0.33, 0.18, 0.014, 6)), ("2b2f35", c(-0.035, 0.08, 0.014, 6)), ("2b2f35", c(0.37, 0.32, 0.012, 6))]
    sky = [("8fb06a", grass), ("f7d25a", c(-0.33, 0.3, 0.08)), ("e8735a", c(0.02, 0.31, 0.045)), ("e8735a", [(0.05, 0.31), (0.1, 0.34), (0.1, 0.27)])]
    framed(m, 0, 0.225, 0.6, 0.45, WOOD, pa("9fd0ea"), [sky, body, heads, bits])


@model("bunting", ground=False, ao=0.1, wall=True)
def bunting(m):
    """2.4 of bunting on two nails; z = 0 is the lowest flag's point."""
    def zs(x):
        return 0.2 + 0.11 * (x / 1.2) ** 2

    tube(m, pa("f4ecdc"), [(-1.2 + 0.1 * i, -0.012, zs(-1.2 + 0.1 * i)) for i in range(25)], 0.0055, 5, up=(0, 1, 0))
    for x in (-1.2, 1.2):
        m.cyl(STEEL, x, -0.024, zs(x), 0.008, 0.024, seg=8, axis="y")
        m.cyl(STEEL, x, -0.03, zs(x), 0.014, 0.007, seg=10, axis="y")
    cols = (RED, YELLOW, TEAL, CORAL, INDIGO, GREEN, PINK)
    for i in range(11):
        x = -1.1 + i * 0.22
        a, b = x - 0.088, x + 0.088
        tip = zs(x) - 0.2
        flat(m, pa(cols[i % 7]), [(a, zs(a) - 0.003), (x, zs(x) - 0.003), (b, zs(b) - 0.003), (x, tip)], -0.018, -0.01)
        flat(m, pa("f4ecdc"), disc(x, zs(x) - 0.065, 0.022, 8) if i % 2 else star(x, zs(x) - 0.065, 0.03, 0.014), -0.021, -0.015)


@model("football", ao=0.3)
def football(m):
    """A football 0.22 across: twelve dark five-sided patches."""
    # the twelve corners of the first icosahedron keep five faces each
    icopatch(m, 0, 0, 0.11, 0.11, (WHITE, pl("2b2f35")), lambda f: int(any(len(v.link_faces) == 5 for v in f.verts)))


@model("school_bag", ao=0.45)
def school_bag(m):
    """A school bag standing by the wall, 0.32 wide, 0.42 high."""
    blue, coral = pa(INDIGO), pa(CORAL)
    m.box(blue, -0.16, -0.19, 0, 0.16, -0.035, 0.385, b=0.055, seg=3)
    m.box(coral, -0.122, -0.228, 0.025, 0.122, -0.172, 0.2, b=0.026, seg=3)
    tube(m, pa("f4ecdc"), [(-0.085, -0.232, 0.172), (0.085, -0.232, 0.172)], 0.0055, 5)
    tube(m, pa("f4ecdc"), [(x, -0.193, z) for x, z in ((-0.125, 0.23), (-0.11, 0.3), (-0.06, 0.335), (0.06, 0.335), (0.11, 0.3), (0.125, 0.23))], 0.0055, 5, up=(0, 1, 0))
    tube(m, coral, [(-0.05, -0.11, 0.375), (-0.04, -0.11, 0.412), (0.04, -0.11, 0.412), (0.05, -0.11, 0.375)], 0.013, 7)
    for x in (-0.085, 0.085):
        tube(m, coral, [(x * 0.6, -0.055, 0.355), (x, -0.028, 0.34), (x * 1.15, -0.023, 0.2), (x * 1.05, -0.026, 0.06), (x, -0.05, 0.035)], prof=[(-0.02, -0.008), (0.02, -0.008), (0.02, 0.008), (-0.02, 0.008)], up=(0, 1, 0))
    flat(m, pa(YELLOW), star(0, 0.095, 0.042, 0.019), -0.235, -0.222)
    tube(m, CHROME, [(0.085, -0.233, 0.172), (0.125, -0.238, 0.14), (0.132, -0.238, 0.115)], 0.0035, 4)
    m.ball(pl(YELLOW), 0.134, -0.238, 0.098, 0.022, 10, 7)
    m.cyl(pl(TEAL), 0.163, -0.11, 0.05, 0.026, 0.16, seg=14, b=0.008)
    m.cyl(pl("f7f5ef"), 0.163, -0.11, 0.208, 0.016, 0.028, seg=10, b=0.004)
    m.box(blue, 0.14, -0.142, 0.04, 0.19, -0.078, 0.11, b=0.012)


@model("night_lamp", ao=0.2)
def night_lamp(m):
    """A moon that glows, on a wooden foot."""
    m.lathe(WOOD, [(0, 0), (0.092, 0), (0.095, 0.012), (0.072, 0.034), (0.05, 0.038), (0, 0.04)], 24, cy=-0.122)
    spots = [(-0.35, -0.85, 0.4, 0.3), (0.4, -0.9, -0.1, 0.22), (-0.6, -0.65, -0.35, 0.18), (0.55, -0.45, 0.65, 0.26), (-0.8, 0.3, 0.4, 0.3), (0.3, 0.8, 0.3, 0.35), (0.9, 0.2, -0.3, 0.22)]

    spots = [Vector(v[:3]).normalized() for v in spots]

    def which(f):  # a crater is the faces round one corner of the sphere
        return int(any(v.co.normalized().dot(d) > math.cos(0.17) for v in f.verts for d in spots))

    icopatch(m, 0, -0.122, 0.153, 0.121, ("lamp:fff1bf", "lamp:f2d98e"), which)


@model("rug_star", ao=0.05)
def rug_star(m):
    """A star rug 1.4 across, 1.5 cm, with a smiling middle."""
    def s(r0, r1):
        return star(0, 0, r0, r1)

    m.prism(pa(INDIGO), s(0.74, 0.42), 0, 0.006, plane="xy", holes=(s(0.6, 0.34),))
    m.prism(pa(YELLOW), s(0.64, 0.365), 0.005, 0.009, plane="xy")
    m.prism(pa(CORAL), circle(0.235, 28), 0.008, 0.012, plane="xy")
    for x in (-0.078, 0.078):
        m.prism(pa("2b2f55"), [(x + u, 0.05 + v) for u, v in circle(0.027, 10)], 0.011, 0.015, plane="xy")
    m.prism(pa("fbf3dc"), arc(0, 0.0, 0.12, 215, 325, 12) + arc(0, 0.0, 0.092, 325, 215, 12), 0.011, 0.015, plane="xy")
    for k in range(5):
        a = math.pi / 2 + k * TAU / 5
        for r, rr in ((0.47, 0.035), (0.365, 0.022)):
            m.prism(pa("fbf3dc"), [(r * math.cos(a) + u, r * math.sin(a) + v) for u, v in circle(rr, 8)], 0.008, 0.012, plane="xy")


# ============================================================================================== bathroom
@model("bath_dress", ground=False, ao=0.3)
def bath_dress(m):
    """0.9 wide on a bathroom wall: a shelf of bottles and toothbrush cups over a rail with two towels; z = 0 is the lower
    towel's hem."""
    m.box(HONEY, -0.45, -0.17, 0.78, 0.45, 0, 0.808, b=0.007)
    for x in (-0.38, 0.38):
        m.box(STEEL, x - 0.012, -0.13, 0.755, x + 0.012, -0.0, 0.782)
        m.box(STEEL, x - 0.014, -0.012, 0.69, x + 0.014, 0, 0.758, b=0.003)
    for x, r, h, col, cap in ((-0.35, 0.045, 0.17, TEAL, "f7f5ef"), (-0.235, 0.038, 0.13, CORAL, "f7f5ef"), (-0.125, 0.034, 0.15, "f4f1e8", PINK)):
        z = 0.807
        m.lathe(pl(col), [(0, z), (r, z), (r, z + h), (r * 0.45, z + h + 0.025), (r * 0.45, z + h + 0.035), (0, z + h + 0.035)], 14, cx=x, cy=-0.085)
        m.cyl(pl(cap), x, -0.085, z + h + 0.033, r * 0.5, 0.028, seg=10, b=0.004)
        ring(m, pl(cap), x, -0.085, z + h * 0.5, r + 0.001, 0.008, 12, 4)
    m.box(pl("f7f5ef"), -0.055, -0.14, 0.806, 0.04, -0.06, 0.818, b=0.004)
    m.box(pa(PINK), -0.04, -0.128, 0.816, 0.026, -0.072, 0.842, b=0.012)
    for x, col, brushes in ((0.14, YELLOW, (RED, INDIGO)), (0.27, PINK, (GREEN,))):
        cup(m, pl(col), x, -0.085, 0.807, 0.042, 0.09, 14)
        for k, b in enumerate(brushes):
            tx = x + (-0.028 if k == 0 else 0.03)
            tube(m, pl(b), [(x - (tx - x) * 0.3, -0.085, 0.827), (tx, -0.085, 0.975)], 0.0065, 5)
            m.box(pl("f7f5ef"), tx - 0.009, -0.112, 0.958, tx + 0.009, -0.082, 0.982, b=0.003)
    cup(m, pl(SKY), 0.385, -0.085, 0.807, 0.036, 0.075, 12)
    tube(m, pl(CORAL), [(0.385, -0.085, 0.83), (0.41, -0.085, 0.93)], 0.007, 5)
    for x in (-0.43, 0.43):
        m.box(CHROME, x - 0.012, -0.092, 0.528, x + 0.012, -0.0, 0.552, b=0.006)
        m.cyl(CHROME, x, -0.012, 0.54, 0.028, 0.012, seg=12, axis="y")
    m.cyl(CHROME, -0.43, -0.08, 0.54, 0.011, 0.86, seg=10, axis="x")
    for x0, x1, col, stripe, hem in ((-0.35, -0.05, SKY, "f7f5ef", 0.0), (0.06, 0.35, PINK, "f7f5ef", 0.1)):
        towel(m, x0, x1, col, stripe, -0.08, 0.54, 0.54 - hem, 0.42 - hem)


@model("wash_pail", ao=0.4)
def wash_pail(m):
    """A pail of water with a dipper."""
    blue = pl(SKY)
    m.lathe(blue, [(0, 0), (0.128, 0), (0.134, 0.012), (0.166, 0.29), (0.154, 0.294)], 28)
    m.lathe(blue, [(0.154, 0.294), (0.126, 0.035), (0, 0.03)], 28, inner=True)
    ring(m, blue, 0, 0, 0.29, 0.163, 0.008, 28, 5)
    ring(m, pl("6fb0d8"), 0, 0, 0.1, 0.144, 0.005, 28, 4)
    m.lathe(pl("a9dcf0"), [(0.152, 0.236), (0.08, 0.242), (0, 0.24)], 28)
    bail = [(-0.166 * math.cos(math.pi * i / 12), 0.168 * math.sin(math.pi * i / 12), 0.268 - 0.1 * math.sin(math.pi * i / 12)) for i in range(13)]
    tube(m, CHROME, bail, 0.0055, 5)
    for s in (-1, 1):
        m.cyl(blue, s * 0.162 - 0.014, 0, 0.268, 0.018, 0.028, seg=10, axis="x")
    with m.at(0.052, -0.04, 0.228, ry=-9):
        cup(m, pl(CORAL), 0, 0, 0, 0.068, 0.085, 18)
        tube(m, pl(CORAL), [(0.058, 0, 0.072), (0.11, 0, 0.078), (0.215, 0, 0.082)], 0.012, 6)
        ring(m, pl(CORAL), 0.228, 0, 0.082, 0.015, 0.006, 10, 4, "z")
