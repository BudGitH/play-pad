"""game: the light game version of a traced vehicle (PLAY-032, steps 4 and 5 of MODELING.md).

Purpose: split a source model into the parts the game moves, keep one copy of what is mirrored or
         repeated, reduce it to a triangle budget per tier and measure the outline against the source.
Use:     python game.py seal [alphard ...]
Writes:  <WORK>/<name>.npy with the reduced pieces; pack.py turns them into the game's data files.
"""

import base64
import importlib
import json
import os
import subprocess
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

import rig
import vkit

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("WORK", "/tmp/kq-vehicles")
SWAP = {"door0": "door1", "door2": "door3", "gate0": "gate1"}
# Triangles drawn for a whole vehicle, per tier.
BUDGET = {
    "seal": {"hi": 16000, "low": 7600}, "alphard": {"hi": 16000, "low": 7600}, "buzz": {"hi": 17000, "low": 7800}, "dyna": {"hi": 14000, "low": 7000},
    "bus": {"hi": 23000, "low": 14000}, "vstrom": {"hi": 13000, "low": 5600}, "mobot": {"hi": 12000, "low": 5200},
}
FINE = {"hi": 0.67, "low": 0.42}  # sides of round parts against the traced model
# The roof panel that fades while driving: half width (0 = as far as the dark panel goes), least height, back, front.
ROOF = {"seal": (0, 1.24, -0.85, 0.55), "alphard": (0.62, 1.58, -1.9, 0.72), "buzz": (0.56, 1.80, -1.8, 0.62), "dyna": (0.62, 1.8, 0.72, 1.86), "bus": (0.86, 2.7, 3.0, 4.95)}
# How much a surface counts against the painted body: linings and the cabin are seen through dark glass, tyres
# and bright rings have to stay round.
HIDDEN = ("inside", "rearinside", "driver", "steer", "deck")
LOOSE = {"inside": 0.15, "rearinside": 0.15, "driver": 0.15, "steer": 0.5, "deck": 0.5}
HEAVY = {"rubber": 4.0, "gap": 0.5, "matte": 0.4, "gun": 0.5}
# Thin lines are held harder at their borders, or they would tear into shreds: shut lines, bright strips, lamps.
THIN = {"gap": 12, "silver": 10, "chrome": 10, "drl": 12, "tail": 10, "brake": 10, "head": 10}
# The same for the cab's lining: the lorry's is seen from the front, and daylight came in where it tore.
LINING = {"dyna": 12}


def corner_ids(p, grain=1e-4):
    """The welded point number of every triangle corner."""
    q = np.round(p.reshape(-1, 3) / grain).astype(np.int64)
    return np.unique(q, axis=0, return_inverse=True)[1].reshape(-1, 3)


def islands(p):
    """The connected piece every triangle belongs to."""
    c = corner_ids(p)
    n = c.max() + 1
    a, b = np.r_[c[:, 0], c[:, 1]], np.r_[c[:, 1], c[:, 2]]
    return connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(n, n)), directed=False)[1][c[:, 0]]


def sheets(p):
    """Like islands, but a piece ends where two neighbours face opposite ways: all of a sheet can be turned as one."""
    c = corner_ids(p)
    n, f = c.max() + 1, np.repeat(np.arange(len(c)), 3)
    a, b = c.reshape(-1), c[:, [1, 2, 0]].reshape(-1)
    order = np.argsort(b * n + a, kind="stable")  # a neighbour runs along the shared edge the other way
    at = np.searchsorted((b * n + a)[order], a * n + b)
    good = (at < len(order)) & ((b * n + a)[order[np.minimum(at, len(order) - 1)]] == a * n + b)
    mate = f[order[at[good]]]
    return connected_components(coo_matrix((np.ones(len(mate)), (f[good], mate)), shape=(len(c), len(c))), directed=False)[1]


def key(p, slot, owner, grain=5e-4):
    """A hashable name of a triangle: middle, size, colour and owner."""
    mid, size = p.mean(1), np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1)
    q = np.round(np.c_[mid / grain, size / 1e-5]).astype(np.int64)
    return [(*row, s, o) for row, s, o in zip(q.tolist(), slot, owner)]


def near(have, k):
    """Is the triangle, or one a rounding step away, in the set?"""
    if k in have:
        return True
    x, y, z, a, s, o = k
    return any((x + i, y + j, z + l, a + b, s, o) in have for i in (-1, 0, 1) for j in (-1, 0, 1) for l in (-1, 0, 1) for b in (-1, 0, 1))


def driver_side(name, arrays):
    """Triangles that change sides with the driver: in the right-hand-drive car but not in the other."""
    if name == "bus" or name in rig.TWO:
        return np.zeros(len(arrays[0]), bool)
    other = importlib.import_module(name + "_model").build(drive=1).arrays()
    other = roofed(name, other) if name in ROOF else other
    have = set(key(other[0], other[3].tolist(), other[4].tolist()))
    p, _, _, m, o = arrays
    return np.array([not near(have, k) for k in key(p, m.tolist(), o.tolist())])


def sliced(arrays, axis, at):
    """The triangles cut along a plane, so that a panel can end on a straight line."""
    p, n, u, m, o = arrays
    d = p[..., axis] - at
    d = np.where(np.abs(d) < 2e-4, 0, d)
    through = (d.min(1) < 0) & (d.max(1) > 0)
    out = [[a[~through]] for a in arrays]
    for k in np.flatnonzero(through):
        for side in (1, -1):  # clip the triangle to one side of the plane (Sutherland and Hodgman)
            ring = []
            for i in range(3):
                j = (i + 1) % 3
                a, b = d[k, i] * side, d[k, j] * side
                if a >= 0:
                    ring.append((p[k, i], n[k, i], u[k, i]))
                if a * b < 0:
                    t = a / (a - b)
                    ring.append(tuple(q[k, i] * (1 - t) + q[k, j] * t for q in (p, n, u)))
            # start at the same corner on both halves of the vehicle, so that they stay each other's mirror image
            low = min(range(len(ring)), key=lambda i: tuple(np.round((ring[i][0][2], ring[i][0][1], abs(ring[i][0][0])), 5))) if ring else 0
            ring = ring[low:] + ring[:low]
            for i in range(1, len(ring) - 1):
                for a, c in zip(out[:3], range(3)):
                    a.append(np.array([[ring[0][c], ring[i][c], ring[i + 1][c]]]))
                out[3].append(m[k:k + 1]), out[4].append(o[k:k + 1])
    return tuple(np.concatenate(a) for a in out)


def roofed(name, arrays):
    """Give the panel over the heads the owner "roof": it fades while somebody drives."""
    x, y, z0, z1 = ROOF[name]
    if x:
        for axis, at in ((0, x), (0, -x), (2, z0), (2, z1)):
            high = arrays[0][..., 1].mean(1) > y
            some = sliced(tuple(a[high] for a in arrays), axis, at)
            arrays = tuple(np.concatenate([a[~high], b]) for a, b in zip(arrays, some))
    p, n, u, m, o = arrays
    c, up = p.mean(1), np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    flat = np.abs(up[:, 1]) > 0.6 * np.linalg.norm(up, axis=1)
    k = (o == "body") & (c[:, 1] > y) & (c[:, 2] > z0) & (c[:, 2] < z1) & np.isin(m, ["paint", "paint2", "black", "trim"]) & flat
    k &= (np.abs(c[:, 0]) < x) if x else (m != "paint")
    o = o.astype("U12").copy()
    o[k] = "roof"
    return p, n, u, m, o


def lamps(name, p, slot, owner):
    """Name the lamps the game switches: the sheet's slots, told apart by where they are."""
    out = slot.astype("U12")
    x, y, z = np.abs(p.mean(1)[:, 0]), p.mean(1)[:, 1], p.mean(1)[:, 2]
    amber = slot == "amber"
    out[amber] = "ind"
    if name == "seal":
        out[(slot == "drl") & (y > 0.70)] = "head"
        out[(slot == "red") & (y > 0.80)] = "tail"
        out[(slot == "red") & (y < 0.60)] = "brake"
        out[(slot == "darkred") & (x > 0.67)] = "brakedark"
        out[(slot == "lampdark") & (z > 1.95) & (y > 0.74)] = "lampdark"
    if name == "alphard":
        out[(slot == "drl") & (y < 0.6)] = "head"
        out[(slot == "lens") & (z > 2.0) & (y > 0.7)] = "head"
        out[(slot == "lens") & (z < 0)] = "reverse"
        out[slot == "red"] = "tail"
        out[(slot == "red") & (y > 1.6)] = "brake"
        out[(slot == "red") & (x < 0.745) & (y > 1.07) & (y < 1.28)] = "brake"
    if name == "buzz":
        out[(slot == "lens") & (z > 0)] = "head"
        out[(slot == "lens") & (z < 0)] = "reverse"
        out[slot == "red"] = "tail"
        out[(slot == "red") & (y > 1.6)] = "brake"
        out[slot == "darkred"] = "brakedark"
        out[(slot == "red") & (y < 0.6)] = "red"
    if name == "dyna":
        out[(slot == "lens") & (z > 0) & (y > 0.55) & (x < 0.65)] = "head"
        out[(slot == "lens") & (z < 0)] = "reverse"
        out[slot == "red"] = "tail"
        out[amber & (y < 0.5)] = "amber"
    if name == "bus":
        out[(slot == "lens") & (z > 0) & (y > 0.58)] = "head"
        out[(slot == "lens") & (z < 0)] = "reverse"
        out[slot == "red"] = "tail"
        out[(slot == "red") & (z < -5.0) & (y > 2)] = "brake"
        out[slot == "darkred"] = "brakedark"
        out[amber & (y < 0.62)] = "amber"
    if name == "vstrom":
        out[(slot == "lens") & (y < 1.05) & (x < 0.13)] = "head"
        out[slot == "red"] = "tail"
        out[(slot == "red") & (owner == "fork")] = "red"
        out[slot == "darkred"] = "brakedark"
    if name == "mobot":
        out[amber] = "amber"  # reflectors
        out[np.isin(slot, ["lens", "drl"]) & (z > 0.3) & (y < 0.75)] = "head"
        out[slot == "red"] = "tail"
    return out


def split(name, arrays):
    """The vehicle as pieces: dicts of p, n, u, slot, owner (per triangle) plus kind and how they repeat.

    twin: also drawn mirrored; wheel pieces sit at the origin with their places in `at`."""
    if name in ROOF:
        arrays = roofed(name, arrays)
    p, n, u, m, o = arrays
    drive = driver_side(name, arrays)
    slot = lamps(name, p, m, o)
    o = o.astype("U12").copy()
    o[drive & (o != "steer")] = "driver"
    hubs = rig.hubs(Loaded(arrays))
    out, wheels = [], {}
    if name in rig.TWO:
        for own in ("wheelF", "wheelR"):
            k = o == own
            out.append(piece(p[k] - hubs[own], n[k], u[k], slot[k], o[k], "wheel", False, [[*map(float, hubs[own]), 1]]))
    else:
        for axle in "FR":
            k = o == f"wheel{axle}L"
            hub = hubs[f"wheel{axle}L"]
            q = p[k] - hub
            wheels[axle] = piece(q, n[k], u[k], slot[k], np.full(k.sum(), "wheel" + axle), "wheel", False, [[*map(float, hub), 1], [-float(hub[0]), *map(float, hub[1:]), -1]])
        same = len(wheels["F"]["p"]) == len(wheels["R"]["p"]) and np.abs(wheels["F"]["p"] - wheels["R"]["p"]).max() < 2e-3
        if same:  # one wheel for all four
            wheels["F"]["at"] += wheels.pop("R")["at"]
        out += wheels.values()
    rest = ~np.char.startswith(o, "wheel")
    out += halves(p[rest], n[rest], u[rest], slot[rest], o[rest])
    return out


def seen(p, glass, step):
    """Per triangle: the picture dots that show its outer side and its inner side, from many views (tools/facing.mjs)."""
    a, b = (os.path.join(WORK, f"face{os.getpid()}{k}.json") for k in "ab")
    with open(a, "w", encoding="utf-8") as f:
        json.dump(dict(p=text(p, "<f4"), **{"pass": text(glass, "u1")}, step=step), f)
    subprocess.run(["node", os.path.join(HERE, "..", "tools", "facing.mjs"), a, b], check=True)
    with open(b, encoding="utf-8") as f:
        got = json.load(f)
    os.remove(a), os.remove(b)
    return [np.frombuffer(base64.b64decode(got[k]), "<f4").astype(float) for k in ("front", "back")]


def outward(name, arrays):
    """Every surface turned to the side it is seen from. The game draws one side only, so a part that was modelled
    inside out would be a hole there. First the vehicle as a whole decides; a part that cannot be seen from outside
    (the cabin, a door's lining) is looked at with only its own kind round it."""
    p, n, u, m, o = arrays
    part = np.unique(np.char.add(np.char.add(sheets(p).astype("U8"), m.astype("U12")), o.astype("U12")), return_inverse=True)[1]
    glass = np.isin(m, ["glass", "tint", "clear"]).astype(np.uint8)
    step = 0.004 if name in rig.TWO else 0.008
    votes = np.zeros((2, part.max() + 1))
    for k, side in enumerate(seen(p, glass, step)):
        votes[k] = np.bincount(part, side, part.max() + 1)
    hidden = votes.sum(0) < 25
    for own in np.unique(o[hidden[part]]):
        mine = o == own
        alone = [np.bincount(part[mine], side, part.max() + 1) for side in seen(p[mine], glass[mine], step)]
        votes = np.where(hidden, votes + alone, votes)
    turn = (votes[1] > 1.5 * votes[0])[part]
    p, n, u = p.copy(), n.copy(), u.copy()
    p[turn], n[turn], u[turn] = p[turn][:, ::-1], n[turn][:, ::-1], u[turn][:, ::-1]
    wrong = np.einsum("ijk,ik->ij", n, np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])) < 0
    n[wrong & turn[:, None]] *= -1
    print(name, "turned", int(turn.sum()), "of", len(p), "triangles outward:", sorted(set(np.char.add(np.char.add(m[turn], ":"), o[turn]).tolist())))
    return p, n, u, m, o


class Loaded:
    """Arrays with the reader rig.hubs expects."""

    def __init__(self, arrays):
        self.a = arrays

    def arrays(self):
        """The arrays."""
        return self.a


def piece(p, n, u, slot, owner, kind, twin=False, at=None):
    """One piece record."""
    return dict(p=p, n=n, u=u, slot=slot, owner=owner, kind=kind, twin=twin, at=at or [])


def halves(p, n, u, slot, owner):
    """Split into what is mirrored (its left half, kept once), the rest, and the pictures."""
    x = p[..., 0]
    names = owner.astype("U12")
    pictures = np.isin(slot, ["decal", "led"])
    single = np.isin(names, ["steer", "driver"]) | pictures
    mate = [SWAP.get(k, k) for k in names.tolist()]
    mine = key(p, slot.tolist(), names.tolist())
    have = set(key(p * (-1, 1, 1), slot.tolist(), names.tolist()))
    left = x.min(1) >= -1e-4
    twin = np.array([bool(a) and not s and near(have, k) for a, s, k in zip(left, single, key(p, slot.tolist(), mate))])
    kept = set(key(p[twin] * (-1, 1, 1), slot[twin].tolist(), [mate[k] for k in np.flatnonzero(twin)]))
    double = np.array([not t and near(kept, k) for t, k in zip(twin, mine)])
    out = []
    for kind, pair, k in (("body", True, twin), ("body", False, ~twin & ~double & ~pictures), ("badge", False, pictures)):
        if k.any():
            out.append(piece(p[k], n[k], u[k], slot[k], names[k], kind, pair))
    return out


def weld(q):
    """A piece as shared points, triangles and a group (colour and part) per triangle, without hairline cracks."""
    c = corner_ids(q["p"])
    first = np.unique(c.reshape(-1), return_index=True)[1]
    p = q["p"].reshape(-1, 3)[first]
    a, b = cKDTree(p).query_pairs(1.6e-4, output_type="ndarray").T  # the same point, rounded two ways
    same = connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(len(p), len(p))), directed=False)[1]
    c = np.unique(same, return_index=True)[1][same[c]]
    names, g = np.unique(np.char.add(np.char.add(q["slot"], ":"), q["owner"]), return_inverse=True)
    good = (c[:, 0] != c[:, 1]) & (c[:, 1] != c[:, 2]) & (c[:, 0] != c[:, 2])
    t, g = zipped(p, c[good], g[good])
    return dict(p=p, t=t, g=g, names=names.tolist())


def open_edges(t):
    """The edges that only one triangle has: rows of (from, to, triangle, corner)."""
    f, k = np.repeat(np.arange(len(t)), 3), np.tile(np.arange(3), len(t))
    e = np.c_[t[f, k], t[f, (k + 1) % 3]]
    _, back, times = np.unique(np.sort(e, axis=1), axis=0, return_inverse=True, return_counts=True)
    one = times[back.reshape(-1)] == 1
    return np.c_[e, f, k][one]


def zipped(p, t, g, reach=6e-4):
    """Close hairline cracks: where a long open edge has points of the neighbours on it, its triangle is
    split at those points. (They come from flat triangles that the tracing left out.)"""
    t, g = t.tolist(), g.tolist()
    for _ in range(4):
        rows = open_edges(np.array(t))
        ends = np.unique(rows[:, :2])
        tree, done, more = cKDTree(p[ends]), set(), 0
        for a, b, f, k in rows.tolist():
            if f in done:
                continue
            way = p[b] - p[a]
            long = np.linalg.norm(way)
            near_ = [v for v in ends[tree.query_ball_point((p[a] + p[b]) / 2, long / 2)].tolist() if v not in t[f]]
            s = [float((p[v] - p[a]) @ way) / long**2 for v in near_]
            on = sorted((x, v) for x, v in zip(s, near_) if 1e-3 < x < 1 - 1e-3 and np.linalg.norm(p[v] - p[a] - x * way) < reach)
            if not on:
                continue
            run, c = [a, *(v for _, v in on), b], t[f][(k + 2) % 3]
            fan = [[u, v, c] for u, v in zip(run, run[1:])]
            t[f], g[f] = fan[0], g[f]
            t += fan[1:]
            g += [g[f]] * (len(fan) - 1)
            done.add(f)
            more += 1
        if not more:
            break
    return np.array(t), np.array(g)


def weight(name, tier):
    """How much a group's surface counts (1 = the painted body)."""
    slot, owner = name.split(":")
    if owner.startswith("wheel") and tier == "low":  # few sides left: spend what there is on the face
        return {"rubber": 6, "silver": 9, "white": 9, "black": 5, "paint": 5, "chrome": 6}.get(slot, 0.5)
    if owner.startswith("wheel") and slot == "black":  # vents and spokes: small, and in plain view
        return 6.0
    if owner in HIDDEN or slot == "trim":
        return LOOSE.get(owner, 0.12)
    return HEAVY.get(slot, 1.0)


def text(a, kind):
    """An array as base64."""
    return base64.b64encode(np.ascontiguousarray(a, kind).tobytes()).decode()


def border(name, model=""):
    """How hard the borders of a group are held."""
    slot, owner = name.split(":")
    if slot == "trim" and owner in ("body", "roof"):
        return LINING.get(model, 1)
    return THIN.get(slot, 1) if owner not in HIDDEN and not owner.startswith("wheel") else 1


def reduce(pieces, budgets, tag="", model=""):
    """Reduce the welded pieces together; one list of reduced pieces per budget."""
    job = dict(budgets=budgets, pieces=[])
    for q in pieces:
        w = q["w"]
        times = max(1, len(q["at"])) * (2 if q["twin"] else 1)
        job["pieces"].append(dict(p=text(w["p"], "<f4"), t=text(w["t"], "<u4"), g=text(w["g"], "<u2"), w=[weight(k, tag) for k in w["names"]], b=[border(k, model) for k in w["names"]], times=times, twin=q["twin"]))
    a, b = (os.path.join(WORK, f"job{os.getpid()}{tag}{k}.json") for k in "ab")
    with open(a, "w", encoding="utf-8") as f:
        json.dump(job, f)
    subprocess.run(["node", os.path.join(HERE, "..", "tools", "simplify.mjs"), a, b], check=True)
    with open(b, encoding="utf-8") as f:
        got = json.load(f)
    os.remove(a), os.remove(b)
    read = lambda s, kind, n: np.frombuffer(base64.b64decode(s), kind).reshape(-1, n).astype(float if kind == "<f4" else int)
    return [(tier["drawn"], [dict(p=read(x["p"], "<f4", 3), t=read(x["t"], "<u4", 3), g=read(x["g"], "<u2", 1)[:, 0]) for x in tier["pieces"]]) for tier in got]


def shade(q, light, reach=16):
    """Corner normals of a reduced piece, taken from the source surface next to each corner."""
    src = np.char.add(np.char.add(q["slot"], ":"), q["owner"])
    out = np.zeros((len(light["t"]), 3, 3))
    P = light["p"][light["t"]]
    flat = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    flat /= np.maximum(np.linalg.norm(flat, axis=1, keepdims=True), 1e-12)
    for k, name in enumerate(q["w"]["names"]):
        mine, theirs = light["g"] == k, src == name
        if not mine.any():
            continue
        points, normals = q["p"][theirs].reshape(-1, 3), q["n"][theirs].reshape(-1, 3)
        n = min(reach, len(points))
        d, near_ = cKDTree(points).query(P[mine].reshape(-1, 3), k=n)
        d, near_ = d.reshape(-1, n), near_.reshape(-1, n)
        face = np.repeat(flat[mine], 3, 0)
        facing = np.einsum("ijk,ik->ij", normals[near_], face)
        w = np.where(facing > 0.55, 1 / (d + 0.002) ** 2, 0)
        v = np.einsum("ij,ijk->ik", w, normals[near_])
        size = np.linalg.norm(v, axis=1, keepdims=True)
        out[mine] = np.where(size > 1e-9, v / np.maximum(size, 1e-9), face).reshape(-1, 3, 3)
    return out


def whole(pieces):
    """Every drawn triangle of a reduced vehicle as arrays p, n, u, slot, owner (for checks and pictures)."""
    out = [[], [], [], [], []]

    def put(p, n, u, slot, owner, mirror=False, at=(0, 0, 0)):
        if mirror:
            p, n, u = p[:, ::-1] * (-1, 1, 1), n[:, ::-1] * (-1, 1, 1), u[:, ::-1]
            owner = np.array([SWAP.get(k, k) for k in owner.tolist()])
        for a, b in zip(out, (p + np.asarray(at), n, u, slot, owner)):
            a.append(b)

    for q in pieces:
        r = q.get("light")
        if q["kind"] == "badge":
            parts = tuple(q[k] for k in ("p", "n", "u", "slot", "owner"))
        else:
            names = np.array([k.split(":") for k in q["w"]["names"]])[r["g"]]
            parts = (r["p"][r["t"]], r["n"], np.zeros((len(r["t"]), 3, 2)), names[:, 0], names[:, 1])
        for x, y, z, s in q["at"] or [(0, 0, 0, 1)]:
            put(*parts, s < 0, (x, y, z))
        if q["twin"]:
            put(*parts, True)
    return [np.concatenate(a) for a in out]


def make(name):
    """Reduce one vehicle for both tiers, save it and print what came out."""
    os.makedirs(WORK, exist_ok=True)
    out = {}
    for tier, fine in FINE.items():
        vkit.FINE = fine
        source = outward(name, importlib.import_module(name + "_model").build().arrays())
        pieces = split(name, source)
        for q in pieces:
            q["w"] = weld(q)
        solid = [q for q in pieces if q["kind"] != "badge"]
        [(drawn, light)] = reduce(solid, [BUDGET[name][tier]], tier, name)
        for q, r in zip(solid, light):
            q["light"] = {**r, "n": shade(q, r)}
        out[tier] = pieces
        rows = [(q["kind"], "x2" if q["twin"] else "", len(q["p"]), len(q["light"]["t"])) for q in solid]
        print(name, tier, "source", len(source[0]), "drawn", drawn, "stored", sum(r[3] for r in rows), rows)
    np.save(os.path.join(WORK, name + ".npy"), np.array([out], dtype=object), allow_pickle=True)


if __name__ == "__main__":
    for each in sys.argv[1:]:
        make(each)
