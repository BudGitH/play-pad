"""Kampung Quest cast remodel - one parametric Blender build for every character.

Clay-pass modelling script (Blender 5.2, headless). Each character is a
parameter set in CAST. The body is ONE metaball family (torso, neck, head,
limbs, fingers, toes, cheeks, nose, ears) so every joint blends softly;
negative elements carve eye sockets and the open grin. Garments are separate
metaball shells cut with planes so hems are straight and clean.

Run: prepend `MODE = 'dani'` (or 'iqbal', 'lineup') and run in Blender.
Coordinates: metres, Z up, character faces -Y, feet on Z = 0.
"""

import math
import os

import bmesh
import bpy
from mathutils import Quaternion, Vector

MODE = globals().get("MODE", "dani")
OUT = os.path.join(os.environ.get("BW_OUT", "/tmp"), "drafts")
TAG = globals().get("TAG", "p3")
SURF = 0.58  # visible radius / metaball radius for an isolated element


def srgb(h):
    """Hex sRGB -> linear RGBA."""
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (*lin, 1.0)


SKIN = "#eea676"
CAST = {
    "dani": dict(height=1.38, head_ratio=3.3, kid=True, top="tank",
                 top_col="#f6cc3a", trim_col="#2c3f80", pocket_col="#8a5a35",
                 bottom="shorts", bottom_col="#7a5b3a", feet="bare"),
    "iqbal": dict(height=1.38, head_ratio=3.3, kid=True, top="henley",
                  top_col="#7fb2e0", trim_col="#6a9ccc", pocket_col="#6fa2d2",
                  bottom="shorts", bottom_col="#2f3d66", feet="bare"),
    "girl": dict(height=1.33, head_ratio=3.3, kid=True, top="longsleeve",
                 top_col="#f4a6c4", trim_col="#e58bb0", pocket_col=None,
                 bottom="skirt", bottom_col="#9b6fb8", feet="shoes",
                 shoe_col="#ffffff", hijab="#f07fae"),
    "kid": dict(height=1.31, head_ratio=3.2, kid=True, top="tee",
                top_col="#5cc28a", trim_col="#4aa877", pocket_col=None,
                bottom="shorts", bottom_col="#3a5a8a", feet="shoes",
                shoe_col="#e04848", hair="#2a1d16"),
    "man": dict(height=1.70, head_ratio=5.0, kid=False, top="tee",
                top_col="#e8e3d6", trim_col="#d8d2c2", pocket_col="#d8d2c2",
                bottom="trousers", bottom_col="#3c4452", feet="shoes",
                shoe_col="#3a2a20", hair="#1e1612"),
    "woman": dict(height=1.58, head_ratio=5.0, kid=False, top="longsleeve",
                  top_col="#3f8f86", trim_col="#357a72", pocket_col=None,
                  bottom="dress", bottom_col="#3f8f86", feet="shoes",
                  shoe_col="#5a3a2a", hijab="#e9d8b4"),
    "elder": dict(height=1.62, head_ratio=5.0, kid=False, top="baju",
                  top_col="#f3efe4", trim_col="#e6dfcc", pocket_col=None,
                  bottom="sarong", bottom_col="#7a2f3a", feet="shoes",
                  shoe_col="#4a3426", songkok="#1d1a1a", beard="#dcdcdc"),
}


# --------------------------------------------------------------- scene utils
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, col, rough=0.5, sss=0.0, emit=0.0, coat=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(col) if isinstance(col, str) else col
    b.inputs["Roughness"].default_value = rough
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.9, 0.35, 0.2)
        b.inputs["Subsurface Scale"].default_value = 0.01
    if emit:
        b.inputs["Emission Color"].default_value = (1, 1, 1, 1)
        b.inputs["Emission Strength"].default_value = emit
    if coat:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.05
    return m


def attr_material(name, attr, col_a, col_b, rough=0.5, sss=0.0, ramp_pos=0.5, constant=True):
    """Two-colour material switched by a per-vertex float attribute."""
    m = material(name, col_a, rough, sss)
    nt = m.node_tree
    a = nt.nodes.new("ShaderNodeAttribute")
    a.attribute_name = attr
    r = nt.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.interpolation = "CONSTANT" if constant else "LINEAR"
    r.color_ramp.elements[0].color = srgb(col_a) if isinstance(col_a, str) else col_a
    r.color_ramp.elements[1].position = ramp_pos
    r.color_ramp.elements[1].color = srgb(col_b) if isinstance(col_b, str) else col_b
    if not constant:
        r.color_ramp.elements[0].position = 0.0
        r.color_ramp.elements[1].position = 1.0
    nt.links.new(a.outputs["Fac"], r.inputs["Fac"])
    nt.links.new(r.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def skin_material():
    """Skin tinted by a colour attribute (rosy cheeks, lips)."""
    m = material("skin", SKIN, rough=0.42, sss=0.12)
    nt = m.node_tree
    v = nt.nodes.new("ShaderNodeVertexColor")
    v.layer_name = "tint"
    nt.links.new(v.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


class Meta:
    """Thin wrapper over a metaball object; one instance = one blend family."""

    def __init__(self, name, res):
        self.mb = bpy.data.metaballs.new(name)
        self.mb.resolution = res
        self.mb.render_resolution = res
        self.mb.threshold = 0.6
        self.ob = bpy.data.objects.new(name, self.mb)
        bpy.context.scene.collection.objects.link(self.ob)

    def ball(self, c, r, neg=False, stiff=2.0):
        e = self.mb.elements.new(type="BALL")
        e.co = c
        e.radius = r / SURF
        e.use_negative = neg
        e.stiffness = stiff
        return e

    def ell(self, c, he, neg=False, rot=None, stiff=2.0):
        m = max(he)
        e = self.mb.elements.new(type="ELLIPSOID")
        e.co = c
        e.radius = m / SURF
        e.size_x, e.size_y, e.size_z = (he[0] / m, he[1] / m, he[2] / m)
        e.use_negative = neg
        e.stiffness = stiff
        if rot:
            e.rotation = rot
        return e

    def cap(self, a, b, r, neg=False, stiff=2.0):
        a, b = Vector(a), Vector(b)
        d = b - a
        e = self.mb.elements.new(type="CAPSULE")
        e.co = (a + b) / 2
        e.radius = r / SURF
        e.size_x = d.length / 2
        e.rotation = Vector((1, 0, 0)).rotation_difference(d.normalized())
        e.use_negative = neg
        e.stiffness = stiff
        return e

    def to_mesh(self, name):
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(self.ob.evaluated_get(dg))
        me.name = name
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        bpy.data.objects.remove(self.ob)
        me.shade_smooth()
        return ob


def new_obj(name, me):
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def sphere(name, c, r, mat, seg=48, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) + Vector(c)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.materials.append(mat)
    return new_obj(name, me)


def cut(ob, co, no):
    """Remove the part of a mesh on the +normal side of a plane."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, clear_outer=True)
    bm.to_mesh(ob.data)
    bm.free()


def cap_of(name, c, r, mat, axis, keep_above, scale=(1, 1, 1)):
    """Sphere cap: keep the part where (p-c).axis > keep_above*r."""
    ob = sphere(name, c, r, mat, 64, scale)
    ax = Vector(axis).normalized()
    cut(ob, Vector(c) + ax * keep_above * r, -ax)
    return ob


def solidify(ob, t, offset=1.0):
    m = ob.modifiers.new("solid", "SOLIDIFY")
    m.thickness = t
    m.offset = offset
    m.use_even_offset = True
    return m


def ray_front(ob, x, z, y0=-2.0):
    """First hit on ob shooting +Y from the front at (x, z)."""
    ok, loc, nor, _ = ob.ray_cast(Vector((x, y0, z)), Vector((0, 1, 0)))
    return (loc, nor) if ok else (None, None)


def curve_tube(name, pts, r, mat):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*q, 1)
    sp.use_smooth = True
    cu.materials.append(mat)
    return new_obj(name, cu)


# --------------------------------------------------------------- proportions
def rig(p):
    """Key landmarks (metres) for a character from height + head ratio."""
    H = p["height"]
    hh = H / p["head_ratio"]  # head height incl. chin
    kid = p["kid"]
    L = {}
    L["H"] = H
    L["hh"] = hh
    L["head_c"] = Vector((0, 0, H - hh * 0.52))
    L["head_r"] = (hh * 0.50, hh * 0.47, hh * 0.52)  # x, y, z half-extents
    L["chin"] = H - hh
    L["neck_top"] = L["chin"] + hh * 0.10
    L["sh_z"] = L["chin"] - hh * (0.20 if kid else 0.30)
    L["sh_x"] = H * (0.095 if kid else 0.115)
    L["crotch"] = H * (0.40 if kid else 0.47)
    L["waist"] = L["crotch"] + (L["sh_z"] - L["crotch"]) * 0.42
    L["hip_x"] = H * (0.055 if kid else 0.060)
    L["arm_len"] = H * (0.36 if kid else 0.35)
    L["arm_r"] = H * (0.028 if kid else 0.026)
    L["leg_r"] = H * (0.042 if kid else 0.036)
    L["torso_w"] = H * (0.095 if kid else 0.105)
    L["torso_d"] = H * (0.068 if kid else 0.068)
    L["foot_len"] = H * (0.105 if kid else 0.15)
    return L


# --------------------------------------------------------------- body
def body_elements(m, L, p, carve=True):
    H, hc, (rx, ry, rz) = L["H"], L["head_c"], L["head_r"]
    kid = p["kid"]
    tw, td = L["torso_w"], L["torso_d"]
    # torso: chest, belly, pelvis
    m.ell((0, 0, L["sh_z"] - 0.03 * H / 1.38), (tw * 0.95, td * 0.92, tw * 0.75))
    m.ell((0, -td * (0.12 if kid else 0.0), L["waist"]), (tw * (0.98 if kid else 0.85), td * (1.05 if kid else 0.9), tw * 0.8))
    m.ell((0, 0, L["crotch"] + tw * 0.45), (tw * 0.95, td * 0.92, tw * 0.62))
    m.cap((0, 0, L["crotch"] - 0.004 * H), (0, 0, L["crotch"] - 0.2 * H), 0.010 * H, neg=True)
    # neck
    m.cap((0, 0.004, L["sh_z"]), (0, 0.006, L["neck_top"]), L["arm_r"] * (1.25 if kid else 1.2))
    # shoulders + T-pose arms (slightly drooped like the sheet)
    for s in (-1, 1):
        sh = Vector((s * L["sh_x"], 0.005, L["sh_z"]))
        el = sh + Vector((s * L["arm_len"] * 0.47, 0, -0.012 * H))
        wr = sh + Vector((s * L["arm_len"] * 0.90, 0, -0.022 * H))
        m.ell(sh, (L["arm_r"] * 1.5, L["arm_r"] * 1.25, L["arm_r"] * 1.2))
        m.cap(sh, wr, L["arm_r"] * 0.84)
        m.ell(sh.lerp(el, 0.45), (L["arm_r"] * 2.2, L["arm_r"] * 0.95, L["arm_r"] * 0.95))
        m.ell(el.lerp(wr, 0.35), (L["arm_r"] * 1.6, L["arm_r"] * 0.82, L["arm_r"] * 0.82))
        hand(m, wr, s, L["arm_r"])
        # legs
        hip = Vector((s * L["hip_x"], 0, L["crotch"] + 0.03 * H))
        kn = Vector((s * L["hip_x"] * 1.02, -0.004, L["crotch"] * 0.50))
        an = Vector((s * L["hip_x"] * 1.04, 0.004, 0.045 * H / 1.38))
        m.cap(hip, an, L["leg_r"] * 0.74)
        m.ell(hip.lerp(kn, 0.45), (L["leg_r"] * 1.0, L["leg_r"] * 1.0, L["leg_r"] * 2.0))
        m.ell(kn.lerp(an, 0.40), (L["leg_r"] * 0.86, L["leg_r"] * 0.9, L["leg_r"] * 1.6))
        foot(m, an, s, L)
    head(m, L, p, carve)


def hand(m, wr, s, ar):
    """Chubby palm + four fingers + thumb, palm down, fingers along +-X."""
    pr = ar * 0.95
    palm = wr + Vector((s * pr * 1.25, 0, -pr * 0.1))
    m.ell(palm, (pr * 1.25, pr * 1.15, pr * 0.62))
    fr = pr * 0.27
    for i, dy in enumerate((-0.72, -0.24, 0.24, 0.72)):
        ln = pr * (1.05, 1.2, 1.12, 0.9)[i]
        a = palm + Vector((s * pr * 1.05, dy * pr * 0.95, 0))
        b = a + Vector((s * ln, dy * pr * 0.25, -pr * 0.12))
        m.cap(a, b, fr, stiff=3.0)
    ta = palm + Vector((s * pr * 0.2, -pr * 1.0, -pr * 0.1))
    m.cap(ta, ta + Vector((s * pr * 0.55, -pr * 0.6, -pr * 0.05)), fr * 1.1, stiff=3.0)


def foot(m, an, s, L):
    fl, r = L["foot_len"], L["leg_r"] * 0.62
    heel = an + Vector((0, 0.01, -an.z + r * 0.95))
    ball = heel + Vector((s * 0.006, -fl * 0.62, -r * 0.05))
    m.cap(heel, ball, r)
    if L.get("shoes"):
        return
    tr = r * 0.30
    for i, dx in enumerate((-0.9, -0.35, 0.15, 0.55, 0.9)):
        k = (1.25, 1.0, 0.9, 0.82, 0.72)[i]
        c = ball + Vector((s * dx * r * 0.85 * -1, -r * 0.95 - (0.25 - abs(dx) * 0.2) * r, -r * 0.35))
        m.ball(c, tr * k, stiff=3.0)


def head(m, L, p, carve):
    hc, (rx, ry, rz) = L["head_c"], L["head_r"]
    kid = p["kid"]
    m.ell(hc, (rx, ry, rz), stiff=2.0)
    # chubby cheeks + jaw
    for s in (-1, 1):
        m.ell(hc + Vector((s * rx * 0.48, -ry * 0.55, -rz * 0.42)), (rx * 0.36, ry * 0.30, rz * 0.30))
    m.ell(hc + Vector((0, -ry * 0.25, -rz * 0.55)), (rx * 0.58, ry * 0.55, rz * 0.40))
    # button nose
    m.ball(hc + Vector((0, -ry * 0.97, -rz * 0.22)), rx * 0.062, stiff=3.0)
    # ears
    for s in (-1, 1):
        ec = hc + Vector((s * rx * 1.0, ry * 0.05, -rz * 0.10))
        m.ell(ec, (rx * 0.15, ry * 0.22, rz * 0.27), stiff=3.0)
        if carve:
            m.ell(ec + Vector((s * rx * 0.06, -ry * 0.07, 0)), (rx * 0.06, ry * 0.10, rz * 0.14), neg=True, stiff=3.0)
    if not carve:
        return
    F = face_frame(L)
    for s in (-1, 1):
        m.ball(F["eye"][s] + Vector((0, 0.010, 0)), F["eye_r"] * 0.92, neg=True, stiff=2.0)
    # open grin: crescent of negative balls, corners up
    for i in range(9):
        t = -1 + 2 * i / 8
        x = t * F["mouth_w"]
        z = F["mouth_z"] + F["mouth_curve"] * t * t
        r = F["mouth_h"] * (1 - 0.70 * t * t)
        m.ball(Vector((x, F["mouth_y"](x, z) + r * 0.25, z)), r, neg=True, stiff=2.5)


def face_frame(L):
    hc, (rx, ry, rz) = L["head_c"], L["head_r"]

    def front_y(x, z):
        u = 1 - (x / rx) ** 2 - ((z - hc.z) / rz) ** 2
        return hc.y - ry * math.sqrt(max(u, 0.02))

    F = {}
    F["eye_r"] = rx * 0.165
    ez = hc.z - rz * 0.02
    ex = rx * 0.36
    F["eye"] = {s: Vector((s * ex, front_y(ex, ez) + F["eye_r"] * 0.50, ez)) for s in (-1, 1)}
    F["brow_z"] = ez + rz * 0.30
    F["mouth_z"] = hc.z - rz * 0.42
    F["mouth_w"] = rx * 0.31
    F["mouth_h"] = rx * 0.085
    F["mouth_curve"] = rz * 0.15
    F["mouth_y"] = front_y
    F["front_y"] = front_y
    return F


def tint_body(ob, L, p):
    """Colour attribute: base skin, rosy cheeks, pinker lips."""
    me = ob.data
    ca = me.color_attributes.new("tint", "FLOAT_COLOR", "POINT")
    base = Vector(srgb(SKIN)[:3])
    rosy = Vector(srgb("#f08a7a")[:3])
    lip = Vector(srgb("#d9786c")[:3])
    hc, (rx, ry, rz) = L["head_c"], L["head_r"]
    F = face_frame(L)
    cheeks = [hc + Vector((s * rx * 0.55, -ry * 0.80, -rz * 0.30)) for s in (-1, 1)]
    for i, v in enumerate(me.vertices):
        c = base.copy()
        for ch in cheeks:
            d = (v.co - ch).length / (rx * 0.24)
            c = c.lerp(rosy, 0.55 * math.exp(-d * d))
        dm = Vector((v.co.x / F["mouth_w"], 0, (v.co.z - F["mouth_z"] - F["mouth_curve"] * (v.co.x / F["mouth_w"]) ** 2) / (F["mouth_h"] * 1.6)))
        if v.co.y < hc.y and dm.length < 1.25:
            c = c.lerp(lip, 0.25 * max(0, 1.25 - dm.length) / 1.25)
        ca.data[i].color = (*c, 1)


def face_parts(body, L, p):
    F = face_frame(L)
    er = F["eye_r"]
    white = material("eye_white", "#fbf8f4", 0.25)
    iris = material("iris", "#4a2a17", 0.15, coat=1.0)
    pupil = material("pupil", "#120a06", 0.1, coat=1.0)
    hi = material("eye_hi", "#ffffff", 0.2, emit=4.0)
    skin = material("skin_plain", SKIN, rough=0.42, sss=0.12)
    lash = material("lash", "#2a1a12", 0.6)
    brow = material("brow", "#3a2418", 0.7)
    dark = material("mouth_in", "#6e2028", 0.6)
    teeth = material("teeth", "#fffdf6", 0.3)
    tongue = material("tongue", "#d85a62", 0.5)
    for s in (-1, 1):
        c = F["eye"][s]
        sc = (1.0, 0.9, 1.12)
        sphere(f"eye{s}", c, er, white, 48, sc)
        look = Vector((s * -0.08, -1, 0.02)).normalized()  # slight inward, camera-facing
        cap_of(f"iris{s}", c, er * 1.006, iris, look, 0.30, sc)
        cap_of(f"pupil{s}", c, er * 1.012, pupil, look, 0.78, sc)
        h1 = c + Vector((s * -er * 0.05 - er * 0.28, -er * 1.02, er * 0.36))
        sphere(f"hi{s}", h1, er * 0.17, hi, 16)
        sphere(f"hi2{s}", c + Vector((er * 0.30, -er * 0.97, -er * 0.30)), er * 0.08, hi, 12)
        # upper lid (skin) with a thin lash line below it
        cap_of(f"lash{s}", c, er * 1.035, lash, (0, -0.55, 1), 0.74, sc)
        # thin, happy, arched brow following the forehead
        pts = []
        for i in range(9):
            t = i / 8
            x = s * (F["eye"][s].x * abs(1) * 0 + abs(c.x) - er * 1.0 + t * er * 2.1)
            z = F["brow_z"] + er * 0.42 * math.sin(math.pi * (0.15 + 0.8 * t)) - er * 0.15 * t
            loc, _ = ray_front(body, x, z)
            y = (loc.y if loc else F["front_y"](x, z)) - 0.0015
            pts.append((x, y, z))
        b = curve_tube(f"brow{s}", pts, er * 0.085, brow)
        b.scale = (1, 1, 1)
    # mouth interior, teeth, tongue sitting in the carved grin
    mz, mw = F["mouth_z"], F["mouth_w"]
    my = F["front_y"](0, mz)
    sphere("mouth_in", (0, my + mw * 0.55, mz + F["mouth_curve"] * 0.25), mw * 0.95, dark, 32, (1.05, 0.55, 0.42))
    sphere("teeth", (0, my + mw * 0.42, mz + F["mouth_h"] * 0.75), mw * 0.85, teeth, 40, (1.0, 0.5, 0.30))
    sphere("tongue", (0, my + mw * 0.45, mz - F["mouth_h"] * 0.9), mw * 0.55, tongue, 24, (1.0, 0.6, 0.22))


# --------------------------------------------------------------- garments
def torso_shell(m, L, grow, scoop=True):
    tw, td, H = L["torso_w"], L["torso_d"], L["H"]
    m.ell((0, 0, L["sh_z"] - 0.03 * H / 1.38), (tw * 0.95 + grow, td * 0.92 + grow, tw * 0.75 + grow))
    m.ell((0, -td * 0.12, L["waist"]), (tw * 0.98 + grow * 1.6, td * 1.05 + grow * 1.6, tw * 0.8 + grow))
    m.ell((0, 0, L["crotch"] + tw * 0.45), (tw * 0.95 + grow * 1.8, td * 0.92 + grow * 1.6, tw * 0.62 + grow))
    for s in (-1, 1):
        sh = Vector((s * L["sh_x"], 0.005, L["sh_z"]))
        m.ell(sh, (L["arm_r"] * 1.5 + grow, L["arm_r"] * 1.25 + grow, L["arm_r"] * 1.2 + grow))


def sleeve(m, L, grow, frac):
    for s in (-1, 1):
        sh = Vector((s * L["sh_x"], 0.005, L["sh_z"]))
        el = sh + Vector((s * L["arm_len"] * 0.47, 0, -0.012 * L["H"]))
        wr = sh + Vector((s * L["arm_len"] * 0.90, 0, -0.022 * L["H"]))
        if frac <= 0.5:
            end = sh.lerp(el, frac / 0.5)
            m.cap(sh, end, L["arm_r"] * 1.05 + grow * 1.6)
        else:
            m.cap(sh, el, L["arm_r"] * 1.05 + grow * 1.6)
            m.cap(el, el.lerp(wr, (frac - 0.5) / 0.4), L["arm_r"] * 0.9 + grow * 1.4)


def build_top(L, p):
    H = L["H"]
    g = 0.014 * H / 1.38
    m = Meta("Top", 0.006 * H / 1.38)
    torso_shell(m, L, g)
    kind = p["top"]
    if kind in ("tee", "henley"):
        sleeve(m, L, g, 0.38)
    elif kind in ("longsleeve", "baju"):
        sleeve(m, L, g, 0.88)
    ob = m.to_mesh("top")
    if kind == "tank":
        sx = L["sh_x"]
        bool_cut(ob, [((0, 0, L["sh_z"] + 0.04 * H), 0.052 * H, 0.068 * H),
                      ((sx + 0.052 * H, 0, L["sh_z"] - 0.012 * H), 0.064 * H, 0.072 * H),
                      ((-sx - 0.052 * H, 0, L["sh_z"] - 0.012 * H), 0.064 * H, 0.072 * H)])
    else:
        bool_cut(ob, [((0, 0, L["sh_z"] + 0.06 * H), 0.045 * H, 0.05 * H)])
    hem = L["crotch"] + (0.06 if p["kid"] else 0.02) * H
    if kind == "baju":
        hem = L["crotch"] - 0.03 * H
    if p["bottom"] == "dress":
        hem = L["waist"] - 0.02 * H
    cut(ob, (0, 0, hem), (0, 0, -1))
    cut(ob, (0, 0, L["neck_top"] + 0.01 * H), (0, 0, 1))
    if kind in ("tee", "henley"):
        f = 0.38
        for s in (-1, 1):
            sh = Vector((s * L["sh_x"], 0, L["sh_z"]))
            cut(ob, sh + Vector((s * L["arm_len"] * f * 0.9, 0, 0)), Vector((s, 0, 0)))
    if kind in ("longsleeve", "baju"):
        for s in (-1, 1):
            cut(ob, Vector((s * (L["sh_x"] + L["arm_len"] * 0.80), 0, 0)), Vector((s, 0, 0)))
    trim_attr(ob, 0.011 * H / 1.38 if kind == "tank" else 0.007 * H / 1.38, hem + 0.02 * H)
    ob.data.materials.append(attr_material(f"top_{p['top_col']}", "trim", p["trim_col"], p["top_col"], 0.8))
    solidify(ob, 0.0035, 1.0)
    if p.get("pocket_col"):
        pocket(ob, L, p)
    if kind == "henley":
        placket(ob, L, p)
    return ob


def bool_cut(ob, cutters, y_max=None):
    """Cut front-to-back elliptic holes (necklines, armholes, face opening).

    Faces inside an ellipse (in the XZ plane) are deleted, then the new rim
    is snapped onto the ellipse so the hem line is a clean curve. With
    y_max only faces in front of that depth are cut.
    """
    bm = bmesh.new()
    bm.from_mesh(ob.data)

    def ell_d(co, c, rx, rz):
        return math.hypot((co.x - c[0]) / rx, (co.z - c[2]) / rz)

    kill = []
    for f in bm.faces:
        m = f.calc_center_median()
        if y_max is not None and m.y > y_max:
            continue
        if any(ell_d(m, c, rx, rz) < 1.0 for c, rx, rz in cutters):
            kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    for v in bm.verts:
        if not v.is_boundary:
            continue
        best = None
        for c, rx, rz in cutters:
            d = ell_d(v.co, c, rx, rz)
            if abs(d - 1) < 0.3 and (best is None or abs(d - 1) < best[0]):
                best = (abs(d - 1), c, rx, rz, d)
        if best:
            _, c, rx, rz, d = best
            v.co.x = c[0] + (v.co.x - c[0]) / d
            v.co.z = c[2] + (v.co.z - c[2]) / d
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.shade_smooth()


def trim_attr(ob, width, min_z=-1.0):
    """Float attribute = 1 within `width` (geodesic-ish) of any open edge."""
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    dist = {v.index: 1e9 for v in bm.verts}
    front = [v for v in bm.verts if v.is_boundary and v.co.z > min_z]
    for v in front:
        dist[v.index] = 0.0
    # Dijkstra-lite (few relaxation sweeps are enough for a thin band)
    import heapq
    h = [(0.0, v.index) for v in front]
    heapq.heapify(h)
    while h:
        d, i = heapq.heappop(h)
        if d > dist[i] or d > width * 1.5:
            continue
        v = bm.verts[i]
        for e in v.link_edges:
            o = e.other_vert(v)
            nd = d + e.calc_length()
            if nd < dist[o.index]:
                dist[o.index] = nd
                heapq.heappush(h, (nd, o.index))
    bm.free()
    at = me.attributes.new("trim", "FLOAT", "POINT")
    for i in range(len(me.vertices)):
        at.data[i].value = min(dist[i] / width, 2.0) / 2.0


def pocket(top, L, p):
    H = L["H"]
    x, z = 0.42 * L["torso_w"], L["sh_z"] - 0.085 * H
    loc, nor = ray_front(top, x, z)
    if loc is None:
        return
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    w, h_ = 0.048 * H / 1.38, 0.052 * H / 1.38
    for v in bm.verts:
        v.co = Vector((v.co.x * w, v.co.y * 0.004, v.co.z * h_))
    me = bpy.data.meshes.new("pocket")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material(f"pocket_{p['pocket_col']}", p["pocket_col"], 0.85))
    ob = new_obj("pocket", me)
    ob.location = loc + Vector((0, -0.004, 0))
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = Vector((0, -1, 0)).rotation_difference(nor)
    bv = ob.modifiers.new("bev", "BEVEL")
    bv.width = 0.0018
    bv.segments = 3


def placket(top, L, p):
    H = L["H"]
    btn = material("button", "#f5f5f0", 0.3)
    for i in range(3):
        z = L["neck_top"] - 0.03 * H - i * 0.022 * H
        loc, nor = ray_front(top, 0.0, z)
        if loc is not None:
            sphere(f"btn{i}", loc + Vector((0, -0.003, 0)), 0.0045 * H / 1.38, btn, 16, (1, 0.5, 1))


def build_bottom(L, p):
    H = L["H"]
    g = 0.015 * H / 1.38
    kind = p["bottom"]
    m = Meta("Bottom", 0.006 * H / 1.38)
    tw, td = L["torso_w"], L["torso_d"]
    m.ell((0, -td * 0.08, L["waist"] - 0.01 * H), (tw * 0.98 + g, td * 1.0 + g, tw * 0.6))
    m.ell((0, 0, L["crotch"] + tw * 0.45), (tw * 0.95 + g * 1.4, td * 0.92 + g * 1.4, tw * 0.62 + g))
    if kind not in ("skirt", "dress", "sarong"):
        m.cap((0, -0.05 * H, L["crotch"] - 0.002 * H), (0, 0.05 * H, L["crotch"] - 0.002 * H), 0.003 * H, neg=True)
        m.cap((0, 0, L["crotch"] - 0.006 * H), (0, 0, L["crotch"] - 0.2 * H), 0.024 * H, neg=True, stiff=3.0)
    if kind in ("skirt", "dress", "sarong"):
        bot = 0.03 * H
        m.cap((0, 0, L["crotch"] + tw * 0.3), (0, 0, bot + 0.05 * H), tw * 1.02 + g * 2)
        ob = m.to_mesh("bottom")
        cut(ob, (0, 0, bot), (0, 0, -1))
    else:
        long_ = kind == "trousers"
        for s in (-1, 1):
            hip = Vector((s * L["hip_x"], 0, L["crotch"] + 0.03 * H))
            kn = Vector((s * L["hip_x"] * 1.02, -0.004, L["crotch"] * 0.50))
            an = Vector((s * L["hip_x"] * 1.04, 0.004, 0.06 * H))
            m.cap(hip, kn + Vector((s * 0.012 * H, 0, 0)), L["leg_r"] * 0.95 + g * (1.0 if not long_ else 1.2))
            if long_:
                m.cap(kn, an, L["leg_r"] * 0.85 + g * 1.4)
        ob = m.to_mesh("bottom")
        hem = (L["crotch"] - 0.085 * H) if not long_ else 0.055 * H
        cut(ob, (0, 0, hem), (0, 0, -1))
    top = L["waist"] + (0.03 if kind != "dress" else 0.0) * H
    cut(ob, (0, 0, top), (0, 0, 1))
    ob.data.materials.append(material(f"bottom_{p['bottom_col']}", p["bottom_col"], 0.9))
    solidify(ob, 0.0035, 1.0)
    return ob



# --------------------------------------------------------------- extras
def build_extras(L, p):
    """Hair, hijab, songkok and shoes: separate shells over the shared body."""
    H, hc, (rx, ry, rz) = L["H"], L["head_c"], L["head_r"]
    if p.get("hair"):
        m = Meta("Hair", 0.005 * H / 1.38)
        m.ell(hc + Vector((0, 0.006, 0.01)), (rx + 0.010, ry + 0.012, rz + 0.010))
        ob = m.to_mesh("hair")
        cut(ob, (0, hc.y - ry * 0.5, hc.z + rz * 0.42), Vector((0, -0.75, -1)).normalized())
        cut(ob, (0, hc.y, hc.z - rz * 0.25), Vector((0, 0.15, -1)).normalized())
        for s in (-1, 1):
            cut(ob, (s * rx * 0.86, 0, hc.z - rz * 0.05), Vector((s, -0.2, -0.9)).normalized())
        ob.data.materials.append(material("hair_" + p["hair"], p["hair"], 0.7))
        solidify(ob, 0.003, 1.0)
    if p.get("hijab"):
        m = Meta("Hijab", 0.006 * H / 1.38)
        m.ell(hc + Vector((0, 0.008, 0.012)), (rx * 1.14, ry * 1.12, rz * 1.06))
        m.cap((0, 0.004, L["sh_z"]), (0, 0.006, L["neck_top"]), L["arm_r"] * 1.25 + 0.022 * H)
        m.ell((0, 0.0, L["sh_z"] - 0.01 * H), (L["torso_w"] * 1.12, L["torso_d"] * 1.25, 0.075 * H))
        ob = m.to_mesh("hijab")
        bool_cut(ob, [((0, 0, hc.z - rz * 0.12), rx * 0.74, rz * 0.78)], y_max=hc.y - ry * 0.25)
        cut(ob, (0, 0, L["sh_z"] - 0.07 * H), (0, 0, -1))
        ob.data.materials.append(material("hijab_" + p["hijab"], p["hijab"], 0.85))
        solidify(ob, 0.004, 1.0)
    if p.get("songkok"):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=rx * 0.86, radius2=rx * 0.82, depth=rz * 0.55)
        me = bpy.data.meshes.new("songkok")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(material("songkok", p["songkok"], 0.6))
        ob = new_obj("songkok", me)
        ob.scale = (1, ry / rx, 1)
        ob.location = hc + Vector((0, 0.01, rz * 0.62))
        ob.rotation_euler = (math.radians(-6), 0, 0)
        bv = ob.modifiers.new("bev", "BEVEL")
        bv.width = 0.006
        bv.segments = 3
    if p["feet"] == "shoes":
        m = Meta("Shoes", 0.005 * H / 1.38)
        fl, r = L["foot_len"], L["leg_r"] * 0.62
        for s in (-1, 1):
            an = Vector((s * L["hip_x"] * 1.04, 0.004, 0.045 * H / 1.38))
            heel = an + Vector((0, 0.01, -an.z + r * 0.95))
            ball = heel + Vector((s * 0.006, -fl * 0.62, -r * 0.05))
            m.cap(heel, ball + Vector((0, -r * 0.5, 0)), r + 0.008 * H)
        ob = m.to_mesh("shoes")
        cut(ob, (0, 0, 0.06 * H), (0, 0.3, 1))
        cut(ob, (0, 0, 0.0), (0, 0, -1))
        ob.data.materials.append(material("shoe_" + p["shoe_col"], p["shoe_col"], 0.45))


# --------------------------------------------------------------- character
def build(name, x_off=0.0, rot_z=0.0):
    p = CAST[name]
    L = rig(p)
    L["shoes"] = p["feet"] == "shoes"
    H = L["H"]
    m = Meta("Body", 0.0045 * H / 1.38)
    body_elements(m, L, p)
    body = m.to_mesh(f"{name}_body")
    sm = body.modifiers.new("smooth", "SMOOTH")
    sm.factor = 0.6
    sm.iterations = 6
    tint_body(body, L, p)
    body.data.materials.append(skin_material())
    parts = [body]
    before = set(bpy.data.objects)
    face_parts(body, L, p)
    top = build_top(L, p)
    bottom = build_bottom(L, p)
    build_extras(L, p)
    parts += [o for o in bpy.data.objects if o not in before and o is not body]
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    for o in set(parts):
        if o.parent is None and o is not root:
            o.parent = root
    root.location = (x_off, 0, 0)
    root.rotation_euler = (0, 0, rot_z)
    return root


# --------------------------------------------------------------- stage
def stage(ortho, cz, res=(1200, 900)):
    sc = bpy.context.scene
    try:
        sc.render.engine = "BLENDER_EEVEE"
    except TypeError:
        sc.render.engine = "BLENDER_EEVEE_NEXT"
    sc.eevee.taa_render_samples = 16
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.render.film_transparent = False
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = srgb("#b9dcf7")
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.85
    sc.world = w
    sun = bpy.data.lights.new("key", "SUN")
    sun.energy = 2.6
    sun.angle = math.radians(12)
    ko = bpy.data.objects.new("key", sun)
    ko.rotation_euler = (math.radians(50), math.radians(-18), math.radians(-28))
    sc.collection.objects.link(ko)
    fill = bpy.data.lights.new("fill", "AREA")
    fill.energy = 180
    fill.size = 3
    fo = bpy.data.objects.new("fill", fill)
    fo.location = (2.5, -3, 1.6)
    fo.rotation_euler = (math.radians(70), 0, math.radians(40))
    sc.collection.objects.link(fo)
    rim = bpy.data.lights.new("rim", "AREA")
    rim.energy = 120
    rim.size = 2
    ro = bpy.data.objects.new("rim", rim)
    ro.location = (-1.5, 3, 2.2)
    ro.rotation_euler = (math.radians(-60), 0, math.radians(200))
    sc.collection.objects.link(ro)
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = ortho
    co = bpy.data.objects.new("cam", cam)
    co.location = (0, -6, cz)
    co.rotation_euler = (math.radians(90), 0, 0)
    sc.collection.objects.link(co)
    sc.camera = co
    return co


def shoot(fname):
    os.makedirs(OUT, exist_ok=True)
    bpy.context.scene.render.filepath = os.path.join(OUT, fname)
    bpy.ops.render.render(write_still=True)


def run():
    reset()
    if MODE in CAST:
        root = build(MODE)
        H = CAST[MODE]["height"]
        stage(H * 1.45, H * 0.52)
        for view, rz in (("front", 0), ("q34", math.radians(-35)), ("side", math.radians(-90))):
            root.rotation_euler = (0, 0, rz)
            shoot(f"{MODE}_{TAG}_{view}.png")
        # face close-up
        cam = bpy.context.scene.camera
        root.rotation_euler = (0, 0, 0)
        cam.data.ortho_scale = H * 0.42
        cam.location.z = rig(CAST[MODE])["head_c"].z - 0.02
        shoot(f"{MODE}_{TAG}_face.png")
    elif MODE == "lineup":
        names = globals().get("NAMES", list(CAST))
        x = 0.0
        roots = []
        for n in names:
            hs = CAST[n]["height"] * 0.56
            roots.append(build(n, x + hs))
            x += 2 * hs
        for r in roots:
            r.location.x -= x / 2
        stage(x * 1.02, x * 1.02 * 700 / 2400 / 2 - 0.05, (2400, 700))
        for view, rz in (("front", 0), ("q34", math.radians(-35)), ("side", math.radians(-90))):
            for r in roots:
                r.rotation_euler = (0, 0, rz)
            shoot(f"lineup_{TAG}_{view}.png")


run()
