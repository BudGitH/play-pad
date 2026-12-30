"""rig: how the parts of each vehicle move: doors, wheels, steering, bus joint, side stand (PLAY-032).

One table, used for the previews here and carried into the game's data file later. Axes: x left,
y up, z forward. States: doors 0..1 per owner, steer -1..1 (+ = to the left), roll (radians), bend
(radians), stand 0..1 (1 = down), gates 0..1.
"""

import math

import numpy as np

from vkit import Mesh, move

# door: (pivot x, y, z), turn about y (degrees, open) or slide (x out, z back)
RIGS = {
    "seal": dict(
        doors={"door0": ((0.88, 0, 0.88), -62), "door2": ((0.90, 0, -0.29), -58)}, steer=34, tilt=14),
    "alphard": dict(
        doors={"door0": ((0.90, 0, 1.03), -60)}, slides={"door2": (0.085, -1.02)}, steer=34, tilt=16),
    "buzz": dict(
        doors={"door0": ((0.93, 0, 1.03), -60)}, slides={"door2": (0.085, -0.98)}, steer=34, tilt=18),
    "dyna": dict(
        doors={"door0": ((0.80, 0, 2.02), -62)}, steer=36, tilt=16,
        gates={"gate0": ((0.83, 0.885, 0), "z", -172), "gate1": ((-0.83, 0.885, 0), "z", 172), "gate2": ((0, 0.885, -2.19), "x", -172)}),
    "bus": dict(
        doors={"door0": ((1.20, 0, 5.02), 86), "door2": ((1.20, 0, 3.92), -86)}, steer=38, tilt=18, joint=(-1.18, -2.08), bend=34),
    "vstrom": dict(doors={}, steer=30, stand=((0.13, 0.245, -0.10), -78), rake=27.0, head=(1.05, 0.30), scale=0.75),
    "mobot": dict(doors={}, steer=32, stand=((0.07, 0.248, -0.344), 105), rake=15.0, head=(0.5624, 0.3978), scale=0.75),
}
TWO = ("vstrom", "mobot")  # one track: a raked fork, a side stand, no doors
MIRROR = {"door0": "door1", "door2": "door3"}


def turn(pivot, **angles):
    """A 4x4 that turns about a pivot (rx, ry, rz in radians)."""
    return move(*pivot) @ move(**angles) @ move(*[-q for q in pivot])


def hubs(mesh):
    """{owner: middle of the wheel}."""
    p, _, _, _, o = mesh.arrays()
    out = {}
    for own in sorted(set(o.tolist())):
        if own.startswith("wheel"):
            q = p[o == own].reshape(-1, 3)
            out[own] = (q.min(0) + q.max(0)) / 2
    return out


def pose(mesh, name, hip=None, side=-1, doors=None, steer=0.0, roll=0.0, bend=0.0, stand=1.0, gates=0.0):
    """A copy of the vehicle with its parts moved. doors: {owner: 0..1}."""
    rig = RIGS[name]
    doors = doors or {}
    p, n, u, m, o = mesh.arrays()
    p, n = p.copy(), n.copy()
    middle = hubs(mesh)

    def put(k, M):
        """Move the chosen triangles by a rigid matrix."""
        p[k] = p[k] @ M[:3, :3].T + M[:3, 3]
        n[k] = n[k] @ M[:3, :3].T

    lock = math.radians(rig["steer"]) * steer
    rake = math.radians(rig.get("rake", 0))
    column = None
    if name in TWO:  # the steering axis leans back by the rake and passes through the head
        head = np.array([0.0, *rig["head"]])
        column = move(*head) @ move(rx=-rake) @ move(ry=lock) @ move(rx=rake) @ move(*-head)
    for own, hub in middle.items():
        k = o == own
        M = turn(hub, rx=roll)
        if own.startswith("wheelF"):
            M = (column if column is not None else turn(hub, ry=lock)) @ M
        put(k, M)
    if column is not None:
        put(o == "fork", column)
        pivot, angle = rig["stand"]
        put(o == "stand", turn(pivot, rx=math.radians(angle) * (1 - stand)))
    for own, (pivot, angle) in rig["doors"].items():
        put(o == own, turn(pivot, ry=math.radians(angle) * doors.get(own, 0)))
        twin = MIRROR[own]
        if name != "bus":
            put(o == twin, turn((-pivot[0], *pivot[1:]), ry=-math.radians(angle) * doors.get(twin, 0)))
    for own, (out, back) in rig.get("slides", {}).items():
        for who, s in ((own, 1), (MIRROR[own], -1)):
            t = doors.get(who, 0)
            put(o == who, move(x=s * out * min(1, t / 0.18), z=back * max(0, (t - 0.12) / 0.88)))
    for own, (pivot, axis, angle) in rig.get("gates", {}).items():
        put(o == own, turn(pivot, **{"r" + axis: math.radians(angle) * gates}))
    if hip is not None and "tilt" in rig:
        at = (hip[0] * side, hip[1] + 0.32, hip[2] + 0.21)
        t = math.radians(rig["tilt"] - 180)
        put(o == "steer", move(*at) @ move(rx=t) @ move(rz=-lock * 3) @ move(rx=-t) @ move(*[-q for q in at]))
    if bend:
        z0, z1 = rig["joint"]
        mid = (z0 + z1) / 2
        whole = turn((0, 0, mid), ry=bend)
        put(np.isin(o, ["rear", "rearbadge", "rearinside", "wheelRL", "wheelRR"]), whole)
        k = o == "bellows"
        q = p[k]
        t = np.clip((z0 - q[..., 2]) / (z0 - z1), 0, 1)[..., None]
        t = t * t * (3 - 2 * t)
        p[k] = q * (1 - t) + (q @ whole[:3, :3].T + whole[:3, 3]) * t
        a = bend * t[..., 0]
        x, z = n[k][..., 0].copy(), n[k][..., 2].copy()
        turned = n[k].copy()
        turned[..., 0], turned[..., 2] = x * np.cos(a) + z * np.sin(a), z * np.cos(a) - x * np.sin(a)
        n[k] = turned
    return Mesh().add(p, n, m, o, u)
