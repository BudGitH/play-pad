"""check_block: lays the block hero's pieces over the owner's sheet in Blender (PLAY-046).

Usage: node dump_block.mjs block.json; python3 check_block.py block.json outdir
Renders front, side and back in orthographic view at the sheet's own scale (the front view is the authority), blends
each with the sheet, prints the outline error, and renders two free views."""

import json
import math
import os
import sys

import bpy
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SHEET = cv2.imread(os.path.join(HERE, "..", "reference", "sheet-block-hero.png"))
M = 0.0029  # one sheet px in metres
GROUND = 505.5
VIEWS = {"front": (24, 430, 225.5, 0), "side": (516, 672, 596, -90), "back": (752, 1136, 945.5, 180)}


def load(path):
    """The pieces as Blender meshes in the T-pose, in metres."""
    data = json.load(open(path, encoding="utf-8"))
    j = data["J"]
    s, w = j["shoulder"], j["wrist"]
    at = {"hips": (0, j["hip"]["y"], 0), "torso": (0, j["hip"]["y"], 0), "head": (0, j["neck"]["y"], j["neck"]["z"])}
    for side, k in (("L", 1), ("R", -1)):
        at["leg" + side] = (k * j["hip"]["x"], j["hip"]["y"], 0)
        at["knee" + side] = (k * j["knee"]["x"], j["knee"]["y"], 0)
        at["arm" + side] = (k * s["x"], s["y"], s["z"])
        at["hand" + side] = (k * (s["x"] + w), s["y"], s["z"])
    for name, part in data["parts"].items():
        if not part["i"]:
            continue
        p = np.array(part["p"]).reshape(-1, 3) / data["px"]
        f = np.array(part["i"]).reshape(-1, 3)
        if name == "handR":
            p, f = p * [-1, 1, 1], f[:, ::-1]
        if name[:3] in ("arm", "han"):  # hanging down in its own space: out to the side in the T-pose
            k = 1 if name.endswith("L") else -1
            p = np.stack([-k * p[:, 1], k * p[:, 0], p[:, 2]], 1)
        p = (p + at[name]) * M
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).tolist(), [], f.tolist())
        c = np.array(part["c"]).reshape(-1, 3)
        layer = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        layer.data.foreach_set("color", np.hstack([c, np.ones((len(c), 1))]).ravel())
        mesh.polygons.foreach_set("use_smooth", [True] * len(f))
        mesh.materials.append(plastic())
        bpy.context.collection.objects.link(bpy.data.objects.new(name, mesh))


def plastic():
    """The satin plastic, coloured by vertex."""
    if "plastic" in bpy.data.materials:
        return bpy.data.materials["plastic"]
    mat = bpy.data.materials.new("plastic")
    mat.use_nodes = True
    tree = mat.node_tree
    node = tree.nodes.new("ShaderNodeVertexColor")
    node.layer_name = "Col"
    bsdf = tree.nodes["Principled BSDF"]
    tree.links.new(node.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.42
    return mat


def studio():
    """A soft key, a fill and a grey world."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("w")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.55, 0.56, 0.62, 1)
    for at, power in (((-1.5, -3, 3), 120), ((2.5, -2, 1.5), 40), ((0, 3, 3), 60)):
        lamp = bpy.data.lights.new("l", "AREA")
        lamp.energy, lamp.size = power, 2
        obj = bpy.data.objects.new("l", lamp)
        obj.location = at
        obj.rotation_euler = (-np.array(at) + [0, 0, 0.7]).tolist() and look(at, (0, 0, 0.7))
        scene.collection.objects.link(obj)


def look(eye, to):
    """The rotation of a camera or lamp at `eye` that looks at `to`."""
    import mathutils

    return (mathutils.Vector(to) - mathutils.Vector(eye)).to_track_quat("-Z", "Y").to_euler()


def shoot(path, eye, to, size, ortho=None):
    """One picture with a clear background."""
    scene = bpy.context.scene
    cam = bpy.data.cameras.new("c")
    if ortho:
        cam.type, cam.ortho_scale = "ORTHO", ortho
    else:
        cam.lens = 60
    obj = bpy.data.objects.new("c", cam)
    obj.location, obj.rotation_euler = eye, look(eye, to)
    scene.collection.objects.link(obj)
    scene.camera = obj
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return cv2.imread(path, cv2.IMREAD_UNCHANGED)


def body_mask(cut):
    """The figure on the sheet: mint or cream, not the grey ground."""
    hsv = cv2.cvtColor(cut, cv2.COLOR_BGR2HSV)
    mint = cv2.inRange(hsv, (65, 60, 30), (95, 255, 255))
    dark = cv2.inRange(hsv, (0, 0, 0), (180, 255, 60))
    cream = cv2.inRange(hsv, (5, 18, 150), (30, 120, 255))
    m = cv2.morphologyEx(mint | cream | dark, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, label, stats, _ = cv2.connectedComponentsWithStats(m)
    return (label == 1 + int(np.argmax(stats[1:, 4]))).astype(np.uint8) * 255


def main():
    """All views of one dump."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    load(sys.argv[1])
    studio()
    out = sys.argv[2]
    top, low, k = 45, 515, 3
    rows = []
    for name, (x0, x1, cx, turn) in VIEWS.items():
        w, h = x1 - x0, low - top
        a = math.radians(turn)
        right = np.array([math.cos(a), math.sin(a), 0])  # what lies to the right on the sheet
        ahead = np.array([math.sin(a), -math.cos(a), 0])
        mid = right * ((x0 + x1) / 2 - cx) * M + [0, 0, (GROUND - (top + low) / 2) * M]
        img = shoot(os.path.join(out, f"block-{name}.png"), (mid + ahead * 6).tolist(), mid.tolist(), (w * k, h * k), max(w, h) * M)
        ref = cv2.resize(SHEET[top:low, x0:x1], (w * k, h * k), interpolation=cv2.INTER_CUBIC)
        alpha = img[..., 3:] / 255.0
        over = (ref * (1 - alpha * 0.5) + img[..., :3] * alpha * 0.5).astype(np.uint8)
        edge, _ = cv2.findContours((img[..., 3] > 127).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(over, edge, -1, (0, 0, 255), 2)
        want, got = body_mask(ref) > 0, img[..., 3] > 127
        print(name, "outline overlap (IoU)", round(float((want & got).sum() / (want | got).sum()), 4))
        flat = (np.full_like(ref, 200) * (1 - alpha) + img[..., :3] * alpha).astype(np.uint8)
        rows.append(np.hstack([ref, over, flat]))
    wide = max(r.shape[1] for r in rows)
    cv2.imwrite(os.path.join(out, "block-check.jpg"), np.vstack([np.pad(r, ((0, 0), (0, wide - r.shape[1]), (0, 0))) for r in rows]))
    a = shoot(os.path.join(out, "block-q34.png"), (1.6, -3.4, 1.5), (0, 0, 0.66), (900, 900))
    b = shoot(os.path.join(out, "block-r34.png"), (-1.8, 3.2, 1.6), (0, 0, 0.66), (900, 900))
    both = np.hstack([a, b]).astype(float)
    cv2.imwrite(os.path.join(out, "block-free.jpg"), both[..., :3] * both[..., 3:] / 255 + 200 * (1 - both[..., 3:] / 255))


main()
