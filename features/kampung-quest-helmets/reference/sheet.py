"""Draw the reference page of the four helmets: front, side, back and 3/4 at one scale, 1000 px = 1 m.

Run: python3 features/kampung-quest-helmets/reference/sheet.py   (writes sheet.svg and planes/<helmet>-<view>.svg)
The head is the game's own (centre 1.1242 m, radii 0.2422 x 0.2562 x 0.2344). x = left, y = up, z = forward (m).
"""
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
C = (0, 1.1242, 0.001)
SKIN, INK = "#e9b48c", "#2a2024"
VIEWS = {"front": (0, 0), "side": (90, 0), "back": (180, 0), "three": (-38, 10)}
S = 1000


def turn(p, view):
    """A point to [right, up, toward the viewer]; 'side' looks at his left side, nose to the left."""
    a, b = (math.radians(v) for v in VIEWS[view])
    x, y, z = p[0], p[1] - C[1], p[2]
    X, Z = x * math.cos(a) + z * math.sin(a), -x * math.sin(a) + z * math.cos(a)
    if view == "side":
        X, Z = -z, x
    return (X, y * math.cos(b) - Z * math.sin(b) + C[1], y * math.sin(b) + Z * math.cos(b))


def hull(pts):
    pts = sorted(set((round(x, 5), round(y, 5)) for x, y in pts))
    def half(seq):
        out = []
        for p in seq:
            while len(out) > 1 and (out[-1][0] - out[-2][0]) * (p[1] - out[-2][1]) - (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0]) <= 0:
                out.pop()
            out.append(p)
        return out[:-1]
    return half(pts) + half(pts[::-1])


def ball(c, r, low=-1.0, high=1.0, n=26):
    """Points of an ellipsoid between two heights (-1..1)."""
    out = []
    for i in range(n + 1):
        t = low + (high - low) * (1 - math.cos(math.pi * i / n)) / 2  # closer rows at the ends: a round crown and chin
        s = math.sqrt(max(0, 1 - t * t))
        for j in range(40):
            a = j / 40 * math.tau
            out.append((c[0] + r[0] * s * math.cos(a), c[1] + r[1] * t, c[2] + r[2] * s * math.sin(a)))
    return out


def shell_r(dy):
    """Radius of the space shell at a height over the head centre."""
    if dy >= -0.04:
        return 0.335 * math.sqrt(max(0, 1 - ((dy + 0.04) / 0.36) ** 2))
    return 0.335 - 0.026 * max(0, (-dy - 0.11) / 0.135) ** 2


def shell():
    return [(shell_r(dy) * math.cos(a / 40 * math.tau), C[1] + dy, shell_r(dy) * math.sin(a / 40 * math.tau))
            for dy in [-0.245 + 0.565 * i / 40 for i in range(41)] for a in range(40)]


def on_shell(x, dy, off=0.0, back=False):
    r = shell_r(dy) + off
    z = math.sqrt(max(0, r * r - x * x))
    return (x, C[1] + dy, -z if back else z)


def on_dome(x, dy, off=0.0):
    k = 1 - (x / 0.285) ** 2 - ((dy - 0.05) / 0.27) ** 2
    return (x, C[1] + dy, (0.29 + off) * math.sqrt(max(0, k)) + (off if k > 0 else 0))


def rounded(w, y0, y1, r, n=7):
    out = []
    for cx, cy, a0 in ((w - r, y1 - r, 0), (-w + r, y1 - r, 90), (-w + r, y0 + r, 180), (w - r, y0 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


class Sheet:
    def __init__(self, view):
        self.view, self.parts, self.n = view, [], 0

    def add(self, pts, fill, layer=None, line=None, width=5, close=True, convex=False, facing=None):
        q = [turn(p, self.view) for p in pts]
        if facing is not None:
            a = turn(tuple(C[i] + facing[i] for i in range(3)), self.view)[2]
            if a < 0.02:
                return
        depth = max(p[2] for p in q) if layer is None else layer
        xy = hull([(p[0], p[1]) for p in q]) if convex else [(p[0], p[1]) for p in q]
        self.parts.append((depth, self.n, xy, fill, line, width, close))
        self.n += 1

    def solid(self, pts, fill, layer=None):
        self.add(pts, fill, layer, INK, 4, True, True)

    def svg(self, ox, oy):
        out = []
        for _, _, xy, fill, line, width, close in sorted(self.parts, key=lambda p: (p[0], p[1])):
            d = "M" + "L".join("%.1f %.1f" % (ox + x * S, oy - (y - 0.86) * S) for x, y in xy) + ("Z" if close else "")
            out.append('<path d="%s" fill="%s" stroke="%s" stroke-width="%s" stroke-linejoin="round" stroke-linecap="round"/>'
                       % (d, fill or "none", line or "none", width))
        return "".join(out)


def face(s, layer):
    """The hero's head with simple eyes and a smile."""
    s.solid(ball(C, (0.2422, 0.2562, 0.2344)), SKIN, layer)
    for k in (-1, 1):
        for r, fill in ((0.046, "#ffffff"), (0.03, "#4a2c1c")):
            e = [(k * 0.1 + r * 0.95 * math.cos(a / 16 * math.tau), 1.085 + r * 1.1 * math.sin(a / 16 * math.tau)) for a in range(16)]
            s.add([(x, y, 0.236 * math.sqrt(max(0, 1 - (x / 0.2422) ** 2 - ((y - C[1]) / 0.2562) ** 2))) for x, y in e],
                  fill, layer + 0.001, INK if r > 0.04 else None, 3, facing=(k * 0.1, 0, 0.2))
    m = [(x / 100, 0.965 - 0.02 * (1 - (x / 6) ** 2), 0.215) for x in range(-6, 7)]
    s.add(m, None, layer + 0.002, "#8a3a2c", 6, False, facing=(0, 0, 1))


def disc(c, r, axis, thick):
    """A drum round the x or z axis."""
    out = []
    for e in (-thick / 2, thick / 2):
        for j in range(28):
            a, q = j / 28 * math.tau, r
            u, v = q * math.cos(a), q * math.sin(a)
            out.append((c[0] + e, c[1] + u, c[2] + v) if axis == "x" else (c[0] + u, c[1] + v, c[2] + e))
    return out


def dome(s, hexes, dragon):
    main, trim = hexes
    face(s, -0.5)
    s.solid(ball((0, C[1] + 0.05, 0), (0.285, 0.27, 0.29), 0.0), main, 0.0)
    band = [(r * 0.29 * math.cos(a / 40 * math.tau) * 0.985, C[1] + y, r * 0.29 * math.sin(a / 40 * math.tau))
            for r, y in ((1.02, 0.055), (1.0, 0.095)) for a in range(40)]
    s.solid(band, trim, 0.01)
    brim = []
    for a in range(48):
        t = a / 48 * math.tau
        x, z = math.sin(t), math.cos(t)
        r = 0.335 + (0.02 if dragon else 0.03) * max(0, z) + 0.085 * max(0, -z) ** 1.5
        y = C[1] + 0.052 - 0.055 * max(0, -z) ** 1.5 - 0.012 * abs(x)
        brim += [(x * r, y, z * r), (x * r, y - 0.018, z * r)]
    if s.view in ("front", "three"):  # the low back of the brim is behind the head
        s.solid(brim, main, -0.6)
        brim = [p for p in brim if turn((p[0], C[1], p[2]), s.view)[2] > -0.02]
    s.solid(brim, main, 0.02)


def fire(s):
    dome(s, ("#c8322c", "#f2d230"), False)
    comb = [(e, C[1] + 0.05 + 0.305 * math.sin(a), 0.325 * math.cos(a)) for a in [math.radians(v) for v in range(38, 165, 6)] for e in (-0.02, 0.02)]
    if s.view in ("front", "back"):
        s.solid(comb, "#a32521", 0.03)
    else:
        arc = [(0.02, C[1] + 0.05 + r * math.sin(math.radians(v)), r2 * math.cos(math.radians(v))) for r, r2, seq in
               ((0.306, 0.326, range(38, 165, 6)), (0.262, 0.28, range(164, 37, -6))) for v in seq]
        s.add(arc, "#a32521", 0.03, INK, 4)
    shield = [(0, 0.29), (0.045, 0.262), (0.085, 0.262), (0.082, 0.17), (0.05, 0.115), (0, 0.085)]
    shield += [(-x, y) for x, y in shield[::-1][1:-1]]
    lean = lambda x, y, o: (x, C[1] + y, 0.318 - 0.28 * max(0, y - 0.085) - 1.1 * x * x + o)
    s.add([lean(x, y, 0.012) for x, y in shield] + ([lean(0, y, -0.02) for y in (0.085, 0.29)] if s.view == "side" else []),
          "#f0b92c", 0.06, INK, 4, convex=s.view == "side", facing=(0, 0, 1) if s.view != "side" else None)
    flame = [(0, 0.25), (0.02, 0.215), (0.028, 0.225), (0.045, 0.17), (0.03, 0.125), (0, 0.112), (-0.03, 0.125), (-0.045, 0.17), (-0.03, 0.2), (-0.018, 0.19)]
    s.add([lean(x, y, 0.017) for x, y in flame], "#e2481f", 0.07, None, facing=(0, 0, 1))
    s.add([lean(x * 0.5, 0.115 + (y - 0.112) * 0.5, 0.02) for x, y in flame], "#ffe27a", 0.071, None, facing=(0, 0, 1))
    s.solid(disc((0.292, C[1] + 0.135, 0.06), 0.03, "z", 0.12), "#2f3138", 0.05 if s.view != "back" else -0.01)
    s.solid(disc((0.292, C[1] + 0.135, 0.125), 0.036, "z", 0.022), "#f2d230", 0.055 if s.view != "back" else -0.012)
    s.add([p for p in disc((0.292, C[1] + 0.135, 0.137), 0.026, "z", 0)][:28], "#fff8d8", 0.06, None, facing=(0, 0, 1))


def dragon(s):
    dome(s, ("#3f9a4e", "#f2a02c"), True)
    s.solid(ball((0, C[1] + 0.085, 0.315), (0.165, 0.055, 0.1)), "#58b565", 0.05 if s.view != "back" else -0.3)
    for k in (-1, 1):
        s.solid(ball((k * 0.06, C[1] + 0.13, 0.375), (0.026, 0.022, 0.024)), "#58b565", 0.06 if s.view != "back" else -0.29)
        s.add([(k * 0.06 + 0.011 * math.cos(a), C[1] + 0.13 + 0.012 * math.sin(a), 0.4) for a in range(7)], "#1f4a2a", 0.065, None, facing=(0, 0, 1))
        for x in (0.045, 0.11):
            z = 0.315 + 0.1 * math.sqrt(1 - (x / 0.165) ** 2) - 0.012
            s.add([(k * x - 0.02, C[1] + 0.052, z), (k * x + 0.02, C[1] + 0.052, z), (k * x, C[1] + 0.008, z)], "#fffdf4", 0.055 if s.view != "back" else -0.31, INK, 3,
                  facing=(k * 0.6, 0, 1) if s.view != "side" else (k, 0, 0))
        c = (k * 0.105, C[1] + 0.262, 0.17)
        s.solid(ball(c, (0.07, 0.074, 0.066)), "#fffdf6", 0.07 + 0.001 * k if s.view != "back" else -0.2)
        s.add([(c[0] - k * 0.012 + 0.033 * math.cos(a / 14 * math.tau), c[1] + 0.004 + 0.038 * math.sin(a / 14 * math.tau), c[2] + 0.064) for a in range(14)], INK, 0.08, None, facing=(0, 0, 1))
        s.add([(c[0] + 0.004 + 0.011 * math.cos(a), c[1] + 0.02 + 0.012 * math.sin(a), c[2] + 0.067) for a in range(7)], "#ffffff", 0.081, None, facing=(0, 0, 1))
        horn = [(k * (0.205 + 0.075 * t + 0.02 * math.sin(t * 3)), C[1] + 0.2 + 0.19 * t, -0.01 - 0.055 * t * t, 0.036 * (1 - t) + 0.007) for t in [i / 8 for i in range(9)]]
        s.solid([q for x, y, z, r in horn[:5] for q in ball((x, y, z), (r, r, r), n=6)], "#f6e6bd", 0.04 if not (s.view == "side" and k < 0) else -0.4)
        s.solid([q for x, y, z, r in horn[4:] for q in ball((x, y, z), (r, r, r), n=6)], "#e9cf92", 0.041 if not (s.view == "side" and k < 0) else -0.39)
    for i, v in enumerate((72, 96, 120, 143, 163)):
        a = math.radians(v)
        h = (0.075, 0.09, 0.085, 0.07, 0.05)[i]
        base = [(e, C[1] + 0.05 + 0.262 * math.sin(a + d), 0.282 * math.cos(a + d)) for e in (-0.016, 0.016) for d in (-0.17, 0.17)]
        tip = (0, C[1] + 0.05 + (0.27 + h) * math.sin(a + 0.09), (0.29 + h) * math.cos(a + 0.09))
        s.solid(base + [tip], "#f2a02c", 0.03 + i * 0.001 if s.view != "front" else -0.01 - i * 0.001)


def space_shell(s, hexes):
    main, trim = hexes
    s.solid(shell(), main, 0.0)
    s.solid([(0.319 * math.cos(a / 40 * math.tau), C[1] + y, 0.319 * math.sin(a / 40 * math.tau)) for y in (-0.268, -0.224) for a in range(40)], trim, 0.02)
    if s.view == "back":
        return
    hole = rounded(0.208, -0.206, 0.14, 0.115)
    if s.view == "side":
        rim = [on_shell(x, y, 0.014) for x, y in hole] + [on_shell(x * 1.1, y * 1.1, -0.02) for x, y in hole]
        s.solid(rim, trim, 0.03)
        s.add([on_shell(0.19 * k, -0.15 + 0.27 * t, 0.002) for k, t in ((1, 0), (1, 1))], None, 0.031, INK, 3, False)
        return
    big = [on_shell(x * 1.14, 0.0 - 0.015 + (y + 0.015) * 1.16, 0.014) for x, y in hole]
    s.add(big, trim, 0.03, INK, 4)
    t = Sheet(s.view)
    face(t, 0.04)
    s.clip = ([turn(on_shell(x, y, 0.014), s.view) for x, y in hole], t)


def pods(s, fill, cap, paw):
    for k in (-1, 1):
        if s.view in ("side",) and k < 0:
            continue
        lay = 0.05 if s.view != "three" or k > 0 else -0.3
        lay = lay if s.view != "back" else 0.01
        s.solid(disc((k * 0.337, C[1] - 0.06, 0), 0.082, "x", 0.05), fill, lay)
        s.solid(disc((k * 0.368, C[1] - 0.06, 0), 0.06, "x", 0.02), cap, lay + (0.001 if s.view in ("side", "three") else -0.001))
        if paw and (s.view == "side" or (s.view == "three" and k > 0)):
            for dy, dz, r in ((-0.016, 0, 0.026), (0.024, -0.03, 0.012), (0.036, 0, 0.012), (0.024, 0.03, 0.012)):
                s.add([(k * 0.38, C[1] - 0.06 + dy + r * math.sin(a / 14 * math.tau), dz + r * 1.05 * math.cos(a / 14 * math.tau)) for a in range(14)], paw, lay + 0.01, None)


def space(s):
    space_shell(s, ("#f4f5f7", "#2f6fd0"))
    xs = [i / 10 * 0.235 for i in range(-10, 11)]
    visor = [on_shell(x, 0.155 + 0.02 * (1 - (x / 0.235) ** 2), 0.03) for x in xs] + [on_shell(x, 0.262 - 0.05 * (x / 0.235) ** 2, 0.03) for x in xs[::-1]]
    if s.view != "back":
        s.add(visor, "#f2b52e", 0.06, INK, 4, convex=s.view == "side")
        if s.view != "side":
            s.add([on_shell(x, 0.225 - 0.035 * (x / 0.235) ** 2, 0.032) for x in xs[3:11]], None, 0.061, "#fff0b8", 11, False)
    pods(s, "#dfe3e8", "#2f6fd0", None)
    top = (0.337, C[1] + 0.33, -0.03)
    s.add([(0.337, C[1] + 0.01, 0), top], None, 0.02, INK, 17, False)
    s.add([(0.337, C[1] + 0.01, 0), top], None, 0.021, "#b9c0c9", 10, False)
    star = [((0.052 if i % 2 == 0 else 0.026) * math.sin(i / 10 * math.tau), (0.052 if i % 2 == 0 else 0.026) * math.cos(i / 10 * math.tau)) for i in range(10)]
    s.solid([(top[0], top[1] + 0.045 + y, top[2] + e) for x, y in star for e in (-0.012, 0.012)], "#ffd23a", 0.065) if s.view == "side" else \
        s.add([(top[0] + x, top[1] + 0.045 + y, top[2] + 0.012) for x, y in star], "#ffd23a", 0.065, INK, 4)


def cat(s):
    space_shell(s, ("#ec86b0", "#5e3f9a"))
    for k in (-1, 1):
        lay = {"front": -0.01, "back": 0.01, "side": 0.01 if k > 0 else -0.4, "three": 0.01}[s.view]
        base = [(k * x, C[1] + y, z) for x, y, z in ((0.075, 0.27, 0.05), (0.265, 0.145, 0.05), (0.075, 0.27, -0.06), (0.265, 0.145, -0.06))]
        tip = (k * 0.235, C[1] + 0.395, -0.005)
        s.solid(base + ball(tip, (0.018, 0.018, 0.018), n=6), "#ec86b0", lay)
        s.add([(k * 0.12, C[1] + 0.262, 0.054), (k * 0.238, C[1] + 0.2, 0.054), (k * 0.224, C[1] + 0.36, 0.02)], "#fbd3e2", lay + 0.001, None, facing=(0, 0, 1))
        for y, d in ((-0.09, 0.018), (-0.12, 0), (-0.15, -0.018)):
            s.add([on_shell(k * 0.245, y, 0.016), (k * 0.4, C[1] + y + d, 0.235)], None, 0.055 if s.view != "back" else -0.4, "#fff7fb", 9, False)
            s.add([on_shell(k * 0.245, y, 0.016), (k * 0.4, C[1] + y + d, 0.235)], None, 0.054 if s.view != "back" else -0.41, INK, 15, False)
    pods(s, "#fbd3e2", "#fff7fb", "#d9518c")
    tail = [(0.0 + 0.045 * math.sin(t * 5), C[1] + 0.1 + 0.27 * t, -0.33 - 0.075 * math.sin(t * 3)) for t in [i / 16 for i in range(17)]]
    lay = {"front": -0.5, "three": -0.5}.get(s.view, 0.06)
    s.add(tail, None, lay, INK, 40, False)
    s.add(tail, None, lay + 0.001, "#ec86b0", 32, False)
    s.solid(ball(tail[-1], (0.036, 0.036, 0.036), n=8), "#ffd23a", lay + 0.002)


KINDS = {"helm_fire": (fire, "Fire chief", "gold flame shield, comb, torch on the side"),
         "helm_dragon": (dragon, "Fire dragon", "googly eyes, horns, spikes, a snout for a peak"),
         "helm_space": (space, "Space explorer", "gold flip-up visor, ear pods, star antenna"),
         "helm_cat": (cat, "Space cat", "ears, whiskers, paw pods, a curly tail antenna")}


def picture(kind, view, ox, oy, uid):
    s = Sheet(view)
    s.clip = None
    if kind in ("helm_space", "helm_cat"):
        KINDS[kind][0](s)
    else:
        KINDS[kind][0](s)
    if not s.clip:
        return s.svg(ox, oy)
    pts, inner = s.clip
    d = "M" + "L".join("%.1f %.1f" % (ox + p[0] * S, oy - (p[1] - 0.86) * S) for p in pts) + "Z"
    front = [p for p in s.parts if p[0] > 0.0301]
    s.parts = [p for p in s.parts if p[0] <= 0.0301]
    low = s.svg(ox, oy)
    s.parts = front
    return ('%s<clipPath id="%s"><path d="%s"/></clipPath><path d="%s" fill="#3a3038"/><g clip-path="url(#%s)">%s</g><path d="%s" fill="none" stroke="%s" stroke-width="4"/>%s'
            % (low, uid, d, d, uid, inner.svg(ox, oy), d, INK, s.svg(ox, oy)))


def main():
    os.makedirs(os.path.join(HERE, "planes"), exist_ok=True)
    W, H = 4 * 980 + 560, 4 * 760 + 170
    out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" font-family="Arial, sans-serif"><rect width="100%%" height="100%%" fill="#f4f1ea"/>' % (W, H)]
    out.append('<text x="60" y="95" font-size="66" font-weight="bold" fill="#2a2024">Helmets: reference</text>')
    for j, name in enumerate(("Front", "Side", "Back", "3/4")):
        out.append('<text x="%d" y="100" font-size="44" text-anchor="middle" fill="#6a5a5e">%s</text>' % (560 + 490 + j * 980, name))
    for i, (kind, (_, name, note)) in enumerate(KINDS.items()):
        base = 170 + i * 760 + 700
        out.append('<rect x="30" y="%d" width="%d" height="740" rx="30" fill="#ffffff"/>' % (base - 690, W - 60))
        out.append('<text x="70" y="%d" font-size="58" font-weight="bold" fill="#2a2024">%s</text>' % (base - 380, name))
        words, line, y = note.split(), "", base - 320
        for w in words + [None]:
            if w is None or len(line) + len(w) > 20:
                out.append('<text x="70" y="%d" font-size="38" fill="#6a5a5e">%s</text>' % (y, line.strip()))
                line, y = "", y + 48
            line += (w or "") + " "
        for j, view in enumerate(VIEWS):
            out.append(picture(kind, view, 560 + 490 + j * 980, base, "c%d%d" % (i, j)))
            if view != "three":
                plane = picture(kind, view, 500, 700, "p")
                open(os.path.join(HERE, "planes", "%s-%s.svg" % (kind, view)), "w").write(
                    '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="800" viewBox="0 0 1000 800"><rect width="1000" height="800" fill="#ffffff"/>%s</svg>' % plane)
    out.append("</svg>")
    open(os.path.join(HERE, "sheet.svg"), "w").write("".join(out))


main()
