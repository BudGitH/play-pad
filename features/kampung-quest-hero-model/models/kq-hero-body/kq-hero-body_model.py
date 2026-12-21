"""Kampung Quest hero body (the kid body the Boy and Girl heroes share).

One script, two modes:
  python3 kq-hero-body_model.py --selftest   pure Python: builds every cage, checks orientation and counts
  blender -b --python kq-hero-body_model.py  (Blender Worker job): builds, renders clay views, writes
                                              hero-body-data.js (parts as base64 typed arrays) to BW_OUT

Data axes = game axes (x = figure's left, y = up, z = forward). Blender axes = (x, -z, y).
Every part is authored around its rig joint (the origin), in figure units (1 u = about 1.55 m).
"""
import sys, os, time, json, math, base64, struct

T0 = time.time()
try:  # keep a copy in the worker project so a later job can patch it instead of re-sending it
    _src = open(__file__).read()
    if "--selftest" not in sys.argv:
        open("gen.py", "w").write(_src)
except (OSError, NameError):
    pass
try:
    import bpy, bmesh
    from mathutils import Vector
except ImportError:  # --selftest runs without Blender
    bpy = None

TAU = math.pi * 2

# ---------------------------------------------------------------- hero dimensions (figure units)
# Keep in step with the `hero` overrides in games/kampung-quest/js/figures/humanoid-dims.js.
D = dict(thigh=0.165, shin=0.17, legX=0.056, legD=0.07, hipBlockH=0.04, torsoH=0.2, torsoWB=0.19,
         torsoD=0.15, neckH=0.02, shoulderX=0.108, shoulderY=0.16, upperArm=0.11, forearm=0.1,
         footH=0.03, footExtra=0.075, headScale=0.95, scale=1.66, limb=1.1)
D["hipH"] = D["thigh"] + D["shin"]


# ---------------------------------------------------------------- pure-Python loft machinery
def cr(p0, p1, p2, p3, t):
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                  + (3 * p1 - 3 * p2 + p3 - p0) * t * t * t)


def is_pole(r):
    return r["rx"] < 1e-9 and r["rz"] < 1e-9


def smooth_rings(rings, sub):
    """`sub` Catmull-Rom rings between every pair of the non-pole rings (poles stay where they are)."""
    if not sub:
        return rings
    lo = 1 if is_pole(rings[0]) else 0
    hi = len(rings) - 1 if is_pole(rings[-1]) else len(rings)
    mid = rings[lo:hi]
    keys = ("y", "rx", "rz", "x", "z")
    at = lambda i: mid[max(0, min(len(mid) - 1, i))]
    out = []
    for i in range(len(mid) - 1):
        out.append(mid[i])
        for s in range(1, sub + 1):
            t = s / (sub + 1)
            r = {k: cr(at(i - 1).get(k, 0), at(i).get(k, 0), at(i + 1).get(k, 0), at(i + 2).get(k, 0), t)
                 for k in keys}
            r["n"] = mid[i].get("n")
            out.append(r)
    out.append(mid[-1])
    return rings[:lo] + out + rings[hi:]


def ring_points(r, segs, n, axis):
    """Points of one ring. axis 'y': the ring is horizontal (x, z). axis 'z': a section of a foot lying
    along z (x across, rz = half height, z = height of the centre, `y` = position along the foot)."""
    pts = []
    e = 2.0 / (r.get("n") or n)
    for i in range(segs):
        a = -math.pi + TAU * i / segs
        s, c = math.sin(a), math.cos(a)
        sx = math.copysign(abs(s) ** e, s) if abs(s) > 1e-9 else 0.0
        sc = math.copysign(abs(c) ** e, c) if abs(c) > 1e-9 else 0.0
        if axis == "y":
            pts.append((r.get("x", 0) + r["rx"] * sx, r["y"], r.get("z", 0) + r["rz"] * sc))
        else:
            pts.append((r.get("x", 0) + r["rx"] * sx, r.get("z", 0) + r["rz"] * sc, r["y"]))
    return pts


def build_cage(rings, segs=12, n=2.0, axis="y", sub=0, zone_fn=None, xform=None, seg_zone=None):
    """A lofted cage: verts [(x,y,z)], faces [tuple of vertex ids], zone per face. Rings run bottom to top
    (axis y) or heel to toe (axis z); a ring of radius 0 is a pole. Faces wind outward."""
    rings = smooth_rings(rings, sub)
    verts, grid = [], []
    for r in rings:
        if is_pole(r):
            grid.append([len(verts)])
            verts.append((r.get("x", 0), r["y"], r.get("z", 0)) if axis == "y"
                         else (r.get("x", 0), r.get("z", 0), r["y"]))
        else:
            ids = []
            for p in ring_points(r, segs, n, axis):
                ids.append(len(verts))
                verts.append(p)
            grid.append(ids)
    faces, zones = [], []
    flip = axis == "z"
    for j in range(len(grid) - 1):
        a, b = grid[j], grid[j + 1]
        zone = rings[j].get("zone", 0)
        for i in range(segs):
            i2 = (i + 1) % segs
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                f = (a[0], b[i2], b[i])
            elif len(b) == 1:
                f = (a[i], a[i2], b[0])
            else:
                f = (a[i], a[i2], b[i2], b[i])
            faces.append(f[::-1] if flip else f)
            zones.append(seg_zone(i, segs, zone) if seg_zone else zone)
    if xform:
        verts = [xform(v) for v in verts]
    cage = dict(verts=verts, faces=faces, zones=zones)
    if zone_fn:
        cage["zones"] = [zone_fn([verts[k] for k in f], z) for f, z in zip(faces, zones)]
    return cage


def R(y, rx, rz=None, x=0.0, z=0.0, zone=0, n=None):
    return dict(y=y, rx=rx, rz=rx if rz is None else rz, x=x, z=z, zone=zone, n=n)


def pole(y, x=0.0, z=0.0, zone=0):
    return dict(y=y, rx=0.0, rz=0.0, x=x, z=z, zone=zone, n=None)


# ---------------------------------------------------------------- the parts (rig-joint frames)
def torso_rings():
    th, wb, dz = D["torsoH"], D["torsoWB"] / 2, D["torsoD"] / 2
    # [height / torso, width / half, depth / half, forward offset / half depth]
    tab = [(-0.14, 1.00, 1.00, 0.00), (-0.02, 0.97, 0.98, 0.00), (0.15, 0.88, 0.95, 0.02),
           (0.38, 0.93, 1.02, 0.05), (0.60, 0.97, 1.05, 0.05), (0.74, 1.06, 1.02, 0.02),
           (0.81, 1.14, 0.94, -0.02), (0.875, 1.00, 0.84, -0.04), (0.93, 0.74, 0.70, -0.04),
           (0.965, 0.62, 0.62, -0.03), (1.0, 0.56, 0.56, -0.01), (1.03, 0.30, 0.40, 0.00)]
    rings = [R(th * t[0], wb * t[1], dz * t[2], z=dz * t[3]) for t in tab]
    hem = rings[0]
    lip = [pole(hem["y"] - 0.015), R(hem["y"] - 0.011, hem["rx"] * 0.6, hem["rz"] * 0.6),
           R(hem["y"] - 0.004, hem["rx"] * 0.96, hem["rz"] * 0.96)]
    return lip + rings + [pole(th * 1.06)]


def neck_rings():
    th = D["torsoH"]
    return [R(th - 0.04, 0.068, 0.060), R(th - 0.006, 0.050, 0.047), R(th + D["neckH"] + 0.035, 0.044, 0.042)]


def pelvis_rings():
    wb, dz = D["torsoWB"] / 2, D["torsoD"] / 2
    tab = [(-0.0266, 0, 0), (-0.0238, 0.4, 0.5), (-0.0154, 0.7, 0.72), (-0.0056, 0.92, 0.86),
           (0.012, 0.95, 0.9), (0.024, 0.82, 0.86), (0.04, 0.7, 0.8)]
    return [pole(tab[0][0])] + [R(y, wb * w, dz * d) for y, w, d in tab[1:]]


def thigh_rings():
    t = D["thigh"]
    return [pole(-t - 0.028), R(-t - 0.024, 0.022, 0.022, z=0.003), R(-t - 0.015, 0.031, 0.032, z=0.004),
            R(-t - 0.004, 0.038, 0.039, z=0.004), R(-t + 0.02, 0.0415, 0.042, z=0.002),
            R(-t + 0.06, 0.0445, 0.0445), R(-t + 0.11, 0.047, 0.0465), R(-t * 0.3, 0.0485, 0.047),
            R(0.002, 0.048, 0.046), R(0.014, 0.040, 0.038), R(0.02, 0.022, 0.021), pole(0.0235)]

def shin_rings():
    s = D["shin"]
    ya = -s + D["footH"]
    span = 0.004 - ya

    def k(o):
        return o if o <= 0.012 else 0.012 + (o - 0.012) * (span - 0.012) / (0.124 - 0.012)
    return [pole(ya - 0.011), R(ya - 0.007, 0.015), R(ya - 0.001, 0.0225, 0.022), R(ya + 0.012, 0.0255, 0.0245),
            R(ya + k(0.035), 0.030, 0.030, z=-0.002), R(ya + k(0.06), 0.036, 0.037, z=-0.006),
            R(ya + k(0.085), 0.0395, 0.040, z=-0.004), R(ya + k(0.108), 0.040, 0.0405),
            R(ya + k(0.124), 0.0385, 0.039, z=0.002)]

SHOE_T = [(0.0, 0.0, 0.0), (0.025, 0.017, 0.030), (0.08, 0.027, 0.050), (0.17, 0.032, 0.062),
          (0.30, 0.0335, 0.064), (0.45, 0.0345, 0.056), (0.62, 0.036, 0.046), (0.78, 0.0355, 0.041),
          (0.88, 0.032, 0.036), (0.955, 0.023, 0.028), (1.0, 0.0, 0.0)]


def shoe_rings():
    s, L = D["shin"], D["legD"] + D["footExtra"]
    z0 = -D["legD"] / 2 - 0.004
    floor, sole_top = -s, -s + 0.014
    rings = []
    for k, (t, w, h) in enumerate(SHOE_T):
        if k in (0, len(SHOE_T) - 1):
            rings.append(pole(z0 + t * L, z=sole_top + 0.004 if k == 0 else sole_top + 0.002))
            continue
        top = floor + h
        rings.append(R(z0 + t * L, w, (top - sole_top) / 2 + 0.0035, z=(top + sole_top) / 2 - 0.002, n=2.7))
    return rings


def shoe_zone(face_pts, zone):
    """Sole stripe along the bottom and a toe cap at the front: zone 1 = sole colour, 0 = upper."""
    cy = sum(p[1] for p in face_pts) / len(face_pts)
    cz = sum(p[2] for p in face_pts) / len(face_pts)
    floor = -D["shin"]
    L = D["legD"] + D["footExtra"]
    t = (cz - (-D["legD"] / 2 - 0.004)) / L
    return 1 if (cy < floor + 0.0125 or t > 0.9) else 0


def upper_rings():
    u, cut = D["upperArm"], -D["upperArm"] * 0.6
    return [pole(-u - 0.0295), R(-u - 0.025, 0.016, zone=1), R(-u - 0.017, 0.0255, zone=1),
            R(-u, 0.0285, zone=1), R(-u + 0.02, 0.0305, zone=1), R(cut, 0.0335, zone=1),
            R(-0.04, 0.0365, zone=0), R(-0.015, 0.0385, 0.038, zone=0), R(0.004, 0.0375, 0.0365, zone=0),
            R(0.015, 0.030, zone=0), R(0.023, 0.018, zone=0), pole(0.027)]

def fore_rings():
    f = D["forearm"]
    return [pole(-f - 0.004), R(-f - 0.0015, 0.011), R(-f + 0.003, 0.019), R(-f + 0.02, 0.0215),
            R(-f + 0.05, 0.0265), R(-f + 0.08, 0.0295), R(0.004, 0.0295)]


def palm_rings():
    return [pole(-0.05), R(-0.046, 0.013, 0.0075), R(-0.040, 0.0205, 0.0115, z=0.002),
            R(-0.025, 0.0245, 0.0135), R(-0.010, 0.0235, 0.0135), R(0.004, 0.019, 0.0115),
            R(0.011, 0.011, 0.007), pole(0.014)]


def finger_rings(length):
    y = -0.036
    return [pole(y - length - 0.005, z=0.009), R(y - length, 0.0042, z=0.0082), R(y - length * 0.5, 0.0056, z=0.0048),
            R(y, 0.0062, z=0.0005), R(y + 0.008, 0.0062)]


def thumb_rings():
    return [pole(-0.034), R(-0.03, 0.0065), R(-0.017, 0.0092), R(-0.003, 0.0098), R(0.006, 0.0085)]


def rot_x_move(angle, move):
    c, s = math.cos(angle), math.sin(angle)
    return lambda v: (v[0] + move[0], v[1] * c - v[2] * s + move[1], v[1] * s + v[2] * c + move[2])


def torso_uv(v, poly_cx, zn=None):
    """Print uv (0..1 inside the htorso region): u = angle round (front at 0.5), v = height; same
    as KQ.Figures.HShape.tube + printFromWaist. A seam vertex (x = 0, behind) takes the side of its face."""
    x, y, z = v
    if abs(x) < 1e-7 and z < 0:
        u = 0.0 if poly_cx < 0 else 1.0
    else:
        u = (math.atan2(x, z) + math.pi) / TAU
    t = max(0.012, min(1.0, (y / D["torsoH"] + 0.12) / 1.17))
    return u, t


def build_parts():
    """name -> list of (zone names by id, cage, subsurf levels, uv function or None)."""
    parts = {}
    parts["torso"] = [(("body",), build_cage(torso_rings(), 12, 2.5), 1, torso_uv),
                      (("neck",), build_cage(neck_rings(), 12, 2.0), 0, None)]
    parts["hips"] = [(("pants",), build_cage(pelvis_rings(), 14, 2.1), 0, None)]
    parts["head"] = [(("face", "skin"), build_cage(head_rings(), HEAD_SEGS, 2.2, sub=HEAD_SUB, seg_zone=head_zone), 0, head_uv),
                     (("nose",), build_cage(nose_rings(), 10, 2.0, axis="z"), 0, None)]
    for side in (1, -1):
        parts["head"].append((("ear",), ear_cage(False, side), 0, None))
        parts["head"].append((("earin",), ear_cage(True, side), 0, None))
    parts["thigh"] = [(("leg",), build_cage(thigh_rings(), 12, 2.0), 0, None)]
    parts["shin"] = [(("leg",), build_cage(shin_rings(), 12, 2.0), 0, None),
                     (("shoe", "sole"), build_cage(shoe_rings(), 12, 2.7, axis="z", sub=1, zone_fn=shoe_zone), 0, None)]
    parts["upper"] = [(("top", "bot"), build_cage(upper_rings(), 12, 2.0), 0, None)]
    parts["fore"] = [(("fore",), build_cage(fore_rings(), 12, 2.0), 0, None)]
    hand = [(("hand",), build_cage(palm_rings(), 10, 2.0), 0, None)]
    for x, ln in ((-0.0156, 0.030), (-0.0052, 0.036), (0.0052, 0.033), (0.0156, 0.026)):
        hand.append((("hand",), build_cage(finger_rings(ln), 5, 2.0, xform=lambda v, x=x: (v[0] + x, v[1], v[2])), 0, None))
    hand.append((("hand",), build_cage(thumb_rings(), 7, 2.0, xform=rot_x_move(-0.5, (0, -0.026, 0.0135))), 0, None))
    parts["hand"] = hand
    return parts


# ---------------------------------------------------------------- pure-Python checks
def signed_volume(cage):
    v, vol = cage["verts"], 0.0
    for f in cage["faces"]:
        for k in range(1, len(f) - 1):
            a, b, c = v[f[0]], v[f[k]], v[f[k + 1]]
            vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0])
                    + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6.0
    return vol


def outward_ratio(cage):
    """Share of faces whose normal points away from the cage centre (1.0 for a well wound convex-ish cage)."""
    v = cage["verts"]
    cx = sum(p[0] for p in v) / len(v)
    cy = sum(p[1] for p in v) / len(v)
    cz = sum(p[2] for p in v) / len(v)
    good = 0
    for f in cage["faces"]:
        a, b, c = v[f[0]], v[f[1]], v[f[2]]
        n = ((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
             (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
             (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
        m = ((a[0] + b[0] + c[0]) / 3 - cx, (a[1] + b[1] + c[1]) / 3 - cy, (a[2] + b[2] + c[2]) / 3 - cz)
        good += 1 if n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0 else 0
    return good / max(1, len(cage["faces"]))


def selftest():
    parts = build_parts()
    tot = 0
    for name, cages in parts.items():
        for zones, cage, sub, uv in cages:
            tri = sum(len(f) - 2 for f in cage["faces"])
            tot += tri
            print(f"{name:6s} zones={zones} verts={len(cage['verts']):4d} tris={tri:4d} "
                  f"vol={signed_volume(cage):+.6f} outward={outward_ratio(cage):.2f}")
    print("cage tris (one of each part):", tot)


# ---------------------------------------------------------------- Blender side
ZONE_COLOUR = {"body": (0.15, 0.35, 0.85), "neck": (0.93, 0.74, 0.58), "pants": (0.12, 0.2, 0.55),
               "leg": (0.12, 0.2, 0.55), "shoe": (0.85, 0.15, 0.15), "sole": (0.95, 0.94, 0.9),
               "top": (0.15, 0.35, 0.85), "bot": (0.93, 0.74, 0.58), "fore": (0.93, 0.74, 0.58),
               "hand": (0.97, 0.97, 0.97), "face": (0.93, 0.74, 0.58), "skin": (0.93, 0.74, 0.58),
               "earin": (0.89, 0.64, 0.49), "nose": (0.93, 0.74, 0.58), "ear": (0.93, 0.74, 0.58)}


def to_b(v):
    return (v[0], -v[2], v[1])


def make_object(name, cage, zones, sub):
    me = bpy.data.meshes.new(name)
    me.from_pydata([to_b(v) for v in cage["verts"]], [], [list(f) for f in cage["faces"]])
    me.update()
    for zi, zn in enumerate(zones):
        m = bpy.data.materials.get("z_" + zn)
        if m is None:
            m = bpy.data.materials.new("z_" + zn)
            m.diffuse_color = ZONE_COLOUR[zn] + (1.0,)
        me.materials.append(m)
    for p, z in zip(me.polygons, cage["zones"]):
        p.material_index = min(z, len(zones) - 1)
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if sub:
        md = ob.modifiers.new("sub", "SUBSURF")
        md.levels = sub
        md.render_levels = sub
    return ob


def evaluated(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    return ob.evaluated_get(dg).to_mesh()


def bake_part(objs_meta):
    """Per zone name: positions, normals (game axes) and optional print uvs, de-duplicated and triangulated."""
    out = {}
    for ob, zones, uvfn in objs_meta:
        me = evaluated(ob)
        me.calc_loop_triangles()
        vn = me.vertex_normals
        for tri in me.loop_triangles:
            poly = me.polygons[tri.polygon_index]
            zn = zones[min(poly.material_index, len(zones) - 1)]
            z = out.setdefault(zn, dict(map={}, p=[], n=[], u=[], i=[]))
            cx = sum(me.vertices[k].co.x for k in poly.vertices) / len(poly.vertices)
            for k in tri.vertices:
                co = me.vertices[k].co
                g = (co.x, co.z, -co.y)
                nv = vn[k].vector
                gn = (nv.x, nv.z, -nv.y)
                uv = uvfn(g, cx, zn) if uvfn else (0.0, 0.0)
                key = (ob.name, k, round(uv[0], 4), round(uv[1], 4))
                if key not in z["map"]:
                    z["map"][key] = len(z["p"]) // 3
                    z["p"].extend(g)
                    z["n"].extend(gn)
                    z["u"].extend(uv)
                z["i"].append(z["map"][key])
    return out


def b64(fmt, values, scale=None):
    vals = [int(round(v * scale)) for v in values] if scale else list(values)
    return base64.b64encode(struct.pack("<%d%s" % (len(vals), fmt), *vals)).decode("ascii")


def pack_part(zones):
    res = {}
    for zn, z in zones.items():
        n = len(z["p"]) // 3
        d = dict(n=n, p=b64("h", z["p"], 10000), g=b64("h", z["n"], 30000), i=b64("H", z["i"]))
        if any(z["u"]):
            d["u"] = b64("H", z["u"], 65535)
        res[zn] = d
    return res


def build_in_blender():
    parts = build_parts()
    baked = {}
    objs = {}
    for name, cages in parts.items():
        meta = []
        objs[name] = []
        for k, (zones, cage, sub, uvfn) in enumerate(cages):
            ob = make_object("%s_%d" % (name, k), cage, zones, sub)
            objs[name].append(ob)
            meta.append((ob, zones, uvfn))
        baked[name] = bake_part(meta)
    return objs, baked


HEAD_SEGS = 24
HEAD_SUB = 1
HEAD_TOP = 0.19
# A kid's head in head units (origin = chin / neck top, the face looks along +z): height, half width,
# front z, back z, squareness. Narrower than deep, a skull wider than the jaw, a brow, a chin.
HEAD_TAB = [
    (0.006, 0.032, 0.068, 0.030, 2.2),
    (0.016, 0.047, 0.076, 0.004, 2.2),
    (0.030, 0.061, 0.080, -0.024, 2.3),
    (0.045, 0.071, 0.084, -0.054, 2.3),
    (0.065, 0.079, 0.087, -0.080, 2.2),
    (0.085, 0.082, 0.089, -0.093, 2.2),
    (0.105, 0.083, 0.091, -0.099, 2.2),
    (0.125, 0.082, 0.088, -0.100, 2.1),
    (0.145, 0.078, 0.082, -0.096, 2.0),
    (0.165, 0.068, 0.072, -0.084, 2.0),
    (0.179, 0.050, 0.052, -0.062, 2.0),
    (0.186, 0.030, 0.030, -0.038, 2.0),
]


def head_rings():
    rings = [pole(0.0, z=0.050)]
    for y, hw, zf, zb, n in HEAD_TAB:
        rings.append(R(y, hw, (zf - zb) / 2, z=(zf + zb) / 2, n=n))
    return rings + [pole(HEAD_TOP, z=-0.003)]


def head_zone(i, segs, z):
    """The front half of the head carries the face print (zone 0), the rest is plain skin (zone 1)."""
    return 0 if segs // 4 <= i < 3 * segs // 4 else 1


def head_uv(v, cx, zn):
    """The face print is projected straight onto the front (like the toy head): u from x, v from y."""
    if zn != "face":
        return (0.0, 0.0)
    return (min(0.985, max(0.015, v[0] / 0.105 * 0.5 + 0.5)), min(0.985, max(0.015, v[1] / HEAD_TOP)))


def nose_rings():
    """A small nose, a loft along z (x across, `z` = height of the centre): bridge, ball, a hint of wings."""
    return [R(0.078, 0.0070, 0.0140, z=0.0785), R(0.086, 0.0088, 0.0125, z=0.0730),
            R(0.0925, 0.0105, 0.0095, z=0.0670), R(0.0975, 0.0085, 0.0068, z=0.0635), pole(0.1000, z=0.0620)]


def ear_rings(inner=False):
    """One ear, thin across x (outwards = +x), about 0.056 tall; the inner shell is a smaller bowl."""
    if inner:
        tab = [(-0.0150, 0.0026, 0.0080), (-0.0050, 0.0030, 0.0115), (0.0070, 0.0030, 0.0112), (0.0150, 0.0022, 0.0070)]
        return [pole(-0.019, x=0.0030)] + [R(y, a, b, x=0.0036) for y, a, b in tab] + [pole(0.019, x=0.0030)]
    tab = [(-0.0245, 0.0032, 0.0070), (-0.0160, 0.0054, 0.0150), (-0.0040, 0.0062, 0.0185),
           (0.0090, 0.0060, 0.0180), (0.0190, 0.0045, 0.0125), (0.0250, 0.0026, 0.0060)]
    return [pole(-0.028)] + [R(y, a, b) for y, a, b in tab] + [pole(0.028)]


def ear_cage(inner, s):
    """The ear on side s (+1 = the figure's left): top flared out, back flared out, set at the temple."""
    def place(v):
        x, y, z = v
        x1, y1 = x * math.cos(-0.14) - y * math.sin(-0.14), x * math.sin(-0.14) + y * math.cos(-0.14)
        x2 = x1 + (-z) * 0.35
        return (s * (0.0795 + x2), 0.086 + y1, -0.012 + z)
    cage = build_cage(ear_rings(inner), 10, 2.0, xform=place)
    if s < 0:
        cage["faces"] = [f[::-1] for f in cage["faces"]]
    return cage


def head_radius_table(na=24, dy=0.01):
    """The skull's radius from the head axis, per height row and angle (0 = the face, + = the figure's left):
    what hair, hats and hoods are fitted to (in place of the toy head's egg). int16 x 1e-4, na + 1 columns."""
    rings = smooth_rings(head_rings(), HEAD_SUB)
    rows = int(round(HEAD_TOP / dy)) + 1
    vals = []
    for j in range(rows):
        y = j * dy
        k = 0
        while k < len(rings) - 2 and rings[k + 1]["y"] < y:
            k += 1
        a, b = rings[k], rings[k + 1]
        t = 0.0 if b["y"] == a["y"] else min(1.0, max(0.0, (y - a["y"]) / (b["y"] - a["y"])))
        g = lambda key: a.get(key, 0.0) * (1 - t) + b.get(key, 0.0) * t
        rx, rz, x0, z0 = g("rx"), g("rz"), g("x"), g("z")
        nn = (a.get("n") or 2.0) * (1 - t) + (b.get("n") or 2.0) * t
        for c in range(na + 1):
            ang = -math.pi + TAU * c / na
            sx, cz = math.sin(ang), math.cos(ang)
            f = lambda r: (abs((r * sx - x0) / rx) ** nn + abs((r * cz - z0) / rz) ** nn) if rx > 1e-6 and rz > 1e-6 else 9.0
            if f(0.0) >= 1.0:
                vals.append(0.0)
                continue
            lo, hi = 0.0, 0.2
            for _ in range(40):
                mid = (lo + hi) / 2
                lo, hi = (mid, hi) if f(mid) < 1.0 else (lo, mid)
            vals.append(lo)
    return dict(dy=dy, na=na, rows=rows, r=b64("h", vals, 10000))


def assemble(objs):
    """Standing pose of every part at its rig pivot (for the clay views only)."""
    d = D
    hip = (0, d["hipH"], 0)
    torso = (0, hip[1] + d["hipBlockH"], 0)
    neck = (0, torso[1] + d["torsoH"] + d["neckH"], 0)
    placed = []

    def put(name, pivot, side=1, rot=0.0, scale=1.0):
        for ob in objs[name]:
            o = ob.copy()
            o.data = ob.data
            bpy.context.scene.collection.objects.link(o)
            o.location = to_b(pivot)
            o.scale = (scale, scale, scale)
            o.rotation_euler = (0, rot * side, 0) if rot else (0, 0, 0)
            placed.append(o)

    put("hips", hip)
    put("torso", torso)
    for s in (1, -1):
        lp = (s * d["legX"], d["hipH"], 0)
        put("thigh", lp)
        put("shin", (lp[0], lp[1] - d["thigh"], 0))
        ap = (s * d["shoulderX"], torso[1] + d["shoulderY"], 0)
        put("upper", ap)
        ep = (ap[0], ap[1] - d["upperArm"], 0)
        put("fore", ep)
        put("hand", (ep[0], ep[1] - d["forearm"] - 0.004, 0))
    put("head", neck, scale=d["headScale"])
    for group in objs.values():
        for ob in group:
            ob.hide_render = True
            ob.hide_viewport = True
    return placed


def render(placed, tag, angles=(0, 35, 90, 180), dist=2.15, zc=None):
    s = bpy.context.scene
    s.render.engine = "BLENDER_WORKBENCH"
    sh = s.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_shadows = True
    sh.show_cavity = True
    s.render.resolution_x, s.render.resolution_y = 600, 820
    s.render.image_settings.file_format = "PNG"
    s.world = s.world or bpy.data.worlds.new("w")
    s.world.color = (0.8, 0.88, 0.96)
    s.render.film_transparent = False
    cam = s.camera
    if cam is None:
        cd = bpy.data.cameras.new("cam")
        cd.lens = 70
        cam = bpy.data.objects.new("cam", cd)
        s.collection.objects.link(cam)
        s.camera = cam
    top = D["hipH"] + D["hipBlockH"] + D["torsoH"] + D["neckH"] + 0.19 * D["headScale"]
    out = os.path.join(os.environ.get("BW_OUT", "."), "drafts")
    os.makedirs(out, exist_ok=True)
    files = []
    for a in angles:
        t = math.radians(a)
        zf = top * 0.5 if zc is None else zc
        cam.location = Vector((dist * math.sin(t), -dist * math.cos(t), zf + 0.03))
        dv = Vector((0, 0, zf)) - cam.location
        cam.rotation_euler = dv.to_track_quat("-Z", "Y").to_euler()
        f = os.path.join(out, "%s_%03d.png" % (tag, a))
        s.render.filepath = f
        bpy.ops.render.render(write_still=True)
        files.append(os.path.basename(f))
    print("BW: render", json.dumps(files))


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs, baked = build_in_blender()
    placed = assemble(objs)
    render(placed, "p9")
    render(placed, "p9head", angles=(0, 35, 90, 180), dist=0.75, zc=0.685)
    render(placed, "p9low", angles=(35, 125), dist=0.95, zc=0.2)
    total = {n: sum(len(zv["i"]) // 3 for zv in z.values()) for n, z in baked.items()}
    print("BW: tris", json.dumps(total), "body_one_of_each", sum(total.values()))
    data = {n: pack_part(z) for n, z in baked.items()}
    js = ("// GENERATED by features/kampung-quest-hero-model/models/kq-hero-body/kq-hero-body_model.py (Blender) - DO NOT EDIT, regenerate it\n"
          "// Kampung Quest hero body parts: per part and colour zone, base64 typed arrays (p int16 x1e-4, g int16 x3e-5,\n"
          "// u uint16 / 65535, i uint16 indices). Axes are the game's; origins are the rig joints.\n"
          "(function (KQ) {\n  \"use strict\";\n  const F = (KQ.Figures = KQ.Figures || {});\n"
          "  F.HeroBodyData = %s;\n})((window.KQ = window.KQ || {}));\n" % json.dumps({"v": 1, "dims": D, "parts": data, "headR": head_radius_table()}, separators=(",", ":")))
    path = os.path.join(os.environ.get("BW_OUT", "."), "hero-body-data.js")
    with open(path, "w") as fh:
        fh.write(js)
    print("BW: data_js", os.path.getsize(path), "bytes")
    print("BW: job_times", round(time.time() - T0, 1), "s")


if __name__ == "__main__":
    if "--selftest" in sys.argv or bpy is None:
        selftest()
    else:
        main()
