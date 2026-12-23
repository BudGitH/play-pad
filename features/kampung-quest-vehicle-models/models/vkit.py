"""vkit: the traced-surface modelling kit for the Kampung Quest vehicles (PLAY-032).

Purpose: turn lines traced on the owner's reference sheets into closed, smooth
         vehicle bodies, with every window, lamp, vent and shut line cut into the
         same surface instead of being stuck on top of it.
How it works:
  1. A body is a stack of horizontal rings (sill, crease, shoulder, glass base,
     roof edge, spine). Each ring is traced on the side view and shaped in plan
     from the top and front views. One smooth surface S(u, v) runs through them.
  2. Details are polygons in reference pixels. They are projected on to S from the
     view they were traced in, and become regions of the triangulation.
  3. The same builder makes the detailed model and the light game mesh: only the
     grid step changes, so both keep the same outline.
Axes: x = the vehicle's left, y = up, z = forward, metres, ground at y = 0,
      origin half way between the axles (the game's vehicle frame).
"""

import math

import bpy  # noqa: F401  (loading bpy makes mathutils importable)
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt
from scipy.interpolate import Akima1DInterpolator, CubicSpline
from scipy.spatial import cKDTree


# --------------------------------------------------------------------------- fineness
FINE = 1.0  # the traced model; game.py lowers it so that round parts come out with fewer, still even, sides


def around(sides, least=5):
    """How many sides a round part gets at the present fineness."""
    return sides if FINE == 1 else max(least, round(sides * FINE))


# --------------------------------------------------------------------------- curves
def spline(points, samples=200, closed=False):
    """Smooth curve through points (any dimension), sampled evenly by chord length."""
    pts = np.asarray(points, float)
    if closed:
        pts = np.vstack([pts, pts[:1]])
    if len(pts) < 3:
        t = np.linspace(0, 1, samples)[:, None]
        return pts[0] * (1 - t) + pts[-1] * t
    chord = np.sqrt(np.maximum(np.linalg.norm(np.diff(pts, axis=0), axis=1), 1e-9))
    knots = np.concatenate([[0], np.cumsum(chord)])
    kind = "periodic" if closed else "natural"
    fine = CubicSpline(knots, pts, bc_type=kind)(np.linspace(0, knots[-1], samples * 4))
    return resample(fine, samples)


def resample(points, samples):
    """The same polyline with evenly spaced points."""
    pts = np.asarray(points, float)
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    at = np.linspace(0, run[-1], samples)
    return np.stack([np.interp(at, run, pts[:, k]) for k in range(pts.shape[1])], 1)


def through(pairs):
    """A smooth function y(x) through (x, y) pairs, flat outside them, no overshoot."""
    pts = np.asarray(sorted(pairs), float)
    if len(pts) == 1:
        return lambda x: np.full(np.shape(x), pts[0, 1])
    if len(pts) == 2:
        return lambda x: np.interp(x, pts[:, 0], pts[:, 1])
    fit = Akima1DInterpolator(pts[:, 0], pts[:, 1], method="makima")
    return lambda x: fit(np.clip(x, pts[0, 0], pts[-1, 0]))


def strip(points, width):
    """A closed ribbon of the given width along a polyline (for shut lines)."""
    pts = np.asarray(points, float)
    step = np.gradient(pts, axis=0)
    step /= np.maximum(np.linalg.norm(step, axis=1, keepdims=True), 1e-9)
    side = np.stack([-step[:, 1], step[:, 0]], 1) * width / 2
    return np.vstack([pts + side, (pts - side)[::-1]])


def rounded(x0, y0, x1, y1, r, n=5):
    """A rounded rectangle as a closed polygon."""
    out = []
    for cx, cy, a in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for k in range(n + 1):
            t = math.radians(a + 90 * k / n)
            out.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return np.asarray(out)


def curve(*points):
    """Mark a run of polygon points as smooth: returns the points of a spline."""
    return [tuple(p) for p in spline(points, max(12, 8 * len(points)))]


# --------------------------------------------------------------------------- meshes
class Mesh:
    """A bag of triangles with one normal per corner, a material and an owner."""

    def __init__(self):
        self.pos, self.nor, self.uv, self.mat, self.own = [], [], [], [], []

    def add(self, pos, nor, mat, own="body", uv=None):
        """pos and nor are (n, 3, 3); mat and own are one name or one per triangle."""
        pos = np.asarray(pos, float).reshape(-1, 3, 3)
        n = len(pos)
        if not n:
            return self
        self.pos.append(pos)
        self.nor.append(np.asarray(nor, float).reshape(-1, 3, 3))
        self.uv.append(np.zeros((n, 3, 2)) if uv is None else np.asarray(uv, float).reshape(-1, 3, 2))
        self.mat.append(np.array([mat] * n) if isinstance(mat, str) else np.asarray(mat))
        self.own.append(np.array([own] * n) if isinstance(own, str) else np.asarray(own))
        return self

    def join(self, other, own=None, mat=None):
        """Append another mesh, optionally under another owner or material."""
        p, n, u, m, o = other.arrays()
        if len(p):
            self.add(p, n, mat or m, own or o, u)
        return self

    def arrays(self):
        """Everything as flat arrays: pos, nor, uv, mat, own."""
        if not self.pos:
            z = np.zeros((0, 3, 3))
            return z, z, np.zeros((0, 3, 2)), np.array([], str), np.array([], str)
        return (np.concatenate(self.pos), np.concatenate(self.nor), np.concatenate(self.uv),
                np.concatenate(self.mat), np.concatenate(self.own))

    def moved(self, matrix, own=None):
        """A copy under a 4x4 matrix; a mirroring matrix also turns the triangles."""
        p, n, u, m, o = self.arrays()
        M = np.asarray(matrix, float)
        q = p @ M[:3, :3].T + M[:3, 3]
        inv = np.linalg.inv(M[:3, :3])
        k = n @ inv
        k /= np.maximum(np.linalg.norm(k, axis=2, keepdims=True), 1e-9)
        if np.linalg.det(M[:3, :3]) < 0:
            q, k, u = q[:, ::-1], k[:, ::-1], u[:, ::-1]
        return Mesh().add(q, k, m, own or o, u)

    def mirrored(self, rename=None):
        """The same parts on the other side (x negated); owners can be renamed."""
        out = self.moved(np.diag([-1.0, 1, 1, 1]))
        if rename:
            out.own = [np.array([rename(str(name)) for name in names]) for names in out.own]
        return out

    def count(self):
        """How many triangles there are."""
        return sum(len(p) for p in self.pos)


def move(x=0, y=0, z=0, rx=0, ry=0, rz=0, sx=1, sy=None, sz=None):
    """A 4x4 matrix: scale, then turn about x, y, z (radians), then shift."""
    sy = sx if sy is None else sy
    sz = sx if sz is None else sz
    cx, s1, cy, s2, cz, s3 = (math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz))
    X = np.array([[1, 0, 0], [0, cx, -s1], [0, s1, cx]])
    Y = np.array([[cy, 0, s2], [0, 1, 0], [-s2, 0, cy]])
    Z = np.array([[cz, -s3, 0], [s3, cz, 0], [0, 0, 1]])
    M = np.eye(4)
    M[:3, :3] = Z @ Y @ X @ np.diag([sx, sy, sz])
    M[:3, 3] = (x, y, z)
    return M


def faceted(verts, faces, mat, own="body", crease=40):
    """Triangles from vertices and polygons, smooth where neighbours turn less than crease degrees."""
    v = np.asarray(verts, float)
    tris = np.array([(f[0], f[k], f[k + 1]) for f in faces for k in range(1, len(f) - 1)], int)
    if not len(tris):
        return Mesh()
    p = v[tris]
    fn = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    size = np.linalg.norm(fn, axis=1)
    keep = size > 1e-12
    tris, p, fn, size = tris[keep], p[keep], fn[keep], size[keep]
    unit = fn / size[:, None]
    # Corners are gathered by position, so seams between separate strips still smooth over.
    key = np.round(p.reshape(-1, 3), 5)
    _, group = np.unique(key, axis=0, return_inverse=True)
    group = group.reshape(-1, 3)
    order = np.argsort(group.ravel(), kind="stable")
    flat = group.ravel()[order]
    starts = np.flatnonzero(np.r_[True, flat[1:] != flat[:-1]])
    limit = math.cos(math.radians(crease))
    nor = np.zeros((len(tris) * 3, 3))
    for block in np.split(order, starts[1:]):
        f = block // 3
        near = (unit[f] @ unit[f].T) >= limit
        total = near @ fn[f]
        nor[block] = total / np.maximum(np.linalg.norm(total, axis=1, keepdims=True), 1e-12)
    return Mesh().add(p, nor.reshape(-1, 3, 3), mat, own)


def grid_faces(rows, cols, wrap=False):
    """Quads of a rows x cols vertex grid; wrap joins the last column to the first."""
    out = []
    for r in range(rows - 1):
        for c in range(cols if wrap else cols - 1):
            d = (c + 1) % cols
            out.append((r * cols + c, r * cols + d, (r + 1) * cols + d, (r + 1) * cols + c))
    return out


def tube(path, radius, mat, own="body", sides=10, caps=True, smooth=0, squash=1.0):
    """A round bar along a path; radius may be one number or one per point."""
    pts, sides = np.asarray(path, float), around(sides)
    if smooth:
        rad = np.interp(np.linspace(0, 1, smooth), np.linspace(0, 1, len(pts)), np.broadcast_to(radius, len(pts)))
        pts, radius = spline(pts, smooth), rad
    rad = np.broadcast_to(np.asarray(radius, float), len(pts))
    tan = np.gradient(pts, axis=0)
    tan /= np.maximum(np.linalg.norm(tan, axis=1, keepdims=True), 1e-9)
    ref = np.array([0, 1.0, 0]) if abs(tan[0, 1]) < 0.9 else np.array([1.0, 0, 0])
    verts, a = [], None
    for k in range(len(pts)):
        a = ref - tan[k] * (ref @ tan[k]) if a is None else a - tan[k] * (a @ tan[k])
        a /= np.linalg.norm(a)
        b = np.cross(tan[k], a)
        for s in range(sides):
            t = 2 * math.pi * s / sides
            verts.append(pts[k] + rad[k] * (a * math.cos(t) * squash + b * math.sin(t)))
    faces = [f[::-1] for f in grid_faces(len(pts), sides, True)]
    if caps:
        faces += [tuple(range(sides)), tuple(range(len(verts) - 1, len(verts) - sides - 1, -1))]
    out = faceted(verts, faces, mat, own, 50)
    return outward(out)


def outward(mesh):
    """Turn a closed convex-ish piece so that its triangles face away from its middle, if needed."""
    p, n, u, m, o = mesh.arrays()
    if len(p):
        vol = np.einsum("ij,ij->i", p[:, 0], np.cross(p[:, 1], p[:, 2])).sum()
        if vol < 0:
            return Mesh().add(p[:, ::-1], -n[:, ::-1], m, o, u[:, ::-1])
    return mesh


def lathe(profile, mat, own="body", sides=32, axis="x", crease=35):
    """Turn a (radius, along) profile about an axis through the origin."""
    prof, sides = np.asarray(profile, float), around(sides, 8)
    verts = []
    for r, a in prof:
        for s in range(sides):
            t = 2 * math.pi * s / sides
            c, d = r * math.cos(t), r * math.sin(t)
            verts.append((a, c, d) if axis == "x" else ((d, a, c) if axis == "y" else (c, d, a)))
    return faceted(verts, grid_faces(len(prof), sides, True), mat, own, crease)


def box(cx, cy, cz, w, h, d, mat, own="body", bevel=0.0, taper=(1, 1)):
    """A box, with bevelled edges and a top that can be narrower (taper = x, z)."""
    bevel = bevel if FINE > 0.5 else 0
    out = extrude(rounded(-w / 2, -h / 2, w / 2, h / 2, max(bevel, 1e-4), 2 if bevel else 1), d, mat, own, bevel)
    p, n, u, m, o = out.arrays()
    k = np.clip(p[:, :, 1] / h + 0.5, 0, 1)
    p[:, :, 0] *= 1 + (taper[0] - 1) * k
    p[:, :, 2] *= 1 + (taper[1] - 1) * k
    return Mesh().add(p + (cx, cy, cz), n, m, o, u)


def fill(poly):
    """Triangles (index triples) that fill a simple polygon."""
    pts = [tuple(map(float, p[:2])) for p in poly]
    n = len(pts)
    from mathutils.geometry import tessellate_polygon
    tris = tessellate_polygon([[Vector((x, y, 0)) for x, y in pts]])
    out = []
    for a, b, c in tris:
        (x0, y0), (x1, y1), (x2, y2) = pts[a], pts[b], pts[c]
        out.append((a, b, c) if (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0) > 0 else (a, c, b))
    assert n >= 3
    return out


def ccw(poly):
    """The polygon turned anticlockwise."""
    p = np.asarray(poly, float)
    area = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    return p if area > 0 else p[::-1]


def shrink(poly, d):
    """Move every side of an anticlockwise polygon inwards by d (small d only)."""
    p = np.asarray(poly, float)
    a, b = p - np.roll(p, 1, 0), np.roll(p, -1, 0) - p
    na = np.stack([-a[:, 1], a[:, 0]], 1) / np.maximum(np.linalg.norm(a, axis=1), 1e-9)[:, None]
    nb = np.stack([-b[:, 1], b[:, 0]], 1) / np.maximum(np.linalg.norm(b, axis=1), 1e-9)[:, None]
    m = na + nb
    m /= np.maximum((m * na).sum(1), 0.35)[:, None]
    return p + m * d


def extrude(poly, depth, mat, own="body", bevel=0.0, crease=30):
    """A plate: the polygon in x-y, depth along z (centred), edges bevelled."""
    p = ccw(poly)
    n, h = len(p), depth / 2
    if bevel and FINE > 0.5:
        q = shrink(p, bevel)
        rows = [np.c_[q, np.full(n, -h)], np.c_[p, np.full(n, -h + bevel)], np.c_[p, np.full(n, h - bevel)], np.c_[q, np.full(n, h)]]
    else:
        rows = [np.c_[p, np.full(n, -h)], np.c_[p, np.full(n, h)]]
    verts = np.vstack(rows)
    faces = grid_faces(len(rows), n, True)
    top = (len(rows) - 1) * n
    cap = fill(rows[0])
    faces += [(a + top, b + top, c + top) for a, b, c in cap] + [(c, b, a) for a, b, c in cap]
    return faceted(verts, faces, mat, own, crease)


# --------------------------------------------------------------------------- reference views
class View:
    """One reference view: pixels to metres and back, one uniform scale."""

    def __init__(self, axis, cx, ground, scale, ymap=None, zmap=None):
        self.axis, self.cx, self.ground, self.scale = axis, cx, ground, scale
        self.ymap, self.zmap = ymap, zmap

    def plane(self, pts):
        """Pixel points to the two metre coordinates seen in this view."""
        p = np.asarray(pts, float).reshape(-1, 2)
        if self.axis == "top":
            z = np.interp(p[:, 1], *self.zmap) if self.zmap else (self.ground - p[:, 1]) * self.scale
            return np.stack([(self.cx - p[:, 0]) * self.scale, z], 1)
        y = np.interp(p[:, 1], *self.ymap) if self.ymap else (self.ground - p[:, 1]) * self.scale
        a = (p[:, 0] - self.cx) if self.axis == "front" else (self.cx - p[:, 0])
        return np.stack([a * self.scale, y], 1)

    def seen(self, P):
        """The same two coordinates of points in space."""
        return P[..., [2, 1]] if self.axis == "side" else (P[..., [0, 2]] if self.axis == "top" else P[..., [0, 1]])


# --------------------------------------------------------------------------- the ring surface
class Rings:
    """A smooth half body (x >= 0) through named rings, front centre to rear centre."""

    def __init__(self, rings, anchors, creases, nu=720, nv=26, soft=None):
        """rings: list of (n, 3) dense curves, bottom to top. anchors: per ring, the
        fractions of its run where the shared columns sit. creases: ring numbers where
        the surface may turn sharply. soft: function(u) -> 0..1, how much a crease is smoothed."""
        self.creases = sorted(set(creases) | {0, len(rings) - 1})
        columns = np.linspace(0, 1, nu)
        shared = np.mean([a for a in anchors], axis=0)
        net = []
        for pts, marks in zip(rings, anchors):
            run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
            at = np.interp(columns, shared, marks) * run[-1]
            net.append(np.stack([np.interp(at, run, pts[:, k]) for k in range(3)], 1))
        net = np.stack(net)  # ring, column, xyz
        gaps = np.linalg.norm(np.diff(net, axis=0), axis=2)
        self.knots = np.concatenate([[0], np.cumsum(np.maximum(gaps.mean(1), 0.02))])
        self.length = np.linalg.norm(np.diff(net.mean(0), axis=0), axis=1).sum()
        self.u = columns * self.length
        self.net = net
        self.blocks = []
        smooth = Akima1DInterpolator(self.knots, net, method="makima")
        for lo, hi in zip(self.creases[:-1], self.creases[1:]):
            v = np.concatenate([np.linspace(self.knots[k], self.knots[k + 1], nv, endpoint=False) for k in range(lo, hi)] + [[self.knots[hi]]])
            part = net[lo:hi + 1]
            if hi - lo == 1:
                t = ((v - self.knots[lo]) / (self.knots[hi] - self.knots[lo]))[:, None, None]
                P = part[0] * (1 - t) + part[1] * t
            else:
                P = Akima1DInterpolator(self.knots[lo:hi + 1], part, method="makima")(v)
            if soft is not None:
                w = np.clip(soft(columns), 0, 1)[None, :, None]
                P = P * (1 - w) + smooth(v) * w
            self.blocks.append([v, P, None])
        self.finish()

    def finish(self):
        """(Re)compute the normals after the surface was shaped."""
        for block in self.blocks:
            v, P, _ = block
            du = np.gradient(P, self.u, axis=1)
            dv = np.gradient(P, v, axis=0)
            n = np.cross(du, dv)
            size = np.linalg.norm(n, axis=2, keepdims=True)
            block[2] = n / np.maximum(size, 1e-9)
        # The half body winds front -> left side -> rear: check one side point and flip if needed.
        v, P, N = self.blocks[0]
        mid = N[len(v) // 2, len(self.u) // 2]
        if mid[0] < 0:
            for block in self.blocks:
                block[2] = -block[2]
        self.flip = mid[0] < 0

    def shape(self, change):
        """Move the surface: change(P, N, u01, v) returns the new points."""
        for block in self.blocks:
            v, P, N = block
            block[1] = change(P, N, self.u / self.length, v)
        self.finish()
        return self

    def block_at(self, v):
        """The crease-free block that each v belongs to."""
        edges = [b[0][-1] for b in self.blocks[:-1]]
        return np.searchsorted(edges, v, side="right")

    def at(self, uv, lean=None):
        """Positions and normals at (u, v) in metres; lean picks the side of a crease."""
        uv = np.asarray(uv, float).reshape(-1, 2)
        which = self.block_at(uv[:, 1] if lean is None else np.asarray(lean, float))
        P, N = np.zeros((len(uv), 3)), np.zeros((len(uv), 3))
        for k, (v, pos, nor) in enumerate(self.blocks):
            rows = which == k
            if not rows.any():
                continue
            a = np.clip(uv[rows, 0], 0, self.length) / self.length * (len(self.u) - 1)
            b = np.interp(uv[rows, 1], v, np.arange(len(v)))
            i, j = np.minimum(b.astype(int), len(v) - 2), np.minimum(a.astype(int), len(self.u) - 2)
            s, t = (b - i)[:, None], (a - j)[:, None]
            for src, dst in ((pos, P), (nor, N)):
                dst[rows] = (src[i, j] * (1 - s) * (1 - t) + src[i + 1, j] * s * (1 - t) + src[i, j + 1] * (1 - s) * t + src[i + 1, j + 1] * s * t)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        return P, N

    def finder(self, view, floor=0.12, vmin=-1.0, vmax=1e9, zmin=-1e9, zmax=1e9):
        """A function that turns points of a view into (u, v) on the surface facing it.

        zmin / zmax (metres) keep a front or rear trace from sliding along the body side."""
        pos, uv = [], []
        for v, P, N in self.blocks:
            face = {"side": N[..., 0], "front": N[..., 2], "rear": -N[..., 2], "top": N[..., 1]}[view.axis]
            ok = (face > floor) & (v[:, None] >= vmin) & (v[:, None] <= vmax) & (P[..., 2] >= zmin) & (P[..., 2] <= zmax)
            r, c = np.nonzero(ok)
            pos.append(view.seen(P[r, c]))
            uv.append(np.stack([self.u[c], v[r]], 1))
        pos, uv = np.concatenate(pos), np.concatenate(uv)
        tree = cKDTree(pos)

        def find(points):
            """Weighted look-up of the nearest table points, refined where that brings it closer."""
            want = np.asarray(points, float).reshape(-1, 2)
            d, k = tree.query(want, k=4)
            w = 1 / np.maximum(d, 1e-6) ** 2
            near = np.abs(uv[k] - uv[k[:, :1]]).max(2) < 0.2
            w = w * near
            guess = (uv[k] * w[..., None]).sum(1) / w.sum(1)[:, None]
            best = refine(guess, want)
            miss = lambda at: np.linalg.norm(view.seen(self.at(at)[0]) - want, axis=1)
            stray = np.linalg.norm(best - guess, axis=1) > 0.06
            worse = miss(best) > miss(guess) + 1e-4
            best[stray | worse] = guess[stray | worse]
            return best

        def refine(guess, want):
            """Newton steps in the view plane, so that a traced line comes out smooth."""
            block = self.block_at(guess[:, 1])
            lo = np.array([b[0][0] for b in self.blocks])[block] + 1e-6
            hi = np.array([b[0][-1] for b in self.blocks])[block] - 1e-6
            best, h = guess.copy(), 0.004
            best[:, 1] = np.clip(best[:, 1], lo, hi)
            for _ in range(8):
                p = view.seen(self.at(best)[0])
                a = (view.seen(self.at(np.stack([np.minimum(best[:, 0] + h, self.length), best[:, 1]], 1))[0]) - p) / h
                up = np.where(best[:, 1] + h > hi, -h, h)
                b = (view.seen(self.at(np.stack([best[:, 0], best[:, 1] + up], 1))[0]) - p) / up[:, None]
                gap = want - p
                det = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
                safe = np.abs(det) > 0.03
                d = np.where(safe, det, 1.0)
                su = np.where(safe, (gap[:, 0] * b[:, 1] - gap[:, 1] * b[:, 0]) / d, 0)
                sv = np.where(safe, (a[:, 0] * gap[:, 1] - a[:, 1] * gap[:, 0]) / d, 0)
                best[:, 0] = np.clip(best[:, 0] + np.clip(su, -0.03, 0.03), 0, self.length)
                best[:, 1] = np.clip(best[:, 1] + np.clip(sv, -0.03, 0.03), lo, hi)
            z = self.at(best)[0][:, 2]
            out = (z < zmin) | (z > zmax)
            best[out] = guess[out]
            return best

        return find


def inside(points, poly):
    """Even-odd test: which points lie inside the polygon."""
    p, q = np.asarray(points, float), np.asarray(poly, float)
    a, b = q, np.roll(q, -1, 0)
    out = np.zeros(len(p), bool)
    for (x0, y0), (x1, y1) in zip(a, b):
        if y0 == y1:
            continue
        cross = ((y0 > p[:, 1]) != (y1 > p[:, 1])) & (p[:, 0] < (x1 - x0) * (p[:, 1] - y0) / (y1 - y0) + x0)
        out ^= cross
    return out


class Skin:
    """The triangulated surface: regions cut from one Rings surface."""

    def __init__(self, surface, step=0.05, edge=0.04, columns=None, fine=None, squeeze=None):
        """step: grid spacing in metres; edge: spacing along region outlines;
        columns: own grid positions along u (long flat sides need fewer);
        fine: (first ring, last ring, step) with closer rows where the shape turns fast;
        squeeze: function u -> u' that shortens stretches with wide columns, so that
        long cells are still split row by row (None: leave as is)."""
        self.s, self.step, self.edge, self.columns, self.fine, self.squeeze = surface, step, edge, columns, fine, squeeze
        self.finders, self.mats, self.owns, self.lines = {}, [], [], []
        self.skin_tree = None

    def to_uv(self, view, pts, closed=True, vmin=-1.0, vmax=1e9, floor=0.12, zmin=-1e9, zmax=1e9):
        """Project view points on to the surface, adding points along long sides."""
        p = view.plane(pts)
        run = np.vstack([p, p[:1]]) if closed else p
        dense = [run[0]]
        for a, b in zip(run[:-1], run[1:]):
            n = max(1, int(math.ceil(np.linalg.norm(b - a) / self.edge)))
            dense += [a + (b - a) * k / n for k in range(1, n + 1)]
        if closed:
            dense = dense[:-1]
        key = (id(view), vmin, vmax, floor, zmin, zmax)
        if key not in self.finders:
            self.finders[key] = self.s.finder(view, floor, vmin, vmax, zmin, zmax)
        return self.finders[key](dense)

    def spot(self, view, pts, **kw):
        """Where traced points sit on the surface: positions and normals."""
        return self.s.at(self.to_uv(view, pts, closed=False, **kw) if len(pts) > 1 else self.to_uv(view, list(pts) * 2, closed=False, **kw)[:1])

    def tunnel(self, view, pts, depth_x, mat="gap", own="body", **kw):
        """A wheel-house: walls from a traced opening on the skin inwards to x = depth_x, facing the wheel."""
        P, _ = self.s.at(self.to_uv(view, pts, closed=False, **kw))
        inner = P.copy()
        inner[:, 0] = depth_x
        n = len(P)
        faces = grid_faces(2, n) + [tuple(int(n + i) for i in t) for t in fill(inner[:, [2, 1]])]
        one = faceted(np.vstack([P, inner]), faces, mat, own, 50)
        p, nor, u, m, o = one.arrays()
        size = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
        if np.einsum("ij,ij->", size, P.mean(0) - p.mean(1)) < 0:
            p, nor, u = p[:, ::-1], -nor[:, ::-1], u[:, ::-1]
        return Mesh().add(p, nor, m, o, u)

    def region(self, uv, mat=None, own=None, inset=0.0, wall=None):
        """Give the inside of a (u, v) polygon a material, an owner and a depth."""
        uv = np.asarray(uv, float)
        keep = np.r_[True, np.linalg.norm(np.diff(uv, axis=0), axis=1) > 1e-5]
        uv = uv[keep]
        self.lines.append((uv, True))
        if mat:
            self.mats.append((uv, mat, inset, wall))
        if own:
            self.owns.append((uv, own))
        return self

    def cut(self, view, pts, mat=None, own=None, inset=0.0, wall=None, snap=None, **kw):
        """region() for a polygon traced in a view; snap = (v, reach) pulls edge points
        that lie close to a crease exactly on to it, so the edge follows the crease."""
        uv = self.to_uv(view, pts, **kw)
        if snap:
            uv[np.abs(uv[:, 1] - snap[0]) < snap[1], 1] = snap[0]
        return self.region(uv, mat, own, inset, wall)

    def line(self, view, pts, width=0.007, mat="gap", inset=0.0, **kw):
        """A shut line: a dark ribbon of even width (metres on the surface) along a traced polyline."""
        mid = self.to_uv(view, pts, closed=False, **kw)
        keep = np.r_[True, np.linalg.norm(np.diff(mid, axis=0), axis=1) > 0.004]
        mid = mid[keep]
        h, top = 0.003, self.s.length
        P, N = self.s.at(mid)
        su = (self.s.at(np.clip(mid + (h, 0), 0, [top, 1e9]))[0] - self.s.at(np.clip(mid - (h, 0), 0, [top, 1e9]))[0]) / (2 * h)
        sv = (self.s.at(mid + (0, h), lean=mid[:, 1])[0] - self.s.at(mid - (0, h), lean=mid[:, 1])[0]) / (2 * h)
        run = np.gradient(P, axis=0)
        run /= np.maximum(np.linalg.norm(run, axis=1, keepdims=True), 1e-9)
        side = np.cross(N, run) * width / 2
        # Solve side = su * a + sv * b in the tangent plane.
        uu, uv, vv = (su * su).sum(1), (su * sv).sum(1), (sv * sv).sum(1)
        pu, pv = (side * su).sum(1), (side * sv).sum(1)
        det = np.maximum(uu * vv - uv * uv, 1e-4)
        off = np.stack([(pu * vv - pv * uv) / det, (pv * uu - pu * uv) / det], 1)
        off = np.clip(off, -4 * width, 4 * width)
        return self.region(np.vstack([mid + off, (mid - off)[::-1]]), mat, None, inset)

    def build(self, base="paint", owner="body", drop=("hole",), v0=None, v1=None):
        """Triangulate and return the finished half as a Mesh."""
        s = self.s
        v0 = s.knots[0] if v0 is None else v0
        v1 = s.knots[-1] if v1 is None else v1
        nu, nv = int(s.length / self.step), None
        us = np.linspace(0, s.length, nu + 1) if self.columns is None else np.asarray(self.columns, float)
        vs = [v0]
        for lo, hi in zip(s.knots[:-1], s.knots[1:]):
            a, b = max(lo, v0), min(hi, v1)
            if b > a:
                close = self.fine and s.knots[self.fine[0]] <= a < s.knots[self.fine[1]]
                nv = max(1, int(round((b - a) / (self.fine[2] if close else self.step))))
                vs += list(np.linspace(a, b, nv + 1)[1:])
        grid = np.array([(u, v) for v in vs for u in us])
        # Grid points close to a traced line would only make slivers: drop them.
        marks = [resample(np.vstack([p, p[:1]]) if c else p, max(8, int(np.linalg.norm(np.diff(p, axis=0), axis=1).sum() / (self.step * 0.3)))) for p, c in self.lines]
        rim = (np.abs(grid[:, 0]) < 1e-9) | (np.abs(grid[:, 0] - s.length) < 1e-9) | (np.abs(grid[:, 1] - v0) < 1e-9) | (np.abs(grid[:, 1] - v1) < 1e-9)
        hard = np.zeros(len(grid), bool)
        for c in s.creases:
            hard |= np.abs(grid[:, 1] - s.knots[c]) < 1e-9
        if marks:
            d, _ = cKDTree(np.concatenate(marks)).query(grid)
            tight = self.fine and self.fine[2] * 0.6
            near = np.where((grid[:, 1] >= s.knots[self.fine[0]]) & (grid[:, 1] <= s.knots[self.fine[1]]), tight, self.step * 0.42) if self.fine else self.step * 0.42
            grid, hard, rim = grid[(d > near) | rim], None, None
        verts, edges = [tuple(p) for p in grid], []
        for uv, closed in self.lines:
            uv = np.clip(uv, (0, v0), (s.length, v1))
            k = len(verts)
            verts += [tuple(p) for p in uv]
            edges += [(k + i, k + (i + 1) % len(uv)) for i in range(len(uv) if closed else len(uv) - 1)]
        for c in list(s.creases) + ["lo", "hi"]:
            v = v0 if c == "lo" else v1 if c == "hi" else s.knots[c]
            if v0 <= v <= v1:
                k = len(verts)
                verts += [(0.0, v), (s.length, v)]
                edges.append((k, k + 1))
        for u in (0.0, s.length):
            k = len(verts)
            verts += [(u, v0), (u, v1)]
            edges.append((k, k + 1))
        flat = np.array(verts, float)
        if self.squeeze:
            run = np.linspace(0, s.length, 4001)
            flat[:, 0] = np.interp(flat[:, 0], run, self.squeeze(run))
        out = delaunay_2d_cdt([Vector(p) for p in flat], edges, [], 0, 1e-5, False)
        uv = np.array([tuple(p) for p in out[0]])
        if self.squeeze:
            uv[:, 0] = np.interp(uv[:, 0], self.squeeze(run), run)
        tri = np.array(out[2], int)
        mid = uv[tri].mean(1)
        e1, e2 = uv[tri[:, 1]] - uv[tri[:, 0]], uv[tri[:, 2]] - uv[tri[:, 0]]
        area = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
        ok = (np.abs(area) > 1e-9) & (mid[:, 1] > v0) & (mid[:, 1] < v1)
        tri, mid = tri[ok], mid[ok]
        mats = np.full(len(tri), base, dtype=object)
        owns = np.full(len(tri), owner, dtype=object)
        depth, wall = np.zeros(len(tri)), np.full(len(tri), None, dtype=object)
        for poly, mat, inset, side in self.mats:
            hit = inside(mid, poly)
            mats[hit], depth[hit], wall[hit] = mat, inset, side or mat
        for poly, own in self.owns:
            owns[inside(mid, poly)] = own
        P = np.zeros((len(tri), 3, 3))
        N = np.zeros((len(tri), 3, 3))
        for k in range(3):
            P[:, k], N[:, k] = s.at(uv[tri[:, k]], lean=mid[:, 1])
        face = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        bad = np.einsum("ij,ij->i", face, N.sum(1)) < 0
        P[bad], N[bad], tri[bad] = P[bad][:, ::-1], N[bad][:, ::-1], tri[bad][:, ::-1]
        self.uv, self.tri, self.P, self.N, self.mat, self.own, self.depth = uv, tri, P, N, mats, owns, depth
        Q = P - N * depth[:, None, None]
        mesh = Mesh()
        keep = ~np.isin(mats.astype(str), drop)
        mesh.add(Q[keep], N[keep], mats[keep].astype(str), owns[keep].astype(str))
        self.walls(mesh, wall, drop)
        return mesh

    def walls(self, mesh, wall, drop):
        """Close the steps where a recessed region meets its surroundings."""
        edges = {}
        for t, (a, b, c) in enumerate(self.tri):
            for k, (p, q) in enumerate(((a, b), (b, c), (c, a))):
                edges.setdefault((min(p, q), max(p, q)), []).append((t, k))
        quads, mats, owns = [], [], []
        for (one, other), pair in edges.items():
            if len(pair) == 1 and self.depth[pair[0][0]] > 0 and not self.seam(one, other):
                self.rim(pair[0], wall, quads, mats, owns)  # it ends at the edge of the skin
            if len(pair) != 2:
                continue
            (t0, k0), (t1, _) = pair
            if self.depth[t0] == self.depth[t1]:
                continue
            if self.depth[t0] > self.depth[t1]:
                (t0, k0), (t1, _) = pair[1], pair[0]
            if str(self.mat[t0]) in drop and not self.depth[t1]:
                continue
            i, j = k0, (k0 + 1) % 3
            a, b = self.P[t0, i] - self.N[t0, i] * self.depth[t0], self.P[t0, j] - self.N[t0, j] * self.depth[t0]
            c, d = self.P[t0, j] - self.N[t0, j] * self.depth[t1], self.P[t0, i] - self.N[t0, i] * self.depth[t1]
            quads += [(b, a, d), (b, d, c)]
            mats += [str(wall[t1] or self.mat[t0])] * 2  # a raised region has no wall of its own
            owns += [str(self.own[t1])] * 2
        if quads:
            q = np.array(quads)
            n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            mesh.add(q, np.repeat(n[:, None], 3, 1), np.array(mats), np.array(owns))

    def seam(self, a, b):
        """Does the edge a-b lie on the middle plane, where the mirrored half goes on?"""
        u = self.uv[[a, b], 0]
        return u.max() < 1e-6 or u.min() > self.s.length - 1e-6

    def rim(self, spot, wall, quads, mats, owns):
        """The wall of a recess whose side is the edge of the skin itself."""
        t, i = spot
        j = (i + 1) % 3
        a, b = self.P[t, i], self.P[t, j]
        c, d = b - self.N[t, j] * self.depth[t], a - self.N[t, i] * self.depth[t]
        quads += [(a, b, c), (a, c, d)]
        mats += [str(wall[t] or self.mat[t])] * 2
        owns += [str(self.own[t])] * 2

    def shell(self, owner, thick, mat, keep=("glass",), where=None):
        """The inner skin and rim of a panel, so that a door is solid when open and a
        cabin has a lining; where(centres) can pick a part of the panel."""
        rows = (self.own == owner) & ~np.isin(self.mat.astype(str), keep)
        panel = np.sort(np.concatenate([self.tri[rows][:, k] for k in ([0, 1], [1, 2], [2, 0])]), axis=1)
        inner_edge, times = np.unique(panel, axis=0, return_counts=True)
        inside_ = {tuple(e) for e in inner_edge[times > 1].tolist()}  # a rim there would only show through the paint
        if where:
            rows &= where(self.P.mean(1))
        P, N, tri = self.P[rows], self.N[rows], self.tri[rows]
        inner = P - N * thick
        good = self.behind(inner, thick * 0.4)  # at a sharp curve the lining would come out through the skin
        out = Mesh().add(inner[good][:, ::-1], -N[good][:, ::-1], mat, owner)
        seen = {}
        for t, (a, b, c) in enumerate(tri):
            for k, (p, q) in enumerate(((a, b), (b, c), (c, a))):
                seen.setdefault((min(p, q), max(p, q)), []).append((t, k))
        quads = []
        for edge, hits in seen.items():
            if len(hits) == 1 and edge not in inside_ and not self.seam(*edge):
                t, i = hits[0]
                j = (i + 1) % 3
                a, b, c, d = P[t, i], P[t, j], P[t, j] - N[t, j] * thick, P[t, i] - N[t, i] * thick
                quads += [(b, a, d), (b, d, c)]
        if quads:
            q = np.array(quads)
            q = q[self.behind(q, -0.002)]
            n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            out.add(q, np.repeat(n[:, None], 3, 1), mat, owner)
        return out

    def behind(self, tris, least):
        """Which triangles lie at least this deep behind the skin (all three corners)."""
        if self.skin_tree is None:
            flat = [Vector(p) for p in self.P.reshape(-1, 3)]
            self.skin_tree = BVHTree.FromPolygons(flat, [(3 * k, 3 * k + 1, 3 * k + 2) for k in range(len(self.P))])
        ok = np.ones(len(tris), bool)
        for t, tri in enumerate(tris):
            for p in tri:
                spot, normal, _, _ = self.skin_tree.find_nearest(Vector(p))
                if (Vector(p) - spot).dot(normal) > -least:
                    ok[t] = False
                    break
        return ok

    def patch(self, view, x0, y0, x1, y1, lift=0.002, mat="decal", own="body", uvbox=(0, 0, 1, 1), nx=6, ny=2, **kw):
        """A small picture laid on the surface; the box is in view pixels, uvbox in the atlas."""
        gx, gy = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(y0, y1, ny + 1))
        key = (id(view), kw.get("vmin", -1.0), kw.get("vmax", 1e9), kw.get("floor", 0.12), -1e9, 1e9)
        if key not in self.finders:
            self.finders[key] = self.s.finder(view, key[3], key[1], key[2])
        seen = view.plane(np.stack([gx.ravel(), gy.ravel()], 1))
        other = np.zeros(len(seen), bool) if view.axis == "side" else seen[:, 0] < 0  # the other half is a mirror image
        seen[other, 0] *= -1
        P, N = self.s.at(self.finders[key](seen))
        P[other, 0] *= -1
        N[other, 0] *= -1
        P = P + N * lift
        tu = uvbox[0] + (uvbox[2] - uvbox[0]) * (gx.ravel() - x0) / (x1 - x0)
        tv = uvbox[1] + (uvbox[3] - uvbox[1]) * (gy.ravel() - y0) / (y1 - y0)
        T = np.stack([tu, tv], 1)
        faces = np.array([t for a, b, c, d in grid_faces(ny + 1, nx + 1) for t in ((a, b, c), (a, c, d))])
        pos, nor, tex = P[faces], N[faces], T[faces]
        face = np.cross(pos[:, 1] - pos[:, 0], pos[:, 2] - pos[:, 0])
        bad = np.einsum("ij,ij->i", face, nor.sum(1)) < 0
        pos[bad], nor[bad], tex[bad] = pos[bad][:, ::-1], nor[bad][:, ::-1], tex[bad][:, ::-1]
        return Mesh().add(pos, nor, mat, own, tex)
