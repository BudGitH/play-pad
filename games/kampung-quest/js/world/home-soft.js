/* ============================================================================
 * FILE: home-soft.js
 * PURPOSE: Soft, rounded furniture geometry for the hero's home (KQ.WorldParts.HomeSoft): rounded
 *          boxes (puffy cushions, mattresses, bevelled table tops), ellipsoid pillows with a dent, a
 *          draped duvet, tapered legs, capsule bolsters, and the contact shadows under furniture.
 *          Every piece merges into the home's Batch with per-vertex colour (a soft tint variation and
 *          a baked "ambient occlusion" that darkens the base and the undersides), so the whole set
 *          stays a handful of draw calls.
 * BUSINESS CONTEXT: PLAY-016 H3, owner feedback: "make it softer, more realistic" (the first boxes
 *   read as hard blocks).
 * DEPENDENCIES: geo.js (Batch buckets, compose, worldUV), canvas.js (the shadow blob texture).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const cache = new Map();
  const tmpC = new THREE.Color();
  const tmpN = new THREE.Matrix3();
  const out = [0, 0];

  /** A geometry built once per key; kept as plain triangles (non-indexed) with normals. */
  function keep(key, make) {
    if (!cache.has(key)) {
      const g = make();
      cache.set(key, g.index ? g.toNonIndexed() : g);
    }
    return cache.get(key);
  }

  /** The vertex lines of one axis of a rounded box: a flat middle and two bevels of a few steps. */
  function lines(half, r) {
    const i = half - r;
    return [-half, -i - r * 0.45, -i, i, i + r * 0.45, half];
  }

  /** Rounded box geometry of size w x h x d with corner radius r (the surface is pushed out from the inner box). */
  function roundedBox(w, h, d, r) {
    const g = new THREE.BoxGeometry(w, h, d, 5, 5, 5);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const L = [lines(w / 2, r), lines(h / 2, r), lines(d / 2, r)];
    const half = [w / 2, h / 2, d / 2];
    const dim = [w, h, d];
    for (let v = 0; v < p.count; v += 1) {
      const c = [0, 0, 0];
      const q = [p.getX(v), p.getY(v), p.getZ(v)];
      for (let a = 0; a < 3; a += 1) {
        q[a] = L[a][Math.round((q[a] / dim[a] + 0.5) * 5)];
        c[a] = Math.max(-(half[a] - r), Math.min(half[a] - r, q[a]));
      }
      const dx = q[0] - c[0];
      const dy = q[1] - c[1];
      const dz = q[2] - c[2];
      const len = Math.hypot(dx, dy, dz) || 1;
      p.setXYZ(v, c[0] + (dx / len) * r, c[1] + (dy / len) * r, c[2] + (dz / len) * r);
      n.setXYZ(v, dx / len, dy / len, dz / len);
    }
    return g;
  }

  /** A pillow: a squashed sphere (unit size) with a soft dent on top. */
  function pillow() {
    const g = new THREE.SphereGeometry(0.5, 16, 10);
    const p = g.attributes.position;
    for (let v = 0; v < p.count; v += 1) {
      const x = p.getX(v);
      const z = p.getZ(v);
      const y = p.getY(v);
      const dent = y > 0 ? 0.12 * Math.exp(-(x * x + z * z) / 0.05) : 0;
      p.setY(v, y - dent * (y / 0.5));
    }
    g.computeVertexNormals();
    return g;
  }

  /**
   * A draped cover (unit length x 1 wide): a thin slab whose sides and foot hang down in soft folds, a gentle
   * wave across the top. `sag` is how far the edges hang (in the slab's own units).
   */
  function duvet(len, wid, sag, hump) {
    const g = new THREE.BoxGeometry(len, 0.1, wid, 18, 1, 12);
    const p = g.attributes.position;
    for (let v = 0; v < p.count; v += 1) {
      const nx = p.getX(v) / (len / 2);
      const nz = p.getZ(v) / (wid / 2);
      const side = Math.max(0, Math.abs(nz) - 0.8) / 0.2;
      const foot = Math.max(0, nx - 0.82) / 0.18;
      const fold = 1 + 0.35 * Math.sin(nx * 11 + nz * 3);
      const drop = (Math.pow(side, 1.7) + Math.pow(foot, 1.7)) * sag * fold;
      const bulge =
        0.025 * Math.cos(nz * 1.4) * Math.cos(nx * 1.2) + 0.012 * Math.sin(nx * 8 + nz * 5);
      const up = hump
        ? hump *
          Math.exp(-nz * nz * 2.2) *
          Math.min(1, (nx + 1) * 1.6) *
          (1 - Math.max(0, nx - 0.7) * 2)
        : 0;
      p.setY(v, p.getY(v) - drop + bulge + Math.max(0, up));
      p.setZ(v, p.getZ(v) * (1 + 0.04 * Math.pow(side, 2)));
    }
    g.computeVertexNormals();
    return g;
  }

  /** A deterministic soft hash noise in 0..1 from a world position. */
  function noise(x, y, z) {
    const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    return s - Math.floor(s);
  }

  const pt = [0, 0];
  /** Transform vertex `i` (uv `t`) of g by the matrix, bake its soft shade, and push it into the bucket; sets `pt` to its (x, z). */
  function pushVertex(B, g, i, t, V) {
    const pa = g.attributes.position.array;
    const na = g.attributes.normal.array;
    const e = V.e;
    const ne = V.ne;
    const px = e[0] * pa[i] + e[4] * pa[i + 1] + e[8] * pa[i + 2] + e[12];
    const py = e[1] * pa[i] + e[5] * pa[i + 1] + e[9] * pa[i + 2] + e[13];
    const pz = e[2] * pa[i] + e[6] * pa[i + 1] + e[10] * pa[i + 2] + e[14];
    let nx = ne[0] * na[i] + ne[3] * na[i + 1] + ne[6] * na[i + 2];
    let ny = ne[1] * na[i] + ne[4] * na[i + 1] + ne[7] * na[i + 2];
    let nz = ne[2] * na[i] + ne[5] * na[i + 1] + ne[8] * na[i + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    const ao = 0.72 + 0.28 * Math.min(1, Math.max(0, (py - V.floor) / 0.2));
    const k =
      ao * (ny < -0.35 ? 0.8 : 1) * (1 - V.tint / 2 + V.tint * noise(px * 3, py * 3, pz * 3));
    B.pos.push(px, py, pz);
    B.nor.push(nx, ny, nz);
    if (V.sc) {
      P.worldUV(px, py, pz, nx, ny, nz, V.sc, out);
      B.uv.push(out[0], out[1]);
    } else B.uv.push(V.uv ? V.uv[t] : 0, V.uv ? V.uv[t + 1] : 0);
    B.col.push(V.base.r * k, V.base.g * k, V.base.b * k);
    pt[0] = px;
    pt[1] = pz;
  }

  /** Append a geometry to a bucket with a matrix and a per-vertex colour (tint + baked occlusion). */
  function append(K, key, g, m, color, o) {
    const B = K.B.bucket(key);
    const V = {
      e: m.elements,
      ne: tmpN.getNormalMatrix(m).elements,
      sc: K.B.uvScales[key],
      uv: g.attributes.uv ? g.attributes.uv.array : null,
      base: tmpC.set(color === undefined ? 0xffffff : color).clone(),
      tint: o && o.tint !== undefined ? o.tint : 0.06,
      floor: o && o.floor ? o.floor : 0,
    };
    const first = B.pos.length / 3;
    const n = g.attributes.position.array.length;
    const r = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0, t = 0; i < n; i += 3, t += 2) {
      pushVertex(B, g, i, t, V);
      r[0] = Math.min(r[0], pt[0]);
      r[1] = Math.max(r[1], pt[0]);
      r[2] = Math.min(r[2], pt[1]);
      r[3] = Math.max(r[3], pt[1]);
    }
    const ext = Math.max(r[1] - r[0], r[3] - r[2]);
    B.prims.push({ first, count: n / 3, cx: (r[0] + r[1]) / 2, cz: (r[2] + r[3]) / 2, ext });
  }

  /** Place geometry at local (x, y, z) with rotation (y yaw or an Euler array) and scale. */
  function put(K, key, g, at, color, o) {
    const s = at.s || [1, 1, 1];
    const m = P.compose(at.x + K.ox, at.y, at.z + K.oz, at.rot || 0, s[0], s[1], s[2]);
    append(K, key, g, m.clone(), color, o);
  }

  /** A rounded box by min / max corners (local), radius r. */
  function rbox(K, key, b, r, color, o) {
    const w = b[3] - b[0];
    const h = b[4] - b[1];
    const d = b[5] - b[2];
    const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
    const g = keep("rb" + [w, h, d, rr].map((v) => v.toFixed(3)).join(","), () =>
      roundedBox(w, h, d, rr),
    );
    const at = {
      x: (b[0] + b[3]) / 2,
      y: (b[1] + b[4]) / 2,
      z: (b[2] + b[5]) / 2,
      rot: o && o.rot,
    };
    put(K, key, g, at, color, o);
  }

  /** A tapered leg / post from y0 to y1 at (x, z), radius r0 at the bottom, r1 at the top. */
  function leg(K, key, x, z, y0, y1, r0, r1, color) {
    const g = keep("leg" + r0 + "," + r1, () => new THREE.CylinderGeometry(r1, r0, 1, 8));
    put(K, key, g, { x, y: (y0 + y1) / 2, z, s: [1, y1 - y0, 1] }, color, { tint: 0.04 });
  }

  /** A capsule (bolster, rolled arm, handle) of length len and radius r centred at c, lying along `axis` ("x", "y" or "z"). */
  function bolster(K, key, c, len, r, color, axis) {
    const g = keep(
      "cap" + r + "," + len,
      () => new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 5, 12),
    );
    const rot = axis === "z" ? [Math.PI / 2, 0, 0] : axis === "y" ? 0 : [0, 0, Math.PI / 2];
    put(K, key, g, { x: c[0], y: c[1], z: c[2], rot }, color);
  }

  /** An ellipsoid (cushion / pillow) centred at c with the radii sz = [w, h, d]. */
  function pillowAt(K, key, c, sz, color, rot) {
    put(
      K,
      key,
      keep("pillow", pillow),
      { x: c[0], y: c[1], z: c[2], rot: rot || 0, s: sz },
      color,
      { tint: 0.07 },
    );
  }

  /** The draped cover over a bed: top at y, from (x0, z0) to (x1, z1). */
  function cover(K, key, b, sag, color, hump) {
    const len = b[3] - b[0];
    const wid = b[5] - b[2];
    const g = keep("duvet" + len.toFixed(2) + wid.toFixed(2) + sag + (hump || 0), () =>
      duvet(len, wid, sag, hump),
    );
    put(K, key, g, { x: (b[0] + b[3]) / 2, y: b[1], z: (b[2] + b[5]) / 2 }, color, {
      tint: 0.09,
      floor: 0.3,
    });
  }

  /** Remember a contact shadow under a piece (local rect, grown a little); drawn as one mesh by `shadows`. */
  function shade(K, x0, z0, x1, z1) {
    (K.shades = K.shades || []).push([x0, z0, x1, z1]);
  }

  let blob = null;
  /** One soft dark blob texture (made once). */
  function blobTexture() {
    if (blob) return blob;
    const c = P.Canvas.canvas(64, 64);
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    grad.addColorStop(0, "rgba(0,0,0,0.55)");
    grad.addColorStop(0.6, "rgba(0,0,0,0.28)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    blob = P.Canvas.tex(c, true);
    return blob;
  }

  /** Two triangles (positions and uvs) for one blob rectangle. */
  function blobQuad(K, r, pos, uv) {
    const gx = (r[2] - r[0]) * 0.18 + 0.08;
    const gz = (r[3] - r[1]) * 0.18 + 0.08;
    const a = [r[0] - gx + K.ox, r[1] - gz + K.oz, r[2] + gx + K.ox, r[3] + gz + K.oz];
    const y = 0.024;
    pos.push(
      a[0],
      y,
      a[1],
      a[0],
      y,
      a[3],
      a[2],
      y,
      a[1],
      a[2],
      y,
      a[1],
      a[0],
      y,
      a[3],
      a[2],
      y,
      a[3],
    );
    uv.push(0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1);
  }

  /** One mesh of soft blobs for every `shade` rectangle (a single draw call), added to `group`. */
  function shadows(K, group) {
    const list = K.shades || [];
    if (!list.length) return null;
    const pos = [];
    const uv = [];
    list.forEach((r) => blobQuad(K, r, pos, uv));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const mat = new THREE.MeshBasicMaterial({
      map: blobTexture(),
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = "contactShadows";
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    group.add(mesh);
    return mesh;
  }

  P.HomeSoft = { put, rbox, leg, bolster, pillowAt, cover, shade, shadows, roundedBox };
})((window.KQ = window.KQ || {}));
