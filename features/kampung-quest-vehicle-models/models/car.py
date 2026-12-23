"""car: how a traced car body is put together from rings (PLAY-032), shared by the Seal and the Alphard.

Purpose: ring curves from a side trace (pixels) plus a half-width table, wheels, mirrors,
         and the measuring helpers each car script uses.
"""

import math

import numpy as np

import vkit
from vkit import Mesh, around, box, extrude, faceted, grid_faces, lathe, move, outward, resample, spline, through, tube


class Side:
    """The side view's frame: px along the car to z, px down to y."""

    def __init__(self, mid, ground, scale):
        self.mid, self.ground, self.scale = mid, ground, scale

    def z(self, X):
        """Pixels along to metres forward of mid-wheelbase."""
        return (self.mid - np.asarray(X, float)) * self.scale

    def y(self, Y):
        """Pixels down to metres above the ground."""
        return (self.ground - np.asarray(Y, float)) * self.scale

    def at(self, X, Y):
        """One traced point as (y, z) metres."""
        return float(self.y(Y)), float(self.z(X))


def ring(side, ys, hw, front, rear, samples=900):
    """A closed half ring seen from the side.

    ys: traced (X, Y) from nose tip to tail tip. hw: (X, half width in m).
    front / rear: (X where the corner starts, squareness n). The corner in plan is a
    superellipse from the tip to that point."""
    y_at, w_at = through(ys), through(hw)
    tip, tail = min(p[0] for p in ys), max(p[0] for p in ys)
    t = np.linspace(0, math.pi / 2, 160)
    c, s = np.cos(t), np.sin(t)
    (xf, nf), (xr, nr) = front, rear
    nose = np.stack([w_at(xf) * s ** (2 / nf), xf - (xf - tip) * c ** (2 / nf)], 1)
    back = np.stack([w_at(xr) * c ** (2 / nr), xr + (tail - xr) * s ** (2 / nr)], 1)
    X = np.linspace(xf, xr, 400)[1:-1]
    plan = np.vstack([nose, np.stack([w_at(X), X], 1), back])
    pts = np.stack([plan[:, 0], side.y(y_at(plan[:, 1])), side.z(plan[:, 1])], 1)
    return resample(pts, samples)


def ring3(side, pts, samples=900):
    """A half ring from explicit (half width m, X px, Y px) points."""
    p = np.asarray(pts, float)
    return resample(spline(np.stack([p[:, 0], side.y(p[:, 2]), side.z(p[:, 1])], 1), samples), samples)


def mark(side, pts, where):
    """The fraction of a ring's run at an anchor: ('X', px) along the side, ('f', x) on
    the front face or ('r', x) on the rear face."""
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    kind, value = where
    n = len(pts)
    if kind == "X":
        k = np.argmin(np.abs(pts[:, 2] - side.z(value)) + (0.02 * np.abs(np.arange(n) - n / 2) / n))
    else:
        half = pts[: n // 2, 0] if kind == "f" else pts[n // 2:, 0]
        k = np.argmin(np.abs(half - value)) + (0 if kind == "f" else n // 2)
    return run[k] / run[-1]


def smoothstep(a, b, x):
    """0 below a, 1 above b, smooth between (a may be larger than b)."""
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def tyre(radius, width, rim, own, sides=48):
    """A tyre on the x axis, tread and rounded shoulders, open towards the rim."""
    w = width / 2
    prof = [(rim, -w * 0.80), (rim + 0.012, -w * 0.93), ((radius + rim) / 2, -w), (radius - 0.022, -w * 0.93), (radius - 0.006, -w * 0.80),
            (radius, -w * 0.55), (radius, w * 0.55), (radius - 0.006, w * 0.80), (radius - 0.022, w * 0.93), ((radius + rim) / 2, w), (rim + 0.012, w * 0.93), (rim, w * 0.80)]
    out = lathe(prof, "rubber", own, sides, crease=50)
    if vkit.FINE < 1:  # no tread lines in the game: they would shimmer
        return flipped_if_inside(out)
    for x in (-w * 0.28, 0.0, w * 0.28):
        out.join(lathe([(radius + 0.0008, x - 0.004), (radius + 0.0008, x + 0.004)], "gap", own, sides))
    return flipped_if_inside(out)


def flipped_if_inside(mesh):
    """Lathe pieces come out facing in or out by profile direction: make them face out."""
    p, n, u, m, o = mesh.arrays()
    mid = p.mean(1)
    radial = mid.copy()
    radial[:, 0] = 0
    if (np.einsum("ij,ij->i", radial, n.mean(1))).sum() < 0:
        return Mesh().add(p[:, ::-1], -n[:, ::-1], m, o, u[:, ::-1])
    return mesh


def rim_barrel(rim, width, own, mat="gun", lip="silver", sides=48, face=0.0):
    """The rim: bright outer lip, dark barrel, a disc behind the spokes."""
    w = width / 2
    out = flipped_if_inside(lathe([(rim + 0.004, w * 0.80), (rim - 0.004, w * 0.88)], lip, own, sides))
    out.join(flat_ring(rim - 0.013, rim + 0.002, w * 0.885, lip, own, sides))
    p, n, u, m, o = lathe([(rim - 0.013, w * 0.885), (rim - 0.02, -w * 0.4)], mat, own, sides).arrays()
    inner = Mesh().add(p, n, m, o, u)
    q = inner.arrays()
    toward = -q[0].mean(1) * (0, 1, 1)
    if np.einsum("ij,ij->i", toward, q[1].mean(1)).sum() < 0:
        inner = Mesh().add(q[0][:, ::-1], -q[1][:, ::-1], q[3], q[4])
    out.join(inner)
    out.join(flat_ring(0.0, rim - 0.015, -w * 0.3 + face, "gap", own, sides))
    return out


def flat_ring(r0, r1, x, mat, own, sides=48):
    """A flat ring facing +x."""
    sides = around(sides, 8)
    t = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    a = np.stack([np.full(sides, x), r1 * np.cos(t), r1 * np.sin(t)], 1)
    b = np.stack([np.full(sides, x), max(r0, 1e-4) * np.cos(t), max(r0, 1e-4) * np.sin(t)], 1)
    out = faceted(np.vstack([a, b]), grid_faces(2, sides, True), mat, own)
    p, n, u, m, o = out.arrays()
    if n[..., 0].sum() < 0:
        return Mesh().add(p[:, ::-1], -n[:, ::-1], m, o, u[:, ::-1])
    return out


def plate(poly, x, thick, mat, own, bevel=0.003):
    """A plate in the wheel plane: polygon given as (y, z) metres, its front at x."""
    p = np.asarray(poly, float)
    # extrude() works in x-y with depth along z: turn it so that depth runs along the axle.
    out = extrude(np.stack([-p[:, 1], p[:, 0]], 1), thick, mat, own, bevel)
    return out.moved(move(ry=math.pi / 2)).moved(move(x=x - thick / 2))


def spin(mesh, angle):
    """Turn a wheel piece about the axle (x)."""
    return mesh.moved(move(rx=angle))


def brake(rim, x, own):
    """A disc and a calliper behind the spokes."""
    out = flat_ring(0.05, rim * 0.72, x, "silver", own, 36)
    out.join(box(x + 0.02, rim * 0.05, -rim * 0.58, 0.05, rim * 0.62, rim * 0.22, "gun", own, 0.01))
    return out


def cockpit(hip, side, lean, tilt, radius, dash, wide=0.50, back=0.56, floor=None):
    """The driver's place, built round the middle of the hip joints: seat, steering wheel, column.

    hip: (x, y, z) with x >= 0; side: +1 drives on the left, -1 on the right; lean of the seat
    back (radians); tilt of the wheel from upright (degrees); dash: (y, z) where the column ends."""
    x, y, z = hip
    out = seat(x * side, y - 0.10, z, wide=wide, back=back, lean=lean, depth=0.40, floor=floor)
    at = (x * side, y + 0.32, z + 0.21)
    out.join(steering_wheel(radius).moved(move(*at, rx=math.radians(tilt - 180))))
    return out.join(tube([(at[0], at[1] - 0.02, at[2] + 0.05), (at[0], *dash)], [0.028, 0.040], "trim", "inside", 10))


def seat(x, y, z, own="inside", mat="seat", wide=0.50, back=0.62, lean=0.28, depth=0.50, floor=None):
    """A car seat: cushion, back and head rest; y is the cushion top. With a floor height it stands on a frame."""
    out = box(x, y - 0.07, z, wide, 0.15, depth, mat, own, 0.05)
    if floor is not None:
        out.join(box(x, (floor + y - 0.10) / 2, z, wide * 0.76, y - 0.10 - floor, depth * 0.8, "trim", own))
    hinge = z - depth / 2 + 0.01
    out.join(box(0, back / 2, 0, wide * 0.96, back, 0.13, mat, own, 0.05, taper=(0.82, 0.8)).moved(move(x, y - 0.06, hinge, rx=-lean)))
    top = back - 0.03
    out.join(box(0, 0, 0, 0.27, 0.17, 0.10, mat, own, 0.045).moved(move(x, y - 0.06 + (top + 0.12) * math.cos(lean), hinge - (top + 0.12) * math.sin(lean), rx=-lean)))
    return out


def steering_wheel(radius, own="steer", rim=0.014):
    """A steering wheel facing +z with its middle at the origin (z = the column)."""
    t = np.linspace(0, 2 * math.pi, 41)
    ring_ = np.stack([radius * np.cos(t), radius * np.sin(t), np.zeros_like(t)], 1)
    out = tube(ring_, rim, "trim", own, 8, caps=False)
    out.join(box(0, 0, 0.012, 0.13, 0.10, 0.04, "trim", own, 0.02))
    for a in (0, math.pi, -math.pi / 2):
        out.join(box(0, 0, 0, radius, 0.032, 0.014, "trim", own, 0.005).moved(move(x=radius / 2 * math.cos(a), y=radius / 2 * math.sin(a), rz=a)))
    out.join(box(0, 0, -0.10, 0.05, 0.05, 0.2, "trim", own, 0.01))
    return out


def mirror(inner, reach, middle, heights, depths, foot, own="door0"):
    """A door mirror: painted cap, dark tray, flat glass and a foot to the door.

    inner: x of the near end; reach: how far it stands out; middle: (y, z) of the split
    line; heights: (cap, tray); depths: (forward nose, backward)."""
    rows, turn = 11, 10
    y, z = middle
    out = Mesh()
    for name, a0, a1, high in (("paint", 0, math.pi, heights[0]), ("black", math.pi, 2 * math.pi, heights[1])):
        verts = []
        for r in range(rows):
            f = r / (rows - 1)
            size = math.sqrt(max(0.0, 1 - max(0, (f - 0.35) / 0.65) ** 2.6)) * (0.86 + 0.14 * min(1, f / 0.3))
            size = max(size, 0.12)
            for c in range(turn + 1):
                a = a0 + (a1 - a0) * c / turn
                dz, dy = math.cos(a), math.sin(a)
                deep = depths[0] * dz if dz > 0 else -depths[1] * abs(dz) ** 0.3  # round nose, flat glass side
                up = abs(dy) ** (0.8 if dz > 0 else 0.45) * (1 if dy > 0 else -1)
                verts.append((inner + reach * f, y - 0.012 * f + high * up * size, z + deep * size - 0.03 * f))
        faces = grid_faces(rows, turn + 1) + [tuple(range(turn + 1)), tuple(range((rows - 1) * (turn + 1), rows * (turn + 1)))]
        out.join(outward(faceted(verts, faces, name, own, 48)))
    p, n, u, m, o = out.arrays()
    face = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    back = face[:, 2] / np.maximum(np.linalg.norm(face, axis=1), 1e-9) < -0.9
    m = m.astype(object)
    m[back] = "gun"
    out = Mesh().add(p, n, m.astype(str), o, u)
    return out.join(tube([(x, *at) for x, at in foot], [0.020, 0.026, 0.024], "black", own, 8, squash=0.6))


def cabin_mirror(at, hang, wide, high, drive=-1):
    """The rear-view mirror inside the windscreen: a dark shell with its glass turned to the driver, on a short stem.

    at: (y, z) of its middle; hang: (y, z) where the stem meets the screen; drive: +1 wheel on the left."""
    out = box(0, 0, 0.004, wide, high, 0.022, "black", "inside", 0.008).join(box(0, 0, -0.009, wide * 0.92, high * 0.78, 0.006, "gun", "inside"))
    out = out.moved(move(y=at[0], z=at[1], ry=-0.22 * drive))
    return out.join(tube([(0, at[0], at[1] + 0.012), (0, *hang)], [0.008, 0.010], "black", "inside", 6))


def flat_sign(x, half, y0, y1, z, turn, uvbox, own="badge", mat="decal"):
    """A flat picture facing forward (turn = 1) or back (turn = -1)."""
    u0, v0, u1, v1 = uvbox
    quad = np.array([(-half, y0, 0), (half, y0, 0), (half, y1, 0), (-half, y1, 0)], float)
    tex = np.array([(u0, v1), (u1, v1), (u1, v0), (u0, v0)], float)
    if turn < 0:
        quad[:, 0] *= -1
    quad += (x, 0, z)
    nor = np.tile((0, 0, float(turn)), (4, 1))
    out = Mesh()
    for t in ((0, 1, 2), (0, 2, 3)):
        out.add(quad[list(t)], nor[list(t)], mat, own, tex[list(t)])
    return out


def slab(side, pts, x, wide, mat, own="body", bevel=0.0, crease=30):
    """A plate traced on the side view, wide metres thick, centred on x."""
    poly = [(float(side.z(X)), float(side.y(Y))) for X, Y in pts]
    return extrude(poly, wide, mat, own, bevel, crease).moved(move(x=x, ry=-math.pi / 2))


def block(side, X0, Y0, X1, Y1, x, wide, mat, own="body", bevel=0.0):
    """A box between two side-view corners, wide metres across, centred on x."""
    (ya, za), (yb, zb) = side.at(X0, Y0), side.at(X1, Y1)
    return box(x, (ya + yb) / 2, (za + zb) / 2, wide, abs(ya - yb), abs(za - zb), mat, own, bevel)
