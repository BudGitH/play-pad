"""lineup: every colour of one vehicle in one picture (PLAY-032).

    python lineup.py <name> <out.png>
"""

import importlib
import json
import math
import os
import sys

import bpy
import numpy as np

import stage

HERE = os.path.dirname(os.path.abspath(__file__))
GRID = {"seal": (4, 2.9, 5.6), "alphard": (5, 2.9, 5.9), "dyna": (4, 3.0, 5.4), "bus": (6, 4.1, 0), "vstrom": (4, 1.5, 2.6)}


def linear(code):
    """#rrggbb as linear r, g, b."""
    c = np.array([int(code[k:k + 2], 16) for k in (1, 3, 5)]) / 255
    return tuple(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4))


def colours(name):
    """{label: {slot: linear colour}} of one vehicle."""
    with open(os.path.join(HERE, "colours.json"), encoding="utf-8") as f:
        return {k: {slot: linear(v) for slot, v in d.items()} for k, d in json.load(f)[name].items()}


def main():
    """Command line entry."""
    name, out = sys.argv[1:3]
    mod = importlib.import_module(name + "_model")
    mesh = mod.build()
    stage.fresh()
    stage.studio()
    cols, dx, dz = GRID[name]
    sets = list(colours(name).items())
    rows = math.ceil(len(sets) / cols)
    first = None
    for k, (label, paints) in enumerate(sets):
        at = ((k % cols - (cols - 1) / 2) * dx, -(k // cols) * dz)
        if first is None:
            first = stage.load(mesh, name=label, override={**mod.COLOURS, **paints}, atlas=mod.ATLAS)
            ob = first
        else:
            ob = first.copy()
            ob.data = first.data.copy()
            bpy.context.scene.collection.objects.link(ob)
            for slot, mat in enumerate(first.data.materials):
                if mat.name.split(".")[0] in paints:
                    own = mat.copy()
                    own.name = f"{mat.name}_{k}"
                    own.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*paints[mat.name.split(".")[0]], 1)
                    ob.data.materials[slot] = own
        ob.location = (at[0], -at[1], 0)
        ob.rotation_euler = (0, 0, math.radians(-32 if name != "bus" else -20))
    depth, wide = (rows - 1) * dz, cols * dx
    far = max(wide * 1.7, 9 if name == "vstrom" else 17) + depth * 0.45
    low = {"vstrom": 0.45, "bus": 0.9}.get(name, -0.6)
    stage.shoot(out, (0, far * 0.36, far - depth / 2), (0, low, -depth / 2), (1500, 720 if rows > 1 else 560), lens=50, samples=24)


if __name__ == "__main__":
    main()
