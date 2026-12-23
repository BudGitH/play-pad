"""Render assets in Blender (Cycles, CPU) as the player will see them: front faces only, baked occlusion off.
    python show.py out.png [--az 35] [--el 18] [--res 900x640] [--fov 35] [--spp 24] name [name ...]
Several names stand side by side. `--sheet` renders each on its own and tiles them."""
import argparse
import importlib
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import envkit  # noqa: E402

LOOK = dict(metal=(0.32, 0.85), chrome=(0.12, 1), gold=(0.28, 1), dome=(0.25, 1), marble=(0.22, 0), terrazzo=(0.35, 0),
            plastic=(0.32, 0), paint=(0.55, 0), glass=(0.05, 0), wood=(0.65, 0), tiles=(0.38, 0), wallTile=(0.18, 0))
NAMED = dict(glass="9fb8c8", hedge="4f7f38", grass="6fa04a", soil="6b4a33", window="5f7d92", windowLit="6f8ea3",
             art="cfd6dc", lamp="fff4dc", leaf="4f8a3a", roof="b5602f", railing="8a9096", pane="5f7d92", neon="b0598f")


def load():
    for f in sorted(os.listdir(os.path.dirname(os.path.abspath(__file__)))):
        if f.endswith("_set.py"):
            importlib.import_module(f[:-3])
    return envkit.REGISTRY


def hexof(mat):
    key, _, c = mat.partition(":")
    c = c.split("=")[-1] if c and key != "art" and key != "artLit" else ""
    return key, c or NAMED.get(key, "d8d4cc")


def lin(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v]


def material(mat, cache={}):
    if mat in cache and cache[mat].name in bpy.data.materials:
        return cache[mat]
    key, h = hexof(mat)
    m = bpy.data.materials.new(mat[:50])
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(h), 1)
    r, mt = LOOK.get(key, (0.8, 0))
    b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = r, mt
    if key in ("lamp", "artLit"):
        b.inputs["Emission Color"].default_value = (*lin(h), 1)
        b.inputs["Emission Strength"].default_value = 1.5 if key == "lamp" else 0.4
    geo, mix, tr = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeMixShader"), n.new("ShaderNodeBsdfTransparent")
    out = n["Material Output"]
    if key == "glass":
        mm = n.new("ShaderNodeMixShader")
        mm.inputs[0].default_value = 0.35
        l.new(n.new("ShaderNodeBsdfTransparent").outputs[0], mm.inputs[1])
        l.new(b.outputs[0], mm.inputs[2])
        l.new(mm.outputs[0], out.inputs[0])
    elif key not in ("railing", "leafCard"):
        l.new(geo.outputs["Backfacing"], mix.inputs[0])
        l.new(b.outputs[0], mix.inputs[1])
        l.new(tr.outputs[0], mix.inputs[2])
        l.new(mix.outputs[0], out.inputs[0])
    cache[mat] = m
    return m


def to_object(m, x=0):
    soup = m.flat()
    mats = sorted({p["mat"] for p in soup})
    pos = np.concatenate([p["pos"].reshape(-1, 3) for p in soup])
    nor = np.concatenate([p["nor"].reshape(-1, 3) for p in soup])
    idx = np.concatenate([np.full(len(p["pos"]), mats.index(p["mat"])) for p in soup])
    me = bpy.data.meshes.new(m.name)
    me.from_pydata([tuple(v) for v in pos], [], [(i, i + 1, i + 2) for i in range(0, len(pos), 3)])
    for k in mats:
        me.materials.append(material(k))
    me.polygons.foreach_set("material_index", idx.astype(np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(len(idx), dtype=bool))
    me.normals_split_custom_set([tuple(n) for n in nor])
    ob = bpy.data.objects.new(m.name, me)
    ob.location.x = x
    bpy.context.scene.collection.objects.link(ob)
    return ob, pos


def stage(res, spp):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device, s.cycles.samples, s.cycles.use_denoising = "CPU", spp, True
    s.cycles.max_bounces, s.cycles.transparent_max_bounces = 4, 12
    s.render.resolution_x, s.render.resolution_y = res
    s.view_settings.view_transform = "AgX"
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.62, 0.75, 0.95, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle = 3.6, 0.03
    sun.rotation_euler = (math.radians(48), math.radians(8), math.radians(-38))
    s.collection.objects.link(sun)
    g = bpy.data.meshes.new("g")
    g.from_pydata([(-400, -400, -0.004), (400, -400, -0.004), (400, 400, -0.004), (-400, 400, -0.004)], [], [(0, 1, 2, 3)])
    g.materials.append(material("concrete:cfcabf"))
    s.collection.objects.link(bpy.data.objects.new("g", g))
    return s


def shoot(names, out, a):
    s = stage(a.res, a.spp)
    reg, x, pts = load(), 0.0, []
    for n in names:
        m = reg[n]()
        soup = m.flat()
        P = np.concatenate([p["pos"].reshape(-1, 3) for p in soup])
        w0, w1 = P[:, 0].min(), P[:, 0].max()
        x += -w0 if pts else 0
        to_object(m, x)
        pts.append(P + [x, 0, 0])
        x += w1 + 0.25 * (w1 - w0) + 0.3
        fine = sum(len(p["pos"]) for p in soup if p["fine"])
        print(f"{n}: {sum(len(p['pos']) for p in soup)} tris ({fine} fine), size {np.round(P.max(0) - P.min(0), 2)}, z0 {P[:, 2].min():.3f}")
    P = np.concatenate(pts)
    c = (P.max(0) + P.min(0)) / 2
    if a.look:
        c = np.array(a.look)
    rad = a.dist or np.linalg.norm(P.max(0) - P.min(0)) / 2 / math.sin(math.radians(a.fov) / 2) * a.zoom
    az, el = math.radians(a.az), math.radians(a.el)
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.angle = math.radians(a.fov)
    cam.data.clip_end = 2000
    cam.location = Vector(c) + d * rad
    if a.ortho:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = max(P[:, 0].max() - P[:, 0].min(), (P[:, 2].max() - P[:, 2].min()) * a.res[0] / a.res[1]) * 1.08
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    s.collection.objects.link(cam)
    s.camera = cam
    s.render.filepath = os.path.abspath(out)
    s.render.image_settings.file_format = "JPEG" if out.endswith("jpg") else "PNG"
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("names", nargs="+")
    ap.add_argument("--az", type=float, default=30)
    ap.add_argument("--el", type=float, default=16)
    ap.add_argument("--fov", type=float, default=32)
    ap.add_argument("--zoom", type=float, default=0.82)
    ap.add_argument("--dist", type=float, default=0)
    ap.add_argument("--look", type=float, nargs=3)
    ap.add_argument("--spp", type=int, default=20)
    ap.add_argument("--ortho", action="store_true")
    ap.add_argument("--res", type=lambda t: tuple(int(v) for v in t.split("x")), default=(900, 620))
    args = ap.parse_args()
    shoot(args.names, args.out, args)
