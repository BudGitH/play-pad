// Kampung Quest — the prayer mat (sejadah) as ONE mesh: a padded slab with round corners and edges, a
// painted canvas texture (border band, mihrab arch, field pattern) and fringe tassels at both short
// ends, all in one geometry and one material = one draw call. Local axes: +z is the head end (where the
// forehead goes), x across, y up; the origin is the mat's centre on the floor.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const SIZE = () => KQ.Sim.PrayerMat.SIZE;
  const TEX_W = 384;
  const TEX_H = 630;
  const STRANDS = 17;
  /** The radius of the rounded corners (m) and the steps in each. */
  const CORNER = 0.03;
  const CORNER_STEPS = 4;
  /**
   * Paving, road paint and carpets are drawn pulled toward the camera (polygonOffset, up to -4), so seen from a few
   * metres away they won over a mat lying a centimetre above them and it flickered. The mat is pulled one more.
   */
  const ON_TOP = { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 };

  /** Push a quad (two triangles) of four vertex indices a, b, c, d (counter-clockwise from above). */
  function quad(idx, a, b, c, d) {
    idx.push(a, b, c, a, c, d);
  }

  /** Add one vertex (position, normal, uv) and return its index. */
  function vert(g, x, y, z, n, u, v) {
    g.pos.push(x, y, z);
    g.nor.push(n[0], n[1], n[2]);
    g.uv.push(u, v);
    return g.pos.length / 3 - 1;
  }

  /** The outline of the mat at an inset, anticlockwise seen from below, with rounded corners: [x, z, nx, nz]. */
  function outline(inset) {
    const s = SIZE();
    const r = CORNER - inset;
    const pts = [];
    [
      [-1, -1, Math.PI],
      [1, -1, Math.PI * 1.5],
      [1, 1, 0],
      [-1, 1, Math.PI / 2],
    ].forEach(function (c) {
      for (let i = 0; i <= CORNER_STEPS; i += 1) {
        const a = c[2] + (i / CORNER_STEPS) * (Math.PI / 2);
        const n = [Math.cos(a), Math.sin(a)];
        pts.push([
          c[0] * (s.width / 2 - CORNER) + n[0] * r,
          c[1] * (s.length / 2 - CORNER) + n[1] * r,
          n[0],
          n[1],
        ]);
      }
    });
    return pts;
  }

  /** A ring of vertices round the mat at a height and inset; `nUp` tips its normals from sideways (0) to up (1). */
  function ring(g, inset, y, nUp, uvOf) {
    const side = Math.sqrt(1 - nUp * nUp);
    return outline(inset).map(function (p) {
      const uv = uvOf(p[0], p[1]);
      return vert(g, p[0], y, p[1], [p[2] * side, nUp, p[3] * side], uv[0], uv[1]);
    });
  }

  /** Join two rings with quads (the padded edge). */
  function band(idx, a, b) {
    for (let i = 0; i < a.length; i += 1) {
      const j = (i + 1) % a.length;
      quad(idx, a[i], a[j], b[j], b[i]);
    }
  }

  /** One fringe cord: a small ridge that hangs over the padded end at `sz` (+1 head, -1 foot) and lies on the floor. */
  function strand(g, idx, x, sz) {
    const s = SIZE();
    const z0 = sz * (s.length / 2 - 0.004);
    const z1 = z0 + sz * s.tassel;
    const row = (z, y, w, dx) =>
      [-w, 0, w].map((q) =>
        vert(
          g,
          x + dx + q,
          q ? y : y + 0.007,
          z,
          [q ? Math.sign(q) * 0.7 : 0, q ? 0.7 : 1, 0],
          0.012,
          0.5,
        ),
      );
    const splay = x * 0.12;
    const rows = [row(z0, s.thick * 0.5, 0.005, 0), row(z0 + sz * 0.02, 0.004, 0.006, splay * 0.3), row(z1, 0.002, 0.008, splay)]; // prettier-ignore
    for (let i = 0; i < 2; i += 1)
      for (let k = 0; k < 2; k += 1) {
        const [a, b, c, d] = [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]];
        if (sz > 0) quad(idx, a, d, c, b);
        else quad(idx, a, b, c, d);
      }
  }

  /** The padded slab: [inset, height as a share of the thickness, how far the normal tips up]. */
  const PROFILE = [
    [0.02, 1, 1],
    [0.009, 0.93, 0.8],
    [0.002, 0.72, 0.4],
    [0, 0.4, 0],
    [0.004, 0, 0],
  ];

  /** Build the slab (and, with `tassels`, the fringe at both ends) as one BufferGeometry. */
  function geometry(tassels) {
    const s = SIZE();
    const g = { pos: [], nor: [], uv: [] };
    const idx = [];
    const uvTop = (x, z) => [x / s.width + 0.5, z / s.length + 0.5];
    const rings = PROFILE.map((p) => ring(g, p[0], s.thick * p[1], p[2], uvTop));
    for (let i = 1; i < rings[0].length - 1; i += 1)
      idx.push(rings[0][0], rings[0][i + 1], rings[0][i]);
    for (let i = 1; i < rings.length; i += 1) band(idx, rings[i - 1], rings[i]);
    if (tassels) addFringe(g, idx);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(g.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(g.nor, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(g.uv, 2));
    geo.setIndex(idx);
    return geo;
  }

  /** The strands at both short ends. */
  function addFringe(g, idx) {
    const s = SIZE();
    for (let i = 0; i < STRANDS; i += 1) {
      const x = ((i + 0.5) / STRANDS - 0.5) * (s.width - 0.03);
      strand(g, idx, x, 1);
      strand(g, idx, x, -1);
    }
  }

  /** Repaint the canvas texture for a spec. */
  function repaint(mesh, spec) {
    const c = mesh.userData.canvas.getContext("2d");
    F.PrayerMatPaint.paint(c, TEX_W, TEX_H, spec);
    mesh.material.map.needsUpdate = true;
  }

  /** Build the mat mesh for a spec (cleaned by the caller). */
  function build(spec) {
    const canvas = document.createElement("canvas");
    canvas.width = TEX_W;
    canvas.height = TEX_H;
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial(Object.assign({ map: tex, roughness: 0.96, metalness: 0 }, ON_TOP)); // prettier-ignore
    const mesh = new THREE.Mesh(geometry(spec.tassels), mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true; // a thin line of shade at its edge: it lies ON the floor
    mesh.name = "prayerMat";
    mesh.frustumCulled = true;
    mesh.userData = { canvas, spec: Object.assign({}, spec) };
    repaint(mesh, spec);
    return mesh;
  }

  /** Show another spec on an existing mesh (the geometry changes only when the tassels do). */
  function restyle(mesh, spec) {
    if (mesh.userData.spec.tassels !== spec.tassels) {
      mesh.geometry.dispose();
      mesh.geometry = geometry(spec.tassels);
    }
    mesh.userData.spec = Object.assign({}, spec);
    repaint(mesh, spec);
  }

  /** Free the GPU memory of a mat that is gone. */
  function dispose(mesh) {
    mesh.geometry.dispose();
    mesh.material.map.dispose();
    mesh.material.dispose();
  }

  F.PrayerMatMesh = { build, restyle, dispose, geometry };
})((window.KQ = window.KQ || {}));
