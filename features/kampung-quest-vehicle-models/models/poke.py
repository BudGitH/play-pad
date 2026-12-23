"""poke: does the inner lining show through the outer skin anywhere (PLAY-032)?

    python poke.py <name> [step mm]

Looks at the vehicle from both sides, the front, the rear and above through a fine grid of rays and
lists the patches where the first thing hit is lining ("trim"), which should only be seen through glass.
"""

import importlib
import sys

import bpy  # noqa: F401  (makes mathutils importable)
import cv2
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

VIEWS = {"left": (0, 1, 2, 1), "right": (0, 1, 2, -1), "front": (2, 1, 0, 1), "rear": (2, 1, 0, -1), "top": (1, 0, 2, 1)}


def patches(mesh, step=0.006, bad=("trim",)):
    """[(view, centre, area cm2, owner)] of lining seen from outside."""
    p, _, _, m, o = mesh.arrays()
    m = m.astype(str)
    tree = BVHTree.FromPolygons([Vector(q) for q in p.reshape(-1, 3)], [(3 * k, 3 * k + 1, 3 * k + 2) for k in range(len(p))], epsilon=0.0)
    lo, hi = p.reshape(-1, 3).min(0), p.reshape(-1, 3).max(0)
    wrong = np.isin(m, bad)
    out = []
    for view, (axis, a, b, sign) in VIEWS.items():
        A, B = np.arange(lo[a] + step, hi[a], step), np.arange(lo[b] + step, hi[b], step)
        seen = np.zeros((len(A), len(B)), np.uint8)
        who = {}
        ray = Vector([0, 0, 0])
        ray[axis] = -sign
        at = Vector([0, 0, 0])
        at[axis] = (hi[axis] + 1) if sign > 0 else (lo[axis] - 1)
        for i, u in enumerate(A):
            at[a] = u
            for j, v in enumerate(B):
                at[b] = v
                hit = tree.ray_cast(at, ray)[2]
                if hit is not None and wrong[hit]:
                    seen[i, j] = 1
                    who[i, j] = hit
        n, lab, stats, mid = cv2.connectedComponentsWithStats(seen, connectivity=8)
        for k in range(1, n):
            spot = np.argwhere(lab == k)[0]
            hit = who[tuple(spot)]
            out.append((view, np.round(p[hit].mean(0), 3).tolist(), round(stats[k, 4] * step * step * 1e4, 1), str(o[hit])))
    return sorted(out, key=lambda t: -t[2])


if __name__ == "__main__":
    name = sys.argv[1]
    found = patches(importlib.import_module(name + "_model").build(), float(sys.argv[2]) / 1000 if len(sys.argv) > 2 else 0.006)
    print(name, len(found), "patches", round(sum(f[2] for f in found), 1), "cm2")
    for f in found[:12]:
        print("   ", *f)
