"""The East-West Line of today: the Alstom Movia R151 and the platform of an elevated station (reference page:
features/kampung-quest-mrt/reference/r151.png). No operator logo, no car numbers; the game letters every display.

CAR FRAME (that of js/world/centre-train-car.js, in Blender axes): x along the track, car centre at 0, the cab of an end
car at +x; z up from the car group's origin (the game's y): floor at 0.6, door openings 0.6 .. 2.5; y across, the
PLATFORM SIDE is -y (the game's +z). Doors at x = -3.4 and +3.4, 1.5 m wide; wall skin at |y| = 1.48, lining at 1.40.
The car is shortened to 11.5 m (real: 22.8 m, 4 doors a side).
Shells have outward faces only and the interiors inward faces only: draw both, plus the leaves, for a complete car.
r151_door / r151_door_r: origin at the leaf's centre (put it at y = -+1.525, z = 1.55); r151_door goes left of a door
centre (white rubber on its +x edge), r151_door_r right of it; the face at -y is the outer one.
r151_strap: origin on the rail; hang one at every point of STRAPS.
Platform assets: origin at the foot, front -y, except ew_info and ew_sign (origin at the ceiling they hang from),
ew_fan_rod / ew_fan_blades (origin at the centre of the blades, on the turning axis) and ew_vault (x = centre of the
4.2 m bay, y = 0 the middle of the 12.4 m platform, z = 0 the platform floor)."""
import math

import bpy  # noqa: F401  (first: with the pip bpy, bmesh and mathutils only exist after it)
import bmesh
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

from envkit import model, rrect

# ------------------------------------------------------------------ the car's measures
DOORS, GAP, FLOOR, TOPD = (-3.4, 3.4), 0.75, 0.6, 2.5
WALL, LINE, HALF, END = 1.48, 1.40, 5.75, 5.65
CAB = 4.9  # the cab partition of an end car
RAIL_Y, RAIL_Z = 0.62, 2.66
STRAPS = [(x, s * RAIL_Y, RAIL_Z) for s in (-1, 1) for x in (-4.2, -2.9, -1.6, 0.0, 1.6, 2.9, 4.2)]
POLES = [(-2.3, 0.0), (0.0, 0.0), (2.3, 0.0)]  # the split poles in the aisle (x, y)

WHITE, RED, GREEN = "plastic:e9ebe9", "plastic:e8433a", "plastic:1fb04a"
BAND, ROOF, ACBOX = "plastic:23272e", "plastic:333b4c", "dark:3b4354"
SKIRT, BOGIE, BLACK = "plastic:63666d", "dark:26282b", "plastic:14171b"
STEEL, SEAM, PANE = "metal:b9bec3", "dark:3a3d42", "plastic:4a5866"
LINING, FLOORC, PLATE = "plastic:e8eaea", "plastic:808285", "metal:9aa0a6"
SEAT, SEAT2 = "plastic:@seat=3fc04a", "plastic:@seat2=1f9e86"

# the cab's nose: height, x at the middle, x at the corner, half width, half width of the black glass
NOSE = [(0.60, 5.74, 5.52, 1.48, 0.00), (1.00, 5.80, 5.58, 1.48, 0.00), (1.06, 5.80, 5.58, 1.48, 0.55),
        (1.20, 5.79, 5.57, 1.48, 0.84), (1.40, 5.76, 5.55, 1.48, 1.04), (1.70, 5.69, 5.50, 1.48, 1.15),
        (2.20, 5.53, 5.36, 1.48, 1.20), (2.60, 5.36, 5.20, 1.48, 1.20), (2.95, 5.20, 5.04, 1.48, 1.17),
        (3.25, 5.00, 4.84, 1.48, 1.08), (3.40, 4.87, 4.73, 1.40, 0.97), (3.50, 4.75, 4.66, 1.22, 0.82),
        (3.55, 4.67, 4.62, 0.90, 0.62)]
CROWN = (4.60, 3.58)
ROOFLINE = [(1.48, 3.25), (1.40, 3.40), (1.22, 3.50), (0.90, 3.55), (0.0, 3.58)]


# ------------------------------------------------------------------ faces
def faces(m, mat, polys, out):
    """Flat polygons as one part, each turned so that it looks along `out` (a vector, a list of one each, or a function of the centre)."""
    bm, seen = bmesh.new(), {}
    for k_, pts in enumerate(polys):
        p = []
        for q in pts:
            if not p or (Vector(q) - Vector(p[-1])).length > 1e-5:
                p.append(q)
        while len(p) > 2 and (Vector(p[0]) - Vector(p[-1])).length < 1e-5:
            p.pop()
        if len(p) < 3:
            continue
        n = Vector((0, 0, 0))
        for a, b in zip(p, p[1:] + p[:1]):
            n += Vector(a).cross(Vector(b))
        mid = sum((Vector(q) for q in p), Vector()) / len(p)
        if n.length < 1e-7:
            continue
        if n.dot(Vector(out(mid) if callable(out) else out[k_] if isinstance(out, list) else out)) < 0:
            p, n = p[::-1], -n
        vs = []
        for q in p:
            k = tuple(round(c, 5) for c in q)
            if k not in seen:
                seen[k] = bm.verts.new(q)
            vs.append(seen[k])
        parts = [range(len(vs))]
        if len(vs) > 4:  # an outline with inward corners: cut it up here, Blender's own cut loses pieces
            u, v = [i for i in range(3) if i != max(range(3), key=lambda i: abs(n[i]))]
            parts = tessellate_polygon([[Vector((q[u], q[v], 0)) for q in p]])
        for t in parts:
            f = [vs[i] for i in t]
            a, b, c = (f[0].co, f[1].co, f[2].co)
            if len(f) == 3:
                cr = (b - a).cross(c - a)
                if cr.length < 1e-7:
                    continue
                if cr.dot(n) < 0:
                    f.reverse()
            if len(set(f)) == len(f) and bm.faces.get(f) is None:
                bm.faces.new(f)
    if bm.faces:
        m.add(bm, mat, recalc=False)
    else:
        bm.free()


def face(m, mat, pts, out):
    faces(m, mat, [pts], out)


def holed(m, mat, loops, at, out):
    """A flat polygon with holes: `loops` = outline then holes in 2D, `at(u, v)` puts a point in space."""
    flat = [q for lp in loops for q in lp]
    tris = tessellate_polygon([[Vector((u, v, 0)) for u, v in lp] for lp in loops])
    faces(m, mat, [[at(*flat[i]) for i in t] for t in tris], out)


def ring(m, mat, a, b, out):
    """The band between two closed outlines of equal length."""
    n = len(a)
    faces(m, mat, [[a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]] for i in range(n)], out)


def xz(y):
    return lambda u, v: (u, y, v)


def panel(m, mat, x0, x1, z0, z1, y, side):
    """A flat rectangle at y that looks along side * y."""
    face(m, mat, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], (0, side, 0))


def floorq(m, mat, x0, x1, y0, y1, z, up=1):
    face(m, mat, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], (0, 0, up))


def endq(m, mat, x, y0, y1, z0, z1, to):
    face(m, mat, [(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)], (to, 0, 0))


def box5(m, mat, x0, y0, z0, x1, y1, z1, skip=""):
    """A box without the faces named in `skip` ("+z -y"): nothing is drawn where nobody looks."""
    lo, hi = (x0, y0, z0), (x1, y1, z1)
    for ax in range(3):
        for s in (0, 1):
            if f"{'-+'[s]}{'xyz'[ax]}" in skip.split():
                continue
            u, v = [i for i in range(3) if i != ax]
            p = []
            for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                q = [0, 0, 0]
                q[ax], q[u], q[v] = (hi if s else lo)[ax], (hi if a else lo)[u], (hi if b else lo)[v]
                p.append(tuple(q))
            n = [0, 0, 0]
            n[ax] = 1 if s else -1
            face(m, mat, p, tuple(n))


# ------------------------------------------------------------------ the stripes
def stepped(x, normal, at_door):
    """The height of a stripe at x: `at_door` round a door, `normal` away from it, a slant between."""
    t = min(abs(x - d) for d in DOORS)
    k = min(1.0, max(0.0, (1.02 - t) / 0.20))
    return normal + (at_door - normal) * k


def green(x):
    return stepped(x, 1.38, 1.05)


def red(x):
    return stepped(x, 2.50, 2.63)


BREAKS = sorted({d + s * e for d in DOORS for s in (-1, 1) for e in (0.82, 1.02)})


def xs_of(a, b):
    return [a] + [x for x in BREAKS if a + 1e-6 < x < b - 1e-6] + [b]


def nose(z, i):
    """Column i of NOSE at height z."""
    if z <= NOSE[0][0]:
        return NOSE[0][i]
    for a, b in zip(NOSE, NOSE[1:]):
        if z <= b[0]:
            return a[i] + (b[i] - a[i]) * (z - a[0]) / (b[0] - a[0])
    return NOSE[-1][i]


def xedge(z):
    return nose(z, 2)


def layers(x_end):
    """(colour, bottom(x), top(x)) of the side wall from the floor to the roof."""
    return [(WHITE, lambda x: FLOOR - 0.01, green), (GREEN, green, lambda x: green(x) + 0.1),
            (BAND, lambda x: green(x) + 0.1, red), (RED, red, lambda x: red(x) + 0.1),
            (WHITE, lambda x: red(x) + 0.1, lambda x: 3.25)]


def window(x0, x1, z0=1.6, z1=2.4, r=0.12, n=3):
    return rrect(x0, z0, x1, z1, r, n)


def side_wall(m, s, segs, windows, pane="glass:9fb4c2"):
    """One side of a shell (s = -1 platform side): the stripes between the doors and over them."""
    y = s * WALL
    for a, b in segs:
        xs = xs_of(a, b)
        for mat, lo, hi in layers(b):
            outline = [(x, lo(x)) for x in xs] + [(x, hi(x)) for x in reversed(xs)]
            holes = [window(*w) for w in windows if mat == BAND and a < w[0] < b]
            if holes:
                holed(m, mat, [outline] + holes, xz(y), (0, s, 0))
            else:
                face(m, mat, [(u, y, v) for u, v in outline], (0, s, 0))
    for d in DOORS:
        a, b = d - GAP, d + GAP
        for mat, z0, z1 in ((BAND, TOPD, red(d)), (RED, red(d), red(d) + 0.1), (WHITE, red(d) + 0.1, 3.25)):
            panel(m, mat, a, b, z0, z1, y, s)
    for x0, x1 in windows:
        face(m, pane, [(u, s * (WALL - 0.005), v) for u, v in window(x0, x1)], (0, s, 0))


def cab_side(m, s):
    """The side of an end car from the second door to the slanting corner of the nose."""
    y, a = s * WALL, DOORS[1] + GAP

    # the stripes come down and go up again next to the door
    near = [a, DOORS[1] + 0.82, DOORS[1] + 1.02]
    for mat, lo, hi in layers(5.1):
        face(m, mat, [(x, y, lo(x)) for x in near] + [(x, y, hi(x)) for x in reversed(near)], (0, s, 0))
    b = near[-1]

    def strip(mat, z0, z1, stop=None):
        zs = sorted({z0, z1} | {r[0] for r in NOSE if z0 < r[0] < z1} | {z for z in (1.6, 1.9, 2.25) if z0 < z < z1})
        cut = [(stop(z) if stop else xedge(z), z) for z in zs]
        face(m, mat, [(u, y, v) for u, v in [(b, z0)] + cut + [(b, z1)]], (0, s, 0))
        if stop:
            face(m, WHITE, [(u, y, v) for u, v in cut + [(xedge(z), z) for z in reversed(zs)]], (0, s, 0))

    wedge = [(1.48, 5.12), (1.6, 5.27), (1.9, 5.34), (2.25, 5.25), (2.5, 5.08)]

    def round_end(z):
        for (z0, x0), (z1, x1) in zip(wedge, wedge[1:]):
            if z <= z1:
                return x0 + (x1 - x0) * (z - z0) / (z1 - z0)
        return wedge[-1][1]

    strip(WHITE, FLOOR - 0.01, 1.38)
    strip(GREEN, 1.38, 1.48, lambda z: 5.38)
    strip(BAND, 1.48, 2.50, round_end)
    strip(RED, 2.50, 2.60, lambda z: 5.08)
    strip(WHITE, 2.60, 3.25)
    # the driver's door: its seams, window and two grab rails
    f = s * (WALL + 0.004)
    for x0, x1, z0, z1 in ((4.44, 4.455, 0.62, 2.46), (5.0, 5.015, 0.62, 2.46), (4.455, 5.0, 2.445, 2.46)):
        panel(m, SEAM, x0, x1, z0, z1, f, s)
    face(m, "plastic:c9cfd4", [(u, s * (WALL + 0.005), v) for u, v in window(4.53, 4.93, 1.63, 2.32, 0.11, 2)], (0, s, 0))
    face(m, PANE, [(u, s * (WALL + 0.010), v) for u, v in window(4.56, 4.90, 1.66, 2.29, 0.09, 2)], (0, s, 0))
    with m.fine():
        for x in (4.39, 5.07):
            m.sweep(STEEL, [(x, s * WALL, 0.78), (x, s * 1.525, 0.85), (x, s * 1.525, 1.85), (x, s * WALL, 1.92)], 0.016, 5,
                    up=(1, 0, 0), caps=False)


def roof(m, x0, ends=None):
    """The rounded roof from x0 to each profile point's end (`ends`: x per point of ROOFLINE)."""
    ends = ends or [END] * len(ROOFLINE)
    for s in (-1, 1):
        rows = [[(x0, s * w, z), (e, s * w, z)] for (w, z), e in zip(ROOFLINE, ends)]
        faces(m, ROOF, [[a[0], a[1], b[1], b[0]] for a, b in zip(rows, rows[1:])], lambda c, s=s: (0, c.y or s * 0.1, c.z - 2.4))


def aircon(m, b=0.05):
    for x0, x1 in ((-3.7, -1.3), (1.0, 3.4)):
        m.box(ACBOX, x0, -0.9, 3.53, x1, 0.9, 3.70, b=b)
        with m.fine():
            for i in range(6):
                x = x0 + 0.35 + i * (x1 - x0 - 0.7) / 5
                for s in (-1, 1):
                    panel(m, "dark:12151b", x - 0.09, x + 0.09, 3.585, 3.645, s * 0.905, s)


def bogie(m, x):
    for s in (-1, 1):
        box5(m, BOGIE, x - 1.05, min(s * 0.78, s * 0.92), 0.30, x + 1.05, max(s * 0.78, s * 0.92), 0.47)
        for a in (-0.6, 0.6):
            m.cyl(BOGIE, x + a, min(s * 0.68, s * 0.80), 0.36, 0.21, 0.12, seg=10, axis="y")
            with m.fine():
                face(m, PLATE, [(x + a + 0.075 * math.cos(k * math.pi / 3), s * 0.935, 0.375 + 0.065 * math.sin(k * math.pi / 3))
                                for k in range(6)], (0, s, 0))
    box5(m, BOGIE, x - 0.25, -0.78, 0.33, x + 0.25, 0.78, 0.585, "-y +y")
    for a in (-0.6, 0.6):
        box5(m, BOGIE, x + a - 0.04, -0.70, 0.32, x + a + 0.04, 0.70, 0.40, "-y +y")


def underframe(m, x0, x1):
    box5(m, SKIRT, x0, -1.465, 0.40, x1, 1.465, 0.592)
    for a, b, z in ((-2.35, -0.95, 0.17), (-0.8, 0.55, 0.22), (0.7, 2.35, 0.17)):
        m.box(BOGIE, a, -1.22, z, b, 1.22, 0.42, b=0.03)
    for b in (-3.9, 3.9):
        bogie(m, b)


def gangway_end(m, e):
    """The end wall of a car at e = -1 or +1 with the open gangway and its half of the bellows."""
    x = e * END
    outline = [(-WALL, FLOOR - 0.01), (WALL, FLOOR - 0.01)] + ROOFLINE + [(-w, z) for w, z in reversed(ROOFLINE[:-1])]
    hole = [(-0.75, 0.62), (0.75, 0.62)] + rrect(-0.75, 1.0, 0.75, 2.65, 0.15, 2)[:6]
    holed(m, WHITE, [outline, hole], lambda u, v: (x, u, v), (e, 0, 0))
    outer = [(-1.36, 0.59), (1.36, 0.59)] + rrect(-1.36, 1.0, 1.36, 3.18, 0.25, 2)[:6]
    m.prism("dark:2b2d31", outer, x, e * HALF, plane="yz", holes=[hole])


def destination(m):
    """The destination panel over the windscreen, following the glass."""
    zs, ys = (2.98, 3.10, 3.24), (-0.55, -0.28, 0.0, 0.28, 0.55)
    g = [[(front_x(y, z) + 0.012, y, z) for y in ys] for z in zs]
    faces(m, "dark:05070a", [[g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]] for j in range(2) for i in range(4)], (1, 0, 0.4))
    m.mark("dest", front_x(0, 3.10) + 0.03, 0, 3.10)


def columns(row):
    """The half widths a row of the nose is cut at (0 .. the corner); the first two cells are the black glass."""
    w, b = row[3], row[4]
    return [0, b * 0.5, b, (b + w) / 2, w * 0.93, w]


def row_x(row, y):
    """x of the nose's surface at height row and |y|, on the mesh's straight pieces."""
    ys = columns(row)
    f = lambda v: row[1] - (row[1] - row[2]) * (v / row[3]) ** 4  # noqa: E731
    y = min(abs(y), row[3])
    for a, b in zip(ys, ys[1:]):
        if y <= b and b > a:
            return f(a) + (f(b) - f(a)) * (y - a) / (b - a)
    return row[2]


def front_x(y, z):
    for a, b in zip(NOSE, NOSE[1:]):
        if z <= b[0]:
            k = max(0, (z - a[0]) / (b[0] - a[0]))
            return row_x(a, y) * (1 - k) + row_x(b, y) * k
    return row_x(NOSE[-1], y)


def cab_front(m, lamps=True):
    """The slanting face: black glass in a white frame, windscreens, headlights, the destination panel."""
    black, white, dark = [], [], []
    for a, b in zip(NOSE, NOSE[1:]):
        ca, cb = columns(a), columns(b)
        for s in (-1, 1):
            for i in range(5):
                quad = [(row_x(a, ca[i]), s * ca[i], a[0]), (row_x(a, ca[i + 1]), s * ca[i + 1], a[0]),
                        (row_x(b, cb[i + 1]), s * cb[i + 1], b[0]), (row_x(b, cb[i]), s * cb[i], b[0])]
                (black if i < 2 else white if b[0] <= 3.50 else dark).append(quad)
    top = NOSE[-1]
    cols = columns(top)
    cap = [(row_x(top, v), -v, top[0]) for v in reversed(cols)] + [(row_x(top, v), v, top[0]) for v in cols[1:]]
    faces(m, ROOF, [[cap[i], cap[i + 1], (CROWN[0], 0, CROWN[1])] for i in range(len(cap) - 1)], (0.6, 0, 1))
    for mat, q in ((BLACK, black), (WHITE, white), (ROOF, dark)):
        faces(m, mat, q, (1, 0, 0.3))

    def on(mat, pts, lift):
        face(m, mat, [(front_x(y, z) + lift, y, z) for y, z in pts], (1, 0, 0.3))

    for s in (-1, 1):
        # the two side windscreens, the middle one is the emergency door
        for z0, z1 in ((1.72, 2.20), (2.20, 2.60), (2.60, 2.90)):
            on("plastic:2a3542", [(s * 0.55, z0), (s * 1.04, z0), (s * 1.04, z1), (s * 0.55, z1)], 0.016)
        if lamps:
            on("bulb:@lamp=fff4d8", [(s * 0.70, 1.38), (s * 0.93, 1.50), (s * 0.97, 1.39), (s * 0.80, 1.28)], 0.018)
        with m.fine():
            for z0, z1 in ((1.06, 1.40), (1.40, 1.70), (1.70, 2.20), (2.20, 2.60), (2.60, 2.90)):
                on("dark:4a545e", [(s * 0.45, z0), (s * 0.475, z0), (s * 0.475, z1), (s * 0.45, z1)], 0.016)
            on("dark:6b737b", [(s * 0.66, 1.75), (s * 0.69, 1.75), (s * 0.90, 2.35), (s * 0.87, 2.36)], 0.032)
    destination(m)


def nose_below(m):
    """The grey valance, the coupler and the sill under the cab."""
    m.prism(SKIRT, [(5.1, -1.465), (5.48, -1.465), (5.66, -0.8), (5.71, 0), (5.66, 0.8), (5.48, 1.465), (5.1, 1.465)],
            0.40, 0.592, plane="xy")
    m.box(BOGIE, 5.35, -0.20, 0.30, 5.82, 0.20, 0.46, b=0.02)
    m.box(BOGIE, 5.78, -0.26, 0.31, 5.88, 0.26, 0.45, b=0.015)
    with m.fine():
        for s in (-1, 1):
            endq(m, "paint:e8c23a", 5.884, s * 0.17, s * 0.24, 0.34, 0.42, 1)
            m.box(BOGIE, 5.35, s * 0.95 - 0.12, 0.22, 5.62, s * 0.95 + 0.12, 0.42, b=0.02)


@model("r151_mid", ground=False, ao=0.6, ao_gain=0.5)
def mid(m):
    """A middle car's shell: both ends open to the gangway."""
    segs = [(-END, DOORS[0] - GAP), (DOORS[0] + GAP, DOORS[1] - GAP), (DOORS[1] + GAP, END)]
    for s in (-1, 1):
        side_wall(m, s, segs, [(-5.35, -4.45), (-2.3, 2.3), (4.45, 5.35)])
    roof(m, -END)
    aircon(m)
    underframe(m, -5.55, 5.55)
    for e in (-1, 1):
        gangway_end(m, e)


@model("r151_end", ground=False, ao=0.6, ao_gain=0.5)
def end(m):
    """An end car's shell: the cab at +x, the gangway at -x."""
    segs = [(-END, DOORS[0] - GAP), (DOORS[0] + GAP, DOORS[1] - GAP)]
    for s in (-1, 1):
        side_wall(m, s, segs, [(-5.35, -4.45), (-2.3, 2.3)])
        cab_side(m, s)
    roof(m, -END, [nose(z, 2) for _, z in ROOFLINE[:-1]] + [CROWN[0]])
    cab_front(m)
    aircon(m)
    underframe(m, -5.55, 5.1)
    nose_below(m)
    gangway_end(m, -1)


# ------------------------------------------------------------------ door leaves and straps
def leaf(m, e):
    """One leaf, 0.75 x 1.9 m round its centre, its rubber edge at the side e."""
    w, h = 0.375, 0.95
    lo, g0, g1 = -h, 1.05 - 1.55, 1.14 - 1.55
    hole = rrect(-0.21, 1.52 - 1.55, 0.21, 2.33 - 1.55, 0.11, 2)
    for y, s in ((-0.025, -1), (0.025, 1)):
        if s < 0:
            panel(m, "plastic:@low=e9ebe9", -w, w, lo, g0, y, s)
            panel(m, "plastic:@line=1fb04a", -w, w, g0, g1, y, s)
            holed(m, BAND, [[(-w, g1), (w, g1), (w, h), (-w, h)], hole], xz(y), (0, s, 0))
        else:
            holed(m, "plastic:dfe2e4", [[(-w, lo), (w, lo), (w, h), (-w, h)], hole], xz(y), (0, s, 0))
    for x, s in ((-w, -1), (w, 1)):
        endq(m, BAND, x, -0.025, 0.025, lo, h, s)
    floorq(m, BAND, -w, w, -0.025, 0.025, h)
    floorq(m, BAND, -w, w, -0.025, 0.025, lo, -1)
    n = len(hole)
    faces(m, "plastic:c9cfd4", [[(a[0], -0.025, a[1]), (b[0], -0.025, b[1]), (b[0], 0.025, b[1]), (a[0], 0.025, a[1])]
                                for a, b in ((hole[i], hole[(i + 1) % n]) for i in range(n))],
          lambda c: (-c.x, 0, (2.33 + 1.52) / 2 - 1.55 - c.z))
    face(m, "glass:9fb4c2", [(u, 0, v) for u, v in hole], (0, -1, 0))
    panel(m, "plastic:ffffff", min(e * w, e * (w - 0.016)), max(e * w, e * (w - 0.016)), lo, h, -0.030, -1)


@model("r151_door", ground=False, ao=0.2, ao_gain=0.3)
def door(m):
    """The leaf left of a door centre."""
    leaf(m, 1)


@model("r151_door_r", ground=False, ao=0.2, ao_gain=0.3)
def door_r(m):
    """The leaf right of a door centre."""
    leaf(m, -1)


@model("r151_strap", ground=False, ao=0.15, ao_gain=0.3)
def strap(m):
    """One hand strap, hanging from the rail at its origin: a dark band and a triangle grip with finger bumps."""
    m.box("plastic:4a474c", -0.019, -0.027, -0.17, 0.019, 0.027, 0.028)
    out = [(-0.085, -0.348), (0.085, -0.348), (0.098, -0.318), (0.026, -0.150), (-0.026, -0.150), (-0.098, -0.318)]
    inn = [(-0.062, -0.305), (-0.041, -0.292), (-0.021, -0.311), (0.0, -0.294), (0.021, -0.311), (0.041, -0.292),
           (0.062, -0.305), (0.0, -0.188)]
    m.prism("plastic:@grip=3fc04a", out, -0.014, 0.014, plane="yz", holes=[inn])


# ------------------------------------------------------------------ interiors
def bench(m, s, x0, n, wide, priority):
    """A run of n moulded seats on side s from x0, each `wide`; `priority` = the seats drawn in the second colour."""
    ridge = [(1.400, 0.90), (0.930, 0.90), (0.895, 1.010), (0.935, 1.078), (1.200, 1.070), (1.275, 1.200), (1.330, 1.500),
             (1.398, 1.520)]
    dish = [(1.400, 0.90), (0.930, 0.90), (0.895, 0.995), (0.940, 1.052), (1.170, 1.012), (1.315, 1.190), (1.355, 1.560),
            (1.398, 1.590)]
    for i in range(n):
        a = x0 + i * wide
        secs = [(a, ridge), (a + 0.075, dish), (a + wide - 0.075, dish), (a + wide, ridge)]
        rows = [[(x, s * y, z) for y, z in p] for x, p in secs]
        mat = SEAT2 if i in priority else SEAT
        polys, outs = [], []
        for (_, prof), p, q in zip(secs, rows, rows[1:]):
            for j in range(len(ridge) - 1):
                polys.append([p[j], p[j + 1], q[j + 1], q[j]])
                (a0, z0), (a1, z1) = prof[j], prof[j + 1]
                outs.append((0, -s * (z1 - z0), a1 - a0))
        faces(m, mat, polys, outs)
        if i in (0, n - 1):
            for x, e in ((a, -1), (a + wide, 1)):
                if (e < 0 and i == 0) or (e > 0 and i == n - 1):
                    face(m, mat, [(x, s * y, z) for y, z in ridge], (e, 0, 0))
    box5(m, "dark:3a3d42", x0 + 0.08, min(s * 1.08, s * LINE), FLOOR, x0 + n * wide - 0.08, max(s * 1.08, s * LINE), 0.90,
         "-z +y" if s > 0 else "-z -y")


def lining(m, s, x_end, windows):
    """The white wall of one side with its recessed windows, skirting and the door reveals."""
    y = s * LINE
    segs = [(-END + 0.02, DOORS[0] - GAP), (DOORS[0] + GAP, DOORS[1] - GAP), (DOORS[1] + GAP, x_end)]
    for a, b in segs:
        holes = [(window(x0 - 0.05, x1 + 0.05, 1.55, 2.45, 0.16, 3), (x0, x1)) for x0, x1 in windows if a < x0 < b]
        outline = [(a, FLOOR), (b, FLOOR), (b, 2.62), (a, 2.62)]
        holed(m, LINING, [outline] + [h for h, _ in holes], xz(y), (0, -s, 0))
        for h, (x0, x1) in holes:
            l0 = [(u, y, v) for u, v in h]
            l1 = [(u, s * 1.455, v) for u, v in window(x0, x1, 1.6, 2.4, 0.12, 3)]
            l2 = [(u, s * 1.462, v) for u, v in window(x0 + 0.04, x1 - 0.04, 1.64, 2.36, 0.09, 3)]
            ring(m, LINING, l0, l1, (0, -s, 0))
            ring(m, "dark:1d2024", l1, l2, (0, -s, 0))
        panel(m, "dark:3a3d42", a, b, FLOOR, 0.72, s * (LINE - 0.006), -s)
    for d in DOORS:
        a, b = d - GAP, d + GAP
        panel(m, LINING, a, b, TOPD, 2.62, y, -s)
        for x, to in ((a, 1), (b, -1)):
            endq(m, LINING, x, s * LINE, s * WALL, FLOOR, TOPD, to)
        floorq(m, LINING, a, b, s * LINE, s * WALL, TOPD, -1)
        floorq(m, PLATE, a, b, s * LINE, s * WALL, FLOOR)


CEIL = [(1.40, 2.62), (1.22, 2.84), (0.98, 2.925), (0.76, 2.965), (0.52, 2.99)]


def ceiling(m, x0, x1):
    """Coves, two long light strips, perforated panels between them."""
    cuts = [x0, -2.95, -2.85, -0.05, 0.05, 2.85, 2.95, x1]
    down = lambda c: (0, -c.y, 2.0 - c.z)  # noqa: E731
    for s in (-1, 1):
        rows = [[(x0, s * a, z), (x1, s * a, z)] for a, z in CEIL]
        for k in (0, 1, 3):
            face(m, LINING, [rows[k][0], rows[k][1], rows[k + 1][1], rows[k + 1][0]], down)
        (a0, z0), (a1, z1) = CEIL[2], CEIL[3]
        for i, (u, v) in enumerate(zip(cuts, cuts[1:])):
            face(m, LINING if i % 2 else "bulb:fffaf0", [(u, s * a0, z0), (v, s * a0, z0), (v, s * a1, z1), (u, s * a1, z1)], down)
        floorq(m, "dark:6c737a", x0, x1, s * 0.515, s * 0.545, 2.983, -1)
    floorq(m, "plastic:d3d7da", x0, x1, -0.52, 0.52, 2.99, -1)
    with m.fine():
        for cx in (-3.4, -1.3, 1.3, 3.4):
            for i in range(7):
                floorq(m, "dark:50565d", cx - 0.35 + i * 0.11, cx - 0.30 + i * 0.11, -0.28, 0.28, 2.984, -1)


def split_pole(m, x, top):
    """The pole that parts into three at hand height."""
    m.cyl(PLATE, x, 0, FLOOR, 0.045, 0.03, seg=8)
    m.sweep(STEEL, [(x, 0, FLOOR), (x, 0, 1.14)], 0.022, 6, up=(1, 0, 0), caps=False)
    m.sweep(STEEL, [(x, 0, 2.16), (x, 0, top)], 0.022, 6, up=(1, 0, 0), caps=False)
    for k in range(3):
        a = math.radians(90 + 120 * k)
        pts = [(x + r * math.cos(a), r * math.sin(a), z) for r, z in ((0, 1.10), (0.082, 1.28), (0.132, 1.52), (0.132, 1.78), (0.082, 2.02), (0, 2.20))]
        m.sweep(STEEL, pts, 0.016, 4, up=(-math.sin(a), math.cos(a), 0), caps=False)


def screen(m, x, s):
    """The draught screen at a bench's end: glass, the white leaf curve, and its bent pole up to the ceiling."""
    edge = [(1.40, 0.92), (0.97, 0.92), (0.95, 1.50), (1.01, 1.76), (1.14, 1.93), (1.40, 2.02)]
    face(m, "glass:cfe3ea", [(x, s * a, z) for a, z in edge], (1, 0, 0))
    leafy = [(1.385, 1.10), (1.22, 1.19), (1.10, 1.36), (1.03, 1.58), (1.02, 1.76), (1.09, 1.55), (1.17, 1.38), (1.27, 1.25),
             (1.385, 1.17)]
    with m.fine():
        for e in (-1, 1):
            face(m, "plastic:f4f6f6", [(x + e * 0.006, s * a, z) for a, z in leafy], (e, 0, 0))
    m.sweep(STEEL, [(x, s * LINE, 0.95), (x, s * 0.95, 0.95), (x, s * 0.93, 1.72), (x, s * 0.99, 2.25), (x, s * 1.16, 2.87)],
            0.02, 5, up=(1, 0, 0), caps=False)


def grip_bar(m, path, up):
    m.sweep(STEEL, path, 0.018, 5, up=up, caps=False)


def display(m, d, s, name):
    """The screen on the cove above a door (dark; the game letters it at the mark)."""
    a, b = Vector((0, 1.40, 2.62)), Vector((0, 1.22, 2.84))
    along = (b - a).normalized()
    n = Vector((0, -along.z, along.y))  # into the car, on the +y side

    def quad(mat, half, t0, t1, lift):
        p = [a.lerp(b, t) + n * lift for t in (t0, t1)]
        face(m, mat, [(d - half, s * p[0].y, p[0].z), (d + half, s * p[0].y, p[0].z),
                      (d + half, s * p[1].y, p[1].z), (d - half, s * p[1].y, p[1].z)], (0, -s, -1))

    quad("plastic:c3c8cc", 0.49, 0.06, 0.94, 0.006)
    quad("dark:0d1116", 0.45, 0.13, 0.87, 0.012)
    c = a.lerp(b, 0.5) + n * 0.02
    m.mark(name, d, s * c.y, c.z)


def cross_display(m):
    """The screen across the aisle in the middle of the car, one face to each end."""
    box5(m, LINING, -0.05, -0.50, 2.70, 0.05, 0.50, 2.90)
    for e, name in ((-1, "disp4"), (1, "disp5")):
        endq(m, "dark:0d1116", e * 0.056, -0.46, 0.46, 2.725, 2.875, e)
        m.mark(name, e * 0.065, 0, 2.80)
    for s in (-1, 1):
        m.box(PLATE, -0.02, s * 0.42 - 0.02, 2.89, 0.02, s * 0.42 + 0.02, 2.992)


def inside_end(m, e, x, open_way):
    """An end wall seen from inside: round the gangway, or the cab partition."""
    outline = [(-LINE, FLOOR), (LINE, FLOOR)] + [(a, z) for a, z in CEIL] + [(-a, z) for a, z in reversed(CEIL)]
    if not open_way:
        face(m, LINING, [(x, u, v) for u, v in outline], (-e, 0, 0))
        endq(m, "plastic:dde0e2", x - e * 0.006, -0.36, 0.36, FLOOR, 2.45, -e)
        endq(m, "dark:20252b", x - e * 0.012, -0.22, 0.22, 1.55, 2.20, -e)
        endq(m, PLATE, x - e * 0.012, 0.25, 0.30, 1.45, 1.65, -e)
    else:
        hole = [(-0.70, 0.62), (0.70, 0.62)] + rrect(-0.70, 1.0, 0.70, 2.55, 0.12, 2)[:6]
        holed(m, LINING, [outline, hole], lambda u, v: (x, u, v), (-e, 0, 0))
        inner = [(x, u, v) for u, v in hole]
        outer = [(e * END, u, v) for u, v in hole]
        ring(m, LINING, inner, outer, lambda c: (0, -c.y, 1.6 - c.z))
        floorq(m, PLATE, x, e * HALF, -0.70, 0.70, 0.626)
        with m.fine():
            for i in range(3):
                u = x + e * (0.025 + i * 0.032)
                floorq(m, "dark:5a6066", min(u, u + e * 0.014), max(u, u + e * 0.014), -0.68, 0.68, 0.631)
    with m.fine():
        for s in (-1, 1):
            u = x - e * 0.055
            grip_bar(m, [(x, s * 0.90, 1.05), (u, s * 0.90, 1.12), (u, s * 0.90, 2.0), (x, s * 0.90, 2.07)], (0, 1, 0))


def interior(m, cab):
    x1 = CAB if cab else END - 0.02
    windows = [(-5.35, -4.45), (-2.3, 2.3)] + ([] if cab else [(4.45, 5.35)])
    floorq(m, FLOORC, -END + 0.02, x1, -LINE, LINE, FLOOR)
    for s in (-1, 1):
        lining(m, s, x1, windows)
        bench(m, s, -5.55, 2, 0.60, ())
        bench(m, s, -1.96, 8, 0.49, (0, 7))
        if not cab:
            bench(m, s, 4.35, 2, 0.60, ())
        for x in (-4.30, -2.02, 2.02, 4.28):
            screen(m, x, s)
        for x in (-2.32, 2.32):  # perch seats by the doors
            prof = [(1.40, 1.26), (1.31, 1.27), (1.27, 1.33), (1.27, 1.44), (1.31, 1.50), (1.40, 1.51)]
            m.prism(SEAT2, [(s * a, z) for a, z in prof], x - 0.21, x + 0.21, plane="yz")
        with m.fine():
            for d in DOORS:
                for x in (d - 0.83, d + 0.83):
                    grip_bar(m, [(x, s * LINE, 1.05), (x, s * 1.34, 1.13), (x, s * 1.34, 2.05), (x, s * LINE, 2.13)], (1, 0, 0))
        m.sweep(STEEL, [(-5.35, s * RAIL_Y, RAIL_Z), (x1 - 0.15, s * RAIL_Y, RAIL_Z)], 0.022, 6)
        with m.fine():
            for x in (-5.2, -3.4, -0.8, 0.8, 3.4, x1 - 0.3):
                m.sweep(STEEL, [(x, s * RAIL_Y, RAIL_Z), (x, s * RAIL_Y, 2.98)], 0.014, 4, up=(1, 0, 0), caps=False)
    for i, (d, s) in enumerate(((DOORS[0], -1), (DOORS[1], -1), (DOORS[0], 1), (DOORS[1], 1))):
        display(m, d, s, f"disp{i}")
    cross_display(m)
    for x, _ in POLES:
        split_pole(m, x, 2.70 if x == 0 else 2.99)
    ceiling(m, -END + 0.02, x1)
    inside_end(m, -1, -END + 0.02, True)
    inside_end(m, 1, x1, not cab)


@model("r151_in_end", ground=False, ao=0.45, ao_gain=0.42)
def in_end(m):
    """The inside of an end car: the cab partition at x = 4.9."""
    interior(m, True)


@model("r151_in_mid", ground=False, ao=0.45, ao_gain=0.42)
def in_mid(m):
    """The inside of a middle car."""
    interior(m, False)


# ------------------------------------------------------------------ the cars far away
def far_side(m, s, x1):
    """A side with its doors shut, as flat stripes; the windows are dark cards on the band."""
    y = s * WALL
    xs = xs_of(-HALF, 4.5) + [x1]
    for mat, lo, hi in layers(x1):
        face(m, mat, [(x, y, lo(x)) for x in xs] + [(x, y, hi(x)) for x in reversed(xs)], (0, s, 0))
    for a, b in ((-5.35, -4.45), (-2.3, 2.3)) + (((4.45, 5.35),) if x1 > 5.5 else ()):
        panel(m, PANE, a, b, 1.6, 2.4, s * (WALL + 0.006), s)
    for d in DOORS:
        for e in (-1, 1):
            panel(m, PANE, d + e * 0.375 - 0.21, d + e * 0.375 + 0.21, 1.52, 2.33, s * (WALL + 0.006), s)
        panel(m, BLACK, d - 0.012, d + 0.012, FLOOR, 1.5, s * (WALL + 0.006), s)


def far_under(m, x0, x1):
    box5(m, SKIRT, x0, -1.465, 0.40, x1, 1.465, 0.592, "+z")
    box5(m, BOGIE, -2.35, -1.22, 0.18, 2.35, 1.22, 0.41, "+z")
    for b in (-3.9, 3.9):
        for s in (-1, 1):
            for a in (-0.6, 0.6):
                face(m, BOGIE, [(b + a + 0.21 * math.cos(k * math.pi / 4), s * 0.9, 0.36 + 0.21 * math.sin(k * math.pi / 4))
                                for k in range(8)], (0, s, 0))
        box5(m, BOGIE, b - 1.0, -0.86, 0.30, b + 1.0, 0.86, 0.46, "+z")
    for a, b in ((-3.7, -1.3), (1.0, 3.4)):
        box5(m, ACBOX, a, -0.9, 3.53, b, 0.9, 3.70, "-z")


def far_wall(m, e, mat=WHITE):
    outline = [(-WALL, FLOOR - 0.01), (WALL, FLOOR - 0.01)] + ROOFLINE + [(-w, z) for w, z in reversed(ROOFLINE[:-1])]
    face(m, mat, [(e * HALF, u, v) for u, v in outline], (e, 0, 0))
    endq(m, "dark:2b2d31", e * (HALF + 0.006), -0.85, 0.85, 0.62, 2.8, e)


@model("r151_far", ground=False, ao=0.4, ao_gain=0.4)
def far(m):
    """A whole car from end to end for the distance: shell only, doors shut, both ends flat."""
    for s in (-1, 1):
        far_side(m, s, HALF)
    roof(m, -HALF, [HALF] * len(ROOFLINE))
    far_under(m, -5.6, 5.6)
    for e in (-1, 1):
        far_wall(m, e)


def far_x(rows, y, z):
    """x of the far car's coarse face."""
    def at(r):
        pts = [(0, r[1]), (r[4], row_x(r, r[4])), (r[3], row_x(r, r[3]))]
        for (a, xa), (b, xb) in zip(pts, pts[1:]):
            if y <= b and b > a:
                return xa + (xb - xa) * (y - a) / (b - a)
        return r[2]

    for a, b in zip(rows, rows[1:]):
        if z <= b[0]:
            k = max(0, (z - a[0]) / (b[0] - a[0]))
            return at(a) * (1 - k) + at(b) * k
    return at(rows[-1])


@model("r151_far_end", ground=False, ao=0.4, ao_gain=0.4)
def far_end(m):
    """The far car with the cab at +x."""
    rows = [NOSE[i] for i in (0, 1, 3, 5, 7, 9, 12)]
    for s in (-1, 1):
        far_side(m, s, 4.6)
        y = s * WALL
        face(m, WHITE, [(4.6, y, FLOOR - 0.01)] + [(r[2], y, r[0]) for r in rows[:-1]] + [(4.6, y, 3.25)], (0, s, 0))
        face(m, BAND, [(4.6, s * 1.486, 1.48), (5.12, s * 1.486, 1.48), (5.32, s * 1.486, 1.9), (5.08, s * 1.486, 2.5),
                       (4.6, s * 1.486, 2.5)], (0, s, 0))
    for a, b in zip(rows, rows[1:]):
        for s in (-1, 1):
            ya, yb = [0, a[4], a[3]], [0, b[4], b[3]]
            for i in range(2):
                quad = [(a[1] if i == 0 else row_x(a, ya[i]), s * ya[i], a[0]), (row_x(a, ya[i + 1]), s * ya[i + 1], a[0]),
                        (row_x(b, yb[i + 1]), s * yb[i + 1], b[0]), (b[1] if i == 0 else row_x(b, yb[i]), s * yb[i], b[0])]
                face(m, BLACK if i == 0 else (WHITE if b[0] <= 3.25 else ROOF), quad, (1, 0, 0.3))
    top = NOSE[-1]
    face(m, ROOF, [(top[2], -top[3], top[0]), (row_x(top, top[4]), -top[4], top[0]), (top[1], 0, top[0]),
                   (row_x(top, top[4]), top[4], top[0]), (top[2], top[3], top[0]), (CROWN[0], 0, CROWN[1])], (0.6, 0, 1))
    for s in (-1, 1):
        face(m, "bulb:@lamp=fff4d8", [(far_x(rows, y, z) + 0.012, s * y, z) for y, z in
                                      ((0.70, 1.38), (0.93, 1.50), (0.97, 1.39), (0.80, 1.28))], (1, 0, 0.3))
    roof(m, -HALF, [r for r in [nose(z, 2) for _, z in ROOFLINE[:-1]]] + [CROWN[0]])
    far_under(m, -5.6, 5.5)
    far_wall(m, -1)


# ------------------------------------------------------------------ the platform
CAP, FRAME, DOTS = "plastic:2f7456", "plastic:1d2226", "dark:15181c"


@model("ew_psd", ground=False, ao=0.4, ao_gain=0.5)
def psd(m):
    """One metre of half-height screen (1.45 high; the game stretches it in x, so only level lines)."""
    box5(m, STEEL, -0.5, -0.055, 0, 0.5, 0.055, 0.13, "-z")
    box5(m, FRAME, -0.5, -0.04, 0.13, 0.5, 0.04, 0.18, "-z")
    box5(m, "glass:b9d0da", -0.5, -0.008, 0.18, 0.5, 0.008, 1.34, "-z +z")
    for z, h in ((0.21, 0.05), (0.29, 0.038), (0.37, 0.026), (0.45, 0.016), (0.53, 0.008)):
        for s in (-1, 1):
            panel(m, DOTS, -0.5, 0.5, z, z + h, s * 0.013, s)
    box5(m, STEEL, -0.5, -0.048, 1.33, 0.5, 0.048, 1.37)
    m.box(CAP, -0.5, -0.062, 1.36, 0.5, 0.062, 1.45, b=0.018)
    panel(m, "bulb:eafff4", -0.48, 0.48, 1.385, 1.398, -0.066, -1)


@model("ew_psd_door", ground=False, ao=0.3, ao_gain=0.45)
def psd_door(m):
    """One leaf of the screen door, 0.75 x 1.45 m round its centre: black frame, glass, white foot, green top."""
    w, h = 0.375, 0.725
    m.prism(FRAME, [(-w, -h), (w, -h), (w, h - 0.06), (-w, h - 0.06)], -0.035, 0.035,
            holes=[[(-w + 0.045, -h + 0.45), (w - 0.045, -h + 0.45), (w - 0.045, h - 0.11), (-w + 0.045, h - 0.11)]])
    box5(m, "glass:b9d0da", -w + 0.045, -0.008, -h + 0.45, w - 0.045, 0.008, h - 0.11, "-x +x -z +z")
    m.box(CAP, -w, -0.045, h - 0.065, w, 0.045, h, b=0.012)
    for s in (-1, 1):
        panel(m, "plastic:eef0f0", -w + 0.045, w - 0.045, -h + 0.05, -h + 0.42, s * 0.040, s)
        for z, t in ((-0.25, 0.035), (-0.18, 0.022), (-0.12, 0.010)):
            panel(m, DOTS, -w + 0.045, w - 0.045, z, z + t, s * 0.013, s)


@model("ew_fan_rod", ground=False, ao=0.3, ao_gain=0.5)
def fan_rod(m):
    """The big fan's drop rod, motor and three stays; origin at the centre of the blades, top at z = 0.95."""
    m.cyl("metal:4a5056", 0, 0, 0.03, 0.14, 0.17, r2=0.09, seg=10)
    m.cyl("metal:5a6066", 0, 0, 0.19, 0.035, 0.74, seg=6)
    m.cyl("metal:4a5056", 0, 0, 0.90, 0.08, 0.05, seg=8)
    m.cyl("metal:4a5056", 0, 0, 0.36, 0.055, 0.07, seg=8)
    for k in range(3):
        a = math.radians(30 + 120 * k)
        m.sweep("metal:8f959b", [(0.04 * math.cos(a), 0.04 * math.sin(a), 0.40),
                                 (0.46 * math.cos(a), 0.46 * math.sin(a), 0.95)], 0.006, 3, caps=False)


@model("ew_fan_blades", ground=False, ao=0.3, ao_gain=0.5)
def fan_blades(m):
    """Five long flat blades, 2.6 m across; turn them about z at the origin."""
    m.cyl("metal:4a5056", 0, 0, -0.04, 0.13, 0.075, seg=10)
    for k in range(5):
        with m.at(rz=72 * k):
            with m.at(rx=7):
                m.prism("metal:6d747b", [(0.11, -0.05), (1.30, -0.085), (1.30, 0.085), (0.11, 0.05)], -0.006, 0.006, plane="xy")


@model("ew_info", ground=False, ao=0.3, ao_gain=0.45)
def info(m):
    """The hanging next-train indicator, 1.3 x 0.85 m, hung from z = 0; marks text (front, -y) and text_b."""
    for x in (-0.4, 0.4):
        m.cyl("metal:3a3f44", x, 0, -0.45, 0.022, 0.45, seg=8)
    m.box("plastic:2b3037", -0.65, -0.09, -1.30, 0.65, 0.09, -0.44, b=0.025)
    m.box("metal:23272c", -0.62, -0.075, -1.42, 0.62, 0.075, -1.28, b=0.02)
    for s, name in ((-1, "text"), (1, "text_b")):
        panel(m, "dark:0d1116", -0.59, 0.59, -1.23, -0.52, s * 0.096, s)
        m.mark(name, 0, s * 0.105, -0.875)
        with m.fine():
            for i in range(5):
                panel(m, "dark:0d1116", -0.5 + i * 0.22, -0.34 + i * 0.22, -1.37, -1.33, s * 0.081, s)


def board(m, z0, z1, half):
    """A long station sign between z0 and z1: steel frame, dark green-black panels, the green code plate; marks."""
    m.box(STEEL, -half, -0.06, z0, half, 0.06, z1, b=0.015)
    for s, end_, mid in ((-1, "", ""), (1, "_b", "_b")):
        a, b = half - 0.04, half - 0.25
        lo, hi = (-b, -b + 0.62) if s < 0 else (b - 0.62, b)
        outline = [(-a, z0 + 0.04), (a, z0 + 0.04), (a, z1 - 0.04), (-a, z1 - 0.04)]
        plate = [(lo, z0 + 0.10), (hi, z0 + 0.10), (hi, z1 - 0.10), (lo, z1 - 0.10)]
        holed(m, "plastic:10242a", [outline, plate], xz(s * 0.066), (0, s, 0))
        face(m, "plastic:1fa84c", [(u, s * 0.066, v) for u, v in plate], (0, s, 0))
        m.mark("code" + end_, (lo + hi) / 2, s * 0.072, (z0 + z1) / 2)
        m.mark("name" + mid, 0.30 * -s, s * 0.072, (z0 + z1) / 2)
        with m.fine():
            panel(m, "plastic:d23a31", min(-s * (half - 0.36), -s * (half - 0.16)), max(-s * (half - 0.36), -s * (half - 0.16)),
                  z0 + 0.14, z1 - 0.14, s * 0.072, s)


@model("ew_sign", ground=False, ao=0.3, ao_gain=0.45)
def sign(m):
    """The long hanging station sign, 3.4 x 0.48 m, hung from z = 0."""
    for x in (-1.45, 1.45):
        m.cyl("metal:8f959b", x, 0, -0.42, 0.022, 0.42, seg=8)
    board(m, -0.88, -0.40, 1.70)


@model("ew_entry_sign", ao=0.5)
def entry_sign(m):
    """The entrance sign on two posts, its board 2.6 .. 3.1 m up."""
    for x in (-1.76, 1.76):
        m.cyl("metal:8f959b", x, 0, 0, 0.065, 3.14, seg=10)
        m.cyl("metal:6d7277", x, 0, 0, 0.11, 0.03, seg=10)
    board(m, 2.60, 3.10, 1.72)


@model("ew_seat", ao=0.5)
def seat(m):
    """The granite-look platform bench, 1.8 x 0.46 m, seat at 0.48."""
    m.box("terrazzo:97928d", -0.90, -0.23, 0.36, 0.90, 0.23, 0.48, b=0.02, seg=2)
    for x in (-0.62, 0.62):
        m.box("terrazzo:7c7873", x - 0.15, -0.18, 0, x + 0.15, 0.18, 0.37, b=0.012)
    m.box("metal:8f959b", -0.49, -0.04, 0.29, 0.49, 0.04, 0.362)
    for x in (-0.45, 0.45):
        m.mark("seat0" if x < 0 else "seat1", x, 0, 0.48)


VAULT_HALF, SPRING, APEX = 6.2, 3.6, 5.5


def vault_z(y):
    return SPRING + (APEX - SPRING) * math.cos(min(1, abs(y) / VAULT_HALF) * math.pi / 2) ** 0.75


@model("ew_vault", ground=False, ao=1.0, ao_gain=0.4)
def vault(m):
    """One 4.2 m bay of the inside of the vaulted roof: cream shell, a pale rib, the dusty pink centre beam with its
    lamps. Marks: info (under the beam), fan0 / fan1 (where a fan rod's top goes: the blades hang 0.95 below)."""
    ys = [-VAULT_HALF, -6.0, -5.5, -4.6, -3.5, -2.4, -1.3, -0.45, 0.45, 1.3, 2.4, 3.5, 4.6, 5.5, 6.0, VAULT_HALF]
    in_ = lambda c: (0, -c.y, 2.0 - c.z)  # noqa: E731

    def band(mat, x0, x1, drop):
        rows = [[(x0, y, vault_z(y) - drop), (x1, y, vault_z(y) - drop)] for y in ys]
        faces(m, mat, [[a[0], a[1], b[1], b[0]] for a, b in zip(rows, rows[1:])], in_)

    band("paint:e8e2d8", -2.1, -0.22, 0)
    band("paint:e8e2d8", 0.22, 2.1, 0)
    band("plastic:cfc4b8", -0.22, 0.22, 0.12)
    for x, e in ((-0.22, -1), (0.22, 1)):
        faces(m, "plastic:ddd5ca", [[(x, a, vault_z(a)), (x, b, vault_z(b)), (x, b, vault_z(b) - 0.12), (x, a, vault_z(a) - 0.12)]
                                    for a, b in zip(ys, ys[1:])], (e, 0, 0))
    # the centre beam, its louvred vent and two light strips
    box5(m, "paint:a8665f", -2.1, -0.45, 4.85, 2.1, 0.45, APEX - 0.02, "-x +x +z")
    for y in (-0.33, 0.33):
        floorq(m, "bulb:fff6e4", -1.9, 1.9, y - 0.05, y + 0.05, 4.843, -1)
    floorq(m, "dark:4a4f55", -1.5, 1.5, -0.2, 0.2, 4.846, -1)
    with m.fine():
        for i in range(12):
            floorq(m, "metal:aeb4b9", -1.45 + i * 0.25, -1.36 + i * 0.25, -0.18, 0.18, 4.840, -1)
    # the edge beams the shell springs from
    for s in (-1, 1):
        box5(m, "paint:c9bdb0", -2.1, min(s * 6.02, s * 6.28), SPRING - 0.16, 2.1, max(s * 6.02, s * 6.28), SPRING + 0.08, "-x +x")
        m.mark("fan0" if s < 0 else "fan1", 0, s * 3.2, vault_z(3.2) - 0.12)
    m.mark("info", 0, 0, 4.84)
