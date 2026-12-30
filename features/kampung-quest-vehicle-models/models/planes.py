"""planes: the reference views as aligned image planes in Blender, and where they disagree (PLAY-032).

    python planes.py <name> <out.jpg> [scene.blend]

House procedure: views as image Empties in REFERENCE_IMAGES (front X-Z, side Y-Z, back X-Z; ground
z = 0, centre line x = 0, facing -y), one uniform scale per view; textured copies in REFERENCE_PREVIEW
for this headless check; neither renders in finals. The picture shows the three planes seen square on,
with the side view's own heights (roof, sills, hubs, ground) drawn across all of them in red.
"""

import importlib
import os
import sys
import tempfile

import bpy
import cv2
import numpy as np

import stage
from sheets import framed, view

AWAY = 4.5  # how far the planes stand from the middle (m)


def place(view_, name):
    """(size in metres, middle, rotation) of one view's plane, from its calibration."""
    view_ = framed(name, view_)
    h, w = view(name).shape[:2]
    s = view_.scale
    z = (view_.ground - h / 2) * s
    off = (w / 2 - view_.cx) * s
    if view_.axis == "front":
        return (w * s, h * s), (off, -AWAY, z), (np.pi / 2, 0, 0)
    if view_.axis == "rear":
        return (w * s, h * s), (-off, AWAY, z), (np.pi / 2, 0, np.pi)
    return (w * s, h * s), (AWAY, off, z), (np.pi / 2, 0, np.pi / 2)


def plane(name, view_, folder, flip):
    """One Empty with the untouched cut and one textured copy at the same place."""
    pic = view(name)
    if flip:
        pic = pic[:, ::-1].copy()
    path = os.path.join(folder, name + ".png")
    cv2.imwrite(path, pic)
    image = bpy.data.images.load(path)
    size, at, turn = place(view_, name)
    ref = bpy.data.objects.new("REF_" + name, None)
    ref.empty_display_type, ref.data = "IMAGE", image
    ref.empty_display_size = max(size)
    ref.location, ref.rotation_euler, ref.hide_render = at, turn, True
    bpy.data.collections["REFERENCE_IMAGES"].objects.link(ref)
    a, b = size[0] / 2, size[1] / 2
    me = bpy.data.meshes.new("PRE_" + name)
    me.from_pydata([(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0)], [], [(0, 1, 2, 3)])
    me.uv_layers.new().data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    mat = bpy.data.materials.new("PRE_" + name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    tex, light, out = nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeEmission"), nodes.new("ShaderNodeOutputMaterial")
    tex.image = image
    links.new(tex.outputs[0], light.inputs[0])
    links.new(light.outputs[0], out.inputs[0])
    me.materials.append(mat)
    ob = bpy.data.objects.new("PRE_" + name, me)
    ob.location, ob.rotation_euler = at, turn
    bpy.data.collections["REFERENCE_PREVIEW"].objects.link(ob)


def conflicts(mod):
    """How far each view's own heights are from the side view's, at one uniform scale."""
    rows = []
    for v in (mod.VFRONT, mod.VREAR):
        for px, y in zip(*v.ymap):
            own = (v.ground - px) * v.scale
            rows.append((v.axis, px, own, y))
    roof = max(r[3] for r in rows)
    for axis in ("front", "rear"):
        part = [r for r in rows if r[0] == axis]
        worst = max(part, key=lambda r: abs(r[2] - r[3]))
        top = max(part, key=lambda r: r[3])
        print(f"{mod.NAME} {axis}: roof reads {top[2]:.3f} m here, {top[3]:.3f} m in the side view ({(top[2] / top[3] - 1) * 100:+.1f} %); "
              f"largest gap {abs(worst[2] - worst[3]) * 1000:.0f} mm = {abs(worst[2] - worst[3]) / roof * 100:.1f} % of the height, at row {worst[1]}")
    return rows


def main():
    """Command line entry."""
    name, out = sys.argv[1:3]
    mod = importlib.import_module(name + "_model")
    stage.fresh()
    for c in ("REFERENCE_IMAGES", "REFERENCE_PREVIEW"):
        bpy.context.scene.collection.children.link(bpy.data.collections.new(c))
    folder = tempfile.mkdtemp()
    views = (mod.VSIDE, mod.VFRONT, mod.VREAR)
    for v in views:
        plane(f"{name}-{v.axis}", v, folder, v.axis == "side" and getattr(mod, "FLIP", 0))
    rows = conflicts(mod)
    heights = sorted({round(r[3], 3) for r in rows if r[0] == "front"} | {0.0})
    px, strips = 0.006 * max(1, mod.VSIDE.scale / 0.0085), []
    high = max(view(f"{name}-{v.axis}").shape[0] * v.scale for v in views) + 0.1
    for v in views:
        size, at, _ = place(v, f"{name}-{v.axis}")
        eye = {"front": (at[0], high / 2 - 0.15, 12), "rear": (at[0], high / 2 - 0.15, -12), "side": (12, high / 2 - 0.15, -at[1])}[v.axis]
        look = {"front": (at[0], high / 2 - 0.15, 0), "rear": (at[0], high / 2 - 0.15, 0), "side": (0, high / 2 - 0.15, -at[1])}[v.axis]
        shape = (int(size[0] / px), int(high / px))
        path = os.path.join(folder, v.axis + ".png")
        for ob in bpy.data.collections["REFERENCE_PREVIEW"].objects:
            ob.hide_render = not ob.name.endswith(v.axis)
        stage.shoot(path, eye, look, shape, ortho=max(size[0], high), samples=1)
        pic = cv2.imread(path)
        for y in heights:
            r = int(round(shape[1] / 2 - (y - (high / 2 - 0.15)) / px))
            cv2.line(pic, (0, r), (shape[0], r), (0, 0, 255), 1)
        strips.append(pic)
    cv2.imwrite(out, np.hstack(strips), [cv2.IMWRITE_JPEG_QUALITY, 88])
    if len(sys.argv) > 3:
        for ob in bpy.data.collections["REFERENCE_PREVIEW"].objects:
            ob.hide_render = True
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[3]))


if __name__ == "__main__":
    main()
