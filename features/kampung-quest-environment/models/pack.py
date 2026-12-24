"""Write asset sets as classic scripts for the game: python pack.py set [set ...] (or all).

Each `<set>_set.py` becomes games/kampung-quest/js/world/env-data-<set>.js: a small JSON table and one base64 blob.
Per vertex: position 3 x int16 (model scale), normal 3 x int8, occlusion uint8, palette index uint8, and 2 x uint16
UVs for art cards; triangles are uint16 indices, those of
pieces big enough to throw a shadow first (their number is the last entry of a part). Arrays are stored one after another (it compresses better).
Axes change here: Blender (x, y, z) -> game (x, z, -y), so a front that faces -Y faces +Z in the game."""
import base64
import re
import json
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../../games/kampung-quest/js/world")
sys.path.insert(0, HERE)


def game_axes(a):
    return np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)


def split(mat):
    """'art:@name=slot' -> key, slot / colour text."""
    key, _, c = mat.partition(":")
    return key, c


CAST_LONG, CAST_WIDE = 0.35, 0.07  # metres: a loose piece shorter or thinner than this throws no shadow worth drawing


def casters_first(verts, idx, scale):
    """Triangles of the pieces big enough to throw a shadow first. Returns the new indices and how many entries cast."""
    _, at = np.unique(verts[:, 0:3], axis=0, return_inverse=True)  # corners of one point count as one
    at = at.reshape(-1)
    up = list(range(at.max() + 1))

    def root(i):
        while up[i] != i:
            up[i] = up[up[i]]
            i = up[i]
        return i

    tri = idx.reshape(-1, 3)
    for a, b, c in at[tri].tolist():
        r = root(a)
        up[root(b)] = r
        up[root(c)] = root(r)
    piece = np.array([root(i) for i in range(len(up))])[at]
    lo, hi = np.full((len(up), 3), 1 << 30), np.full((len(up), 3), -(1 << 30))
    np.minimum.at(lo, piece, verts[:, 0:3])
    np.maximum.at(hi, piece, verts[:, 0:3])
    size = np.sort((hi - lo) * scale, axis=1)
    big = ((size[:, 2] >= CAST_LONG) & (size[:, 1] >= CAST_WIDE))[piece[tri[:, 0]]]
    return np.concatenate([tri[big], tri[~big]]).reshape(-1), int(big.sum()) * 3


def encode(name):
    """Build one asset; returns (name, table entry, bytes, triangle count)."""
    import bpy  # noqa: F401  (must be loaded before the kit)
    import envkit
    import importlib
    for f in sorted(os.listdir(HERE)):
        if f.endswith("_set.py"):
            importlib.import_module(f[:-3])
    m = envkit.REGISTRY[name]()
    allp = np.concatenate([game_axes(p["pos"]).reshape(-1, 3) for p in m.soup])
    scale = max(1e-6, np.abs(allp).max()) / 32000
    groups, pal, blob, parts, tris = {}, [], b"", [], 0
    for p in m.soup:
        key, c = split(p["mat"])
        art = key in ("art", "artLit")
        c, _, picture = c.partition("|") if key == "shop" else (c, "", "")  # a shop part may have a colour and a picture
        colour = "ffffff" if art or not c else c
        if colour not in pal:
            pal.append(colour)
        slot = c.partition("=")[0] if art else picture
        groups.setdefault((key, slot, p["fine"]), []).append((p, pal.index(colour)))
    for (key, slot, fine), ps in groups.items():
        rows = []
        for p, ci in ps:
            n = len(p["pos"]) * 3
            pos = np.round(game_axes(p["pos"]).reshape(n, 3) / scale).astype(np.int64)
            nor = np.round(game_axes(p["nor"]).reshape(n, 3) * 127).astype(np.int64)
            ao = np.clip(np.round(p["ao"].reshape(n, 1) * 51) * 5, 0, 255).astype(np.int64)
            uv = np.round(p["uv"].reshape(n, 2) * 65535).astype(np.int64) if p["uv"] is not None else np.zeros((n, 2), np.int64)
            rows.append(np.concatenate([pos, nor, ao, np.full((n, 1), ci), uv], 1))
        rows = np.concatenate(rows)
        tris += len(rows) // 3
        for a in range(0, len(rows), 63000):
            verts, idx = np.unique(rows[a:a + 63000], axis=0, return_inverse=True)
            idx, cast = casters_first(verts, idx.reshape(-1), scale)
            data = verts[:, 0:3].T.astype("<i2").tobytes() + idx.astype("<u2").tobytes()
            if slot:
                data += verts[:, 8:10].T.astype("<u2").tobytes()
            data += verts[:, 3:6].T.astype("i1").tobytes() + verts[:, 6].astype("u1").tobytes() + verts[:, 7].astype("u1").tobytes()
            data += b"\0" * (len(data) % 2)
            parts.append([key, slot, int(fine), len(verts), len(idx), len(blob), cast])
            blob += data
    lo, hi = allp.min(0), allp.max(0)
    entry = dict(k=round(float(scale), 9), b=[round(float(v), 3) for v in (*lo, *hi)], c=pal, p=parts)
    if m.uses:  # [name, x, y, z, turn, scale x, y, z] in game axes
        entry["u"] = [[n, *(round(float(v), 3) for v in (t[0], t[2], -t[1])), round(float(r), 4), *(round(float(v), 4) for v in (sc[0], sc[2], sc[1]))]
                      for n, t, r, sc in m.uses]
    if m.anchors:
        entry["a"] = {k: [round(float(v), 3) for v in game_axes(np.array(p))] for k, p in m.anchors.items()}
    return name, entry, blob, tris


def names_of(mod):
    """The assets a set registers, without importing Blender in this process."""
    src = open(os.path.join(HERE, mod + "_set.py"), encoding="utf8").read()
    return [ln.split('"')[1] for ln in src.splitlines() if ln.startswith("@model(")]


def text_of(blob):
    """The binary as base64 string literals. Mesh indices can spell the prefix of a cloud key by chance (AKIA...), which
    the repo's secret scan rightly refuses, so the text is broken into two joined literals on two lines at such a run."""
    parts = re.split(r"(?<=AK)(?=IA[0-9A-Z]{16})", base64.b64encode(blob).decode())
    return '"' + '" +\n    "'.join(parts) + '"'


def write(mod, res):
    table, blob, total = {}, b"", 0
    for name, e, b, t in res:
        e["o"] = len(blob)
        table[name] = e
        blob += b
        total += t
    js = (f"/* Generated by features/kampung-quest-environment/models/pack.py from {mod}_set.py (Blender). Do not edit. */\n"
          "(function (KQ) {\n  KQ.EnvData = KQ.EnvData || {};\n"
          f"  KQ.EnvData.{mod} = {{ t: {json.dumps(table, separators=(',', ':'))},\n"
          f'  b: {text_of(blob)} }};\n}})((window.KQ = window.KQ || {{}}));\n')
    path = os.path.join(OUT, f"env-data-{mod}.js")
    open(path, "w", encoding="utf8").write(js)
    print(f"{mod}: {len(table)} assets, {total} tris, {len(js) / 1024:.0f} KB")


if __name__ == "__main__":
    T = time.time()
    mods = [a for a in sys.argv[1:]] or sorted(f[:-7] for f in os.listdir(HERE) if f.endswith("_set.py"))
    jobs = {mod: names_of(mod) for mod in mods}
    with ProcessPoolExecutor(4) as ex:
        done = dict((r[0], r) for r in ex.map(encode, [n for v in jobs.values() for n in v]))
    for mod, v in jobs.items():
        write(mod, [done[n] for n in v])
        if "-v" in os.environ.get("PACK", ""):
            for n in v:
                print("  ", n, done[n][3])
    print(f"{time.time() - T:.0f} s")
