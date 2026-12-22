"""Orthographic check of the drawn villagers against the reference sheet, in Blender.

Each sheet view is loaded as an image plane: one uniform scale per figure (its height), feet on the ground line,
front view as the authority. The mesh is what the game draws (tools/export.mjs). Writes one row per character:
sheet front | model front | overlay | sheet side | model side | overlay.
Run: python3 models/compare.py <sheet.png> <export-dir> <out.png>      (the sheet itself is not in the repo)
"""
import json, os, re, sys, tempfile
import bpy, numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
SHEET, EXP, OUT = sys.argv[1:4]
TR = json.load(open(os.path.join(HERE, "traces.json")))
FIT = open(os.path.join(HERE, "../tools/fit.mjs")).read()
W, H, WIDE = 330, 330, 1.72
LOOK = dict(ling="ling_kurung", samad="samad_jacket", adi="adi_kite", tokwan="tokwan_baju", veer="veer_blue",
            faiz="faiz_argyle", suri="suri_flower", hadi="hadi_raglan", bakri="bakri_vest", zaki="zaki_red")


def person(name):
    """What fit.mjs knows of one person: the trace, the height and the rows of the hips."""
    s = re.search(r"\n  %s: \{(.*?)\n  \}" % name, FIT, re.S).group(1)
    num = lambda k: re.search(r"\b%s: ([\d.]+)" % k, s)
    y = [float(v) for v in re.search(r"\by: \[(.*?)\]", s).group(1).split(",")]
    t = re.search(r't: "(\w+)"', s).group(1)
    return t, float(num("h").group(1)), y, num("top") and float(num("top").group(1))


def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.samples = 12; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    wd = bpy.data.worlds.new("w"); sc.world = wd; wd.use_nodes = True
    wd.node_tree.nodes["Background"].inputs[1].default_value = .9
    wd.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
    l = bpy.data.lights.new("s", "SUN"); l.energy = 1.3; l.angle = .4
    o = bpy.data.objects.new("s", l); o.rotation_euler = (.9, .2, .5); sc.collection.objects.link(o)
    return sc


def figure(sc, name):
    """The exported mesh, metres, feet at z = 0, facing -Y."""
    m = json.load(open(f"{EXP}/{name}.json"))
    p = np.array(m["position"]).reshape(-1, 3)[:, [0, 2, 1]] * [1, -1, 1]
    t = np.array(m["index"]).reshape(-1, 3)
    me = bpy.data.meshes.new(name); me.from_pydata(p.tolist(), [], t.tolist())
    li = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", li)
    uv = np.array(m["uv"]).reshape(-1, 2)
    if not m["flip"]: uv[:, 1] = 1 - uv[:, 1]
    me.uv_layers.new().data.foreach_set("uv", uv[li].ravel())
    c = np.concatenate([np.array(m["color"]).reshape(-1, 3), np.ones((len(p), 1))], 1)
    me.color_attributes.new("c", "FLOAT_COLOR", "POINT").data.foreach_set("color", c.ravel())
    n = np.array(m["normal"]).reshape(-1, 3)[:, [0, 2, 1]] * [1, -1, 1]
    me.normals_split_custom_set_from_vertices(n.tolist())
    mt = bpy.data.materials.new(name); mt.use_nodes = True; nt = mt.node_tree
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = bpy.data.images.load(os.path.abspath(f"{EXP}/{name}.png"))
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "c"
    mul = nt.nodes.new("ShaderNodeVectorMath"); mul.operation = "MULTIPLY"
    bs = nt.nodes["Principled BSDF"]; bs.inputs["Roughness"].default_value = .75
    nt.links.new(tex.outputs[0], mul.inputs[0]); nt.links.new(at.outputs[0], mul.inputs[1])
    nt.links.new(mul.outputs[0], bs.inputs["Base Color"])
    me.materials.append(mt)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    return o


def plane(sc, view, px, cx, gy, size):
    """The whole sheet as one plane, scaled uniformly, moved so (cx, gy) lands on the origin."""
    iw, ih = size
    x0, x1, z0, z1 = -cx / px, (iw - cx) / px, (gy - ih) / px, gy / px
    q = [(x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1)]
    if view == "side": q = [(0, x, z) for x, _, z in q]
    me = bpy.data.meshes.new(view); me.from_pydata(q, [], [(0, 1, 2, 3)])
    me.uv_layers.new().data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    mt = bpy.data.materials.new(view); mt.use_nodes = True; nt = mt.node_tree
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = bpy.data.images.load(os.path.abspath(SHEET), check_existing=True)
    em = nt.nodes.new("ShaderNodeEmission"); nt.links.new(tex.outputs[0], em.inputs[0])
    nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs[0]); me.materials.append(mt)
    o = bpy.data.objects.new("sheet_" + view, me); sc.collection.objects.link(o)
    return o


def camera(sc, view):
    c = bpy.data.cameras.new(view); c.type = "ORTHO"; c.ortho_scale = WIDE
    o = bpy.data.objects.new("cam_" + view, c); sc.collection.objects.link(o)
    d = Vector((0, -1, 0) if view == "front" else (1, 0, 0))
    o.location = d * 6 + Vector((0, 0, .78)); o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    return o


def shot(sc, cam, show, every):
    for o in every: o.hide_render = o is not show
    sc.camera = cam
    f = os.path.join(tempfile.gettempdir(), "kqv.png"); sc.render.filepath = f
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f); a = np.array(im.pixels[:]).reshape(H, W, 4)[::-1]; bpy.data.images.remove(im)
    a[..., :3] = a[..., :3] * a[..., 3:] + (1 - a[..., 3:]) * .93  # on light grey
    return a[..., :3]


def row(name, look):
    sc = scene()
    t, h, y, top = person(name)
    T = TR[t]; px = (top or len(T["front"])) / h
    size = tuple(bpy.data.images.load(os.path.abspath(SHEET)).size)
    fx, fy = T["at"]["front"]; sx, sy = T["at"]["side"]
    mid = np.mean([(r[0][0] + r[-1][1]) / 2 for r in T["side"][int(y[1]):int(y[2])]]) + .03 * px
    m = figure(sc, look)
    planes = dict(front=plane(sc, "front", px, fx + T["cx"], fy, size), side=plane(sc, "side", px, sx + mid, sy, size))
    every = [m, *planes.values()]; out = []
    for v in ("front", "side"):
        cam = camera(sc, v)
        a, b = shot(sc, cam, planes[v], every), shot(sc, cam, m, every)
        out += [a, b, (a + b) / 2]
    if len(sys.argv) > 4:
        for o in every: o.hide_render = False
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.abspath(sys.argv[4]), name + ".blend"))
    return np.concatenate(out, 1)


rows = [row(n, l) for n, l in LOOK.items()]
a = np.concatenate(rows, 0)
im = bpy.data.images.new("out", a.shape[1], a.shape[0])
im.pixels.foreach_set(np.concatenate([a, np.ones(a.shape[:2] + (1,))], 2)[::-1].astype(np.float32).ravel())
im.filepath_raw = os.path.abspath(OUT); im.file_format = "PNG"; im.save()
