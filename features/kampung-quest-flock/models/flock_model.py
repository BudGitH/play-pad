"""Builds the rooster and the goose in Blender, renders them beside the sheet and writes the game's data file.
  python flock_model.py <out folder> [views|compare|turn|pack|all]      (needs: pip install bpy scipy pillow)
"""
import base64, json, os, sys, zlib
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from birds import KINDS, joints  # noqa: E402
from shapes import BONES  # noqa: E402

SHEET = os.path.join(HERE, "..", "reference", "rooster-goose-sheet.png")
OUT = sys.argv[1] if len(sys.argv) > 1 else "."
WHAT = sys.argv[2] if len(sys.argv) > 2 else "all"
# each view on the sheet: box, where x = 0 (or z = 0) is, top and foot line, in sheet pixels
VIEWS = {
    "rooster": {"front": ((20, 48, 340, 306), 176.0, 51, 296.5), "side": ((388, 20, 620, 306), 466.8 - 0.0, 27.5, 301.5), "back": ((636, 22, 934, 306), 785.5, 28.5, 300.5)},
    "goose": {"front": ((16, 569, 362, 800), 186.5, 571, 791.5), "side": ((432, 547, 638, 800), 515.5, 549.5, 793.5), "back": ((660, 547, 966, 800), 812.0, 551, 790.5)},
}


def to_blender(v):
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)


def light(v, n, f, deep=0.38):
    """Ambient light per corner: the open share of the sky above its surface. `deep`: how dark the folds become."""
    tree = BVHTree.FromPolygons(v.tolist(), f.tolist())
    rng = np.random.default_rng(4)
    d = rng.normal(size=(40, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    out = np.zeros(len(v))
    for i in range(len(v)):
        got = tot = 0.0
        for q in d:
            k = q if q @ n[i] > 0 else -q
            w = (k @ n[i]) * (0.65 + 0.35 * k[1])
            tot += w
            hit = tree.ray_cast(Vector(v[i] + n[i] * 0.003), Vector(k), 0.16)
            got += w * (1 if hit[0] is None else min(1, hit[3] / 0.16) * 0.7)
        out[i] = got / tot
    return 1 - deep + deep * out


def normals(v, f):
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    n = np.zeros_like(v)
    for k in range(3):
        np.add.at(n, f[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# White feathers hold the light: the dark folds that suit the rooster make the goose look dirty.
DEEP = {"rooster": 0.38, "goose": 0.2}


def build(kind):
    v, c, w, f, part = KINDS[kind]().done()
    n = normals(v, f)
    c = c * light(v, n, f, DEEP[kind])[:, None]
    return dict(v=v, c=c, w=w, f=f, n=n, part=part)


def scene(m, name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new(name)
    me.from_pydata(to_blender(m["v"]).tolist(), [], m["f"].tolist())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    col = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    col.data.foreach_set("color", np.hstack([linear(m["c"]), np.ones((len(m["v"]), 1))]).ravel())
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    for i, b in enumerate(BONES):
        g = ob.vertex_groups.new(name=b)
        for j in np.nonzero(m["w"][:, i] > 0.004)[0]:
            g.add([int(j)], float(m["w"][j, i]), "REPLACE")
    mat = bpy.data.materials.new("feathers")
    mat.use_nodes = True
    nt = mat.node_tree
    at = nt.nodes.new("ShaderNodeVertexColor")
    at.layer_name = "Col"
    bs = next(x for x in nt.nodes if x.type == "BSDF_PRINCIPLED")
    bs.inputs["Roughness"].default_value = 0.6
    nt.links.new(at.outputs[0], bs.inputs["Base Color"])
    me.materials.append(mat)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 12
    sc.cycles.use_denoising = False
    sc.view_settings.view_transform = "Standard"
    wd = bpy.data.worlds.new("w")
    sc.world = wd
    wd.use_nodes = True
    bg = next(x for x in wd.node_tree.nodes if x.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.75, 0.8, 0.9, 1)
    bg.inputs[1].default_value = 1.0
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle = 2.0, 0.6
    sun.rotation_euler = (0.6, 0.2, 0.3)
    bpy.context.collection.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    bpy.context.collection.objects.link(cam)
    sc.camera = cam
    sc.render.film_transparent = True
    return ob, cam


def shoot(cam, yaw, path, size=(620, 620), span=1.5, mid=(0, 0, 0.5), up=0.0):
    sc = bpy.context.scene
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = span
    d = Vector((np.sin(yaw) * np.cos(up), -np.cos(yaw) * np.cos(up), np.sin(up)))
    cam.location = Vector(mid) + d * 5
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return Image.open(path)


YAW = {"front": 0.0, "side": np.pi / 2, "back": np.pi}


def on_grey(im):
    bg = Image.new("RGBA", im.size, (225, 230, 241, 255))
    bg.alpha_composite(im.convert("RGBA"))
    return bg.convert("RGB")


def reference(kind, view, size=620, span=1.5):
    """The sheet's view at the scale of the render: uniform scale, feet on the same line, same centre line."""
    box, mid, top, foot = VIEWS[kind][view]
    px = size / span
    k = px / (foot - top)
    im = Image.open(SHEET).convert("RGB").crop(box)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = Image.new("RGB", (size, size), (225, 230, 241))
    shift = 0
    out.paste(im, (round(size / 2 - (mid - box[0]) * k + shift), round(size / 2 + 0.5 * px - (foot - box[1]) * k)))
    return out


def views(kind, cam):
    rows = []
    for view, yaw in YAW.items():
        r = on_grey(shoot(cam, yaw, f"{OUT}/{kind}-{view}.png"))
        q = reference(kind, view)
        b = Image.blend(r, q, 0.5)
        rows.append((q, r, b))
    sheet = Image.new("RGB", (620 * 3, 620 * 2))
    for i, (q, r, b) in enumerate(rows):
        sheet.paste(q, (620 * i, 0))
        sheet.paste(r, (620 * i, 620))
    sheet.save(f"{OUT}/{kind}-compare.png")
    b = Image.new("RGB", (620 * 3, 620))
    for i, x in enumerate(rows):
        b.paste(x[2], (620 * i, 0))
    b.save(f"{OUT}/{kind}-overlay.png")


def close(kind, cam):
    h = 0.79 if kind == "rooster" else 0.86
    shots = [(0.0, 0.0), (np.pi / 2, 0.0), (0.7, 0.1), (2.6, 0.2)]
    s = Image.new("RGB", (620 * 4, 620))
    for i, (a, up) in enumerate(shots):
        whole = i == 3
        im = shoot(cam, a, f"{OUT}/{kind}-c{i}.png", span=1.4 if whole else 0.52, mid=(0, 0, 0.5 if whole else h), up=up)
        s.paste(on_grey(im), (620 * i, 0))
    s.save(f"{OUT}/{kind}-close.png")


def turntable(kind, cam):
    for i in range(24):
        on_grey(shoot(cam, -i / 24 * 2 * np.pi, f"{OUT}/t.png", size=(480, 480), span=1.45, up=0.14)).save(f"{OUT}/{kind}-t{i:02d}.png")


GAME = os.path.join(HERE, "..", "..", "..", "games", "kampung-quest", "js", "figures", "flock-data.js")


def b64(a, t):
    return base64.b64encode(np.ascontiguousarray(a, t).tobytes()).decode()


def packed(kind, m):
    """One bird for the game: places (u16 in the box lo..hi), normals, colours, three bones a corner, triangles."""
    lo, hi = m["v"].min(0), m["v"].max(0)
    at = np.argsort(-m["w"], 1)[:, :3]
    w = np.take_along_axis(m["w"], at, 1)
    w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int)
    w[:, 0] += 255 - w.sum(1)
    n = len(m["v"])
    return {
        "n": n, "lo": [round(float(x), 5) for x in lo], "hi": [round(float(x), 5) for x in hi],
        "joints": [[round(float(x), 4) for x in j] for j in joints(kind)],
        "p": b64(np.round((m["v"] - lo) / (hi - lo) * 65535), "<u2"), "q": b64(np.round(m["n"] * 127), "i1"),
        "c": b64(np.round(np.clip(m["c"], 0, 1) * 255), "u1"), "b": b64(at, "u1"), "w": b64(w, "u1"), "t": b64(m["f"], "<u2"),
    }


def write(birds):
    body = ",\n".join(f"    {k}: {json.dumps(v)}" for k, v in birds.items())
    with open(GAME, "w") as f:
        f.write("/* Generated by features/kampung-quest-flock/models/flock_model.py pack. Do not edit. */\n(function (KQ) {\n  (KQ.Figures = KQ.Figures || {}).FlockData = {\n")
        f.write(f"    bones: {json.dumps(BONES)},\n{body}\n  }};\n}})((window.KQ = window.KQ || {{}}));\n")
    print("wrote", os.path.getsize(GAME) // 1024, "KB")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    birds = {}
    for kind in KINDS:
        m = build(kind)
        birds[kind] = packed(kind, m)
        if WHAT == "pack":
            continue
        print(kind, "corners", len(m["v"]), "triangles", len(m["f"]), "box", m["v"].min(0).round(3), m["v"].max(0).round(3))
        for p, k in KINDS[kind]().parts.items():
            print("   ", p, int((m["part"][m["f"][:, 0]] == k).sum()), end=",")
        print()
        np.savez(f"{OUT}/{kind}.npz", joints=joints(kind), **m)
        ob, cam = scene(m, kind)
        if WHAT in ("views", "all"):
            views(kind, cam)
            close(kind, cam)
        if WHAT in ("turn", "all"):
            turntable(kind, cam)
    if WHAT in ("pack", "all"):
        write(birds)
