"""Dani v2: traced from the aligned reference planes in kq-cast-remodel/scene.blend.

Runs on Blender Worker. Keeps REFERENCE_IMAGES / REFERENCE_PREVIEW / GUIDES and the
camera, rebuilds Dani into collection DANI, renders front / side / back (model alone,
model over its PRE_ plane, 50% overlay, silhouette difference) and saves scene.blend.

Method: read the crop pixels (ref/views/dani_*.png) through the PRE_ plane transforms,
so pixel -> world mapping is exactly the approved alignment. Per height slice the body
is a superellipse whose width comes from the front silhouette and whose depth comes
from the side silhouette (a smoothed visual hull). Arms are tubes traced column by
column from the front view. The hull is voxelised, remeshed and smoothed. Face parts
are placed from measured pixel positions of the front crop.
"""
import bpy, bmesh, os, json, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

PASS = "p11"
OUT = os.environ.get("BW_OUT", ".")
STEP = 0.005
KEEP = {"REFERENCE_IMAGES", "REFERENCE_PREVIEW", "GUIDES"}

# ---------------------------------------------------------------- clean scene
def clean():
    for o in list(bpy.data.objects):
        if o.name == "cam" or any(c.name in KEEP for c in o.users_collection):
            continue
        bpy.data.objects.remove(o, do_unlink=True)
    for c in list(bpy.data.collections):
        if c.name not in KEEP:
            bpy.data.collections.remove(c)
    for blk in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.lights):
        for d in list(blk):
            if d.users == 0:
                blk.remove(d)
    col = bpy.data.collections.new("DANI")
    bpy.context.scene.collection.children.link(col)
    return col

# ---------------------------------------------------------------- reference reading
def load_view(v):
    img = bpy.data.images.load(f"//ref/views/dani_{v}.png", check_existing=True)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3]
    return a

def silhouette(a):
    mx, mn = a.max(2), a.min(2)
    s = (mx - mn) / np.maximum(mx, 1e-3)
    fg = (s > 0.16) | (mx < 0.45)
    # fill holes: background = what is reachable from the border through non-fg
    bg = ~fg
    reach = np.zeros_like(bg)
    reach[0, :] = bg[0, :]; reach[-1, :] = bg[-1, :]; reach[:, 0] = bg[:, 0]; reach[:, -1] = bg[:, -1]
    while True:
        n = reach.copy()
        n[1:] |= reach[:-1]; n[:-1] |= reach[1:]; n[:, 1:] |= reach[:, :-1]; n[:, :-1] |= reach[:, 1:]
        n &= bg
        if (n == reach).all():
            break
        reach = n
    return ~reach

def plane_map(name, a):
    """World <-> pixel mapping taken from the PRE_ plane's actual bounds."""
    o = bpy.data.objects[name]
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    h, w = a.shape[:2]
    zt, zb = max(zs), min(zs)
    if name == "PRE_front":
        lo, hi, flip = min(xs), max(xs), False
    elif name == "PRE_back":
        lo, hi, flip = min(xs), max(xs), True
    else:
        lo, hi, flip = min(ys), max(ys), False
    def col(u):
        t = (u - lo) / (hi - lo)
        if flip:
            t = 1 - t
        return t * w - 0.5
    def row(z):
        return (zt - z) / (zt - zb) * h - 0.5
    def u_of(c):
        t = (c + 0.5) / w
        if flip:
            t = 1 - t
        return lo + t * (hi - lo)
    def z_of(r):
        return zt - (r + 0.5) / h * (zt - zb)
    return col, row, u_of, z_of

def sample(arr, c, r):
    c = np.rint(c).astype(int); r = np.rint(r).astype(int)
    h, w = arr.shape[:2]
    ok = (c >= 0) & (c < w) & (r >= 0) & (r < h)
    out = np.zeros(c.shape + arr.shape[2:], arr.dtype)
    out[ok] = arr[r[ok], c[ok]]
    return out, ok

def runs(b):
    """Index runs of True in a 1-D bool array -> list of (start, end) inclusive."""
    d = np.diff(np.concatenate([[0], b.astype(np.int8), [0]]))
    s = np.where(d == 1)[0]; e = np.where(d == -1)[0] - 1
    return list(zip(s, e))

def whittaker(v, w, lam):
    """Penalised smoothing (3rd differences). Weight 0 rows are bridged smoothly, and the
    ends need no neighbours (a moving average widened the last slices: flat crown)."""
    n = len(v); D = np.diff(np.eye(n), 3, axis=0)
    return np.linalg.solve(np.diag(w) + D.T @ (np.broadcast_to(lam, n - 3)[:, None] * D), w * np.nan_to_num(v))

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

Z_TOP = 1.381       # crown, where the squared half width of the front crop reaches zero
Z_JOIN = 0.818      # head loft starts here, inside the neck
X_WRIST = 0.345     # hand starts here (front crop: hand is 0.129 m long)

# ---------------------------------------------------------------- traced hull
def trace():
    A = {v: load_view(v) for v in ("front", "side", "back")}
    M = {v: silhouette(A[v]) for v in A}
    fmap = plane_map("PRE_front", A["front"]); smap = plane_map("PRE_side", A["side"])
    fcol, frow, fx_of, _ = fmap; scol, srow, sy_of, _ = smap
    MF, MS = M["front"], M["side"]

    zs = np.arange(-0.004, 1.395, STEP)
    xs = np.arange(-0.48, 0.0001, STEP)          # left half (world -x), mirrored later
    ys = np.arange(-0.36, 0.32, STEP)
    ccol = fcol(0.0)
    X, Y = np.meshgrid(xs, ys, indexing="ij")

    # per-slice silhouettes
    info = []
    for z in zs:
        r = int(round(frow(z))); rs = int(round(srow(z)))
        frun = runs(MF[r, : int(ccol) + 1]) if 0 <= r < MF.shape[0] else []
        srun = runs(MS[rs]) if 0 <= rs < MS.shape[0] else []
        # main side interval: most overlap with the torso band
        best, bo = None, 0
        for s, e in srun:
            ov = min(e, 115) - max(s, 50)
            if ov > bo:
                best, bo = (s, e), ov
        info.append((z, [(fx_of(s), fx_of(e)) for s, e in frun],
                     None if best is None else (sy_of(best[0]), sy_of(best[1]))))

    def halfw(i):
        f = info[i][1]
        return -min(a for a, b in f) if f else 0.0
    hw = np.array([halfw(i) for i in range(len(zs))])
    # neck = narrowest slice between 0.75 and 1.0
    nk = np.where((zs > 0.75) & (zs < 1.0))[0]
    z_neck = zs[nk[np.argmin(hw[nk])]]
    # skull fit (hw^2 quadratic in z) away from the ears, used to clip ears out of the head
    sel = ((zs > 1.11) & (zs < 1.36)) | ((zs > z_neck + 0.03) & (zs < 0.925))
    cfit = np.polyfit(zs[sel], hw[sel] ** 2, 2)
    skull = np.sqrt(np.maximum(np.polyval(cfit, zs), 1e-6))
    # crotch: highest slice below 0.55 whose centre column is empty
    cr = [i for i, z in enumerate(zs) if z < 0.55 and not MF[int(round(frow(z))), int(round(ccol))]]
    z_crotch = zs[max(cr, key=lambda i: zs[i])] if cr else 0.3
    leg_rows = [i for i in range(len(zs)) if z_crotch - 0.15 < zs[i] < z_crotch - 0.01 and len(info[i][1]) >= 1]
    inner = [max(b for a, b in info[i][1]) for i in leg_rows if max(b for a, b in info[i][1]) < -0.01]
    leg_inner = float(np.median(inner)) if inner else -0.02
    # arm band: slices between crotch and neck where the left edge flies out
    band = [i for i in range(len(zs)) if z_crotch < zs[i] < z_neck and hw[i] > 0.2]
    below = [i for i in range(len(zs)) if zs[i] < min(zs[j] for j in band)] if band else []
    torso_edge = hw[max(below)] if below else 0.13
    # side front-edge smoothing for the head (drops nose and lips, which are added as parts)
    y0 = np.array([i[2][0] if i[2] else np.nan for i in info]); y1 = np.array([i[2][1] if i[2] else np.nan for i in info])
    # the near hand crosses the back in the side crop (z 0.69-0.79) and was traced as a ridge
    hid = (zs > 0.688) & (zs < 0.795); y1[hid] = np.interp(zs[hid], zs[~hid], y1[~hid])
    # head profile for the loft: squared radii are near linear at the crown, so smooth those;
    # ear rows (front) are bridged, nose / lip rows (side) only pull lightly
    hz = np.arange(Z_JOIN - 0.02, Z_TOP + 1e-6, 0.0025)
    ear = (zs > 0.925) & (zs < 1.085)
    med = np.array([np.nanmedian(y0[max(0, i - 9): i + 10]) if zs[i] > z_neck else y0[i] for i in range(len(zs))])
    face = (zs > 0.935) & (zs < 1.04)
    yf = np.where(face, med, y0)
    fin = np.isfinite(yf) & np.isfinite(y1) & (hw > 0)
    g = lambda v: np.interp(hz, zs[fin], v[fin])
    top = hz > zs[fin].max()
    wt = np.where(top, 0, 1.0); wt[-1] = 1e4
    wx = wt * (1 - np.interp(hz, zs, ear.astype(float)) > 0.5); wy = wt * np.where(np.interp(hz, zs, face.astype(float)) > 0, 0.3, 1)
    a2 = g(hw) ** 2; r2 = (g(y1 - yf) / 2) ** 2; a2[-1] = r2[-1] = 0
    wc = wy.copy(); wc[-1] = 0
    # stiff over the skull (no bands in glancing light), loose at the jaw and neck
    ramp = smoothstep(0.90, 1.00, hz[1:-2]); lx = 10 ** (3.3 + 3.0 * ramp); ly = 10 ** (3.3 + 2.2 * ramp)
    hprof = dict(z=hz, a=np.sqrt(np.maximum(whittaker(a2, wx, lx), 0)), b=np.sqrt(np.maximum(whittaker(r2, wy, ly), 0)),
                c=whittaker(g((y1 + yf) / 2), wc, ly * 10))
    y0s = y0.copy()
    for i in range(len(zs)):
        if zs[i] > z_neck:
            w = y0[max(0, i - 9): i + 10]
            y0s[i] = np.nanmedian(w)

    def zsmooth(v, n=2):
        out = v.copy()
        for i in range(len(v)):
            w = v[max(0, i - n): i + n + 1]
            out[i] = np.nanmean(w)
        return out
    y0s = zsmooth(y0s); y1 = zsmooth(y1)
    hd_ = zs > z_neck                     # stronger smoothing on the head (no terraces)
    y0s[hd_] = zsmooth(y0s, 4)[hd_]; y1[hd_] = zsmooth(y1, 4)[hd_]
    occ = np.zeros((len(xs), len(ys), len(zs)), bool)
    for k, (z, fr, sr) in enumerate(info):
        if sr is None or not fr or z > Z_JOIN + 0.02:      # the head is lofted, not voxels
            continue
        ya, yb = y0s[k], y1[k]
        yc, ry = (ya + yb) / 2, (yb - ya) / 2
        sl = np.zeros_like(X, bool)
        head = z > z_neck
        for a, b in fr:
            touches = b > -STEP * 1.5
            # p7: a detached run beside the torso (under the arm, hand) is arm, not torso; as a
            # slice ellipse it took the torso depth and hung fins under the forearm and elbow
            if not touches and z_crotch + 0.05 < z < z_neck and a < -torso_edge - 0.02:
                continue
            if k in band and touches:
                a = -torso_edge
            if z < z_crotch:
                # legs: keep the traced inner edge (shorts legs nearly touch); only the
                # feet, where the floor shadow joins them, use the median inner edge
                b = min(b, leg_inner if z < 0.08 else -0.006)
                touches = False
            if touches:
                xc, rx = 0.0, -a
            else:
                xc, rx = (a + b) / 2, (b - a) / 2
            if head and 0.90 < z < 1.13:      # ear band only: clip the ears out
                rx = min(rx, skull[k] + 0.003)
            rx += 0.002                           # offsets the smoothing shrink
            if rx <= 0:
                continue
            p = 2.0 if head else 2.4
            sl |= (np.abs((X - xc) / rx) ** p + np.abs((Y - yc) / ry) ** p) <= 1.0
        occ[:, :, k] = sl
    # arms: per x column of the front view, the vertical extent inside the band
    if band:
        zlo, zhi = min(zs[i] for i in band) - 0.06, max(zs[i] for i in band) + 0.03
        ks = np.where((zs > zlo) & (zs < zhi))[0]
        ya = np.nanmean([(y0[i] + y1[i]) / 2 for i in band])
        # p7: column extents are pixel-noisy; median + mean filter them along x so the arm
        # is one smooth tapered tube, and flatten the hand with a ramp instead of a step
        ext = np.full((len(xs), 2), np.nan)
        for ix, x in enumerate(xs):
            if x > -torso_edge + 0.03:
                continue
            c = int(round(fcol(x)))
            colv = [k for k in ks if MF[int(round(frow(zs[k]))), c]]
            if colv:
                ext[ix] = zs[min(colv)], zs[max(colv)]
        for j in range(2):
            v = ext[:, j].copy()
            for ix in range(len(xs)):
                w = ext[max(0, ix - 4): ix + 5, j]
                if not np.isnan(ext[ix, j]):
                    v[ix] = np.nanmedian(w)
            ext[:, j] = zsmooth(v, 3)
        w0 = int(np.argmin(np.abs(xs + X_WRIST + 0.005)))
        ext[:w0] = ext[w0]                    # past the wrist the arm only runs on, the hand replaces it
        Yc, Zc = np.meshgrid(ys, zs, indexing="ij")
        for ix, x in enumerate(xs):
            if np.isnan(ext[ix, 0]):
                continue
            za, zb = ext[ix]
            zc, r = (za + zb) / 2, (zb - za) / 2
            ry = r * 0.95
            occ[ix] |= (((Zc - zc) / max(r, 1e-3)) ** 2 + ((Yc - ya) / max(ry, 1e-3)) ** 2) <= 1.0
    # hand: the hull keeps the palm; fingers are separate parts from x_knuckle out to the tip
    x_tip = min(a for i in band for a, b in info[i][1]) if band else -0.43
    x_knk = x_tip + 0.045
    hc = int(round(fcol(x_knk + 0.01)))
    hz = [zs[k] for k in ks if MF[int(round(frow(zs[k]))), hc]] if band else [0.75]
    hand = dict(x_tip=float(x_tip), x_knk=float(x_knk), z=float((min(hz) + max(hz)) / 2), r=float((max(hz) - min(hz)) / 2))
    occ[xs < -X_WRIST - 0.05] = False
    # foot (for toes): left foot interval at z = 0.02 and front of foot from the side view
    kf = int(np.argmin(np.abs(zs - 0.02)))
    fa, fb = min(info[kf][1], key=lambda t: t[0])
    fb = min(fb, leg_inner)
    foot = dict(xa=float(fa), xb=float(fb), y=float(info[kf][2][0]) if info[kf][2] else -0.1)
    full = np.concatenate([occ, occ[-2::-1]], axis=0)
    fx = np.concatenate([xs, -xs[-2::-1]])
    meta = dict(z_neck=float(z_neck), z_crotch=float(z_crotch), torso_edge=float(torso_edge),
                leg_inner=leg_inner, arm_y=float(ya) if band else 0.0, hand=hand, foot=foot)
    meta["head"] = hprof
    return full, fx, ys, zs, meta, A, M

def voxel_mesh(occ, xs, ys, zs, name):
    o = np.pad(occ, 1)
    nx, ny, nz = o.shape
    gx = np.concatenate([[xs[0] - STEP], xs, [xs[-1] + STEP]]) - STEP / 2
    gy = np.concatenate([[ys[0] - STEP], ys, [ys[-1] + STEP]]) - STEP / 2
    gz = np.concatenate([[zs[0] - STEP], zs, [zs[-1] + STEP]]) - STEP / 2
    NY, NZ = ny + 1, nz + 1
    vid = lambda i, j, k: (i * NY + j) * NZ + k
    faces = []
    d = o[1:] ^ o[:-1]; i, j, k = np.nonzero(d); i = i + 1
    faces.append(np.stack([vid(i, j, k), vid(i, j + 1, k), vid(i, j + 1, k + 1), vid(i, j, k + 1)], 1))
    d = o[:, 1:] ^ o[:, :-1]; i, j, k = np.nonzero(d); j = j + 1
    faces.append(np.stack([vid(i, j, k), vid(i + 1, j, k), vid(i + 1, j, k + 1), vid(i, j, k + 1)], 1))
    d = o[:, :, 1:] ^ o[:, :, :-1]; i, j, k = np.nonzero(d); k = k + 1
    faces.append(np.stack([vid(i, j, k), vid(i + 1, j, k), vid(i + 1, j + 1, k), vid(i, j + 1, k)], 1))
    F = np.concatenate(faces)
    used, inv = np.unique(F, return_inverse=True)
    F = inv.reshape(-1, 4)
    ii = used // (NY * NZ); jj = (used // NZ) % NY; kk = used % NZ
    ext = lambda g, n: np.concatenate([g, [g[-1] + STEP]])
    V = np.stack([ext(gx, nx)[ii], ext(gy, ny)[jj], ext(gz, nz)[kk]], 1)
    me = bpy.data.meshes.new(name)
    me.from_pydata(V.tolist(), [], F.tolist())
    return me

# ---------------------------------------------------------------- materials
def mat(name, rgb, rough=0.5, sss=0.0, emit=0.0, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    c = [((v / 255) ** 2.2) for v in rgb] + [1]
    b.inputs["Base Color"].default_value = c
    b.inputs["Roughness"].default_value = rough
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.03, 0.012, 0.006)
    if emit:
        b.inputs["Emission Color"].default_value = c
        b.inputs["Emission Strength"].default_value = emit
    b.inputs["Specular IOR Level"].default_value = spec
    return m

PAL = {"skin": (242, 170, 124), "yellow": (250, 216, 80), "navy": (46, 81, 121),
       "brown": (126, 92, 66), "dark": (20, 12, 10), "white": (245, 245, 240)}

def obj(name, me, col, m=None):
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    if m:
        o.data.materials.append(m)
    return o

def apply_mods(o):
    bpy.context.view_layer.objects.active = o
    for md in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)

def ellipsoid(name, col, c, r, m, rot=(0, 0, 0), seg=32):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = obj(name, me, col, m); o.location = c; o.scale = r; o.rotation_euler = rot
    for p in me.polygons:
        p.use_smooth = True
    return o

def tube(name, col, pts, rad, m):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*q[:3], 1)
        if len(q) > 3:
            p.radius = q[3]
    cu.bevel_depth = rad; cu.bevel_resolution = 4; cu.use_fill_caps = True
    sp.use_smooth = True
    o = bpy.data.objects.new(name, cu); col.objects.link(o); o.data.materials.append(m)
    return o

# ---------------------------------------------------------------- digits
def add_blob(bm, c, r, rz=0.0):
    """Merge an ellipsoid into the body bmesh; the remesh below unions and blends it."""
    t = bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1)
    M = Matrix.Translation(Vector(c)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Diagonal((*r, 1))
    bmesh.ops.transform(bm, matrix=M, verts=t["verts"])

def add_toes(body, meta):
    """Toes join the smoothed body and are blended by the fine remesh that follows."""
    bvh = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
    bm = bmesh.new(); bm.from_mesh(body.data)
    ft = meta["foot"]; w = ft["xb"] - ft["xa"]; sp = w * 0.84 / 5
    for s in (-1, 1):
        for i in range(5):
            u = (i + 0.5) / 5
            x = ft["xb"] - 0.06 * w - u * w * 0.84           # big toe on the inside
            x = x if s < 0 else -x
            r = sp * (0.62 if i == 0 else 0.54 - 0.03 * i)
            zt = r * 1.05
            hit = bvh.ray_cast(Vector((x, -1, zt)), Vector((0, 1, 0)))
            yf = hit[0].y if hit[0] else ft["y"]
            add_blob(bm, (x, yf + r * 0.9, zt), (r, r * 1.5, r * 0.95))
    bm.to_mesh(body.data); bm.free()

def add_head(body, head):
    """Smooth lofted head (elliptic rings, closed to a pole at the crown)."""
    bm = bmesh.new(); bm.from_mesh(body.data); N = 128
    z = Z_TOP - (Z_TOP - Z_JOIN) * np.linspace(1, 0, 150) ** 2          # rings crowd at the crown
    c = np.interp(z, head["z"], head["c"])
    a, b = (np.sqrt(np.interp(z, head["z"], head[k] ** 2)) for k in "ab")
    a[0] *= 0.85; b[0] *= 0.85
    th = np.linspace(0, 2 * math.pi, N, endpoint=False); rings = []
    for k in range(len(z) - 1):
        rings.append([bm.verts.new((a[k] * math.cos(t), c[k] + b[k] * math.sin(t), z[k])) for t in th])
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(N):
            bm.faces.new((r0[i], r0[(i + 1) % N], r1[(i + 1) % N], r1[i]))
    bm.faces.new(rings[0][::-1]); pole = bm.verts.new((0, c[-1], Z_TOP))
    for i in range(N):
        bm.faces.new((rings[-1][i], rings[-1][(i + 1) % N], pole))
    bm.to_mesh(body.data); bm.free()

def hand_mesh():
    """Right-reading left hand as a subdivided cage. Local axes: u out along the arm, v across
    (thumb side negative = front), w up; origin at the wrist centre. The wrist ring stays open."""
    bm = bmesh.new()
    V = lambda u, v, w: bm.verts.new((u, v, w))
    pitch = 0.0158; cols = [(-2 + i) * pitch for i in range(5)]
    # palm rings: (u, width scale, half thickness, centre height)
    P = [(0.000, 0.66, 0.0215, 0.0), (0.014, 0.70, 0.0205, -0.001), (0.030, 0.90, 0.0180, -0.004),
         (0.050, 1.00, 0.0150, -0.007), (0.066, 1.00, 0.0110, -0.009)]
    rings = []
    for u, sc, h, w0 in P:
        k = [0.55, 0.95, 1.0, 0.95, 0.55]
        rings.append(([V(u, c * sc, w0 + h * q) for c, q in zip(cols, k)], [V(u, c * sc, w0 - h * q) for c, q in zip(cols, k)]))
    side = None
    for n, ((t0, b0), (t1, b1)) in enumerate(zip(rings, rings[1:])):
        for i in range(4):
            bm.faces.new((t0[i], t0[i + 1], t1[i + 1], t1[i])); bm.faces.new((b0[i], b1[i], b1[i + 1], b0[i + 1]))
        bm.faces.new((t0[4], b0[4], b1[4], t1[4]))
        if n == 1:
            side = (t0[0], t1[0], b1[0], b0[0])                 # thumb grows from here
        else:
            bm.faces.new((t0[0], t1[0], b1[0], b0[0]))
    def limb(base, c0, d, up, prof):
        """Extrude a quad (verts ordered +side+up, ... ) along d; prof = (dist, half, half)."""
        d = Vector(d).normalized(); up = Vector(up); sd = d.cross(up).normalized(); up = sd.cross(d).normalized()
        prev = base
        for t, hs, hu in prof:
            c = Vector(c0) + d * t
            ring = [bm.verts.new(c + sd * (a * hs) + up * (b * hu)) for a, b in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
            # match the ring order to the previous one (nearest rotation keeps quads untwisted)
            best = min((sum((ring[(i * q + o) % 4].co - prev[i].co).length for i in range(4)), q, o) for q in (1, -1) for o in range(4))
            ring = [ring[(i * best[1] + best[2]) % 4] for i in range(4)]
            for i in range(4):
                bm.faces.new((prev[i], prev[(i + 1) % 4], ring[(i + 1) % 4], ring[i]))
            prev = ring
        bm.faces.new(prev)
    t, b = rings[-1]; r = 0.0087
    for i, (ln, ang) in enumerate(((0.050, -0.10), (0.055, -0.03), (0.052, 0.04), (0.044, 0.12))):
        c0 = (P[-1][0], (cols[i] + cols[i + 1]) / 2, P[-1][3])
        prof = [(0.007, 0.0079, r), (ln * 0.45, 0.0082, r), (ln * 0.80, 0.0077, r * 0.92), (ln * 0.95, 0.0058, r * 0.68), (ln + 0.002, 0.0026, r * 0.30)]
        limb((t[i], t[i + 1], b[i + 1], b[i]), c0, (math.cos(ang), math.sin(ang), -0.10), (0, 0, 1), prof)
    c = sum((v.co for v in side), Vector()) / 4
    limb(side, c, (0.80, -0.62, -0.30), (0, 0, 1), [(0.012, 0.0100, 0.0100), (0.027, 0.0092, 0.0092), (0.038, 0.0084, 0.0082), (0.045, 0.0062, 0.0060), (0.049, 0.0028, 0.0027)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new("hand_cage"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("hand_cage", me); bpy.context.scene.collection.objects.link(o)
    sb = o.modifiers.new("sub", "SUBSURF"); sb.levels = 3
    apply_mods(o)
    out = o.data.copy(); bpy.data.objects.remove(o)
    return out

def add_hands(body):
    """Cut the arms at the wrist and sew on the hand mesh, after the last remesh. The hand's
    wrist rings take the arm's own cross-section, fading out over 25 mm, so there is no step."""
    hm = hand_mesh()
    bm = bmesh.new(); bm.from_mesh(body.data)
    specks = [v for c in loose_parts(bm) if len(c) < 200 for v in c]       # remesh crumbs
    bmesh.ops.delete(bm, geom=specks, context="VERTS")
    for s in (-1, 1):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(s * X_WRIST, 0, 0),
                                   plane_no=(s, 0, 0), clear_outer=True)
        arm = [e for e in bm.edges if e.is_boundary]
        pts = np.array([v.co[1:3] for v in {v for e in arm for v in e.verts}])
        cy, cz = (pts.min(0) + pts.max(0)) / 2
        an = np.arctan2(pts[:, 1] - cz, pts[:, 0] - cy); o = np.argsort(an)
        ra = np.hypot(pts[:, 0] - cy, pts[:, 1] - cz)[o]; an = an[o]
        old = set(bm.verts); bm.from_mesh(hm)      # freed slots are reused: never slice by index
        hv = [v for v in bm.verts if v not in old]; hs = set(hv)
        rim = [v for v in hv if v.is_boundary]
        ha = np.array([math.atan2(v.co.z, v.co.y) for v in rim]); o = np.argsort(ha)
        hr = np.array([math.hypot(v.co.z, v.co.y) for v in rim])[o]; ha = ha[o]
        for v in hv:
            u, y, z = v.co; t = math.atan2(z, y)
            f = 1 - float(smoothstep(0.0, 0.025, u))
            k = np.interp(t, an, ra, period=2 * math.pi) / np.interp(t, ha, hr, period=2 * math.pi)
            k = 1 + (k - 1) * f
            v.co = (s * (X_WRIST + 0.002 + u), cy + y * k, cz + z * k)
        if s < 0:
            bmesh.ops.reverse_faces(bm, faces=[f for f in bm.faces if f.verts[0] in hs])
        rime = [e for e in bm.edges if e.is_boundary and e.verts[0] in hs and e.verts[1] in hs]
        bmesh.ops.bridge_loops(bm, edges=arm + rime)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    print("HANDS boundary edges", sum(e.is_boundary for e in bm.edges), "nonmanifold", sum(not e.is_manifold for e in bm.edges))
    bm.to_mesh(body.data); bm.free()

def loose_parts(bm):
    bm.verts.ensure_lookup_table(); seen = set(); parts = []
    for v0 in bm.verts:
        if v0.index in seen:
            continue
        comp = [v0]; seen.add(v0.index); stack = [v0]
        while stack:
            v = stack.pop()
            for e in v.link_edges:
                w = e.other_vert(v)
                if w.index not in seen:
                    seen.add(w.index); comp.append(w); stack.append(w)
        parts.append(comp)
    return parts

# ---------------------------------------------------------------- build
def build(col):
    occ, xs, ys, zs, meta, A, M = trace()
    print("META", json.dumps({k: v for k, v in meta.items() if k != "head"}))
    me = voxel_mesh(occ, xs, ys, zs, "dani_body")
    body = obj("dani_body", me, col)
    rm = body.modifiers.new("remesh", "REMESH"); rm.mode = "VOXEL"; rm.voxel_size = 0.005
    apply_mods(body)
    # p7: drop tiny loose voxel islands (single pixels outside the ear clip band); the
    # volume-preserving Laplacian below stretched them into long hairline slivers
    bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
    parts = loose_parts(bm)
    small = [v for c in parts if len(c) < 2000 for v in c]
    print("ISLANDS", len(parts), "removed", sum(1 for c in parts if len(c) < 2000))
    bmesh.ops.delete(bm, geom=small, context="VERTS"); bm.to_mesh(body.data); bm.free()
    sm = body.modifiers.new("smooth", "CORRECTIVE_SMOOTH"); sm.iterations = 25; sm.smooth_type = "SIMPLE"
    sm.use_only_smooth = True; sm.factor = 0.6
    ls = body.modifiers.new("lap", "LAPLACIANSMOOTH"); ls.iterations = 12; ls.lambda_factor = 0.8
    ls.use_volume_preserve = True; ls.use_normalized = True
    apply_mods(body)
    # digits join the smoothed body, then one fine remesh + light smooth blends the
    # roots without melting the shallow gaps (the full smoothing above erased them)
    add_toes(body, meta); add_head(body, meta["head"])
    rm = body.modifiers.new("remesh2", "REMESH"); rm.mode = "VOXEL"; rm.voxel_size = 0.0035
    sm = body.modifiers.new("smooth2", "CORRECTIVE_SMOOTH"); sm.iterations = 4; sm.smooth_type = "SIMPLE"
    sm.use_only_smooth = True; sm.factor = 0.5
    apply_mods(body)
    add_hands(body)
    for p in body.data.polygons:
        p.use_smooth = True

    mats = {k: mat(k, v, 0.55 if k != "skin" else 0.45, 0.15 if k == "skin" else 0) for k, v in PAL.items()}
    mats["trim"] = mats["navy"]
    body.data.materials.append(mats["skin"])

    # classify faces by the reference colour behind them (front for y<0, back for y>0)
    fcol, frow, _, _ = plane_map("PRE_front", A["front"]); bcol, brow, _, _ = plane_map("PRE_back", A["back"])
    cl_names = ["skin", "yellow", "navy", "brown"]
    def pix_class(c):
        """0 skin, 1 yellow, 2 navy: hue tests that survive shading."""
        r, g, b = c[..., 0], c[..., 1], c[..., 2]
        k = np.where(b / np.maximum(r, 1e-3) < 0.47, 1, 0)
        return np.where((b > r) & (r < 0.5), 2, k)
    # hem heights from the front crop centre-left column (x = -0.07)
    colv = A["front"][:, int(round(fcol(-0.07)))]
    k = pix_class(colv); rr = colv[:, 0]; isbrown = (rr < 0.6) & (rr > 0.3) & (colv[:, 2] < 0.35)
    def longest(b):
        rs = runs(b); return max(rs, key=lambda t: t[1] - t[0])
    ys_ = longest((k == 1) & ~isbrown); bs_ = longest(isbrown)
    _, _, _, fz_of = plane_map("PRE_front", A["front"])
    z_shirt, z_hem = fz_of(ys_[1] + 0.5), fz_of(bs_[1] + 0.5)
    meta.update(z_shirt=float(z_shirt), z_hem=float(z_hem))
    print("HEMS", z_shirt, z_hem)
    bm = bmesh.new(); bm.from_mesh(body.data)
    for zc in (z_shirt, z_hem):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, zc), plane_no=(0, 0, 1))
    bm.to_mesh(body.data); bm.faces.ensure_lookup_table()
    C = np.array([f.calc_center_median()[:] for f in bm.faces])
    cf, okf = sample(A["front"], fcol(C[:, 0]), frow(C[:, 2]))
    cb, okb = sample(A["back"], bcol(C[:, 0]), brow(C[:, 2]))
    # singlet: a smooth signed field g (> 0 cloth, 0..TRIM navy) fitted to the traced trim points
    # (front / back: armhole and neck scoop, side: elliptic armhole); the mesh is cut along g = 0
    # and again TRIM away from that edge, so the outline is a curve, not a staircase of faces
    TRIM = 0.0075
    def field(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        k = smoothstep(-0.065, 0.02, y)                              # 0 front, 1 back
        t = np.clip((z - 0.675) / 0.135, -0.5, 1.1)
        xa = (1 - k) * (0.124 - 0.025 * t) + k * (0.115 - 0.028 * t)
        zn = (1 - k) * (0.765 + 0.045 * (x / 0.068) ** 2) + k * (0.795 + 0.015 * (x / 0.06) ** 2)
        rho = np.hypot((y + 0.020) / 0.068, (z - 0.748) / 0.080)
        a_, b_ = (rho - 1) * 0.07, xa - x
        arm = 0.5 * (a_ + b_ + np.sqrt((a_ - b_) ** 2 + 0.026 ** 2)) - 0.004    # rounded max: no notch
        g = np.minimum(np.minimum(arm, zn - z), np.where(z > 0.66, 0.150 - x, 1))
        return np.where(z > 0.832, np.minimum(g, -0.001), g)        # nothing above the neckline
    def cut_level(gv):
        bm.verts.index_update(); new = []
        for e in list(bm.edges):
            a, b = e.verts; ga, gb = gv[a.index], gv[b.index]
            if a.co.z < z_shirt - 0.01 or ga * gb >= 0 or min(abs(ga), abs(gb)) > 0.02:
                continue
            new.append(bmesh.utils.edge_split(e, a, ga / (ga - gb))[1])
        fs = {f for v in new for f in v.link_faces}
        ns = set(new)
        for f in fs:
            vs = [v for v in f.verts if v in ns]
            if len(vs) == 2:
                try:
                    bmesh.utils.face_split(f, vs[0], vs[1])
                except ValueError:
                    pass
        bm.verts.index_update()
        return new
    from mathutils.kdtree import KDTree
    rim = cut_level(field(np.array([v.co[:] for v in bm.verts])))
    pts = [v.co.copy() for v in rim] + [(e.verts[0].co + e.verts[1].co) / 2 for e in {e for v in rim for e in v.link_edges}
                                         if abs(field(np.array([((e.verts[0].co + e.verts[1].co) / 2)[:]]))[0]) < 2e-4]
    kd = KDTree(len(pts))
    for i, q in enumerate(pts):
        kd.insert(q, i)
    kd.balance()
    dist = lambda q: kd.find(q)[2]
    cut_level(np.array([dist(v.co) if v.co.z > z_shirt - 0.02 else 1.0 for v in bm.verts]) - TRIM)
    # slivers left by the cuts tear once the shells are pushed out
    bmesh.ops.dissolve_degenerate(bm, dist=0.0005, edges=bm.edges[:])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.verts.index_update(); bm.faces.index_update(); bm.faces.ensure_lookup_table()
    C = np.array([f.calc_center_median()[:] for f in bm.faces]); z = C[:, 2]
    G = field(C)
    cls = np.zeros(len(C), int)
    cls[(G > 0) & (z > z_shirt)] = 1
    for i in np.nonzero(cls == 1)[0]:
        if dist(Vector(C[i])) < TRIM:
            cls[i] = 2
    cls[(z <= z_shirt) & (z > z_hem)] = 3
    print("CHECK cloth faces above neckline 0.832:", int(((cls > 0) & (z > 0.832)).sum()))
    # clothing shells
    for gname, ks, mname in (("dani_singlet", (1, 2), "yellow"), ("dani_shorts", (3,), "brown")):
        sel = np.isin(cls, ks)
        b2 = bm.copy(); b2.faces.ensure_lookup_table()
        dele = [f for f in b2.faces if not sel[f.index]]
        trim_flags = [cls[f.index] == 2 for f in b2.faces]
        for f in b2.faces:
            f.material_index = 1 if trim_flags[f.index] else 0
        bmesh.ops.delete(b2, geom=dele, context="FACES")
        b2.normal_update()
        for v in b2.verts:
            v.co += v.normal * 0.004
        me2 = bpy.data.meshes.new(gname); b2.to_mesh(me2); b2.free()
        o2 = obj(gname, me2, col, mats[mname]); o2.data.materials.append(mats["navy"])
        so = o2.modifiers.new("thick", "SOLIDIFY"); so.thickness = 0.004; so.offset = -1
        for p in o2.data.polygons:
            p.use_smooth = True
    bm.free()

    # face parts, positioned from the front crop pixels (see reference.md)
    bvh = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
    def surf(x, z):
        hit = bvh.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))
        return hit[0].y if hit[0] else -0.2
    for s in (-1, 1):
        ex, ez = 0.105 * s, 1.090
        ey = surf(ex, ez)
        ellipsoid(f"eye_{s}", col, (ex, ey + 0.026, ez), (0.064, 0.042, 0.046), mats["white"])
        iris = mat(f"iris{s}", (88, 46, 26), 0.12); hl = mat(f"hl{s}", (255, 255, 255), 0.2, emit=2.0)
        def decal(name, dx, dz, rx, rz, lift, m):
            """Disc wrapped on the eyeball, so the gaze is the same from every angle."""
            vs = [(0, 0)]; fs = []; R_ = 10; S_ = 40
            for i in range(1, R_ + 1):
                vs += [(i / R_ * math.cos(2 * math.pi * j / S_), i / R_ * math.sin(2 * math.pi * j / S_)) for j in range(S_)]
            for j in range(S_):
                fs.append((0, 1 + j, 1 + (j + 1) % S_))
                for i in range(R_ - 1):
                    q = 1 + i * S_; fs.append((q + j, q + S_ + j, q + S_ + (j + 1) % S_, q + (j + 1) % S_))
            co = []
            for u, v in vs:
                X, Z = dx + u * rx, dz + v * rz
                q = max(0.0, 1 - (X / 0.064) ** 2 - (Z / 0.046) ** 2)
                co.append((ex + X, ey + 0.026 - (0.042 + lift) * math.sqrt(q) - lift * 0.5, ez + Z))
            me_ = bpy.data.meshes.new(name); me_.from_pydata(co, [], fs); me_.update()
            for p_ in me_.polygons:
                p_.use_smooth = True
            return obj(name, me_, col, m)
        decal(f"iris_{s}", 0.005 * s, -0.002, 0.034, 0.036, 0.0008, iris)
        decal(f"pupil_{s}", 0.005 * s, -0.002, 0.021, 0.023, 0.0016, mats["dark"])
        decal(f"hl_{s}", 0.005 * s + 0.010, 0.013, 0.008, 0.008, 0.0024, hl)          # same side: one light
        decal(f"hl2_{s}", 0.005 * s - 0.012, -0.018, 0.0035, 0.0035, 0.0024, hl)
        # lash line over the eye
        pts = []
        for t in np.linspace(-1, 1, 15):
            x = ex + t * 0.066; z = ez + 0.042 * math.sqrt(max(0, 1 - t * t)) + 0.002 + (0.006 * max(0, t * s) ** 2)
            pts.append((x, surf(x, z) - 0.002, z, 0.6 + 0.7 * (1 - abs(t)) + 0.3 * max(0, t * s)))
        tube(f"lash_{s}", col, pts, 0.0055, mats["dark"])
        # brow: measured from crop rows 49-65, cols 85-121 (mirrored)
        pts = []
        for t in np.linspace(-1, 1, 15):
            x = s * (0.130 + t * 0.063); z = 1.178 + 0.034 * (1 - t * t) - 0.006 * t * s * s
            pts.append((x, surf(x, z) - 0.001, z, 0.35 + 0.9 * (1 - t * t) ** 0.6))
        tube(f"brow_{s}", col, pts, 0.0085, mats["dark"])
        # ears
        # ear traced from front (x 0.244-0.297, z 0.93-1.09) and side (y 0.02-0.11)
        rz = -1.0 * s
        c0 = Vector((0.258 * s, 0.04, 1.008))
        ellipsoid(f"ear_{s}", col, c0, (0.013, 0.056, 0.078), mats["skin"], rot=(0, 0, rz))
        R = Matrix.Rotation(rz, 3, "Z")
        ellipsoid(f"earbowl_{s}", col, c0 + R @ Vector((0.006 * s, 0.004, -0.004)), (0.006, 0.036, 0.052), mat(f"earbowl{s}", (222, 140, 100), 0.6), rot=(0, 0, rz))
        # p7: rim and fold taper to a point at both ends, and the rim ends on the cheek side,
        # inside the ear disc (blunt caps at the lobe read as a notch / crease)
        rim = []; fold = []
        for u in np.linspace(0, 1, 30):
            a = -2.3 + u * 4.9
            rim.append((*(c0 + R @ Vector((0.006 * s, 0.050 * math.cos(a) * (1 - 0.25 * u * u), 0.072 * math.sin(a)))), 0.15 + 0.85 * math.sin(math.pi * u) ** 0.5))
        for u in np.linspace(0, 1, 16):
            a = -1.2 + u * 3.4
            fold.append((*(c0 + R @ Vector((0.008 * s, 0.020 * math.cos(a) + 0.004, 0.036 * math.sin(a) - 0.004))), 0.1 + 0.9 * math.sin(math.pi * u) ** 0.7))
        tube(f"earrim_{s}", col, rim, 0.010, mats["skin"])
        tube(f"earfold_{s}", col, fold, 0.0065, mats["skin"])
    ellipsoid("nose", col, (0, surf(0, 1.022) + 0.004, 1.022), (0.040, 0.028, 0.029), mats["skin"])
    for s in (-1, 1):
        ellipsoid(f"nostril_{s}", col, (0.022 * s, surf(0.022 * s, 1.012) + 0.001, 1.012), (0.014, 0.014, 0.012), mats["skin"])
    # open smile: crescent from crop rows 123-133, cols 112-167
    # mouth cavity and teeth are flush sheets on the face; the lips stand proud of both
    def recess(x_, z_):
        """0 at the lip line .. 1 inside the mouth."""
        t = np.clip(np.asarray(x_) / 0.104, -1, 1); zt = 0.953 + 0.015 * t * t
        q = (zt - np.asarray(z_)) / np.maximum(0.024 * (1 - t * t) ** 0.8, 1e-5)
        return smoothstep(0, 0.6, np.clip(4 * q * (1 - q), 0, 1) * np.sqrt(1 - t * t))
    def sheet(name, t1, lo, hi, lift, m, N=48, K=9, deep=0.0):
        co = []; fs = []
        for t in np.linspace(-t1, t1, N):
            zt = 0.953 + 0.015 * t * t; zb = zt - 0.024 * (1 - t * t) ** 0.8
            for q in np.linspace(lo, hi, K):
                z_ = zt + (zb - zt) * q; x_ = t * 0.104
                co.append((x_, surf(x_, z_) - lift + deep * float(recess(x_, z_)), z_))
        for i in range(N - 1):
            for j in range(K - 1):
                a = i * K + j; fs.append((a, a + K, a + K + 1, a + 1))
        me = bpy.data.meshes.new(name); me.from_pydata(co, [], fs); me.update()
        for p_ in me.polygons:
            p_.use_smooth = True
        return obj(name, me, col, m)
    sheet("mouth", 1.0, 0, 1, 0.0008, mat("mouth", (70, 18, 18), 0.5), deep=0.012)
    sheet("teeth", 0.74, 0.02, 0.66, -0.0045, mats["white"])
    lip = mat("lip", (226, 138, 102), 0.45, 0.15)
    for nm, q, rl in (("lip_up", 0.0, 0.0034), ("lip_low", 1.0, 0.0040)):
        pts = []
        for t in np.linspace(-1, 1, 41):
            zt = 0.953 + 0.015 * t * t; z_ = zt - q * 0.024 * (1 - t * t) ** 0.8 + (0.0015 if q == 0 else -0.0025); x_ = t * 0.104
            pts.append((x_, surf(x_, z_) - 0.0012, z_, 0.25 + 0.75 * (1 - t * t) ** 0.6))
        tube(nm, col, pts, rl, lip)
    for s in (-1, 1):   # smile creases at the corners
        pts = [(s * (0.104 + 0.006 * u), 0, 0.968 + 0.012 * u - 0.01 * u * u) for u in np.linspace(0, 1, 6)]
        pts = [(x, surf(x, z) - 0.001, z, 1.0 - 0.6 * i / 5) for i, (x, _, z) in enumerate(pts)]
        tube(f"crease_{s}", col, pts, 0.0028, mat(f"crease{s}", (190, 110, 80), 0.6))
    # carve the mouth into the face last (surf() above reads the uncarved face)
    P = np.array([v.co[:] for v in body.data.vertices])
    sel = (P[:, 1] < -0.12) & (np.abs(P[:, 0]) < 0.104) & (P[:, 2] > 0.92) & (P[:, 2] < 0.975)
    P[sel, 1] += 0.016 * recess(P[sel, 0], P[sel, 2])
    body.data.vertices.foreach_set("co", P.ravel()); body.data.update()
    # shorts: rolled hem cuffs, side seams and centre fly traced from the trace data
    seam = mat("seam", (92, 64, 44), 0.7)
    shorts = bpy.data.objects["dani_shorts"]
    sb = BVHTree.FromObject(shorts, bpy.context.evaluated_depsgraph_get())
    zc = meta["z_hem"] + 0.006
    for s in (-1, 1):
        ring = []
        xc = s * (meta["foot"]["xa"] + meta["leg_inner"]) / 2 * -1 if s > 0 else (meta["foot"]["xa"] + meta["leg_inner"]) / 2
        for a in np.linspace(0, 2 * math.pi, 41):
            d = Vector((math.cos(a), math.sin(a), 0))
            hit = sb.ray_cast(Vector((xc, -0.01, zc)) + d * 0.12, -d)
            if hit[0]:
                ring.append((*(hit[0] + d * 0.003), 1.0))
        if len(ring) > 8:
            tube(f"cuff_{s}", col, ring, 0.006, mats["brown"])
    for x in (0.0,):
        pts = []
        for zz in np.linspace(meta["z_crotch"] + 0.01, meta["z_shirt"] - 0.01, 8):
            hit = sb.ray_cast(Vector((x, -1, zz)), Vector((0, 1, 0)))
            if hit[0]:
                pts.append((*(hit[0] + Vector((0, -0.002, 0))), 1.0))
        if len(pts) > 2:
            tube("fly", col, pts, 0.0022, seam)
    return body, meta, A, M

# ---------------------------------------------------------------- render + compare
VIEWS = {"front": ((0, -5, 0.69), (math.pi / 2, 0, 0), "PRE_front"),
         "side": ((5, 0, 0.69), (math.pi / 2, 0, math.pi / 2), "PRE_side"),
         "back": ((0, 5, 0.69), (math.pi / 2, 0, math.pi), "PRE_back")}
W, H, ORTHO = 600, 800, 1.6

def setup_render():
    s = bpy.context.scene
    s.render.engine = "BLENDER_EEVEE"
    s.eevee.taa_render_samples = 16
    s.view_settings.view_transform = "Standard"
    s.render.resolution_x, s.render.resolution_y = W, H
    s.render.resolution_percentage = 100
    cam = bpy.data.objects["cam"]; s.camera = cam
    cam.data.type = "ORTHO"; cam.data.ortho_scale = ORTHO
    if not s.world:
        s.world = bpy.data.worlds.new("w")
    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.70, 0.72, 0.82, 1)
    s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    col = bpy.data.collections["DANI"]
    for n, loc, en in (("key", (-2, -3, 3), 2.5), ("fill", (3, -1, 1.5), 1.2), ("rim", (1, 3, 2.5), 2.0)):
        L = bpy.data.lights.new(n, "SUN"); L.energy = en; L.angle = 0.3
        o = bpy.data.objects.new(n, L); col.objects.link(o)
        o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

def render(path, transparent):
    s = bpy.context.scene
    s.render.film_transparent = transparent
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)

def read_png(path):
    im = bpy.data.images.load(path); w, h = im.size
    a = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1]
    bpy.data.images.remove(im)
    return a

def write_png(path, a):
    h, w = a.shape[:2]
    im = bpy.data.images.new("tmp", w, h, alpha=True)
    rgba = np.ones((h, w, 4), np.float32); rgba[..., :a.shape[2]] = a
    im.pixels[:] = rgba[::-1].ravel()
    im.filepath_raw = path; im.file_format = "PNG"; im.save()
    bpy.data.images.remove(im)

def compare(view, A, M, model_png):
    a = read_png(model_png)
    ps = ORTHO / H
    jj, ii = np.mgrid[0:H, 0:W]
    hh = (ii + 0.5 - W / 2) * ps
    zz = 0.69 + (H / 2 - jj - 0.5) * ps
    key = {"front": "front", "side": "side", "back": "back"}[view]
    col_f, row_f, _, _ = plane_map(VIEWS[view][2], A[key])
    u = hh if view != "back" else -hh
    refm, ok = sample(M[key], col_f(u), row_f(zz))
    refc, _ = sample(A[key], col_f(u), row_f(zz))
    # the side and front crops cut the outer arm and hands; score only inside each crop
    mod = a[..., 3] > 0.5
    bgc = np.array([0.86, 0.87, 0.93], np.float32)
    model_rgb = a[..., :3] * a[..., 3:4] + bgc * (1 - a[..., 3:4])
    ref_rgb = np.where(ok[..., None], refc, bgc)
    write_png(model_png, model_rgb)
    write_png(model_png.replace("_model", "_overlay50"), 0.5 * model_rgb + 0.5 * ref_rgb)
    diff = np.ones((H, W, 3), np.float32) * 0.95
    diff[refm & mod] = (0.55, 0.55, 0.55)
    diff[refm & ~mod] = (0.9, 0.15, 0.1)      # reference only (model too thin)
    diff[~refm & mod & ok] = (0.1, 0.3, 0.9)  # model only (model too fat)
    write_png(model_png.replace("_model", "_silhouette"), diff)
    if view == "side":
        # the side crop draws the hands as stubs pointing forward and back, which a T-pose
        # cannot show from the side (reference conflict, see reference.md): score without them
        ok = ok & ~((zz > 0.64) & (zz < 0.80) & (np.abs(hh + 0.03) > 0.13))
        refm = refm & ok
    xor = ((refm ^ mod) & ok).sum(); area = refm.sum()
    return round(100.0 * xor / max(area, 1), 2)

def main():
    col = clean()
    body, meta, A, M = build(col)
    setup_render()
    pre = bpy.data.collections["REFERENCE_PREVIEW"]; guides = bpy.data.collections["GUIDES"]
    refs = bpy.data.collections["REFERENCE_IMAGES"]
    cam = bpy.data.objects["cam"]
    d = os.path.join(OUT, "drafts"); os.makedirs(d, exist_ok=True)
    errs = {}
    for v, (loc, rot, pname) in VIEWS.items():
        cam.location = loc; cam.rotation_euler = rot
        pre.hide_render = True; guides.hide_render = True
        mp = os.path.join(d, f"dani_v2_{PASS}_{v}_model.png")
        render(mp, True)
        errs[v] = compare(v, A, M, mp)
        # model over the matching reference plane
        pre.hide_render = False
        for o in pre.objects:
            o.hide_render = o.name != pname
        render(os.path.join(d, f"dani_v2_{PASS}_{v}_onplane.png"), False)
    pre.hide_render = True; guides.hide_render = True
    for o in pre.objects:
        o.hide_render = False
    cam.location = (0, 5, 0.69); cam.rotation_euler = (math.pi / 2, 0, math.pi)
    print("SILHOUETTE_ERR_PCT", json.dumps(errs))
    bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath("//scene.blend"))

def checks():
    """Cheap numbers for the job log."""
    dg = bpy.context.evaluated_depsgraph_get()
    def co(n):
        o = bpy.data.objects[n].evaluated_get(dg); m = o.to_mesh(); M = np.array(o.matrix_world)
        v = np.array([p.co[:] for p in m.vertices]); o.to_mesh_clear(); return v @ M[:3, :3].T + M[:3, 3]
    b = co("dani_body"); bm = bmesh.new(); bm.from_mesh(bpy.data.objects["dani_body"].data)
    print("CHECK loose parts", len(loose_parts(bm)), "open edges", sum(e.is_boundary for e in bm.edges)); bm.free()
    zt = b[:, 2].max()
    for d in (0.0025, 0.01, 0.02):
        t = b[b[:, 2] > zt - d]; print(f"CHECK crown {d * 1000:.1f} mm below top: wide {np.ptp(t[:, 0]):.3f} deep {np.ptp(t[:, 1]):.3f}")
    print("CHECK top", round(float(zt), 4), "singlet max z", round(float(co("dani_singlet")[:, 2].max()), 4))
    T, L = co("teeth"), np.concatenate([co("lip_up"), co("lip_low")])
    m = np.abs(T[:, 0]) < 0.02; n = np.abs(L[:, 0]) < 0.02
    print("CHECK teeth front y", round(float(T[m, 1].min()), 4), "lips front y", round(float(L[n, 1].min()), 4), "(lips must be lower)")
    print("CHECK iris x", [round(float(co(f"iris_{s}")[:, 0].mean()), 4) for s in (-1, 1)])
    back = [round(float(b[(np.abs(b[:, 2] - z) < 0.003) & (np.abs(b[:, 0]) < 0.02), 1].max()), 3) for z in np.arange(0.62, 0.81, 0.02)]
    print("CHECK back profile y", back)

if __name__ == "__main__" and not os.environ.get("NO_MAIN"):
    main()
