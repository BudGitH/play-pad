"""check: build one vehicle, measure its outline against the sheets and render it (PLAY-032).

Usage: python check.py seal out_dir [clay|colour] [views,comma,separated]
"""

import importlib
import json
import os
import sys
import time

import cv2
import numpy as np

import stage
from sheets import framed, view

CAMS = {
    "q34": ((5.2, 1.9, 8.2), (0, 0.62, 0.15), 62), "r34": ((5.2, 2.0, -8.2), (0, 0.62, -0.15), 62),
    "nose": ((1.9, 1.0, 5.2), (0.25, 0.62, 1.9), 60), "tail": ((1.9, 1.1, -5.2), (0.25, 0.62, -1.9), 60),
}


def outlines(mod, mesh, masks):
    """Print and return the outline error per view."""
    out = {}
    for axis, V in (("side", mod.VSIDE), ("front", mod.VFRONT), ("rear", mod.VREAR)):
        path = os.path.join(masks, f"{mod.NAME}-{axis}.png")
        if not os.path.exists(path):
            continue
        V = framed(f"{mod.NAME}-{axis}", V)
        ref = cv2.imread(path, 0)  # twice the view's size
        turned = axis == "side" and getattr(mod, "FLIP", 0)  # a side view that faces right
        if turned:
            ref = ref[:, ::-1].copy()
        h, w = ref.shape
        if V.ymap:  # read a stretched view through its feature table before comparing
            rows = np.arange(h) / 2
            metres = np.interp(rows, *V.ymap)
            want = (V.ground - rows) * V.scale
            order = np.argsort(metres)
            source = np.interp(want, metres[order], rows[order]) * 2
            grid = np.repeat(source[:, None].astype(np.float32), w, 1)
            ref = cv2.remap(ref, np.tile(np.arange(w, dtype=np.float32), (h, 1)), grid, cv2.INTER_LINEAR)
        seen = mesh
        if hasattr(mod, "drawn"):  # leave out what this drawing does not show
            p, n, u, m, o = mesh.arrays()
            k = np.array(mod.drawn(axis, p.mean(1), o, m), bool)
            seen = type(mesh)().add(p[k], n[k], m[k], o[k], u[k])
        got = stage.outline(seen, axis, 2 / V.scale, (w, h), (V.cx * 2, V.ground * 2))
        iou, mean, p95 = stage.compare(ref, got)
        out[axis] = dict(iou=round(float(iou), 4), mean_mm=round(float(mean / 2 * V.scale * 1000), 1), p95_mm=round(float(p95 / 2 * V.scale * 1000), 1))
        print("outline", axis, out[axis])
        pic = cv2.resize(view(f"{mod.NAME}-{axis}"), (w, h), interpolation=cv2.INTER_CUBIC)
        if turned:
            pic = pic[:, ::-1].copy()
        c, _ = cv2.findContours(got, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        if V.ymap:
            pic = cv2.remap(pic, np.tile(np.arange(w, dtype=np.float32), (h, 1)), grid, cv2.INTER_LINEAR)
        cv2.drawContours(pic, c, -1, (0, 0, 255), 1)
        cv2.imwrite(os.path.join(masks, f"cmp-{mod.NAME}-{axis}.png"), pic)
    return out


def main():
    """Command line entry."""
    name, out = sys.argv[1], sys.argv[2]
    look = sys.argv[3] if len(sys.argv) > 3 else "clay"
    wanted = (sys.argv[4] if len(sys.argv) > 4 else "q34,side,front").split(",")
    os.makedirs(out, exist_ok=True)
    mod = importlib.import_module(name + "_model")
    t = time.time()
    mesh = mod.build()
    print("triangles", mesh.count(), "built in", round(time.time() - t, 1), "s")
    if os.environ.get("MASKS"):
        print(json.dumps(outlines(mod, mesh, os.environ["MASKS"])))
    stage.fresh()
    stage.load(mesh, clay=look == "clay", override=getattr(mod, "COLOURS", None), atlas=getattr(mod, "ATLAS", None))
    stage.studio()
    cams = {**CAMS, **getattr(mod, "CAMS", {})}
    span = getattr(mod, "SPAN", 5.2)
    for v in wanted:
        if v in ("side", "front", "rear", "top"):
            eye = {"side": (30, 0.8, 0), "front": (0, 0.8, 30), "rear": (0, 0.8, -30), "top": (0, 30, 0)}[v]
            at = (0, 0.8, 0)
            size = (1400, 560) if v == "side" else (760, 600) if v != "top" else (620, 1240)
            stage.shoot(f"{out}/{name}-{look}-{v}.png", eye, at, size, ortho=span if v in ("side", "top") else 2.5, samples=16)
        else:
            eye, at, lens = cams[v]
            size, samples = ((800, 450), 12) if os.environ.get("DRAFT") else ((1200, 675), 20)
            stage.shoot(f"{out}/{name}-{look}-{v}.png", eye, at, size, lens=lens, samples=samples)
    print("done", round(time.time() - t, 1), "s")


if __name__ == "__main__":
    main()
