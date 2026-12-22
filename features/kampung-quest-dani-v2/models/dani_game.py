"""Dani v2, light game mesh (stage 1 of the in-game pilot).

Reads the approved pass 11 model (collection DANI in the opened .blend) as the high mesh and
builds a ring-loop quad mesh on it: every ring is placed by casting rays at the high surface, so
the loops stay clean for bending. Then unwraps (own face island), paints and bakes the atlas,
measures the joints and exports. Blender axes: z up, faces -y, left is +x.
Game axes: (x, z, -y) = left, up, forward.

  blender -b scene.blend --python dani_game.py        (scene.blend = pass 11, env DG_OUT = output folder)
"""
import bpy, bmesh, json, math, os, re
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

OUT = os.environ.get("DG_OUT") or os.environ.get("BW_OUT") or "."
FIX = float(os.environ.get("DG_FIX", "0.5"))      # share of the pass 11 -> reference arm correction
ATLAS = 1024
LAYOUT = os.environ.get("DG_LAYOUT", "dani_layout.glb")    # an earlier dani_game.glb: keep its atlas layout
X_WRIST, Z_SHIRT, Z_HEM, TRIM = 0.345, 0.48439, 0.27182, 0.0075

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

# ------------------------------------------------------------------ the high mesh
def mouth_recess(x, z):
    """Same shape dani_model.py carved into the face (0 at the lip line .. 1 inside)."""
    t = np.clip(x / 0.104, -1, 1); zt = 0.953 + 0.015 * t * t
    q = (zt - z) / np.maximum(0.024 * (1 - t * t) ** 0.8, 1e-5)
    return smoothstep(0, 0.6, np.clip(4 * q * (1 - q), 0, 1) * np.sqrt(1 - t * t))

class High:
    def __init__(self):
        dg = bpy.context.evaluated_depsgraph_get(); self.geo = {}
        for o in bpy.data.collections["DANI"].objects:
            if o.type not in ("MESH", "CURVE"):
                continue
            e = o.evaluated_get(dg); m = e.to_mesh(); M = np.array(e.matrix_world)
            V = np.array([v.co[:] for v in m.vertices]) @ M[:3, :3].T + M[:3, 3]
            F = [tuple(p.vertices) for p in m.polygons]
            self.geo[o.name] = (V, F); e.to_mesh_clear()
        V, F = self.geo["dani_body"]; V = V.copy()
        s = (V[:, 1] < -0.12) & (np.abs(V[:, 0]) < 0.104) & (V[:, 2] > 0.92) & (V[:, 2] < 0.975)
        V[s, 1] -= 0.016 * mouth_recess(V[s, 0], V[s, 2])           # the mouth is painted: fill it
        self.geo["dani_body"] = (V, F)
        self.skin = self.tree("dani_body")
        self.cloth = self.tree("dani_body", "dani_singlet", "dani_shorts", "cuff_1", "cuff_-1")
        self.ear = {s: self.tree(f"ear_{s}", f"earrim_{s}") for s in (-1, 1)}
        self.nose = self.tree("nose", "nostril_1", "nostril_-1")
    def tree(self, *names):
        V, F = self.join(*names); return BVHTree.FromPolygons([Vector(v) for v in V], F)
    def join(self, *names):
        V, F, n = [], [], 0
        for k in names:
            v, f = self.geo[k]; V.append(v); F += [tuple(i + n for i in p) for p in f]; n += len(v)
        return np.concatenate(V), F

def cast(tree, o, d, dist=10.0):
    h = tree.ray_cast(Vector(o), Vector(d).normalized(), dist)
    return np.array(h[0]) if h[0] is not None else None

def ring(tree, c, e1, e2, angs, R, xmin=None):
    """Points of the surface round c in the plane (e1, e2), found from outside inwards."""
    c, e1, e2 = (np.array(v, float) for v in (c, e1, e2)); out = []
    for a in angs:
        d = e1 * math.cos(a) + e2 * math.sin(a); L = R / np.linalg.norm(d)
        if xmin is not None and d[0] * xmin < 0:                     # do not start inside the other leg
            L = min(L, (abs(c[0]) - 0.0015) / abs(d[0]))
        p = cast(tree, c + d * L, -d, L * np.linalg.norm(d))
        out.append(p if p is not None else c + d * L * 0.5)
    return np.array(out)

def fit_ring(tree, c, e1, e2, n, R, xmin=None):
    """Ring with evenly spread points on a flat section: centre and half sizes measured first."""
    c = np.array(c, float); e1 = np.array(e1, float); e2 = np.array(e2, float)
    for _ in range(2):
        p = ring(tree, c, e1, e2, [0, math.pi / 2, math.pi, 1.5 * math.pi], R, xmin)
        h1 = (p[0] - p[2]) @ e1 / 2; h2 = (p[1] - p[3]) @ e2 / 2
        c = c + e1 * ((p[0] + p[2]) @ e1 / 2 - c @ e1) + e2 * ((p[1] + p[3]) @ e2 / 2 - c @ e2)
    return ring(tree, c, e1 * h1 / max(h1, h2), e2 * h2 / max(h1, h2), np.arange(n) * 2 * math.pi / n, R, xmin), c

# ------------------------------------------------------------------ mesh under construction
class Mesh:
    def __init__(self):
        self.v = []; self.f = []; self.tag = []
    def add(self, P):
        n = len(self.v); self.v += [np.array(p, float) for p in P]; return list(range(n, n + len(P)))
    def face(self, idx, tag):
        self.f.append(tuple(idx)); self.tag.append(tag)
    def row(self, a, b, tag, skip=()):
        """Quads between two closed rings with matching indices."""
        n = len(a)
        for i in range(n):
            if i not in skip:
                self.face((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]), tag)
    def join(self, a, b, tag):
        """Quads between two closed rings of equal size whose start / direction may differ."""
        n = len(a); A = np.array([self.v[i] for i in a]); B = np.array([self.v[i] for i in b])
        A = A - A.mean(0); B = B - B.mean(0); best = None
        for q in (1, -1):
            for o in range(n):
                k = [(i * q + o) % n for i in range(n)]
                d = ((A - B[k]) ** 2).sum()
                if best is None or d < best[0]:
                    best = (d, k)
        b = [b[i] for i in best[1]]; self.row(a, b, tag); return b
    def zipper(self, a, b, pa, pb, tag):
        """Triangles / quads between rings of different size, by their angle lists (increasing)."""
        na, nb = len(a), len(b); i = j = 0
        while i < na or j < nb:
            ta = pa[(i + 1) % na] + (2 * math.pi if i + 1 >= na else 0)
            tb = pb[(j + 1) % nb] + (2 * math.pi if j + 1 >= nb else 0)
            if i < na and j < nb and abs(ta - tb) < 0.09:
                self.face((a[i], a[(i + 1) % na], b[(j + 1) % nb], b[j % nb]), tag); i += 1; j += 1
            elif j >= nb or (i < na and ta < tb):
                self.face((a[i], a[(i + 1) % na], b[j % nb]), tag); i += 1
            else:
                self.face((a[i % na], b[(j + 1) % nb], b[j]), tag); j += 1
    def cap(self, r, tag):
        """Close an even ring with a strip of quads."""
        n = len(r)
        for i in range(n // 2 - 1):
            q = [r[i], r[i + 1], r[n - 2 - i], r[n - 1 - i]]
            self.face(list(dict.fromkeys(q)), tag)

def rad(L):
    return [math.radians(a) for a in L]

# torso columns: 0 = left side (+x), 90 = back; three columns per side frame the arm hole
PHI = [0, 21] + [21 + 13.8 * k for k in range(1, 10)] + [159, 180, 201] + [201 + 13.8 * k for k in range(1, 10)] + [339]
# head columns measured from the front, denser over the face, one narrow column for the ear
HF = [0, 9, 18, 27, 36, 46, 57, 69, 80, 91, 99.5, 112, 127, 141, 154, 167, 180]
HPHI = [(-90 + a) for a in HF] + [(-90 - a) % 360 - 0 for a in HF[-2:0:-1]]

def build(H):
    m = Mesh(); info = {}
    # ---- torso
    phi = rad(PHI); n = len(phi); side = {1: (0, 23, 1), -1: (12, 11, 13)}
    rows = [(0.392, "shorts"), (0.420, "shorts"), (0.452, "shorts"), (Z_SHIRT, "shorts"), (0.520, "singlet"), (0.560, "singlet"),
            (0.602, "singlet"), (0.640, "singlet"), (0.670, "singlet"), (0.694, "singlet"), (0.722, "singlet"), (0.749, "singlet"),
            (0.776, "singlet"), (0.8025, "singlet"), (0.8095, "singlet"), (0.8165, "singlet"), (0.8240, "singlet"),
            (0.8320, "neck"), (0.8400, "neck"), (0.8480, "neck")]
    R = []
    for z, tag in rows:
        yc = -0.038 + 0.017 * float(smoothstep(0.80, 0.83, z))
        tree = H.cloth if z < 0.825 else H.skin
        R.append(m.add(ring(tree, (0, yc, z), (1, 0, 0), (0, 1, 0), phi, 0.30)))
    holes = {1: [], -1: []}
    for k in range(len(rows) - 1):
        arm = 9 <= k <= 12
        m.row(R[k], R[k + 1], rows[k + 1][1], skip=(23, 0, 11, 12) if arm else ())
    for s, (c, lo, hi) in side.items():
        lo_, hi_ = (23, 1) if s > 0 else (11, 13)
        holes[s] = [R[9][lo_], R[9][c], R[9][hi_]] + [R[k][hi_] for k in (10, 11, 12)] + [R[13][hi_], R[13][c], R[13][lo_]] + [R[k][lo_] for k in (12, 11, 10)]
    # ---- arms, hands
    a12 = np.arange(12) * math.pi / 6
    for s in (1, -1):
        prev = holes[s]
        for x in (0.143, 0.158, 0.176, 0.200, 0.224, 0.237, 0.250, 0.275, 0.305, 0.327, 0.338, 0.349):
            P, c = fit_ring(H.skin, (s * x, -0.037, 0.752 - 0.05 * max(0, x - 0.14)), (0, 1, 0), (0, 0, 1), 12, 0.075 if x < 0.16 else 0.06)
            r = m.add(P); prev = m.join(prev, r, "arm")
        hand(m, H, s, prev, info)
    # ---- legs
    for s in (1, -1):
        cols = [(18 + i) % 24 for i in range(13)] if s > 0 else [(18 - i) % 24 for i in range(13)]
        if "crotch" not in info:
            yf, yb = m.v[R[0][18]][1], m.v[R[0][6]][1]; cr = []
            for t in (0.25, 0.5, 0.75):
                y = yf + (yb - yf) * (1 - t); p = cast(H.cloth, (0, y, 0.30), (0, 0, 1))
                cr.append((0, y, p[2] if p is not None and 0.34 < p[2] < 0.40 else 0.374))
            info["crotch"] = m.add(cr)
        prev = [R[0][i] for i in cols] + info["crotch"]
        leg(m, H, s, prev)
    head(m, H, R[-1], phi)
    used = sorted({i for f in m.f for i in f}); new = {q: i for i, q in enumerate(used)}      # drop points left inside the holes
    m.v = [m.v[q] for q in used]; m.f = [tuple(new[i] for i in f) for f in m.f]
    return m, info

def foot_ring(H, c, e1, e2, angs, R, s):
    """Flat section with the leg's column angles, spread along the ellipse of the section."""
    c = np.array(c, float); e1 = np.array(e1, float); e2 = np.array(e2, float)
    for _ in range(2):
        p = ring(H.skin, c, e1, e2, [0, math.pi / 2, math.pi, 1.5 * math.pi], R, s)
        h1 = (p[0] - p[2]) @ e1 / 2; h2 = (p[1] - p[3]) @ e2 / 2
        c = c + e1 * ((p[0] + p[2]) @ e1 / 2 - c @ e1) + e2 * ((p[1] + p[3]) @ e2 / 2 - c @ e2)
    k = max(h1, h2)
    return ring(H.skin, c, e1 * h1 / k, e2 * h2 / k, angs, R, s), c

def leg(m, H, s, prev):
    ex, ey = (s, 0, 0), (0, 1, 0)
    def lvl(z, tree, c, Rm=0.13):
        return fit_ring(tree, (c[0], c[1], z), ex, ey, 16, Rm, xmin=s)
    c = np.array((s * 0.095, -0.03, 0))
    _, c = lvl(0.300, H.cloth, c); mid = c.copy()                     # one centre for all shorts rings: straight columns
    Q = np.array([m.v[i] for i in prev]); start = np.unwrap(np.arctan2(Q[:, 1] - c[1], s * (Q[:, 0] - c[0])))
    even = start[0] + (2 * math.pi) * np.arange(16) / 16
    for k, z in enumerate((0.352, 0.325, 0.300, 0.2790, 0.2705)):
        c = np.array((mid[0], mid[1], z)); w = min(1, 0.25 + k * 0.25)
        P = ring(H.cloth, c, ex, ey, start * (1 - w) + even * w, 0.13, xmin=s)
        r = m.add(P); m.row(prev, r, "shorts"); prev = r
    hem = P
    def lvl(z, tree, c, Rm=0.13):                                     # same column angles all the way down
        _, c = fit_ring(tree, (c[0], c[1], z), ex, ey, 16, Rm, xmin=s)
        return ring(tree, c, ex, ey, even, Rm, xmin=s), c
    # hem turned inwards and 14 mm up, then the leg comes down out of it: cloth covers the joint
    P, c = lvl(0.2660, H.skin, c)
    up = P.copy(); up[:, 2] = 0.2790; up[:, :2] = c[:2] + (up[:, :2] - c[:2]) * 1.03
    lip = P + (hem - P) * 0.45; lip[:, 2] = 0.2700
    r = m.add(up); prev = m.join(prev, r, "fold")
    for z in (0.262, 0.248, 0.234, 0.212, 0.185, 0.158, 0.132, 0.112):
        P, c = lvl(z, H.skin, c); r = m.add(P); prev = m.join(prev, r, "leg")
    # foot: ring planes fan round a point in front of the ankle, then march to the toes
    piv = np.array((c[0], -0.085, 0.112)); cx = c[0]
    for th in (0.12, 0.30, 0.45, 0.56, 0.67, 0.80, 0.98, 1.22):
        e = np.array((0, math.cos(th), -math.sin(th)))
        a = cast(H.skin, piv, e); b = cast(H.skin, piv + e * 0.35, -e)
        cc = (a + b) / 2; cc[0] = cx
        P, cc = foot_ring(H, cc, ex, e, even, 0.14, s); cx = cc[0]
        r = m.add(P); m.row(prev, r, "foot"); prev = r
    toes.even = even; toes(m, H, s, prev)

# toe columns as placed by add_toes() in dani_model.py: five equal spans, big toe on the inside
TOE_X0, TOE_SP = 0.0802, 0.0246
TOE_Q = [0] + [2 * i + d for i in range(5) for d in (0.45, 1.55, 2)]          # columns in half spans: two on every toe, one on every gap
TOE_C = np.array((0.143, -0.066))                                             # the columns fan out round this point (seen from above)

def toes(m, H, s, prev):
    """Front of the foot: a small grid read off the high surface along rays that fan out in plan, so
    the outer columns turn the corner of the foot and keep an even width. Two columns per toe give
    each toe a flat, rounded end; the bumps are shape on the foot and the loops stay simple."""
    def dirs(Q):
        out = []
        for q in Q:
            x = TOE_X0 + TOE_SP * 0.5 * q; x = min(max(x, 0.0800), 0.2050)
            p = cast(H.skin, (s * x, -0.4, 0.0275), (0, 1, 0)); d = np.array((abs(p[0]), p[1])) - TOE_C; out.append(d / np.linalg.norm(d))
        return out
    D = dirs(TOE_Q)
    def row(z):
        r = []
        for d in D:
            o = TOE_C + d * 0.25; p = cast(H.skin, (s * o[0], o[1], z), (-s * d[0], -d[1], 0)); r.append(np.hypot(abs(p[0]) - TOE_C[0], p[1] - TOE_C[1]))
        r = np.array(r)
        for _ in range(3 if z < 0.03 else 1):                         # pass 11's beads are uneven: smooth base, then one clean bump per toe
            r[1:-1] = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4
        return r
    bump = np.array([0 if q in (0, 10) else 0.4 if q in (0.45, 9.55) else -1.0 if q % 2 == 0 else 0.75 for q in TOE_Q])
    grid = []
    for z, a in ((0.040, 0.0005), (0.0285, 0.0016), (0.0165, 0.0026), (0.0060, 0.0018)):
        grid.append([np.array((s * (TOE_C[0] + d[0] * r), TOE_C[1] + d[1] * r, z)) for d, r in zip(D, row(z) + bump * a)])
    def edge(Q, z, back):
        """Plan points a little behind the front, where the top and the sole begin."""
        out = []
        for d in dirs(Q):
            o = TOE_C + d * 0.25; p = cast(H.skin, (s * o[0], o[1], z), (-s * d[0], -d[1], 0)); out.append(np.array((abs(p[0]), p[1])) - d * back)
        return out
    def loop_at(f, Q):
        """Closed ring that bends from the flat ring behind (f = 0) to the curve of the toes (f = 1)."""
        y0 = -0.056; T, B, E = [], [], []
        for q, a, b in zip(Q, edge(Q, 0.040, 0.012), edge(Q, 0.0165, 0.013)):
            o = np.array((TOE_X0 + TOE_SP * 0.5 * q, y0))
            for e, z, dz, L in ((a, 0.2, -1, T), (b, -0.1, 1, B)):
                w = o + (e - o) * f; L.append(cast(H.skin, (s * w[0], w[1], z), (0, 0, dz)))
        for k, d in ((0, 1), (-1, -1)):
            E.append(cast(H.skin, (s * (0.001 if k == 0 else 0.30), (T[k][1] + B[k][1]) / 2 + 0.004 * f, 0.022), (s * d, 0, 0)))
        par = [q * 0.28 for q in Q] + [2.97] + [3.14 + (10 - q) * 0.28 for q in Q[::-1]] + [6.11]
        T, B, E = m.add(T), m.add(B), m.add(E); return T, B, E, T + [E[1]] + B[::-1] + [E[0]], par
    def f(ids):
        Q = np.array([m.v[q] for q in ids]); lo, hi = Q.min(0), Q.max(0); c, h = (lo + hi) / 2, (hi - lo) / 2
        return np.arctan2(-(Q[:, 2] - c[2]) / h[2], s * (Q[:, 0] - c[0]) / h[0]) % (2 * math.pi)
    _, _, _, mid, _ = loop_at(0.42, range(11)); a, b = f(prev), f(mid); oa, ob = np.argsort(a), np.argsort(b)
    m.zipper([prev[q] for q in oa], [mid[q] for q in ob], list(a[oa]), list(b[ob]), "foot")
    _, _, _, nxt, pn = loop_at(0.74, range(11)); m.row(mid, nxt, "foot")
    T, B, E, loop, pl = loop_at(1.0, TOE_Q); m.zipper(nxt, loop, pn, pl, "foot"); rows = [m.add(g) for g in grid]
    g = [T] + rows + [B]
    for q, w in zip(g, g[1:]):
        for i in range(len(T) - 1):
            m.face((q[i], q[i + 1], w[i + 1], w[i]), "foot")
    for e, c in ((E[0], 0), (E[1], -1)):
        for q, w in zip(g, g[1:]):
            m.face((q[c], w[c], e), "foot")

def hand(m, H, s, prev, info):
    """Palm rings of 12, four 6-sided fingers sharing the webs, thumb from the side of the palm.
    The axes are those of hand_mesh() in dani_model.py; the points come from the high surface."""
    V = H.geo["dani_body"][0]; w = V[np.abs(V[:, 0] - s * X_WRIST) < 0.002]
    cy, cz = (w[:, 1].min() + w[:, 1].max()) / 2, (w[:, 2].min() + w[:, 2].max()) / 2
    W = lambda u, v, z: np.array((s * (X_WRIST + 0.002 + u), cy + v, cz + z))
    pitch = 0.0158; info.setdefault("wrist", (cy, cz))
    PR = [(0.014, 0.70, -0.001), (0.030, 0.90, -0.004), (0.048, 1.00, -0.007), (0.066, 1.00, -0.009)]
    rings = []
    for u, sc, w0 in PR:
        back = cast(H.skin, W(u, 0.08, w0), (0, -1, 0)); hw = back[1] - cy
        top, bot = [], []
        for q in (-0.90, -0.5, 0.0, 0.5, 0.90):
            v = q * hw
            for L, sg in ((top, 1), (bot, -1)):
                p = cast(H.skin, W(u, v, w0 + sg * 0.06), (0, 0, -sg)); L.append(p)
        if u < 0.04:                                                  # thumb root: take the far side's heights
            for L in (top, bot):
                L[0][2] = L[4][2]
        front = back.copy(); front[1] = 2 * cy - back[1]
        rings.append((m.add(top), m.add(bot), m.add([front])[0], m.add([back])[0]))
    loop = lambda r: r[0] + [r[3]] + r[1][::-1] + [r[2]]
    first = m.join(prev, loop(rings[0]), "hand")
    for k in range(3):
        a, b = loop(rings[k]), loop(rings[k + 1])
        m.row(a, b, "hand", skip=(10, 11) if k == 0 else ())
    def limb(base, c0, d, prof, half):
        d = np.array(d, float); d /= np.linalg.norm(d); D = np.array((s * d[0], d[1], d[2]))
        sd = np.cross(D, (0, 0, 1)); sd /= np.linalg.norm(sd); up = np.cross(sd, D)
        for t in prof:
            c = W(*c0) + D * t; P = []
            for a in range(6):
                e = sd * math.cos(a * math.pi / 3) + up * math.sin(a * math.pi / 3)
                p = cast(H.skin, c, e, half); P.append(p if p is not None else c + e * half)
            r = m.add(P); base = m.join(base, r, "hand")
        P = np.array([m.v[q] for q in base]); o = P.mean(0); end = cast(H.skin, o, D); far = np.linalg.norm(end - o)      # round end
        r = m.add(o + D * far * 0.72 + (P - o) * 0.74); m.row(base, r, "hand"); base = r; tip = o + D * far * 0.95
        m.v += [tip]; k = len(m.v) - 1
        for i in range(0, 6, 2):
            m.face((base[i], base[i + 1], base[(i + 2) % 6], k), "hand")
    t, b, fr, bk = rings[-1]
    web = [fr] + m.add([(m.v[t[i]] + m.v[b[i]]) / 2 + np.array((s * 0.002, 0, 0)) for i in (1, 2, 3)]) + [bk]
    for i, (ln, ang) in enumerate(((0.050, -0.10), (0.055, -0.03), (0.052, 0.04), (0.044, 0.12))):
        base = [t[i], t[i + 1], web[i + 1], b[i + 1], b[i], web[i]]
        limb(base, (0.066, (i - 1.5) * pitch, -0.009), (math.cos(ang), math.sin(ang), -0.10), (ln * 0.24, ln * 0.55, ln * 0.80), 0.0088)
    r0, r1 = rings[0], rings[1]
    limb([r0[0][0], r1[0][0], r1[2], r1[1][0], r0[1][0], r0[2]], (0.022, -0.0253, -0.0025), (0.80, -0.62, -0.30), (0.013, 0.027, 0.0375), 0.0105)

# the ear is a dish: u runs outwards along it, n is its front normal (both flat), z is up
EAR_U, EAR_N = np.array((0.8413, 0.5406, 0)), np.array((0.5406, -0.8413, 0))
EAR_C, EAR_Z, EAR_HU, EAR_HZ, EAR_SEG = 0.2387, 1.0085, 0.0571, 0.0795, 16

def ear_uz(P):
    """Position on the ear, 1 = outline: (outwards, up)."""
    return (np.abs(P[..., 0]) * EAR_U[0] + P[..., 1] * EAR_U[1] - EAR_C) / EAR_HU, (P[..., 2] - EAR_Z) / EAR_HZ

def ear_disc(m, s):
    """Oval of 16 even segments with a raised rim round a shallow bowl and a flat back. A closed
    shell of its own whose inner edge sits inside the head, as on pass 11: no stem, so nothing can gape."""
    t = np.arange(EAR_SEG) * 2 * math.pi / EAR_SEG; side = np.array((s, 1, 1))
    def ring_(k, n, flat=None):
        out = []
        for a in t:
            u = EAR_C + k * EAR_HU * math.cos(a) - (0.006 * max(0, -math.cos(a)) ** 6 if k > 0.7 else 0)
            w = float(smoothstep(-0.95, -0.55, math.cos(a))); h = n if flat is None else flat + (n - flat) * w      # the rim fades out at the head
            out.append((EAR_U * u + EAR_N * h + np.array((0, 0, EAR_Z + k * EAR_HZ * math.sin(a)))) * side)
        return m.add(out)
    edge = ring_(1.0, 0.1080); prev = edge
    for k, n in ((0.965, 0.1175), (0.88, 0.1210), (0.77, 0.1110)):
        r = ring_(k, n, 0.1125); m.row(prev, r, "ear"); prev = r
    m.cap(prev, "ear")                                                # quads across the bowl
    back = ring_(0.80, 0.0955); m.row(edge, back, "ear")
    m.cap(back, "ear")

def head(m, H, neck, nphi):
    z_rows = [0.8560, 0.8620, 0.8720, 0.8870, 0.9050, 0.9230, 0.9410, 0.9580, 0.9750, 0.9950, 1.0215, 1.0480, 1.0750, 1.1020,
              1.1320, 1.1640, 1.1960, 1.2260, 1.2540, 1.2800, 1.3040, 1.3250, 1.3430, 1.3570, 1.3680, 1.3755]
    order = sorted(range(32), key=lambda i: (HPHI[i] + 360) % 360)
    ang = [math.radians((HPHI[i] + 360) % 360) for i in order]
    col = {((round(-90 + a) + 360) % 360): j for j, i in enumerate(order) for a in [HPHI[i] + 90]}
    V = H.geo["dani_body"][0]; R = []
    for z in z_rows:
        w = V[(np.abs(V[:, 2] - z) < 0.0025) & (np.abs(V[:, 0]) < 0.03)]
        yc = (w[:, 1].min() + w[:, 1].max()) / 2 if z > 0.865 else -0.03
        P = ring(H.skin, (0, yc, z), (1, 0, 0), (0, 1, 0), ang, 0.40)
        P[:, 0] *= 1.005                                              # sides were 1-1.5 mm narrow against the crop
        t = np.clip(P[:, 0] / 0.104, -1, 1)                           # soft lip mound under the painted mouth
        P[:, 1] -= np.where(P[:, 1] < 0, 0.0045 * (1 - t * t) * np.exp(-(((P[:, 2] - 0.945 - 0.015 * t * t) / 0.016) ** 2)), 0)
        R.append(m.add(P))
    m.zipper(neck, R[0], nphi, ang, "head")
    J = lambda a: ang.index(min(ang, key=lambda t: abs((t - math.radians(a) + math.pi) % (2 * math.pi) - math.pi)))
    nz = J(-99)
    for k in range(len(R) - 1):
        skip = []
        if k in (9, 10):
            skip += [nz, (nz + 1) % 32]
        m.row(R[k], R[k + 1], "head", skip=skip)
    top = cast(H.skin, (0, 0, 2), (0, 0, -1)); pole = m.add([top])[0]
    for i in range(0, 32, 2):
        m.face((R[-1][i], R[-1][i + 1], R[-1][(i + 2) % 32], pole), "head")
    # ears
    for s in (1, -1):
        ear_disc(m, s)
    # nose
    a, b, c = nz, (nz + 1) % 32, (nz + 2) % 32
    hole = [R[9][a], R[9][b], R[9][c], R[10][c], R[11][c], R[11][b], R[11][a], R[10][a]]
    cn = np.array((0, -0.234, 1.022)); az = [math.atan2(m.v[i][2] - cn[2], m.v[i][0]) for i in hole]
    az = [math.radians(a) for a in (225, 270, 315, 360, 405, 450, 495, 540)]
    for i, t in zip(hole, az):                                        # root on the face, just outside the nose
        x, z = 0.0465 * math.cos(t), 1.022 + 0.0350 * math.sin(t); m.v[i] = cast(H.skin, (x, -1, z), (0, 1, 0))
    az16 = [az[0] + k * math.pi / 8 for k in range(16)]; prev = None
    for pol in (1.50, 1.12, 0.72, 0.34):
        P = []
        for t in az16:
            d = np.array((math.cos(t) * math.sin(pol) * 1.35, -math.cos(pol), math.sin(t) * math.sin(pol)))
            d /= np.linalg.norm(d); P.append(cast(H.nose, cn + d * 0.1, -d))
        r = m.add(P)
        if prev is None:
            for k in range(8):
                m.face((hole[k], hole[(k + 1) % 8], r[(2 * k + 2) % 16], r[2 * k + 1]), "nose"); m.face((hole[k], r[2 * k + 1], r[2 * k]), "nose")
        else:
            m.row(prev, r, "nose")
        prev = r
    tip = m.add([cast(H.nose, (0, -1, 1.022), (0, 1, 0))])[0]
    for i in range(0, 16, 2):
        m.face((prev[i], prev[i + 1], prev[(i + 2) % 16], tip), "nose")

# ------------------------------------------------------------------ corrections
def symmetrise(m):
    V = np.array(m.v); kd = KDTree(len(V))
    for i, p in enumerate(V):
        kd.insert(p, i)
    kd.balance(); pair = [kd.find((-p[0], p[1], p[2])) for p in V]
    worst = max(q[2] for q in pair); idx = [q[1] for q in pair]
    bad = sum(idx[idx[i]] != i for i in range(len(V)))
    W = V[idx] * np.array((-1, 1, 1)); V = (V + W) / 2
    m.v = list(V); print("CHECK symmetry: worst offset before averaging %.4f m, unpaired %d" % (worst, bad))

def smooth_shoulders(m, rounds=8):
    """Pass 11 has a soft crease and a small lump on top of each shoulder: relax that patch only."""
    V = np.array(m.v); nb = [set() for _ in V]
    for f in m.f:
        for i in range(len(f)):
            nb[f[i]].add(f[(i + 1) % len(f)]); nb[f[(i + 1) % len(f)]].add(f[i])
    x = np.abs(V[:, 0]); w = smoothstep(0.045, 0.075, x) * (1 - smoothstep(0.17, 0.215, x)) * smoothstep(0.755, 0.785, V[:, 2]) * (V[:, 2] < 0.835)
    ids = np.nonzero(w > 0)[0]
    for _ in range(rounds):
        for lam in (0.55, -0.50):                                     # Taubin: smooth without shrinking
            A = np.array([V[list(nb[i])].mean(0) for i in ids]); V[ids] += lam * w[ids, None] * (A - V[ids])
    m.v = list(V)

# arm outline in the front crop against pass 11 (measured every 15 mm, smoothed): x, top, bottom
ARM_REF = np.array([(0.13, 0.8015, 0.704), (0.16, 0.7930, 0.7090), (0.19, 0.7876, 0.7100), (0.22, 0.7845, 0.7125), (0.25, 0.7835, 0.7120),
                    (0.28, 0.7806, 0.7125), (0.31, 0.7740, 0.7170), (0.34, 0.7695, 0.7190), (0.36, 0.7667, 0.7160)])
ARM_P11 = np.array([(0.13, 0.8015, 0.704), (0.16, 0.7938, 0.7127), (0.19, 0.7863, 0.7153), (0.22, 0.7798, 0.7158), (0.25, 0.7765, 0.7156),
                    (0.28, 0.7752, 0.7158), (0.31, 0.7700, 0.7208), (0.34, 0.7642, 0.7224), (0.36, 0.7610, 0.7220)])

def thicken(m, tags):
    """Forearms and hands come out thin against the front crop; go FIX of the way to it."""
    V = np.array(m.v); own = np.zeros(len(V), bool)
    for f, t in zip(m.f, tags):
        if t in ("arm", "hand"):
            own[list(f)] = True
    x = np.abs(V[:, 0]); own &= x > 0.140
    g = lambda T, c: np.interp(x, T[:, 0], T[:, c])
    cr, hr = (g(ARM_REF, 1) + g(ARM_REF, 2)) / 2, (g(ARM_REF, 1) - g(ARM_REF, 2)) / 2
    cp, hp = (g(ARM_P11, 1) + g(ARM_P11, 2)) / 2, (g(ARM_P11, 1) - g(ARM_P11, 2)) / 2
    k = 1 + FIX * (hr / hp - 1)
    z = cp + FIX * (cr - cp) + (V[:, 2] - cp) * k
    arm = own & (x < 0.36)
    yc = -0.036
    V[own, 2] = z[own]
    V[own, 1] = yc + (V[own, 1] - yc) * (1 + (k[own] - 1) * np.where(arm[own], 1.0, 0.35))
    m.v = list(V)

# ------------------------------------------------------------------ islands and UVs
WEIGHT = dict(face=1.0, headB=0.42, jaw=0.45, bodyF=0.78, bodyB=0.70, shorts=0.55, fold=0.22, leg=0.52, arm=0.58, hand=0.80, foot=0.85, sole=0.35, ear=0.80)

def islands(o, tags):
    """Island key per face: split by part, side and half, so that every island is a flat-able patch."""
    keys = []
    for p, t in zip(o.data.polygons, tags):
        (x, y, z), n = p.center, p.normal; s = "L" if x > 0 else "R"
        if t in ("singlet", "neck"):
            k = "bodyF" if y < -0.038 + 0.017 * smoothstep(0.80, 0.83, z) else "bodyB"
        elif t == "shorts":
            k = "shortsF" + s if y < -0.034 else "shortsB" + s
        elif t == "fold":
            k = ("foldF" if y < -0.01 else "foldB") + s
        elif t == "leg":
            k = ("legF" if n.y < 0 else "legB") + s
        elif t == "arm":
            k = ("armT" if n.z > 0 else "armB") + s
        elif t == "hand":
            k = ("handT" if n.z > 0 else "handB") + s
        elif t == "foot":
            k = "sole" + s if n.z < -0.55 else ("footH" if y > 0.012 else "footT") + s
        elif t == "ear":
            k = ("earF" if (n.x if x > 0 else -n.x) * 0.54 - n.y * 0.84 > 0 else "earB") + s
        elif t == "nose":
            k = "face"
        else:
            az = abs(math.degrees(math.atan2(x, -y)))
            k = "jaw" if z < 0.872 else "face" if az < 85.5 and z < 1.292 else "headB"
        keys.append(k)
    return keys

def face_uv(P):
    """Azimuthal equal-spacing map round the middle of the face: straight down the front it keeps
    lengths, and it is symmetric, upright and free of folds (the nose stays in place)."""
    c = np.array((0, 0.0, 1.06)); d = P - c; r = 0.232
    d = d / np.linalg.norm(d, axis=1)[:, None]
    w = np.arccos(np.clip(-d[:, 1], -1, 1)); q = np.maximum(np.hypot(d[:, 0], d[:, 2]), 1e-9)
    return np.stack([r * w * d[:, 0] / q, r * w * d[:, 2] / q], 1)

def make_object(m, name="dani_game"):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in m.v], [], [tuple(int(i) for i in f) for f in m.f]); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons:
        p.use_smooth = True
    return o

def weight(k):
    return next(v for q, v in WEIGHT.items() if k.startswith(q))

def old_layout(path):
    """Triangles, UVs and UV islands of an earlier export, in Blender axes."""
    had = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new = [q for q in bpy.data.objects if q not in had]; q = next(q for q in new if q.type == "MESH"); me = q.data
    M = np.array(q.matrix_world); V = np.array([v.co[:] for v in me.vertices]) @ M[:3, :3].T + M[:3, 3]; uv = np.array([u.uv[:] for u in me.uv_layers[0].data])
    P, U, par = [], [], list(range(len(V)))
    def root(i):
        while par[i] != i:
            par[i] = par[par[i]]; i = par[i]
        return i
    for p in me.polygons:
        a, b, c = p.vertices; par[root(a)] = root(b); par[root(b)] = root(c); P.append(V[[a, b, c]]); U.append(uv[list(p.loop_indices)])
    isl = np.array([root(p.vertices[0]) for p in me.polygons])
    for x in new:
        bpy.data.objects.remove(x)
    return np.array(P), np.array(U), isl

def reuse(V, vids, loops, comp, n, uv, path):
    """Keep the atlas layout of an earlier export: faces that did not change take their old UVs, a
    changed island is laid over its old place (best shift, turn and one scale)."""
    P, T, isl = old_layout(path); at = {}; r = lambda p: tuple(np.round(p * 1e4).astype(int)); done = np.zeros(len(uv), bool)
    kd = KDTree(len(V))
    for i, p in enumerate(V):
        kd.insert(p, i)
    kd.balance(); near = [[kd.find(q) for q in t] for t in P]
    for i, t in enumerate(near):
        if max(q[2] for q in t) < 2e-5:
            for q in t:
                at.setdefault(q[1], []).append(i)
    slot = {}
    for f, L in enumerate(loops):
        vs = set(vids[L]); hit = {i for v in vs for i in at.get(v, []) if {q[1] for q in near[i]} <= vs}
        got = {q[1]: T[i][k] for i in hit for k, q in enumerate(near[i])}
        if set(got) == vs:
            for l in L:
                slot[l] = got[vids[l]]
    trees = {k: (BVHTree.FromPolygons([Vector(p) for p in P[isl == k].reshape(-1, 3)], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range((isl == k).sum())]), P[isl == k], T[isl == k]) for k in set(isl)}
    every = BVHTree.FromPolygons([Vector(p) for p in P.reshape(-1, 3)], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(P))])
    on = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); keep = 0; worst = 0
    for c in range(n):
        fs = [f for f in range(len(loops)) if comp[f] == c]; L = [l for f in fs for l in loops[f]]
        own = {vids[l]: slot[l] for l in L if l in slot}
        if all(vids[l] in own for l in L):                            # also closes a former hole from its rim
            slot.update({l: own[vids[l]] for l in L if l not in slot})
        if all(l in slot for l in L):
            keep += 1
            for l in L:
                uv[l] = slot[l]
            continue
        vote = {}
        for f in fs:
            Q = V[vids[loops[f]]]; w = np.cross(Q[1] - Q[0], Q[2] - Q[0]); h = every.find_nearest_range(Vector(Q.mean(0)), 0.02)
            for _, _, i, d in h:
                if on[i] @ w > 0:
                    vote[isl[i]] = vote.get(isl[i], 0) + np.linalg.norm(w) / (d + 0.001) / max(len(h), 1)
        k = max(vote, key=vote.get); tree, Pk, Tk = trees[k]; A, B, W = [], [], []
        for f in fs:
            for l in loops[f]:
                h = tree.find_nearest(Vector(V[vids[l]])); a, b, e = Pk[h[2]]; q = np.array(h[0]); M = np.stack([b - a, e - a], 1); x = np.linalg.lstsq(M, q - a, rcond=None)[0]
                A.append(uv[l].copy()); B.append(Tk[h[2]][0] + x[0] * (Tk[h[2]][1] - Tk[h[2]][0]) + x[1] * (Tk[h[2]][2] - Tk[h[2]][0])); W.append(1 / (1 + (h[3] / 0.002) ** 2))
        A, B, W = np.array(A), np.array(B), np.array(W)[:, None]; ca, cb = (A * W).sum(0) / W.sum(), (B * W).sum(0) / W.sum(); best = None
        for flip in (1, -1):
            X = (A - ca) * (flip, 1); Y = B - cb; z = ((X[:, 0] + 1j * X[:, 1]).conj() * (Y[:, 0] + 1j * Y[:, 1]) * W[:, 0]).sum() / ((X ** 2).sum(1) * W[:, 0]).sum()
            R = np.array([[z.real, z.imag], [-z.imag, z.real]]); F = X @ R + cb; e = math.sqrt((((F - B) ** 2).sum(1) * W[:, 0]).sum() / W.sum())
            if best is None or e < best[0]:
                best = (e, F)
        few = sum(l not in slot for l in L) < 0.1 * len(L)           # a filled hole: the rest stays exactly where it was
        for l, q in zip(L, best[1]):
            uv[l] = own[vids[l]] if few and vids[l] in own else q
        worst = max(worst, best[0]); print("CHECK refit island", len(fs), "faces, new vertices", len({v for v in vids[L]} - set(own)), "rms %.1f px" % (best[0] * ATLAS))
    print("CHECK layout reused:", keep, "islands kept,", n - keep, "refitted")

def unwrap(o, keys):
    """Seams on island borders, conformal unwrap, own map for the face, then a bitmap packer."""
    me = o.data; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    for e in bm.edges:
        e.seam = len({keys[f.index] for f in e.link_faces}) > 1
    comp = [-1] * len(bm.faces); n = 0
    for f0 in bm.faces:
        if comp[f0.index] >= 0:
            continue
        st = [f0]; comp[f0.index] = n
        while st:
            f = st.pop()
            for e in f.edges:
                for g in e.link_faces:
                    if comp[g.index] < 0 and keys[g.index] == keys[f.index]:
                        comp[g.index] = n; st.append(g)
        n += 1
    bm.to_mesh(me); bm.free()
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=0.0); bpy.ops.object.mode_set(mode="OBJECT")
    V = np.array([v.co[:] for v in me.vertices]); uv = np.array([u.uv[:] for u in me.uv_layers[0].data])
    loops = [list(p.loop_indices) for p in me.polygons]; vids = np.array([l.vertex_index for l in me.loops])
    names = {}; parts = []
    for c in range(n):
        fs = [i for i in range(len(comp)) if comp[i] == c]; k = keys[fs[0]]
        L = [l for f in fs for l in loops[f]]; U = uv[L]
        if k == "face":
            U = face_uv(V[vids[L]])
        else:
            au = a3 = 0
            idx = {l: q for q, l in enumerate(L)}
            for f in fs:
                q = loops[f]
                for t in range(1, len(q) - 1):
                    A, B, C_ = (U[idx[q[w]]] for w in (0, t, t + 1)); au += abs((B - A)[0] * (C_ - A)[1] - (B - A)[1] * (C_ - A)[0]) / 2
                    A, B, C_ = (V[vids[q[w]]] for w in (0, t, t + 1)); a3 += np.linalg.norm(np.cross(B - A, C_ - A)) / 2
            if k.startswith("hand") and len(fs) > 40:                  # seen from above the fingers cannot overlap
                U = V[vids[L]][:, :2].copy(); au = a3
            if k.startswith("ear") and len(fs) > 12:                  # flat along the ear's own plane
                Q = V[vids[L]]; U = np.stack([np.abs(Q[:, 0]) * 0.84 + Q[:, 1] * 0.54, Q[:, 2]], 1); au = a3
            U = U * math.sqrt(a3 / max(au, 1e-12))
            ang = min(np.linspace(0, math.pi / 2, 31), key=lambda a: np.prod(np.ptp(U @ np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]), axis=0)))
            U = U @ np.array([[math.cos(ang), -math.sin(ang)], [math.sin(ang), math.cos(ang)]])
        U = (U - U.min(0)) * weight(k); idx = {l: q for q, l in enumerate(L)}
        tris = [(idx[loops[f][0]], idx[loops[f][t]], idx[loops[f][t + 1]]) for f in fs for t in range(1, len(loops[f]) - 1)]
        parts.append((k, L, U, tris)); names[k] = names.get(k, 0) + 1
    print("CHECK islands", len(parts), {k: v for k, v in names.items() if v > 1})
    if os.path.exists(LAYOUT):
        for k, L, U, _ in parts:
            uv[L] = U
        reuse(V, vids, loops, comp, n, uv, os.path.abspath(LAYOUT)); L = [l for k, L_, _, _ in parts if k == "face" for l in L_]
        for i, u in enumerate(uv):
            me.uv_layers[0].data[i].uv = u
        W = uv[L]; return [float(q) for q in (*W.min(0), *W.max(0))], 0
    lo, hi, best = 0.3, 2.0, None
    for _ in range(9):
        mid = (lo + hi) / 2; r = pack(parts, mid)
        if r:
            lo, best = mid, r
        else:
            hi = mid
    rect = None
    for (k, L, U, _), (x, y, rot) in zip(parts, best):
        W = U * lo
        if rot:
            W = np.stack([W[:, 1].max() - W[:, 1], W[:, 0]], 1)
        W = W + (x, y); uv[L] = W
        if k == "face":
            rect = [float(q) for q in (*W.min(0), *W.max(0))]
    for i, u in enumerate(uv):
        me.uv_layers[0].data[i].uv = u
    print("CHECK uv scale %.0f px/m on the face, rect %s" % (lo * ATLAS, [round(q, 4) for q in rect]))
    return rect, lo

G = 256
def raster_tris(P, tris, n):
    """Cells of an n x n grid touched by triangles (0..1 coordinates), conservatively."""
    out = np.zeros((n, n), bool)
    for t in tris:
        A = P[list(t)] * n; lo = np.floor(A.min(0) - 0.5).astype(int); hi = np.ceil(A.max(0) + 0.5).astype(int)
        lo = np.maximum(lo, 0); hi = np.minimum(hi, n)
        if (hi <= lo).any():
            continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]) + 0.5, np.arange(lo[1], hi[1]) + 0.5)
        d = (A[1, 0] - A[0, 0]) * (A[2, 1] - A[0, 1]) - (A[1, 1] - A[0, 1]) * (A[2, 0] - A[0, 0]); ok = np.ones(X.shape, bool)
        for i in range(3):
            a, b = A[i], A[(i + 1) % 3]; e = (b - a) * (1 if d > 0 else -1)
            ok &= ((e[0] * (Y - a[1]) - e[1] * (X - a[0])) / max(np.hypot(*e), 1e-9)) > -0.75
        out[lo[1]:hi[1], lo[0]:hi[0]] |= ok
    return out

def pack(parts, k):
    """Largest first, first free place (FFT overlap test), 0 or 90 degrees; the face stays upright."""
    occ = np.zeros((G, G)); res = [None] * len(parts)
    order = sorted(range(len(parts)), key=lambda i: (parts[i][0] != "face", -np.prod(np.ptp(parts[i][2], axis=0))))
    for i in order:
        key, _, U, tris = parts[i]; best = None; FO = np.fft.rfft2(occ, (2 * G, 2 * G))
        for rot in (0,) if key == "face" else (0, 1):
            W = U * k
            if rot:
                W = np.stack([W[:, 1].max() - W[:, 1], W[:, 0]], 1)
            sz = np.ceil(W.max(0) * G).astype(int) + 2
            if (sz > G).any():
                continue
            M = raster_tris(W + 1.0 / G, tris, G)[: sz[1], : sz[0]]
            N_ = M.copy(); N_[1:] |= M[:-1]; N_[:-1] |= M[1:]; N_[:, 1:] |= N_[:, :-1].copy(); N_[:, :-1] |= N_[:, 1:].copy()
            C = np.fft.irfft2(FO * np.conj(np.fft.rfft2(N_, (2 * G, 2 * G))), (2 * G, 2 * G))[: G - sz[1] + 1, : G - sz[0] + 1]
            free = np.argwhere(C < 0.5)
            if len(free):
                y, x = free[np.argmin(free[:, 0] * 1.0 + free[:, 1] * 0.35)]; c = y + sz[1]
                if best is None or c < best[0]:
                    best = (c, x, y, rot, M)
        if best is None:
            return None
        _, x, y, rot, M = best; occ[y:y + M.shape[0], x:x + M.shape[1]] += M; res[i] = ((x + 1.0) / G, (y + 1.0) / G, rot)
    return res

# ------------------------------------------------------------------ paint
def texel_map(o, keys, n=ATLAS):
    """Position, face index and coverage per texel, from the UV triangles."""
    me = o.data; V = np.array([v.co[:] for v in me.vertices]); uv = np.array([u.uv[:] for u in me.uv_layers[0].data])
    pos = np.zeros((n, n, 3)); fid = np.full((n, n), -1, int); cnt = np.zeros((n, n), int); near = np.full((n, n), 9.0)
    for p in me.polygons:
        L = list(p.loop_indices); vs = list(p.vertices)
        for t in range(1, len(L) - 1):
            A = uv[[L[0], L[t], L[t + 1]]] * n; Q = V[[vs[0], vs[t], vs[t + 1]]]
            lo = np.maximum(np.floor(A.min(0) - 2).astype(int), 0); hi = np.minimum(np.ceil(A.max(0) + 2).astype(int), n)
            X, Y = np.meshgrid(np.arange(lo[0], hi[0]) + 0.5, np.arange(lo[1], hi[1]) + 0.5)
            d = (A[1, 1] - A[2, 1]) * (A[0, 0] - A[2, 0]) + (A[2, 0] - A[1, 0]) * (A[0, 1] - A[2, 1])
            if abs(d) < 1e-9:
                continue
            a = ((A[1, 1] - A[2, 1]) * (X - A[2, 0]) + (A[2, 0] - A[1, 0]) * (Y - A[2, 1])) / d
            b = ((A[2, 1] - A[0, 1]) * (X - A[2, 0]) + (A[0, 0] - A[2, 0]) * (Y - A[2, 1])) / d; c = 1 - a - b
            out = -np.minimum(np.minimum(a, b), c)                    # > 0 outside: margin texels extrapolate a little
            S = (slice(lo[1], hi[1]), slice(lo[0], hi[0])); ins = out <= 1e-9
            px = np.maximum(out, 0) * math.sqrt(abs(d)); better = (px < near[S]) & (px < 2.5)
            cnt[S] += out < -1e-6
            P = a[..., None] * Q[0] + b[..., None] * Q[1] + c[..., None] * Q[2]
            pos[S] = np.where(better[..., None], P, pos[S]); fid[S] = np.where(better, p.index, fid[S]); near[S] = np.where(better, px, near[S])
    bad = {}
    for q in fid[cnt > 1]:
        bad[keys[q]] = bad.get(keys[q], 0) + 1
    w = pos[(cnt > 1) & (np.array(keys + [""])[fid] == "face")]
    if len(w):
        print("CHECK face overlap at", w.min(0).round(3), w.max(0).round(3))
    print("CHECK uv overlap texels", int((cnt > 1).sum()), bad, "coverage %.2f" % (cnt > 0).mean())
    return pos, fid, near <= 0

def singlet_field(P):
    """The pass 11 singlet outline (dani_model.py): > 0 cloth, zero on the edge."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]
    k = smoothstep(-0.065, 0.02, y); t = np.clip((z - 0.675) / 0.135, -0.5, 1.1)
    xa = (1 - k) * (0.124 - 0.025 * t) + k * (0.115 - 0.028 * t)
    zn = (1 - k) * (0.765 + 0.045 * (x / 0.068) ** 2) + k * (0.795 + 0.015 * (x / 0.06) ** 2)
    rho = np.hypot((y + 0.020) / 0.068, (z - 0.748) / 0.080); a, b = (rho - 1) * 0.07, xa - x
    arm = 0.5 * (a + b + np.sqrt((a - b) ** 2 + 0.026 ** 2)) - 0.004
    g = np.minimum(np.minimum(arm, zn - z), np.where(z > 0.66, 0.150 - x, 1))
    return np.where(z > 0.832, np.minimum(g, -0.001), g)

def srgb(rgb):
    return np.array(rgb, float) / 255

def lin2srgb(c):
    c = np.clip(np.array(c, float), 0, 1); return np.where(c < 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)

def high_colour(name, slot=0):
    return lin2srgb(bpy.data.objects[name].material_slots[slot].material.node_tree.nodes["Principled BSDF"].inputs[0].default_value[:3])

def save_png(a, path):
    n = a.shape[0]; im = bpy.data.images.new("out", a.shape[1], n, alpha=False); rgba = np.ones((*a.shape[:2], 4), np.float32); rgba[..., :3] = a
    im.pixels[:] = rgba.ravel(); im.filepath_raw = path; im.file_format = "PNG"; im.save(); bpy.data.images.remove(im)

FACE = ("eye_", "iris_", "pupil_", "hl_", "hl2_", "lash_", "brow_", "mouth", "teeth", "lip_", "crease_")
VIEW_W, VIEW_Z, VIEW_N = 0.46, 1.06, 2048
def face_layer(tmp):
    """Eyes, brows and mouth of pass 11 as a flat RGBA picture from the front (no light)."""
    s = bpy.context.scene; objs = list(bpy.data.collections["DANI"].objects); keep = {}
    hold = bpy.data.materials.new("hold"); hold.use_nodes = True; nt = hold.node_tree; nt.nodes.clear()
    h = nt.nodes.new("ShaderNodeHoldout"); q = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(h.outputs[0], q.inputs[0]); flat = {}
    for o in bpy.data.objects:
        keep[o.name] = o.hide_render; o.hide_render = True
    for o in objs:
        if o.type not in ("MESH", "CURVE"):
            continue
        face = o.name.startswith(FACE)
        if not (face or o.name in ("dani_body", "nose", "nostril_1", "nostril_-1")):
            continue
        o.hide_render = False
        for sl in o.material_slots:
            old = sl.material
            if not face:
                keep[(o.name, sl.slot_index)] = old; sl.material = hold; continue
            if old.name not in flat:
                mt = bpy.data.materials.new("flat_" + old.name); mt.use_nodes = True; t = mt.node_tree
                col = old.node_tree.nodes["Principled BSDF"].inputs[0].default_value[:]; t.nodes.clear()
                e = t.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = col; q = t.nodes.new("ShaderNodeOutputMaterial"); t.links.new(e.outputs[0], q.inputs[0]); flat[old.name] = mt
            keep[(o.name, sl.slot_index)] = old; sl.material = flat[old.name]
    cam = bpy.data.objects["cam"]; s.camera = cam; cam.data.type = "ORTHO"; cam.data.ortho_scale = VIEW_W
    cam.location = (0, -5, VIEW_Z); cam.rotation_euler = (math.pi / 2, 0, 0)
    s.render.engine = "CYCLES"; s.cycles.samples = 16; s.cycles.use_denoising = False; s.render.film_transparent = True; s.view_settings.view_transform = "Standard"
    s.render.resolution_x = s.render.resolution_y = VIEW_N; s.render.resolution_percentage = 100; s.render.image_settings.color_mode = "RGBA"
    s.render.filepath = tmp; bpy.ops.render.render(write_still=True); s.render.film_transparent = False
    for k, v in keep.items():
        if isinstance(k, tuple):
            bpy.data.objects[k[0]].material_slots[k[1]].material = v
        else:
            bpy.data.objects[k].hide_render = v
    im = bpy.data.images.load(tmp); a = np.array(im.pixels[:], np.float32).reshape(VIEW_N, VIEW_N, 4); bpy.data.images.remove(im); return a

def bilinear(img, u, v):
    h, w = img.shape[:2]; x = np.clip(u * w - 0.5, 0, w - 1.001); y = np.clip(v * h - 0.5, 0, h - 1.001)
    i, j = x.astype(int), y.astype(int); a, b = (x - i)[..., None], (y - j)[..., None]
    return (img[j, i] * (1 - a) + img[j, i + 1] * a) * (1 - b) + (img[j + 1, i] * (1 - a) + img[j + 1, i + 1] * a) * b

def bake_ao(o, H):
    """Ambient occlusion of the high mesh (toe gaps, armpits, under the jaw) onto the atlas."""
    s = bpy.context.scene; names = ["dani_body", "dani_singlet", "dani_shorts", "nose", "nostril_1", "nostril_-1", "cuff_1", "cuff_-1"]             # no ears: their contact shadow is painted
    V, F = H.join(*names); me = bpy.data.meshes.new("ao_src"); me.from_pydata([tuple(p) for p in V], [], F); me.update(); src = bpy.data.objects.new("ao_src", me); s.collection.objects.link(src)
    for p in me.polygons:
        p.use_smooth = True
    hide = {q.name: q.hide_render for q in bpy.data.objects}
    for q in bpy.data.objects:
        q.hide_render = q.name not in ("ao_src", o.name)
    img = bpy.data.images.new("ao", ATLAS, ATLAS, float_buffer=True); img.colorspace_settings.name = "Non-Color"; mt = bpy.data.materials.new("ao_mat"); mt.use_nodes = True
    tn = mt.node_tree.nodes.new("ShaderNodeTexImage"); tn.image = img; mt.node_tree.nodes.active = tn; o.data.materials.clear(); o.data.materials.append(mt)
    s.render.engine = "CYCLES"; s.cycles.samples = 64; s.world.light_settings.distance = 0.10
    bpy.ops.object.select_all(action="DESELECT"); src.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type="AO", use_selected_to_active=True, cage_extrusion=0.012, max_ray_distance=0.03, margin=6)
    a = np.array(img.pixels[:], np.float32).reshape(ATLAS, ATLAS, 4)[..., 0]
    for k, v in hide.items():
        bpy.data.objects[k].hide_render = v
    bpy.data.objects.remove(src); return a

def blur(a, m, r):
    """Gaussian blur inside a mask."""
    x = np.arange(-3 * r, 3 * r + 1); g = np.exp(-x * x / (2.0 * r * r)); g /= g.sum()
    f = lambda q: np.apply_along_axis(np.convolve, 1, np.apply_along_axis(np.convolve, 0, q, g, "same"), g, "same")
    return f(a * m) / np.maximum(f(m.astype(float)), 1e-6)

def paint(o, tags, keys, H, tmp):
    pos, fid, inside = texel_map(o, keys); T = np.array(tags + ["none"]); K = np.array(keys + ["none"]); tg = T[fid]; ky = K[fid]
    skin, yellow, brown = high_colour("dani_body"), high_colour("dani_singlet"), high_colour("dani_shorts")
    navy = high_colour("dani_singlet", 1); seam = high_colour("fly"); bowl = high_colour("earbowl_1")
    img = np.broadcast_to(skin, (*fid.shape, 3)).copy(); px = 0.0010                       # half width of a soft edge, metres
    mix = lambda a, c, w: a * (1 - w[..., None]) + np.array(c) * w[..., None]
    up = np.isin(tg, ("singlet", "neck", "arm")) | ((tg == "shorts") & (pos[..., 2] > 0.47))
    on = pos.copy(); ids = np.argwhere(up & (fid >= 0) & (pos[..., 2] > 0.66))            # read the outline on the smooth high surface
    for a, b in ids:
        h = H.skin.find_nearest(Vector(pos[a, b]), 0.02)
        if h[0] is not None:
            on[a, b] = h[0]
    g = singlet_field(on); e = 5e-4
    gr = np.sqrt(sum(((singlet_field(on + e * np.eye(3)[i]) - singlet_field(on - e * np.eye(3)[i])) / (2 * e)) ** 2 for i in range(3)))
    d = g / np.clip(gr, 0.35, 1.5)                                     # about metres from the edge
    img = np.where(up[..., None], mix(mix(img, navy, smoothstep(-px, px, d)), yellow, smoothstep(TRIM - px, TRIM + px, d)), img)
    low = np.isin(tg, ("shorts", "fold", "singlet")); w = 1 - smoothstep(Z_SHIRT - px, Z_SHIRT + px, pos[..., 2])
    img = np.where(low[..., None], mix(img, brown, w), img)
    # the fly: a drawn line; hem stitching: a thin darker line
    fl = (1 - smoothstep(0.0012, 0.0026, np.abs(pos[..., 0]))) * (pos[..., 1] < -0.06) * smoothstep(0.380, 0.384, pos[..., 2]) * (1 - smoothstep(0.470, 0.474, pos[..., 2])) * (tg == "shorts")
    st = (1 - smoothstep(0.0008, 0.0022, np.abs(pos[..., 2] - 0.2880))) * (tg == "shorts") * 0.55
    img = mix(mix(img, seam, fl), seam, st)
    # ear: bowl tone, shadow under the rim, light on the rim, the inner C fold
    ef = np.char.startswith(ky.astype(str), "earF") & (tg == "ear"); eu, ez = ear_uz(pos); q = np.hypot(eu, ez); out_ = smoothstep(-0.75, -0.35, eu / np.maximum(q, 1e-6))
    band = lambda x, c, w: np.exp(-(((x - c) / w) ** 2)); dark = np.array((0.16, 0.27, 0.31))
    cu, cz = (eu + 0.12) / 0.62, (ez + 0.02) / 0.50; cr = np.hypot(cu, cz); arc = smoothstep(0.05, 0.45, cu / np.maximum(cr, 1e-6))
    img = mix(img, bowl, ef * (1 - smoothstep(0.62, 0.84, q)) * 0.45)
    line_ = ef * np.maximum(band(q, 0.80, 0.055) * (0.25 + 0.75 * out_), 0.80 * band(cr, 0.90, 0.085) * arc)
    glow = ef * np.maximum(band(q, 0.91, 0.045) * out_, 0.8 * band(cr, 1.08, 0.075) * arc) * 0.28
    img = img * (1 - line_[..., None] * dark); img = mix(img, np.minimum(skin * 1.10, 1), glow)
    # soft shading from the high mesh's occlusion, warm in the shade, no light direction
    ao = bake_ao(o, H); ao = blur(ao, inside, 2); ao = np.clip(ao / max(np.percentile(ao[inside], 90), 1e-3), 0, 1); shade = 1 - (1 - ao)[..., None] * np.array((0.30, 0.42, 0.46))
    shade = np.where((tg == "ear")[..., None], 1.0, shade)
    eu, ez = ear_uz(pos); root = np.hypot((pos[..., 1] - 0.018) / 0.030, (pos[..., 2] - 1.022) / 0.075)      # soft contact shadow where the ear meets the head
    near_ear = (tg == "head") & (np.abs(pos[..., 0]) > 0.15); shade = shade * (1 - (near_ear * 0.75 * (1 - smoothstep(0.55, 1.35, root)))[..., None] * np.array((0.07, 0.13, 0.15)))
    ax = np.abs(pos[..., 0]); gap = np.min([np.abs(ax - TOE_X0 - TOE_SP * i) for i in (1, 2, 3, 4)], axis=0)       # soft line between the toes
    shade = np.where((tg == "foot")[..., None], 1 - (1 - shade) * 0.30 * smoothstep(-0.110, -0.080, pos[..., 1:2]), shade)
    toe = (tg == "foot") * (1 - smoothstep(0.0002, 0.0040, gap)) * (pos[..., 1] < -0.095) * (1 - smoothstep(0.014, 0.032, pos[..., 2])) * smoothstep(0.001, 0.004, pos[..., 2])
    shade = shade * (1 - toe[..., None] * np.array((0.13, 0.22, 0.25)))
    blank = img * shade
    L = face_layer(tmp); u = (pos[..., 0] / 1.005) / VIEW_W + 0.5; v = (pos[..., 2] - VIEW_Z) / VIEW_W + 0.5; pre = L.copy(); pre[..., :3] *= pre[..., 3:]
    for _ in range(1):                                                                     # 4 x 4 box: the picture is finer than the atlas
        pre = pre.reshape(VIEW_N // 2, 2, VIEW_N // 2, 2, 4).mean((1, 3))
    F = bilinear(pre, u, v); F[~((ky == "face") & (tg != "nose") & (pos[..., 1] < -0.10))] = 0
    full = blank * (1 - F[..., 3:]) + F[..., :3]
    out = []
    for a in (full, blank):
        a = np.clip(a, 0, 1); m = fid >= 0
        for _ in range(8):                                                                 # bleed over island borders
            s_ = np.zeros_like(a); c_ = np.zeros(m.shape)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
                r = np.roll(m, (dy, dx), (0, 1)); s_ += np.roll(a, (dy, dx), (0, 1)) * r[..., None]; c_ += r
            new = ~m & (c_ > 0); a[new] = s_[new] / c_[new][:, None]; m = m | new
        a[~m] = skin; out.append(a)
    return out, pos, fid

# ------------------------------------------------------------------ joints, checks, export
def joints(m, H):
    """Joint centres measured as centres of the sections, in metres and game axes."""
    B = H.geo["dani_body"][0]; J = {}
    game = lambda p: [round(float(p[0]), 4), round(float(p[2]), 4), round(float(-p[1]), 4)]
    def sec(axis, at, box):
        w = np.abs(B[:, axis] - at) < 0.003
        for a, (lo, hi) in box.items():
            w &= (B[:, a] > lo) & (B[:, a] < hi)
        q = B[w]; return (q.min(0) + q.max(0)) / 2
    arm = lambda x: sec(0, x, {2: (0.66, 0.83)}); leg = lambda z: sec(2, z, {0: (0.004, 0.25)})
    sh = arm(0.150); sh[0] = 0.122; el = arm(0.237); wr = arm(X_WRIST)
    hip = leg(0.352); hip[2] = 0.400; kn = leg(0.248); an = leg(0.112); an[2] = 0.075; an[1] = leg(0.112)[1]
    for nm, p in (("arm", sh), ("fore", el), ("hand", wr), ("leg", hip), ("knee", kn), ("foot", an)):
        J[nm + "L"] = game(p); J[nm + "R"] = game(p * np.array((-1, 1, 1)))
    c = sec(2, 0.45, {0: (-0.3, 0.3)}); J["hips"] = game((0, c[1], 0.420)); c = sec(2, 0.52, {0: (-0.3, 0.3)}); J["torso"] = game((0, c[1], 0.500))
    c = sec(2, 0.845, {0: (-0.12, 0.12)}); J["head"] = game((0, c[1], 0.840))
    V = np.array(m.v); prof = []
    for z in (0.95, 1.00, 1.05, 1.10, 1.15, 1.20, 1.25, 1.30, 1.34, 1.36):
        q = B[(np.abs(B[:, 2] - z) < 0.002)]; prof.append(dict(y=z, rx=round(float(np.abs(q[:, 0]).max() * 1.005), 4), rz=round(float(np.ptp(q[:, 1]) / 2), 4), cz=round(float(-(q[:, 1].min() + q[:, 1].max()) / 2), 4)))
    k = max(prof, key=lambda p: p["rx"]); low = V[:, 2].min()
    toe = V[V[:, 2] < 0.03][:, 1].min(); heel = V[V[:, 2] < 0.03][:, 1].max()
    return dict(units="metres", axes="x left, y up, z forward (T-pose)", joints=J, head=dict(crown=round(float(V[:, 2].max()), 4), centre=[0, round((float(V[:, 2].max()) + 0.868) / 2, 4), k["cz"]],
                radii=[k["rx"], round((float(V[:, 2].max()) - 0.868) / 2, 4), k["rz"]], sections=prof), ground=round(float(low), 4),
                foot=dict(toe_z=round(float(-toe), 4), heel_z=round(float(-heel), 4), ball_z=0.106), hems=dict(singlet=Z_SHIRT, shorts=Z_HEM))

def mesh_checks(o):
    bm = bmesh.new(); bm.from_mesh(o.data); tris = sum(len(f.verts) - 2 for f in bm.faces); quads = sum(len(f.verts) == 4 for f in bm.faces)
    seen = set(); parts = 0
    for v0 in bm.verts:
        if v0 in seen:
            continue
        parts += 1; st = [v0]; seen.add(v0)
        while st:
            v = st.pop()
            for e in v.link_edges:
                w = e.other_vert(v)
                if w not in seen:
                    seen.add(w); st.append(w)
    # a quad whose two halves face away from each other is folded
    fold = 0
    for f in bm.faces:
        if len(f.verts) == 4:
            a, b, c, d = (v.co for v in f.verts); fold += (b - a).cross(c - a).dot((c - a).cross(d - a)) < 0 and (b - a).cross(d - a).dot((c - b).cross(d - b)) < 0
    V = np.array([v.co[:] for v in bm.verts]); kd = KDTree(len(V))
    for i, p in enumerate(V):
        kd.insert(p, i)
    kd.balance(); sym = max(kd.find((-p[0], p[1], p[2]))[2] for p in V)
    print("CHECK tris", tris, "verts", len(bm.verts), "quads %.0f %%" % (100 * quads / len(bm.faces)), "non-manifold", sum(not e.is_manifold for e in bm.edges), "parts", parts, "folded quads", fold,
          "smallest face mm2 %.2f" % (min(f.calc_area() for f in bm.faces) * 1e6), "symmetry %.5f" % sym)
    if fold:
        print("CHECK folded near", [tuple(round(q, 3) for q in f.calc_center_median()) for f in bm.faces if len(f.verts) == 4 and (lambda a, b, c, d: (b - a).cross(c - a).dot((c - a).cross(d - a)) < 0 and (b - a).cross(d - a).dot((c - b).cross(d - b)) < 0)(*(v.co for v in f.verts))][:6])
    bm.free(); return tris

def game_material(o, path, name):
    mt = bpy.data.materials.new(name); mt.use_nodes = True; nt = mt.node_tree; b = nt.nodes["Principled BSDF"]; t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(path); nt.links.new(t.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.6
    o.data.materials.clear(); o.data.materials.append(mt); return mt

VIEWS4 = dict(front=(0, 1, 0), side=(-1, 0, 0), q34=(-0.7071, 0.7071, 0), back=(0, -1, 0))
def silhouettes(o, tmp, n=1000):
    """Outline difference light mesh / pass 11: XOR area over the pass 11 area, per view."""
    s = bpy.context.scene; cam = bpy.data.objects["cam"]; s.camera = cam; cam.data.type = "ORTHO"; cam.data.ortho_scale = 1.5; res = {}
    s.render.engine = "CYCLES"; s.cycles.samples = 4; s.cycles.use_denoising = False; s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = n; s.render.image_settings.color_mode = "RGBA"
    for k, d in VIEWS4.items():
        d = Vector(d); cam.location = Vector((0, 0, 0.69)) - d * 5; cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); A = []
        for high in (True, False):
            for q in bpy.data.objects:
                if q.type in ("MESH", "CURVE"):
                    q.hide_render = not (any(c.name == "DANI" for c in q.users_collection) if high else q == o)
            s.render.filepath = tmp; bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(tmp); A.append(np.array(im.pixels[:], np.float32).reshape(n, n, 4)[..., 3] > 0.5); bpy.data.images.remove(im)
        res[k] = round(100 * float((A[0] ^ A[1]).sum() / A[0].sum()), 2)
    s.render.film_transparent = False; os.remove(tmp); return res

def ground(m, o):
    """Lowest point of the soles exactly on y = 0; fades out 2 cm up."""
    V = np.array(m.v); low = V[:, 2].min(); V[:, 2] -= low * (1 - smoothstep(0, 0.02, V[:, 2] - low)); V[np.abs(V[:, 2]) < 1e-6, 2] = 0; m.v = list(V)
    for v, p in zip(o.data.vertices, V):
        v.co = p
    o.data.update()

def make(out=OUT):
    H = High(); m, _ = build(H); symmetrise(m); smooth_shoulders(m); thicken(m, m.tag); o = make_object(m); mesh_checks(o)
    keys = islands(o, m.tag); rect, _ = unwrap(o, keys); ground(m, o)
    (full, blank), pos, fid = paint(o, m.tag, keys, H, os.path.join(out, "face_layer.png")); os.remove(os.path.join(out, "face_layer.png"))
    save_png(full, os.path.join(out, "dani_atlas.png")); save_png(blank, os.path.join(out, "dani_atlas_blank.png"))
    J = joints(m, H)
    uv = np.array([u.uv[:] for u in o.data.uv_layers[0].data]); k = [i for i, q in enumerate(keys) if q == "face"]
    L = [l for i in k for l in o.data.polygons[i].loop_indices]; U0 = face_uv(np.array([o.data.vertices[o.data.loops[l].vertex_index].co[:] for l in L]))
    sc = float((np.ptp(uv[L], axis=0) / np.ptp(U0, axis=0)).mean()); off = uv[L].min(0) - U0.min(0) * sc
    at = lambda x, y, z: [round(float(q), 5) for q in (face_uv(np.array([(x, y, z)]))[0] * sc + off)]
    J["atlas"] = dict(size=ATLAS, face_rect_uv=[round(q, 5) for q in rect], uv_origin="bottom left", px_per_metre=round(sc * ATLAS, 1),
                      landmarks_uv=dict(eyeL=at(0.105, -0.208, 1.090), eyeR=at(-0.105, -0.208, 1.090), nose=at(0, -0.23, 1.022), mouth=at(0, -0.24, 0.948), browL=at(0.130, -0.19, 1.195), browR=at(-0.130, -0.19, 1.195)))
    txt = re.sub(r"\[[^\[\]{}]*\]", lambda t: re.sub(r"\s+", " ", t[0]).replace("[ ", "[").replace(" ]", "]"), json.dumps(J, indent=2))
    with open(os.path.join(out, "dani_joints.json"), "w") as fh:
        fh.write(txt + "\n")
    game_material(o, os.path.join(out, "dani_atlas.png"), "dani")
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, "dani_game.glb"), export_format="GLB", use_selection=True, export_yup=True, export_animations=False, export_skins=False)
    print("CHECK glb bytes", os.path.getsize(os.path.join(out, "dani_game.glb"))); return o, m, keys, J

if __name__ == "__main__" and not os.environ.get("NO_MAIN"):
    make()
