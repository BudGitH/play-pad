// Kampung Quest — humanoid body kit, part 2: shape builders. Smooth organic solids (elliptical
// tubes, ellipsoids, capsules) with vertex colours and UVs into the human atlas, merged by the
// part builders into one draw call per rig joint. Same vertex attributes as KQ.Figures.Geo, so
// Geo.merge joins them.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const H = (F.HShape = {});
  const TAU = Math.PI * 2;

  /** The human atlas is 512 x 768 px; regions in px [x, y, w, h] (y down). */
  H.SIZE = [512, 768];
  H.REGIONS = {
    htorso: [0, 0, 512, 256],
    hface: [0, 256, 512, 256],
    hthigh: [0, 512, 512, 128],
    hwhite: [0, 704, 512, 64],
    hskin: [0, 640, 128, 64],
    harms: [128, 640, 128, 64],
    hlegs: [256, 640, 128, 64],
    hear: [384, 640, 128, 64],
  };
  /**
   * Solid colours that are drawn as swatches of the atlas (hex -> region), set per spec by the part
   * builder: skin, sleeves and trousers then go through the SAME texture path as the printed face and
   * vest, so a face, an arm and a leg are exactly one tone under any lighting.
   */
  H.palette = {};
  /**
   * Level of detail: 1 for the heroes, lower for the neighbours (set per spec by F.humanParts from
   * `spec.detail`). Every tube / blob scales its segment and ring counts by it (never below 5 / 3).
   */
  H.detail = 1;
  /** A segment count scaled by the current level of detail. */
  H.n = (k) => Math.max(5, Math.round(k * H.detail));

  /** UV rectangle { u0, u1, v0 (bottom), v1 (top) } of a human atlas region. */
  H.uvBox = function (name) {
    const r = H.REGIONS[name];
    return {
      u0: r[0] / H.SIZE[0],
      u1: (r[0] + r[2]) / H.SIZE[0],
      v0: 1 - (r[1] + r[3]) / H.SIZE[1],
      v1: 1 - r[1] / H.SIZE[1],
    };
  };

  /**
   * Bake a flat colour into a geometry and point its UVs at a human atlas region (0..1 UVs are
   * remapped into it) or, with no region, at the white strip.
   */
  H.paint = function (g, hex, region) {
    const swatch = region ? null : H.palette[String(hex).toLowerCase()];
    if (swatch) return H.paint(g, "#ffffff", swatch);
    const n = g.attributes.position.count;
    const c = F.lin(hex);
    const col = new Float32Array(n * 3);
    const uv = g.attributes.uv.array;
    const b = H.uvBox(region || "hwhite");
    for (let i = 0; i < n; i += 1) {
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      uv[i * 2] = region ? b.u0 + uv[i * 2] * (b.u1 - b.u0) : 0.5;
      uv[i * 2 + 1] = region ? b.v0 + uv[i * 2 + 1] * (b.v1 - b.v0) : (b.v0 + b.v1) / 2;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSkin", new THREE.BufferAttribute(new Float32Array(n), 1));
    return g;
  };

  /** Triangles of a (rings x cols) grid, outward-facing for rings that go bottom to top. */
  function gridIndex(n, cols) {
    const idx = [];
    for (let j = 0; j < n - 1; j += 1) {
      for (let i = 0; i < cols - 1; i += 1) {
        const a = j * cols + i;
        idx.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
      }
    }
    return idx;
  }

  /** Point the normals of a pole ring (radius ~0) along +-y so the pole shades smoothly. */
  function fixPole(nrm, ring, cols, y) {
    for (let i = 0; i < cols; i += 1) nrm.setXYZ(ring * cols + i, 0, y, 0);
  }

  /** Average the seam column (first and last) normals of every ring so the seam shades smoothly. */
  function joinSeam(nrm, n, cols) {
    for (let j = 0; j < n; j += 1) {
      const a = j * cols;
      const b = a + cols - 1;
      const x = nrm.getX(a) + nrm.getX(b);
      const y = nrm.getY(a) + nrm.getY(b);
      const z = nrm.getZ(a) + nrm.getZ(b);
      const l = Math.hypot(x, y, z) || 1;
      nrm.setXYZ(a, x / l, y / l, z / l);
      nrm.setXYZ(b, x / l, y / l, z / l);
    }
  }

  /**
   * A closed-around tube through elliptical rings, bottom to top (a ring of radius 0 closes an end).
   * The angle runs from the back (u = 0) over the front (u = 0.5, +z) to the back again (u = 1);
   * v runs up with y, so a print drawn on its region wraps the body with the front in the middle.
   * @param {Array<{y:number,rx:number,rz:number,x?:number,z?:number}>} rings
   * @param {number} segs segments round
   * @param {string} hex colour @param {string} [region] atlas region for the UVs
   */
  H.tube = function (rings, segs0, hex, region, exact) {
    const n = rings.length;
    const segs = exact ? segs0 : H.n(segs0);
    const cols = segs + 1;
    const pos = new Float32Array(n * cols * 3);
    const uv = new Float32Array(n * cols * 2);
    const y0 = rings[0].y;
    const span = rings[n - 1].y - y0 || 1;
    for (let j = 0; j < n; j += 1) {
      const r = rings[j];
      for (let i = 0; i < cols; i += 1) {
        const a = -Math.PI + (TAU * i) / segs;
        const k = j * cols + i;
        pos.set([(r.x || 0) + r.rx * Math.sin(a), r.y, (r.z || 0) + r.rz * Math.cos(a)], k * 3);
        uv.set([i / segs, (r.y - y0) / span], k * 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(gridIndex(n, cols));
    g.computeVertexNormals();
    finishNormals(g, rings, cols);
    return H.paint(g, hex, region);
  };

  /** Smooth the seam and the pole rings of a tube. */
  function finishNormals(g, rings, cols) {
    const nrm = g.attributes.normal;
    const n = rings.length;
    joinSeam(nrm, n, cols);
    if (rings[0].rx < 1e-4) fixPole(nrm, 0, cols, -1);
    if (rings[n - 1].rx < 1e-4) fixPole(nrm, n - 1, cols, 1);
  }

  /**
   * An ellipsoid centred on the origin.
   * @param {number} rx @param {number} ry @param {number} rz radii
   * @param {number} segs round @param {number} rows bottom to top
   */
  H.blob = function (rx, ry, rz, segs, rows0, hex, region) {
    const rings = [];
    const rows = Math.max(3, Math.round(rows0 * H.detail));
    for (let j = 0; j <= rows; j += 1) {
      const t = (Math.PI * j) / rows;
      const s = j === 0 || j === rows ? 0 : Math.sin(t);
      rings.push({ y: -ry * Math.cos(t), rx: rx * s, rz: rz * s });
    }
    return H.tube(rings, segs, hex, region);
  };

  /**
   * Smooth the seams between separately built shells of one mesh (the head's front and back halves):
   * vertices at the same place with similar normals (cos > 0.6) get one averaged normal, so no
   * crease or lighting step shows where two pieces meet. Only the first `limit` fraction of the
   * vertices (the skull; ears and nose come after) is welded when `skull` < 1... all when 1.
   */
  H.weldNormals = function (g, tol) {
    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    const q = (v) => Math.round(v / (tol * 0.01));
    const cells = new Map();
    for (let i = 0; i < pos.count; i += 1) {
      const key = q(pos.getX(i)) + "," + q(pos.getY(i)) + "," + q(pos.getZ(i));
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(i);
    }
    cells.forEach((ids) => {
      if (ids.length < 2) return;
      ids.forEach((a) => {
        let x = 0,
          y = 0,
          z = 0;
        ids.forEach((b) => {
          const d =
            nrm.getX(a) * nrm.getX(b) + nrm.getY(a) * nrm.getY(b) + nrm.getZ(a) * nrm.getZ(b);
          if (d < 0.6) return;
          x += nrm.getX(b);
          y += nrm.getY(b);
          z += nrm.getZ(b);
        });
        const l = Math.hypot(x, y, z) || 1;
        nrm.setXYZ(a, x / l, y / l, z / l);
      });
    });
    return g;
  };

  /** Move / turn / scale a geometry (Euler xyz); returns it. */
  H.at = function (g, p, r, s) {
    return F.Geo.place(g, p, r, s);
  };

  /**
   * A capsule-like rod from point a to point b (each [x, y, z]) with radii ra and rb.
   */
  H.rod = function (a, b, ra, rb, segs, hex) {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    const rings = [
      { y: -ra * 0.9, rx: 0, rz: 0 },
      { y: 0, rx: ra, rz: ra },
      { y: len, rx: rb, rz: rb },
      { y: len + rb * 0.9, rx: 0, rz: 0 },
    ];
    const g = H.tube(rings, segs, hex);
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.normalize(),
    );
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(a[0], a[1], a[2]),
      q,
      new THREE.Vector3(1, 1, 1),
    );
    g.applyMatrix4(m);
    return g;
  };

  /** Scale the radii of a ring list by k (limb thickness per proportion set). */
  H.scaleRings = function (rings, k) {
    return rings.map((r) => ({ y: r.y, rx: r.rx * k, rz: r.rz * k, x: r.x, z: r.z }));
  };
})((window.KQ = window.KQ || {}));
