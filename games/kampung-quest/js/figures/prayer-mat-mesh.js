// Kampung Quest — the prayer mat (sejadah) as ONE mesh: a slightly thick slab with a soft edge, a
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

  /** A ring of four corner vertices (order: -x-z, +x-z, +x+z, -x+z) at a height and inset. */
  function ring(g, inset, y, nUp, uvOf) {
    const s = SIZE();
    const hx = s.width / 2 - inset;
    const hz = s.length / 2 - inset;
    return [
      [-hx, -hz],
      [hx, -hz],
      [hx, hz],
      [-hx, hz],
    ].map((c) => {
      const out = [Math.sign(c[0]) * (1 - nUp), nUp, Math.sign(c[1]) * (1 - nUp)];
      const uv = uvOf(c[0], c[1]);
      return vert(g, c[0], y, c[1], out, uv[0], uv[1]);
    });
  }

  /** Join two rings with four quads (the soft edge, then the side wall). */
  function band(idx, a, b) {
    for (let i = 0; i < 4; i += 1) {
      const j = (i + 1) % 4;
      quad(idx, a[i], a[j], b[j], b[i]);
    }
  }

  /** One fringe strand: a thin flat quad lying outward from the short end at `sz` (+1 head, -1 foot). */
  function strand(g, idx, x, sz) {
    const s = SIZE();
    const z0 = (sz * s.length) / 2 - sz * 0.004;
    const z1 = z0 + sz * s.tassel;
    const y = 0.004;
    const splay = x * 0.12;
    const up = [0, 1, 0];
    const a = vert(g, x - 0.0055, y, z0, up, 0.012, 0.5);
    const b = vert(g, x + 0.0055, y, z0, up, 0.012, 0.5);
    const c = vert(g, x + 0.0055 + splay, y, z1, up, 0.012, 0.5);
    const d = vert(g, x - 0.0055 + splay, y, z1, up, 0.012, 0.5);
    if (sz > 0) quad(idx, a, d, c, b);
    else quad(idx, a, b, c, d);
  }

  /** Build the slab (and, with `tassels`, the fringe at both ends) as one BufferGeometry. */
  function geometry(tassels) {
    const s = SIZE();
    const g = { pos: [], nor: [], uv: [] };
    const idx = [];
    const uvTop = (x, z) => [x / s.width + 0.5, z / s.length + 0.5];
    const uvEdge = (x, z) => [x < 0 ? 0.004 : 0.996, z < 0 ? 0.002 : 0.998];
    const top = ring(g, 0.007, s.thick, 1, uvTop);
    const edge = ring(g, 0, s.thick * 0.45, 0.7, uvEdge);
    const foot = ring(g, 0, 0, 0.3, uvEdge);
    quad(idx, top[0], top[3], top[2], top[1]);
    band(idx, top, edge);
    band(idx, edge, foot);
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
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96, metalness: 0 });
    const mesh = new THREE.Mesh(geometry(spec.tassels), mat);
    mesh.receiveShadow = true;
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
