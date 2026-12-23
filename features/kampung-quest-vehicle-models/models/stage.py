"""stage: put a vkit Mesh into Blender, light it, render it and measure it (PLAY-032).

Purpose: the check side of the modelling recipe: reference image planes, clay and colour
         renders with Cycles on the CPU, and a measured outline error per view.
"""

import math
import os

import bpy
import cv2
import numpy as np

# name: (colour, roughness, metallic, coat, extra)
LOOKS = {
    "paint": ((0.10, 0.20, 0.42), 0.32, 0.35, 1.0, {}),
    "paint2": ((0.8, 0.8, 0.8), 0.35, 0.2, 0.8, {}),
    "white": ((0.80, 0.80, 0.79), 0.35, 0.0, 0.6, {}),
    "black": ((0.012, 0.012, 0.014), 0.16, 0.0, 0.6, {}),
    "matte": ((0.03, 0.03, 0.032), 0.6, 0.0, 0.0, {}),
    "gap": ((0.004, 0.004, 0.005), 0.8, 0.0, 0.0, {}),
    "rubber": ((0.022, 0.022, 0.023), 0.75, 0.0, 0.0, {}),
    "chrome": ((0.85, 0.85, 0.87), 0.12, 1.0, 0.0, {}),
    "silver": ((0.62, 0.63, 0.65), 0.28, 0.9, 0.0, {}),
    "gun": ((0.10, 0.10, 0.11), 0.35, 0.7, 0.0, {}),
    "gold": ((0.72, 0.48, 0.05), 0.25, 0.9, 0.0, {}),
    "glass": ((0.030, 0.038, 0.045), 0.05, 0.0, 1.0, {"alpha": 0.72}),
    "tint": ((0.05, 0.06, 0.07), 0.05, 0.0, 1.0, {"alpha": 0.52}),
    "clear": ((0.75, 0.80, 0.85), 0.05, 0.0, 1.0, {"alpha": 0.28}),
    "lens": ((0.55, 0.58, 0.62), 0.08, 0.2, 1.0, {}),
    "lampdark": ((0.02, 0.022, 0.028), 0.08, 0.0, 1.0, {}),
    "drl": ((1.0, 1.0, 1.0), 0.3, 0.0, 0.0, {"glow": 1.6}),
    "red": ((0.62, 0.01, 0.012), 0.12, 0.0, 1.0, {"glow": 0.25}),
    "darkred": ((0.10, 0.004, 0.008), 0.1, 0.0, 1.0, {}),
    "amber": ((0.95, 0.28, 0.01), 0.15, 0.0, 1.0, {"glow": 0.2}),
    "seat": ((0.05, 0.05, 0.055), 0.7, 0.0, 0.0, {}),
    "trim": ((0.035, 0.036, 0.04), 0.65, 0.0, 0.0, {}),
    "steel": ((0.30, 0.27, 0.23), 0.35, 0.9, 0.0, {}),
    "yellow": ((0.9, 0.55, 0.02), 0.4, 0.0, 0.0, {}),
    "fabric": ((0.44, 0.44, 0.46), 0.5, 0.15, 0.0, {}),
    "fold": ((0.09, 0.09, 0.10), 0.7, 0.0, 0.0, {}),
    "blue": ((0.0, 0.18, 0.75), 0.3, 0.2, 1.0, {}),
    "decal": ((1, 1, 1), 0.4, 0.0, 0.0, {}),
    "led": ((1, 1, 1), 0.4, 0.0, 0.0, {"glow": 1.2}),
}
AXES = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # game (x, y, z) -> Blender (x, -z, y)


def fresh():
    """An empty scene."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, override=None, clay=False, atlas=None):
    """One Principled material per slot name."""
    key = ("clay_" if clay else "") + name
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    colour, rough, metal, coat, extra = LOOKS[name]
    if override and name in override:
        colour = override[name]
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    node = mat.node_tree.nodes["Principled BSDF"]
    if clay:
        shade = {"glass": 0.22, "black": 0.3, "matte": 0.3, "rubber": 0.28, "gap": 0.06, "lampdark": 0.25}.get(name, 0.62)
        node.inputs["Base Color"].default_value = (shade, shade, shade * 1.02, 1)
        node.inputs["Roughness"].default_value = 0.42
        return mat
    node.inputs["Base Color"].default_value = (*colour, 1)
    node.inputs["Roughness"].default_value = rough
    node.inputs["Metallic"].default_value = metal
    node.inputs["Coat Weight"].default_value = coat
    node.inputs["Coat Roughness"].default_value = 0.04
    if "alpha" in extra:
        node.inputs["Alpha"].default_value = extra["alpha"]
    if "glow" in extra:
        node.inputs["Emission Color"].default_value = (*colour, 1)
        node.inputs["Emission Strength"].default_value = extra["glow"]
    if name in ("decal", "led") and atlas:
        tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(atlas)
        mat.node_tree.links.new(tex.outputs["Color"], node.inputs["Base Color"])
        mat.node_tree.links.new(tex.outputs["Alpha"], node.inputs["Alpha"])
        if name == "led":  # the sign shines in its own colours
            mat.node_tree.links.new(tex.outputs["Color"], node.inputs["Emission Color"])
    return mat


def load(mesh, name="Vehicle", override=None, clay=False, atlas=None):
    """Make a Blender object from a Mesh, keeping its normals."""
    p, n, u, m, _ = mesh.arrays()
    ob = bpy.data.objects.new(name, bpy.data.meshes.new(name))
    bpy.context.scene.collection.objects.link(ob)
    me = ob.data
    me.from_pydata((p.reshape(-1, 3) @ AXES.T).tolist(), [], np.arange(len(p) * 3).reshape(-1, 3).tolist())
    names = sorted(set(m.tolist()))
    for slot in names:
        me.materials.append(material(slot, override, clay, atlas))
    me.polygons.foreach_set("material_index", [names.index(x) for x in m])
    me.polygons.foreach_set("use_smooth", [True] * len(p))
    layer = me.uv_layers.new(name="uv")
    layer.data.foreach_set("uv", (u * (1, -1) + (0, 1)).reshape(-1))  # atlas rows count down, Blender's count up
    me.normals_split_custom_set((n.reshape(-1, 3) @ AXES.T).tolist())
    me.update()
    return ob


def studio(ground=True, strength=1.0):
    """A bright studio: soft sky, two long strip lights, a pale floor."""
    scene = bpy.context.scene
    world = bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    bg = nodes["Background"]
    ramp = nodes.new("ShaderNodeValToRGB")
    split = nodes.new("ShaderNodeSeparateXYZ")
    coord = nodes.new("ShaderNodeTexCoord")
    links.new(coord.outputs["Generated"], split.inputs[0])
    links.new(split.outputs["Z"], ramp.inputs[0])
    links.new(ramp.outputs[0], bg.inputs[0])
    stops = ramp.color_ramp.elements
    stops[0].position, stops[0].color = 0.0, (0.80, 0.82, 0.86, 1)
    stops[1].position, stops[1].color = 0.10, (0.62, 0.65, 0.70, 1)
    for at, tone in ((0.35, 0.34), (0.75, 0.75), (1.0, 1.0)):
        stops.new(at).color = (tone * 0.96, tone * 0.98, tone, 1)
    bg.inputs[1].default_value = 0.75 * strength
    for x, y, z, sx, sy, power in ((-6, -2, 6, 1.2, 9, 300), (6, -2, 6, 1.2, 9, 220), (0, -9, 4, 6, 1, 90)):
        lamp = bpy.data.lights.new("Strip", "AREA")
        lamp.shape, lamp.size, lamp.size_y, lamp.energy = "RECTANGLE", sx, sy, power * strength
        ob = bpy.data.objects.new("Strip", lamp)
        ob.location = (x, y, z)
        d = np.array([-x, -y, 0.6 - z])
        ob.rotation_euler = (math.atan2(math.hypot(d[0], d[1]), -d[2]), 0, math.atan2(-d[0], d[1]) if (d[0] or d[1]) else 0)
        scene.collection.objects.link(ob)
    if ground:
        me = bpy.data.meshes.new("Floor")
        me.from_pydata([(-900, -900, 0), (900, -900, 0), (900, 900, 0), (-900, 900, 0)], [], [(0, 1, 2, 3)])
        floor = bpy.data.objects.new("Floor", me)
        mat = bpy.data.materials.new("Floor")
        mat.use_nodes = True
        mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.80, 0.82, 0.86, 1)
        mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.6
        me.materials.append(mat)
        scene.collection.objects.link(floor)
        floor.is_shadow_catcher = True


def shoot(path, eye, look, size, lens=70, ortho=None, samples=20, see_through=True, paper=((243, 243, 245), (214, 218, 226))):
    """Render one still; eye and look are in game axes, ortho is the width in metres."""
    scene = bpy.context.scene
    cam = bpy.data.cameras.new("Cam")
    ob = bpy.data.objects.new("Cam", cam)
    scene.collection.objects.link(ob)
    a, b = AXES @ np.asarray(eye, float), AXES @ np.asarray(look, float)
    ob.location = a
    from mathutils import Vector
    ob.rotation_euler = Vector(b - a).to_track_quat("-Z", "Z" if abs((b - a)[2]) > 0.98 * np.linalg.norm(b - a) else "Y").to_euler()
    if abs((b - a)[2]) > 0.98 * np.linalg.norm(b - a):
        ob.rotation_euler = (0, 0, 0)
    if ortho:
        cam.type, cam.ortho_scale = "ORTHO", ortho
    cam.lens, cam.clip_end = lens, 500
    scene.camera = ob
    scene.render.engine = "CYCLES"
    scene.cycles.device, scene.cycles.samples = "CPU", samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces, scene.cycles.transparent_max_bounces = 5, 12
    scene.render.film_transparent = see_through
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = path
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    bpy.ops.render.render(write_still=True)
    if see_through and paper:
        lay_on_paper(path, *paper)
    return path


def lay_on_paper(path, top, bottom):
    """Put a see-through render on a pale studio gradient (colours as r, g, b)."""
    pic = cv2.imread(path, cv2.IMREAD_UNCHANGED).astype(np.float32)
    t = np.linspace(0, 1, pic.shape[0])[:, None, None]
    back = np.array(top[::-1], np.float32) * (1 - t) + np.array(bottom[::-1], np.float32) * t
    a = pic[..., 3:] / 255
    cv2.imwrite(path, np.clip(pic[..., :3] * 1.0 * a + back * (1 - a), 0, 255).astype(np.uint8))


def outline(mesh, axis, scale, size, origin, skip=("decal", "led")):
    """The model's filled outline in one view as a mask: scale px per metre, origin px of (0, 0)."""
    p, _, _, m, _ = mesh.arrays()
    p = p[~np.isin(m, skip)]
    a = {"side": -p[..., 2], "front": p[..., 0], "rear": -p[..., 0], "top": -p[..., 0]}[axis]
    b = -p[..., 1] if axis != "top" else -p[..., 2]
    q = np.stack([a * scale + origin[0], b * scale + origin[1]], -1)
    out = np.zeros((size[1], size[0]), np.uint8)
    for tri in np.round(q * 16).astype(np.int32):
        cv2.fillConvexPoly(out, tri, 255, cv2.LINE_8, 4)
    return out


def compare(ref, got):
    """Outline agreement: IoU, and the mean and 95th percentile distance between edges in px."""
    a, b = ref > 127, got > 127
    iou = (a & b).sum() / max((a | b).sum(), 1)

    def edge(m):
        c, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        e = np.ones(m.shape, np.uint8)
        cv2.drawContours(e, c, -1, 0, 1)
        return e

    ea, eb = edge(a), edge(b)
    d = np.concatenate([cv2.distanceTransform(ea, cv2.DIST_L2, 5)[eb == 0], cv2.distanceTransform(eb, cv2.DIST_L2, 5)[ea == 0]])
    return iou, d.mean(), np.percentile(d, 95)
