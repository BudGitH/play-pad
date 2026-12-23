"""show: put a vehicle in a scene with its parts moved and a hero in it, and render it (PLAY-032).

    DRIVERS=<dir> python show.py <name> <out.png> <camera> [json state] [hero] [colour] [size]

state: the arguments of rig.pose, e.g. '{"doors": {"door1": 1}, "steer": 0.6}'.
"""

import importlib
import json
import os
import sys

import bpy
import numpy as np

import fit
import rig
import stage

CAMS = {
    "q34": ((5.2, 1.9, 8.2), (0, 0.62, 0.15), 62), "r34": ((5.2, 2.0, -8.2), (0, 0.62, -0.15), 62),
    "driver": ((-4.6, 1.9, 3.2), (-0.25, 0.80, 0.15), 60), "beside": ((-6.5, 1.0, 0.1), (0, 0.85, 0.1), 60),
}


def person(tri, col, name="Hero"):
    """A hero as one object with a colour per triangle."""
    ob = bpy.data.objects.new(name, bpy.data.meshes.new(name))
    bpy.context.scene.collection.objects.link(ob)
    me = ob.data
    q = np.round(tri.reshape(-1, 3), 4)
    verts, back = np.unique(q, axis=0, return_inverse=True)
    faces = back.reshape(-1, 3)
    good = (faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2])
    me.from_pydata((verts @ stage.AXES.T).tolist(), [], faces[good].tolist())
    lin = np.clip(col[good], 0, 1)
    paint = me.color_attributes.new("col", "FLOAT_COLOR", "CORNER")
    paint.data.foreach_set("color", np.repeat(np.c_[lin, np.ones(len(lin))], 3, 0).reshape(-1).astype(np.float32))
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    mat = bpy.data.materials.new("Hero")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    read = nodes.new("ShaderNodeVertexColor")
    read.layer_name = "col"
    mat.node_tree.links.new(read.outputs[0], nodes["Principled BSDF"].inputs["Base Color"])
    nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.7
    me.materials.append(mat)
    return ob


def scene(name, state=None, hero=None, colours=None, clay=False, mesh=None, hide=()):
    """A fresh studio with the posed vehicle (and hero); returns (module, base mesh)."""
    mod = importlib.import_module(name + "_model")
    mesh = mesh or mod.build()
    stage.fresh()
    seen = rig.pose(mesh, name, hip=mod.HIP, **(state or {}))
    if hide:
        p, n, u, m, o = seen.arrays()
        k = ~(np.isin(m, list(hide)) | np.isin(o, list(hide)))
        seen = type(seen)().add(p[k], n[k], m[k], o[k], u[k])
    stage.load(seen, clay=clay, override={**mod.COLOURS, **(colours or {})}, atlas=mod.ATLAS)
    if hero:
        tri, col, _ = fit.seated(name, hero)
        person(tri, col)
    stage.studio()
    return mod, mesh


def main():
    """Command line entry."""
    name, out, cam = sys.argv[1:4]
    state = json.loads(sys.argv[4]) if len(sys.argv) > 4 and sys.argv[4] else {}
    hide = state.pop("hide", ())
    hero = sys.argv[5] if len(sys.argv) > 5 and sys.argv[5] != "-" else None
    colours = json.loads(sys.argv[6]) if len(sys.argv) > 6 and sys.argv[6] not in ("", "-") else None
    size = tuple(int(q) for q in (sys.argv[7] if len(sys.argv) > 7 else "800x500").split("x"))
    mod, _ = scene(name, state, hero, colours, hide=hide)
    cams = {**getattr(mod, "CAMS", {}), **CAMS} if name not in ("bus", "vstrom") else {**CAMS, **mod.CAMS}
    eye, look, lens = cams[cam] if cam in cams else json.loads(cam)
    stage.shoot(out, eye, look, size, lens=lens, samples=int(os.environ.get("SAMPLES", 16)))


if __name__ == "__main__":
    main()
