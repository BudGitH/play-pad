"""The rooster and the goose of the flock (PLAY-049), traced from reference/rooster-goose-sheet.png.
Every number is a point read off the sheet: heights and half widths on the front view, depths on the side view."""
import numpy as np
from shapes import BONES, Bird, Body, chain, mix, petal, smooth, srgb, turn, wing

PI = np.pi
SIDES = ((1, "L"), (-1, "R"))

JOINTS = {
    "rooster": dict(body=[0, 0.34, 0.03], neck=[0, 0.5, 0.06], neck2=[0, 0.62, 0.075], head=[0, 0.72, 0.085], jaw=[0, 0.735, 0.15],
                    wing=[0.128, 0.485, 0.06], tip=[0.33, 0.56, 0.06], tail=[0, 0.38, -0.1],
                    thigh=[0.063, 0.27, 0.0], shin=[0.063, 0.175, -0.012], foot=[0.07, 0.035, 0.0]),
    "goose": dict(body=[0, 0.33, 0.0], neck=[0, 0.54, 0.12], neck2=[0, 0.68, 0.095], head=[0, 0.82, 0.09], jaw=[0, 0.852, 0.16],
                  wing=[0.145, 0.475, 0.09], tip=[0.4, 0.52, 0.09], tail=[0, 0.36, -0.24],
                  thigh=[0.07, 0.2, 0.0], shin=[0.07, 0.13, -0.008], foot=[0.072, 0.03, 0.0]),
}


def joints(kind):
    """The place of every bone, in the order of BONES."""
    out = []
    for b in BONES:
        side = {"L": 1, "R": -1}.get(b[-1], 1)
        p = JOINTS[kind][b[:-1] if b[-1] in "LR" else b]
        out.append([p[0] * side, p[1], p[2]])
    return np.array(out)


def eye(B, side, at, r, yaw, iris, white="#f6f4ef", look=(0.0, 0.0), size=0.46):
    """A ball of an eye with iris, pupil and a glint, turned outwards by yaw."""
    T = turn(0, side * yaw, 0)
    B.ball("eye", at, [r, r, r * 0.8], srgb(white), "head", seg=12, rows=8, turn=T)
    for k, (size_k, col, dz) in enumerate(((size, iris, 0.0), (size * 0.56, "#120c0a", 0.06), (size * 0.17, "#ffffff", 0.12))):
        off = np.array([-side * look[0], look[1], 0.0]) + (np.array([side * 0.14, 0.14, 0]) if k == 2 else 0)
        c = np.array([off[0], off[1], np.sqrt(max(0.05, 1 - off[0] ** 2 - off[1] ** 2)) * 0.8 - 0.05 + dz]) * r
        B.ball("iris", at + T @ c, [r * size_k, r * size_k, r * 0.13], srgb(col), "head", seg=9 if k < 2 else 5, rows=4, turn=T)


def claw(B, path, r, col, nail, bone, n=4):
    """A toe with a nail at its end."""
    p = [np.array(q, float) for q in path]
    B.tube("foot", p, r, srgb(col), bone, n=n, seg=5)
    d = (p[-1] - p[-2]) / np.linalg.norm(p[-1] - p[-2])
    a = p[-1] - d * 0.006
    B.tube("nail", [a, a + d * 0.016 + [0, 0.002, 0], a + d * 0.03 - [0, 0.004, 0]], [r[-1] * 0.95, r[-1] * 0.75, 0.002], srgb(nail), bone, n=3, seg=4)


# ------------------------------------------------------------------ the rooster
OR, OR2, RED, RED2 = (srgb(c) for c in ("#f97a12", "#e85a10", "#ee2338", "#cf1a2c"))
TEAL, TEAL2, GREEN, BEAK, LEG = (srgb(c) for c in ("#0c6684", "#0a5069", "#22a07a", "#f8b713", "#eda81a"))

R_BODY = Body([
    (0.165, 0.035, 0.05, -0.03), (0.185, 0.07, 0.1, -0.065), (0.215, 0.098, 0.14, -0.09), (0.25, 0.118, 0.17, -0.11),
    (0.3, 0.132, 0.196, -0.125), (0.355, 0.141, 0.212, -0.122), (0.41, 0.142, 0.219, -0.095), (0.457, 0.14, 0.222, -0.06),
    (0.525, 0.127, 0.212, -0.036), (0.57, 0.108, 0.2, -0.03), (0.61, 0.092, 0.186, -0.025), (0.66, 0.079, 0.17, -0.016),
    (0.7, 0.078, 0.166, -0.006), (0.745, 0.084, 0.172, 0.003), (0.79, 0.082, 0.17, 0.014), (0.83, 0.066, 0.152, 0.034),
    (0.855, 0.043, 0.128, 0.056), (0.868, 0.018, 0.105, 0.078),
])


def rooster():
    B = Bird()
    up = chain([("body", 0, 0), ("neck", 0.5, 0.07), ("neck2", 0.61, 0.05), ("head", 0.7, 0.035)])

    def skin(v):
        t = smooth(0.43, 0.47, v[:, 1])[:, None]
        c = mix(TEAL * (0.86 + 0.2 * smooth(0.15, 0.4, v[:, 1])[:, None]), OR, t)
        face = smooth(0.1, 0.145, v[:, 2]) * smooth(0.685, 0.72, v[:, 1]) * (1 - smooth(0.835, 0.86, v[:, 1]))
        return mix(c, RED, face[:, None])

    B.rings("body", R_BODY.rings(24, 20), skin, up)
    # the bib: two rows of pointed feathers, longest in front, and a loose third one higher up
    for row, (root, tip_f, tip_b, count) in enumerate(((0.5, 0.375, 0.435, 13), (0.56, 0.435, 0.478, 12), (0.61, 0.505, 0.525, 9))):
        for i in range(count):
            a = (i + 0.5 * (row % 2)) / count * 2 * PI
            tip = tip_b + (tip_f - tip_b) * ((1 + np.cos(a)) / 2) ** 1.6 + 0.01 * np.sin(i * 2.4)
            tone = 1 + 0.035 * np.cos(i * 1.7 + row)
            petal(B, R_BODY, "bib", a, root, tip, PI / count * 1.3, lambda u, s: mix(OR, OR2, 0.55 * abs(s) * u) * tone, up, puff=0.009)
    # comb: a middle row of three and a lobe on either side
    for path, r in (
        ([[0, 0.8, 0.165], [0, 0.862, 0.168], [0, 0.915, 0.16]], [0.018, 0.022, 0.01]),
        ([[0, 0.82, 0.14], [0, 0.9, 0.135], [0, 0.962, 0.108]], [0.022, 0.027, 0.012]),
        ([[0, 0.83, 0.1], [0, 0.93, 0.075], [0, 0.985, 0.012]], [0.026, 0.033, 0.012]),
        ([[0, 0.84, 0.07], [0, 0.885, 0.0], [0, 0.9, -0.062]], [0.025, 0.029, 0.011]),
    ):
        B.tube("comb", path, r, lambda v: mix(RED2, RED, smooth(0.8, 0.9, v[:, 1])[:, None]), "head", n=6, seg=8, flat=(0.82, 1.15))
    for s, _ in SIDES:
        B.tube("comb", [[s * 0.006, 0.83, 0.1], [s * 0.042, 0.895, 0.045], [s * 0.05, 0.94, -0.07]], [0.022, 0.03, 0.013],
               lambda v: mix(RED2, RED, smooth(0.8, 0.88, v[:, 1])[:, None]), "head", n=6, seg=8, flat=(0.95, 1.1))
        # red cheeks, grumpy brow, lid, eye
        at = np.array([s * 0.049, 0.79, 0.136])
        B.ball("mask", at + [s * 0.004, -0.004, -0.026], [0.043, 0.05, 0.034], RED, "head", seg=10, rows=6, turn=turn(0, s * 0.62, 0))
        B.ball("cheek", [s * 0.055, 0.743, 0.115], [0.036, 0.036, 0.043], mix(RED, OR, 0.3), "head", seg=9, rows=6)
        eye(B, s, at, 0.033, 0.45, "#5a3217", look=(0.14, -0.1))
        lid = turn(0, s * 0.45, 0) @ turn(0.06, 0, s * 0.16)
        B.ball("lid", at, [0.0362, 0.0365, 0.0315], RED2, "head", seg=12, rows=5, turn=lid, cut=(0.0, 0.43))
        B.tube("brow", [[s * 0.013, 0.812, 0.176], [s * 0.046, 0.832, 0.163], [s * 0.085, 0.816, 0.115]], [0.007, 0.011, 0.005], RED, "head", n=6, seg=7)
        B.ball("wattle", [s * 0.034, 0.668, 0.163], [0.021, 0.046, 0.02], lambda v: mix(RED, RED2, smooth(0.7, 0.73, v[:, 1])[:, None]), "jaw",
               seg=8, rows=6, turn=turn(0.08, 0, s * 0.12))
    beak(B, [(0.0, 0.05, 0.79, 0.0), (0.12, 0.05, 0.782, 0.0), (0.5, 0.034, 0.757, 0.0), (0.85, 0.013, 0.727, 0.0), (1, 0.004, 0.71, 0.0)],
         0.142, 0.243, 0.722, 0.697, BEAK, BEAK * 0.92)
    # the tail: a fan of sickles
    fan = [
        (0.0, [[-0.1, 0.4], [-0.2, 0.56], [-0.33, 0.635], [-0.455, 0.575]], TEAL, 0.066),
        (0.04, [[-0.1, 0.4], [-0.22, 0.52], [-0.36, 0.565], [-0.468, 0.455]], GREEN, 0.066),
        (-0.04, [[-0.1, 0.39], [-0.21, 0.5], [-0.35, 0.52], [-0.45, 0.39]], TEAL, 0.066),
        (0.065, [[-0.1, 0.38], [-0.2, 0.46], [-0.33, 0.46], [-0.415, 0.325]], TEAL, 0.066),
        (-0.065, [[-0.1, 0.38], [-0.2, 0.47], [-0.33, 0.48], [-0.43, 0.34]], GREEN, 0.066),
        (0.085, [[-0.1, 0.37], [-0.2, 0.41], [-0.3, 0.38], [-0.36, 0.225]], GREEN, 0.058),
        (-0.085, [[-0.1, 0.37], [-0.19, 0.41], [-0.29, 0.38], [-0.345, 0.23]], TEAL, 0.058),
        (0.1, [[-0.09, 0.34], [-0.17, 0.355], [-0.24, 0.31], [-0.27, 0.2]], TEAL, 0.052),
        (-0.1, [[-0.09, 0.34], [-0.17, 0.355], [-0.24, 0.31], [-0.275, 0.2]], GREEN, 0.052),
        (0.0, [[-0.1, 0.34], [-0.18, 0.37], [-0.25, 0.32], [-0.285, 0.21]], TEAL2, 0.058),
    ]
    for x, pts, col, w in fan:
        path = [[x * k, h, z] for (z, h), k in zip(pts, (0.3, 0.8, 1.1, 1.25))]
        out = np.array([np.sign(x) * 0.75 if x else 0.5, 0.6, -0.5])
        B.feather("tail", path, w, [(0, TEAL2), (0.3, TEAL), (0.6, col), (1, col * 0.95)], tail_weight(-0.1), normal=out, n=9, thick=0.022, blunt=0.1)
    # wings: orange above, green and teal toward the tips
    o, og = [(0, OR2), (0.3, OR), (1, OR)], [(0, OR2), (0.55, OR), (0.74, GREEN), (0.9, TEAL), (1, TEAL)]
    gt, t = [(0, OR2), (0.25, srgb("#c98a22")), (0.5, GREEN), (1, TEAL)], [(0, TEAL2), (0.6, TEAL), (1, TEAL * 1.1)]
    for s, L in SIDES:
        wing(B, s, "wing" + L, [(0.11, 0.49), (0.19, 0.535), (0.28, 0.59), (0.365, 0.63)], [0.03, 0.035, 0.03, 0.012],
             lambda v: mix(TEAL, OR, smooth(0.13, 0.19, abs(v[:, 0]))[:, None]),
             [((0.33, 0.6), (0.545, 0.688), 0.05, o, 0), ((0.33, 0.585), (0.65, 0.625), 0.058, o, 0), ((0.32, 0.57), (0.647, 0.54), 0.06, og, 0),
              ((0.31, 0.555), (0.592, 0.442), 0.062, og, 0), ((0.29, 0.545), (0.512, 0.388), 0.062, gt, 0), ((0.265, 0.535), (0.395, 0.358), 0.058, gt, 0),
              ((0.24, 0.525), (0.288, 0.352), 0.052, t, 0), ((0.21, 0.515), (0.228, 0.352), 0.048, t, 0), ((0.18, 0.505), (0.178, 0.36), 0.044, t, 0),
              ((0.25, 0.58), (0.45, 0.545), 0.046, o, 1), ((0.24, 0.565), (0.405, 0.49), 0.046, [(0, OR), (1, OR2)], 1), ((0.22, 0.55), (0.34, 0.45), 0.044, [(0, OR), (1, OR2)], 1),
              ((0.19, 0.53), (0.27, 0.43), 0.042, t, 1), ((0.16, 0.51), (0.21, 0.42), 0.04, t, 1)],
             0.33, 0.06)
        # thigh, shank, toes
        cuff(B, s, L, [(0.345, 0.05, 0.07), (0.3, 0.061, 0.085), (0.235, 0.056, 0.073), (0.185, 0.035, 0.042), (0.163, 0.019, 0.021)], JOINTS["rooster"], TEAL)
        x = s * 0.063
        B.tube("leg", [[x, 0.2, -0.012], [x, 0.155, -0.014], [x + s * 0.004, 0.09, -0.006], [x + s * 0.007, 0.03, 0.002]],
               [0.015, 0.0165, 0.0125, 0.0165], LEG, leg_weight(L, 0.17), n=8, seg=8)
        f = np.array([x + s * 0.007, 0.018, 0.0])
        for ax, az, r in ((-0.045, 0.1, 0.0125), (0.02, 0.125, 0.0135), (0.088, 0.085, 0.0125), (-0.01, -0.058, 0.011)):
            claw(B, [f, f + [s * ax * 0.5, 0.0, az * 0.5], f + [s * ax, -0.007, az]], [0.0165, r, r * 0.8], "#eda81a", "#6a6560", "foot" + L)
    return B


def beak(B, rows, z0, z1, mouth, low, col, col2):
    """Upper and lower bill. rows = (share from root to tip, half width, top height, -)."""
    def shell(top):
        out = []
        for u, w, h, _ in rows:
            z = z0 + (z1 - z0) * u
            t = np.arange(12) / 12 * 2 * PI
            m = mouth + (rows[-1][2] - mouth) * u**2
            if top:
                y = np.where(np.sin(t) > 0, m + np.sin(t) * (h - m), m + np.sin(t) * 0.004)
                x = np.cos(t) * w
            else:
                y = np.where(np.sin(t) > 0, m - 0.003 + np.sin(t) * 0.002, m - 0.003 + np.sin(t) * (m - low) * (1 - 0.8 * u**2))
                x, z = np.cos(t) * w * 0.9, z - 0.016 * u
            out.append(np.stack([x, y, np.full(12, z)], 1))
        return out

    B.rings("bill", shell(True), col, "head")
    B.rings("bill_low", shell(False), col2, "jaw")


def tail_weight(z):
    def w(v):
        s = 1 - smooth(z - 0.08, z + 0.04, v[:, 2])
        return {"tail": s, "body": 1 - s}

    return w


def leg_weight(L, h):
    def w(v):
        up = smooth(h - 0.015, h + 0.015, v[:, 1])
        foot = 1 - smooth(0.02, 0.05, v[:, 1])
        return {"thigh" + L: up, "foot" + L: (1 - up) * foot, "shin" + L: (1 - up) * (1 - foot)}

    return w


def cuff(B, s, L, rows, J, col):
    """The feathered thigh: rows = (height, half width, half depth)."""
    t = np.arange(12) / 12 * 2 * PI
    x, z = J["thigh"][0], J["thigh"][2]
    rings = [[[s * x + np.cos(a) * w, h, z + np.sin(a) * d] for a in t] for h, w, d in rows]
    rings = np.array(rings)
    B.rings("thigh", rings, col, lambda v: {"thigh" + L: 1 - 0.55 * smooth(0.22, 0.3, v[:, 1]), "body": 0.55 * smooth(0.22, 0.3, v[:, 1])})


# -------------------------------------------------------------------- the goose
WHITE, GREY, GREY2, ORG, ORG2 = (srgb(c) for c in ("#f7f7f5", "#dfe0e2", "#c9cbd0", "#fb9a0c", "#e9800a"))

G_BODY = Body([
    (0.128, 0.03, 0.0, -0.1), (0.145, 0.075, 0.06, -0.15), (0.17, 0.108, 0.115, -0.19), (0.208, 0.139, 0.168, -0.238), (0.255, 0.163, 0.204, -0.276),
    (0.304, 0.175, 0.228, -0.288), (0.35, 0.178, 0.238, -0.262), (0.395, 0.174, 0.238, -0.2), (0.43, 0.167, 0.233, -0.125), (0.475, 0.15, 0.222, -0.03),
    (0.51, 0.128, 0.206, 0.03), (0.547, 0.096, 0.186, 0.052), (0.58, 0.07, 0.166, 0.06), (0.614, 0.055, 0.149, 0.062), (0.68, 0.0435, 0.13, 0.058), (0.74, 0.0425, 0.126, 0.049),
    (0.775, 0.05, 0.131, 0.041), (0.81, 0.071, 0.143, 0.031), (0.85, 0.089, 0.157, 0.022), (0.885, 0.087, 0.166, 0.022),
    (0.92, 0.077, 0.168, 0.027), (0.955, 0.065, 0.158, 0.036), (0.982, 0.044, 0.137, 0.053), (0.998, 0.014, 0.11, 0.075),
], power=2.1)


def goose():
    B = Bird()
    up = chain([("body", 0, 0), ("neck", 0.54, 0.06), ("neck2", 0.68, 0.05), ("head", 0.79, 0.035)])
    B.rings("body", G_BODY.rings(28, 20), lambda v: mix(GREY, WHITE, smooth(0.13, 0.34, v[:, 1])[:, None]), up)
    for s, L in SIDES:
        at = np.array([s * 0.0385, 0.926, 0.14])
        B.ball("mask", at + [s * -0.001, -0.0045, -0.012], [0.0385, 0.041, 0.034], ORG, "head", seg=10, rows=6, turn=turn(0, s * 0.6, 0))
        eye(B, s, at, 0.036, 0.4, "#4a2b12", look=(0.1, -0.16), size=0.4)
        T = turn(0, s * 0.4, 0)
        B.ball("lid", at, [0.0395, 0.0398, 0.0345], ORG, "head", seg=12, rows=5, turn=T, cut=(0.0, 0.44))
        B.tube("lash", [at + T @ np.array([-s * 0.037, 0.007, 0.009]), at + T @ np.array([0, 0.0065, 0.0352]), at + T @ np.array([s * 0.041, 0.008, 0.005])],
               [0.0018, 0.0032, 0.002], srgb("#1a1410"), "head", n=6, seg=5)
        B.tube("brow", [[s * 0.017, 0.974, 0.152], [s * 0.036, 0.984, 0.137], [s * 0.058, 0.972, 0.112]], [0.0024, 0.0044, 0.0018], srgb("#17181c"), "head", n=6, seg=5)
    beak(B, [(0.0, 0.016, 0.925, 0), (0.14, 0.04, 0.911, 0), (0.38, 0.071, 0.886, 0), (0.62, 0.062, 0.866, 0), (0.86, 0.045, 0.86, 0), (0.97, 0.03, 0.854, 0), (1, 0.014, 0.845, 0)],
         0.14, 0.322, 0.836, 0.798, ORG, ORG2)
    for s, _ in SIDES:
        B.ball("nostril", [s * 0.017, 0.8965, 0.19], [0.004, 0.003, 0.009], srgb("#a3480a"), "head", seg=6, rows=4, turn=turn(0.35, 0, 0))
    # a tuft on the crown, as on the back view
    B.tube("tuft", [[0, 0.985, 0.07], [0, 1.002, 0.056], [0, 0.994, 0.038]], [0.012, 0.011, 0.003], WHITE, "head", n=4, seg=6)
    w = [(0, WHITE), (0.7, WHITE), (1, GREY)]
    for x, tip, wd in ((0, (-0.455, 0.52), 0.12), (0.05, (-0.45, 0.47), 0.115), (-0.05, (-0.45, 0.48), 0.115), (0.085, (-0.42, 0.405), 0.11), (-0.085, (-0.425, 0.41), 0.11),
                       (0.06, (-0.375, 0.345), 0.11), (-0.06, (-0.375, 0.345), 0.11)):
        path = [[x * 0.4, 0.34, -0.19], [x * 0.9, 0.365 + (tip[1] - 0.34) * 0.32, -0.315], [x * 1.25, tip[1], tip[0]]]
        B.feather("tail", path, wd, w, tail_weight(-0.24), normal=(x * 6, 1, 0.45), n=7, thick=0.024)
    for s, L in SIDES:
        g = [(0, GREY), (0.35, WHITE), (1, WHITE)]
        u = [(0, GREY2), (0.5, GREY), (1, WHITE)]
        wing(B, s, "wing" + L, [(0.13, 0.485), (0.24, 0.52), (0.35, 0.545), (0.47, 0.545)], [0.034, 0.04, 0.032, 0.012], WHITE,
             [((0.42, 0.54), (0.773, 0.594), 0.062, g, 0), ((0.42, 0.53), (0.773, 0.522), 0.066, g, 0), ((0.4, 0.52), (0.665, 0.434), 0.068, g, 0),
              ((0.37, 0.515), (0.538, 0.376), 0.066, u, 0), ((0.34, 0.51), (0.44, 0.352), 0.064, u, 0), ((0.3, 0.505), (0.345, 0.338), 0.062, u, 0),
              ((0.26, 0.495), (0.285, 0.33), 0.058, u, 0), ((0.22, 0.485), (0.222, 0.325), 0.056, u, 0),
              ((0.36, 0.55), (0.6, 0.522), 0.056, g, 1), ((0.33, 0.54), (0.5, 0.465), 0.056, g, 1), ((0.29, 0.53), (0.4, 0.425), 0.056, g, 1),
              ((0.24, 0.52), (0.315, 0.405), 0.054, g, 1), ((0.19, 0.505), (0.24, 0.395), 0.052, g, 1)],
             0.4, 0.09)
        cuff(B, s, L, [(0.235, 0.05, 0.066), (0.18, 0.048, 0.06), (0.145, 0.032, 0.038), (0.125, 0.022, 0.024)], JOINTS["goose"], mix(GREY, WHITE, 0.4))
        x = s * 0.07
        B.tube("leg", [[x, 0.16, -0.008], [x, 0.11, -0.01], [x + s * 0.001, 0.07, -0.004], [x + s * 0.002, 0.026, 0.002]], [0.02, 0.0185, 0.0165, 0.021], ORG, leg_weight(L, 0.13), n=7, seg=8)
        f = np.array([x + s * 0.002, 0.018, 0.0])
        ends = [f + [s * ax, -0.008, az] for ax, az in ((-0.05, 0.11), (0.03, 0.14), (0.108, 0.088))]
        for e, r in zip(ends, (0.011, 0.0125, 0.011)):
            claw(B, [f, (f + e) / 2 + [0, 0.003, 0], e], [0.019, r, r * 0.85], "#fb9a0c", "#6b6763", "foot" + L)
        web(B, f, ends, "foot" + L)
        claw(B, [f, f + [0, 0.0, -0.025], f + [s * -0.008, -0.004, -0.045]], [0.015, 0.011, 0.008], "#fb9a0c", "#6b6763", "foot" + L, n=4)
    return B


def web(B, f, ends, bone):
    """The skin between the toes: a thin fan, drawn in between them."""
    edge = []
    for a, b in zip(ends[:-1], ends[1:]):
        for t in (0.0, 0.25, 0.5, 0.75):
            p = a * (1 - t) + b * t
            edge.append(f + (p - f) * (1 - 0.5 * t * (1 - t)))
    edge.append(ends[-1])
    edge = np.array(edge) - [0, 0.002, 0]
    n = len(edge)
    v = np.vstack([edge, f + [0, 0.008, 0], edge - [0, 0.006, 0], f - [0, 0.01, 0]])
    F = []
    for i in range(n - 1):
        F += [[n, i, i + 1], [2 * n + 1, n + 1 + i + 1, n + 1 + i], [i, n + 1 + i, n + 2 + i], [i, n + 2 + i, i + 1]]
    F = np.array(F)
    if np.cross(v[F[0, 1]] - v[F[0, 0]], v[F[0, 2]] - v[F[0, 0]])[1] < 0:
        F = F[:, ::-1]
    B.add("web", v, ORG2, bone, F)


KINDS = {"rooster": rooster, "goose": goose}
