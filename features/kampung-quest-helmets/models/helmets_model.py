"""Model the four helmets of PLAY-031 in Blender against the reference planes and write the game's data file.

Run: python helmets_model.py [out-dir]   (Blender 5 as a Python module, `pip install bpy pillow`)
Writes games/kampung-quest/js/figures/helmet-data.js; with an out-dir also the alignment and clay renders.
Game axes: x = left, y = up, z = forward, metres on the shared head. Blender: (x, -z, y).
"""
import base64
import json
import math
import os
import struct
import sys

import bpy  # first: it brings bmesh and mathutils

import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, "../reference/planes")
DATA = os.path.join(HERE, "../../../games/kampung-quest/js/figures/helmet-data.js")
CY = 1.1242
TAU = math.tau
SLOTS = ["main", "trim", "deep", "lite", "white", "ink", "gold", "hot", "glow", "cream", "steel", "pink", "paw", "lining"]
CLAY = {"main": "#c8322c", "trim": "#f2d230", "deep": "#a32521", "lite": "#58b565", "white": "#fffdf6", "ink": "#2a2024",
        "gold": "#f0b92c", "hot": "#e2481f", "glow": "#ffe27a", "cream": "#f3dfae", "steel": "#b9c0c9", "pink": "#fbd3e2",
        "paw": "#d9518c", "lining": "#3a3038"}
TINT = {"helm_fire": {}, "helm_dragon": {"main": "#3f9a4e", "trim": "#f2a02c"},
        "helm_space": {"main": "#f4f5f7", "trim": "#2f6fd0"}, "helm_cat": {"main": "#ec86b0", "trim": "#5e3f9a"}}


class Part:
    """Faces of one colour slot, collected in game coordinates."""

    def __init__(self):
        self.bm = bmesh.new()

    def grid(self, rows, slot, ring=True, flip=False):
        """Quads between rows of points; a row of one point closes the surface."""
        vs = [[self.bm.verts.new((p[0], -p[2], p[1])) for p in row] for row in rows]
        for a, b in zip(vs, vs[1:]):
            n = max(len(a), len(b))
            for i in range(n if ring else n - 1):
                j = (i + 1) % n
                q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
                q = [v for k, v in enumerate(q) if v not in q[:k]]
                if len(q) > 2:
                    f = self.bm.faces.new(q[::-1] if flip else q)
                    f.material_index = SLOTS.index(slot)
                    f.smooth = True
        return vs

    def cap(self, pts, slot, flip=False, centre=None):
        """A fan over a closed outline."""
        c = centre or tuple(sum(p[e] for p in pts) / len(pts) for e in range(3))
        self.grid([pts, [c]], slot, True, flip)

    def solid(self, make):
        """Points of a closed shape made apart, its faces turned outward, then added."""
        p = Part()
        make(p)
        bmesh.ops.remove_doubles(p.bm, verts=p.bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(p.bm, faces=p.bm.faces)
        self.take(p)

    def take(self, other):
        me = bpy.data.meshes.new("part")
        other.bm.to_mesh(me)
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        other.bm.free()


def ball(P, c, r, slot, seg=12, rings=7):
    def make(p):
        rows = [[(c[0], c[1] + r[1], c[2])]]
        for i in range(1, rings):
            t = i / rings * math.pi
            rows.append([(c[0] + r[0] * math.sin(t) * math.cos(a / seg * TAU), c[1] + r[1] * math.cos(t),
                          c[2] + r[2] * math.sin(t) * math.sin(a / seg * TAU)) for a in range(seg)])
        p.grid(rows + [[(c[0], c[1] - r[1], c[2])]], slot)
    P.solid(make)


def tube(P, path, radii, slot, seg=6, up=(0, 0, 1)):
    """A round bar along a path, closed at both ends."""
    def make(p):
        rows = [[tuple(path[0])]]
        for i, q in enumerate(path):
            a, b = Vector(path[max(0, i - 1)]), Vector(path[min(len(path) - 1, i + 1)])
            d = (b - a).normalized()
            u = d.cross(Vector(up)).normalized()
            v = d.cross(u)
            rows.append([tuple(Vector(q) + (u * math.cos(k / seg * TAU) + v * math.sin(k / seg * TAU)) * radii[i]) for k in range(seg)])
        p.grid(rows + [[tuple(path[-1])]], slot)
    P.solid(make)


def plate(P, outline, place, thick, slot, side=None):
    """A flat shape: `place(x, y, out)` puts an outline point on the helmet, `out` = away from it."""
    front = [place(x, y, thick) for x, y in outline]
    back = [place(x, y, 0) for x, y in outline]

    def make(p):
        p.cap(front, slot)
        p.grid([front, back], side or slot)
        p.cap(back, side or slot, True)
    P.solid(make)


def drum(P, c, r, thick, axis, slot, seg=16, bevel=0.0):
    """A short cylinder round the x or the z axis with an eased edge."""
    def at(q, a, e):
        u, v = q * math.cos(a), q * math.sin(a)
        return (c[0] + e, c[1] + u, c[2] + v) if axis == "x" else (c[0] + u, c[1] + v, c[2] + e)
    h = thick / 2

    def make(p):
        rows = [[at(q, k / seg * TAU, e) for k in range(seg)] for q, e in ((r - bevel, -h), (r, -h + bevel), (r, h - bevel), (r - bevel, h))]
        p.grid([[at(0, 0, -h)]] + rows + [[at(0, 0, h)]], slot)
    P.solid(make)


# ---------- the firefighter's dome ----------
SEG = 28


def dome_point(a, t, off=0.0):
    """On the dome: a = angle from the front, t = 0 rim .. 1 crown (as an angle)."""
    s, c = math.sin(t * math.pi / 2), math.cos(t * math.pi / 2)
    return ((0.285 + off) * c * math.sin(a), CY + 0.05 + (0.27 + off) * s, (0.29 + off) * c * math.cos(a))


def brim_point(a, k, dy, dragon):
    """On the brim: k = 0 at the head .. 1 at the edge."""
    x, z = math.sin(a), math.cos(a)
    r = 0.335 + (0.02 if dragon else 0.03) * max(0, z) + 0.085 * max(0, -z) ** 1.5
    drop = 0.052 - 0.055 * max(0, -z) ** 1.5 - 0.012 * abs(x)
    q = 0.252 + (r - 0.252) * k
    return (x * q, CY + 0.052 + (drop - 0.052) * k + dy, z * q)


def dome(P, dragon):
    ring = [k / SEG * TAU for k in range(SEG)]
    P.grid([[dome_point(a, t) for a in ring] for t in (0.13, 0.3, 0.46, 0.62, 0.77, 0.9)] + [[dome_point(0, 1)]], "main")
    band = lambda t, off: [dome_point(a, t, off) for a in ring]
    seat = lambda a: brim_point(a, 0.036 / (math.hypot(*brim_point(a, 1, 0, dragon)[::2]) - 0.252), -0.006, dragon)
    P.grid([[seat(a) for a in ring], band(0.02, 0.009), band(0.15, 0.009), band(0.15, -0.004)], "trim")
    P.grid([[brim_point(a, k, dy, dragon) for a in ring] for k, dy in ((0, -0.016), (0.93, -0.018), (1.0, -0.009), (0.93, 0), (0, 0))], "main")


def on_front(lean):
    """Place a shape in front of the dome, leaning back."""
    def place(x, y, out):
        return (x, CY + y + 0.27 * out, 0.318 - lean * max(0, y - 0.085) - 1.1 * x * x + out)
    return place


FLAME = [(0, 0.25), (0.02, 0.215), (0.028, 0.225), (0.045, 0.17), (0.03, 0.125), (0, 0.112), (-0.03, 0.125), (-0.045, 0.17), (-0.03, 0.2), (-0.018, 0.19)]


def fire(P):
    dome(P, False)

    def comb(p):
        rows = []
        for v in range(38, 165, 9):
            a = math.radians(v)
            hi = lambda x, r: (x, CY + 0.05 + r * math.sin(a), (r + 0.02) * math.cos(a))
            rows.append([hi(-0.021, 0.262), hi(-0.017, 0.3), hi(0, 0.308), hi(0.017, 0.3), hi(0.021, 0.262)])
        p.grid(rows, "deep")
        p.cap(rows[0], "deep")
        p.cap(rows[-1], "deep", True)
    P.solid(comb)
    place = on_front(0.28)
    side = [(0, 0.29), (0.045, 0.262), (0.085, 0.262), (0.082, 0.17), (0.05, 0.115), (0, 0.085)]
    shield = side + [(-x, y) for x, y in side[::-1][1:-1]]
    plate(P, shield, lambda x, y, o: place(x, y, o - 0.004), 0.016, "gold")
    plate(P, FLAME, lambda x, y, o: place(x, y, o + 0.011), 0.006, "hot")
    plate(P, [(x * 0.5, 0.118 + (y - 0.112) * 0.5) for x, y in FLAME], lambda x, y, o: place(x, y, o + 0.016), 0.005, "glow")
    drum(P, (0.292, CY + 0.135, 0.06), 0.028, 0.12, "z", "ink", 12, 0.004)
    drum(P, (0.292, CY + 0.135, 0.125), 0.036, 0.026, "z", "gold", 12, 0.004)
    drum(P, (0.292, CY + 0.135, 0.137), 0.027, 0.008, "z", "white", 12, 0.002)
    plate(P, [(-0.02, -0.012), (0.02, -0.012), (0.02, 0.012), (-0.02, 0.012)], lambda x, y, o: (0.262 + o, CY + 0.135 + y, 0.06 + x), 0.02, "steel")


def dragon(P):
    dome(P, True)
    ball(P, (0, CY + 0.088, 0.312), (0.165, 0.052, 0.1), "lite", 16, 8)
    for k in (-1, 1):
        ball(P, (k * 0.06, CY + 0.13, 0.372), (0.027, 0.023, 0.026), "lite", 10, 6)
        P.cap([(k * 0.06 + 0.011 * math.cos(a / 8 * TAU), CY + 0.132 + 0.012 * math.sin(a / 8 * TAU), 0.3995) for a in range(8)], "ink")
        for x in (0.045, 0.11):
            z = 0.312 + 0.1 * math.sqrt(1 - (x / 0.165) ** 2) - 0.022
            c = k * x

            def tooth(p, c=c, z=z):
                p.cap([(c - 0.019, CY + 0.06, z + 0.01), (c + 0.019, CY + 0.06, z + 0.01), (c + 0.012, CY + 0.06, z - 0.016), (c - 0.012, CY + 0.06, z - 0.016)], "white", False, (c, CY + 0.01, z))
                p.cap([(c - 0.019, CY + 0.06, z + 0.01), (c + 0.019, CY + 0.06, z + 0.01), (c + 0.012, CY + 0.06, z - 0.016), (c - 0.012, CY + 0.06, z - 0.016)], "white", True)
            P.solid(tooth)
        eye, r = Vector((k * 0.105, CY + 0.262, 0.17)), (0.07, 0.074, 0.066)
        ball(P, eye, r, "white", 12, 7)

        def spot(dx, dy, rx, ry, slot, off, eye=eye, r=r):
            def at(u, v):
                w = math.sqrt(max(0, 1 - (u / r[0]) ** 2 - (v / r[1]) ** 2))
                return (eye[0] + u * off, eye[1] + v * off, eye[2] + r[2] * w * off)
            P.cap([at(dx + rx * math.cos(a / 14 * TAU), dy + ry * math.sin(a / 14 * TAU)) for a in range(14)], slot, False, at(dx, dy))
        spot(-k * 0.012, 0.004, 0.033, 0.038, "ink", 1.025)
        spot(0.004 - k * 0.006, 0.02, 0.011, 0.012, "white", 1.05)
        horn = [(k * (0.205 + 0.075 * t + 0.02 * math.sin(t * 3)), CY + 0.2 + 0.19 * t, -0.01 - 0.055 * t * t) for t in [i / 6 for i in range(7)]]
        fat = [0.036 * (1 - i / 6) + 0.007 for i in range(7)]
        tube(P, horn[:4], fat[:4], "cream", 9)
        tube(P, horn[3:], [fat[3] * 1.05] + fat[4:], "glow", 9)
    for i, v in enumerate((72, 96, 120, 143, 163)):
        a, h = math.radians(v), (0.075, 0.09, 0.085, 0.07, 0.05)[i]
        at = lambda x, r, d: (x, CY + 0.05 + r * math.sin(a + d), (r + 0.018) * math.cos(a + d))
        foot = [at(-0.018, 0.262, 0), at(0, 0.262, -0.17), at(0.018, 0.262, 0), at(0, 0.262, 0.17)]

        def spike(p, foot=foot, tip=at(0, 0.272 + h, 0.09)):
            p.cap(foot, "trim", False, tip)
            p.cap(foot, "trim", True)
        P.solid(spike)


# ---------- the astronaut's globe ----------
LOW = -0.245


def shell_r(dy):
    if dy >= -0.04:
        return 0.335 * math.sqrt(max(0, 1 - ((dy + 0.04) / 0.36) ** 2))
    return 0.335 - 0.026 * max(0, (min(0.26, -dy) - 0.11) / 0.135) ** 2  # clear of the ears (0.316 at -0.12)


def reach(d):
    """How far the shell is from the head centre along a direction."""
    lo, hi = 0.0, 0.7
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if math.hypot(d[0], d[2]) * m < shell_r(d[1] * m) and d[1] * m < 0.32 else (lo, m)
    return lo


def on_shell(x, dy, off=0.0):
    r = shell_r(dy) + off
    return (x, CY + dy, math.sqrt(max(0, r * r - x * x)))


def rounded(w, y0, y1, r, n=5):
    out = []
    for cx, cy, a0 in ((w - r, y1 - r, 0), (-w + r, y1 - r, 90), (-w + r, y0 + r, 180), (w - r, y0 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    # the long top and bottom follow the round of the globe
    top = n
    return out[:top + 1] + [(0.048, y1), (0, y1), (-0.048, y1)] + out[top + 1:3 * (n + 1)] + [(0, y0)] + out[3 * (n + 1):]


HOLE = rounded(0.208, -0.206, 0.14, 0.115)


ROWS = (0, 0.08, 0.17, 0.27, 0.37, 0.48, 0.59, 0.7, 0.81, 0.91)


def globe(P):
    edge = [Vector(on_shell(x * 1.07, -0.015 + (y + 0.015) * 1.08)) - Vector((0, CY, 0)) for x, y in HOLE]
    away = Vector((0, 0.05, -1)).normalized()

    def ring(t, off):
        rows = []
        for e in edge:
            d = e.normalized()
            w = math.acos(max(-1, min(1, d.dot(away))))
            q = (d * math.sin((1 - t) * w) + away * math.sin(t * w)) / math.sin(w)
            q.normalize()
            rows.append(tuple(q * (reach(q) + off) + Vector((0, CY, 0))))
        return rows
    p = Part()
    p.grid([ring(t, 0) for t in ROWS] + [[tuple(away * reach(away) + Vector((0, CY, 0)))]], "main", True, True)
    bmesh.ops.bisect_plane(p.bm, geom=p.bm.verts[:] + p.bm.edges[:] + p.bm.faces[:], plane_co=(0, 0, CY + LOW), plane_no=(0, 0, -1), clear_outer=True, dist=1e-4)
    P.take(p)
    p = Part()
    p.grid([ring(t, -0.013) for t in ROWS[:7] + (0.8,)] + [[tuple(away * (reach(away) - 0.013) + Vector((0, CY, 0)))]], "lining", True)
    bmesh.ops.bisect_plane(p.bm, geom=p.bm.verts[:] + p.bm.edges[:] + p.bm.faces[:], plane_co=(0, 0, CY + LOW), plane_no=(0, 0, -1), clear_outer=True, dist=1e-4)
    P.take(p)
    wide = lambda k, off: [on_shell(x * (1 + 0.14 * k), -0.015 + (y + 0.015) * (1 + 0.16 * k), off) for x, y in HOLE]
    P.grid([wide(0.0, -0.03), wide(0.0, 0.006), wide(0.35, 0.017), wide(0.75, 0.014), wide(1.0, -0.006)], "trim", True, True)
    ring_at = lambda r, y: [(r * math.sin(k / SEG * TAU), CY + y, r * math.cos(k / SEG * TAU)) for k in range(SEG)]
    P.grid([ring_at(r, y) for r, y in ((0.27, -0.268), (0.308, -0.268), (0.326, -0.25), (0.325, -0.228), (0.296, -0.216))], "trim")


def pods(P, body, lid):
    for k in (-1, 1):
        drum(P, (k * 0.344, CY - 0.06, 0), 0.082, 0.042, "x", body, 14, 0.012)
        drum(P, (k * 0.368, CY - 0.06, 0), 0.058, 0.022, "x", lid, 14, 0.006)


def space(P):
    globe(P)
    xs = [i / 5 for i in range(-5, 6)]
    row = lambda y0, bend, off: [on_shell(0.235 * x, y0 - bend * x * x, off * (1 - 0.6 * x * x)) for x in xs]
    P.solid(lambda p: (p.grid([row(0.175, 0.02, -0.004), row(0.172, 0.02, 0.034), row(0.215, 0.034, 0.038), row(0.262, 0.05, 0.03), row(0.268, 0.05, -0.004)], "gold", False),
                       [p.cap([r[e] for r in (row(0.175, 0.02, -0.004), row(0.172, 0.02, 0.034), row(0.215, 0.034, 0.038), row(0.262, 0.05, 0.03), row(0.268, 0.05, -0.004))], "gold") for e in (0, -1)]))
    shine = lambda y: [on_shell(0.235 * x, y - 0.042 * x * x, 0.042) for x in (-0.72, -0.54, -0.36, -0.18, 0.0)]
    P.grid([shine(0.222), shine(0.236)], "glow", False)
    pods(P, "steel", "trim")
    tube(P, [(0.337, CY + 0.01, 0), (0.337, CY + 0.18, -0.015), (0.337, CY + 0.335, -0.03)], [0.009, 0.007, 0.007], "steel", 6)
    star = [((0.052 if i % 2 == 0 else 0.026) * math.sin(i / 10 * TAU), (0.052 if i % 2 == 0 else 0.026) * math.cos(i / 10 * TAU)) for i in range(10)]
    at = lambda x, y, z: (0.337 + x, CY + 0.375 + y, -0.03 + z)

    def twin(p):
        rim = [at(x, y, 0) for x, y in star]
        p.cap(rim, "gold", False, at(0, 0, 0.02))
        p.cap(rim, "gold", True, at(0, 0, -0.02))
    P.solid(twin)


def cat(P):
    globe(P)
    for k in (-1, 1):
        foot = [(k * x, CY + y, z) for x, y, z in ((0.075, 0.255, 0.05), (0.265, 0.13, 0.05), (0.262, 0.13, -0.06), (0.075, 0.255, -0.06))]
        mid = [(k * x, CY + y, z) for x, y, z in ((0.148, 0.325, 0.036), (0.258, 0.26, 0.036), (0.256, 0.26, -0.044), (0.148, 0.325, -0.044))]
        top = [(k * x, CY + y, z) for x, y, z in ((0.222, 0.4, 0.008), (0.246, 0.392, 0.008), (0.246, 0.392, -0.018), (0.222, 0.4, -0.018))]
        P.solid(lambda p: (p.grid([foot, mid, top], "main"), p.cap(top, "main", False, (k * 0.236, CY + 0.41, -0.005)), p.cap(foot, "main", True)))
        # the pink inside, a little in front of the ear's face
        inner = [(0.125, 0.272, 0.05), (0.236, 0.2, 0.05), (0.238, 0.26, 0.0395), (0.232, 0.355, 0.024), (0.165, 0.318, 0.0405)]
        P.solid(lambda p: (p.cap([(k * x, CY + y, z + 0.007) for x, y, z in inner], "pink"), p.cap([(k * x, CY + y, z - 0.01) for x, y, z in inner], "pink", True),
                           p.grid([[(k * x, CY + y, z + 0.007) for x, y, z in inner], [(k * x, CY + y, z - 0.01) for x, y, z in inner]], "pink")))
        for y, d in ((-0.09, 0.018), (-0.12, 0), (-0.15, -0.018)):
            tube(P, [on_shell(k * 0.245, y, 0.004), (k * 0.4, CY + y + d, 0.235)], [0.0065, 0.004], "white", 4, (0, 1, 0))
        for dy, dz, r in ((-0.016, 0, 0.024), (0.022, -0.029, 0.0115), (0.035, 0, 0.0115), (0.022, 0.029, 0.0115)):
            P.solid(lambda p: (p.cap([(k * 0.383, CY - 0.06 + dy + r * math.sin(a / 10 * TAU), dz + r * 1.05 * math.cos(a / 10 * TAU)) for a in range(10)], "paw", False, (k * 0.386, CY - 0.06 + dy, dz)),
                               p.cap([(k * 0.376, CY - 0.06 + dy + r * math.sin(a / 10 * TAU), dz + r * 1.05 * math.cos(a / 10 * TAU)) for a in range(10)], "paw", True)))
    pods(P, "pink", "white")
    tail = [(0.045 * math.sin(t * 5), CY + 0.1 + 0.27 * t, -0.31 - 0.095 * math.sin(t * 3)) for t in [i / 9 for i in range(10)]]
    tube(P, tail, [0.018] * 9 + [0.014], "main", 7, (1, 0, 0))
    ball(P, tail[-1], (0.036, 0.036, 0.036), "gold", 9, 6)


KINDS = {"helm_fire": fire, "helm_dragon": dragon, "helm_space": space, "helm_cat": cat}


# ---------- Blender objects, export, renders ----------
def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1,)


def material(name, hexa):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(hexa)
    b.inputs["Roughness"].default_value = 0.55
    m.use_backface_culling = True
    return m


def build(kind):
    P = Part()
    KINDS[kind](P)
    bmesh.ops.triangulate(P.bm, faces=P.bm.faces[:])
    bmesh.ops.dissolve_degenerate(P.bm, edges=P.bm.edges[:], dist=1e-5)
    me = bpy.data.meshes.new(kind)
    P.bm.to_mesh(me)
    P.bm.free()
    ob = bpy.data.objects.new(kind, me)
    bpy.context.scene.collection.objects.link(ob)
    for s in SLOTS:
        me.materials.append(material(kind + "_" + s, TINT[kind].get(s, CLAY[s])))
    return ob


def export(ob):
    """Points split at hard edges (over 42 degrees) and colour seams; the game smooths the normals over the rest."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    hard = [e for e in bm.edges if len(e.link_faces) == 2 and (e.calc_face_angle(0) > math.radians(42) or e.link_faces[0].material_index != e.link_faces[1].material_index)]
    bmesh.ops.split_edges(bm, edges=hard)
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    points = [round(v * 1e4) for p in bm.verts for v in (p.co.x, p.co.z - CY, -p.co.y)]
    faces = sorted(bm.faces, key=lambda f: f.material_index)
    slots = [0] * len(bm.verts)
    for f in faces:
        for v in f.verts:
            slots[v.index] = f.material_index
    out = {"p": points, "t": [v.index for f in faces for v in f.verts], "s": slots}
    assert max(map(abs, points)) < 32768 and len(slots) < 65536, "does not fit 16 bits"
    bm.free()
    return out


def planes(kind):
    """The house rule: the views as image empties, in place at full scale, the front as the authority."""
    col = bpy.data.collections.new("REFERENCE_IMAGES_" + kind)
    bpy.context.scene.collection.children.link(col)
    for view, turn in (("front", 0), ("side", 90), ("back", 180)):
        path = os.path.join(REF, "%s-%s.png" % (kind, view))
        e = bpy.data.objects.new("REF_%s_%s" % (kind, view), None)
        e.empty_display_type = "IMAGE"
        e.data = bpy.data.images.load(path)
        e.empty_display_size = 1.0  # 1000 px = 1 m; the picture's row 700 is 0.86 m, its middle row 400 is 1.16 m
        e.rotation_euler = (math.pi / 2, 0, math.radians(turn))
        e.location = (0, 0, 1.16)
        e.hide_render = True
        col.objects.link(e)


def stage():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 24
    sc.cycles.use_denoising = False
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.8, 0.9, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.8
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 2.4
    sun.data.angle = 0.3
    sun.rotation_euler = (0.8, 0.2, 0.5)
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 1.0
    sc.camera = cam
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=(0, -0.001, CY))
    head = bpy.context.object
    head.scale = (0.2422, 0.2344, 0.2562)
    head.data.materials.append(material("skin", "#e9b48c"))
    bpy.ops.object.shade_smooth()
    return cam


def shoot(cam, ob, out):
    sc = bpy.context.scene
    for o in sc.collection.objects:
        if o.name in KINDS:
            o.hide_render = o is not ob
    sc.render.resolution_x, sc.render.resolution_y = 500, 400
    for view, yaw, pitch in (("front", 0, 0), ("side", 90, 0), ("back", 180, 0), ("three", 38, 10), ("rear", 215, 18), ("low", 30, -30)):
        a, b = math.radians(yaw), math.radians(pitch)
        d = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)))
        cam.location = Vector((0, 0, 1.16)) + d * 3
        cam.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        sc.render.filepath = os.path.join(out, "%s-%s.png" % (ob.name, view))
        bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    obs = [build(k) for k in KINDS]
    data = {"slots": SLOTS, "pieces": {ob.name: export(ob) for ob in obs}}
    pack = lambda kind, v: base64.b64encode(struct.pack("<%d%s" % (len(v), kind), *v)).decode()
    small = {"slots": SLOTS, "pieces": {k: {"p": pack("h", v["p"]), "t": pack("H", v["t"]), "s": pack("B", v["s"])} for k, v in data["pieces"].items()}}
    text = json.dumps(small, separators=(",", ":"))
    with open(DATA, "w") as f:
        f.write("/* Generated by features/kampung-quest-helmets/models/helmets_model.py: do not edit.\n"
                " * The four helmets (PLAY-031): base64 of p = points (int16, 0.1 mm, from the middle of\n * the shared head), t = triangles (uint16), s = colour slot of a point (uint8). Read by helmets.js. */\n"
                '(function (KQ) {\n  "use strict";\n  const F = (KQ.Figures = KQ.Figures || {});\n  // prettier-ignore\n'
                "  F.HelmetData = " + text + ";\n})((window.KQ = window.KQ || {}));\n")
    for k, v in data["pieces"].items():
        xs = [v["p"][e::3] for e in range(3)]
        print("BW:", k, "tris", len(v["t"]) // 3, "points", len(v["s"]), "size", [(min(q) / 1e4, max(q) / 1e4) for q in xs])
    if len(sys.argv) > 1:
        os.makedirs(sys.argv[1], exist_ok=True)
        for k in KINDS:
            planes(k)
        cam = stage()
        for ob in obs:
            shoot(cam, ob, sys.argv[1])
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(sys.argv[1], "helmets.blend"))


main()
