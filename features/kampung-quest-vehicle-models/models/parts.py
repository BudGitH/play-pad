"""parts: open-frame pieces for vehicles without one closed skin (PLAY-032), used by the motorcycle.

Purpose: folded panels traced on one view, hulls between a top and a bottom curve, lofts,
         spoked wheels and small stickers. All in the game's axes (x left, y up, z forward).
"""

import math

import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator

from vkit import Mesh, faceted, grid_faces, lathe, outward, resample, through


def dense(run, gap, closed=False):
    """A polyline of tuples with points no further than gap apart (first two values)."""
    p = np.asarray(run, float)
    if closed:
        p = np.vstack([p, p[:1]])
    out = []
    for a, b in zip(p[:-1], p[1:]):
        n = max(1, int(np.ceil(np.linalg.norm((b - a)[:2]) / gap)))
        out += [a + (b - a) * k / n for k in range(n)]
    if not closed:
        out.append(p[-1])
    return np.array(out)


def inside(p, poly):
    """Is the point inside the polygon (even-odd)?"""
    x, y, hit = p[0], p[1], False
    for (x0, y0), (x1, y1) in zip(poly, np.roll(poly, -1, 0)):
        if (y0 > y) != (y1 > y) and x < x0 + (y - y0) * (x1 - x0) / (y1 - y0):
            hit = not hit
    return hit


def depth_of(outline, folds=(), step=8.0):
    """The unseen coordinate of a folded sheet as a function of its view px."""
    known = np.vstack([dense(outline, step, True)] + [dense(f, step) for f in folds])
    flat, near = LinearNDInterpolator(known[:, :2], known[:, 2]), NearestNDInterpolator(known[:, :2], known[:, 2])

    def depth(q):
        c = flat(q)
        return np.where(np.isnan(c), near(q), c)

    return depth


def panel(place, outline, mat, own="body", folds=(), areas=(), thick=0.012, back=(1, 0, 0), step=8.0, bulge=0.0, reach=8.0, crease=22, rim=None, both=True):
    """A folded sheet traced on one view.

    place(a, b, c) -> metres; outline and folds are (px, py, c) runs, c being the depth the
    view does not show; folds stay sharp. areas: (polygon px, material) painted on the sheet.
    back: the direction (metres) that points into the vehicle's far side; both: mirror to -x."""
    edge = dense(outline, step, True)
    runs = [dense(f, step) for f in folds]
    known = np.vstack([edge] + runs)
    depth = depth_of(outline, folds, step)
    lo, hi = edge[:, :2].min(0), edge[:, :2].max(0)
    gx, gy = np.meshgrid(np.arange(lo[0] + step / 2, hi[0], step), np.arange(lo[1] + step / 2, hi[1], step))
    grid = np.array([q for q in np.stack([gx.ravel(), gy.ravel()], 1) if inside(q, edge[:, :2]) and np.linalg.norm(known[:, :2] - q, axis=1).min() > step * 0.45]).reshape(-1, 2)
    verts, edges = [tuple(q) for q in edge[:, :2]], []
    n = len(verts)
    edges += [(k, (k + 1) % n) for k in range(n)]
    shapes = [(r[:, :2], False) for r in runs] + [(dense(np.asarray(a, float), step, True), True) for a, _ in areas]
    for run, closed in shapes:
        k = len(verts)
        verts += [tuple(q) for q in run]
        edges += [(k + i, k + (i + 1) % len(run)) for i in range(len(run) if closed else len(run) - 1)]
    verts += [tuple(q) for q in grid]
    out = delaunay_2d_cdt([Vector(q) for q in verts], edges, [], 0, 1e-4, False)
    uv, tri = np.array([tuple(q) for q in out[0]]), np.array(out[2], int)
    mid = uv[tri].mean(1)
    keep = np.array([inside(q, edge[:, :2]) for q in mid])
    tri, mid = tri[keep], mid[keep]
    c = depth(uv)
    P = place(uv[:, 0], uv[:, 1], c)
    if bulge:
        d = np.array([np.linalg.norm(edge[:, :2] - q, axis=1).min() for q in uv])
        P = P - np.asarray(back) * -1 * (bulge * np.clip(d / reach, 0, 1) ** 0.6)[:, None]
    names = np.full(len(tri), mat, dtype=object)
    for poly, m in areas:
        names[[inside(q, np.asarray(poly, float)) for q in mid]] = m
    normal = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]).sum(0)
    if normal @ np.asarray(back, float) < 0:
        tri = tri[:, ::-1]
    mesh = faceted(P, [tuple(t) for t in tri], mat, own, crease)
    p, nor, u, _, o = mesh.arrays()
    mesh = Mesh().add(p, nor, (names if len(names) == len(p) else np.full(len(p), mat)).astype(str), o, u)
    # the rim: a wall round the outline, and a plain back
    E = place(edge[:, 0], edge[:, 1], edge[:, 2])
    inner = E - np.asarray(back, float) * thick
    wall = faceted(np.vstack([E, inner]), grid_faces(2, len(E), True), rim or mat, own, 30)
    a = wall.arrays()
    out_dir = a[0].mean(1) - (E.mean(0) + inner.mean(0)) / 2
    if np.einsum("ij,ij->i", a[1].mean(1), out_dir).sum() < 0:
        wall = Mesh().add(a[0][:, ::-1], -a[1][:, ::-1], a[3], a[4], a[2][:, ::-1])
    rear = Mesh().add(p[:, ::-1] - np.asarray(back, float) * thick, -nor[:, ::-1], np.full(len(p), "matte"), o, u[:, ::-1])
    mesh.join(wall).join(rear)
    return mesh.join(mesh.mirrored()) if both else mesh


def loft(sections, mat, own="body", crease=35, caps=True, wrap=True):
    """A closed body through equal-count sections (lists of points in space)."""
    s = np.asarray(sections, float)
    rows, n = s.shape[:2]
    faces = grid_faces(rows, n, wrap)
    if caps:
        faces += [tuple(range(n))[::-1], tuple(range((rows - 1) * n, rows * n))]
    return outward(faceted(s.reshape(-1, 3), faces, mat, own, crease))


def hull(side, stations, top, bottom, width, section, mat, own="body", crease=30):
    """A body between a top and a bottom curve of the side view.

    section: (width share, height share) from the top centre round to the bottom centre."""
    t, b, w = through(top), through(bottom), through(width)
    out = []
    for X in stations:
        yt, yb, half, z = float(side.y(t(X))), float(side.y(b(X))), float(w(X)), float(side.z(X))
        half_ring = [(half * fx, yb + (yt - yb) * fy, z) for fx, fy in section]
        out.append(half_ring + [(-x, y, q) for x, y, q in half_ring[-2:0:-1]])
    return loft(out, mat, own, crease)


def ellipse(sides=20, power=2.0, start=0.0):
    """Unit points round a (super)ellipse."""
    t = np.linspace(0, 2 * math.pi, sides, endpoint=False) + start
    c, s = np.cos(t), np.sin(t)
    return np.stack([np.sign(c) * np.abs(c) ** (2 / power), np.sign(s) * np.abs(s) ** (2 / power)], 1)


def sticker(place, depth, corners, uvbox, side=1, lift=0.0025, own="badge", mat="decal", nx=14, ny=5):
    """A picture laid on a folded side panel; corners px top-left, top-right, bottom-right,
    bottom-left on the traced side; side = 1 for the left flank, -1 for the right."""
    tl, tr, br, bl = (np.asarray(c, float) for c in corners)
    if side > 0:  # the left flank is seen mirrored: swap ends so that it still reads left to right
        tl, tr, br, bl = tr, tl, bl, br
    u0, v0, u1, v1 = uvbox
    f, g = np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, ny + 1))
    f, g = f.ravel()[:, None], g.ravel()[:, None]
    q = (tl * (1 - f) + tr * f) * (1 - g) + (bl * (1 - f) + br * f) * g
    P = place(q[:, 0], q[:, 1], (depth(q) + lift)) * (side, 1, 1)
    tex = np.hstack([u0 + (u1 - u0) * f, v0 + (v1 - v0) * g])
    tri = np.array([t for a, b, c, d in grid_faces(ny + 1, nx + 1) for t in ((a, b, c), (a, c, d))])
    n = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])
    if n[:, 0].sum() * side < 0:
        tri, n = tri[:, ::-1], -n
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    return Mesh().add(P[tri], np.repeat(n[:, None], 3, 1), np.full(len(tri), mat), np.full(len(tri), own), tex[tri])


def disc(r0, r1, x, own, thick=0.005, holes=(28, 0.0045), mat="silver"):
    """A drilled brake disc round the axle, seen from both sides."""
    out = Mesh()
    ring = lathe([(r0, x + thick / 2), (r1, x + thick / 2), (r1, x - thick / 2), (r0, x - thick / 2), (r0, x + thick / 2)], mat, own, 56, crease=30)
    p, n, u, m, o = ring.arrays()
    if (p.mean(1)[:, 0] - x) @ n.mean(1)[:, 0] < 0:
        ring = Mesh().add(p[:, ::-1], -n[:, ::-1], m, o, u[:, ::-1])
    out.join(ring)
    count, r = holes
    t = np.linspace(0, 2 * math.pi, 7)[:-1]
    for k in range(count):
        a = 2 * math.pi * k / count
        at = r0 + (r1 - r0) * (0.30 + 0.4 * (k % 2))
        for s in (1, -1):
            v = np.stack([np.full(6, x + s * (thick / 2 + 0.0006)), at * np.cos(a) + r * np.cos(t), at * np.sin(a) + r * np.sin(t)], 1)
            out.join(faceted(v, [tuple(range(6))[::s]], "gap", own))
    return out


def bar(a, b, wide, high, mat, own="body", bevel=0.0):
    """A flat bar from a to b: wide along x, high across."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    up = np.cross(d, (1.0, 0, 0))
    up /= np.linalg.norm(up)
    k = min(bevel, wide / 2, high / 2)
    prof = [(-wide / 2 + k, high / 2), (wide / 2 - k, high / 2), (wide / 2, high / 2 - k), (wide / 2, -high / 2 + k), (wide / 2 - k, -high / 2), (-wide / 2 + k, -high / 2), (-wide / 2, -high / 2 + k), (-wide / 2, high / 2 - k)] if k else [(-wide / 2, high / 2), (wide / 2, high / 2), (wide / 2, -high / 2), (-wide / 2, -high / 2)]
    return loft([[e + np.array([1.0, 0, 0]) * x + up * y for x, y in prof] for e in (a, b)], mat, own, 25)


def even(points, n):
    """A closed outline resampled to n points."""
    p = np.asarray(points, float)
    return resample(np.vstack([p, p[:1]]), n + 1)[:-1]
