"""pack: the reduced vehicles as the game's data files (PLAY-032, step 5 of MODELING.md).

Purpose: turn <WORK>/<name>.npy (game.py) into js/figures/vehicle-data-<name>.js, check the outline of what the
         game will draw against the traced model, and write the sheet of marks as vehicle-atlas-data.js.
Use:     python pack.py seal [alphard ...]   (after game.py)      python pack.py atlas
Format:  per tier the pieces { p: int16 points, n: int8 normals, t: uint16 triangles (sorted by group),
         g: [[slot, part, triangles], ...], twin: also drawn mirrored, at: [[x, y, z, side], ...] wheel places },
         badge pieces add u: uint16 picture places. Points are in units of `grain` metres.
"""

import base64
import importlib
import io
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image

import game
import rig
import stage
from vkit import Mesh

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "..", "games", "kampung-quest", "js", "figures")
SCALE = {name: rig.RIGS[name]["scale"] for name in rig.TWO}
LONG = {"seal": "BYD Seal", "alphard": "Toyota Alphard", "buzz": "Volkswagen ID. Buzz", "dyna": "Toyota Dyna", "bus": "SG Bus (MAN)", "vstrom": "Suzuki V-Strom 250 SX", "mobot": "MOBOT folding e-bike"}
LIFT = 0.004  # the marks stand this far off the reduced surface (m), so that no corner of it comes through


def b64(a, kind):
    """An array as base64."""
    return base64.b64encode(np.ascontiguousarray(a, kind).tobytes()).decode()


def smooth_groups(p, n, limit=0.90):
    """One normal per point and crease side: corners at the same place that face nearly the same way share it."""
    face = np.repeat(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), 3, axis=0)
    flat_p, flat_n = np.round(p.reshape(-1, 3) / 2e-4).astype(np.int64), n.reshape(-1, 3).copy()
    lost = ~(np.linalg.norm(flat_n, axis=1) > 0.5)  # a corner without a normal takes its triangle's
    flat_n[lost] = face[lost] / np.maximum(np.linalg.norm(face[lost], axis=1, keepdims=True), 1e-12)
    place = np.unique(flat_p, axis=0, return_inverse=True)[1].reshape(-1)
    order = np.argsort(place, kind="stable")
    out = flat_n.copy()
    for run in np.split(order, np.flatnonzero(np.diff(place[order])) + 1):
        left = list(run)
        while left:
            first = left[0]
            mine = {k for k in left if k == first or flat_n[k] @ flat_n[first] > limit}
            v = flat_n[list(mine)].sum(0)
            out[list(mine)] = v / max(np.linalg.norm(v), 1e-9)
            left = [k for k in left if k not in mine]
    return out.reshape(-1, 3, 3)


def packed(p, n, u, slot, owner, grain, slots, parts, picture):
    """Triangles as one record of shared points, sorted by colour and part."""
    s = np.array([slots.index(k) for k in slot.tolist()])
    o = np.array([parts.index(k) for k in owner.tolist()])
    group = o * 1000 + s
    order = np.argsort(group, kind="stable")
    p, n, u, group = p[order], n[order], u[order], group[order]
    mid = np.abs(p[..., 0]) < 1e-4
    soft = mid & (np.abs(n[..., 0]) < 0.5)
    n = np.where(soft[..., None], n * (0, 1, 1), n)  # the two halves meet without a crease
    n = n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
    table = np.c_[np.round(p.reshape(-1, 3) / grain), np.round(n.reshape(-1, 3) * 127), np.repeat(group, 3), np.round(u.reshape(-1, 2) * 65535) * picture].astype(np.int64)
    rows, index = np.unique(table, axis=0, return_inverse=True)
    index = index.reshape(-1, 3)
    good = (index[:, 0] != index[:, 1]) & (index[:, 1] != index[:, 2]) & (index[:, 0] != index[:, 2])
    index, group = index[good], group[good]
    # points in the order they are used, which packs and draws better
    seen, first = np.unique(index.reshape(-1), return_index=True)
    rank = np.empty(len(rows), np.int64)
    use = seen[np.argsort(first)]
    rank[use] = np.arange(len(use))
    rows, index = rows[use], rank[index]
    assert len(rows) < 65536 and np.abs(rows[:, :3]).max() < 32768
    runs = [[int(g % 1000), int(g // 1000), int((group == g).sum())] for g in np.unique(group)]
    out = dict(p=b64(rows[:, :3], "<i2"), n=b64(rows[:, 3:6], "i1"), t=b64(index, "<u2"), g=runs)
    if picture:
        out["u"] = b64(rows[:, 7:9], "<u2")
    return out, len(rows), len(index)


def record(name, tiers):
    """The whole data record of a vehicle and what it weighs."""
    k = SCALE.get(name, 1.0)
    grain = 2e-4 if name == "bus" else 1e-4
    flat = lambda key: sorted({x for t in tiers.values() for q in t for x in (np.char.partition(np.array(q["w"]["names"]), ":")[:, key] if q["kind"] != "badge" else q["slot" if key == 0 else "owner"]).tolist()})
    slots, parts = flat(0), flat(2)
    data = dict(grain=grain, slots=slots, parts=parts, tiers={})
    for tier, pieces in tiers.items():
        rows, points, tris = [], 0, 0
        for q in pieces:
            picture = q["kind"] == "badge"
            if picture:
                p, n, u, slot, owner = (q[x] for x in ("p", "n", "u", "slot", "owner"))
                p = p + n * LIFT
            else:
                r = q["light"]
                names = np.array([x.split(":") for x in q["w"]["names"]])[r["g"]]
                p, u, slot, owner = r["p"][r["t"]], np.zeros((len(r["t"]), 3, 2)), names[:, 0], names[:, 1]
                n = smooth_groups(p, r["n"])
            rec, a, b = packed(p * k, n, u, slot, owner, grain, slots, parts, picture)
            rec["kind"] = q["kind"]
            if q["twin"]:
                rec["twin"] = True
            if q["at"]:
                rec["at"] = [[round(v * k, 4) for v in at[:3]] + [at[3]] for at in q["at"]]
            rows.append(rec)
            points, tris = points + a, tris + b
        data["tiers"][tier] = rows
        print(f"  {tier}: {points} points, {tris} triangles stored")
    return data


def outline(name, tiers, step=0.004):
    """How far the outline drawn in the game is from the traced one: 95th percentile and share of the length."""
    out = {}
    source = importlib.import_module(name + "_model").build()
    p = source.arrays()[0].reshape(-1, 3)
    lo, hi = p.min(0), p.max(0)
    long = hi[2] - lo[2]
    for tier, pieces in tiers.items():
        a = game.whole(pieces)
        light = Mesh().add(a[0], a[1], a[3], a[4], a[2])
        for axis in ("side", "front", "rear"):
            wide, left = (long, -hi[2]) if axis == "side" else (hi[0] - lo[0], lo[0] if axis == "front" else -hi[0])
            size = (int(wide / step) + 40, int(hi[1] / step) + 40)
            where = (20 - left / step, size[1] - 20)
            masks = [stage.outline(m, axis, 1 / step, size, where) for m in (source, light)]
            iou, mean, p95 = stage.compare(*masks)
            out[f"{tier} {axis}"] = dict(iou=round(float(iou), 4), mean_mm=round(float(mean) * step * 1000, 1), p95_mm=round(float(p95) * step * 1000, 1), share=round(float(p95) * step / long * 100, 2))
    return out


HEAD = """/* ============================================================================
 * FILE: %s
 * PURPOSE: %s
 *          GENERATED by features/kampung-quest-vehicle-models/models/pack.py (PLAY-032): do not edit by hand.
 *          %s
 * ========================================================================== */
"""


def write(name, purpose, how, body):
    """Write one generated script."""
    path = os.path.normpath(os.path.join(OUT, name))
    with open(path, "w", encoding="utf-8") as f:
        f.write(HEAD % (name, purpose, how) + "/* eslint-disable */\n// prettier-ignore\n" + body + "\n")
    print("  wrote", name, os.path.getsize(path) >> 10, "KB")


def main(names):
    """Pack the vehicles named, or the atlas."""
    for name in names:
        if name == "atlas":
            # 256 colours: a fifth of the size, no difference to be seen on lettering
            full = Image.open(os.path.join(HERE, "atlas.png")).convert("RGBA")
            small = io.BytesIO()
            full.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(small, "PNG", optimize=True)
            uri = "data:image/png;base64," + base64.b64encode(small.getvalue()).decode()
            write("vehicle-atlas-data.js", "Kampung Quest: the vehicles' marks, plates and the bus's sign (one picture).", "Read by js/figures/vehicle-traced.js; the switch F.VehicleTraced.decals leaves them all off.", f'(window.KQ = window.KQ || {{}}).Figures = window.KQ.Figures || {{}};\nwindow.KQ.Figures.VehicleAtlas = "{uri}";')
            continue
        tiers = np.load(os.path.join(game.WORK, name + ".npy"), allow_pickle=True)[0]
        print(name)
        data = record(name, tiers)
        fit = outline(name, tiers)
        worst = max(fit.values(), key=lambda r: r["share"])
        print("  outline", json.dumps(fit))
        assert worst["share"] <= 2, (name, worst)
        text = json.dumps(data, separators=(",", ":"))
        write(f"vehicle-data-{name}.js", f"Kampung Quest: the {LONG[name]} as light meshes for both quality tiers.", "Format: see pack.py; read by js/figures/vehicle-traced.js.", f"(window.KQ = window.KQ || {{}}).Figures = window.KQ.Figures || {{}};\n(window.KQ.Figures.VehicleData = window.KQ.Figures.VehicleData || {{}}).{name} = {text};")


if __name__ == "__main__":
    main(sys.argv[1:])
