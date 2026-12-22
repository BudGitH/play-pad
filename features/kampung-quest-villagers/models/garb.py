"""More pieces for the villager kit: what the neighbours and the two heroes wear that the ten on the sheet do not.

Aprons, an open coat, a sampin, a pinafore, a zip and collar, a hood, a tie, gloves, socks, the two ihram cloths, a bun,
a sun hat, more ways to fold a tudung, a backpack and a watch. Loaded by kit.py: add(k) gets kit.py's own names.
"""
import math
import numpy as np
from mathutils import Vector
import cloth as K
from cloth import Mesh, ramp

TAU = 2 * math.pi


def add(k):
    global G
    G = k
    fronts(); coats(); wraps(); hands_feet(); neckwear(); heads(); packs()


def out_z(x, y, push):
    """How far forward the cloth over the trunk comes at (x, y): the body plus `push`, or a straight shirt's front."""
    hit = G["surf"](x, y, push)[2]
    bell = G["BELL"]
    bx = np.interp(y, [.30, .44, .70], [np.interp(.30, bell[:, 0], bell[:, 1]) + .012, .182, .158])
    bz = np.interp(y, [.30, .44, .70], [np.interp(.30, bell[:, 0], bell[:, 2]) + .012, .140, .116])
    if y > .72 or abs(x) >= bx:
        return hit
    return max(hit, G["MID_Z"] + bz * math.sqrt(1 - (x / bx) ** 2) + push * .8)


def panel(rows, push, cols=9):
    """A flat piece of cloth on the front: rows = [(height, half width)] from the top down."""
    P = np.array([[[x, y, out_z(x, y, push)] for x in np.linspace(-h, h, cols)] for y, h in rows])
    m = K.grid(P, False); a, b, c = (m.v[m.t[:, i]] for i in range(3))
    if np.cross(b - a, c - a)[:, 2].sum() < 0:
        m.t = m.t[:, ::-1]
    rim = K.loops(m)
    for r in rim:
        K.hem(m, r, .008)
    m.w = trunk_w(m.v)
    return m


def trunk_w(v):
    """Bone weights of cloth: the nearest skin above the waist, a skirt's below it."""
    near = G["near_w"](v); near[:, G["B"]["head"]] *= .3
    near /= near.sum(1, keepdims=True)
    s = (1 - ramp(v[:, 1], .46, .54))[:, None]
    return near * (1 - s) + G["skirt_w"](v[:, 0], np.minimum(v[:, 1], .47)) * s


def fronts():
    bib = panel([(.735, .070), (.69, .078), (.64, .088), (.60, .125), (.55, .142), (.50, .145), (.45, .145), (.40, .142), (.35, .135), (.31, .120)], .026)
    loops = []
    for s in (1, -1):
        pts = [[s * .066, .735, out_z(.066, .735, .028)], [s * .078, .79, .098], [s * .080, .835, .035], [s * .045, .845, -.045], [0, .842, -.058]]
        loops.append(K.tube(pts, .008, 5, flat=.5))
    a = np.linspace(-2.2, 2.2, 15) + math.pi
    loops.append(K.tube([[.186 * math.sin(t), .53, .03 + .128 * math.cos(t)] for t in a], .009, 5, flat=.5))
    st = K.join(*loops); st.w = trunk_w(st.v)
    G["piece"]("apron", [(bib, "over"), (st, "trim")], 0)


def coats():
    m = G["hems"](G["open_front"](G["drape_short"](G["shirt"](.325, .47, .022), .25, .012), .040, .0), .012)
    G["piece"]("coat", [G["split_zones"](m, G["top_rules"](.325, .016), "top"), G["collar"]()], .07, G["cover_top"](.325, .25, .05))
    # a pinafore's top: a sleeveless front and back over the blouse
    neck = lambda p: .765 - .25 * (p[:, 2] - .03) - p[:, 1] + .9 * np.maximum(0, np.abs(p[:, 0]) - .055)
    m = G["cut"](neck, lambda p: p[:, 1] - .445, lambda p: .118 + 1.6 * np.maximum(0, .690 - p[:, 1]) - np.abs(p[:, 0]))
    K.inflate(m, .021); K.smooth(m, 3); G["straighten"](m, 1.04)
    G["piece"]("pinafore", [(G["lite"](G["hems"](m, .008), .5), "over")], 0)


def wraps():
    m = G["drape"](G["band"](.475, .51, .010), .255, .004, .004, .008, .05)
    G["piece"]("sampin", [(G["lite"](m, G["LITE"]["low"]), "over")], 0)
    crowd_rida(); G["CROWD"]["rida"] = G["PIECES"].pop("rida")
    # ihram: the upper cloth, over both shoulders, and for the tawaf with the right one bare
    for name, bare in (("rida", False), ("ridabare", True)):
        m, zones, hide = sheet(bare)
        G["piece"](name, [(m, zones)], 0, cover=hide, keep=0)
        G["PIECES"][name]["reach"] = 1e-6  # only what `hide` says: rays would find the bare arm under the open cloth


ARM_DOWN = math.pi / 2 - .27  # how he stands


def bone_moves(turn=ARM_DOWN):
    """Per bone, the 4x4 that takes a T-pose point to where it is while he stands with his arms down."""
    B, J = G["B"], G["INFO"]["joints"]
    out = np.repeat(np.eye(4)[None], 15, 0)
    for side, s in (("L", -1), ("R", 1)):
        c, n = math.cos(s * turn), math.sin(s * turn); j = np.array(J["arm" + side])
        R = np.array([[c, -n, 0], [n, c, 0], [0, 0, 1]]); M = np.eye(4); M[:3, :3] = R; M[:3, 3] = j - R @ j
        for part in ("arm", "fore", "hand"):
            out[B[part + side]] = M
    return out


def move(v, w, back=False):
    M = np.einsum("ij,jkl->ikl", w, bone_moves())
    if back:
        M = np.linalg.inv(M)
    return np.einsum("ikl,il->ik", M, np.c_[v, np.ones(len(v))])[:, :3]


def hull_radius(pts, angles, cz):
    """How far a taut cloth round these points stands from the axis, at each angle (a = 0 in front, + his left)."""
    d = np.stack([np.sin(angles), np.cos(angles)], 1)
    probe = np.linspace(0, TAU, 180, False); n = np.stack([np.sin(probe), np.cos(probe)], 1)
    h = ((pts - [0, cz]) @ n.T).max(0)  # the support of the slice
    k = d @ n.T
    return np.where(k > .05, h / np.maximum(k, .05), 9).min(1)


def sheet(bare):
    """
    One flat cloth hung on the standing boy (models/ihram-reference.svg), then taken back to the T-pose by its weights:
    it bridges from the chest to the arm and hangs free of it, which no cloth cut from the skin does.
    """
    B = G["B"]; BODY = G["BODY"]; CZ = .03
    stand = move(BODY.v, BODY.w)
    arm = BODY.w[:, [B[p + s] for p in ("arm", "fore", "hand") for s in "LR"]].sum(1)
    use = stand[:, 1] < .86
    use &= BODY.w[:, B["head"]] < .5
    if bare:
        use &= ~((arm > .35) & (stand[:, 0] < 0))
    body = stand[use]
    # columns go round him from the front edge: a full turn and the end that is thrown over the left shoulder
    start, over = -.62, 1.55
    cols, rows = 45, 10
    A = start + np.linspace(0, TAU + over, cols)
    ys = np.arange(.850, .44, -.005)
    ring = np.zeros((len(ys), 240)); fine = np.linspace(-math.pi, math.pi, 240, False)
    for i, y in enumerate(ys):
        near = body[np.abs(body[:, 1] - y) < .012]
        ring[i] = hull_radius(near[:, [0, 2]], fine, CZ) if len(near) > 6 else 0
    ring = np.maximum.accumulate(ring, 0)  # cloth hangs straight down from the widest place
    k = np.exp(-(np.arange(-14, 15) / 6.0) ** 2); k /= k.sum()
    ring = np.stack([np.convolve(np.r_[r[-14:], r, r[:14]], k, "valid") for r in ring])
    P = np.zeros((rows, cols, 3)); T = np.linspace(0, 1, rows)
    wrap = lambda a: (a + math.pi) % TAU - math.pi
    for c, a0 in enumerate(A):
        end = ramp(a0 - start, TAU - .35, TAU + .25)  # the second layer lies on the first
        a = wrap(a0); side = abs(math.sin(a)); left = math.sin(a)
        top = .846 - .030 * max(0, math.cos(a)) ** 2
        if bare:  # from the left shoulder down under the right arm
            top -= .165 * ramp(-left, -.30, .75)
        hem = .455 + .155 * ramp(side, .70, .97) * (1 if left > 0 or not bare else 0)
        r_neck = .078 + .012 * side
        col = np.array([np.interp(a, fine, q, period=TAU) for q in ring])
        yy = np.linspace(top, hem, 80); rr = np.interp(-yy, -ys, col)
        if not bare or left > -.1:
            rr = np.minimum(rr, r_neck + (top - yy) * 6.0 + .002)
        s = np.r_[0, np.cumsum(np.hypot(np.diff(yy), np.diff(rr)))]; s /= s[-1]
        y, r = np.interp(T, s, yy), np.interp(T, s, rr)
        # the visible edges run aslant: the cloth is turned a little more the lower it is
        slant = .75 * (.5 - T) * (ramp(a0 - start, 1.6, 0) * .4 + ramp(a0 - start, TAU - .2, TAU + over))
        aa = a + slant
        deep = ramp(T, .12, .75)
        fold = .0125 * np.sin(aa * 9 + 3.2 * T + .8 * np.sin(aa * 2)) + .0055 * np.sin(aa * 17 - 2 * T + 1)
        r = r + .026 + .005 * T + np.maximum(fold * deep * (1 - .5 * end), -.008) + .021 * end
        P[:, c] = np.stack([r * np.sin(aa), y + .016 * end * (1 - T), CZ + r * np.cos(aa)], 1)
    m = K.grid(P, False); woven = (np.arange(len(m.t)) // 2) % (cols - 1) == cols - 3  # a line along the outer edge
    a, b, c = (m.v[m.t[:, i]] for i in range(3)); mid = (a + b + c) / 3 - [0, 0, CZ]; mid[:, 1] = 0
    if np.einsum("ij,ij->i", mid, np.cross(b - a, c - a)).sum() < 0:
        m.t = m.t[:, ::-1]
    # weights: the skin beneath, arms as the upper arm only (the cloth hangs free of the elbow), spread like cloth
    w = G["near_w"](m.v, Mesh(stand, BODY.t, BODY.w))
    for s in "LR":
        w[:, B["arm" + s]] += w[:, B["fore" + s]] + w[:, B["hand" + s]]; w[:, B["fore" + s]] = w[:, B["hand" + s]] = 0
        low = w[:, B["leg" + s]] + w[:, B["knee" + s]] + w[:, B["foot" + s]]
        w[:, B["hips"]] += low; w[:, B["leg" + s]] = w[:, B["knee" + s]] = w[:, B["foot" + s]] = 0
    w[:, B["torso"]] += w[:, B["head"]]; w[:, B["head"]] = 0
    if bare:
        w[:, B["torso"]] += w[:, B["armR"]]; w[:, B["armR"]] = 0
    e = np.unique(np.sort(np.concatenate([m.t[:, [0, 1]], m.t[:, [1, 2]], m.t[:, [2, 0]]]), 1), axis=0)
    deg = np.bincount(e.ravel(), minlength=len(m.v))[:, None]
    for _ in range(5):
        q = np.zeros_like(w); np.add.at(q, e[:, 0], w[e[:, 1]]); np.add.at(q, e[:, 1], w[e[:, 0]])
        w = .5 * w + .5 * q / deg
    m.w = w / w.sum(1, keepdims=True)
    # a lifted arm or a bow shows the inside of the cloth: it has one
    lining = Mesh(m.v - m.normals() * .006, m.t[:, ::-1].copy(), m.w.copy())
    for r in K.loops(m):
        K.hem(m, r, .006)
    # and the layer beneath keeps the waist covered
    under = G["lite"](K.smooth(G["band"](.478, .60 if bare else .67, .008), 2), .4)
    under.w[:, B["torso"]] += under.w[:, [B["armL"], B["armR"]]].sum(1); under.w[:, [B["armL"], B["armR"]]] = 0
    m.v = move(m.v, m.w, back=True)
    lining.v = move(lining.v, lining.w, back=True)
    m = K.join(m, lining, under)
    zones = np.full(len(m.t), G["Z"]["over"]); zones[: len(woven)][woven] = G["Z"]["trim"]

    def hide(p):  # the trunk under it and the top of the shoulders; never the arm, which shows from below
        up = .815 - .5 * np.abs(p[:, 2] - .03)
        d = np.minimum(np.minimum(up - p[:, 1], p[:, 1] - .50), .125 - np.abs(p[:, 0]))
        flank = np.minimum(np.minimum((.575 if bare else .64) - p[:, 1], p[:, 1] - .50), .21 - np.abs(p[:, 0]))  # under the inner layer
        if bare:
            d = np.minimum(d, .665 + .9 * (p[:, 0] + .09) - p[:, 1])
        return np.maximum(d, flank)
    return m, zones, hide


def hands_feet():
    B = G["B"]
    m = G["cut"](lambda p: np.abs(p[:, 0]) - .338); K.inflate(m, .0055)
    cuffs = [K.tube([[s * .340, .7435 + .031 * math.cos(a), .0355 + .033 * math.sin(a)] for a in np.arange(12) / 12 * TAU], .009, 5, True, up=(1, 0, 0)) for s in (1, -1)]
    for c, s in zip(cuffs, "LR"):
        c.w = np.zeros((len(c.v), 15)); c.w[:, B["hand" + s]] = .5; c.w[:, B["fore" + s]] = .5
    G["piece"]("gloves", [(G["lite"](m, .5), "glove"), (K.join(*cuffs), "glove")], .02, lambda p: np.abs(p[:, 0]) - .350)
    m = G["cut"](lambda p: p[:, 1] - .07, lambda p: .165 - p[:, 1], lambda p: .25 - np.abs(p[:, 0])); K.inflate(m, .006)
    G["piece"]("socks", [(G["lite"](G["hems"](m, .005), .5), "sock")], .02)
    m = K.tube([[.330, .7435 + .031 * math.cos(a), .0355 + .033 * math.sin(a)] for a in np.arange(12) / 12 * TAU], .008, 5, True, up=(1, 0, 0), flat=.5)
    face = K.ellipsoid([.330, .7435 + .036, .0355], [.016, .007, .016], 8, 4)
    for q in (m, face):
        q.w = np.zeros((len(q.v), 15)); q.w[:, B["foreL"]] = 1
    G["piece"]("watch", [(m, "acc2"), (face, "acc")], 0)


def neckwear():
    def strip(top, low, r, push):
        ys = np.linspace(top, low, 8); m = K.tube([[0, y, out_z(0, y, push)] for y in ys], r, 5, flat=.45, up=(0, 0, 1)); m.w = trunk_w(m.v)
        return m
    G["piece"]("zip", [(strip(.805, .455, .009, .016), "trim"), G["collar"]()], 0)
    G["piece"]("zipcoat", [(strip(.805, .315, .010, .018), "trim"), G["collar"]()], 0)
    G["piece"]("collar", [G["collar"](), (strip(.80, .66, .010, .014), "trim")], 0)
    tie = panel([(.795, .016), (.775, .012), (.74, .016), (.66, .024), (.60, .027), (.565, .004)], .020, 5)
    G["piece"]("tie", [(tie, "tie")], 0)
    a = np.linspace(-1.75, 1.75, 13)
    hood = K.tube([[.098 * math.sin(t), .815 - .015 * math.cos(t), .015 - .100 * math.cos(t)] for t in a], [.012, .024, .034, .040, .043, .045, .045, .045, .043, .040, .034, .024, .012], 8, flat=.75)
    hood.w = G["near_w"](hood.v); hood.w[:, G["B"]["head"]] = 0; hood.w /= hood.w.sum(1, keepdims=True)
    pocket = panel([(.580, .062), (.55, .078), (.50, .092), (.475, .092)], .020, 7)
    G["piece"]("hood", [(hood, "over"), (pocket, "over")], 0)


def heads():
    at, on, shell = G["at"], G["on"], G["shell"]
    r, t = G["fringe"](14); q = np.array([0, 1.245, -.262])
    G["piece"]("bun", [(shell(r, t, 64, 10), "hair"), (on("head", K.ellipsoid(q, [.072, .066, .060], 12, 8)), "hair"), (on("head", G["ring"](q, G["C0"], .050, .012, .030)), "tie")])
    tilt = lambda deg: 1.215 + .045 * math.cos(math.radians(deg))
    dome = shell(tilt, lambda d, t: .026 + .020 * math.sin(math.pi * min(1, t)) + .02 * (1 - t), 40, 8)
    cols = 32; P = np.zeros((5, cols, 3))
    for c in range(cols):
        deg = -180 + 360 * c / cols; p = at(deg, tilt(deg) + .012, .020); d = np.array([p[0], 0, p[2]]); d /= np.linalg.norm(d)
        for i, (o, h) in enumerate(((0, 0), (.055, -.010), (.115, -.034), (.112, -.044), (0, -.012))):
            P[i, c] = p + d * o + [0, h, 0]
    brim = K.grid(P, True); a, b, c3 = (brim.v[brim.t[:, i]] for i in range(3))
    if np.cross(b - a, c3 - a)[: cols * 2, 1].sum() < 0:
        brim.t = brim.t[:, ::-1]
    G["piece"]("sunhat", [G["split_zones"](dome, [("hat2", lambda p: 1.262 + .20 * p[:, 2] - p[:, 1])], "hat"), (on("head", brim), "hat")])
    G["tudung"]("tudungsport", .755, .800, 0, .9, True)
    G["tudung"]("tudungbawal", .600, .760, .045, 1.13, False)
    G["tudung"]("tudungband", .665, .775, 0, 1.10, True)
    base = G["PIECES"]["tudung"]
    pts = [[.13, .86, .10], [.06, .815, .175], [-.03, .775, .185], [-.11, .745, .145], [-.155, .74, .05], [-.12, .75, -.06]]
    fold = K.tube(np.array(pts), [.012, .030, .036, .034, .028, .010], 8, flat=.42, up=(0, .4, 1)); fold.w = trunk_w(fold.v)
    G["piece"]("tudungshawl", [(base["m"], base["z"]), (fold, "hat")], .09)


def packs():
    c = np.array([0, .640, -.150]); m = K.ellipsoid(c, [1, 1, 1], 16, 10)
    d = m.v - c; m.v = c + np.sign(d) * np.abs(d) ** .55 * [.105, .135, .058]; m.w = np.zeros((len(m.v), 15)); m.w[:, G["B"]["torso"]] = 1
    pocket = K.ellipsoid([0, .585, -.205], [.070, .052, .022], 12, 6); pocket.w = np.zeros((len(pocket.v), 15)); pocket.w[:, G["B"]["torso"]] = 1
    straps = []
    for s in (1, -1):
        P = [[s * .072, .775, -.115], [s * .080, .832, -.045], [s * .084, .836, .03]]
        P += [[s * (.082 + .25 * max(0, .72 - y)), y, out_z(.082 + .25 * max(0, .72 - y), y, .026)] for y in (.78, .72, .66)]
        P += [[s * .160, .600, .075], [s * .172, .565, .01], [s * .120, .555, -.105]]
        U = [[0, 1, -.5], [0, 1, -.3], [0, 1, .2], [0, .5, 1], [0, .2, 1], [s * .3, 0, 1], [s, 0, .5], [s, 0, 0], [s, 0, -1]]
        straps.append(K.tube(P, .016, 6, flat=.4, up=U))
    st = K.join(*straps); st.w = G["near_w"](st.v)
    G["piece"]("backpack", [(m, "acc"), (pocket, "acc2"), (st, "acc2")], 0)


def crowd_rida():
    """The pilgrims of the crowd: the cloth over the left shoulder only, cut from the body, so that it thins well."""
    m = G["cut"](lambda p: .835 - .1 * (p[:, 2] - .03) - p[:, 1], lambda p: p[:, 1] - .478, lambda p: .225 - p[:, 0], lambda p: p[:, 0] + .170,
                 lambda p: .755 + .95 * (p[:, 0] - .02) - p[:, 1])
    K.inflate(m, .018); K.smooth(m, 4)
    v = m.v; far = ramp(v[:, 0], .13, .22); v[:, 1] -= .035 * far * (v[:, 1] < .752)  # it hangs from the arm
    G["hems"](m, .010)
    fold = K.tube([[x, .755 + .95 * (x - .02), out_z(x, .755 + .95 * (x - .02), .020)] for x in np.linspace(-.125, .085, 8)], .012, 6, flat=.6, up=(0, 0, 1))
    fold.w = trunk_w(fold.v)
    G["piece"]("rida", [(G["lite"](m, .6), "over"), (fold, "over")], .06,
               cover=lambda p: np.minimum(np.minimum(.725 + .95 * (p[:, 0] - .02) - p[:, 1], p[:, 1] - .488), np.minimum(p[:, 0] + .158, .19 - p[:, 0])))


def crowd_heads():
    """Head cloths that only the people of the crowd wear (they go to crowd-pieces.json, not into the game's kit)."""
    at, on, shell, piece = G["at"], G["on"], G["shell"], G["piece"]
    rad = math.radians
    # turban: wound in slanting folds, a peak over the brow
    wound = lambda deg, t: .030 + .034 * math.sin(math.pi * min(1, t * 1.05)) + .009 * math.sin(t * 13 + 1.6 * math.sin(rad(deg)))
    piece("turban", [(shell(lambda d: 1.175 + .06 * math.cos(rad(d)), wound, 28, 9), "hat")], 0)
    # gele: a tall wrap with a knot at the side, worn over a tudung
    tall = lambda deg, t: .040 + .075 * (1 - t) ** .6 + .010 * math.sin(rad(deg) * 5 + t * 4) * t
    knot = K.ellipsoid(at(48, 1.36, .085), [.060, .042, .050], 8, 5)
    piece("gele", [(shell(lambda d: 1.20 + .05 * math.cos(rad(d)), tall, 28, 8), "hat"), (on("head", knot), "hat")], 0)
    # doppi: a low square cap
    square = lambda deg: .012 * abs(math.sin(rad(deg) * 2))
    piece("doppi", [(shell(lambda d: 1.27 + .035 * math.cos(rad(d)), lambda d, t: .026 + square(d) + .016 * math.sin(math.pi * min(1, t)), 28, 7), "hat")], 0)
    # ghutra: a cloth over the crown that falls down the back and beside the cheeks, held by a cord
    dome = shell(lambda d: 1.20 + .062 * math.cos(rad(d)), lambda d, t: .024, 32, 7)
    degs = np.linspace(72, 288, 23); rows = np.linspace(0, 1, 7); P = np.zeros((7, 23, 3)); C = np.zeros((7, 23, 3))
    for j, deg in enumerate(degs):
        top = at(deg if deg <= 180 else deg - 360, 1.21, .026); d = np.array([top[0], 0, top[2]]); d /= np.linalg.norm(d)
        back = max(0, -math.cos(rad(deg)))
        for i, k in enumerate(rows):
            r = .012 * math.sin(deg * .32) * k + .020 * math.sin(math.pi * k)
            P[i, j] = top + d * r + [0, -(.36 + .05 * back) * k, 0]; C[i, j] = P[i, j] - d * .008
    out, lining = K.grid(P, False), K.grid(C, False)
    for m, sign in ((out, 1), (lining, -1)):
        a, b, c = (m.v[m.t[:, i]] for i in range(3)); mid = (a + b + c) / 3 * [1, 0, 1]
        if np.einsum("ij,ij->i", mid, np.cross(b - a, c - a)).sum() * sign < 0:
            m.t = m.t[:, ::-1]
    cord = K.tube([at(d, 1.315 + .02 * math.cos(rad(d)), .030) for d in np.arange(20) * 18 - 180], .011, 5, True)
    piece("ghutra", [(dome, "hat"), (on("head", K.join(out, lining)), "hat"), (on("head", cord), "dark")], 0)
