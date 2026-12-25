"""Ta'if (PLAY-036), the town on the mountain edge: the white palace-museum and its exhibits, a cream arched mansion,
the miqat stop, the cable car, the rose terraces and rose-water house, the old souq lane, the viewpoint and the mountain.
From the reference page (features/kampung-quest-towns/reference/reference.png); the front view is the authority.
No lettering, no sacred words and no living beings in the ornament. Front to -Y, z = 0 is the foot."""
import math

import bmesh
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

from envkit import TAU, arch_outline, model, rrect

WHITE, TRIM, STONE = "plaster:f3f0e8", "plaster:fbf8f1", "marble:e4dccb"
TIMBER, TIMBER_L, TIMBER_D = "wood:4f311f", "wood:704a2e", "wood:35200f"
GOLD, BRASS, COPPER, COPPER_D = "gold:d3a23c", "gold:c9973f", "metal:c8743a", "metal:8f4a24"
CREAM, CREAM_L, CREAM_T = "plaster:dcc39a", "plaster:e5cda8", "plaster:f0e0c0"
SAND, SAND_D, SAND_L = "limestone:d2ae7c", "limestone:8b6a45", "limestone:ddc093"
IRON, CONC, DARK = "metal:6b7176", "concrete:bdb6a8", "dark:2e2620"
ROSE, ROSE_L, ROSE_D = "paint:e86f98", "paint:f4a6c0", "paint:cf4f7c"
LEAF, LEAF_D, LEAF_L = "leaf:4f8a44", "leaf:3f7238", "leaf:6aa04c"
RED, RED_D, ROOF = "paint:d4503a", "paint:a83b2a", "paint:8e3f38"


# ---------------------------------------------------------------------- helpers
def poly(m, mat, pts):
    """One flat face; anticlockwise from the side it is seen from."""
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in pts])
    m.add(bm, mat, recalc=False)


def panel(m, mat, pts, y):
    """A flat face at depth y facing -Y, from an anticlockwise (x, z) outline."""
    poly(m, mat, [(x, y, z) for x, z in pts])


def strip(m, mat, a, b):
    """Quads between two lines of equal length: (a[i], a[i+1], b[i+1], b[i])."""
    bm = bmesh.new()
    va, vb = [bm.verts.new(p) for p in a], [bm.verts.new(p) for p in b]
    for i in range(len(a) - 1):
        bm.faces.new((va[i], va[i + 1], vb[i + 1], vb[i]))
    m.add(bm, mat, recalc=False)


def nbox(m, mat, x0, y0, z0, x1, y1, z1, skip="+y"):
    """A box without the faces nothing can see ("+y" the back, "-z" the underside ...)."""
    c = lambda i, j, k: ((x0, x1)[i], (y0, y1)[j], (z0, z1)[k])  # noqa: E731
    faces = {"-y": (c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1)), "+y": (c(1, 1, 0), c(0, 1, 0), c(0, 1, 1), c(1, 1, 1)),
             "-x": (c(0, 1, 0), c(0, 0, 0), c(0, 0, 1), c(0, 1, 1)), "+x": (c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), c(1, 0, 1)),
             "+z": (c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1)), "-z": (c(0, 1, 0), c(1, 1, 0), c(1, 0, 0), c(0, 0, 0))}
    bm = bmesh.new()
    vs = {}
    for k, f in faces.items():
        if k not in skip.split():
            bm.faces.new([vs.setdefault(p, bm.verts.new(p)) if p not in vs else vs[p] for p in f])
    m.add(bm, mat, recalc=False)


def arch_line(cx, z0, r, spring, n):
    """The open line of a round-headed opening: up the right side, over, down the left."""
    return [(cx + r, z0)] + [(cx + r * math.cos(math.pi * i / (2 * n)), spring + r * math.sin(math.pi * i / (2 * n))) for i in range(2 * n + 1)] + [(cx - r, z0)]


def surround(m, mat, cx, y, z0, w, h, fw, depth, n=3, back=0.012):
    """A sloped moulding and its reveal round a round-headed opening w wide and h high, on the wall face y."""
    spring, r = z0 + h - w / 2, w / 2
    out = [(x, y - 0.004, z) for x, z in arch_line(cx, z0, r + fw, spring, n)]
    inn = [(x, y - depth, z) for x, z in arch_line(cx, z0, r, spring, n)]
    deep = [(x, y - back, z) for x, z in arch_line(cx, z0, r, spring, n)]
    strip(m, mat, out, inn)
    strip(m, mat, inn, deep)


def shutters(m, cx, y, z0, w, h, n=3, louvres=2, frame=TRIM, fw=0.08, depth=0.08):
    """An arched pair of dark shutters in its moulding, on the wall face y."""
    spring = z0 + h - w / 2
    surround(m, frame, cx, y, z0, w, h, fw, depth, n)
    panel(m, TIMBER, arch_line(cx, z0, w / 2, spring, n), y - 0.012)
    for i in range(louvres):
        z = z0 + (spring - z0) * (i + 0.7) / (louvres + 0.4)
        panel(m, TIMBER_L, [(cx - w / 2 + 0.07, z), (cx + w / 2 - 0.07, z), (cx + w / 2 - 0.07, z + 0.14), (cx - w / 2 + 0.07, z + 0.14)], y - 0.019)
    panel(m, TIMBER_D, [(cx - 0.025, z0), (cx + 0.025, z0), (cx + 0.025, z0 + h - 0.02), (cx - 0.025, z0 + h - 0.02)], y - 0.026)
    panel(m, TIMBER_D, [(cx - w / 2, spring - 0.04), (cx + w / 2, spring - 0.04), (cx + w / 2, spring + 0.04), (cx - w / 2, spring + 0.04)], y - 0.033)


def lump(m, mat, c, r, sub=2, jit=0.18, seed=0.0, flat=None):
    """An uneven ball (20 faces at sub 1, 80 at 2, 320 at 3)."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        k = 1 + jit * noise.noise(v.co * 1.7 + Vector((seed, seed * 1.3, seed * 0.7)))
        v.co = Vector((c[0] + v.co.x * r[0] * k, c[1] + v.co.y * r[1] * k, c[2] + v.co.z * r[2] * k))
        if flat is not None and v.co.z < flat:
            v.co.z = flat
    m.add(bm, mat)


def rose(m, x, y, z, r, i, n=(0, 0, 1)):
    """One rose head seen from its front: a cupped ring of petals round a darker heart, facing along n."""
    n = Vector(n).normalized()
    u = n.orthogonal().normalized()
    v = n.cross(u)
    c = Vector((x, y, z))
    rim = [c + (u * math.cos(TAU * k / 6 + i) + v * math.sin(TAU * k / 6 + i)) * r for k in range(6)]
    top = c + n * r * 0.5
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in rim]
    mid = bm.verts.new(top)
    for k in range(6):
        bm.faces.new((vs[k], vs[(k + 1) % 6], mid))
    m.add(bm, (ROSE, ROSE_L, ROSE)[i % 3], recalc=False)
    poly(m, ROSE_D, [top + n * 0.006 + (u * math.cos(TAU * k / 3 + i) + v * math.sin(TAU * k / 3 + i)) * r * 0.42 for k in range(3)])


def skin(m, parts, centre, d, sink=0.02):
    """The point just under the outer surface of the last `parts` parts, seen from `centre` in direction d."""
    d, far = Vector(d).normalized(), None
    for p in m.parts[-parts:]:
        tree = BVHTree.FromPolygons([tuple(v) for v in p["v"]], [tuple(int(i) for i in f) for f in p["f"]], all_triangles=True)
        hit = tree.ray_cast(Vector(centre) + d * 4, -d)[0]
        if hit is not None and (far is None or (hit - Vector(centre)).dot(d) > (far - Vector(centre)).dot(d)):
            far = hit
    return None if far is None else far - d * sink


def petal(m, x, y, z, r, a, mat):
    """One loose petal lying almost flat."""
    c, s = math.cos(a) * r, math.sin(a) * r
    poly(m, mat, [(x - c, y - s, z), (x + s * 0.6, y - c * 0.6, z + r * 0.15), (x + c, y + s, z + r * 0.3), (x - s * 0.6, y + c * 0.6, z + r * 0.15)])


def ring(r, z, n=14, cx=0.0, cy=0.0):
    """Points round a level circle."""
    return [(cx + r * math.cos(TAU * i / n), cy + r * math.sin(TAU * i / n), z) for i in range(n)]


# ---------------------------------------------------------------------- the palace
@model("tf_window", ground=False, ao=0.5, ao_gain=0.6)
def tf_window(m):
    """An arched shuttered window, 1.15 x 2.6 m; z = 0 is the foot of its sill, the wall face at y = 0."""
    shutters(m, 0, 0, 0.1, 0.96, 2.42, fw=0.08)
    nbox(m, TRIM, -0.575, -0.14, 0.0, 0.575, 0.0, 0.1)


@model("tf_crest", ground=False, ao=0.4, ao_gain=0.5)
def tf_crest(m):
    """One leaf of the roof crest, 1.1 m wide, 0.6 m high, 0.14 m thick."""
    pts = [(-0.55, 0), (0.55, 0), (0.36, 0.36), (0, 0.6), (-0.36, 0.36)]
    panel(m, TRIM, pts, -0.07)
    panel(m, TRIM, [(-x, z) for x, z in pts], 0.07)
    line = pts[1:] + [pts[0]]
    strip(m, TRIM, [(x, -0.07, z) for x, z in line], [(x, 0.07, z) for x, z in line])


def crest_run(m, x0, x1, y, z, rz=0):
    """Crest leaves along x0..x1 at depth y, the whole run turned rz round the middle."""
    n = max(1, round((x1 - x0) / 1.11))
    w = (x1 - x0) / n
    with m.at(rz=rz):
        for i in range(n):
            m.use("tf_crest", x0 + w * (i + 0.5), y, z, sx=w / 1.1)


def lattice(m, hw, y, z0, z1, depth, n):
    """A tall carved timber bay standing `depth` out of the wall face y: upright slats in a heavy frame."""
    nbox(m, TIMBER, -hw, y - depth, z0, hw, y, z1)
    f = y - depth
    w = (2 * hw - 0.36) / n
    for i in range(n):
        x = -hw + 0.18 + w * (i + 0.5)
        nbox(m, TIMBER_L, x - w * 0.33, f - 0.05, z0 + 0.45, x + w * 0.33, f, z1 - 0.4)
    for z in (z0 + 0.25, z0 + (z1 - z0) * 0.3, z1 - 0.4):
        nbox(m, TIMBER_D, -hw, f - 0.09, z, hw, f, z + 0.14)
    nbox(m, TIMBER_D, -hw - 0.18, f - 0.18, z1, hw + 0.18, y, z1 + 0.22)
    nbox(m, TIMBER_D, -hw - 0.08, f - 0.08, z0 - 0.02, hw + 0.08, y, z0 + 0.14)


def balcony(m, y, z):
    """A timber balcony 7.2 m long on the face y, its floor top at z, with a rail of upright bars."""
    nbox(m, TIMBER, -3.6, y - 0.75, z - 0.3, 3.6, y + 0.02, z, skip="+y")
    for k in range(17):
        x = -3.54 + k * 7.08 / 16
        nbox(m, TIMBER_D, x - 0.035, y - 0.73, z, x + 0.035, y - 0.66, z + 0.92, skip="+y -z +z")
    nbox(m, TIMBER_D, -3.6, y - 0.76, z + 0.9, 3.6, y - 0.63, z + 1.0, skip="")
    for s in (-1, 1):
        nbox(m, TIMBER_D, s * 3.55 - 0.05, y - 0.66, z + 0.9, s * 3.55 + 0.05, y, z + 0.99, skip="+y")
    for x in (-3.3, -1.6, 0, 1.6, 3.3):
        m.prism(TIMBER_D, [(y - 0.62, z - 0.29), (y + 0.02, z - 0.55), (y + 0.02, z - 0.29)], x - 0.09, x + 0.09, plane="yz")


@model("tf_palace", ao=1.6, ao_gain=0.6)
def tf_palace(m):
    """The white palace-museum: 26 x 22 m, wings 17 m, centre 18.6 m. The ground floor is an open shell (walls 0.4 m,
    ceiling 4.6 m) with a doorway 3 x 3.9 m in the front; the game furnishes it."""
    w, fy, cy, by, ceil = 13.0, -10.6, -11.0, 11.0, 4.6
    # the ground floor: the middle wall with its arched doorway, then the wings, sides and back as one C
    head = [(1.5 * math.cos(math.pi * i / 16), 2.4 + 1.5 * math.sin(math.pi * i / 16)) for i in range(17)]
    m.prism(WHITE, [(1.5, 0), (4, 0), (4, ceil), (-4, ceil), (-4, 0), (-1.5, 0)] + head[::-1], cy, fy + 0.005)
    m.prism(WHITE, [(3.6, fy), (w, fy), (w, by), (-w, by), (-w, fy), (-3.6, fy), (-3.6, fy + 0.4), (-w + 0.4, fy + 0.4),
                    (-w + 0.4, by - 0.4), (w - 0.4, by - 0.4), (w - 0.4, fy + 0.4), (3.6, fy + 0.4)], 0, ceil, plane="xy")
    # the upper floors and the raised middle
    m.box(WHITE, -w, fy, ceil, w, by, 16.9)
    m.prism(WHITE, [(cy, ceil), (fy + 0.005, ceil), (fy + 0.005, 16.9), (-7.0, 16.9), (-7.0, 18.45), (cy, 18.45)], -4, 4, plane="yz")
    m.box(TRIM, -w - 0.3, fy - 0.3, 16.75, w + 0.3, by + 0.3, 17.1)
    m.box(TRIM, -4.25, cy - 0.25, 18.3, 4.25, -6.75, 18.65)
    # the leaf crest
    for s in (-1, 1):
        a, b = sorted((s * 4.25, s * (w + 0.3)))
        crest_run(m, a, b, fy - 0.2, 17.095)
    crest_run(m, fy - 0.2, by + 0.3, -(w + 0.2), 17.095, rz=90)
    crest_run(m, -(by + 0.3), -(fy - 0.2), -(w + 0.2), 17.095, rz=-90)
    crest_run(m, -w - 0.3, w + 0.3, -(by + 0.2), 17.095, rz=180)
    crest_run(m, -4.25, 4.25, cy - 0.15, 18.645)
    crest_run(m, -4.25, 4.25, 6.88, 18.645, rz=180)
    crest_run(m, cy - 0.15, -6.75, -4.13, 18.645, rz=90)
    crest_run(m, 6.75, -(cy - 0.15), -4.13, 18.645, rz=-90)
    # front wings: a triple and a single on each floor
    sills = (1.15, 5.25, 9.35, 13.45)
    for s in (-1, 1):
        for k, z in enumerate(sills):
            for x in (11.33, 9.53, 7.72):
                m.use("tf_window", s * x, fy, z)
            m.use("tf_window", s * 5.33, fy, z + (0.5 if k % 2 else 0))
    # pilasters with golden capitals
    for s in (-1, 1):
        a, b = sorted((s * 12.45, s * 13.07))
        for y0, y1 in ((fy - 0.07, fy + 0.55), (by - 0.55, by + 0.07)):
            m.box(TRIM, a, y0, 0, b, y1, 16.76)
            for z in (4.12, 8.2):
                m.box(GOLD, a - 0.05, y0 - 0.05, z, b + 0.05, y1 + 0.05, z + 0.45, b=0.0)
        a, b = sorted((s * 3.72, s * 4.06))
        nbox(m, TRIM, a, cy - 0.08, 0, b, cy, 18.31)
        for z in (4.12, 8.2):
            nbox(m, GOLD, a - 0.07, cy - 0.14, z, b + 0.07, cy, z + 0.45)
    # the middle: door surround, small windows, two balconies, the arches and the tall bay
    surround(m, STONE, 0, cy, 0, 3.0, 3.9, 0.28, 0.16, n=8, back=0.004)
    out = [(x, cy - 0.175, z) for x, z in arch_line(0, 0, 1.62, 2.4, 8)]
    strip(m, GOLD, out, [(x, cy - 0.175, z) for x, z in arch_line(0, 0, 1.5, 2.4, 8)])
    fan = [(1.5 * math.cos(math.pi * i / 16), 2.4 + 1.5 * math.sin(math.pi * i / 16)) for i in range(17)]
    fan += [(1.5 * math.cos(math.pi * i / 16), 2.4 + 1.2 * math.sin(math.pi * i / 16)) for i in range(15, 0, -1)]
    m.prism(TIMBER_D, fan, fy - 0.06, fy - 0.005)
    for s in (-1, 1):
        m.use("tf_window", s * 2.75, cy, 0.95, sz=0.9)
        shutters(m, s * 2.45, cy, 4.75, 1.3, 3.4, louvres=2)
    shutters(m, 0, cy, 4.75, 2.6, 4.1, n=6, louvres=3, frame=STONE, fw=0.12, depth=0.12)
    balcony(m, cy, 4.75)
    balcony(m, cy, 9.55)
    lattice(m, 1.8, cy, 9.55, 17.65, 0.45, 9)
    # the sides: the same rhythm round one wide bay over a shut arched door
    for side in (-1, 1):
        with m.at(side * w, 0, 0, rz=side * 90):
            for z in sills:
                for x in (5.5, 7.3, 9.1):
                    for t in (-1, 1):
                        m.use("tf_window", t * x, 0, z)
            lattice(m, 2.38, 0, 4.8, 16.2, 0.45, 11)
            for x in (-1.9, 0, 1.9):
                m.prism(TIMBER_D, [(-0.42, 4.79), (0.02, 4.45), (0.02, 4.79)], x - 0.12, x + 0.12, plane="yz")
            shutters(m, 0, 0, 0, 2.8, 4.1, n=5, louvres=0, frame=GOLD, fw=0.12, depth=0.1)
    with m.at(0, by, 0, rz=180):
        for z in sills:
            for x in (-9.0, -4.5, 4.5, 9.0):
                m.use("tf_window", x, 0, z)
    m.mark("door", 0, cy, 0)
    m.mark("door_l", -1.5, fy + 0.05, 0)  # hinges of the two leaves (the right one turned 180 degrees)
    m.mark("door_r", 1.5, fy + 0.05, 0)
    m.mark("inside", 0, 0, 0)
    m.mark("ceiling", 0, 0, ceil)


@model("tf_palace_door", ao=0.4, ao_gain=0.6)
def tf_palace_door(m):
    """One leaf of the palace door, 1.5 x 3.6 m, hinge on x = 0, the same from both sides; its top follows the arch."""
    top = [(1.5 - 1.5 * math.cos(math.pi / 2 * i / 8), 2.4 + 1.2 * math.sin(math.pi / 2 * i / 8)) for i in range(9)]
    m.prism(TIMBER, [(0.004, 0), (1.496, 0)] + [(1.496, 3.6)] + [(max(0.004, x), z) for x, z in top[::-1][1:]], -0.04, 0.04)
    for s in (-1, 1):
        for z0, z1 in ((0.18, 0.95), (1.12, 1.98), (2.14, 2.5)):
            nbox(m, TIMBER_L, 0.18, min(0, s * 0.065), z0, 1.32, max(0, s * 0.065), z1, skip="+y" if s < 0 else "-y")
            y = s * 0.072
            cx, cz, q = 0.75, (z0 + z1) / 2, min(0.26, (z1 - z0) * 0.4)
            d = [(cx - q, cz), (cx, cz - q), (cx + q, cz), (cx, cz + q)]
            panel(m, TIMBER_D, d if s < 0 else d[::-1], y)
        for i in range(5):  # studs
            m.cyl(GOLD, 0.2 + i * 0.275, 0.04 if s > 0 else -0.065, 1.03, 0.028, 0.025, seg=5, axis="y")
        m.sweep(GOLD, [(1.3 + 0.07 * math.cos(TAU * i / 8), s * 0.085, 1.28 + 0.07 * math.sin(TAU * i / 8)) for i in range(8)], 0.014, 4, closed=True, up=(0, 1, 0))
        m.cyl(GOLD, 1.3, -0.092 if s < 0 else 0.04, 1.35, 0.03, 0.052, seg=6, axis="y")


@model("tf_palace_fence", ao=0.6)
def tf_palace_fence(m):
    """3 m of the white garden fence with vase-shaped balusters, 1.4 m high."""
    m.box(STONE, -1.5, -0.18, 0, 1.5, 0.18, 0.25)
    m.box(TRIM, -1.5, -0.15, 1.16, 1.5, 0.15, 1.3)
    m.box(WHITE, -1.492, -0.17, 0.2, -1.18, 0.17, 1.32)
    m.box(TRIM, -1.5, -0.2, 1.31, -1.14, 0.2, 1.4)
    for i in range(6):
        m.lathe(TRIM, [(0.07, 0.24), (0.05, 0.34), (0.13, 0.52), (0.11, 0.68), (0.045, 0.94), (0.05, 1.04), (0.085, 1.17)], 6, cx=-0.92 + i * 0.42)


@model("tf_fountain", ao=0.8)
def tf_fountain(m):
    """A round stone fountain, 3 m across; the water stands at 0.45 m."""
    m.lathe(STONE, [(1.42, 0), (1.42, 0.42), (1.5, 0.48), (1.5, 0.56), (1.24, 0.56), (1.24, 0.3), (0.2, 0.3)], 24)
    m.lathe("pane:6fbccc", [(1.245, 0.445), (0.0, 0.45)], 24, inner=True)
    m.lathe(TRIM, [(0.34, 0.3), (0.3, 0.55), (0.13, 0.75), (0.17, 0.95), (0.12, 1.02), (0.55, 1.14), (0.6, 1.22), (0.5, 1.22), (0.1, 1.12), (0.08, 1.3), (0.13, 1.4), (0, 1.52)], 12)
    m.mark("water", 0, 0, 0.45)
    m.mark("spout", 0, 0, 1.52)


# ---------------------------------------------------------------------- the museum
@model("tf_showcase", ao=0.5, ao_gain=0.6)
def tf_showcase(m):
    """A glass museum case 1.4 x 0.7 x 1.5 m; an exhibit stands on its velvet at 0.78 m."""
    for x in (-0.66, 0.66):
        for y in (-0.31, 0.31):
            m.box(TIMBER_D, x - 0.04, y - 0.04, 0, x + 0.04, y + 0.04, 0.16)
    m.box(TIMBER, -0.7, -0.35, 0.15, 0.7, 0.35, 0.74, b=0.015)
    for x in (-0.33, 0.33):
        nbox(m, TIMBER_L, x - 0.27, -0.365, 0.24, x + 0.27, -0.35, 0.64)
    m.box("paint:8a2f3c", -0.64, -0.29, 0.735, 0.64, 0.29, 0.78)
    for x in (-0.68, 0.68):
        for y in (-0.33, 0.33):
            m.box(BRASS, x - 0.018, y - 0.018, 0.735, x + 0.018, y + 0.018, 1.45)
    nbox(m, "glass:bfe0ea", -0.672, -0.33, 0.74, 0.672, 0.33, 1.45, skip="+z -z")
    for y in (-0.33, 0.33):
        nbox(m, TIMBER, -0.7, y - 0.025, 1.44, 0.7, y + 0.025, 1.5, skip="")
    for x in (-0.675, 0.675):
        nbox(m, TIMBER, x - 0.025, -0.305, 1.44, x + 0.025, 0.305, 1.5, skip="-y +y")
    poly(m, "glass:bfe0ea", [(-0.65, -0.305, 1.47), (0.65, -0.305, 1.47), (0.65, 0.305, 1.47), (-0.65, 0.305, 1.47)])
    m.mark("show", 0, 0, 0.78)


def pot(m, x, y, z, s, seg=8):
    """An Arabian coffee pot, 0.46 s high, its spout to -X."""
    with m.at(x, y, z, s=s):
        m.lathe(BRASS, [(0.08, 0), (0.09, 0.02), (0.07, 0.035), (0.11, 0.11), (0.048, 0.23), (0.072, 0.3), (0.025, 0.37), (0.012, 0.42), (0.024, 0.44), (0, 0.46)], seg)
        m.loft(BRASS, [[(-0.05, -0.02, 0.25), (-0.05, 0.02, 0.25), (-0.06, 0, 0.3)], [(-0.15, -0.012, 0.3), (-0.15, 0.012, 0.3), (-0.155, 0, 0.33)],
                       [(-0.2, -0.004, 0.345), (-0.2, 0.004, 0.345), (-0.2, 0, 0.352)]])
        m.sweep(BRASS, [(0.06, 0, 0.29), (0.14, 0, 0.29), (0.16, 0, 0.2), (0.09, 0, 0.11)], 0.012, 5)


@model("tf_show_coffee", ao=0.3, ao_gain=0.6)
def tf_show_coffee(m):
    """The coffee service: two pots on a brass tray and small cups on a woven mat, 1.1 x 0.5 m."""
    m.prism("paint:e6d3a4", rrect(-0.55, -0.25, 0.55, 0.25, 0.04, 2), 0, 0.012, plane="xy")
    for x in (-0.45, 0.45):
        m.box("paint:a8322c", x - 0.03, -0.258, 0.001, x + 0.03, 0.258, 0.018)
    m.lathe(BRASS, [(0.2, 0.012), (0.22, 0.035), (0.205, 0.035), (0.19, 0.025), (0, 0.025)], 12, cx=-0.13, cy=0.02)
    pot(m, -0.13, 0.02, 0.022, 1.0)
    pot(m, 0.19, 0.07, 0.01, 0.72, 7)
    for x, y in ((0.12, -0.14), (0.23, -0.12), (0.34, -0.15), (0.36, 0.0)):
        m.lathe("marble:fbf8f1", [(0.02, 0.01), (0.038, 0.068), (0.032, 0.068), (0, 0.025)], 6, cx=x, cy=y)
        m.lathe(GOLD, [(0.035, 0.054), (0.0405, 0.069)], 6, cx=x, cy=y)


@model("tf_show_dress", ao=0.5, ao_gain=0.6)
def tf_show_dress(m):
    """A traditional embroidered dress hung on a plain T stand (no head, no face), 1.55 m high."""
    cloth, red, gold, teal = "paint:2b2a44", "paint:b23a3f", "paint:e0ac3e", "paint:2f8a82"
    m.lathe(TIMBER_D, [(0.34, 0), (0.34, 0.05), (0.08, 0.09), (0, 0.09)], 12)
    m.cyl(TIMBER, 0, 0, 0.08, 0.03, 0.4, seg=8)
    m.cyl(TIMBER_D, -0.66, 0, 1.47, 0.022, 1.32, seg=6, axis="x")

    def sec(hx, hy, z, grow=0.0):
        return [(x, y, z) for x, y in rrect(-hx - grow, -hy - grow, hx + grow, hy + grow, min(hx, hy) * 0.7, 2)]

    body = [(0.44, 0.2, 0.2), (0.34, 0.16, 0.7), (0.22, 0.12, 1.12), (0.27, 0.11, 1.38), (0.28, 0.08, 1.5), (0.11, 0.05, 1.53)]
    m.loft(cloth, [sec(*q) for q in body])
    for z0, z1, c in ((0.24, 0.31, gold), (0.31, 0.43, red), (0.43, 0.47, teal)):
        hx = lambda z: (0.44 - 0.2 * (z - 0.2), 0.2 - 0.08 * (z - 0.2))  # noqa: E731
        m.loft(c, [sec(*hx(z0), z0, 0.006), sec(*hx(z1), z1, 0.006)], caps=False, recalc=False)
    m.loft(gold, [sec(0.22, 0.12, 1.09, 0.008), sec(0.225, 0.12, 1.16, 0.008)], caps=False, recalc=False)
    def sew(mat, pts, lift):  # a patch lying on the front of the dress
        def y(z):
            for (_, a, z0), (_, b, z1) in zip(body, body[1:]):
                if z <= z1:
                    return a + (b - a) * (z - z0) / (z1 - z0)
            return body[-1][1]
        poly(m, mat, [(x, -y(z) - lift, z) for x, z in pts])

    sew(red, [(-0.1, 1.17), (0.1, 1.17), (0.123, 1.38), (-0.123, 1.38)], 0.007)
    sew(red, [(-0.123, 1.38), (0.123, 1.38), (0.13, 1.47), (-0.13, 1.47)], 0.007)
    for k, z in enumerate((1.19, 1.28, 1.385)):
        sew((gold, teal, gold)[k], [(0, z), (0.043, z + 0.042), (0, z + 0.084), (-0.043, z + 0.042)], 0.013)
    for x in (-0.18, -0.06, 0.06, 0.18):
        sew(gold, [(x, 0.54), (x + 0.048, 0.62), (x, 0.7), (x - 0.048, 0.62)], 0.006)
    for s in (-1, 1):  # wide sleeves hanging from the bar
        def cut(x, z, h, t):
            return [(s * x, -t, z), (s * x, t, z), (s * x, t, z - h), (s * x, -t, z - h)]
        m.loft(cloth, [cut(0.2, 1.51, 0.3, 0.075), cut(0.45, 1.505, 0.36, 0.06), cut(0.64, 1.5, 0.6, 0.045)])
        for x0, x1, c in ((0.645, 0.665, gold), (0.54, 0.6, red)):
            h = 0.6 if c == gold else 0.5
            m.loft(c, [cut(x0, 1.512, h + 0.016, 0.066 if c != gold else 0.05), cut(x1, 1.512, h + (0.016 if c == gold else 0.076), 0.064 if c != gold else 0.05)])
    m.lathe(gold, [(0.115, 1.515), (0.09, 1.56), (0.07, 1.56), (0.07, 1.53)], 10)


@model("tf_show_loom", ao=0.5, ao_gain=0.6)
def tf_show_loom(m):
    """A small upright weaving loom, 1.7 m wide, 1.6 m high, with a half-woven rug."""
    for x in (-0.78, 0.78):
        m.box(TIMBER, x - 0.05, -0.05, 0, x + 0.05, 0.05, 1.6)
        m.box(TIMBER_D, x - 0.07, -0.3, 0, x + 0.07, 0.3, 0.09)
    for z, r in ((1.46, 0.05), (0.28, 0.06)):
        m.cyl(TIMBER_L, -0.86, 0, z, r, 1.72, seg=8, axis="x")
    for i in range(17):
        x = -0.64 + i * 0.08
        nbox(m, "paint:efe4c8", x - 0.008, -0.006, 0.94, x + 0.008, 0.006, 1.43, skip="-z +z")
    nbox(m, "paint:a8322c", -0.68, -0.03, 0.3, 0.68, 0.03, 0.95, skip="")
    for z0, z1, c in ((0.36, 0.42, "paint:e6d3a4"), (0.45, 0.48, "paint:2b2a44"), (0.8, 0.83, "paint:2b2a44"), (0.86, 0.92, "paint:e6d3a4")):
        for y in (-0.038, 0.038):
            pts = [(-0.68, z0), (0.68, z0), (0.68, z1), (-0.68, z1)]
            panel(m, c, pts if y < 0 else pts[::-1], y)
    for k in range(5):
        x = -0.48 + k * 0.24
        d = [(x, 0.52), (x + 0.1, 0.64), (x, 0.76), (x - 0.1, 0.64)]
        panel(m, "paint:e0ac3e" if k % 2 else "paint:2f8a82", d, -0.038)
        panel(m, "paint:e0ac3e" if k % 2 else "paint:2f8a82", d[::-1], 0.038)
    m.box(TIMBER_D, -0.73, -0.045, 1.1, 0.73, -0.012, 1.15)
    m.prism(TIMBER_L, [(-0.3, 0.97), (-0.15, 0.95), (0.15, 0.95), (0.3, 0.97), (0.15, 1.0), (-0.15, 1.0)], -0.07, -0.02)
    for i, c in enumerate(("paint:a8322c", "paint:e0ac3e", "paint:2f8a82")):
        m.ball(c, -0.45 + i * 0.3, -0.2, 0.095, 0.1, 8, 5)


@model("tf_show_saddle", ao=0.5, ao_gain=0.6)
def tf_show_saddle(m):
    """A camel saddle with its woven cloth on a timber trestle, 1.2 m long, 1.4 m high."""
    for x in (-0.42, 0.42):
        for s in (-1, 1):
            m.sweep(TIMBER_D, [(x, s * 0.34, 0.02), (x, s * 0.03, 0.68)], 0.045, 4)
    m.box(TIMBER, -0.56, -0.08, 0.64, 0.56, 0.08, 0.74)
    drape = [(-0.42, 0.34), (-0.27, 0.6), (-0.1, 0.735), (0.1, 0.735), (0.27, 0.6), (0.42, 0.34)]

    def cloth(mat, x0, x1, off0, off1):
        low = [(y * (1 + off0 * 2), z + off0) for y, z in drape]
        high = [(y * (1 + off1 * 2), z + off1) for y, z in drape]
        m.prism(mat, low + high[::-1], x0, x1, plane="yz")

    cloth("paint:a8322c", -0.5, 0.5, 0.0, 0.022)
    for x, c in ((-0.46, "paint:e0ac3e"), (-0.2, "paint:2b2a44"), (0.14, "paint:2b2a44"), (0.4, "paint:e0ac3e")):
        cloth(c, x, x + 0.06, 0.02, 0.032)
    for s in (-1, 1):
        for i in range(6):
            x = -0.4 + i * 0.16
            m.cyl(("paint:e0ac3e", "paint:2f8a82")[i % 2], x, s * 0.42, 0.21, 0.035, 0.14, 0.008, seg=4)
    for x in (-0.3, 0.3):  # the two arched forks and their horns
        m.sweep(TIMBER_L, [(x, -0.27, 0.63), (x, -0.13, 0.9), (x, 0, 0.98), (x, 0.13, 0.9), (x, 0.27, 0.63)], 0.045, 5)
        m.sweep(TIMBER_L, [(x, 0, 0.96), (x * 1.15, 0, 1.15), (x * 1.3, 0, 1.3)], 0.04, 5)
        m.ball(GOLD, x * 1.31, 0, 1.34, 0.055, 8, 5)
    for y in (-0.15, 0.15):
        m.sweep(TIMBER_D, [(-0.32, y, 0.88), (0.32, y, 0.88)], 0.025, 4)
    m.box("paint:2f8a82", -0.27, -0.16, 0.86, 0.27, 0.16, 0.97, b=0.04)


# ---------------------------------------------------------------------- the mansion
@model("tf_mansion", ao=1.6, ao_gain=0.6)
def tf_mansion(m):
    """The cream arched mansion: 20 x 14 m, 10 m, three floors of round arches, the raised part (13.6 m) left of the
    middle as on the page; closed."""
    w, d, h = 10.0, 7.0, 9.9
    m.box(CREAM, -w, -d, 0, w, d, h)
    m.prism(CREAM_L, [(-d - 0.35, 0), (-d + 0.005, 0), (-d + 0.005, h - 0.06), (-d + 5.0, h - 0.06), (-d + 5.0, 13.3), (-d - 0.35, 13.3)], -6, 1, plane="yz")
    m.box(STONE, -w - 0.06, -d - 0.06, 0, w + 0.06, d + 0.06, 0.45)
    m.box(STONE, -6.05, -d - 0.42, 0, 1.05, -d - 0.3, 0.45)
    m.box(CREAM_T, -w - 0.22, -d - 0.22, h - 0.1, w + 0.22, d + 0.22, h + 0.3)
    m.box(CREAM_T, -6.05, -d - 0.45, h - 0.14, 1.05, -d - 0.2, h + 0.34)
    m.box(CREAM_T, -6.3, -d - 0.62, 13.2, 1.3, -d + 5.25, 13.6)
    for x in (-w, w):
        for y in (-d, d):
            m.box(CREAM_T, x - 0.2, y - 0.2, h + 0.28, x + 0.2, y + 0.2, 11.9)
            m.box(CREAM_T, x - 0.28, y - 0.28, 11.3, x + 0.28, y + 0.28, 11.5)
            m.ball(CREAM_T, x, y, 12.18, 0.34, 10, 6)
    floors = (0.9, 4.2, 7.45)
    for k, z in enumerate(floors):
        for x in (-8.85, -7.35, 2.7, 4.4, 6.1, 7.8):
            m.use("tf_window", x, -d, z - 0.08, sx=0.93, sz=0.83)
        for x in (-4.45, -2.55, -0.65):
            if k or x != -2.55:
                m.use("tf_window", x, -d - 0.35, z - 0.08, sx=1.25, sz=0.9)
    for x in (-4.45, -2.55, -0.65):
        m.use("tf_window", x, -d - 0.35, 10.75, sx=1.0, sz=0.76)
    shutters(m, -2.55, -d - 0.35, 0.3, 1.45, 3.1, n=5, louvres=0, frame=CREAM_T, fw=0.18, depth=0.14)
    m.box(STONE, -3.6, -d - 1.0, 0, -1.5, -d - 0.3, 0.16)
    m.box(STONE, -3.45, -d - 0.7, 0.14, -1.65, -d - 0.3, 0.31)
    for side in (-1, 1):
        with m.at(side * w, 0, 0, rz=side * 90):
            for z in floors:
                for x in (-4.4, -1.5, 1.5, 4.4):
                    m.use("tf_window", x, 0, z - 0.08, sx=0.93, sz=0.83)
    with m.at(0, d, 0, rz=180):
        for z in floors:
            for x in (-7.5, -4.5, -1.5, 1.5, 4.5, 7.5):
                m.use("tf_window", x, 0, z - 0.08, sx=0.93, sz=0.83)
    m.mark("door", -2.55, -d - 0.35, 0.3)


# ---------------------------------------------------------------------- the miqat stop
@model("tf_miqat_wall", ao=0.8, ao_gain=0.6)
def tf_miqat_wall(m):
    """4 m of the sandstone wall, 3.4 m high, with small slots through both faces."""
    slots = [[(x - 0.4, 2.05), (x + 0.4, 2.05), (x + 0.4, 2.5), (x - 0.4, 2.5)] for x in (-1.0, 1.0)]
    m.prism(SAND, [(-1.995, 0), (1.995, 0), (1.995, 3.22), (-1.995, 3.22)], -0.2, 0.2, holes=slots)
    for q in slots:
        panel(m, SAND_D, q, -0.004)
        panel(m, SAND_D, q[::-1], 0.004)
        nbox(m, SAND_L, q[0][0] - 0.08, -0.25, 1.94, q[1][0] + 0.08, -0.2, 2.05, skip="+y")
        nbox(m, SAND_L, q[0][0] - 0.08, 0.2, 1.94, q[1][0] + 0.08, 0.25, 2.05, skip="-y")
    m.box(SAND_L, -2, -0.27, 3.2, 2, 0.27, 3.4)
    m.box("limestone:bf9a69", -2, -0.24, 0, 2, 0.24, 0.35)


@model("tf_miqat_pavilion", ao=1.4, ao_gain=0.6)
def tf_miqat_pavilion(m):
    """The white pavilion of the miqat stop: 9 x 9 m, five steps up to a floor at 1 m, four columns, a small green dome."""
    for i in range(5):
        q = 4.5 - i * 0.3
        m.box(TRIM if i % 2 else STONE, -q, -q, i * 0.2, q, q, (i + 1) * 0.2)
    for x in (-2.75, 2.75):
        for y in (-2.75, 2.75):
            m.box(STONE, x - 0.3, y - 0.3, 0.99, x + 0.3, y + 0.3, 1.25, b=0.02)
            m.lathe(TRIM, [(0.23, 1.25), (0.2, 4.1), (0.24, 4.18)], 12, cx=x, cy=y)
            m.box(STONE, x - 0.3, y - 0.3, 4.16, x + 0.3, y + 0.3, 4.42)

    def sq(q, z):
        return [(-q, -q, z), (q, -q, z), (q, q, z), (-q, q, z)]

    m.loft("plaster:d5cdba", [sq(3.6, 4.4), sq(3.6, 4.55)])
    m.loft(WHITE, [sq(3.56, 4.54), sq(2.75, 5.25)])
    m.box(TRIM, -1.7, -1.7, 5.24, 1.7, 1.7, 5.85)
    m.box(STONE, -1.8, -1.8, 5.8, 1.8, 1.8, 5.95)
    m.lathe("dome:2f6e58", [(1.3, 5.94), (1.32, 6.15), (1.22, 6.45), (0.95, 6.75), (0.55, 7.0), (0.2, 7.13), (0, 7.18)], 20)
    m.lathe(GOLD, [(0.09, 7.15), (0.05, 7.25), (0.11, 7.34), (0.03, 7.43), (0, 7.6)], 8)
    m.box("limestone:ccb592", -1.25, -1.25, 0.99, 1.25, 1.25, 3.75)
    m.box(STONE, -1.35, -1.35, 3.72, 1.35, 1.35, 3.9)
    for a in (0, 180):
        with m.at(rz=a):
            spring = 1.0 + 2.45 - 0.65
            surround(m, STONE, 0, -1.25, 1.0, 1.3, 2.45, 0.16, 0.1, n=6)
            panel(m, "wood:6b4f38", arch_line(0, 1.0, 0.65, spring, 6), -1.262)
    m.mark("top", 0, -2.2, 1.0)
    m.mark("door", 0, -1.25, 1.0)
    m.mark("steps", 0, -4.5, 0)


# ---------------------------------------------------------------------- the cable car
def roof_z(x):
    """The underside of the station's curved roof."""
    pts = ((-7.0, 5.35), (1.2, 7.35), (7.5, 6.45))
    return sum(z * math.prod((x - q) / (p - q) for q, _ in pts if q != p) for p, z in pts)


@model("tf_cable_station", ao=2.0, ao_gain=0.6)
def tf_cable_station(m):
    """The cable car station, 12 x 9 m: two open arched doorways and a long window in front, the boarding side open at
    +X, the floor at ground level, a curved red roof, the drive wheel under it at cable height (4 m)."""
    stone = "plaster:e6dcc9"
    top = [(x, roof_z(x) + 0.02) for x in (6, 4.5, 3, 1.5, 0, -1.5, -3, -4.5, -6)]
    doors = (-3.7, -1.2)
    low = [(-6, 0)]
    for c in doors:
        low += [(c - 0.8, 0)] + arch_line(c, 2.0, 0.8, 2.0, 5)[1:-1][::-1] + [(c + 0.8, 0)]
    win = [(1.0, 1.2), (5.3, 1.2), (5.3, 4.4), (1.0, 4.4)]
    m.prism(stone, low + [(6, 0)] + top, -4.5, -4.15, holes=[win])
    m.prism(stone, [(-6, 0), (6, 0)] + top, 4.15, 4.5)
    for c in doors:
        surround(m, TIMBER, c, -4.5, 0, 1.6, 2.8, 0.2, 0.09, n=5, back=0.004)
    poly(m, "glass:9fc4d4", [(1.0, -4.34, 1.2), (5.3, -4.34, 1.2), (5.3, -4.34, 4.4), (1.0, -4.34, 4.4)])
    for x in (1.0, 2.43, 3.87, 5.3):
        nbox(m, TIMBER, x - 0.07, -4.55, 1.2, x + 0.07, -4.36, 4.4, skip="+y")
    for z in (1.1, 3.0, 4.35):
        nbox(m, TIMBER, 0.9, -4.57, z, 5.4, -4.36, z + 0.14, skip="+y")
    with m.at(0, 4.5, 0, rz=180):
        for x in (-3.2, 0, 3.2):
            shutters(m, x, 0, 1.0, 1.3, 2.6, n=4, louvres=2, frame=TRIM, fw=0.14)
    m.box(stone, -6, -4.16, 0, -5.65, 4.16, roof_z(-6) + 0.04)
    with m.at(-6, 0, 0, rz=-90):
        for x in (-2.2, 2.2):
            shutters(m, x, 0, 1.0, 1.3, 2.6, n=4, louvres=2, frame=TRIM, fw=0.14)
    m.box(TIMBER, 5.65, -4.16, 5.75, 6.0, 4.16, roof_z(5.65) + 0.05)
    for y in (-4.16, 4.16):
        m.box(TIMBER_D, 5.62, min(y, y * 0.93), 0, 6.02, max(y, y * 0.93), 5.76)
    xs = [-7 + 14.5 * i / 16 for i in range(17)]
    m.prism(ROOF, [(x, roof_z(x)) for x in xs] + [(x, roof_z(x) + 0.5) for x in xs[::-1]], -5.1, 5.1)
    for y in (-5.1, -2.55, 0, 2.55, 5.1):
        m.sweep("paint:a85048", [(x, y, roof_z(x) + 0.52) for x in xs], 0.07, 4)
    for x0, x1 in ((-7.008, -6.82), (7.32, 7.508)):
        m.box(TRIM, x0, -5.14, roof_z(x0) - 0.03, x1, 5.14, roof_z(x0) + 0.2)
    m.box("concrete:cbbfa8", -5.993, -4.493, 0, 5.993, 4.493, 0.04)
    for y in (-3.45, -0.95):
        nbox(m, "paint:e8b830", 2.8, y - 0.06, 0.035, 5.98, y + 0.06, 0.047, skip="-z +y")
    # the drive wheel: the two strands of the cable leave it at y = -2.2 and y = 2.2, 4 m up
    cx = 0.5
    m.sweep(IRON, ring(2.2, 4.0, 24, cx), 0.09, 6, closed=True)
    for k in range(4):
        a = math.radians(45 * k)
        dx, dy = 2.18 * math.cos(a), 2.18 * math.sin(a)
        m.sweep("metal:8d949a", [(cx - dx, -dy, 4.0), (cx + dx, dy, 4.0)], 0.05, 4)
    m.cyl(IRON, cx, 0, 3.85, 0.3, 0.3, seg=10)
    m.cyl(IRON, cx, 0, 4.1, 0.12, 1.0, seg=8)
    m.box(TIMBER_D, cx - 0.18, -4.16, 5.05, cx + 0.18, 4.16, 5.35)
    m.box(IRON, cx - 0.35, -0.35, 4.75, cx + 0.35, 0.35, 5.06, b=0.04)
    m.mark("board", 4.2, -2.2, 0)
    m.mark("cable_a", cx, -2.2, 4.0)
    m.mark("cable_b", cx, 2.2, 4.0)
    m.mark("door", doors[1], -4.5, 0)


@model("tf_cabin", ground=False, ao=0.7, ao_gain=0.55)
def tf_cabin(m):
    """The red cabin for four, 2.8 x 2.0 x 2.6 m: windows all round, an open doorway in the front (-Y), two benches face
    to face, the hanger up to the cable at z = 4. z = 0 is the underside of its floor."""
    m.box(RED_D, -1.4, -1.0, 0, 1.4, 1.0, 0.1, b=0.02)
    m.box(RED, -1.4, 0.91, 0.09, 1.4, 1.0, 0.95)
    for s in (-1, 1):
        a, b = sorted((s * 1.31, s * 1.4))
        m.box(RED, a, -0.915, 0.09, b, 0.915, 0.95)
        a, b = sorted((s * 0.56, s * 1.4))
        m.box(RED, a, -1.0, 0.09, b, -0.91, 0.95)
        a, b = sorted((s * 0.62, s * 1.34))
        nbox(m, TRIM, a, -1.006, 0.62, b, -1.0, 0.74)
    for x in (-1.36, 1.36):
        for y in (-0.96, 0.96):
            m.box(RED, x - 0.045, y - 0.045, 0.94, x + 0.045, y + 0.045, 2.33)
        m.box(RED, x - 0.035, -0.035, 0.94, x + 0.035, 0.035, 2.33)
    for x in (-0.52, 0.52):
        m.box(RED, x - 0.045, -1.0, 0.09, x + 0.045, -0.91, 2.33)
        m.box(RED, x - 0.035, 0.925, 0.94, x + 0.035, 0.995, 2.33)
    g = "glass:a9d6e6"
    poly(m, g, [(1.35, 0.955, 0.95), (-1.35, 0.955, 0.95), (-1.35, 0.955, 2.3), (1.35, 0.955, 2.3)])
    for x0, x1 in ((-1.35, -0.55), (0.55, 1.35)):
        poly(m, g, [(x0, -0.955, 0.95), (x1, -0.955, 0.95), (x1, -0.955, 2.3), (x0, -0.955, 2.3)])
    for s in (-1, 1):
        pts = [(s * 1.355, -0.95 * s, 0.95), (s * 1.355, 0.95 * s, 0.95), (s * 1.355, 0.95 * s, 2.3), (s * 1.355, -0.95 * s, 2.3)]
        poly(m, g, pts)
    m.box(RED, -1.42, -1.02, 2.28, 1.42, 1.02, 2.48, b=0.05)
    m.box(TRIM, -1.2, -0.82, 2.46, 1.2, 0.82, 2.6, b=0.05)
    m.sweep(TRIM, [(-1.33, -1.025, 0.3), (-0.6, -1.025, 0.3)], 0.025, 4)
    m.sweep(TRIM, [(0.6, -1.025, 0.3), (1.33, -1.025, 0.3)], 0.025, 4)
    for s in (-1, 1):
        a, b = sorted((s * 0.84, s * 1.315))
        m.box(TIMBER_L, a, -0.9, 0.4, b, 0.9, 0.5, b=0.015)
        a, b = sorted((s * 1.0, s * 1.315))
        m.box(TIMBER_D, a, -0.86, 0.09, b, 0.86, 0.41)
        a, b = sorted((s * 1.23, s * 1.315))
        m.box(TIMBER_L, a, -0.86, 0.56, b, 0.86, 0.9, b=0.01)
        for y in (-0.45, 0.45):
            m.mark("seat_%d" % ((s > 0) * 2 + (y > 0)), s * 1.05, y, 0.5)
    m.sweep(IRON, [(-0.45, 0, 2.58), (-0.45, 0, 3.4), (0, 0, 3.93)], 0.075, 6)
    m.box(IRON, -0.62, -0.2, 2.57, -0.28, 0.2, 2.68)
    m.box(IRON, -0.3, -0.07, 3.9, 0.3, 0.07, 4.08, b=0.02)
    for x in (-0.19, 0.19):
        m.cyl("metal:aab0b5", x, -0.1, 4.0, 0.09, 0.2, seg=8, axis="y")
    m.mark("door", 0, -1.0, 0.1)
    m.mark("floor", 0, 0, 0.1)
    m.mark("cable", 0, 0, 4.0)


@model("tf_pylon", ao=1.0, ao_gain=0.6)
def tf_pylon(m):
    """A cable tower 12 m high: the cable (running along x) rides over its wheels at y = -2.2 and 2.2."""
    m.box(CONC, -0.8, -0.8, 0, 0.8, 0.8, 0.5, b=0.05)
    m.lathe("metal:a3abaf", [(0.45, 0.48), (0.26, 11.25)], 10)
    m.cyl(IRON, 0, 0, 0.48, 0.58, 0.1, seg=10)
    m.box("metal:a3abaf", -0.24, -2.0, 11.15, 0.24, 2.0, 11.5, b=0.04)
    for s in (-1, 1):
        m.sweep(IRON, [(0, s * 0.28, 10.0), (0, s * 1.5, 11.18)], 0.07, 4)
        m.cyl(IRON, 0, s * 2.02 - 0.12, 11.36, 0.07, 0.24, seg=6, axis="y")
        m.box(IRON, -0.75, s * 2.02 - 0.06, 11.38, 0.75, s * 2.02 + 0.06, 11.54)
        for x in (-0.5, 0.5):
            m.box(IRON, x - 0.04, s * 2.02 - 0.05, 11.5, x + 0.04, s * 2.02 + 0.05, 11.78)
            m.cyl(IRON, x, min(s * 2.02, s * 2.14), 11.77, 0.04, 0.12, seg=4, axis="y")
            m.cyl("metal:4d5358", x, s * 2.2 - 0.07, 11.77, 0.23, 0.14, seg=10, axis="y")
        m.mark("cable_a" if s < 0 else "cable_b", 0, s * 2.2, 12.0)
    for k in range(20):
        z = 1.6 + k * 0.48
        r = 0.45 - (z - 0.48) * 0.19 / 10.77
        nbox(m, IRON, -0.18, -r - 0.09, z, 0.18, -r + 0.01, z + 0.04, skip="+y -x +x")


# ---------------------------------------------------------------------- the roses
@model("tf_terrace", ao=0.6, ao_gain=0.65)
def tf_terrace(m):
    """6 m of a rose terrace: a dry-stone wall 0.9 m high at the front (-Y), 2.4 m deep, soil on top (0.85 m)."""
    m.box("limestone:94774f", -2.987, -0.98, 0, 2.987, 1.2, 0.82)
    m.box("soil:7d5636", -2.981, -0.9, 0.815, 2.981, 1.194, 0.85)
    cols = ("limestone:b89668", "limestone:a9875c", "limestone:c5a577", "limestone:b08a62")
    for row, (z0, z1) in enumerate(((0, 0.31), (0.316, 0.61), (0.616, 0.9))):
        wid = [0.62, 0.86, 0.7, 0.55, 0.94, 0.66, 0.8, 0.87]
        wid = wid[row * 3:] + wid[:row * 3]
        x, k = -3.0, 6.0 / sum(wid)
        for i, q in enumerate(wid):
            d = -1.2 + 0.05 * math.sin(i * 2.3 + row * 1.9) + 0.05
            m.box(cols[(i + row * 2) % 4], x + 0.004, d - 0.05, z0, x + q * k - 0.004, -0.89, z1 - 0.012 * ((i * 3 + row) % 3), b=0.0)
            x += q * k


@model("tf_rose_bush", ao=0.3, ao_gain=0.6)
def tf_rose_bush(m):
    """A rose bush 0.9 m high, thick with pink roses."""
    blobs = [((0, 0, 0.5), (0.36, 0.36, 0.34), LEAF), ((-0.2, 0.08, 0.34), (0.3, 0.28, 0.27), LEAF_D), ((0.22, -0.05, 0.36), (0.29, 0.3, 0.28), LEAF_L)]
    m.cyl("bark:7a5a3c", 0, 0, 0, 0.06, 0.3, seg=5)
    for i, (c, r, mat) in enumerate(blobs):
        lump(m, mat, c, r, 2, 0.25, i * 3.1)
    spots = []
    for i in range(48):
        c, r, _ = blobs[i % 3]
        u = 1 - (i // 3 + 0.5 + (i % 3) * 0.3) / 16 * 1.3
        q, a = math.sqrt(max(0, 1 - u * u)), i * 2.39996
        d = (q * math.cos(a), q * math.sin(a), u)
        p = skin(m, 3, c, d, 0.018)
        if p is not None and all((p - q).length > 0.09 for q, _ in spots):
            spots.append((p, d))
    for i, (p, d) in enumerate(spots):
        rose(m, p.x, p.y, p.z, 0.068, i, d)


@model("tf_rose_basket", ao=0.3, ao_gain=0.6)
def tf_rose_basket(m):
    """A woven basket full of rose petals, 0.6 m across."""
    for k in range(5):
        z0, z1 = k * 0.06, (k + 1) * 0.06
        r0, r1 = 0.21 + 0.018 * k, 0.21 + 0.018 * (k + 1)
        m.lathe("wood:b98a4e" if k % 2 else "wood:9c6f3a", [(r0, z0), (r0 + 0.022, (z0 + z1) / 2), (r1, z1)], 12)
    m.sweep("wood:8a5f30", ring(0.3, 0.31, 12), 0.028, 5, closed=True)
    m.sweep("wood:8a5f30", [(0.3 * math.cos(math.radians(a)), 0, 0.31 + 0.27 * math.sin(math.radians(a))) for a in range(0, 181, 30)], 0.02, 5)
    m.lathe(ROSE, [(0.29, 0.29), (0.22, 0.37), (0.11, 0.42), (0, 0.44)], 12)
    for i in range(40):
        a, r = i * 2.39996, 0.27 * math.sqrt((i + 0.5) / 40)
        z = 0.442 - 0.18 * r if r < 0.11 else 0.422 - 0.45 * (r - 0.11) if r < 0.22 else 0.372 - 1.14 * (r - 0.22)
        petal(m, r * math.cos(a), r * math.sin(a), z - 0.004, 0.05, a * 1.7, (ROSE_L, ROSE_D, ROSE_L, "paint:f9cbd9")[i % 4])


@model("tf_still", ao=0.6, ao_gain=0.65)
def tf_still(m):
    """The rose-water still, 3 x 1.4 m: a copper pot on a brick fire box, its neck pipe down into a cooling tank."""
    m.box("roof:a25f44", -1.5, -0.7, 0, -0.1, 0.7, 0.55, b=0.03)
    m.box("limestone:c9a57a", -1.52, -0.72, 0.53, -0.08, 0.72, 0.62)
    panel(m, DARK, arch_line(-0.8, 0.06, 0.24, 0.2, 4), -0.708)
    for x, h in ((-0.9, 0.17), (-0.76, 0.22), (-0.65, 0.14)):
        panel(m, "lamp:ff9a3a", [(x - 0.06, 0.08), (x + 0.06, 0.08), (x, 0.08 + h)], -0.715 - (h - 0.14) * 0.1)
    m.lathe(COPPER, [(0.5, 0.61), (0.56, 0.75), (0.57, 1.05), (0.5, 1.35), (0.33, 1.56), (0.14, 1.66), (0.12, 1.76), (0, 1.8)], 14, cx=-0.8)
    m.lathe(COPPER_D, [(0.565, 0.98), (0.59, 1.02), (0.565, 1.07)], 14, cx=-0.8)
    m.sweep(COPPER, [(-0.8, 0, 1.74), (-0.78, 0, 1.96), (-0.55, 0, 2.02), (-0.1, 0, 1.93), (0.65, 0, 1.3), (0.72, 0, 1.0)], 0.065, 6)
    m.lathe("metal:9dc0cc", [(0.46, 0), (0.46, 1.1), (0.41, 1.1), (0.41, 0.95), (0, 0.95)], 14, cx=0.75)
    m.lathe("pane:5f9fb4", [(0.415, 1.04), (0, 1.045)], 14, cx=0.75, inner=True)
    for z in (0.12, 0.92):
        m.lathe(COPPER_D, [(0.46, z), (0.48, z + 0.04), (0.46, z + 0.08)], 14, cx=0.75)
    m.sweep(COPPER, [(1.18, 0, 0.42), (1.36, 0, 0.42), (1.37, 0, 0.34)], 0.028, 5)
    m.box(TIMBER, 1.22, -0.14, 0, 1.5, 0.14, 0.04)
    m.lathe("glass:f4b6cc", [(0.09, 0.035), (0.11, 0.17), (0.035, 0.26), (0.035, 0.32)], 8, cx=1.37)
    m.mark("steam", -0.8, 0, 2.05)


@model("tf_bottle", ao=0.15, ao_gain=0.5)
def tf_bottle(m):
    """A bottle of rose water, 0.3 m high."""
    m.lathe("plastic:f3adc6", [(0, 0), (0.062, 0), (0.072, 0.16), (0.026, 0.22), (0.026, 0.255)], 5)
    m.lathe(GOLD, [(0.034, 0.25), (0.03, 0.3), (0, 0.3)], 5)


@model("tf_bottle_shelf", ao=0.3, ao_gain=0.6)
def tf_bottle_shelf(m):
    """A shelf 2 m wide, 1.45 m high, with bottles of rose water."""
    for x in (-0.975, 0.975):
        m.box(TIMBER, x - 0.025, -0.18, 0, x + 0.025, 0.18, 1.43)
    nbox(m, TIMBER_D, -0.95, 0.14, 0.1, 0.95, 0.17, 1.42, skip="-x +x")
    for z in (0.12, 0.62, 1.08):
        m.box(TIMBER_L, -0.96, -0.17, z - 0.04, 0.96, 0.15, z)
    m.box(TIMBER_D, -1.0, -0.2, 1.42, 1.0, 0.19, 1.48)
    for z, n in ((0.62, 6), (1.08, 5)):
        for i in range(n):
            m.use("tf_bottle", -0.75 + i * 1.5 / (n - 1), -0.04, z)
    for x in (-0.5, 0.5):  # copper jars below
        m.lathe(COPPER, [(0.13, 0.12), (0.19, 0.27), (0.07, 0.42), (0, 0.42)], 7, cx=x)


@model("tf_petal_table", ao=0.4, ao_gain=0.6)
def tf_petal_table(m):
    """The sorting table, 1.8 x 0.9 m, 0.72 m high, with heaps of petals."""
    for x in (-0.82, 0.82):
        for y in (-0.37, 0.37):
            m.box(TIMBER_D, x - 0.04, y - 0.04, 0, x + 0.04, y + 0.04, 0.68)
    m.box(TIMBER_L, -0.9, -0.45, 0.66, 0.9, 0.45, 0.72)
    for y in (-0.44, 0.44):
        m.box(TIMBER, -0.9, y - 0.02, 0.715, 0.9, y + 0.02, 0.77)
    for x in (-0.88, 0.88):
        m.box(TIMBER, x - 0.02, -0.42, 0.715, x + 0.02, 0.42, 0.77)
    heaps = ((-0.5, 0.05, 0.3, 0.2, ROSE), (0.08, -0.06, 0.26, 0.15, ROSE_L), (0.56, 0.08, 0.24, 0.17, ROSE_D))
    for x, y, r, h, c in heaps:
        m.lathe(c, [(r, 0.718), (r * 0.7, 0.72 + h * 0.65), (r * 0.3, 0.72 + h), (0, 0.72 + h * 1.04)], 10, cx=x, cy=y)
    for i in range(75):
        x, y, r, h, _ = heaps[i % 3]
        a, q = i * 2.39996, r * (0.15 + 1.25 * ((i * 7) % 25) / 25)
        k = q * math.cos(a % (TAU / 10) - TAU / 20) / (r * math.cos(TAU / 20))  # the height of the ten-sided heap there
        z = 0.722 + h * (0.0 if k >= 1 else (1 - k) / 0.3 * 0.65 if k > 0.7 else 0.65 + (0.7 - k) / 0.4 * 0.35 if k > 0.3 else 1.01)
        petal(m, x + q * math.cos(a), y + q * math.sin(a), z, 0.042, a * 2.1, (ROSE_L, ROSE_D, "paint:f9cbd9", ROSE)[(i // 3) % 4])


# ---------------------------------------------------------------------- the souq
@model("tf_souq_arch", ao=1.8, ao_gain=0.6)
def tf_souq_arch(m):
    """A stone arch over the souq lane: 4 m wide, 4.6 m high, 3 m deep, a pointed opening 3 m wide."""
    head = arch_outline(-1.5, 1.5, 0, 2.5, "pointed", 7, rise=1.55)[2:]
    m.prism(SAND, [(1.5, 0), (2, 0), (2, 4.42), (-2, 4.42), (-2, 0), (-1.5, 0)] + head[::-1], -1.5, 1.5)
    m.box(SAND_L, -2, -1.62, 4.4, 2, 1.62, 4.6)
    out = arch_outline(-1.82, 1.82, 0, 2.5, "pointed", 7, rise=1.84)[2:]
    for a in (0, 180):
        with m.at(rz=a):
            for i in range(len(head) - 1):
                q = [out[i], out[i + 1], head[i + 1], head[i]]
                panel(m, SAND_L if i % 2 else "limestone:b89264", q, -1.512)
            for s in (-1, 1):
                nbox(m, SAND_L, s * 1.72 - 0.28, -1.58, 0, s * 1.72 + 0.28, -1.5, 0.42)
    for s in (-1, 1):
        x0, x1 = sorted((s * 1.37, s * 1.52))
        m.box(SAND_L, x0, -1.52, 2.35, x1, 1.52, 2.55)


@model("tf_honey_stall", ao=0.7, ao_gain=0.6)
def tf_honey_stall(m):
    """A honey stall 2.6 m wide: jars on the counter and a step, combs in frames, a striped blind 2.4 m up."""
    m.box(TIMBER, -1.25, -0.4, 0, 1.25, 0.35, 0.72)
    m.box(TIMBER_L, -1.3, -0.48, 0.71, 1.3, 0.42, 0.78)
    for i in range(5):
        x = -1.2 + i * 0.48
        panel(m, "paint:e0ac3e" if i % 2 else "paint:fbf1d8", [(x, 0.2), (x + 0.24, 0.08), (x + 0.48, 0.2), (x + 0.48, 0.71), (x, 0.71)], -0.49 - 0.0)
    nbox(m, TIMBER_D, -0.95, 0.05, 0.77, 0.95, 0.4, 0.98)
    for x in (-1.24, 1.24):
        m.box(TIMBER_D, x - 0.04, 0.36, 0, x + 0.04, 0.44, 2.65)
    for i in range(6):
        x0, x1 = -1.3 + i * 2.6 / 6, -1.3 + (i + 1) * 2.6 / 6
        c = "plastic:d98a22" if i % 2 else "plastic:fbf1d8"
        q = [(x0, -0.55, 2.4), (x1, -0.55, 2.4), (x1, 0.5, 2.68), (x0, 0.5, 2.68)]
        poly(m, c, q)
        poly(m, c, [(x, y, z - 0.008) for x, y, z in q[::-1]])
        panel(m, c, [(x0, 2.28), ((x0 + x1) / 2, 2.2), (x1, 2.28), (x1, 2.4), (x0, 2.4)], -0.552)
    jars = [(-1.05, -0.22, 0.78), (-0.82, -0.28, 0.78), (-0.59, -0.2, 0.78), (0.52, -0.26, 0.78), (0.77, -0.2, 0.78), (1.03, -0.26, 0.78), (-0.66, 0.22, 0.98), (-0.4, 0.22, 0.98)]
    for x, y, z in jars:
        m.lathe("plastic:e59a1e", [(0.085, z), (0.095, z + 0.15), (0.06, z + 0.19)], 6, cx=x, cy=y)
        m.lathe("paint:f3e3b8", [(0.078, z + 0.185), (0.066, z + 0.23), (0, z + 0.23)], 6, cx=x, cy=y)
    for x in (0.02, 0.55):  # combs standing in their frames
        nbox(m, TIMBER_L, x - 0.22, 0.2, 0.975, x + 0.22, 0.26, 1.34, skip="+y -z")
        for k, (dx, dz) in enumerate(((-0.1, 0.09), (0.04, 0.09), (-0.03, 0.2), (0.11, 0.2), (-0.1, 0.29), (0.05, 0.29))):
            hexa = [(x + dx + 0.07 * math.cos(math.radians(30 + 60 * i)), 1.0 + dz + 0.065 * math.sin(math.radians(30 + 60 * i))) for i in range(6)]
            panel(m, "paint:f2b62f" if k % 2 else "paint:dc9418", hexa, 0.195 - 0.005 * (k % 2))
    m.lathe(SAND, [(0.2, 0.775), (0.26, 0.84), (0.2, 0.84), (0, 0.82)], 8, cx=0.02, cy=-0.2)
    nbox(m, "paint:eaa726", -0.08, -0.26, 0.82, 0.12, -0.14, 0.9, skip="-z")


def icos(m, mat, x, y, z, r, sz=1.0):
    """A 20-faced fruit."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    for v in bm.verts:
        v.co = Vector((x + v.co.x, y + v.co.y, z + v.co.z * sz))
    m.add(bm, mat)


@model("tf_fruit_stall", ao=0.5, ao_gain=0.6)
def tf_fruit_stall(m):
    """A fruit stall 2.8 m wide: pomegranates, grapes, figs and prickly pears in tilted crates."""
    for x in (-1.3, 1.3):
        for y, h in ((-0.4, 0.55), (0.4, 0.8)):
            m.box(TIMBER_D, x - 0.05, y - 0.05, 0, x + 0.05, y + 0.05, h)
    m.prism(TIMBER, [(-0.48, 0.5), (0.45, 0.76), (0.45, 0.82), (-0.48, 0.56)], -1.4, 1.4, plane="yz")
    nbox(m, "paint:2f8a82", -1.39, -0.5, 0.36, 1.39, -0.47, 0.56, skip="+y")
    tilt = math.degrees(math.atan2(0.26, 0.93))
    with m.at(0, 0, 0.66, rx=tilt):
        for k, (base, col, r, sz) in enumerate((("paint:7d1d26", "paint:c4303a", 0.11, 1.0), ("paint:3f2a58", "paint:7d579f", 0.06, 1.1),
                                                 ("paint:3a2136", "paint:6d3f63", 0.085, 1.2), ("paint:8f5418", "paint:e09a32", 0.08, 1.45))):
            cx = -1.02 + k * 0.68
            for x0, y0, x1, y1 in ((-0.31, -0.45, 0.31, -0.41), (-0.31, 0.41, 0.31, 0.45), (-0.31, -0.41, -0.27, 0.41), (0.27, -0.41, 0.31, 0.41)):
                nbox(m, TIMBER_L, cx + x0, y0, -0.02, cx + x1, y1, 0.15, skip="-z")
            m.loft(base, [[(cx - 0.27, -0.41, 0.03), (cx + 0.27, -0.41, 0.03), (cx + 0.27, 0.41, 0.03), (cx - 0.27, 0.41, 0.03)],
                          [(cx - 0.17, -0.3, 0.14), (cx + 0.17, -0.3, 0.14), (cx + 0.17, 0.3, 0.14), (cx - 0.17, 0.3, 0.14)]], caps=True)
            spots = ((-0.14, -0.26), (0.13, -0.2), (-0.03, 0.0), (0.15, 0.17), (-0.15, 0.2))
            if k == 1:  # bunches of grapes
                spots = ((-0.13, -0.24), (-0.05, -0.19), (-0.1, -0.14), (-0.09, -0.07), (0.12, -0.02), (0.06, 0.04), (0.11, 0.09), (0.09, 0.17), (-0.08, 0.2), (-0.01, 0.26))
            for i, (dx, dy) in enumerate(spots):
                icos(m, col, cx + dx, dy, 0.16 + 0.012 * (i % 3), r, sz)
    m.box(TIMBER_D, -1.34, 0.42, 0.75, -1.26, 0.5, 2.6)
    m.box(TIMBER_D, 1.26, 0.42, 0.75, 1.34, 0.5, 2.6)
    for i in range(7):
        x0, x1 = -1.4 + i * 0.4, -1.0 + i * 0.4
        c = "plastic:b5432f" if i % 2 else "plastic:fbf1d8"
        q = [(x0, -0.5, 2.4), (x1, -0.5, 2.4), (x1, 0.55, 2.62), (x0, 0.55, 2.62)]
        poly(m, c, q)
        poly(m, c, [(x, y, z - 0.008) for x, y, z in q[::-1]])


@model("tf_flower_cart", ao=0.5, ao_gain=0.6)
def tf_flower_cart(m):
    """A two-wheeled hand cart full of roses, 2.3 m long with its handles."""
    m.box(TIMBER, -0.8, -0.46, 0.55, 0.85, 0.46, 0.64)
    for y in (-0.48, 0.48):
        m.box(TIMBER_L, -0.82, y - 0.03, 0.62, 0.87, y + 0.03, 0.82)
    for x in (-0.8, 0.85):
        m.box(TIMBER_L, x - 0.025, -0.455, 0.63, x + 0.025, 0.455, 0.8)
    for s in (-1, 1):
        m.sweep(TIMBER_D, [(-0.78, s * 0.4, 0.58), (-1.4, s * 0.38, 0.72)], 0.028, 5)
        m.box(TIMBER_D, -0.68, s * 0.36 - 0.035, 0, -0.6, s * 0.36 + 0.035, 0.56)
        with m.at(0.3, s * 0.58, 0.4, rx=90):
            m.lathe(TIMBER_D, [(0.33, -0.04), (0.4, -0.04), (0.4, 0.04), (0.33, 0.04), (0.33, -0.04)], 10)
            for a in (0, 60, 120):
                m.cbox(TIMBER_L, 0, 0, 0, 0.67, 0.045, 0.035, rz=a)
            m.cyl(IRON, 0, 0, -0.06, 0.07, 0.12, seg=6)
    m.cyl(IRON, 0.3, -0.58, 0.4, 0.025, 1.16, seg=5, axis="y")
    for y in (-0.38, 0.38):  # the blocks that carry the axle
        nbox(m, TIMBER_D, 0.24, y - 0.04, 0.37, 0.36, y + 0.04, 0.56, skip="+z")
    lump(m, LEAF, (0.02, 0, 0.76), (0.74, 0.41, 0.27), 2, 0.15, 2.0, flat=0.645)
    spots = []
    for i in range(36):
        r, a = math.sqrt((i + 0.5) / 36), i * 2.39996
        dx, dy = r * math.cos(a), r * math.sin(a)
        d = (dx * 1.7, dy * 0.95, 0.6 * math.sqrt(max(0.1, 1 - r * r * 0.9)))
        p = skin(m, 1, (0.02, 0, 0.74), d)
        if p is not None and p.z > 0.74:
            spots.append((p, d))
    for i, (p, d) in enumerate(spots):
        rose(m, p.x, p.y, p.z, 0.092, i, (d[0] * 0.5, d[1] * 1.5, d[2] * 1.6))


# ---------------------------------------------------------------------- the viewpoint and the mountain
@model("tf_view_rail", ao=0.5, ao_gain=0.6)
def tf_view_rail(m):
    """3 m of the viewpoint's stone parapet with an iron rail, 1.15 m high."""
    m.box(SAND, -1.494, -0.18, 0, 1.494, 0.18, 0.62)
    m.box(SAND_L, -1.5, -0.25, 0.6, 1.5, 0.25, 0.72)
    for i in range(8):
        x = -1.48 + i * 0.375 + (0.06 if i % 2 else 0)
        z = 0.08 + 0.25 * (i % 2)
        for y in (-0.192, 0.192):
            q = [(x, z), (x + 0.28, z), (x + 0.28, z + 0.19), (x, z + 0.19)]
            panel(m, "limestone:bd9868" if i % 3 else SAND_L, q if y < 0 else q[::-1], y)
    for x in (-1.0, 0.0, 1.0):
        m.cyl(IRON, x, 0, 0.71, 0.03, 0.43, seg=6)
    for z, r in ((1.13, 0.035), (0.93, 0.018)):
        m.sweep(IRON, [(-1.5, 0, z), (1.5, 0, z)], r, 6)


@model("tf_telescope", ao=0.4, ao_gain=0.6)
def tf_telescope(m):
    """A coin telescope on a post with a child's step in front (-Y): the eyepiece 1.36 m up, looking to +Y."""
    m.box(CONC, -0.36, -0.78, 0, 0.36, -0.28, 0.24, b=0.025)
    m.lathe(IRON, [(0.22, 0), (0.22, 0.05), (0.09, 0.12), (0.065, 1.1), (0.1, 1.15), (0, 1.15)], 10)
    body = "paint:2f7f86"
    m.box(body, -0.11, -0.12, 0.82, 0.11, -0.03, 1.08, b=0.02)
    nbox(m, DARK, -0.012, -0.127, 0.96, 0.012, -0.119, 1.04)
    for x in (-0.155, 0.155):
        m.box(IRON, x - 0.025, -0.05, 1.14, x + 0.025, 0.05, 1.4)
    m.box(IRON, -0.17, -0.06, 1.12, 0.17, 0.06, 1.18)
    with m.at(0, 0, 1.36, rx=-90):  # local +z = +Y
        m.lathe(body, [(0, -0.28), (0.1, -0.28), (0.13, -0.22), (0.13, 0.12), (0.15, 0.16), (0.15, 0.4), (0.11, 0.4), (0.11, 0.36), (0, 0.36)], 12)
        m.lathe("plastic:23282b", [(0.035, -0.36), (0.055, -0.36), (0.045, -0.27)], 8)
        m.lathe("pane:9fc4d4", [(0, -0.355), (0.037, -0.355)], 8, inner=False)
        m.lathe("pane:6f9fb4", [(0.112, 0.385), (0, 0.386)], 12, inner=True)
    m.cyl(IRON, -0.2, 0, 1.36, 0.035, 0.4, seg=6, axis="x")
    m.mark("stand", 0, -0.52, 0.24)


def clump(m, mat, x, y, z, rx, rz, seed):
    """One dense tuft of a juniper."""
    lump(m, mat, (x, y, z), (rx, rx * 0.92, rz), 2, 0.42, seed)


@model("tf_juniper_a", ao=1.2, ao_gain=0.55)
def tf_juniper_a(m):
    """A tall mountain juniper, 4.8 m, a broken cone of dark tufts."""
    bark = "bark:8a6a4f"
    m.sweep(bark, [(0, 0, 0), (0, 0, 0.25), (0.08, 0, 0.8), (-0.04, 0.03, 1.8), (0.05, 0, 3.2)], 0.17, 7)
    m.lathe(bark, [(0.3, 0), (0.17, 0.3)], 7)
    for x, y, z, rx, rz, k in ((-0.38, -0.1, 1.55, 0.85, 0.55, 0), (0.48, 0.12, 1.85, 0.8, 0.55, 1), (-0.05, 0.3, 2.45, 0.95, 0.65, 2),
                               (0.2, -0.3, 2.85, 0.75, 0.6, 1), (-0.3, 0.02, 3.35, 0.68, 0.62, 0), (0.18, 0.08, 3.9, 0.55, 0.6, 2), (0.02, 0, 4.48, 0.3, 0.44, 0)):
        clump(m, ("leaf:54774a", "leaf:628555", "leaf:6f9260")[k], x, y, z, rx, rz, z * 2.3)


@model("tf_juniper_b", ao=1.0, ao_gain=0.55)
def tf_juniper_b(m):
    """A low wind-bent juniper, 3.3 m, on a split trunk."""
    bark = "bark:957358"
    m.lathe(bark, [(0.33, 0), (0.2, 0.35)], 7)
    m.sweep(bark, [(0, 0, 0.1), (-0.25, 0, 0.9), (-0.7, 0.05, 1.6), (-0.8, 0.05, 2.0)], 0.14, 6)
    m.sweep(bark, [(0, 0, 0.1), (0.2, 0, 1.0), (0.45, -0.05, 1.8), (0.6, 0, 2.45)], 0.12, 6)
    for x, y, z, rx, rz, k in ((-0.95, 0.05, 2.05, 0.8, 0.5, 0), (-0.45, -0.25, 2.3, 0.6, 0.45, 1), (0.55, 0.05, 2.5, 0.95, 0.55, 2),
                               (1.15, -0.1, 2.25, 0.6, 0.42, 0), (0.35, 0.2, 2.98, 0.55, 0.38, 1)):
        clump(m, ("leaf:66885a", "leaf:58794e", "leaf:769765")[k], x, y, z, rx, rz, x * 3.7 + z)


def rock(m, mat, sx, sy, sz, seed, sub=3):
    """A granite boulder: a ball cut by flat planes into broad facets, sitting on the ground."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    cuts = []
    for i in range(16):
        u, a = 1 - 2 * (i + 0.5) / 16, i * 2.39996 + seed
        q = math.sqrt(1 - u * u)
        cuts.append((Vector((q * math.cos(a), q * math.sin(a), u)), 0.72 + 0.16 * math.sin(i * 3.1 + seed * 2)))
    for v in bm.verts:
        p = v.co * (1 + 0.16 * noise.noise(v.co * 1.4 + Vector((seed, 0, seed))))
        for n, d in cuts:
            over = p.dot(n) - d
            if over > 0:
                p = p - n * over * 0.96
        v.co = p
    lo = Vector(tuple(min(v.co[i] for v in bm.verts) for i in range(3)))
    hi = Vector(tuple(max(v.co[i] for v in bm.verts) for i in range(3)))
    for v in bm.verts:
        x, y, z = ((v.co[i] - lo[i]) / (hi[i] - lo[i]) for i in range(3))
        zz = max(0.0, (z - 0.17) / 0.83) * sz
        v.co = Vector(((x - 0.5) * sx, (y - 0.5) * sy, zz))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    m.add(bm, mat, recalc=False)


@model("tf_rock_a", ao=0.6, ao_gain=0.55, smooth=32)
def tf_rock_a(m):
    """A granite boulder 1.5 m across."""
    rock(m, "stone:b09a80", 1.6, 1.3, 1.05, 1.3)


@model("tf_rock_b", ao=0.9, ao_gain=0.55, smooth=32)
def tf_rock_b(m):
    """A granite boulder 2.6 m across with a small one leaning on it."""
    rock(m, "stone:a68e74", 2.3, 1.9, 1.9, 4.2)
    with m.at(1.15, -0.45, 0):
        rock(m, "stone:b5a087", 0.95, 0.85, 0.65, 2.1, 2)


@model("tf_rock_c", ao=1.2, ao_gain=0.55, smooth=32)
def tf_rock_c(m):
    """A great granite boulder 4 m high."""
    rock(m, "stone:a89072", 3.4, 2.9, 4.0, 7.7)
    with m.at(-1.55, -0.75, 0):
        rock(m, "stone:b29c82", 1.3, 1.1, 1.0, 5.4, 2)


@model("tf_ridge", ao=6.0, ao_gain=0.45, smooth=24)
def tf_ridge(m):
    """A piece of the far mountain ridge for the horizon: 60 x 14 m, 22 m high, its ends and feet on the ground."""
    nx, ny = 30, 8
    ys = (-7.0, -5.3, -3.2, -1.2, 0.6, 2.6, 4.8, 7.0)
    shape = (0.0, 0.2, 0.45, 0.8, 1.0, 0.68, 0.34, 0.0)
    keys = ((-30, 0.0), (-24, 0.42), (-19, 0.58), (-14, 0.45), (-8, 0.86), (-3, 0.68), (3, 1.0), (8, 0.7), (13, 0.8), (18, 0.5), (23, 0.62), (30, 0.0))

    def crest_h(x):
        for (a, u), (b, v) in zip(keys, keys[1:]):
            if a <= x <= b:
                return u + (v - u) * (x - a) / (b - a)
        return 0.0

    pts = []
    for i in range(nx + 1):
        x = -30 + 60 * i / nx
        col = []
        for j in range(ny):
            n = noise.noise(Vector((x * 0.19, ys[j] * 0.33, 0.7)))
            edge = j in (0, ny - 1) or i in (0, nx)
            z = 0.0 if edge else max(0.0, 22 * crest_h(x) * shape[j] * (1 + 0.3 * n))
            dy = 0.0 if edge else 0.9 * noise.noise(Vector((x * 0.27, j * 1.9, 3.1)))
            dx = 0.0 if edge else 0.7 * noise.noise(Vector((x * 0.5, j * 2.3, 9.4)))
            col.append(Vector((x + dx, ys[j] + dy, z)))
        pts.append(col)
    k = 22 / max(p.z for c in pts for p in c)
    for c in pts:
        for p in c:
            p.z *= k
    groups = {}
    for i in range(nx):
        for j in range(ny - 1):
            a, b, c, d = pts[i][j], pts[i + 1][j], pts[i + 1][j + 1], pts[i][j + 1]
            for t in (((a, b, c), (a, c, d)) if (i + j) % 2 else ((a, b, d), (b, c, d))):
                if max(p.z for p in t) < 1e-6:
                    continue
                mid = sum(t, Vector()) / 3
                v = mid.z / 22 + 0.35 * noise.noise(mid * 0.16)
                mat = "stone:b39a7a" if v < 0.25 else ("stone:a89072" if v < 0.55 else "stone:9a8268")
                groups.setdefault(mat, []).append(t)
    for mat, tris in groups.items():
        bm = bmesh.new()
        vs = {}
        for t in tris:
            bm.faces.new([vs.get(id(p)) or vs.setdefault(id(p), bm.verts.new(p)) for p in t])
        m.add(bm, mat, recalc=False)
