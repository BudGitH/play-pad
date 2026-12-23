"""fit: the game's real heroes in a new vehicle: does anything touch, and where (PLAY-032)?

    DRIVERS=<dir of tools/export-drivers.mjs> python fit.py <name> [hero,hero]

Every triangle of the seated hero is tested against every triangle of the vehicle. The hands on
the wheel or grips and the body pressing into the soft seat are contacts, not faults, and are left out.
"""

import importlib
import json
import os
import sys

import bpy  # noqa: F401  (makes mathutils importable)
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from rig import RIGS

HEROES = ("dani", "boy", "girl")


def hero(who, pose, folder=None):
    """One exported hero: triangles, colours and joints in the hip frame."""
    folder = folder or os.environ["DRIVERS"]
    with open(os.path.join(folder, f"{who}-{pose}.json"), encoding="utf-8") as f:
        d = json.load(f)
    p = np.array(d["pos"], float)
    n = len(p) // 9
    return p[: n * 9].reshape(-1, 3, 3), np.array(d["col"], float)[: n * 3].reshape(-1, 3), {k: np.array(v) for k, v in d["joints"].items()}


def seat_of(name, side=-1):
    """Where the hip joints go, in the vehicle's drawn size (a scaled vehicle: before scaling)."""
    x, y, z = importlib.import_module(name + "_model").HIP
    return np.array([x * side, y, z])


def seated(name, who, side=-1):
    """(triangles, colours, joints) of a hero in the vehicle's own frame at its drawn size."""
    tri, col, joints = hero(who, name)
    k = 1 / RIGS[name].get("scale", 1)
    at = seat_of(name, side)
    return tri * k + at, col, {q: v * k + at for q, v in joints.items()}


def tree(tri):
    """A search tree over triangles."""
    return BVHTree.FromPolygons([Vector(q) for q in tri.reshape(-1, 3)], [(3 * k, 3 * k + 1, 3 * k + 2) for k in range(len(tri))], epsilon=0.0)


def touching(tri, joints, mesh, name):
    """{(owner, material): (pairs, centre, size)} of the vehicle's triangles the hero cuts."""
    p, _, _, m, o = mesh.arrays()
    c = tri.mean(1)
    held = np.zeros(len(c), bool)
    for hand in ("handL", "handR"):
        held |= np.linalg.norm(c - joints[hand], axis=1) < 0.16 / RIGS[name].get("scale", 1)
    low = c[:, 1] < c[:, 1].min() + 0.42  # hips and thighs: they press into the cushion
    lo, hi = tri.reshape(-1, 3).min(0) - 0.05, tri.reshape(-1, 3).max(0) + 0.05
    near = ((p.max(1) > lo) & (p.min(1) < hi)).all(1)
    p, m, o = p[near], m[near].astype(str), o[near].astype(str)
    if not len(p):
        return {}
    found = {}
    for a, b in tree(tri).overlap(tree(p)):
        if held[a] and o[b] in ("steer", "fork") or low[a] and m[b] == "seat":
            continue
        found.setdefault((str(o[b]), str(m[b])), []).append(c[a])
    return {k: (len(v), np.round(np.mean(v, 0), 2).tolist(), np.round(np.ptp(v, 0), 2).tolist()) for k, v in found.items()}


def headroom(tri, joints, mesh):
    """Smallest distance (m) from the head to the shell above it."""
    p, _, _, _, o = mesh.arrays()
    k = ~np.isin(o, ["inside", "steer"])
    shell = tree(p[k])
    head = tri[tri[..., 1].min(1) > joints["head"][1] + 0.1].reshape(-1, 3)[::25]
    return min(shell.find_nearest(Vector(q))[3] for q in head)


def report(name, who, mesh, side=-1):
    """Print what a hero touches; returns the number of touching pairs."""
    tri, _, joints = seated(name, who, side)
    hits = touching(tri, joints, mesh, name)
    print(f"{name:8s} {who:5s} crown {tri[..., 1].max():.3f} m, head to shell {headroom(tri, joints, mesh) * 100:.1f} cm:", "clear" if not hits else "")
    for k, v in sorted(hits.items(), key=lambda t: -t[1][0]):
        print("   ", k, v)
    return sum(v[0] for v in hits.values())


if __name__ == "__main__":
    model = importlib.import_module(sys.argv[1] + "_model").build()
    for person in (sys.argv[2] if len(sys.argv) > 2 else ",".join(HEROES)).split(","):
        report(sys.argv[1], person, model)
