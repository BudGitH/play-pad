"""Check sheets for dani_game.py: mesh_compare.png (pass 11 beside the light mesh) and
mesh_wire.png (loops, joint dots, close-ups). Run after make() in the same session."""
import bpy, os, sys, math
import numpy as np
from mathutils import Vector

REFS = ("REFERENCE_PREVIEW", "GUIDES", "REFERENCE_IMAGES")

def tile_sheet(path, tiles, cols, size=(480, 600), engine="BLENDER_EEVEE", samples=16):
    """tiles: (object names or "HIGH", look-at point, direction, ortho width)."""
    s = bpy.context.scene; cam = bpy.data.objects["cam"]; s.camera = cam; cam.data.type = "ORTHO"; W, Hh = size
    for c in REFS:
        if c in bpy.data.collections:
            bpy.data.collections[c].hide_render = True
    s.render.engine = engine; s.view_settings.view_transform = "Standard"; s.render.film_transparent = False
    if engine == "CYCLES":
        s.cycles.samples = samples; s.cycles.use_denoising = False
    else:
        s.eevee.taa_render_samples = samples
    s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.70, 0.72, 0.82, 1)
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = W, Hh, 100
    rows = -(-len(tiles) // cols); out = np.ones((rows * Hh, cols * W, 4), np.float32); tmp = path + ".t.png"
    for i, (names, at, d, width) in enumerate(tiles):
        for o in bpy.data.objects:
            if o.type in ("MESH", "CURVE") and not any(c.name in REFS for c in o.users_collection):
                o.hide_render = not (any(c.name == "DANI" for c in o.users_collection) if names == "HIGH" else o.name in names)
        d = Vector(d).normalized(); cam.location = Vector(at) - d * 5; cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        cam.data.ortho_scale = width * max(1, Hh / W); s.render.filepath = tmp; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(tmp); a = np.array(im.pixels[:], np.float32).reshape(Hh, W, 4)[::-1]; bpy.data.images.remove(im)
        r, c = divmod(i, cols); out[r * Hh:(r + 1) * Hh, c * W:(c + 1) * W] = a
    os.remove(tmp); im = bpy.data.images.new("sheet", cols * W, rows * Hh); im.pixels[:] = out[::-1].ravel(); im.filepath_raw = path; im.file_format = "PNG"; im.save()

def flat(name, rgb):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    e = t.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (*rgb, 1); q = t.nodes.new("ShaderNodeOutputMaterial"); t.links.new(e.outputs[0], q.inputs[0]); return m

def overlays(o, J):
    """Wire copy of the light mesh and one dot per joint (drawn in front of the body)."""
    w = o.copy(); w.data = o.data.copy(); w.name = "wire"; bpy.context.scene.collection.objects.link(w); w.data.materials.clear(); w.data.materials.append(flat("wire", (0.01, 0.02, 0.08)))
    md = w.modifiers.new("w", "WIREFRAME"); md.thickness = 0.0012; md.use_replace = True; md.offset = 0.6; md.use_even_offset = False
    red = flat("dot", (0.9, 0.02, 0.02)); names = []
    for view, off in (("front", (0, -1.0, 0)), ("side", (1.0, 0, 0))):
        for k, (x, y, z) in J["joints"].items():
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.010, location=Vector((x, -z, y)) + Vector(off))
            q = bpy.context.object; q.name = f"dot_{view}_{k}"; q.data.materials.append(red); names.append(q.name)
    return [n for n in names if "_front_" in n], [n for n in names if "_side_" in n]

def sheets(o, J, out, engine="BLENDER_EEVEE", samples=16):
    G = (o.name,); C = (0, 0, 0.69); V = [(0, 1, 0), (-1, 0, 0), (-0.7071, 0.7071, 0), (0, -1, 0)]
    tile_sheet(os.path.join(out, "mesh_compare.png"), [(n, C, d, 1.16) for d in V for n in ("HIGH", G)], 4, engine=engine, samples=samples)
    f, s = overlays(o, J); W = (o.name, "wire")
    tile_sheet(os.path.join(out, "mesh_wire.png"), [(W + tuple(f), C, V[0], 1.16), (W + tuple(s), C, V[1], 1.16), (W, C, V[2], 1.16), (W, C, V[3], 1.16),
        (G, (0, 0, 1.05), (0, 1, 0), 0.50), (W, (0, 0, 1.05), (-0.5, 0.86, 0), 0.50), (G, (0.41, -0.03, 0.735), (0, 0, -1), 0.17), (W, (0.41, -0.03, 0.735), (-0.2, 0.7, -0.7), 0.17),
        (G, (0.14, -0.05, 0.05), (-0.3, 0.8, -0.6), 0.24), (W, (0.14, -0.05, 0.05), (-0.3, 0.8, -0.6), 0.24), (G, (0.12, -0.03, 0.76), (-0.4, 0.8, -0.45), 0.30), (W, (0.12, -0.03, 0.76), (-0.4, -0.8, -0.45), 0.30),
        ("HIGH", (0.25, 0, 1.0), (-0.7, 0.7, 0), 0.24), (G, (0.25, 0, 1.0), (-0.7, 0.7, 0), 0.24), (W, (0.25, 0, 1.0), (0, 1, 0), 0.24), (W, (0.14, -0.09, 0.03), (-1, 0, 0), 0.22)], 4, engine=engine, samples=samples)
