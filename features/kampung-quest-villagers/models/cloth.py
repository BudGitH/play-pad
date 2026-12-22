"""Small cloth and volume toolbox for the villager kit (numpy + Blender's BVH and modifiers).

Game axes throughout: x = the figure's left, y up, z forward (metres, T-pose). A cloth is a Mesh with
positions, one weight per bone, and triangles. The cutting recipe (clip, inflate, smooth, extrude, hem) is
the one in js/figures/dani-cloth.js, so the clothes sit on a villager the way they sit on Iqbal / Dani.
"""
import bpy, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

NB = 15


def ramp(v, a, b):
    t = np.clip((np.asarray(v, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Mesh:
    def __init__(self, v, t, w=None):
        self.v = np.asarray(v, float).reshape(-1, 3)
        self.t = np.asarray(t, int).reshape(-1, 3)
        self.w = np.zeros((len(self.v), NB)) if w is None else np.asarray(w, float)

    def copy(self):
        return Mesh(self.v.copy(), self.t.copy(), self.w.copy())

    def normals(self):
        a, b, c = (self.v[self.t[:, i]] for i in range(3))
        f = np.cross(b - a, c - a)
        n = np.zeros_like(self.v)
        for i in range(3):
            np.add.at(n, self.t[:, i], f)
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

    def bvh(self):
        return BVHTree.FromPolygons([Vector(p) for p in self.v], [tuple(map(int, f)) for f in self.t])


def join(*ms):
    v, t, w, n = [], [], [], 0
    for m in ms:
        v.append(m.v); t.append(m.t + n); w.append(m.w); n += len(m.v)
    return Mesh(np.concatenate(v), np.concatenate(t), np.concatenate(w))


def weld(m, tol=1e-4):
    _, first, inv = np.unique(np.round(m.v / tol).astype(int), axis=0, return_index=True, return_inverse=True)
    t = inv.ravel()[m.t]
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 2] != t[:, 0])]
    return Mesh(m.v[first], t, m.w[first])


def drop_loose(m):
    used = np.unique(m.t)
    at = -np.ones(len(m.v), int); at[used] = np.arange(len(used))
    return Mesh(m.v[used], at[m.t], m.w[used])


def clip(m, field):
    """The part where field(points) >= 0, cut straight through the triangles."""
    d = field(m.v); V = list(m.v); W = list(m.w); cut = {}; out = []

    def mid(a, b):
        k = (a, b) if a < b else (b, a)
        if k not in cut:
            f = d[k[0]] / (d[k[0]] - d[k[1]])
            cut[k] = len(V)
            V.append(m.v[k[0]] * (1 - f) + m.v[k[1]] * f); W.append(m.w[k[0]] * (1 - f) + m.w[k[1]] * f)
        return cut[k]
    for tri in m.t:
        poly = []
        for e in range(3):
            a, b = int(tri[e]), int(tri[(e + 1) % 3])
            if d[a] >= 0:
                poly.append(a)
            if (d[a] >= 0) != (d[b] >= 0):
                poly.append(mid(a, b))
        out += [(poly[0], poly[i - 1], poly[i]) for i in range(2, len(poly))]
    return weld(drop_loose(Mesh(V, out, W)), 1e-6)


def inflate(m, by):
    k = by(m.v) if callable(by) else by
    m.v = m.v + m.normals() * np.asarray(k, float).reshape(-1, 1)
    return m


def loops(m):
    e = set(); nx = {}
    for a, b, c in m.t:
        e.update(((a, b), (b, c), (c, a)))
    for a, b in e:
        if (b, a) not in e:
            nx[a] = b
    out = []
    while nx:
        s = next(iter(nx)); r = []; a = s
        while a in nx:
            r.append(a); a = nx.pop(a)
        if len(r) > 4:
            out.append(r)
    return out


def loops_where(m, test):
    return [r for r in loops(m) if test(m.v[r].mean(0))]


def smooth(m, rounds, keep_rim=True, k=0.5):
    e = np.unique(np.sort(np.concatenate([m.t[:, [0, 1]], m.t[:, [1, 2]], m.t[:, [2, 0]]]), 1), axis=0)
    deg = np.bincount(e.ravel(), minlength=len(m.v))[:, None]
    fixed = np.zeros(len(m.v), bool)
    if keep_rim:
        for r in loops(m):
            fixed[r] = True
    for _ in range(rounds):
        s = np.zeros_like(m.v)
        np.add.at(s, e[:, 0], m.v[e[:, 1]]); np.add.at(s, e[:, 1], m.v[e[:, 0]])
        q = m.v * (1 - k) + k * s / np.maximum(deg, 1)
        m.v = np.where(fixed[:, None], m.v, q)
    return m


def extrude(m, ring, steps, make):
    """New rings grown from a rim: make(points of the first ring, step) -> positions (, weights)."""
    base, bw = m.v[ring].copy(), m.w[ring].copy(); prev = list(ring); n = len(ring)
    for s in steps:
        r = make(base, s); p, w = r if isinstance(r, tuple) else (r, bw)
        now = list(range(len(m.v), len(m.v) + n))
        m.v = np.concatenate([m.v, p]); m.w = np.concatenate([m.w, w]); t = []
        for i in range(n):
            j = (i + 1) % n
            t += [(prev[j], prev[i], now[i]), (prev[j], now[i], now[j])]
        m.t = np.concatenate([m.t, np.array(t)]); prev = now
    return prev


def hem(m, ring, depth):
    n = m.normals()[ring]
    return extrude(m, ring, [depth], lambda p, k: p - n * k)


def tube(path, radius, sides=6, closed=False, weights=None, flat=1.0, up=(0, 1, 0)):
    """A tube along a path; `flat` squashes it along the second section axis."""
    P = np.asarray(path, float); n = len(P)
    R = np.broadcast_to(np.asarray(radius, float), (n,))
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    U = np.broadcast_to(np.asarray(up, float), (n, 3)) if np.ndim(up) == 1 else np.asarray(up, float)
    A = np.cross(T, U); A /= np.maximum(np.linalg.norm(A, axis=1, keepdims=True), 1e-9)
    B = np.cross(A, T)
    V, F = [], []
    for i in range(n):
        for k in range(sides):
            a = 2 * math.pi * k / sides
            V.append(P[i] + R[i] * (A[i] * math.cos(a) + B[i] * math.sin(a) * flat))
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(sides):
            l = (k + 1) % sides
            a, b, c, d = i * sides + k, i * sides + l, j * sides + l, j * sides + k
            F += [(a, b, c), (a, c, d)]
    if not closed:
        for i, flip in ((0, True), (n - 1, False)):
            V.append(P[i] + T[i] * (-1 if flip else 1) * R[i] * 0.5); c = len(V) - 1
            for k in range(sides):
                a, b = i * sides + k, i * sides + (k + 1) % sides
                F.append((c, b, a) if flip else (c, a, b))
    m = Mesh(V, F)
    return outward(m, closed)


def outward(m, closed=False):
    a, b, c = (m.v[m.t[:, i]] for i in range(3))
    if closed or True:
        vol = np.einsum("ij,ij->i", a, np.cross(b, c)).sum()
        if vol < 0:
            m.t = m.t[:, ::-1]
    return m


def grid(P, wrap=True, flip=False):
    """Triangles over an (r, c, 3) array of points; `wrap` closes the columns."""
    r, c = P.shape[:2]; F = []
    for i in range(r - 1):
        for k in range(c if wrap else c - 1):
            l = (k + 1) % c
            a, b, d, e = i * c + k, i * c + l, (i + 1) * c + l, (i + 1) * c + k
            F += [(a, b, d), (a, d, e)]
    F = np.array(F)
    return Mesh(P.reshape(-1, 3), F[:, ::-1] if flip else F)


def ellipsoid(c, r, seg=8, rows=6, rot=None):
    P = np.zeros((rows + 1, seg, 3))
    for i in range(rows + 1):
        t = math.pi * i / rows
        for k in range(seg):
            a = 2 * math.pi * k / seg
            P[i, k] = (math.sin(t) * math.cos(a) * r[0], math.cos(t) * r[1], math.sin(t) * math.sin(a) * r[2])
    if rot is not None:
        P = P @ np.asarray(rot).T
    m = weld(grid(P + np.asarray(c, float)), 1e-6)
    return outward(Mesh(m.v - c, m.t)) if False else _fix(m, c)


def _fix(m, c):
    a, b, d = (m.v[m.t[:, i]] - c for i in range(3))
    if np.einsum("ij,ij->i", a, np.cross(b, d)).sum() < 0:
        m.t = m.t[:, ::-1]
    return m


# ---------------------------------------------------------------- Blender: remesh and decimate
def to_object(m, name="tmp"):
    me = bpy.data.meshes.new(name)
    v = np.stack([m.v[:, 0], -m.v[:, 2], m.v[:, 1]], 1)
    me.from_pydata([tuple(map(float, p)) for p in v], [], [tuple(map(int, f)) for f in m.t])
    me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return o


def from_object(o):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles()
    v = np.array([p.co[:] for p in me.vertices]); t = np.array([l.vertices[:] for l in me.loop_triangles])
    e.to_mesh_clear()
    return Mesh(np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1), t)


def sculpt(m, voxel, rounds, tris, inside=None, keep=None, k=0.5):
    """Melt overlapping shapes into one skin (voxel remesh), smooth, cut what is inside the head, decimate."""
    o = to_object(m); md = o.modifiers.new("r", "REMESH"); md.mode = "VOXEL"; md.voxel_size = voxel
    q = from_object(o); bpy.data.objects.remove(o)
    smooth(q, rounds, k=k)
    if inside is not None:
        bad = inside(q.v); q = drop_loose(Mesh(q.v, q.t[~bad[q.t].all(1)]))
    if keep is not None:
        q = clip(q, keep)
    if len(q.t) > tris:
        o = to_object(q); md = o.modifiers.new("d", "DECIMATE"); md.ratio = tris / len(q.t)
        q = from_object(o); bpy.data.objects.remove(o)
    return drop_loose(q)
