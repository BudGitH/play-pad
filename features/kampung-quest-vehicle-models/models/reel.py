"""reel: the pictures the owner approves a model by (PLAY-032).

    DRIVERS=<dir> python reel.py <name> <clay|turn|move> <out dir> [part/parts]

clay: grey turntable stills; turn: colour turntable; move: doors, steering, wheels, joint, stand.
Each clip is a row of separate stills (stitched with ffmpeg afterwards). part/parts splits the
frames over several processes.
"""

import importlib
import math
import os
import sys

import bpy
import numpy as np

import show
import stage

SIZE = (600, 375)
FRAMES = {"clay": 8, "turn": 16, "move": 28}
# distance of the camera, its height, the point it looks at, lens
VIEW = {
    "seal": (9.6, 2.3, (0, 0.62, 0), 62), "alphard": (10.4, 2.6, (0, 0.85, 0), 62),
    "dyna": (10.4, 2.9, (0, 0.95, 0), 62), "bus": (21.0, 5.0, (0, 1.35, 0), 56), "vstrom": (6.0, 1.9, (0, 0.98, 0), 52),
}
SIDE = {"seal": (-52, None), "alphard": (-128, None), "dyna": (-55, None), "bus": (38, None), "vstrom": (-48, None)}


def ease(t):
    """0..1 with a soft start and stop."""
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def there_and_back(t, a, b):
    """0 -> 1 -> 0 while t runs from a to b."""
    q = (t - a) / (b - a)
    return ease(q * 2.6) if q < 0.5 else ease((1 - q) * 2.6)


def motion(name, t):
    """The state of the moving parts at time t (0..1): first the doors, then driving."""
    drive = min(1.0, max(0.0, (t - 0.5) / 0.5))
    state = dict(roll=drive * 9.0, steer=math.sin(drive * 2 * math.pi) * 0.9)
    door = there_and_back(t, 0.0, 0.5)
    late = there_and_back(t, 0.08, 0.5)
    if name in ("seal", "alphard"):
        state["doors"] = {"door1": door, "door3": late}
    elif name == "dyna":
        state.update(doors={"door1": door}, gates=late)
    elif name == "bus":
        state.update(doors={"door0": door, "door2": door}, bend=-math.sin(drive * 2 * math.pi - 0.5) * 0.42 * ease(drive * 5) * ease((1 - drive) * 5))
    else:
        state.update(stand=1 - ease(t / 0.3))
    return state


def eye_of(name, kind, angle):
    """(eye, look, lens) of the camera that stands at this angle round the vehicle."""
    far, high, look, lens = VIEW[name]
    if name == "vstrom" and kind != "move":  # no rider: closer
        far, high, look = 4.6, 1.5, (0, 0.66, 0)
    return (far * math.sin(angle), high, far * math.cos(angle)), look, lens


def still(name, kind, k, angle, out):
    """Render still k of a clip from this angle; the scene is already set."""
    eye, look, lens = eye_of(name, kind, angle)
    stage.shoot(os.path.join(out, f"{name}-{kind}-{k:02d}.png"), eye, look, SIZE, lens=lens, samples=int(os.environ.get("SAMPLES", 10)))


def clip(name, kind, frames, base, out):
    """The asked frames of a clip. Only the camera moves in clay and turn, so the scene is built once."""
    n = FRAMES[kind]
    if kind != "move":
        show.scene(name, dict(stand=1) if name == "vstrom" else {}, None, None, kind == "clay", mesh=base)
        bpy.context.scene.render.use_persistent_data = True
    for k in frames:
        if kind == "move":
            show.scene(name, motion(name, k / n), "dani", None, False, mesh=base)
            still(name, kind, k, math.radians(SIDE[name][0]), out)
        else:
            still(name, kind, k, 2 * math.pi * k / n + 0.6, out)


def main():
    """Command line entry."""
    name, kind, out = sys.argv[1:4]
    part, parts = (int(q) for q in (sys.argv[4] if len(sys.argv) > 4 else "0/1").split("/"))
    base = importlib.import_module(name + "_model").build()
    os.makedirs(out, exist_ok=True)
    clip(name, kind, range(part, FRAMES[kind], parts), base, out)


if __name__ == "__main__":
    np.seterr(all="ignore")
    main()
