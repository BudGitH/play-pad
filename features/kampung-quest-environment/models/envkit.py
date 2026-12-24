"""Kampung Quest environment kit: small modelling helpers on top of Blender (bpy / bmesh).

A `Model` is one game asset, in metres, Z up, its front facing -Y, its origin at the centre of its foot.
Every part names a game material and a colour: "metal:c9ccd0", "plaster:@wall=f4ead6" (@name = the game may
recolour it), "art:route_map" (a card whose 0..1 UVs map to a slot of the game's art atlas).
`finish()` turns the parts into triangles with area-weighted normals, bakes ambient occlusion per corner by ray
casting, and drops faces nothing can see. `pack.py` writes the result for the game.
Run with a Blender that has Python, or `pip install bpy` (built with bpy 5.x)."""
import math
from contextlib import contextmanager

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

TAU = math.pi * 2


def _rays(n):
    """n directions over a hemisphere (cosine weighted, golden spiral), as an (n, 3) array round +Z."""
    k = np.arange(n) + 0.5
    r = np.sqrt(k / n)
    a = k * math.pi * (3 - math.sqrt(5))
    return np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - k / n)], 1)


RAYS = _rays(36)
GRID = [(1 - r, r * (k * 0.618034 % 1)) for k, r in ((k, math.sqrt((k * 0.754878) % 1)) for k in range(1, 41))]  # points spread over a triangle


def arc(cx, cy, r, a0, a1, n):
    """n + 1 points on an arc (degrees)."""
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def rrect(x0, y0, x1, y1, r, n=3):
    """A rounded rectangle outline, anticlockwise."""
    p = []
    for cx, cy, a in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
        p += arc(cx, cy, r, a, a + 90, n)
    return p


def arch_outline(x0, x1, z0, spring, kind="round", n=8, rise=None):
    """A door-shaped outline (anticlockwise): round, pointed or horseshoe head over a straight-sided opening."""
    cx, w = (x0 + x1) / 2, (x1 - x0) / 2
    p = [(x0, z0), (x1, z0)]
    if kind == "round":
        head = [(cx + w * math.cos(t), spring + (rise or w) * math.sin(t)) for t in np.linspace(0, math.pi, n * 2 + 1)]
    elif kind == "pointed":
        h = rise or w * 1.35
        r = (w * w + h * h) / (2 * w)
        a = math.asin(h / r)
        right = [(x1 - r + r * math.cos(t), spring + r * math.sin(t)) for t in np.linspace(0, a, n + 1)]
        head = right + [(2 * cx - x, z) for x, z in reversed(right[:-1])]
    else:
        r = w * 1.12
        a = math.asin((r * r - w * w) ** 0.5 / r)
        head = [(cx + r * math.cos(t), spring + r * math.sin(a) + r * math.sin(t))
                for t in np.linspace(-a, math.pi + a, n * 2 + 3)]
    return p + head


class Model:
    """One asset under construction."""

    def __init__(self, name, ground=True, ao=1.0, ao_gain=0.75, smooth=38, cull=True, wall=False):
        self.name, self.ground, self.ao, self.gain, self.smooth = name, ground, ao, ao_gain, smooth
        self.wall = wall  # stands against a wall: whatever faces that wall (+Y) is never seen
        self.cull = cull
        self.parts = []
        self.m = Matrix.Identity(4)
        self._fine = False
        self._smooth = None
        self.anchors = {}
        self.uses = []

    # ------------------------------------------------------------------ placement
    @contextmanager
    def at(self, x=0, y=0, z=0, rz=0, rx=0, ry=0, s=1, sx=1, sy=1, sz=1):
        """Everything made inside is moved, turned (degrees) and scaled."""
        old = self.m
        r = Matrix.Rotation(math.radians(rz), 4, "Z") @ Matrix.Rotation(math.radians(ry), 4, "Y") @ Matrix.Rotation(math.radians(rx), 4, "X")
        self.m = old @ Matrix.Translation((x, y, z)) @ r @ Matrix.Diagonal((s * sx, s * sy, s * sz, 1))
        yield self
        self.m = old

    @contextmanager
    def fine(self, on=True):
        """Small parts drawn only near the player on the medium and high tiers."""
        old, self._fine = self._fine, on
        yield self
        self._fine = old

    @contextmanager
    def shade(self, angle):
        """A different crease angle for the parts inside (0 = faceted)."""
        old, self._smooth = self._smooth, angle
        yield self
        self._smooth = old

    def mark(self, name, x, y, z):
        """A named point the game may read (a seat, a lamp, a door)."""
        self.anchors[name] = tuple(self.m @ Vector((x, y, z)))

    def use(self, name, x=0, y=0, z=0, rz=0, sx=1, sy=1, sz=1):
        """Repeat another asset inside this one: only its place is stored, so a window drawn forty times is packed once.
        Only turns round the upright axis are allowed (also for the enclosing `at`)."""
        with self.at(x, y, z, rz, sx=sx, sy=sy, sz=sz):
            m = self.m.copy()
        t, r, sc = m.decompose()
        if m.determinant() < 0:  # decompose() puts a mirror on all three axes: bring it back to x
            sc = Vector((-abs(sc.x), abs(sc.y), abs(sc.z)))
            r = (m.to_3x3() @ Matrix.Diagonal((1 / sc.x, 1 / sc.y, 1 / sc.z))).to_quaternion()
        self.uses.append((name, tuple(t), r.to_euler("XYZ").z, tuple(sc)))

    # ------------------------------------------------------------------ adding meshes
    def add(self, bm, mat, recalc=True, uv=None):
        """Take a bmesh into the model under a material; `uv` = a per-loop UV layer is present."""
        if recalc:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            if all(e.is_manifold for e in bm.edges) and bm.calc_volume(signed=True) < 0:  # Blender sometimes picks "in"
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.transform(self.m)
        if self.m.determinant() < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.normal_update()
        bm.verts.index_update()
        bm.verts.ensure_lookup_table()
        layer = bm.loops.layers.uv.active if uv else None
        self.parts.append(dict(
            mat=mat, fine=self._fine, smooth=self.smooth if self._smooth is None else self._smooth,
            v=np.array([v.co[:] for v in bm.verts], dtype=np.float64).reshape(-1, 3),
            f=np.array([[v.index for v in f.verts] for f in bm.faces], dtype=np.int64).reshape(-1, 3),
            uv=np.array([[l[layer].uv[:] for l in f.loops] for f in bm.faces]) if layer else None))
        bm.free()

    def _bevel(self, bm, b, seg):
        if b > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)

    def box(self, mat, x0, y0, z0, x1, y1, z1, b=0.0, seg=1):
        """A box by its corners, optionally bevelled."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.transform(bm, verts=bm.verts, matrix=Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
                            @ Matrix.Diagonal((abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), 1)))
        self._bevel(bm, b, seg)
        self.add(bm, mat, recalc=False)

    def cbox(self, mat, cx, cy, cz, sx, sy, sz, b=0.0, seg=1, rz=0, rx=0, ry=0):
        """A box by its centre and size, optionally turned."""
        with self.at(cx, cy, cz, rz, rx, ry):
            self.box(mat, -sx / 2, -sy / 2, -sz / 2, sx / 2, sy / 2, sz / 2, b, seg)

    def cyl(self, mat, cx, cy, z0, r, h, r2=None, seg=16, b=0.0, axis="z"):
        """A cylinder or cone from its foot centre, along z, x or y."""
        r2 = r if r2 is None else r2
        prof = [(0, 0), (r - b, 0), (r, b), (r2, h - b), (r2 - b, h), (0, h)] if b else [(0, 0), (r, 0), (r2, h), (0, h)]
        rot = dict(z={}, x=dict(ry=90), y=dict(rx=-90))[axis]
        with self.at(cx, cy, z0, **rot):
            self.lathe(mat, prof, seg)

    def lathe(self, mat, prof, seg=24, a0=0, a1=360, cx=0, cy=0, cz=0, inner=False):
        """Turn a profile [(radius, z), ...] round the z axis. The skin faces outward whichever way the profile runs (the
        game draws one side only); `inner` keeps the given order, for the inside of a pot."""
        ends = [(0, prof[0][1])] + list(prof) + [(0, prof[-1][1])]
        if not inner and sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ends, ends[1:] + ends[:1])) < 0:
            prof = list(prof)[::-1]
        bm = bmesh.new()
        full = abs(a1 - a0) >= 359.9
        n = seg if full else seg + 1
        rings = []
        for r, z in prof:
            if r < 1e-6:
                rings.append([bm.verts.new((cx, cy, cz + z))])
                continue
            rings.append([bm.verts.new((cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / seg)),
                                        cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / seg)), cz + z)) for i in range(n)])
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % n
                if len(a) == 1 and len(b) == 1:
                    continue
                if len(a) == 1:
                    bm.faces.new((a[0], b[j], b[i]))
                elif len(b) == 1:
                    bm.faces.new((a[i], a[j], b[0]))
                else:
                    bm.faces.new((a[i], a[j], b[j], b[i]))
        self.add(bm, mat, recalc=False)

    def prism(self, mat, pts, d0, d1, plane="xz", b=0.0, seg=1, holes=(), caps=True):
        """Extrude a flat outline (anticlockwise) from d0 to d1 along the axis the plane leaves out."""
        put = dict(xz=lambda u, v, d: (u, d, v), xy=lambda u, v, d: (u, v, d), yz=lambda u, v, d: (d, u, v))[plane]
        area = lambda lp: sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(lp, lp[1:] + lp[:1]))  # noqa: E731
        loops = [list(pts) if area(list(pts)) > 0 else list(pts)[::-1]]
        loops += [list(h) if area(list(h)) < 0 else list(h)[::-1] for h in holes]
        bm = bmesh.new()
        lo = [[bm.verts.new(put(u, v, d0)) for u, v in lp] for lp in loops]
        hi = [[bm.verts.new(put(u, v, d1)) for u, v in lp] for lp in loops]
        for a, c in zip(lo, hi):
            for i in range(len(a)):
                j = (i + 1) % len(a)
                bm.faces.new((a[i], a[j], c[j], c[i]))
        if caps and not holes:
            bm.faces.new(lo[0][::-1])
            bm.faces.new(hi[0])
        elif caps:
            at = [(k, i) for k, lp in enumerate(loops) for i in range(len(lp))]
            for tri in tessellate_polygon([[Vector((u, v, 0)) for u, v in lp] for lp in loops]):
                q = [loops[at[t][0]][at[t][1]] for t in tri]
                if abs(area(q)) < 1e-12:
                    continue
                order = tri if area(q) > 0 else tri[::-1]
                bm.faces.new([hi[at[t][0]][at[t][1]] for t in order])
                bm.faces.new([lo[at[t][0]][at[t][1]] for t in order[::-1]])
        if (plane == "xz") == (d1 > d0):  # x cross z looks along -y: turn the skin right side out
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        if b and not holes:
            bm.normal_update()
            rim = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]
            bmesh.ops.bevel(bm, geom=rim, offset=b, segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
        self.add(bm, mat, recalc=False)

    def sweep(self, mat, path, r=0.02, seg=8, prof=None, closed=False, caps=True, up=(0, 0, 1)):
        """Sweep a round (r) or given profile [(side, up), ...] along 3D points."""
        prof = prof or [(r * math.cos(TAU * i / seg), r * math.sin(TAU * i / seg)) for i in range(seg)]
        p = [Vector(q) for q in path]
        n, bm, rings, up, last = len(p), bmesh.new(), [], Vector(up), None
        for i, q in enumerate(p):
            a = p[(i - 1) % n] if closed or i else q
            c = p[(i + 1) % n] if closed or i < n - 1 else q
            t0, t1 = (q - a), (c - q)
            t = ((t0.normalized() if t0.length else t1.normalized()) + (t1.normalized() if t1.length else t0.normalized())).normalized()
            side = t.cross(up)
            if last is not None and side.length < 0.25:  # near vertical: carry the last side along instead
                side = last - t * last.dot(t)
            side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
            last = side
            u = side.cross(t).normalized()
            k = 1.0
            if t0.length and t1.length:
                k = 1 / max(0.5, math.sqrt(max(0.05, (1 + t0.normalized().dot(t1.normalized())) / 2)))
            rings.append([bm.verts.new(q + side * (s * k) + u * (h * k)) for s, h in prof])
        m = len(prof)
        for i in range(n if closed else n - 1):
            a, c = rings[i], rings[(i + 1) % n]
            for j in range(m):
                bm.faces.new((a[j], a[(j + 1) % m], c[(j + 1) % m], c[j]))
        if caps and not closed:
            bm.faces.new(rings[0])
            bm.faces.new(list(reversed(rings[-1])))
        self.add(bm, mat)

    def loft(self, mat, rings, closed=True, caps=True, recalc=True):
        """A skin through cross-sections, each a list of 3D points of equal length."""
        bm = bmesh.new()
        rs = [[bm.verts.new(q) for q in r] for r in rings]
        m = len(rs[0])
        for a, c in zip(rs, rs[1:]):
            for j in range(m if closed else m - 1):
                k = (j + 1) % m
                bm.faces.new((a[j], a[k], c[k], c[j]))
        if caps and closed:
            bm.faces.new(rs[0])
            bm.faces.new(list(reversed(rs[-1])))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        self.add(bm, mat, recalc=recalc)

    def ball(self, mat, cx, cy, cz, r, seg=16, rings=10, sz=1.0):
        """A sphere, optionally squashed."""
        self.lathe(mat, [(r * math.sin(math.pi * i / rings), -r * sz * math.cos(math.pi * i / rings)) for i in range(rings + 1)], seg, cx=cx, cy=cy, cz=cz)

    def quad(self, mat, a, b, c, d, uv=((0, 0), (1, 0), (1, 1), (0, 1)), both=False):
        """One flat card (anticlockwise from the front, lower left first) with UVs."""
        for pts, uvs in [((a, b, c, d), uv)] + ([((b, a, d, c), uv)] if both else []):
            bm = bmesh.new()
            layer = bm.loops.layers.uv.new()
            f = bm.faces.new([bm.verts.new(p) for p in pts])
            for l, t in zip(f.loops, uvs):
                l[layer].uv = t
            self.add(bm, mat, recalc=False, uv=True)

    def tbox(self, mat, x0, y0, z0, x1, y1, z1, sx=1.0, sy=0.25, grain=None, skip="", turn=0.0):
        """A box whose faces carry a picture, `sx` metres long and `sy` metres high (cut, never repeated: a longer face
        stretches it). `grain`: the axis the picture's length follows (default: the box's longest). `skip`: faces left out
        ("-y" the front, "+z" the top ...). `turn` shifts the cut so that neighbours differ."""
        lo, hi = (x0, y0, z0), (x1, y1, z1)
        size = [hi[i] - lo[i] for i in range(3)]
        g = "xyz".index(grain) if grain else size.index(max(size))
        for ax in range(3):
            for s in (0, 1):
                if f"{'-+'[s]}{'xyz'[ax]}" in skip.split():
                    continue
                u, v = [i for i in range(3) if i != ax]
                if v == g:
                    u, v = v, u
                p = []
                for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    q = [0, 0, 0]
                    q[ax], q[u], q[v] = (hi if s else lo)[ax], (hi if a else lo)[u], (hi if b else lo)[v]
                    p.append(tuple(q))
                w, h = min(1, size[u] / sx), min(1, size[v] / sy)
                a0, b0 = (1 - w) * (turn % 1), (1 - h) * ((turn * 1.7 + ax * 0.31) % 1)
                uv = ((a0, b0), (a0 + w, b0), (a0 + w, b0 + h), (a0, b0 + h))
                n = (Vector(p[1]) - Vector(p[0])).cross(Vector(p[2]) - Vector(p[0]))
                if (n[ax] > 0) != bool(s):
                    p, uv = p[::-1], uv[::-1]
                self.quad(mat, *p, uv=uv)

    def card(self, mat, cx, y, cz, w, h, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
        """An upright card facing -Y (the front)."""
        self.quad(mat, (cx - w / 2, y, cz - h / 2), (cx + w / 2, y, cz - h / 2), (cx + w / 2, y, cz + h / 2), (cx - w / 2, y, cz + h / 2), uv)

    def rail(self, mat, path, h=1.05, r=0.025, post=1.5, bars=0, bar_r=0.008, mids=()):
        """A handrail along ground points: top tube, posts, optional thin upright bars or mid tubes."""
        self.sweep(mat, [(x, y, z + h) for x, y, z in path], r, 8)
        for k in mids:
            self.sweep(mat, [(x, y, z + k) for x, y, z in path], r * 0.6, 6)
        for a, c in zip(path, path[1:]):
            a, c = Vector(a), Vector(c)
            n = max(1, round((c - a).length / post))
            for i in range(n + 1):
                q = a.lerp(c, i / n)
                self.cyl(mat, q.x, q.y, q.z, r * 0.9, h, seg=8)
            if bars:
                k = int((c - a).length / bars)
                for i in range(1, k):
                    q = a.lerp(c, i / k)
                    self.cyl(mat, q.x, q.y, q.z + 0.08, bar_r, h - 0.08, seg=4)

    # ------------------------------------------------------------------ finishing
    def tris(self):
        return sum(len(p["f"]) for p in self.parts)

    def _corner_normals(self, p):
        """Area-weighted normals per corner, split where faces meet at more than the crease angle."""
        v, f = p["v"], p["f"]
        e1, e2 = v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]
        cr = np.cross(e1, e2)
        area = np.linalg.norm(cr, axis=1)
        fn = cr / np.maximum(area, 1e-12)[:, None]
        near = {}
        key = np.round(v * 20000).astype(np.int64)
        ids = {}
        vid = np.array([ids.setdefault(tuple(k), len(ids)) for k in key])
        for i, t in enumerate(f):
            for q in t:
                near.setdefault(vid[q], []).append(i)
        lim = math.cos(math.radians(p["smooth"]))
        out = np.zeros((len(f), 3, 3))
        for i, t in enumerate(f):
            for c, q in enumerate(t):
                js = near[vid[q]]
                d = fn[js] @ fn[i]
                ok = d >= lim
                n = (fn[js] * area[js][:, None] * ok[:, None]).sum(0)
                ln = np.linalg.norm(n)
                out[i, c] = n / ln if ln > 1e-12 else fn[i]
        return fn, area, out

    def finish(self):
        """Bake occlusion, drop hidden faces and return the triangle soup per material."""
        allv, allf, off = [], [], 0
        for p in self.parts:
            allv.append(p["v"])
            allf.append(p["f"] + off)
            off += len(p["v"])
        V, F = np.concatenate(allv), np.concatenate(allf)
        if self.ground:
            lo, hi = V.min(0) - 30, V.max(0) + 30
            z = min(0.0, V[:, 2].min()) - 0.002
            V = np.concatenate([V, [[lo[0], lo[1], z], [hi[0], lo[1], z], [hi[0], hi[1], z], [lo[0], hi[1], z]]])
            F = np.concatenate([F, [[off, off + 1, off + 2], [off, off + 2, off + 3]]])
        tree = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in F], all_triangles=True)
        out = []
        for p in self.parts:
            out.append(self._bake(p, tree))
        self.soup = [o for o in out if len(o["pos"])]
        for o in self.soup:
            self._even(o)
        return self

    @staticmethod
    def _even(o):
        """One occlusion value per corner point and normal: smoother shading, and corners the packer can share."""
        key = np.round(np.concatenate([o["pos"].reshape(-1, 3) * 2000, o["nor"].reshape(-1, 3) * 60], 1)).astype(np.int64)
        _, idx = np.unique(key, axis=0, return_inverse=True)
        idx = idx.reshape(-1)
        ao = o["ao"].reshape(-1)
        o["ao"] = (np.bincount(idx, ao) / np.bincount(idx))[idx].reshape(-1, 3)

    def flat(self):
        """The soup with every used asset drawn in place (for previews)."""
        out = list(self.soup)
        for name, t, r, sc in self.uses:
            m = Matrix.Translation(t) @ Matrix.Rotation(r, 4, "Z") @ Matrix.Diagonal((*sc, 1))
            a, n = np.array(m), np.array(m.inverted().transposed())[:3, :3]
            for o in REGISTRY[name]().flat():
                q = dict(o)
                q["pos"] = o["pos"] @ a[:3, :3].T + a[:3, 3]
                q["nor"] = o["nor"] @ n.T
                q["nor"] = q["nor"] / np.maximum(np.linalg.norm(q["nor"], axis=-1, keepdims=True), 1e-9)
                if sc[0] < 0:
                    q["pos"], q["nor"], q["ao"] = q["pos"][:, ::-1], q["nor"][:, ::-1], q["ao"][:, ::-1]
                    q["uv"] = q["uv"][:, ::-1] if q["uv"] is not None else None
                out.append(q)
        return out

    @staticmethod
    def _look(tree, q, dirs, reach):
        """Openness at a point (0 .. 1) and whether it sits inside or flush under another part."""
        o, s, hits = Vector(q), 0.0, 0
        for d in dirs:
            h = tree.ray_cast(o, Vector(d), 60.0)
            if h[0] is not None:
                hits += h[3] < 0.6 or np.dot(h[1], d) > 0
                if h[3] < reach:
                    s += 1 - h[3] / reach
        return 1 - s / len(dirs), hits == len(dirs)

    def _bake(self, p, tree):
        fn, area, nor = self._corner_normals(p)
        tri = p["v"][p["f"]]
        mid = tri.mean(1)
        reach = self.ao
        n = len(tri)
        vis = np.ones((n, 4))
        keep = area > 1e-9
        for i in range(n):
            if not keep[i]:
                continue
            z = Vector(fn[i])
            x = z.orthogonal().normalized()
            y = z.cross(x)
            dirs = RAYS @ np.array([x[:], y[:], z[:]])
            inside = []
            for c in range(4):
                q = mid[i] if c == 3 else tri[i, c] + (mid[i] - tri[i, c]) * min(0.3, 0.12 / max(1e-6, np.linalg.norm(mid[i] - tri[i, c])))
                vis[i, c], buried = self._look(tree, q + fn[i] * 0.0015, dirs, reach)
                inside.append(buried)
            if all(inside) and area[i] > 0.02:  # a big face may still show between the parts that cover its corners
                for u, w in GRID:
                    v, buried = self._look(tree, tri[i, 0] * (1 - u - w) + tri[i, 1] * u + tri[i, 2] * w + fn[i] * 0.0015, dirs, reach)
                    if not buried:
                        inside.append(False)
                        vis[i, 3] = v
                        break
            if self.cull and all(inside):
                keep[i] = False
            elif any(inside[:3]):  # a corner buried in another part must not blacken the open face
                seen = [vis[i, c] for c in range(4) if not inside[c]] or [vis[i, 3]]
                for c in range(3):
                    if inside[c]:
                        vis[i, c] = sum(seen) / len(seen) * 0.85
            if self.wall and fn[i][1] > 0.6:
                keep[i] = False
                continue
            if self.ground and fn[i][2] < -0.99 and tri[i][:, 2].max() < 0.004:
                keep[i] = False
        shade = 1 - (1 - vis[:, :3]) * self.gain
        return dict(mat=p["mat"], fine=p["fine"], pos=tri[keep], nor=nor[keep], ao=shade[keep], uv=p["uv"][keep] if p["uv"] is not None else None)


REGISTRY = {}


def model(name, **kw):
    """Decorator: register a builder `fn(m)` as the asset `name`."""
    def wrap(fn):
        done = []

        def build():
            if not done:
                m = Model(name, **kw)
                fn(m)
                done.append(m.finish())
            return done[0]
        REGISTRY[name] = build
        return fn
    return wrap
