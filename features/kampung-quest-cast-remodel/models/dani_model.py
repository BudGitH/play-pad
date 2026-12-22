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

PASS = "p10"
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
        if sr is None or not fr:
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
        Yc, Zc = np.meshgrid(ys, zs, indexing="ij")
        for ix, x in enumerate(xs):
            if np.isnan(ext[ix, 0]):
                continue
            za, zb = ext[ix]
            zc, r = (za + zb) / 2, (zb - za) / 2
            ry = r * (0.95 - 0.2 * min(1, max(0, (-0.33 - x) / 0.05)))  # hands are flatter
            occ[ix] |= (((Zc - zc) / max(r, 1e-3)) ** 2 + ((Yc - ya) / max(ry, 1e-3)) ** 2) <= 1.0
    # hand: the hull keeps the palm; fingers are separate parts from x_knuckle out to the tip
    x_tip = min(a for i in band for a, b in info[i][1]) if band else -0.43
    x_knk = x_tip + 0.045
    hc = int(round(fcol(x_knk + 0.01)))
    hz = [zs[k] for k in ks if MF[int(round(frow(zs[k]))), hc]] if band else [0.75]
    hand = dict(x_tip=float(x_tip), x_knk=float(x_knk), z=float((min(hz) + max(hz)) / 2), r=float((max(hz) - min(hz)) / 2))
    occ[xs < x_knk] = False
    # foot (for toes): left foot interval at z = 0.02 and front of foot from the side view
    kf = int(np.argmin(np.abs(zs - 0.02)))
    fa, fb = min(info[kf][1], key=lambda t: t[0])
    fb = min(fb, leg_inner)
    foot = dict(xa=float(fa), xb=float(fb), y=float(info[kf][2][0]) if info[kf][2] else -0.1)
    full = np.concatenate([occ, occ[-2::-1]], axis=0)
    fx = np.concatenate([xs, -xs[-2::-1]])
    meta = dict(z_neck=float(z_neck), z_crotch=float(z_crotch), torso_edge=float(torso_edge),
                leg_inner=leg_inner, arm_y=float(ya) if band else 0.0, hand=hand, foot=foot)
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

def add_digits(body, meta):
    """p8: fingers, thumb and toes are joined to the hull before the remesh and smoothing,
    so they blend into the palm / foot with shallow gaps (separate primitives read as
    sausages and beads). Overlap between neighbours sets the depth of the gaps."""
    bvh = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
    bm = bmesh.new(); bm.from_mesh(body.data)
    hd = meta["hand"]; ay = meta["arm_y"]; ft = meta["foot"]
    for s in (-1, 1):
        # short fingers, slightly cupped (outer fingers a touch lower), side by side along y
        for i, (dy, ln) in enumerate(((-0.0175, 0.042), (-0.006, 0.049), (0.006, 0.047), (0.017, 0.038))):
            cx = s * (-hd["x_knk"] + ln / 2 - 0.006)
            cup = 0.003 if i in (0, 3) else 0.0
            add_blob(bm, (cx, ay + dy, hd["z"] - 0.002 - cup), (ln / 2 + 0.004, 0.0072, min(0.0088, hd["r"] * 0.8)))
        # thumb toward the front, its base buried in the palm
        add_blob(bm, (s * (-hd["x_knk"] - 0.010), ay - 0.024, hd["z"] - 0.004), (0.019, 0.0085, 0.009), s * 0.6)
        # toes: a row on the foot's front surface, neighbours overlapping, big toe larger
        w = ft["xb"] - ft["xa"]; sp = w * 0.84 / 5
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

# ---------------------------------------------------------------- build
def build(col):
    occ, xs, ys, zs, meta, A, M = trace()
    print("META", json.dumps(meta))
    me = voxel_mesh(occ, xs, ys, zs, "dani_body")
    body = obj("dani_body", me, col)
    rm = body.modifiers.new("remesh", "REMESH"); rm.mode = "VOXEL"; rm.voxel_size = 0.005
    apply_mods(body)
    # p7: drop tiny loose voxel islands (single pixels outside the ear clip band); the
    # volume-preserving Laplacian below stretched them into long hairline slivers
    bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
    seen = set(); parts = []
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
    add_digits(body, meta)
    rm = body.modifiers.new("remesh2", "REMESH"); rm.mode = "VOXEL"; rm.voxel_size = 0.0035
    sm = body.modifiers.new("smooth2", "CORRECTIVE_SMOOTH"); sm.iterations = 4; sm.smooth_type = "SIMPLE"
    sm.use_only_smooth = True; sm.factor = 0.5
    apply_mods(body)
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
    colr = np.where((C[:, 1] < 0)[:, None], cf, cb)
    pc = pix_class(colr)
    # singlet outline traced from the navy trim pixels of the front and back crops
    # (armhole edge and neck scoop, see reference.md); the y sign picks front or back
    z = C[:, 2]; ax = np.abs(C[:, 0]); front = C[:, 1] < 0
    t = (z - 0.675) / (0.81 - 0.675)
    xa = np.where(front, 0.124 + t * (0.099 - 0.124), 0.115 + t * (0.087 - 0.115))
    zn = np.where(front, 0.765 + 0.045 * (ax / 0.068) ** 2, 0.795 + 0.015 * (ax / 0.06) ** 2)
    zn = np.where(ax < np.where(front, 0.068, 0.06), zn, 9)
    inside = (z > z_shirt) & (z < 0.86) & ((z < 0.67) | (ax < xa)) & (z < zn) & (ax < meta["torso_edge"] + 0.04)
    cls = np.zeros(len(C), int)
    cls[inside] = 1
    cls[(z <= z_shirt) & (z > z_hem)] = 3
    adj = [list({g.index for e in f.edges for g in e.link_faces if g is not f}) for f in bm.faces]
    for _ in range(3):
        new = cls.copy()
        for i, a in enumerate(adj):
            vals = np.bincount(cls[a + [i]], minlength=4)
            new[i] = int(np.argmax(vals))
        cls = new
    # navy trim = shirt faces bordering skin inside the shirt band (neck scoop, armholes), 2 rings
    for _ in range(2):
        edge = [i for i, a in enumerate(adj) if cls[i] == 1 and z[i] > z_shirt + 0.015 and any(cls[j] in (0, 2) and (cls[j] == 2 or z[j] > z_shirt + 0.015) for j in a)]
        cls[edge] = 2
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
        iris = mat(f"iris{s}", (88, 46, 26), 0.12)
        ellipsoid(f"iris_{s}", col, (ex - 0.006 * s, ey - 0.011, ez - 0.004), (0.041, 0.013, 0.043), iris)
        ellipsoid(f"pupil_{s}", col, (ex - 0.006 * s, ey - 0.019, ez - 0.004), (0.022, 0.008, 0.024), mats["dark"])
        hl = mat(f"hl{s}", (255, 255, 255), 0.2, emit=2.0)
        ellipsoid(f"hl_{s}", col, (ex + 0.008 * s - 0.004, ey - 0.026, ez + 0.016), (0.009, 0.004, 0.009), hl)
        ellipsoid(f"hl2_{s}", col, (ex - 0.016 * s, ey - 0.024, ez - 0.018), (0.004, 0.003, 0.004), hl)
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
    ellipsoid("nose", col, (0, surf(0, 1.022) + 0.010, 1.022), (0.040, 0.028, 0.029), mats["skin"])
    for s in (-1, 1):
        ellipsoid(f"nostril_{s}", col, (0.022 * s, surf(0.022 * s, 1.012) + 0.006, 1.012), (0.014, 0.014, 0.012), mats["skin"])
    # open smile: crescent from crop rows 123-133, cols 112-167
    mouth = mat("mouth", (120, 30, 30), 0.4)
    bm = bmesh.new(); N = 24; top = []; bot = []
    for t in np.linspace(-1, 1, N):
        x = t * 0.098
        zt = 0.953 + 0.015 * t * t; zb = 0.953 - 0.024 * (1 - t * t) ** 0.8 + 0.015 * t * t
        top.append(bm.verts.new((x, surf(x, zt) - 0.003, zt)))
        bot.append(bm.verts.new((x, surf(x, zb) - 0.003, zb)))
    for i in range(N - 1):
        bm.faces.new((top[i], top[i + 1], bot[i + 1], bot[i]))
    me = bpy.data.meshes.new("mouth"); bm.to_mesh(me); bm.free()
    mo = obj("mouth", me, col, mouth)
    so = mo.modifiers.new("t", "SOLIDIFY"); so.thickness = 0.003
    pts = []
    for t in np.linspace(-0.82, 0.82, 15):
        x = t * 0.098; z = 0.953 + 0.015 * t * t - 0.007
        pts.append((x, surf(x, z) - 0.004, z))
    tube("teeth", col, pts, 0.0085, mats["white"])
    for s in (-1, 1):   # smile creases at the corners
        pts = [(s * (0.098 + 0.008 * u), 0, 0.968 + 0.012 * u - 0.01 * u * u) for u in np.linspace(0, 1, 6)]
        pts = [(x, surf(x, z) - 0.001, z, 1.0 - 0.6 * i / 5) for i, (x, _, z) in enumerate(pts)]
        tube(f"crease_{s}", col, pts, 0.0028, mat(f"crease{s}", (190, 110, 80), 0.6))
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

main()
