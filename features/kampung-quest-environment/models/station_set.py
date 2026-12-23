"""The station buildings, from photos of elevated stations (reference/reference.md): three different platform roofs (a
terracotta gable, a steel barrel, a glass and steel wave), the viaduct and its piers, the concourse shell.
Station axes: x along the track (east), front (-Y) = the street side (the game's south, +Z). The platform roof spans
17.2 m across (y -8.6 .. 8.6) over platform and track; z = 0 is the eaves line, 4.0 m above the platform."""
import math

from envkit import arc, model

RIB, TEAK, TILE = "metal:6a7279", "wood:9a5b34", "roof:@roof=c8683a"
HALF, LEN = 8.6, 16.5


def slope(m, mat, a, b, x0, x1, t=0.12):
    """A roof plane between two (y, z) points from x0 to x1, t thick."""
    (y0, z0), (y1, z1) = a, b
    ln = math.hypot(y1 - y0, z1 - z0)
    ny, nz = -(z1 - z0) / ln * t, (y1 - y0) / ln * t
    if nz < 0:
        ny, nz = -ny, -nz
    m.prism(mat, [(y0, z0), (y1, z1), (y1 + ny, z1 + nz), (y0 + ny, z0 + nz)], x0, x1, plane="yz")


@model("station_roof_gable", ground=False, ao=2.5, ao_gain=0.6)
def roof_gable(m):
    """Two-tier terracotta gable with upswept gable ends and yellow bracing (as at Eunos)."""
    low, step, top = 0.0, 1.55, 4.7
    yb, yr = 4.4, 0.0
    for s in (-1, 1):
        slope(m, TILE, (s * (HALF + 0.5), low - 0.12), (s * yb, step), -LEN, LEN)
        slope(m, TILE, (s * (yb + 0.45), step + 0.28), (s * yr, top), -LEN - 0.35, LEN + 0.35)
        m.box("paint:7a3a22", -LEN, s * yb - 0.08, step - 0.05, LEN, s * yb + 0.08, step + 0.42)
        # eaves board and gutter
        m.box("paint:7a3a22", -LEN, s * (HALF + 0.42) - 0.05, low - 0.34, LEN, s * (HALF + 0.42) + 0.05, low + 0.02, b=0.015)
        with m.fine():
            for i in range(56):
                x = -LEN + 0.3 + i * (2 * LEN - 0.6) / 55
                a, b = (s * (yb + 0.45), step + 0.42), (s * 0.12, top + 0.06)
                m.sweep(TILE, [(x, a[0], a[1]), (x, b[0], b[1])], 0.055, 5, caps=False, up=(1, 0, 0))
                a, b = (s * (HALF + 0.45), low + 0.02), (s * (yb + 0.1), step + 0.10)
                m.sweep(TILE, [(x, a[0], a[1]), (x, b[0], b[1])], 0.055, 5, caps=False, up=(1, 0, 0))
    # the ridge sweeps up at both ends
    ridge = [(x, 0, top + 0.12 + 0.9 * max(0, (abs(x) - LEN * 0.62) / (LEN * 0.38)) ** 2) for x in [-LEN - 0.8 + i * (2 * LEN + 1.6) / 24 for i in range(25)]]
    for e in (-1, 1):  # the web that fills the wedge under the rising ridge
        up = [(x, z) for x, _, z in ridge if x * e >= LEN * 0.6]
        m.prism("paint:7a3a22", up + [(up[-1][0], top - 0.1), (up[0][0], top - 0.1)], -0.07, 0.07)
    m.sweep("paint:7a3a22", ridge, prof=[(-0.16, -0.14), (0.16, -0.14), (0.11, 0.2), (-0.11, 0.2)])
    for e in (-1, 1):
        x = e * (LEN + 0.30)
        for s in (-1, 1):
            m.sweep("paint:7a3a22", [(x, s * (yb + 0.75), step + 0.18), (x, s * yb * 0.5, step + 0.36 + (top - step) * 0.5), (x, 0, top + 0.75)],
                    prof=[(-0.05, -0.17), (0.05, -0.17), (0.05, 0.17), (-0.05, 0.17)])
            m.sweep("paint:7a3a22", [(e * LEN, s * (HALF + 0.75), low - 0.18), (e * LEN, s * (yb + 0.1), step + 0.12)],
                    prof=[(-0.05, -0.15), (0.05, -0.15), (0.05, 0.15), (-0.05, 0.15)])
        xb = e * (LEN - 0.05)
        beam = dict(prof=[(-0.09, -0.09), (0.09, -0.09), (0.09, 0.09), (-0.09, 0.09)])
        m.sweep("paint:e3a83c", [(xb, -yb, step + 0.1), (xb, yb, step + 0.1)], **beam)
        m.sweep("paint:e3a83c", [(xb, 0, step + 0.1), (xb, 0, top)], **beam)
        for s in (-1, 1):
            m.sweep("paint:e3a83c", [(xb, 0, step + 0.15), (xb, s * yb * 0.52, step + 0.15 + (top - step) * 0.47)], **beam)
            m.sweep("paint:e3a83c", [(xb, s * yb * 0.52, step + 0.1), (xb, s * yb * 0.52, step + (top - step) * 0.45)], **beam)
    # trusses under the roof, seen from the platform
    for i in range(6):
        x = -15 + i * 6
        m.box(RIB, x - 0.09, -HALF, low - 0.30, x + 0.09, HALF, low - 0.08)
        for s in (-1, 1):
            m.sweep(RIB, [(x, s * HALF, low - 0.15), (x, s * yb, step - 0.12), (x, 0, top - 0.18)], 0.07, 6)
            m.sweep(RIB, [(x, s * yb, step - 0.12), (x, s * yb, low - 0.2)], 0.05, 6, up=(1, 0, 0))
            m.sweep(RIB, [(x, s * yb, low - 0.2), (x, 0, top - 0.2)], 0.04, 6)
    for s in (-1, 1):
        for y, z in ((HALF - 0.1, -0.05), (yb + 0.1, step - 0.16), (2.2, step + (top - step) * 0.5 - 0.16)):
            m.box(TEAK, -LEN, s * y - 0.06, z - 0.09, LEN, s * y + 0.06, z + 0.05)


def ties(m):
    """Steel tie beams across the roof every 6 m, over the column lines: lamps and displays hang from them."""
    for i in range(6):
        x = -15 + i * 6
        m.box(RIB, x - 0.07, -HALF, -0.30, x + 0.07, HALF, -0.12)


def barrel_z(y, rise=2.7):
    """The barrel roof's height above the eaves line at y."""
    r = (HALF * HALF + rise * rise) / (2 * rise)
    return math.sqrt(max(0, r * r - y * y)) - (r - rise)


@model("station_roof_barrel", ground=False, ao=2.5, ao_gain=0.6)
def roof_barrel(m):
    """A steel barrel vault with overlapping ribbed shells and a glazed strip along the crown (as at Paya Lebar)."""
    n = 14
    ys = [-HALF + 2 * HALF * i / n for i in range(n + 1)]
    crown = 1.25
    for k in range(6):
        x0, x1 = -LEN + k * 5.5 + 0.05, -LEN + (k + 1) * 5.5 - 0.05
        for side in (-1, 1):
            seg = [y for y in ys if y * side >= crown] if side > 0 else [y for y in ys if y <= -crown]
            seg = sorted(seg + [side * crown])
            pts = [(y, barrel_z(y)) for y in seg]
            outer = [(y * 1.006, z + 0.11) for y, z in pts]
            m.prism("metal:@roof=dfe4e6", pts + outer[::-1], x0, x1, plane="yz")
        m.sweep(RIB, [((x0 + x1) / 2 - 2.75, y, barrel_z(y) - 0.12) for y in ys], 0.09, 8, up=(1, 0, 0))
        with m.fine():
            for j in range(1, 6):
                x = x0 + (x1 - x0) * j / 6
                for side in (-1, 1):
                    m.sweep("metal:@roof=dfe4e6", [(x, y, barrel_z(y) + 0.12) for y in sorted([v for v in ys if v * side > crown] + [side * crown])], 0.035, 3, caps=False, up=(1, 0, 0))
    m.sweep(RIB, [(LEN, y, barrel_z(y) - 0.12) for y in ys], 0.09, 8, up=(1, 0, 0))
    m.prism("glass:cfe3ea", [(-crown, barrel_z(crown) + 0.05), (0, barrel_z(0) + 0.05), (crown, barrel_z(crown) + 0.05), (crown, barrel_z(crown) + 0.09), (0, barrel_z(0) + 0.09), (-crown, barrel_z(crown) + 0.09)], -LEN, LEN, plane="yz")
    for y in (-crown, 0, crown):
        m.box("metal:8f959b", -LEN, y - 0.05, barrel_z(y) - 0.02, LEN, y + 0.05, barrel_z(y) + 0.14)
    for s in (-1, 1):
        m.box("paint:@trim=1f6fae", -LEN, s * HALF - 0.12, -0.52, LEN, s * HALF + 0.12, 0.10, b=0.03, seg=2)
        for y in (3.0, 6.0):
            m.box(RIB, -LEN, s * y - 0.05, barrel_z(y) - 0.2, LEN, s * y + 0.05, barrel_z(y) - 0.08)
    ties(m)
    # louvred ends
    for e in (-1, 1):
        for i in range(7):
            z = 0.2 + i * 0.33
            w = math.sqrt(max(0, (HALF ** 2 + 2.7 ** 2) ** 2 / (4 * 2.7 ** 2) - (z + (HALF ** 2 + 2.7 ** 2) / 5.4 - 2.7) ** 2))
            m.cbox("metal:c3c8cc", e * (LEN - 0.12), 0, z, 0.22, w * 2 - 0.2, 0.03, ry=e * 35)


@model("station_roof_wave", ground=False, ao=2.5, ao_gain=0.6)
def roof_wave(m):
    """A modern white wave: a thin double-curved shell with timber-look ribs under it and glazed edges (as at Woodlands)."""
    nx, ny = 22, 10
    y0, y1 = -HALF - 1.4, HALF + 0.6

    def z(x, y):
        v = (y - y0) / (y1 - y0)
        return 0.55 + 1.55 * math.sin(math.pi * (0.12 + 0.8 * v)) + 0.42 * math.sin(x * TAU_X + 0.6) * (0.4 + 0.6 * (1 - v))

    TAU_X = 2 * math.pi / 11.0
    xs = [-LEN - 0.6 + i * (2 * LEN + 1.2) / nx for i in range(nx + 1)]
    ys = [y0 + (y1 - y0) * j / ny for j in range(ny + 1)]
    with m.shade(80):
        for t, flip in ((0.16, False), (0.0, True)):
            rings = [[(x, y, z(x, y) + t) for y in ys] for x in xs]
            m.loft("plastic:@roof=f3f5f4" if not flip else "wood:c79a68", [list(reversed(r)) for r in rings] if not flip else rings, closed=False, caps=False, recalc=False)
        rim = [(x, y0) for x in xs] + [(xs[-1], y) for y in ys[1:]] + [(x, y1) for x in reversed(xs[:-1])] + [(xs[0], y) for y in reversed(ys[1:-1])]
        m.loft("plastic:@roof=f3f5f4", [[(x, y, z(x, y) + 0.17) for x, y in rim + rim[:1]], [(x, y, z(x, y) - 0.03) for x, y in rim + rim[:1]]], closed=False, caps=False, recalc=False)
    for i in range(12):
        x = -LEN + i * 3.0
        m.sweep("wood:b5834f", [(x, y, z(x, y) - 0.14) for y in ys], prof=[(-0.05, -0.13), (0.05, -0.13), (0.05, 0.13), (-0.05, 0.13)])
    for s in (-1, 1):
        m.box("metal:c3c8cc", -LEN, s * (HALF - 0.05) - 0.06, -0.12, LEN, s * (HALF - 0.05) + 0.06, 0.06)
    ties(m)
    # raking struts carry the shell from the edge beams
    for i in range(6):
        x = -15 + i * 6
        for s in (-1, 1):
            for d in (-1.6, 1.6):
                m.sweep("metal:e6e9ea", [(x, s * (HALF - 0.05), 0.0), (x + d, s * (HALF - 0.4), z(x + d, s * (HALF - 0.4)) - 0.05)], 0.055, 8, up=(0, 1, 0))


@model("station_col", ao=0.8)
def col(m):
    """A platform column 4 m high: a round steel post with a base plate, a bracket head and a grab-height band."""
    m.box("metal:8a9096", -0.27, -0.27, 0, 0.27, 0.27, 0.03)
    m.lathe("metal:@post=6a7279", [(0, 0.03), (0.2, 0.03), (0.15, 0.13), (0.15, 3.55), (0.2, 3.7), (0.2, 4.0), (0, 4.0)], 14)
    for s in (-1, 1):
        m.prism("metal:@post=6a7279", [(s * 0.12, 3.25), (s * 0.9, 3.92), (s * 0.9, 4.0), (s * 0.12, 4.0)], -0.03, 0.03)
    m.lathe("marking:f2c230", [(0.153, 1.05), (0.153, 1.13)], 14)


@model("viaduct_span", ground=False, ao=3.0, ao_gain=0.6)
def span(m):
    """6 m of the viaduct: a concrete box girder with sloped webs, walkway ledges and cable trays.
    z = 0 is the deck top; the deck is 5 m wide (y -2.5 .. 2.5)."""
    c = "concrete:cfcac0"
    m.prism(c, [(-2.5, 0), (-2.5, -0.22), (-1.55, -0.42), (-1.15, -1.25), (1.15, -1.25), (1.55, -0.42), (2.5, -0.22), (2.5, 0)], -3.0, 3.0, plane="yz")
    for s in (-1, 1):
        m.box("concrete:c3beb4", -3, s * 2.1 - 0.16, 0, 3, s * 2.1 + 0.16, 0.14)


@model("viaduct_track", ao=0.6)
def track(m):
    """6 m of ballastless track on its plinth: two rails on fastenings, a third rail under its cover."""
    m.box("concrete:a8a39a", -3, -1.15, 0, 3, 1.15, 0.10)
    for s in (-1, 1):
        m.prism("metal:8a8078", [(s * 0.72 - 0.07, 0.10), (s * 0.72 + 0.07, 0.10), (s * 0.72 + 0.02, 0.135), (s * 0.72 + 0.036, 0.2), (s * 0.72 - 0.036, 0.2), (s * 0.72 - 0.02, 0.135)], -3, 3, plane="yz")
    m.box("plastic:d9b23a", -3, -1.42, 0.16, 3, -1.24, 0.24, b=0.01)
    for i in range(3):
        m.box("dark:3d3f42", -2 + i * 2 - 0.04, -1.40, 0, -2 + i * 2 + 0.04, -1.26, 0.16)
    with m.fine():
        for i in range(8):
            for s in (-1, 1):
                m.box("dark:3d3f42", -2.62 + i * 0.75 - 0.10, s * 0.72 - 0.17, 0.10, -2.62 + i * 0.75 + 0.10, s * 0.72 + 0.17, 0.125)


@model("viaduct_parapet", ground=False, ao=1.0)
def parapet(m):
    """3 m of the viaduct's parapet: precast panels with a sloped cap and a shadow line; hangs 0.45 m below the deck."""
    m.prism("concrete:e2ded5", [(-0.13, -0.45), (0.10, -0.45), (0.13, 0.0), (0.13, 0.98), (0.0, 1.06), (-0.13, 1.02)], -1.49, 1.49, plane="yz", b=0.012)
    m.box("concrete:b5b0a5", -1.5, -0.10, -0.42, 1.5, 0.10, 0.98)
    m.box("concrete:cbc6bb", -1.3, -0.15, 0.1, 1.3, -0.12, 0.7, b=0.012)


@model("viaduct_pier", ao=2.5, ao_gain=0.65)
def pier(m):
    """A single round-cornered pier that flares into a crosshead 5 m wide; 3.75 m to the girder's underside."""
    c = "concrete:cfcac0"

    def ring(w, d, z, r):
        p = []
        for sx, sy, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            p += [(x, y, z) for x, y in arc(sx * (w - r), sy * (d - r), r, a, a + 90, 3)]
        return p
    m.loft(c, [ring(0.78, 0.85, 0.0, 0.25), ring(0.78, 0.85, 2.0, 0.25), ring(0.8, 1.05, 2.55, 0.25), ring(0.85, 1.7, 3.15, 0.2), ring(0.9, 2.35, 3.5, 0.1), ring(0.9, 2.4, 3.75, 0.1)])
    for s in (-1, 1):
        m.box("dark:4a4b4e", -0.35, s * 0.8 - 0.3, 3.75, 0.35, s * 0.8 + 0.3, 3.80)
    m.box("concrete:b5b0a5", -1.0, -1.05, 0, 1.0, 1.05, 0.12, b=0.02)
    with m.fine():
        for z in (0.95, 1.9):
            m.box("concrete:b5b0a5", -0.785, -0.62, z - 0.012, 0.785, 0.62, z + 0.012)
        m.cyl("metal:8f959b", 0.45, -0.88, 0.12, 0.045, 3.2, seg=8)


@model("station_ceiling", ground=False, ao=0.8, ao_gain=0.5)
def ceiling(m):
    """A 3 x 3 m ceiling field: aluminium panels with joints, a recessed light trough, downlights and a sprinkler; z=0 is the face."""
    for i in range(3):
        for j in range(3):
            if i == 1:
                continue
            m.box("plastic:eceeed", -1.49 + i * 1.0, -1.49 + j * 1.0, 0, -0.51 + i * 1.0, -0.51 + j * 1.0, 0.03, b=0.008)
    for s in (-1, 1):
        m.box("plastic:eceeed", -0.49, s * 1.0 - 0.49, 0, -0.17, s * 1.0 + 0.49, 0.03)
        m.box("plastic:eceeed", 0.17, s * 1.0 - 0.49, 0, 0.49, s * 1.0 + 0.49, 0.03)
    m.box("plastic:eceeed", -0.49, -0.49, 0, -0.17, 0.49, 0.03)
    m.box("plastic:eceeed", 0.17, -0.49, 0, 0.49, 0.49, 0.03)
    m.box("lamp:ffffff", -0.13, -1.45, 0.02, 0.13, 1.45, 0.05)
    m.quad("dark:7c8388", (-1.5, 1.5, 0.05), (1.5, 1.5, 0.05), (1.5, -1.5, 0.05), (-1.5, -1.5, 0.05))
    with m.fine():
        for x in (-1.0, 1.0):
            m.lathe("metal:c3c8cc", [(0.0, -0.004), (0.07, -0.004), (0.09, 0.0)][::1], 12, cx=x, cy=0.5)


@model("station_wall", ao=1.0, ao_gain=0.6)
def wall(m):
    """3 m of concourse wall lining, 4.18 m high: brown granite below, cream enamel panels above, a steel rail."""
    m.box("terrazzo:8a6a58", -1.5, 0, 0, 1.5, 0.05, 0.12)
    for i in range(3):
        x = -1.5 + i
        m.box("terrazzo:@stone=a98672", x + 0.006, -0.0, 0.12, x + 0.994, 0.05, 1.05, b=0.004)
        for z0, z1 in ((1.10, 2.60), (2.61, 4.18)):
            m.box("wallTile:@panel=f4efe2", x + 0.006, 0.01, z0, x + 0.994, 0.05, z1, b=0.005)
    m.box("metal:b9bec3", -1.5, -0.012, 1.05, 1.5, 0.05, 1.10)
    m.sweep("metal:b9bec3", [(-1.5, -0.07, 0.92), (1.5, -0.07, 0.92)], 0.021, 8)
    with m.fine():
        for x in (-1.0, 0, 1.0):
            m.sweep("metal:8f959b", [(x, 0.02, 0.86), (x, -0.07, 0.90)], 0.01, 6, up=(1, 0, 0))


@model("station_front", ao=1.6, ao_gain=0.65)
def front(m):
    """One 9.4 m half of the concourse front (x 2.6 .. 12): steel mullions, two rows of glass, a granite plinth, louvres
    over the glass. The game mirrors it for the other half; the door gap is 5.2 m."""
    x0, x1 = 2.6, 12.0
    m.box("terrazzo:@stone=a98672", x0, -0.12, 0, x1, 0.12, 0.42, b=0.015)
    n = 6
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        m.box("metal:7d848a", x - 0.045, -0.13, 0.42, x + 0.045, 0.06, 3.45, b=0.008)
    for z in (0.44, 1.95, 3.4):
        m.box("metal:7d848a", x0, -0.09, z - 0.04, x1, 0.05, z + 0.04)
    m.box("glass:b9d2da", x0, -0.008, 0.45, x1, 0.008, 3.4)
    for i in range(6):
        z = 3.52 + i * 0.115
        m.cbox("metal:c3c8cc", (x0 + x1) / 2, -0.02, z, x1 - x0, 0.14, 0.018, rx=38)
    m.box("metal:7d848a", x0 - 0.05, -0.13, 0, x0 + 0.09, 0.13, 4.2, b=0.01)


@model("station_portal", ao=1.6, ao_gain=0.6)
def portal(m):
    """The entrance canopy: a blue-framed steel portal 8.3 m wide with a glass roof reaching 2.6 m out over the steps."""
    blue = "paint:@trim=1f5fa8"
    for s in (-1, 1):
        m.box("terrazzo:a98672", s * 3.75 - 0.28, -2.62, 0, s * 3.75 + 0.28, -2.06, 0.5, b=0.02)
        m.cyl("metal:b9bec3", s * 3.75, -2.34, 0.5, 0.10, 2.85, seg=16)
        m.sweep("metal:b9bec3", [(s * 3.75, -2.34, 2.7), (s * 3.75, -0.2, 3.42)], 0.05, 8, up=(1, 0, 0))
        m.box(blue, s * 3.75 - 0.11, -2.75, 3.33, s * 3.75 + 0.11, 0.1, 3.55, b=0.015)
    m.box(blue, -4.15, -2.9, 3.30, 4.15, -2.68, 3.86, b=0.03, seg=2)
    m.box("plastic:23282d", -2.7, -2.93, 3.38, 2.7, -2.88, 3.80, b=0.01)
    m.card("artLit:@name", 0, -2.934, 3.59, 5.2, 0.38)
    for i in range(5):
        x = -3.0 + i * 1.5
        m.box("metal:b9bec3", x - 0.03, -2.7, 3.44, x + 0.03, 0.05, 3.52)
    m.box("glass:cfe3ea", -3.8, -2.7, 3.53, 3.8, 0.05, 3.55)
    m.box("lamp:ffffff", -2.4, -1.35, 3.40, 2.4, -1.25, 3.44)
