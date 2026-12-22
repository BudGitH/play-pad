"""The villager kit: one body (Dani's light mesh, bare) and every garment, haircut and hat cut or grown on it.

Everything is made in one canonical T-pose; the game bends the kit to each villager's traced build at load
(js/figures/villager-build.js), so a new look is a list of pieces and colours, not a new model.
Run: python3 kit.py [preview.png]   (bpy 5.x as a Python module). Writes ../../../games/.../villager-kit-data.js
"""
import base64, json, math, sys
from pathlib import Path
import numpy as np
import bpy  # noqa: F401 (brings mathutils)
from mathutils import Vector
import cloth as K
import garb
from cloth import Mesh, ramp

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent.parent
DANI = ROOT / "features/kampung-quest-dani-v2"
OUT = ROOT / "games/kampung-quest/js/figures/villager-kit-data.js"
TAU = 2 * math.pi

_src = (DANI / "tools/pack.py").read_text().replace("\nmain()\n", "\n")
D = {"__file__": str(DANI / "tools/pack.py")}
exec(_src, D)
BONES, B = D["BONES"], D["B"]

ZONES = ["skin", "face", "top", "sleeve", "trim", "low", "low2", "hair", "hat", "hat2", "sole", "strap",
         "white", "dark", "inner", "acc", "acc2", "tie", "ear", "over", "glove", "sock"]
Z = {k: i for i, k in enumerate(ZONES)}
ARMHOLE, MID_Z, WAIST = 0.135, 0.03, 0.5
NECK = lambda p: 0.822 - 0.1 * (p[:, 2] - MID_Z) - p[:, 1]


# ------------------------------------------------------------------ the body
def load_body():
    P, _, _, F = D["read_glb"](DANI / "models/dani_game.glb")
    info = json.loads((DANI / "models/dani_joints.json").read_text())
    P = D["shape_ankles"](P)
    W = D["smooth"](D["weights"](P, info["joints"]), P, F, 3)
    m = K.weld(Mesh(P, F.reshape(-1, 3), W))
    lab = components(m)
    ears = [k for k in np.unique(lab) if (lab == k).sum() < 400]
    ear = np.isin(lab, ears)
    # his vest ends in a ridge at the waistband: iron it out, some villagers show their skin there
    zone = (m.v[:, 1] > 0.455) & (m.v[:, 1] < 0.53) & (np.abs(m.v[:, 0]) < 0.25)
    q = K.smooth(m.copy(), 12)
    m.v[zone] = q.v[zone]
    return m, ear, info


def components(m):
    lab = np.arange(len(m.v))
    while True:
        lo = lab[m.t].min(1); new = lab.copy()
        for i in range(3):
            np.minimum.at(new, m.t[:, i], lo)
        if (new == lab).all():
            return lab
        lab = new


BODY, EAR, INFO = load_body()
HEAD_ONLY = K.drop_loose(Mesh(BODY.v, BODY.t[~EAR[BODY.t].any(1)], BODY.w))
TREE = BODY.bvh(); SKULL = HEAD_ONLY.bvh()
C0 = np.array([0, 1.12, 0.0])


def cut(*fields):
    m = HEAD_ONLY
    for f in fields:
        m = K.clip(m, f)
    return m.copy()


def on(bone, m):
    m.w = np.zeros((len(m.v), 15)); m.w[:, B[bone]] = 1
    return m


def lite(m, ratio):
    """Fewer triangles in the same shape (Blender's collapse), bone weights read back off the full mesh."""
    if ratio >= 1 or len(m.t) < 300:
        return m
    o = K.to_object(m); md = o.modifiers.new("d", "DECIMATE"); md.ratio = ratio; md.use_symmetry = False
    q = K.weld(K.from_object(o), 1e-5); bpy.data.objects.remove(o)
    q.w = near_w(q.v, m)
    return q


# ------------------------------------------------------------------ pieces
PIECES = {}
CROWD = {}  # pieces of the crowd alone, made with the others while the body is whole
LITE = dict(top=.53, low=.55, hair=.55, hat=.6, foot=.6)


def piece(name, parts, reach=0.07, cover=None, keep=0):
    """parts: [(Mesh, zone name or per-triangle zone array)]; reach = how far under it the body is hidden."""
    parts = [(m, z) for m, z in parts if len(m.t)]
    m = K.join(*[p[0] for p in parts])
    z = np.concatenate([np.full(len(p[0].t), Z[p[1]]) if isinstance(p[1], str) else np.asarray(p[1]) for p in parts])
    PIECES[name] = dict(m=m, z=z, reach=reach, cover=cover, keep=keep)


def zoned(m, rules, default):
    """Zone per triangle: the first rule whose field is >= 0 at all three corners wins."""
    z = np.full(len(m.t), Z[default])
    for name, f in reversed(rules):
        z[(f(m.v)[m.t] >= -1e-6).all(1)] = Z[name]
    return z


def split_zones(m, rules, default):
    """Thin the mesh, cut it along each rule's line so zone borders are clean, then label the triangles."""
    m = lite(m, LITE[{"low": "low", "hat": "hat", "strap": "foot"}.get(default, "top")])
    for _, f in rules:
        a, b = K.clip(m, f), K.clip(m, lambda p, f=f: -f(p))
        m = K.weld(K.join(a, b), 1e-5) if len(a.t) and len(b.t) else m
    return m, zoned(m, rules, default)


# ---------- which skin a garment hides for certain (>= 0 = hidden), besides what rays find
def cover_top(sleeve, low, gap=None):
    def f(p):
        side = sleeve - .014 + 1.6 * np.maximum(0, .685 - p[:, 1])  # under the arm the whole flank is covered
        d = np.minimum(np.minimum(side - np.abs(p[:, 0]), p[:, 1] - low - .002), NECK(p) - .010)
        return np.where((p[:, 2] > .02) & (np.abs(p[:, 0]) < gap + .02), -1, d) if gap else d
    return f


cover_low = lambda hem: lambda p: np.minimum(np.minimum(p[:, 1] - hem - .02, .478 - p[:, 1]), .25 - np.abs(p[:, 0]))


# ---------- tops
def shirt(sleeve, low, fat=0.013, neck=NECK):
    m = cut(neck, lambda p: p[:, 1] - low, lambda p: sleeve - np.abs(p[:, 0]))
    long = sleeve > 0.3

    def by(p):
        out = ramp(np.abs(p[:, 0]), 0.13, sleeve)
        close = 0.005 * ramp(p[:, 1], 0.76, 0.82)
        loose = 0.007 * (1 - ramp(p[:, 1], 0.46, 0.56))
        return fat - close + loose + out * (0.003 if long else 0.003)
    K.inflate(m, by)
    return K.smooth(m, 3)


def hems(m, depth=0.007, test=lambda c: True):
    for r in K.loops_where(m, test):
        K.hem(m, r, depth)
    return m


SLEEVE_F = lambda p: np.abs(p[:, 0]) - ARMHOLE - np.maximum(0, 0.68 - p[:, 1])


def top_rules(sleeve, cuff=0.0, hem_y=None, hem_h=0.0):
    r = []
    if cuff:
        r.append(("trim", lambda p: np.abs(p[:, 0]) - (sleeve - cuff)))
    r.append(("sleeve", SLEEVE_F))
    if hem_h:
        r.append(("trim", lambda p: hem_y + hem_h - p[:, 1]))
    return r


BELL = np.array([[0.06, .196, .136], [.2, .202, .142], [.3, .197, .141], [.38, .186, .135], [.46, .168, .126]])


def leg_w(side, y):
    w = np.zeros((len(y), 15)); knee = 1 - ramp(y, 0.2, 0.3)
    for s, k in ((1, 1), (-1, 4)):
        on_ = (side > 0) == (s > 0)
        w[on_, k] = (1 - knee)[on_]; w[on_, k + 1] = knee[on_]
    return w


def skirt_w(x, y):
    left = ramp(x, -0.12, 0.12)[:, None]; legs = (1 - ramp(y, 0.33, 0.47))[:, None]
    w = legs * (left * leg_w(np.ones_like(x), y) + (1 - left) * leg_w(-np.ones_like(x), y))
    w[:, 0] += 1 - legs[:, 0]
    return w


def drape(m, hem_y, more=0.0, flare=0.0, folds=0.022, wrap=0.0, slim=0.0):
    hs = [y for y in [.46, .42, .38, .33, .28, .24, .2, .15, .1] if y > hem_y + 0.015] + [hem_y]

    def make(p, y):
        k = 1 - ramp(np.array(y), 0.06, 0.42)
        bx = np.interp(y, BELL[:, 0], BELL[:, 1]) + more + flare * k - slim * k
        bz = np.interp(y, BELL[:, 0], BELL[:, 2]) + more + flare * k - slim * k
        a = np.arctan2(p[:, 0] / 0.162, (p[:, 2] - 0.038) / 0.128)
        f = 1 + folds * np.sin(a * 9) * (1 - ramp(np.array(y), 0.2, 0.42))
        f = f + wrap * np.clip(1 - np.abs(a - 0.35) / 0.5, 0, 1) * (a < 0.35) + wrap * 0.4 * np.exp(-((a - 0.35) / 0.1) ** 2) * (a >= 0.35)
        q = np.stack([bx * f * np.sin(a), np.full(len(p), y), MID_Z + bz * f * np.cos(a)], 1)
        return q, skirt_w(q[:, 0], q[:, 1])
    for r in K.loops_where(m, lambda c: c[1] < WAIST + 0.03):
        K.extrude(m, r, hs, make)
    return hems(m, 0.007, lambda c: c[1] < 0.45)


def tops():
    def top(name, m, rules, low, sleeve, more=(), reach=.07):
        band = neckband(m)
        hems(m)
        for r in K.loops_where(m, lambda c: abs(c[0]) > .15):  # the inside of a sleeve, up to the arm
            c = m.v[r].mean(0)
            K.extrude(m, r, [.62], lambda p, k: c + (p - c) * k - [np.sign(c[0]) * .022, 0, 0])
        piece(name, [split_zones(m, rules, "top"), band, *more], reach, cover_top(sleeve, low))
    top("tee", straighten(shirt(.215, .445), .95), top_rules(.215, .014), .445, .215)
    top("raglan", straighten(shirt(.23, .445), .95), [("sleeve", lambda p: np.abs(p[:, 0]) - 0.075 - 0.25 * np.maximum(0, 0.80 - p[:, 1]) * (p[:, 1] > .1))], .445, .23)
    top("tank", cut_tank(), [], .445, .12)
    top("longtee", straighten(shirt(.325, .445), .95), top_rules(.325, .014), .445, .325)
    top("baju", drape_short(shirt(.318, .47, .015), .37), top_rules(.318), .37, .318, [placket()])
    top("kurung", drape_short(shirt(.245, .47, .014), .385, .006), top_rules(.245, .012), .385, .245)
    top("kurunglong", drape_short(shirt(.33, .47, .014), .30, .01), top_rules(.33, .012), .30, .33)
    for n, hem, fl in (("thobe", .06, 0.0), ("abaya", .05, .02)):
        m = drape(straighten(shirt(.332, .478, .014)), hem, .012, fl)
        top(n, m, top_rules(.332, .014, hem, .012), hem, .332, [placket(.6)] if n == "thobe" else [], .25)
    m = hems(drape_short(open_front(shirt(.325, .47, .022), .042, .0), .40, .004), .012)
    piece("jacket", [split_zones(m, top_rules(.325, .02), "top"), collar()], .07, cover_top(.325, .40, .05))
    m = lite(cut_tank(.026, .146), .7); m.v[:, 1] += .016 * ramp(m.v[:, 1], .70, .78)
    m = hems(open_front(m, .100, 0), .010)
    side = lambda p: np.where(p[:, 1] > .84, -1, np.where(p[:, 1] > .64, np.minimum(np.abs(p[:, 0]) - .104, .143 - np.abs(p[:, 0])), np.minimum(np.minimum(np.abs(p[:, 0]) - .135, p[:, 1] - .47), .24 - np.abs(p[:, 0]))))
    piece("vest", [split_zones(m, [("trim", lambda p: .47 - p[:, 1])], "top")], .07, side)
    front = cut(lambda p: .85 - .1 * (p[:, 2] - MID_Z) - p[:, 1], lambda p: p[:, 1] - .465, lambda p: p[:, 2] - .02, lambda p: .115 - np.abs(p[:, 0]))
    K.smooth(K.inflate(front, .007), 3)
    piece("inner", [(lite(hems(front, .004), .5), "inner"), (placket_mesh(.48), "white")], .07,
          lambda p: np.minimum(np.minimum(.095 - np.abs(p[:, 0]), p[:, 2] - .03), np.minimum(p[:, 1] - .48, NECK(p) + .01)))


def cut_tank(fat=.011, arm=.125):
    m = cut(NECK, lambda p: p[:, 1] - .445, lambda p: arm + 1.6 * np.maximum(0, .695 - p[:, 1]) - np.abs(p[:, 0]))
    K.inflate(m, lambda p: fat + .007 * (1 - ramp(p[:, 1], .46, .56)))
    return K.smooth(m, 3)


def straighten(m, k0=1.0):
    """A long shirt falls straight from the chest: fill the waist out to the skirt's width."""
    v = m.v; on_ = (v[:, 1] < .70) & (np.abs(v[:, 0]) < .22)
    a = np.arctan2(v[:, 0] / .162, (v[:, 2] - .038) / .128)
    bx = np.interp(v[:, 1], [.44, .70], [.182, .158]); bz = np.interp(v[:, 1], [.44, .70], [.140, .116])
    r = np.hypot(v[:, 0], v[:, 2] - MID_Z); want = k0 * np.hypot(bx * np.sin(a), bz * np.cos(a))
    k = np.where(on_, np.maximum(1, want / np.maximum(r, 1e-6)), 1)
    m.v[:, 0] *= k; m.v[:, 2] = MID_Z + (m.v[:, 2] - MID_Z) * k
    return m


def neckband(m, r=.0065):
    """A rolled band on the neck line."""
    ring = max(K.loops_where(m, lambda c: abs(c[0]) < .02 and c[1] > .74), key=len)
    P = m.v[ring]; keep = np.linspace(0, len(P), 22, endpoint=False).astype(int); P = P[keep]
    P = .25 * np.roll(P, 1, 0) + .5 * P + .25 * np.roll(P, -1, 0)
    t = K.tube(P, r, 5, True); t.w = near_w(t.v, m)
    return t, "trim"


def drape_short(m, hem, flare=0.0):
    """A shirt that hangs on below the waist, with a small side slit look (the hem dips at the sides)."""
    straighten(m)
    ys = [y for y in (.44, .40, .36, .33) if y > hem + .012] + [hem]
    for r in K.loops_where(m, lambda c: c[1] < WAIST + .03):
        def make(p, y):
            k = (0.47 - y) / 0.17
            a = np.arctan2(p[:, 0] / .162, (p[:, 2] - .038) / .128)
            bx = np.interp(y, BELL[:, 0], BELL[:, 1]) + .012 + flare * k; bz = np.interp(y, BELL[:, 0], BELL[:, 2]) + .012 + flare * k
            q = np.stack([bx * np.sin(a), np.full(len(p), y), MID_Z + bz * np.cos(a)], 1)
            q[:, 1] += .012 * np.abs(np.sin(a)) ** 4 * (y == hem)
            return q, skirt_w(q[:, 0], q[:, 1])
        K.extrude(m, r, ys, make)
    return m


def open_front(m, half, taper):
    f = lambda p: np.where(p[:, 2] > MID_Z, np.abs(p[:, 0]) - half - taper * ramp(p[:, 1], .6, .8), 1.0)
    return K.clip(m, f)


def surf(x, y, push, tree=None):
    """A point on the front of the trunk, pushed out."""
    h = (tree or TREE).ray_cast(Vector((x, y, 1.0)), Vector((0, 0, -1)))
    return np.array([x, y, (h[0][2] if h[0] else 0.1) + push])


def placket_mesh(low=.62):
    ys = np.linspace(.80, low, 6); path = [surf(0, y, .017) for y in ys]
    m = K.tube(path, .009, 5, flat=.45, up=(0, 0, 1)); m.w = near_w(m.v)
    return m


def placket(low=.62):
    return placket_mesh(low), "trim"


def collar():
    a = np.linspace(-2.55, 2.55, 15); pts = []
    for t in a:
        pts.append([.088 * math.sin(t), .826 - .012 * math.cos(t), .028 - .082 * -math.cos(t) * 1.0])
    pts = np.array(pts)[:, :]
    pts[:, 2] = .03 - .085 * np.cos(a); pts[:, 0] = .092 * np.sin(a); pts[:, 1] = .832 - .035 * (np.abs(a) / 2.55) ** 3
    m = K.tube(pts, .017, 6, flat=.45, up=(0, 1, 0)); m.w = near_w(m.v)
    return m, "trim"


def near_w(v, mesh=None):
    m = mesh or BODY; t = m.bvh() if mesh else TREE; w = []
    for p in v:
        _, _, i, _ = t.find_nearest(Vector(p)); f = m.t[i]
        d = 1 / (np.linalg.norm(m.v[f] - p, axis=1) + 1e-4); w.append((m.w[f] * d[:, None]).sum(0) / d.sum())
    return np.array(w)


# ---------- lowers
SHIN = np.array([[0, .114, .002], [.1, .112, 0], [.14, .1055, 0], [.24, .096, .005], [.31, .09, .02]])


def trousers(hem_y, trim=0.1, wide=0.0):
    m = cut(lambda p: p[:, 1] - .31, lambda p: .49 - p[:, 1], lambda p: .25 - np.abs(p[:, 0]))
    K.inflate(m, .003)
    s = np.sign(m.v[:, 0]); c = np.array([np.interp(.31, SHIN[:, 0], SHIN[:, i]) for i in (1, 2)])
    k = trim * (1 - ramp(m.v[:, 1], .31, .4)) * ramp(np.abs(m.v[:, 0]), .02, .1)
    m.v[:, 0] += (s * c[0] - m.v[:, 0]) * k; m.v[:, 2] += (c[1] - m.v[:, 2]) * k
    long = hem_y < .12
    hs = [y for y in [.285, .26, .235, .2, .165, .13, .1, .066] if y > hem_y + .012] + [hem_y]

    def make(p, y):
        s = np.sign(p[:, 0]); cx = np.interp(y, SHIN[:, 0], SHIN[:, 1]); cz = np.interp(y, SHIN[:, 0], SHIN[:, 2])
        k = max(trim, (.95 if long else .4) * (1 - float(ramp(y, .09, .33)))) - trim
        dx = np.abs(p[:, 0]) - c[0]; dz = p[:, 2] - c[1]; r = np.hypot(dx / (.056 + wide), dz / (.063 + wide))
        f = 1 - k + k / r
        return np.stack([s * (cx + dx * f), np.full(len(p), y), cz + dz * f], 1), leg_w(s, np.full(len(p), y))
    for r in K.loops_where(m, lambda c: c[1] < .35):
        K.extrude(m, r, hs, make)
    hems(m, .007, lambda c: c[1] < .4)

    def close(p, y):  # a dark sleeve up to the leg: a swinging leg never shows daylight inside the cloth
        s = np.sign(p[:, 0]); d = np.stack([p[:, 0] - s * np.interp(y, SHIN[:, 0], SHIN[:, 1]), p[:, 2] - np.interp(y, SHIN[:, 0], SHIN[:, 2])], 1)
        d *= (.030 if long else .036) / np.linalg.norm(d, axis=1, keepdims=True)
        return np.stack([p[:, 0] * 0 + s * np.interp(y, SHIN[:, 0], SHIN[:, 1]) + d[:, 0], np.full(len(p), y), np.interp(y, SHIN[:, 0], SHIN[:, 2]) + d[:, 1]], 1), leg_w(s, np.full(len(p), y))
    for r in K.loops_where(m, lambda c: c[1] < .3):
        K.extrude(m, r, [hem_y + .03], close)
    return m


def band(lo, hi, by):
    m = cut(lambda p: p[:, 1] - lo, lambda p: hi - p[:, 1], lambda p: .25 - np.abs(p[:, 0]))
    return K.inflate(m, by)


def lowers():
    piece("trousers", [split_zones(trousers(.068, .1, .004), [("low2", lambda p: .084 - p[:, 1])], "low")], .2, cover=cover_low(.068), keep=.15)
    piece("threeq", [split_zones(trousers(.17, .1, .006), [("low2", lambda p: .188 - p[:, 1])], "low")], .2, cover=cover_low(.17), keep=.25)
    m = drape(band(.475, .51, .006), .085, -.012, 0, .008, .06, .022)
    piece("sarong", [(lite(m, LITE["low"]), "low")], .25, cover=cover_low(.085))
    m = drape(band(.475, .51, .006), .10, -.008, .022, .035)
    piece("skirt", [split_zones(m, [("low2", lambda p: .122 - p[:, 1])], "low")], .25, cover=cover_low(.10))
    # shorts are the body's own: only the turned-up hem is new
    m = cut(lambda p: p[:, 1] - .2735, lambda p: .30 - p[:, 1], lambda p: .25 - np.abs(p[:, 0]))
    piece("shorthem", [(lite(hems(K.smooth(K.inflate(m, .005), 1), .005), .6), "low2")], 0)


# ---------- feet
def foot_sole(side, n=22, out=.011, top=.018):
    """A flat slab under one foot: the foot's own outline, a little wider."""
    q = BODY.v[(BODY.v[:, 1] < .03) & (BODY.v[:, 0] * side > 0)][:, [0, 2]]
    c = (q.max(0) + q.min(0)) / 2; rows = [[], [], []]
    for i in range(n):
        a = TAU * i / n; d = np.array([math.sin(a), math.cos(a)])
        e = q - c; near = q[(np.abs(d[0] * e[:, 1] - d[1] * e[:, 0]) < .016) & (e @ d > 0)]; r = max((near - c) @ d) + out
        for row, y, k in ((rows[0], top, 1), (rows[1], .001, 1), (rows[2], .001, .01)):
            p = c + d * r * k; row.append([p[0], y, p[1]])
    lid = [[c[0] + (p[0] - c[0]) * .01, top, c[1] + (p[2] - c[1]) * .01] for p in rows[0]]
    m = K.weld(K.grid(np.array([lid] + rows), True), 1e-3)
    t = m.v[m.t]; u = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    if (u * (t.mean(1) - [c[0], .009, c[1]])).sum() < 0:
        m.t = m.t[:, ::-1]
    return m


def feet():
    sole = K.join(foot_sole(1), foot_sole(-1))
    straps = []
    for s in (1, -1):
        toe = np.array([s * .098, .034, .108])
        for x, z in ((.070, .052), (.156, .046)):
            end = np.array([s * x, .022, z]); path = []
            for t in np.linspace(0, 1, 7):
                p = toe * (1 - t) + end * t
                h = TREE.ray_cast(Vector((p[0], .095, p[2])), Vector((0, -1, 0)))
                p[1] = (h[0][1] if h[0] and t < .95 else p[1] - .007) + .007
                if t > .7 and h[0]:
                    p[1] = min(p[1], .064 - .042 * (t - .7) / .3)
                path.append(p)
            straps.append(K.tube(path, [.006, .0085, .010, .011, .011, .010, .008], 6, flat=.6))
        straps.append(K.tube([toe + [0, .006, 0], toe + [0, -.02, .004]], .006, 5))
    st = K.join(*straps)
    for m in (sole, st):
        m.w = np.zeros((len(m.v), 15)); m.w[m.v[:, 0] > 0, B["footL"]] = 1; m.w[m.v[:, 0] <= 0, B["footR"]] = 1
    piece("slippers", [(sole, "sole"), (lite(st, .75), "strap")], 0)
    m = K.clip(BODY, lambda p: .08 - p[:, 1]).copy()
    K.smooth(K.inflate(m, .014), 3); m.v[:, 1] = np.where(m.v[:, 1] < .007, 0, m.v[:, 1])
    hems(m, .007, lambda c: c[1] > .05)
    piece("shoes", [split_zones(m, [("sole", lambda p: .018 - p[:, 1])], "strap")], .05, cover=lambda p: .084 - p[:, 1])


# ------------------------------------------------------------------ hair and hats
def skull_r(d):
    h = SKULL.ray_cast(Vector(C0 + d * 0.6), Vector(-d))
    return float(np.dot(np.array(h[0]) - C0, d)) if h[0] else 0.24


def dirs(phi, th):
    return np.array([math.sin(th) * math.sin(phi), math.cos(th), math.sin(th) * math.cos(phi)])


def knots(table):
    a = np.array(table, float)
    return lambda deg: float(np.interp(deg, a[:, 0], a[:, 1]))


def shell(rim, thick, cols=48, rows=9, close=True, base=None, lighten=None):
    """A cap of hair or cloth over the skull. rim(deg) = its lower edge's height; thick(deg, t) = thickness,
    t = 0 crown .. 1 edge; deg runs from -180 to 180, 0 = the front, + = the figure's left."""
    P = np.zeros((rows + 1 + (1 if close else 0), cols, 3))
    for c in range(cols):
        deg = -180 + 360 * c / cols; phi = math.radians(deg); y = rim(deg); th = 1.2
        for _ in range(12):
            d = dirs(phi, th); r = (base(d) if base else skull_r(d)) + thick(deg, 1)
            th += np.clip(((C0 + d * r)[1] - y) / r / max(math.sin(th), .4), -.25, .25); th = float(np.clip(th, .1, 2.6))
        for i in range(rows + 1):
            t = i / rows; q = th * t
            d = dirs(phi, q); r = (base(d) if base else skull_r(d)) + thick(deg, t)
            P[i, c] = C0 + d * r
        if close:
            d = dirs(phi, th - 0.01); P[rows + 1, c] = C0 + d * (skull_r(d) - .006)
    m = K.grid(P, True, flip=True)
    a, b, c = (m.v[m.t[:, i]] for i in range(3))
    if np.einsum("ij,ij->i", (a + b + c) / 3 - C0, np.cross(b - a, c - a)).sum() < 0:
        m.t = m.t[:, ::-1]
    return on("head", lite(K.weld(m, 1e-5), lighten or LITE["hair"]))


def saw(x):
    """An uneven tooth 0..1..0: a lock that swells, then tucks under the next."""
    f = x - math.floor(x)
    return f / .7 if f < .7 else (1 - f) / .3


def locks(rim, n, deep, fat, lift, lo=-180, hi=180, swirl=0.0, body=.014):
    """A hairline cut into n locks between two bearings: (rim, thick)."""
    def k(deg):
        return min(1, max(0, (deg - lo) / 12)) * min(1, max(0, (hi - deg) / 12))

    def r(deg):
        return rim(deg) - deep * (saw(deg / 360 * n) - .4) * k(deg)

    def th(deg, t):
        s = saw((deg + swirl * (1 - t)) / 360 * n)
        full = body + lift * math.sin(math.pi * min(1, t * 1.02)) ** .8
        return full + fat * (s - .5) * min(1, t * 1.6)
    return r, th


def tuft(a, b, bend, r0, sides=5, seg=4, flat=.55):
    a, b, bend = (np.asarray(q, float) for q in (a, b, bend)); path = []
    for t in np.linspace(0, 1, seg + 1):
        path.append(a * (1 - t) ** 2 + 2 * bend * t * (1 - t) + b * t * t)
    rad = r0 * np.array([1, .95, .75, .45, .06])[:seg + 1] if seg == 4 else r0 * np.linspace(1, .06, seg + 1)
    out = np.array(path) - C0
    return on("head", K.tube(path, rad, sides, flat=flat, up=out / np.linalg.norm(out, axis=1, keepdims=True)))


def at(deg, y, push):
    """A point over the skull at a bearing and height."""
    phi = math.radians(deg); th = 1.0
    for _ in range(12):
        d = dirs(phi, th); r = skull_r(d) + push
        th = float(np.clip(th + ((C0 + d * r)[1] - y) / r / max(math.sin(th), .3), .02, 2.6))
    d = dirs(phi, th)
    return C0 + d * (skull_r(d) + push)


SIDES = [[-180, .93], [-140, .94], [-118, .99], [-104, 1.10], [-84, 1.115], [-70, 1.06], [-60, 1.10]]


def line(front, sides=SIDES, burn=None):
    """Hairline heights: sides and nape as given (mirrored), the forehead from `front`."""
    left = [[-d, y] for d, y in sides][::-1]
    return knots(sides + front + left)


def sym(front):
    return [[-d, y] for d, y in front[::-1] if d] + front


def crown_tufts(spec):
    return [tuft(at(d, y, .012), at(d + dd, y + up, out), at(d + dd * .4, y + up * .5, out * .9), r) for d, y, dd, up, out, r in spec]


def hair():
    # spiky fringe (the turquoise-shirt boy)
    base = line([[-50, 1.20], [-20, 1.225], [0, 1.23], [20, 1.225], [50, 1.20]])
    r, t = locks(base, 17, .058, .020, .020, -62, 62, 60, .021)
    spikes = [(-20, 1.36, 30, .035, .035, .040), (60, 1.36, 40, .03, .035, .04), (170, 1.36, -60, .03, .04, .045),
              (110, 1.33, 28, -.03, .04, .04), (-110, 1.33, -28, -.03, .04, .04)]
    piece("spiky", [(shell(r, t, 68, 9, lighten=.8), "hair")] + [(m, "hair") for m in crown_tufts(spikes)])
    # longer soft fringe (the boy with dark glasses)
    base = line([[-50, 1.17], [-25, 1.185], [0, 1.195], [25, 1.20], [50, 1.17]])
    r, t = locks(base, 14, .052, .020, .022, -64, 64, 90, .019)
    sp = [(30, 1.38, 40, .02, .03, .045), (-60, 1.36, -30, .012, .032, .045), (180, 1.33, 30, -.06, .036, .05)]
    piece("mop", [(shell(r, t, 70, 9), "hair")] + [(m, "hair") for m in crown_tufts(sp)])
    # neat side part
    base = line([[-55, 1.17], [-40, 1.25], [-10, 1.265], [20, 1.27], [42, 1.255], [55, 1.17]])
    r, t0 = locks(base, 20, .004, .008, .012, -180, 180, 40, .013)

    def part(deg, t):
        q = math.exp(-((deg - 38) / 9) ** 2) * min(1, t * 2)
        sweep = .022 * math.exp(-((deg + 5) / 38) ** 2) * t
        return t0(deg, t) + sweep - .012 * q
    piece("sidepart", [(shell(r, part, 64, 9), "hair")])
    # slicked back, high corners
    base = line([[-60, 1.17], [-46, 1.27], [-30, 1.285], [0, 1.262], [30, 1.285], [46, 1.27], [60, 1.17]])
    r, t = locks(base, 26, .0, .004, .012, -180, 180, 0, .010)
    piece("slick", [(shell(r, t, 56, 8), "hair")])
    piece("buzz", [(shell(line(sym([[0, 1.262], [25, 1.268], [46, 1.25], [58, 1.17]])), lambda d, t: .010, 44, 8), "hair")])
    curly(); quiff(); girls(); hats()


def curly():
    """Tight curls: a close shell whose thickness swells over a couple of hundred scattered bumps."""
    n = 88; i = np.arange(n); y = 1 - (i + .5) / n * 1.85; f = i * 2.39996; s = np.sqrt(np.maximum(0, 1 - y * y))
    Q = np.stack([s * np.sin(f), y, s * np.cos(f)], 1)
    base = line(sym([[0, 1.245], [25, 1.248], [46, 1.235], [58, 1.15]]), [[-180, .955], [-140, .965], [-118, 1.0], [-104, 1.10], [-84, 1.115], [-70, 1.08], [-60, 1.12]])
    rim = lambda d: base(d) - .010 * abs(math.sin(math.radians(d) * 13))

    def thick(deg, t):
        phi = math.radians(deg); d = dirs(phi, 1.75 * t if abs(deg) < 70 else 2.05 * t)
        g = np.sort(np.arccos(np.clip(Q @ d, -1, 1)))
        return .014 + .034 * max(0, 1 - (g[0] / .175) ** 2) ** .5
    piece("curly", [(shell(rim, thick, 80, 16, lighten=.6), "hair")])


def quiff():
    base = line([[-55, 1.17], [-42, 1.25], [0, 1.262], [42, 1.25], [55, 1.17]])
    r, t0 = locks(base, 20, .012, .010, .012, -180, 180, 50, .014)
    t = lambda deg, k: t0(deg, k) + .034 * math.exp(-(deg / 42) ** 2) * math.sin(math.pi * min(1, .25 + k * .72))
    sp = [(-22, 1.33, 46, .045, .05, .05), (8, 1.335, 46, .05, .055, .05), (34, 1.32, 40, .035, .045, .045)]
    piece("quiff", [(shell(r, t, 64, 9), "hair")] + [(m, "hair") for m in crown_tufts(sp)])


GIRL = [[-180, .935], [-140, .94], [-116, .97], [-104, 1.10], [-84, 1.115], [-72, 1.02], [-62, 1.03]]


def fringe(part, n=18):
    """A girl's fringe: combed away from the parting, longer at the temples."""
    base = line([[-50, 1.13], [-30, 1.20], [part, 1.255], [40, 1.19], [52, 1.12]], GIRL)
    r, t0 = locks(base, n, .018, .010, .014, -66, 66, 0, .016)
    return r, lambda deg, t: t0(deg, t) - .010 * math.exp(-((deg - part) / 6) ** 2) * min(1, 2 * t)


def braid(s, zone=None):
    x0 = np.array([s * .222, .955, -.092]); parts = []
    for i in range(4):
        k = i / 3; p = x0 + np.array([s * .022 * math.sin(k * 2), -.040 * i, .010 * i])
        for q in (1, -1):
            a = .5 * q * (1 if i % 2 else -1)
            rot = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
            parts.append((on("head", K.ellipsoid(p + [q * .010, 0, .004 * q], [.027 - .004 * k, .029, .025 - .003 * k], 5, 4, rot)), "hair"))
    e = x0 + np.array([s * .02, -.152, .034])
    parts.append((on("head", K.ellipsoid(e, [.021, .013, .021], 6, 3)), "tie"))
    for a in (-.5, 0, .5):
        parts.append((tuft(e, e + [.03 * a, -.062 + .01 * abs(a), .004], e + [.04 * a, -.03, .006], .017, 6), "hair"))
    return parts


def girls():
    r, t = fringe(14)
    cap = shell(r, t, 64, 9)
    piece("braids", [(cap, "hair")] + braid(1) + braid(-1))
    # one high ponytail with a tie
    q = np.array([0, 1.235, -.262]); tail = [(tuft(q + [x, 0, 0], q + [x * 2.4, -.27, -.045 + .02 * abs(x) * 10], q + [x * 3.2, -.02, -.13], .046, 7, 6, .8), "hair") for x in (-.022, 0, .022)]
    piece("ponytail", [(cap, "hair"), (on("head", K.ellipsoid(q + [0, 0, -.004], [.042, .042, .022], 10, 6)), "tie")] + tail)
    buns = []
    for s in (1, -1):
        p = at(s * 128, 1.33, .035)
        buns += [(on("head", K.ellipsoid(p, [.062, .058, .062], 12, 8)), "hair"), (on("head", ring(p, C0, .046, .012, .036)), "tie")]
    piece("buns", [(cap, "hair")] + buns)
    for name, low, flip in (("bob", .915, .050), ("longhair", .74, .012)):
        bob(name, low, flip)


def ring(p, c, r, w, back):
    n = (p - c) / np.linalg.norm(p - c); u = np.cross(n, [0, 1, 0]); u /= np.linalg.norm(u); v = np.cross(n, u)
    a = np.arange(14) / 14 * TAU
    return K.tube([p - n * back + r * (u * math.cos(k) + v * math.sin(k)) for k in a], w, 6, True, up=tuple(n))


def bob(name, low, flip):
    """Hair that leaves the head at the ears and hangs behind them, its ends flicked out."""
    r, t = fringe(-16)
    parts = [(shell(r, t, 64, 10), "hair")]
    cols, rows = 30, 7; P = np.zeros((rows + 2, cols, 3))
    for c in range(cols):
        f = -1 + 2 * c / (cols - 1); deg = 180 + f * 98; edge = abs(f)
        s = .5 + .5 * math.sin(c * 2.1)
        for i in range(rows + 1):
            k = i / rows; y = 1.13 - (1.13 - low - .018 * s * (k > .8)) * k
            p = at(deg, max(y, 1.02), .022); p[1] = y
            d = np.array([p[0], 0, p[2]]); d /= np.linalg.norm(d)
            tuck = -.018 * math.sin(math.pi * min(1, k * .9)) * (1 - .35 * edge)
            p = p + d * (tuck + flip * max(0, (k - .62) / .38) ** 1.4 + .006 * math.sin(c * 2.1))
            P[i, c] = p
        P[rows + 1, c] = P[rows, c] - d * .022 + [0, .012, 0]
    out = K.grid(P, False); inn = K.grid(P[: rows + 1] * 1.0, False, True)
    n = out.normals()
    for m in (out,):
        a, b, c3 = (m.v[m.t[:, i]] for i in range(3))
        if np.einsum("ij,ij->i", ((a + b + c3) / 3 - [0, 1, 0]) * [1, 0, 1], np.cross(b - a, c3 - a)).sum() < 0:
            m.t = m.t[:, ::-1]; inn.t = inn.t[:, ::-1]
    nn = out.normals()[: len(inn.v)]; inn.v = inn.v - nn * .012
    m = lite(on("head", K.join(out, inn)), .6)
    if low < .85:  # long hair follows the back a little
        k = ramp(m.v[:, 1], low, .92)
        m.w[:, B["head"]] = .45 + .55 * k; m.w[:, B["torso"]] = .55 * (1 - k)
    piece(name, parts + [(m, "hair")])


def hats():
    # hair that shows under a hat: sides and nape only, close to the skull
    base = line([[-56, 1.16], [-48, 1.24], [0, 1.262], [48, 1.24], [56, 1.16]])
    r, t0 = locks(base, 30, .010, .005, .004, -180, 180, 0, .009)
    piece("underhat", [(K.clip(shell(r, lambda d, t: t0(d, t) + .005, 60, 9), lambda p: 1.262 - p[:, 1] + .12 * p[:, 2] + .02), "hair")])
    tilt = lambda y, k=.055: (lambda deg: y + k * math.cos(math.radians(deg)))
    dome = lambda d, t: .024 + .012 * (1 - t)
    kop = shell(tilt(1.215), dome, 40, 8)
    piece("kopiah", [split_zones(kop, [("hat2", lambda p: 1.245 + .22 * p[:, 2] - p[:, 1])], "hat")])
    tall(tilt)
    m = shell(tilt(1.20, .05), lambda d, t: .022 + .016 * math.sin(math.pi * min(1, t)), 40, 8)
    visor = []
    a = np.radians(np.linspace(-62, 62, 13)); P = np.zeros((4, 13, 3))
    for i, k in enumerate((0, .35, .7, 1)):
        for j, b in enumerate(a):
            p = at(math.degrees(b), 1.245, .018); d = np.array([math.sin(b * .55), 0, math.cos(b * .55)])
            P[i, j] = p + d * .125 * k * math.cos(b * 1.25) ** .6 + [0, -.035 * k * k - .012 * abs(math.sin(b)) * k, 0]
    top = K.grid(P, False); a_, b_, c_ = (top.v[top.t[:, i]] for i in range(3))
    if np.cross(b_ - a_, c_ - a_)[:, 1].sum() < 0:
        top.t = top.t[:, ::-1]
    bot = Mesh(top.v - [0, .008, 0], top.t[:, ::-1]); visor = on("head", K.join(top, bot))
    piece("cap", [(m, "hat"), (visor, "hat2"), (on("head", K.ellipsoid(at(0, 1.415, .036), [.014, .008, .014], 8, 4)), "hat2")])
    bun = lambda y0, r: [(on("head", K.ellipsoid([0, y0, .012], [r, r * 1.35, r], 12, 8)), "hat"), (on("head", K.tube([[r * .82 * math.cos(k), y0 - r * .75, .012 - r * .82 * math.sin(k)] for k in np.arange(14) / 14 * TAU], .010, 6, True)), "hat2")]
    piece("topknot", bun(1.452, .050))
    wrapd = lambda deg, t: .018 + .006 * math.sin(math.radians(deg) * 2 + t * 9) + .010 * (1 - t)
    piece("patka", [(shell(line([[-60, 1.13], [-30, 1.23], [0, 1.25], [30, 1.23], [60, 1.13]], [[-180, .99], [-130, 1.0], [-108, 1.07], [-84, 1.115], [-70, 1.10]]), wrapd, 48, 9), "hat")] + bun(1.45, .042))
    hijab()


def tall(tilt):
    """A songkok: straight oval walls and a flat, slightly dished top."""
    cols = 40; rim = tilt(1.21, .03); P = np.zeros((7, cols, 3))
    for c in range(cols):
        deg = -180 + 360 * c / cols; b = math.radians(deg); p = at(deg, rim(deg), .018)
        for i, (h, k) in enumerate(((0, 1.0), (.09, 1.0), (.178, .97), (.19, .94), (.186, .5), (.184, .02))):
            P[5 - i, c] = [p[0] * k, p[1] * (1) + h - .02 * math.cos(b) * (h > .1) , p[2] * k]
        P[6, c] = p * [.94, 1, .94]
    m = K.grid(P, True); a, b, c = (m.v[m.t[:, i]] for i in range(3)); o = np.array([0, 1.25, 0])
    if np.einsum("ij,ij->i", (a + b + c) / 3 - o, np.cross(b - a, c - a)).sum() < 0:
        m.t = m.t[:, ::-1]
    m = on("head", K.weld(m, 1e-5))
    piece("songkok", [(m, "hat")])


def hijab():
    tudung("tudung", .665, .775, 0, 1, False)


def tudung(name, low, side_y, point, wide, rim_band):
    """A tudung: the head skin pushed out and ironed, an oval left open for the face, a soft cape below. low / side_y = its
    hem in front and over the shoulders, point = a deeper corner in front, rim_band = a band round the face."""
    oval = lambda p: np.where(p[:, 2] > .02, np.hypot(p[:, 0] / .205, (p[:, 1] - 1.075) / .195) - 1, 1.0)
    m = cut(lambda p: p[:, 1] - .86, oval)
    K.inflate(m, lambda p: .024); K.smooth(m, 8)
    rim = [r for r in K.loops(m) if m.v[r][:, 1].mean() < .95]
    face = [r for r in K.loops(m) if m.v[r][:, 1].mean() >= .95]
    m = on("head", m)
    band_ = []
    for r in face:
        if rim_band:
            t = K.tube(m.v[r][:: max(1, len(r) // 26)] + [0, 0, .004], .010, 4, True); band_.append((on("head", t), "hat2"))
        K.hem(m, r, .030)  # reaches the cheek: no daylight between the cloth and the face
    for r in rim:
        def make(p, s):
            a = np.arctan2(p[:, 0], p[:, 2] - .03); side = np.abs(np.sin(a)) ** 1.5; k = s
            y1 = low + (side_y - low) * side - .02 * (np.cos(a) < 0) - point * np.exp(-(a / .5) ** 2)
            rx = .118 + (.178 * wide - .118) * np.sin(k * 1.57); rz = .118 + (.140 * wide - .118) * np.sin(k * 1.57)
            back = np.clip(-np.cos(a), 0, 1) ** 3  # lies on the back (a hem that stands off sticks up in a bow), clears the shoulder blades
            rz = rz + (.012 * (np.cos(a) < 0) * (1 - back) - (.016 + .04 * (wide - 1)) * back) * k
            rx = rx + .010 * np.sin(k * 1.57) + .016 * np.sin(k * 3.14) * side
            f = 1 + .025 * np.sin(a * 7) * k
            y = .845 + (y1 - .845) * k ** 1.25
            w = np.zeros((len(p), 15)); w[:, B["head"]] = .5 * (1 - k); arm = .35 * side * k
            w[p[:, 0] > 0, B["armL"]] = arm[p[:, 0] > 0]; w[p[:, 0] <= 0, B["armR"]] = arm[p[:, 0] <= 0]
            w[:, B["torso"]] = 1 - w.sum(1)
            return np.stack([rx * f * np.sin(a), y, .03 + rz * f * np.cos(a)], 1), w
        last = K.extrude(m, r, [0, .25, .5, .75, 1.0], make)
        K.hem(m, last, .01)
    piece(name, [split_zones(m, [], "hat"), *band_], .09)


# ---------- face pieces and bags
def extras():
    nose = BODY.v[(np.abs(BODY.v[:, 0]) < .01) & (BODY.v[:, 1] > .95)]; ny = nose[nose[:, 2].argmax()][1]
    INFO["noseY"] = float(ny)
    for name, r, w, sq in (("glasses", .071, .0062, 0), ("glassesbold", .073, .0088, .25)):
        parts = []
        for s in (1, -1):
            c = np.array([s * .089, ny + .062, 0]); P = []
            for k in np.arange(16) / 16 * TAU:
                q = 1 + sq * .35 * math.sin(2 * k) ** 2
                p = c + [r * q * math.cos(k), r * q * .95 * math.sin(k), 0]
                P.append([p[0], p[1], surf(p[0] * .8, c[1], .020, SKULL)[2]])
            parts.append(K.tube(P, w, 5, True, up=(0, 0, 1)))
            o = c[0] + s * r; z = P[0 if s > 0 else 8][2]
            parts.append(K.tube([[o, c[1] + .01, z], [s * .222, c[1] + .012, .12], [s * .238, c[1] + .008, .02], [s * .232, c[1] - .002, -.04]], w * .8, 5))
        z = surf(0, ny + .07, .026, SKULL)[2]
        parts.append(K.tube([[-.022, ny + .07, z - .004], [0, ny + .078, z], [.022, ny + .07, z - .004]], w, 5))
        piece(name, [(on("head", K.join(*parts)), "dark")], 0)
    # five petals over the ear
    p = at(-52, 1.215, .024); n = p - C0; n /= np.linalg.norm(n); u = np.cross([0, 1, 0], n); u /= np.linalg.norm(u); v = np.cross(n, u)
    R = np.stack([u, v, n], 1)
    pet = [on("head", K.ellipsoid(p + (u * math.cos(a) + v * math.sin(a)) * .024, [.018, .018, .008], 8, 4, R)) for a in np.arange(5) / 5 * TAU]
    piece("flower", [(K.join(*pet), "acc"), (on("head", K.ellipsoid(p + n * .007, [.010, .010, .007], 8, 4, R)), "acc2")], 0)
    beards(ny)
    scarf_bag()


def face_patch(field, by, rounds=2):
    m = cut(lambda p: p[:, 1] - .86, lambda p: p[:, 2] + .02, field)
    K.inflate(m, by); K.smooth(m, rounds)
    return on("head", lite(hems(m, .012), .6))


def ease(t):
    """0 to 1 with a soft start and end."""
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def beards(ny):
    chin = lambda p: 1 - np.hypot(p[:, 0] / .062, (p[:, 1] - .893) / .040)
    piece("goatee", [(face_patch(chin, lambda p: .006 + .018 * np.clip(chin(p), 0, 1)), "acc2")], 0)
    full = lambda p: np.minimum(.926 + .175 * ease((np.arctan2(np.abs(p[:, 0]), p[:, 2]) - .28) / 1.25) - p[:, 1], p[:, 2] + .015)
    piece("beard", [(face_patch(full, lambda p: .002 + .017 * np.clip(full(p) / .045, 0, 1) ** .6, 4), "acc2")], 0)
    parts = []
    for s in (1, -1):
        P = [surf(s * x, y, .006, SKULL) for x, y in ((.004, ny - .036), (.03, ny - .040), (.055, ny - .052), (.07, ny - .066))]
        parts.append(K.tube(P, [.011, .012, .009, .003], 6, flat=.7, up=(0, 0, 1)))
    piece("moustache", [(on("head", K.join(*parts)), "acc2")], 0)


def scarf_bag():
    # serban: a long cloth laid over both shoulders, ends down the chest
    P = []
    for s in (1, -1):
        for y in (np.linspace(.50, .79, 7) if s > 0 else []):
            P.append(surf(.072, y, .030))
    back = [[.088, .826, .055], [.085, .838, .0], [.05, .835, -.045], [0, .83, -.06]]
    left = P + [np.array(b) for b in back]
    path = left + [q * [-1, 1, 1] for q in left[:-1][::-1]]
    up = [np.array([0, 0, 1.])] * 7 + [np.array(v, float) for v in ([.4, .6, .5], [.5, .8, 0], [.3, .6, -.6], [0, .5, -.8])]
    up = up + [q * [-1, 1, 1] for q in up[:-1][::-1]]
    m = K.tube(path, .040, 8, flat=.26, up=up); m.w = near_w(m.v)
    piece("serban", [split_zones(m, [("acc2", lambda p: .525 - p[:, 1])], "acc")], 0)
    # sling bag: strap from the right shoulder to the left hip
    P = []; U = []
    for k in np.arange(26) / 26 * TAU:
        d = np.array([math.sin(k) * .72, 0, math.cos(k)])  # round the trunk in a tilted plane
        d = np.array([math.sin(k), 0, math.cos(k)]); o = np.array([0, .645 - .155 * d[0] * -1 * -1, .03])
        h = TREE.ray_cast(Vector(o + d * .5), Vector(-d)) if abs(d[0]) < .8 or d[0] > 0 else (None,)
        p = np.array(h[0]) + d * (.026 if d[2] > 0 else .033) if h[0] else np.array([-.10, .835, .03 + .06 * d[2]])
        if d[0] < -.55:
            p = np.array([-.098, .832 - .25 * (d[2] ** 2) * .1, .03 + .09 * d[2]])
        P.append(p); U.append(d if d[0] > -.55 else [0, 1, 0])
    s = K.tube(P, .011, 5, True, flat=.45, up=U); s.w = near_w(s.v)
    b = K.ellipsoid([.205, .455, .03], [.036, .062, .072], 12, 8); b.v[:, 1] = np.clip(b.v[:, 1], .408, .50); b.w[:, B["hips"]] = 1
    piece("bag", [(s, "acc2"), (b, "acc")], 0)


# ------------------------------------------------------------------ texture coordinates, light, hiding
def wrap(p, cx=0, cz=.045):
    return np.arctan2(p[..., 0] - cx, p[..., 2] - cz) / TAU + .5


def corner_uv(v, t, z):
    """Local coordinates (0..1 in the zone's own picture) per triangle corner; seams get a continuous turn."""
    P = v[t]; uv = np.full((len(t), 3, 2), .5)
    a = wrap(P); a = np.where(a.max(1, keepdims=True) - a.min(1, keepdims=True) > .5, np.where(a < .5, a + 1, a), a)
    trunk = np.isin(z, [Z["top"], Z["low"], Z["hat"]])
    lo, hi = {"top": (.36, .86), "low": (.05, .50), "hat": (1.18, 1.46)}, None
    del hi
    for k, (y0, y1) in lo.items():
        s = z == Z[k]
        uv[s, :, 0] = (a[s] + .1) / 1.2; uv[s, :, 1] = np.clip(np.abs((P[s][..., 1] - y0) / (y1 - y0)), 0, 1)  # below its picture a long robe mirrors the print
    s = z == Z["sleeve"]
    b = np.arctan2(P[..., 1] - .748, P[..., 2] - .035) / TAU + .5
    b = np.where(b.max(1, keepdims=True) - b.min(1, keepdims=True) > .5, np.where(b < .5, b + 1, b), b)
    uv[s, :, 0] = np.clip((np.abs(P[s][..., 0]) - .07) / .27, 0, 1); uv[s, :, 1] = np.clip(b[s] / 1.5, 0, 1)
    s = z == Z["ear"]
    uv[s, :, 0] = np.clip((P[s][..., 2] + .030) / .13 + .5, 0, 1); uv[s, :, 1] = np.clip((P[s][..., 1] - 1.005) / .16 + .5, 0, 1)
    s = z == Z["face"]
    f = np.arctan2(P[..., 0], P[..., 2] + .06)
    uv[s, :, 0] = .5 + f[s] / (2 * FACE_A); uv[s, :, 1] = (P[s][..., 1] - FACE_Y[0]) / (FACE_Y[1] - FACE_Y[0])
    del trunk
    return uv


FACE_A, FACE_Y = 1.45, (.87, 1.37)


def body_zones():
    c = BODY.v[BODY.t]; z = np.full(len(BODY.t), Z["skin"])
    ear = EAR[BODY.t].any(1)
    f = np.abs(np.arctan2(c[..., 0], c[..., 2] + .06)).max(1)
    z[(f < FACE_A) & (c[..., 1].min(1) > FACE_Y[0]) & (c[..., 1].max(1) < FACE_Y[1]) & (c[..., 2].min(1) > -.05) & ~ear] = Z["face"]
    s = (c[..., 1].min(1) > .2715) & (c[..., 1].max(1) < .492) & (np.abs(c[..., 0]).max(1) < .24)
    z[s] = Z["low2"]
    n = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    under = (c[..., 1].min(1) > .252) & (c[..., 1].max(1) < .30) & (np.abs(c[..., 0]).max(1) < .25) & (n[:, 1] < -.62)
    z[under] = Z["low2"]  # the inside of the shorts' legs
    z[ear & (np.abs(c[..., 0]).mean(1) > .222) & (n[:, 2] * .8 + np.sign(c[:, 0, 0]) * n[:, 0] * .6 > .1)] = Z["ear"]
    return z


def light(m, tree, n=40):
    rng = np.random.default_rng(2); q = rng.normal(size=(n, 3)); q /= np.linalg.norm(q, axis=1, keepdims=True)
    N = m.normals(); out = np.ones(len(m.v))
    for i, (p, nn) in enumerate(zip(m.v, N)):
        s = 0
        for d in q:
            d = d + nn * 1.02; l = np.linalg.norm(d)
            if l < 1e-3:
                continue
            d = d / l; h = tree.ray_cast(Vector(p + nn * .004 + d * .002), Vector(d), .32)
            if h[0] is not None:
                s += 1 - h[3] / .32
        out[i] = 1 - .62 * s / n
    e = np.unique(np.sort(np.concatenate([m.t[:, [0, 1]], m.t[:, [1, 2]], m.t[:, [2, 0]]]), 1), axis=0)
    deg = np.bincount(e.ravel(), minlength=len(m.v))
    for _ in range(2):
        s = np.zeros(len(m.v)); np.add.at(s, e[:, 0], out[e[:, 1]]); np.add.at(s, e[:, 1], out[e[:, 0]])
        out = .5 * out + .5 * s / np.maximum(deg, 1)
    return out


def hidden(piece_, reach, cover=None, keep=0):
    """Body triangles this piece hides: every corner and its neighbours look straight into it."""
    if not reach:
        return np.zeros(len(BODY.t), bool)
    tree = piece_.bvh(); N = BODY.normals(); under = np.zeros(len(BODY.v), bool)
    lean = [np.zeros(3)] + [np.array(q, float) * .7 for q in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, .8, 0), (0, -.8, 0))]
    for i, (p, n) in enumerate(zip(BODY.v, N)):
        hits = 0
        for q in lean:
            d = (n + q) / np.linalg.norm(n + q)
            hits += tree.ray_cast(Vector(p - n * .002), Vector(d), reach * 1.3)[0] is not None
        under[i] = hits >= 5
    bad = np.zeros(len(BODY.v), bool); t = BODY.t[~under[BODY.t].all(1)]; bad[t] = True
    out = ~bad[BODY.t].any(1)
    if cover:
        out |= (cover(BODY.v) >= 0)[BODY.t].all(1)
    y = BODY.v[BODY.t][..., 1]
    if keep:  # the ankle shows between a trouser leg and the shoe when the leg swings
        out &= ~((y.min(1) > .02) & (y.min(1) < keep))
    return out


# ------------------------------------------------------------------ packing
def b64(a):
    return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()


LO, HI = np.array([-.5, -.02, -.4]), np.array([.5, 1.6, .4])


def pack(m, z, hide, tree):
    uv = corner_uv(m.v, m.t, z); ao = light(m, tree)
    key = np.concatenate([m.t.reshape(-1, 1), np.repeat(z, 3)[:, None], np.round(uv.reshape(-1, 2) * 65535).astype(int).clip(0, 65535)], 1)
    s, inv = np.unique(key, axis=0, return_inverse=True)
    idx, w = D["four"](np.maximum(m.w, 0) + 1e-12)
    q = np.round((m.v - LO) / (HI - LO) * 65535).astype("<u2")
    out = {"n": len(m.v), "p": b64(q), "si": b64(idx), "sw": b64(w), "ao": b64(np.round(ao * 255).clip(0, 255).astype(np.uint8)),
           "sv": b64(s[:, 0].astype("<u2")), "sz": b64(s[:, 1].astype(np.uint8)), "uv": b64(s[:, 2:].astype("<u2")),
           "t": b64(inv.ravel().astype("<u2"))}
    if hide is not None:
        out["hide"] = b64(np.packbits(hide, bitorder="little"))
    return out


def slim_body():
    """The body the game draws: hands, feet and face keep their detail, the trunk and scalp are thinned."""
    global BODY, EAR
    full, ear = BODY, EAR; parts = []
    c = full.v[full.t].mean(1); e = ear[full.t].any(1)
    fine = ~e & ((np.abs(c[:, 0]) > .33) | (c[:, 1] < .10) | ((c[:, 1] > .9) & (c[:, 2] > .05)))
    for sel, k in ((e, .8), (~e, None)):
        m = K.drop_loose(Mesh(full.v, full.t[sel], full.w))
        if k is None:
            o = K.to_object(m); g = o.vertex_groups.new(name="k"); mc = m.v
            keep = (np.abs(mc[:, 0]) > .35) * .45 + ((mc[:, 1] > .9) & (mc[:, 2] > .06)) * .35 + (mc[:, 1] < .1) * .05
            for i, w in enumerate(keep):
                g.add([i], float(1 - w), "REPLACE")
            md = o.modifiers.new("d", "DECIMATE"); md.ratio = .66; md.vertex_group = "k"
            q = K.weld(K.from_object(o), 1e-5); bpy.data.objects.remove(o); q.w = near_w(q.v, m); parts.append(q)
        else:
            parts.append(lite(m, k))
    del fine
    BODY = K.join(*parts); EAR = np.arange(len(BODY.v)) < len(parts[0].v)


def build():
    tops(); lowers(); feet(); hair(); extras(); garb.add(globals())


def packed(p, extra=None):
    """One piece as the game reads it: with the body triangles it hides and the shade its neighbours throw."""
    h = hidden(p["m"], p["reach"], p["cover"], p["keep"])
    if extra is not None:
        h |= extra
    return pack(p["m"], p["z"], h if h.any() else None, K.join(BODY, p["m"]).bvh()), h.sum()


def crowd_pieces():
    """The crowd's own head cloths and its close-fitting upper cloth, for tools/crowd-lod.mjs."""
    known = dict(PIECES); garb.crowd_heads(); PIECES.update(CROWD)
    return {k: packed(p)[0] for k, p in PIECES.items() if p is not known.get(k)}


def main():
    build(); slim_body()
    data = {"v": 1, "bones": BONES, "zones": ZONES, "lo": LO.tolist(), "hi": HI.tolist(), "joints": INFO["joints"],
            "head": INFO["head"], "ground": INFO["ground"], "noseY": INFO["noseY"], "faceA": FACE_A, "faceY": FACE_Y, "pieces": {}}
    data["body"] = pack(BODY, body_zones(), None, TREE)
    data["body"]["ear"] = b64(np.packbits(EAR, bitorder="little"))
    for k, p in PIECES.items():
        data["pieces"][k], n = packed(p, EAR[BODY.t].any(1) if k.startswith("tudung") else None)
        print("%-12s verts %5d tris %5d hides %5d" % (k, len(p["m"].v), len(p["m"].t), n))
    OUT.write_text("// GENERATED by features/kampung-quest-villagers/models/kit.py\n(function (KQ) {\n  \"use strict\";\n"
                   "  const F = (KQ.Figures = KQ.Figures || {});\n  F.VillagerKit = " + json.dumps(data, separators=(",", ":")) +
                   ";\n})((window.KQ = window.KQ || {}));\n")
    (HERE / "crowd-pieces.json").write_text(json.dumps(crowd_pieces(), separators=(",", ":")) + "\n")
    print("KB", OUT.stat().st_size // 1024, "body tris", len(BODY.t))


if __name__ == "__main__":
    main()
