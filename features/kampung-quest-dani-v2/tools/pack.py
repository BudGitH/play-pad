"""Pack Dani's light mesh for the game: weights + quantised arrays + atlas -> dani-body-data.js.

Reads models/dani_game.glb, dani_joints.json, dani_atlas_blank.png and dani_atlas.png.
Weights are written from the measured joints (a ramp across each joint), then smoothed over the
surface so no single edge takes a whole bend. Run: python3 features/kampung-quest-dani-v2/tools/pack.py
"""
import base64, io, json, struct
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent.parent
OUT = HERE.parent.parent / "games/kampung-quest/js/figures/dani-body-data.js"
BONES = ["hips", "legL", "kneeL", "footL", "legR", "kneeR", "footR", "torso", "head",
         "armL", "foreL", "handL", "armR", "foreR", "handR"]
B = {k: i for i, k in enumerate(BONES)}


def read_glb(path):
    raw = path.read_bytes()
    n = struct.unpack("<I", raw[12:16])[0]
    doc = json.loads(raw[20:20 + n])
    blob = raw[28 + n:]
    prim = doc["meshes"][0]["primitives"][0]

    def acc(i):
        a = doc["accessors"][i]
        v = doc["bufferViews"][a["bufferView"]]
        t = {5126: "<f4", 5123: "<u2", 5125: "<u4"}[a["componentType"]]
        w = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
        off = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(blob, t, a["count"] * w, off).reshape(-1, w)

    at = prim["attributes"]
    return acc(at["POSITION"]), acc(at["NORMAL"]), acc(at["TEXCOORD_0"]), acc(prim["indices"]).ravel()


def ramp(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# The leg's centre line (height, |x|, z), read off the mesh; below 0.10 the foot spreads round it.
SHIN = np.array([[0.00, 0.114, -0.004], [0.10, 0.112, -0.003], [0.14, 0.1055, -0.001],
                 [0.18, 0.1035, -0.001], [0.24, 0.096, 0.005]])
ANKLE_Y = 0.092


def bump(y, low, high):
    """1 at the ankle, falling smoothly to 0 `low` below it and `high` above it."""
    return np.where(y < ANKLE_Y, ramp(y, ANKLE_Y - low, ANKLE_Y), 1 - ramp(y, ANKLE_Y, ANKLE_Y + high))


def shape_ankles(P):
    """Give the straight tube of a leg an ankle: narrow above the foot, a calf behind the shin, a heel
    that stands out behind, two ankle bones and a lower instep. Vertices only move; loops stay."""
    x, y, z = P.T.astype(float)
    ax = np.abs(x)
    cx, cz = np.interp(y, SHIN[:, 0], SHIN[:, 1]), np.interp(y, SHIN[:, 0], SHIN[:, 2])
    below = 1 - ramp(y, 0.225, 0.245)
    dx, dz = ax - cx, z - cz
    # only the column under the shin narrows: the toes and the front of the foot keep their shape
    column = 1 - ramp(dz, 0.055, 0.105)
    waist = bump(y, 0.055, 0.075)
    kx = 1 - 0.27 * waist * column
    kz = 1 - np.where(dz < 0, 0.27, 0.30 * column) * bump(y, 0.050, 0.075)
    calf = np.exp(-(((y - 0.185) / 0.035) ** 2)) * ramp(-dz, 0.0, 0.05) * 0.007
    heel = np.exp(-(((y - 0.026) / 0.022) ** 2)) * ramp(-dz, 0.02, 0.06) * 0.006
    bone = np.exp(-(((y - 0.083) / 0.011) ** 2) - ((dz + 0.002) / 0.016) ** 2) * 0.0045
    nx = cx + dx * kx + np.sign(dx) * bone * ramp(np.abs(dx), 0.015, 0.035)
    nz = cz + dz * kz - calf - heel
    # the instep slopes down from the ankle to the toes in place of a hump
    drop = ramp(dz, 0.02, 0.07) * (1 - ramp(dz, 0.105, 0.135)) * ramp(y, 0.030, 0.075) * 0.016
    out = np.stack([np.sign(x) * (ax + (nx - ax) * below), y - drop * below, z + (nz - z) * below], 1)
    return np.where((below > 0)[:, None], out, P)


# The foot (metres, left side; z = forward). It came as a slab 14 cm wide from heel to toes and stood off to the outside
# of the ankle, which read as a fin. Half widths wanted on the inner and the outer side of the ankle's middle:
FOOT_X = 0.112
FOOT_OLD = (0.040, 0.100)
FOOT_IN = np.array([[-0.075, 0.041], [-0.02, 0.038], [0.03, 0.038], [0.09, 0.042], [0.16, 0.042]])
FOOT_OUT = np.array([[-0.075, 0.052], [-0.02, 0.043], [0.03, 0.043], [0.09, 0.050], [0.16, 0.049]])
# The gaps between the five toes: where the mesh has them (all toes alike), and where they belong (a big toe first).
GAPS_OLD = np.array([0.0775, 0.1055, 0.1296, 0.1538, 0.1778, 0.2090])
GAPS_NEW = np.array([0.0700, 0.1000, 0.1180, 0.1340, 0.1485, 0.1610])
TOES_OLD = (GAPS_OLD[1:] + GAPS_OLD[:-1]) / 2
TOE_LONG = np.array([1.12, 1.00, 0.84, 0.68, 0.80])  # how far each reaches, times what it did


def shape_feet(P):
    """A child's foot in place of the slab: slim at the heel, wider at the ball, five round toes with gaps between
    them that get shorter to the outside. Vertices only move; loops stay."""
    x, y, z = P.T.astype(float)
    ax = np.abs(x)
    low = 1 - ramp(y, 0.066, 0.098)
    dx = ax - FOOT_X
    k_in = np.interp(z, FOOT_IN[:, 0], FOOT_IN[:, 1]) / FOOT_OLD[0]
    k_out = np.interp(z, FOOT_OUT[:, 0], FOOT_OUT[:, 1]) / FOOT_OLD[1]
    slab = FOOT_X + dx * np.where(dx < 0, k_in, k_out)
    toe = ramp(z, 0.080, 0.118)
    nx = slab + (np.interp(ax, GAPS_OLD, GAPS_NEW) - slab) * toe
    nx = np.where((toe > 0) & (ax > GAPS_OLD[-1]), GAPS_NEW[-1], nx)
    # flatter to the front, and every toe its own length
    ny = y * (1 - 0.36 * ramp(z, 0.045, 0.120))
    nz = np.where(z > 0.1, 0.1 + (z - 0.1) * np.interp(ax, TOES_OLD, TOE_LONG), z)
    # the gaps: back and down between two toes
    gap = np.exp(-((ax[:, None] - GAPS_OLD[None, 1:-1]) / 0.0042) ** 2).max(1) * ramp(z, 0.106, 0.128)
    nz -= gap * 0.013
    ny -= gap * ramp(y, 0.018, 0.045) * 0.012
    out = np.stack([np.sign(x) * (ax + (nx - ax) * low), y + (ny - y) * low, z + (nz - z) * low], 1)
    return np.where((y < 0.098)[:, None], out, P)


def renormal(P, N, F, moved):
    """Smooth normals for the moved vertices (seam copies share one), the model's own elsewhere."""
    _, weld = np.unique(np.round(P, 5), axis=0, return_inverse=True)
    weld = weld.ravel()
    t = F.reshape(-1, 3)
    n = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])
    total = np.zeros((weld.max() + 1, 3))
    for c in range(3):
        np.add.at(total, weld[t[:, c]], n)
    total /= np.maximum(np.linalg.norm(total, axis=1, keepdims=True), 1e-12)
    return np.where(moved[:, None], total[weld], N)


def weights(P, J):
    x, y, z = P.T
    ax = np.abs(x)
    W = np.zeros((len(P), len(BONES)))
    head = ramp(y, J["head"][1] - 0.03, J["head"][1] + 0.02)
    upper = ramp(y, 0.43, 0.55)
    # the arm starts at the armhole: a slanted ramp, so the flank under the armpit stays on the torso
    arm = ramp(ax + 0.55 * np.clip(y - 0.72, -0.08, 0.05), 0.10, 0.175) * ramp(y, 0.655, 0.70)
    arm = arm * (1 - head)
    fore = ramp(ax, J["foreL"][0] - 0.028, J["foreL"][0] + 0.028)
    hand = ramp(ax, J["handL"][0] - 0.018, J["handL"][0] + 0.014)
    leg = 1 - ramp(y, J["legL"][1] - 0.055, J["legL"][1] + 0.06)
    knee = 1 - ramp(y, J["kneeL"][1] - 0.035, J["kneeL"][1] + 0.035)
    # the ankle ramp leans with the instep: the front of the foot belongs to the foot higher up
    foot = 1 - ramp(y - 0.35 * np.clip(z - 0.03, 0, 0.1), J["footL"][1] - 0.025, J["footL"][1] + 0.025)
    left = ramp(x, -0.02, 0.02)
    for s, w in (("L", left), ("R", 1 - left)):
        W[:, B["leg" + s]] = w * leg * (1 - knee)
        W[:, B["knee" + s]] = w * leg * knee * (1 - foot)
        W[:, B["foot" + s]] = w * leg * knee * foot
        side = (x > 0) if s == "L" else (x < 0)
        W[:, B["arm" + s]] = side * arm * (1 - fore)
        W[:, B["fore" + s]] = side * arm * fore * (1 - hand)
        W[:, B["hand" + s]] = side * arm * fore * hand
    W[:, B["head"]] = head
    W[:, B["torso"]] = upper * (1 - head) * (1 - arm)
    W[:, B["hips"]] = (1 - upper) * (1 - leg)
    return W / W.sum(1, keepdims=True)


def smooth(W, P, F, rounds):
    """Average over the surface (seam copies welded by position), mostly keeping the ramp."""
    _, weld = np.unique(np.round(P, 5), axis=0, return_inverse=True)
    weld = weld.ravel()
    n = weld.max() + 1
    w = np.zeros((n, W.shape[1]))
    w[weld] = W
    tri = weld[F.reshape(-1, 3)]
    e = np.unique(np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1), axis=0)
    e = e[e[:, 0] != e[:, 1]]
    deg = np.bincount(e.ravel(), minlength=n)[:, None]
    for _ in range(rounds):
        acc = np.zeros_like(w)
        np.add.at(acc, e[:, 0], w[e[:, 1]])
        np.add.at(acc, e[:, 1], w[e[:, 0]])
        w = 0.5 * w + 0.5 * acc / np.maximum(deg, 1)
    return w[weld]


def four(W):
    idx = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, idx, 1)
    w = w / w.sum(1, keepdims=True)
    q = np.floor(w * 255 + 0.5).astype(int)
    q[:, 0] += 255 - q.sum(1)  # exactly 255 in total
    idx[q == 0] = 0
    return idx.astype(np.uint8), q.astype(np.uint8)


def sole(P, ground):
    """The sole's outline in the side plane: [z, height above ground] of the lowest point per slice."""
    f = P[(P[:, 0] > 0) & (P[:, 1] < 0.06)]
    cuts = np.linspace(f[:, 2].min(), f[:, 2].max(), 9)
    rows = [f[(f[:, 2] >= a) & (f[:, 2] <= b)] for a, b in zip(cuts, cuts[1:])]
    low = [r[r[:, 1].argmin()] for r in rows if len(r)]
    return [[round(float(q[2]), 4), round(float(q[1] - ground), 4)] for q in low]


def b64(a):
    return base64.b64encode(a.tobytes()).decode()


def picture(path, box=None):
    im = Image.open(path).convert("RGB")
    im = im.crop(box) if box else im
    f = io.BytesIO()
    im.save(f, "WEBP", quality=90, method=6)
    return "data:image/webp;base64," + base64.b64encode(f.getvalue()).decode()


def main():
    P, N, UV, F = read_glb(HERE / "models/dani_game.glb")
    info = json.loads((HERE / "models/dani_joints.json").read_text())
    flat = P
    P = shape_feet(shape_ankles(flat))
    N = renormal(P, N, F, np.linalg.norm(P - flat, axis=1) > 1e-5)
    W = smooth(weights(P, info["joints"]), P, F, 3)
    idx, w = four(W)
    lo, hi = P.min(0), P.max(0)
    q = np.round((P - lo) / (hi - lo) * 65535).astype("<u2")
    data = {
        "v": 1, "bones": BONES, "n": len(P), "tris": len(F) // 3,
        "lo": [round(float(c), 6) for c in lo], "hi": [round(float(c), 6) for c in hi],
        "joints": info["joints"], "head": info["head"], "ground": info["ground"],
        "atlas": info["atlas"], "sole": sole(P, info["ground"]),
        "p": b64(q), "nrm": b64(np.round(np.clip(N, -1, 1) * 127).astype(np.int8)),
        "uv": b64(np.round(np.clip(UV, 0, 1) * 65535).astype("<u2")),
        "f": b64(F.astype("<u2")), "si": b64(idx), "sw": b64(w),
        "blank": picture(HERE / "models/dani_atlas_blank.png"),
        "happy": picture(HERE / "models/dani_atlas.png"),
    }
    head = "// GENERATED by features/kampung-quest-dani-v2/tools/pack.py\n"
    OUT.write_text(head + "(function (KQ) {\n  \"use strict\";\n  const F = (KQ.Figures = KQ.Figures || {});\n"
                   "  F.DaniBodyData = " + json.dumps(data, separators=(",", ":")) + ";\n})((window.KQ = window.KQ || {}));\n")
    print("verts", len(P), "tris", len(F) // 3, "KB", OUT.stat().st_size // 1024,
          "max bones/vert", int((w > 0).sum(1).max()), "uv", UV.min(0), UV.max(0))


main()
