"""group: all five vehicles in one picture at their true sizes (PLAY-032).

    python group.py <out.png> [WxH]
"""

import importlib
import math
import os
import sys

import bpy

import rig
import stage

# where each one stands (x, z) and how far it is turned (degrees), in game axes
SPOTS = {"bus": (0.6, -7.6, 56), "alphard": (-5.6, -2.9, 40), "dyna": (6.2, -2.6, -36), "seal": (-1.3, 1.1, 38), "vstrom": (2.9, 1.9, -34)}


def main():
    """Command line entry."""
    out = sys.argv[1]
    size = tuple(int(q) for q in (sys.argv[2] if len(sys.argv) > 2 else "1600x760").split("x"))
    stage.fresh()
    stage.studio()
    for name, (x, z, turn) in SPOTS.items():
        mod = importlib.import_module(name + "_model")
        ob = stage.load(rig.pose(mod.build(), name, hip=mod.HIP), name=name, override=mod.COLOURS, atlas=mod.ATLAS)
        for mat in ob.data.materials:  # the slots have the same names on every vehicle
            mat.name = f"{name}_{mat.name}"
        ob.location, ob.rotation_euler = (x, -z, 0), (0, 0, math.radians(turn))
    stage.shoot(out, (0.3, 4.0, 17.5), (0.2, 0.95, -2.0), size, lens=46, samples=int(os.environ.get("SAMPLES", 32)))


if __name__ == "__main__":
    main()
