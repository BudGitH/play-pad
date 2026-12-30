"""compare: the reference views and the model's straight-on renders, at the same scale (PLAY-032).

    python compare.py <name> <out.jpg>

Top row: the owner's drawing. Bottom row: the model, same framing, no perspective.
"""

import importlib
import os
import sys

import cv2
import numpy as np

import stage
from sheets import framed, view


def main():
    """Render side, front, rear and compose the sheet."""
    name, out = sys.argv[1], sys.argv[2]
    mod = importlib.import_module(name + "_model")
    mesh = mod.build()
    stage.fresh()
    stage.load(mesh, override=getattr(mod, "COLOURS", None), atlas=getattr(mod, "ATLAS", None))
    stage.studio()
    flip = getattr(mod, "FLIP", 0)
    top, low = [], []
    high = 330
    for axis, V in (("side", mod.VSIDE), ("front", mod.VFRONT), ("rear", mod.VREAR)):
        V, side = framed(f"{name}-{axis}", V), framed(f"{name}-side", mod.VSIDE)
        ref = view(f"{name}-{axis}")
        h, w = ref.shape[:2]
        metre_h = mod.VSIDE.scale * view(f"{name}-side").shape[0]  # every view is shown at the side view's true scale
        k = high / metre_h
        size = (int(w * V.scale * k), high)
        tall = int(h * V.scale * k)  # uniform scale only: the picture keeps its own shape, ground lines level
        ref = cv2.resize(ref, (size[0], tall), interpolation=cv2.INTER_AREA if size[0] < w else cv2.INTER_CUBIC)
        drop = int(round((h - V.ground) * V.scale * k - (view(f"{name}-side").shape[0] - side.ground) * mod.VSIDE.scale * k))
        ref = ref[: tall - drop] if drop > 0 else cv2.copyMakeBorder(ref, 0, -drop, 0, 0, cv2.BORDER_REPLICATE)
        ref = ref[-high:] if len(ref) >= high else cv2.copyMakeBorder(ref, high - len(ref), 0, 0, 0, cv2.BORDER_REPLICATE)
        cx = (w / 2 - V.cx) * V.scale  # metres from the centre line to the picture's middle
        ground = (view(f"{name}-side").shape[0] - side.ground) * mod.VSIDE.scale
        cy = metre_h / 2 - ground
        sign = -1 if axis == "side" and flip else 1
        eye = {"side": (30 * sign, cy, -cx), "front": (cx, cy, 30), "rear": (-cx, cy, -30)}[axis]
        at = {"side": (0, cy, -cx), "front": (cx, cy, 0), "rear": (-cx, cy, 0)}[axis]
        if axis == "side" and flip:
            real = (flip - V.cx)
            mid = (w / 2 - real) * V.scale
            eye, at = (-30, cy, mid), (0, cy, mid)
        path = f"{out}.{axis}.png"
        stage.shoot(path, eye, at, size, ortho=max(w * V.scale, metre_h), samples=14)
        low.append(cv2.imread(path)[:, :, :3])
        os.remove(path)
        top.append(ref)
    gap = lambda rows: np.hstack([cv2.copyMakeBorder(r, 0, 0, 0, 14, cv2.BORDER_CONSTANT, value=(255, 255, 255)) for r in rows])
    cv2.imwrite(out, np.vstack([gap(top), np.full((10, gap(top).shape[1], 3), 255, np.uint8), gap(low)]), [cv2.IMWRITE_JPEG_QUALITY, 88])


if __name__ == "__main__":
    main()
