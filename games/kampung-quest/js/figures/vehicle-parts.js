/* ============================================================================
 * FILE: vehicle-parts.js
 * PURPOSE: Kampung Quest — small geometry helpers shared by the bicycle, the taxi sign and the helmet
 *          (F.VehicleParts): painted boxes, rods between two points, drums, lenses, bent tubes, half rings, the
 *          spoked wheel and the ground blob shadow every vehicle stands on. Every piece comes back painted (vertex
 *          colour, atlas white strip) so a whole bicycle merges into a handful of draw calls. The cars, the lorry,
 *          the bus and the motorcycle are traced Blender models (vehicle-traced.js) and need none of the shapes.
 *          Vehicle local frame: faces +z, left is +x, y up, the origin on the ground in the middle of the wheelbase.
 * BUSINESS CONTEXT: AC-R8 (realism round) and AC-P14 (playability round: better models, same draw budget),
 *   features/kampung-quest-playability/requirements.md.
 * DEPENDENCIES: KQ.Figures.Geo (geometry.js); THREE.
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicles-all.spec.mjs (builds every vehicle).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = F.Geo;
  const PI = Math.PI;
  const UP = new THREE.Vector3(0, 1, 0);
  const TYRE = "#17181b";
  /**
   * Level of detail for the geometry built next (1 = full; the low quality tier builds its vehicles at about
   * 0.55, fewer segments on every curve, so a car stays near 8k triangles). Set with setDetail, read by seg().
   */
  const LOD = { k: 1 };

  /** A segment count scaled by the current level of detail, never below `min`. */
  const seg = (n, min) => Math.max(min || 3, Math.round(n * LOD.k));

  /** Build the next geometries at this level of detail (1 full, under 1 fewer segments); returns the old one. */
  function setDetail(k) {
    const old = LOD.k;
    LOD.k = Number.isFinite(k) ? Math.max(0.3, Math.min(1, k)) : 1;
    return old;
  }

  /**
   * Run `fn` with the level of detail of a tier (`low` = the low tier's 0.55, else full), then put the old
   * level back even if `fn` throws, so one failed build never leaves every later vehicle at the wrong detail.
   * @param {boolean} low whether to build at the low tier's detail
   * @param {Function} fn builds the geometry; its value is returned
   */
  function withDetail(low, fn) {
    const old = setDetail(low ? 0.55 : 1);
    try {
      return fn();
    } finally {
      setDetail(old);
    }
  }

  /** Paint a geometry one flat colour as it is (no sRGB conversion, to match the world's materials). */
  function paint(g, hex) {
    G.paint(g, "#ffffff");
    const c = new THREE.Color(hex).convertSRGBToLinear();
    const col = g.attributes.color;
    for (let i = 0; i < col.count; i += 1) col.setXYZ(i, c.r, c.g, c.b);
    return g;
  }

  /** A painted rounded box of size w, h, d centred on p, optionally turned (rx, ry, rz). */
  function block(w, h, d, p, hex, rot) {
    const r = Math.min(0.04, w / 3, h / 3, d / 3);
    const g = LOD.k < 0.7 ? new THREE.BoxGeometry(w, h, d) : G.roundedBox(w, h, d, r, 1);
    return G.place(paint(g, hex), p, rot || [0, 0, 0]);
  }

  /** A painted cylinder (round rod) of radius r between two 3D points a and b. */
  function rod(a, b, r, hex, sides) {
    const from = new THREE.Vector3(a[0], a[1], a[2]);
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const g = paint(new THREE.CylinderGeometry(r, r, dir.length(), seg(sides || 8, 4), 1), hex);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
    g.translate(from.x + dir.x / 2, from.y + dir.y / 2, from.z + dir.z / 2);
    return g;
  }

  /** A painted cylinder of radius r, length len, lying along an axis ("x" | "y" | "z"), centred on p. */
  function drum(axis, r, len, p, hex, sides) {
    const g = paint(new THREE.CylinderGeometry(r, r, len, seg(sides || 10, 6), 1), hex);
    if (axis === "x") g.rotateZ(PI / 2);
    if (axis === "z") g.rotateX(PI / 2);
    return g.translate(p[0], p[1], p[2]);
  }

  /** A painted ellipsoid (lamp lens, mirror shell, saddle, headlight cowl) of size w, h, d centred on p. */
  function lens(w, h, d, p, hex, rot, segs) {
    const n = seg(segs || 8, 6);
    const g = new THREE.SphereGeometry(0.5, n, Math.max(6, Math.round(n * 0.6)));
    return G.place(paint(g, hex), p, rot || [0, 0, 0], [w, h, d]);
  }

  /** A painted round tube of radius r swept smoothly through 3D points (handlebars, frame bends, an exhaust). */
  function bent(points, r, hex, segs) {
    const curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    );
    return paint(new THREE.TubeGeometry(curve, seg(segs || 10, 4), r, seg(6, 4), false), hex);
  }

  /** Half a ring (the upper half of a thin torus in the y-z plane) of radius r round (y, z), at side x. */
  function halfRing(x, y, z, r, thick, hex) {
    const g = new THREE.TorusGeometry(r, thick, seg(5, 3), seg(14, 8), PI).rotateY(PI / 2);
    return paint(g, hex).translate(x, y, z);
  }

  /**
   * Tag a geometry's material class (the aSkin attribute every painted piece carries; the vehicles' trim shader,
   * vehicle-mats.js, reads it): 0 matte plastic, 1 satin, 2 gloss black, 3 chrome / alloy, 4 rubber, 5 clear
   * lens; 10+ lamps that light up (see F.VehicleMats.CLS).
   */
  function tag(g, cls) {
    const a = g.attributes.aSkin;
    for (let i = 0; i < a.count; i += 1) a.setX(i, cls);
    return g;
  }

  /**
   * A bicycle wheel: a treaded tyre, a deep rim, a hub with flanges and 16 spokes laced from the two flanges
   * to alternate points of the rim (so they cross like a real wheel's).
   */
  function spokedWheel(r, thick, width) {
    const tyre = new THREE.TorusGeometry(r - thick, thick, seg(6, 4), seg(28, 14)).rotateY(PI / 2);
    const parts = [
      tag(G.place(paint(tyre, TYRE), [0, 0, 0], [0, 0, 0], [width / (2 * thick), 1, 1]), 4),
    ];
    const rimR = r - thick * 2;
    parts.push(
      tag(
        paint(new THREE.TorusGeometry(rimR, 0.012, 4, seg(28, 14)).rotateY(PI / 2), "#c4c8ce"),
        3,
      ),
    );
    parts.push(drum("x", 0.018, width * 1.6, [0, 0, 0], "#9aa0a8", 8));
    [-1, 1].forEach((s) => parts.push(drum("x", 0.03, 0.008, [s * 0.03, 0, 0], "#b8bdc4", 10)));
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * PI * 2;
      const s = i % 2 ? 1 : -1;
      const hub = [s * 0.03, Math.sin(a + 0.5) * 0.028, Math.cos(a + 0.5) * 0.028];
      parts.push(rod(hub, [0, Math.sin(a) * rimR, Math.cos(a) * rimR], 0.0035, "#dfe2e6", 3));
    }
    return G.merge(parts);
  }

  /** A soft round shadow texture (drawn once; a canvas, so it works from file:// too). */
  function blobTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, "rgba(0,0,0,0.55)");
    g.addColorStop(0.6, "rgba(0,0,0,0.3)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  /**
   * The ground blob under a vehicle (w across, d along): a flat quad with the soft shadow, drawn just above
   * the ground so the tyres read as standing on it even where the sun's shadow does not reach. Shared material.
   */
  function blob(w, d) {
    if (!blob.mat) {
      blob.mat = new THREE.MeshBasicMaterial({
        map: blobTexture(),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), blob.mat);
    m.position.y = 0.012;
    m.name = "blob";
    m.renderOrder = 1;
    return m;
  }

  F.VehicleParts = {
    withDetail,
    paint,
    tag,
    block,
    rod,
    drum,
    lens,
    bent,
    halfRing,
    spokedWheel,
    blob,
  };
})((window.KQ = window.KQ || {}));
