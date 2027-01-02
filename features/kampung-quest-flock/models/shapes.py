"""Shape helpers for the flock (PLAY-049): lofts, feathers, tubes and balls with a colour and bone weights per corner.
Axes are the game's: x = the bird's left, y = up, z = forward; a bird is 1 high, its feet on y = 0."""
import numpy as np

BONES = ("body neck neck2 head jaw wingL tipL wingR tipR tail thighL shinL footL thighR shinR footR").split()


def srgb(h):
    """'#rrggbb' as three shares of 1 (sRGB)."""
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255.0


def mix(a, b, t):
    t = np.clip(t, 0, 1)
    return a * (1 - t) + b * t


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def curve(points, n):
    """n points along a smooth curve through the given ones (Catmull-Rom; ends included)."""
    p = np.asarray(points, float)
    if p.ndim == 1:
        p = p[:, None]
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for u in np.linspace(0, len(p) - 1, n):
        i = min(int(u), len(p) - 2)
        t = u - i
        a, b, c, d = q[i : i + 4]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.array(out)


class Bird:
    """Collects parts: corners, colours (sRGB), bone weights and triangles."""

    def __init__(self):
        self.v, self.c, self.w, self.f, self.part = [], [], [], [], []
        self.n = 0
        self.parts = {}

    def add(self, name, v, c, w, f):
        """One closed part; `w` = a bone name or a function of the corners giving {bone: shares}."""
        v = np.asarray(v, float)
        c = np.broadcast_to(np.asarray(c, float), v.shape).copy()
        W = np.zeros((len(v), len(BONES)))
        for bone, share in (w(v) if callable(w) else {w: 1.0}).items():
            W[:, BONES.index(bone)] = share
        self.v.append(v)
        self.c.append(c)
        self.w.append(W / W.sum(1, keepdims=True))
        self.f.append(np.asarray(f) + self.n)
        self.part.append(np.full(len(v), self.parts.setdefault(name, len(self.parts))))
        self.n += len(v)

    def rings(self, name, rings, color, weight):
        """A closed surface through rings of equal size, its two ends closed to a point."""
        rings = np.asarray(rings, float)
        m, k = rings.shape[:2]
        v = np.vstack([rings.reshape(-1, 3), rings[0].mean(0), rings[-1].mean(0)])
        f = []
        for i in range(m - 1):
            for j in range(k):
                a, b = i * k + j, i * k + (j + 1) % k
                f += [[a, b, b + k], [a, b + k, a + k]]
        for j in range(k):
            f += [[m * k, (j + 1) % k, j], [m * k + 1, (m - 1) * k + j, (m - 1) * k + (j + 1) % k]]
        f = np.array(f)
        a, b, c = (v[f[:, i]] for i in range(3))
        if np.einsum("ij,ij->i", a - v.mean(0), np.cross(b - a, c - a)).sum() < 0:
            f = f[:, ::-1]
        self.add(name, v, color(v) if callable(color) else color, weight, f)

    def ball(self, name, at, r, color, weight, seg=12, rows=8, turn=None, cut=None):
        """An ellipsoid; `turn` = 3 x 3 rotation; `cut` = (from, to) share of the height kept (a lid)."""
        lo, hi = cut or (0.0, 1.0)
        out = []
        for a in np.linspace(lo, hi, rows) * np.pi:
            a = np.clip(a, 0.06, np.pi - 0.06)
            t = np.arange(seg) / seg * 2 * np.pi
            p = np.stack([np.sin(a) * np.cos(t), np.full(seg, np.cos(a)), np.sin(a) * np.sin(t)], 1) * r
            out.append((p @ turn.T if turn is not None else p) + at)
        self.rings(name, out, color, weight)

    def tube(self, name, path, radii, color, weight, n=7, seg=8, flat=(1, 1), side=(1, 0, 0)):
        """A tube along a smooth path; `flat` = (across, other way) stretch; `side` = the direction of "across"."""
        p = curve(path, n)
        r = curve(radii, n)[:, 0]
        out = []
        for i in range(n):
            d = p[min(i + 1, n - 1)] - p[max(i - 1, 0)]
            d /= np.linalg.norm(d)
            s = np.asarray(side, float) - np.dot(side, d) * d
            s /= np.linalg.norm(s)
            u = np.cross(d, s)
            t = np.arange(seg) / seg * 2 * np.pi
            ring = lambda k, o: p[i] + d * o + r[i] * k * (np.cos(t)[:, None] * s * flat[0] + np.sin(t)[:, None] * u * flat[1])
            out.append(ring(1, 0))
        if r[-1] > 0.006:  # a round end
            out += [ring(0.78, r[-1] * 0.6), ring(0.36, r[-1] * 0.95)]
        self.rings(name, out, color, weight)

    def feather(self, name, path, width, color, weight, normal=(0, 0, 1), n=7, thick=0.012, blunt=0.45):
        """A flat feather along a path: narrow root, broad middle, rounded tip. `normal` = the way it faces.
        color = list of (share of the length, colour)."""
        fine = curve(path, 61)
        u = np.linspace(0, 1, n) if n < 5 else np.concatenate([np.linspace(0, 0.78, n - 2), [0.92, 1]])
        p = fine[np.round(u * 60).astype(int)]
        prof = np.interp(u, [0, 0.18, 0.55, 0.78, 0.92, 1], [0.5, 0.78, 1, 0.9, 0.62, 0.12 + 0.2 * blunt])
        out, along = [], []
        for i in range(n):
            d = p[min(i + 1, n - 1)] - p[max(i - 1, 0)]
            d /= np.linalg.norm(d)
            m = np.asarray(normal, float) - np.dot(normal, d) * d
            m /= np.linalg.norm(m)
            s = np.cross(d, m)
            w, t = width * prof[i] / 2, thick * (1 - 0.55 * u[i]) / 2
            out.append(p[i] + np.array([s * w - m * t * 0.3, m * t * 1.25, -s * w - m * t * 0.3, -m * t]))
            along += [u[i]] * 4
        along = np.array(along + [0, 1])
        stops = [s for s, _ in color]
        cols = np.array([c for _, c in color])
        shade = np.stack([np.interp(along, stops, cols[:, k]) for k in range(3)], 1)
        quill = np.ones(len(along))
        at = np.arange(len(along)) % 4
        quill[(at == 0) | (at == 2)] = 0.93
        quill[at == 1] = 1.05
        quill[-2:] = 1
        self.rings(name, out, lambda v: np.clip(shade * quill[:, None], 0, 1), weight)

    def done(self):
        return [np.concatenate(x) for x in (self.v, self.c, self.w, self.f, self.part)]


def petal(B, body, name, a0, root, tip, half, color, weight, puff=0.011, rows=5, cols=5):
    """A feather lying on the body: its edge sinks into the skin, its middle stands off it, its tip is pointed."""
    v, c, f = [], [], []
    for i, u in enumerate(np.linspace(0, 1, rows)):
        wide = half * (1 - u**3.2) ** 0.8 * (0.8 + 0.2 * np.sin(u * np.pi))
        for s in np.linspace(-1, 1, cols):
            out = -0.003 + puff * (1 - s * s) * min(1, u * 2.2) * (1 - 0.35 * u) + (0.004 * u if abs(s) < 1 else 0.002 * u)
            v.append(body.point(a0 + s * wide, root + (tip - root) * u, out))
            c.append(color(u, s))
    for i in range(rows - 1):
        for j in range(cols - 1):
            a = i * cols + j
            f += [[a, a + cols, a + cols + 1], [a, a + cols + 1, a + 1]]
    v, f = np.array(v), np.array(f)
    k = f[len(f) // 2]
    if np.dot(np.cross(v[k[1]] - v[k[0]], v[k[2]] - v[k[0]]), body.normal(a0, (root + tip) / 2)) < 0:
        f = f[:, ::-1]
    B.add(name, v, np.clip(c, 0, 1), weight, f)


class Body:
    """The trunk: slices at heights h with half width w, front zf and back zb, read off the sheet."""

    def __init__(self, rows, power=2.2):
        r = np.array(sorted(rows))
        self.h, self.w, self.zf, self.zb = r.T
        self.power = power

    def at(self, h):
        from scipy.interpolate import PchipInterpolator as P

        if not hasattr(self, "_f"):
            self._f = [P(self.h, k) for k in (self.w, self.zf, self.zb)]
        return [float(f(np.clip(h, self.h[0], self.h[-1]))) for f in self._f]

    def point(self, a, h, out=0.0):
        """The surface at angle a (0 = front, + = the bird's left) and height h, pushed out a little."""
        w, zf, zb = self.at(h)
        e = 2 / self.power
        s, c = np.sin(a), np.cos(a)
        x = np.sign(s) * abs(s) ** e * (w + out)
        z = (zf + zb) / 2 + np.sign(c) * abs(c) ** e * ((zf - zb) / 2 + out)
        return np.array([x, h, z])

    def normal(self, a, h):
        d = 1e-3
        n = np.cross(self.point(a + d, h) - self.point(a - d, h), self.point(a, h + d) - self.point(a, h - d))
        n = n / np.linalg.norm(n)
        mid = self.at(h)
        return n if np.dot(n, self.point(a, h) - [0, h, (mid[1] + mid[2]) / 2]) > 0 else -n

    def rings(self, n, seg):
        hs = np.linspace(0, 1, n)
        hs = self.h[0] + (self.h[-1] - self.h[0]) * (0.5 - 0.5 * np.cos(hs * np.pi)) * 0.35 + (self.h[-1] - self.h[0]) * hs * 0.65
        t = np.arange(seg) / seg * 2 * np.pi
        return [[self.point(a, h) for a in t] for h in hs]


def chain(rows):
    """Weights up a neck: rows = [(bone, height it takes over from, how soft)]."""

    def weight(v):
        left = np.ones(len(v))
        out = {}
        for bone, h, soft in reversed(rows[1:]):
            s = smooth(h - soft, h + soft, v[:, 1])
            out[bone] = left * s
            left = left * (1 - s)
        out[rows[0][0]] = left
        return out

    return weight


def turn(ax=0.0, ay=0.0, az=0.0):
    cx, sx, cy, sy, cz, sz = (f(a) for a in (ax, ay, az) for f in (np.cos, np.sin))
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z


def wing(B, side, name, arm, arm_r, arm_col, feathers, hinge, z):
    """One wing in T-pose. Points are (x, h) as drawn on the front view, x > 0; feathers = (root, tip, width, stops, layer)."""
    L = "L" if side > 0 else "R"

    def w(v):
        s = smooth(hinge - 0.07, hinge + 0.07, abs(v[:, 0]))
        return {"wing" + L: 1 - s, "tip" + L: s}

    p3 = lambda p, dz=0.0: np.array([side * p[0], p[1], z + dz])
    B.tube(name + "_arm", [p3(p) for p in arm], arm_r, arm_col, w, n=8, seg=8, flat=(1.25, 0.8), side=(0, 1, 0))
    for i, (root, tip, width, stops, layer) in enumerate(feathers):
        root, tip = np.array(root), np.array(tip)
        d = tip - root
        bend = np.array([-d[1], d[0]]) * 0.06
        mid = (root + tip) / 2 - bend
        for face in ((1, -1) if layer else (1,)):  # coverts lie on both faces of the wing
            dz = face * 0.011 * layer + 0.0035 * ((i % 3) - 1)
            path = [p3(root, dz), p3(mid, dz + face * 0.004 * layer), p3(tip, dz * 0.4)]
            B.feather(name, path, width, stops, w, normal=(0, 0, face), thick=0.014, n=6 if layer == 0 else 5)
