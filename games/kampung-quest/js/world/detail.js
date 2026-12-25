/* Kampung Quest — the detail layer (KQ.WorldParts.Detail): contact shadows (soft AO blobs
   under every prop/pillar from the collider list; parked vehicles are runtime meshes with their
   own cast shadow, not part of this list), road wear (tyre tracks, patches, kerb dirt, drains,
   manholes) and a distant skyline ring. Street clutter (pots, bollards, hedges) lives in
   clutter.js. Each kind is one draw call. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const SKIP = new Set([
    "edge",
    "lib",
    "lib-glass",
    "shop-back",
    "clinic-glass",
    "stalls",
    "screen",
    "fence",
    "mosque-wall",
  ]);

  /**
   * Translucent, depth-write-off material with polygon offset so ground decals sit on the road
   * without z-fighting.
   */
  function decalMat(map, opacity) {
    return new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
  }
  const flat = () =>
    P.cached("flatPlane", () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));

  /** Soft contact shadows under everything that stands on the ground. */
  function contactShadows(group, colliders, heightAt, extra) {
    const list = [];
    colliders.forEach((c) => {
      if (SKIP.has(c.kind)) return;
      const w = c.maxX - c.minX;
      const d = c.maxZ - c.minZ;
      if (w * d > 60) return;
      const pad = c.kind === "tree" ? 1.6 : 0.7;
      const x = (c.minX + c.maxX) / 2;
      const z = (c.minZ + c.maxZ) / 2;
      list.push({ x, y: heightAt(x, z) + 0.025, z, sx: w + pad, sy: 1, sz: d + pad });
    });
    extra.forEach((e) =>
      list.push({ x: e.x, y: heightAt(e.x, e.z) + 0.025, z: e.z, sx: e.w, sy: 1, sz: e.d }),
    );
    const im = P.instanced(flat(), decalMat(P.Patterns2.blob(), 1), list, {
      cast: false,
      receive: false,
    });
    im.name = "contactShadows";
    im.renderOrder = 1;
    group.add(im);
  }

  /** Tyre wear, patches, kerb grime, drains and manholes on the carriageways. */
  function roadWear(B, L) {
    const r = P.rng(404);
    const H = Math.PI / 2;
    const b = L.bounds;
    for (let t = b.x0 - 40; t < L.road.x1; t += 7) {
      const ns = t < 112 && t > -112; // the N-S road is shorter than the E-W one
      [-2.2, -1.3, 1.3, 2.2].forEach((c) => {
        B.decal("grime", t + 3.5, 0.016, c, 7.4, 0.5, 0);
        if (ns) B.decal("grime", c, 0.017, t + 3.5, 7.4, 0.5, H);
      });
      const a = (r() - 0.5) * 5;
      const bb = t + r() * 6;
      if (r() < 0.35) B.decal("grime", bb, 0.018, a, 2 + r() * 2, 1 + r(), r(), 0x777777);
      if (r() < 0.35 && ns) B.decal("grime", a, 0.018, bb, 2 + r() * 2, 1 + r(), H + r(), 0x777777);
    }
    kerbGrime(B, L);
  }
  /**
   * Lay grime strips along both kerbs of the road, with storm drains and manhole covers along the
   * way.
   */
  function kerbGrime(B, L) {
    const e = 3.5 - 0.25;
    for (let t = L.bounds.x0 - 40; t < L.road.x1; t += 12) {
      const ns = t < 112 && t > -112;
      [-e, e].forEach((c) => {
        B.decal("grime", t + 6, 0.019, c, 12, 0.5, 0);
        if (ns) B.decal("grime", c, 0.019, t + 6, 12, 0.5, Math.PI / 2);
        if (Math.abs(t) > 8) drain(B, t + 2, c + Math.sign(c) * 0.02);
      });
      if (Math.abs(t) > 8) B.cyl("metal", t + 9, 0.013, 1.75, 0.35, 0.012, 20, 0x4a4c4e);
    }
  }
  /** Kerbside drain grating. */
  function drain(B, x, z) {
    B.box("dark", x, 0.012, z, 0.9, 0.012, 0.42, 0x2a2c2e);
    for (let k = 0; k < 6; k++)
      B.box("metal", x - 0.38 + k * 0.15, 0.02, z, 0.04, 0.01, 0.38, 0x55585b);
  }

  /** Haze uniforms shared by the skyline (fog colour copied in by the runtime each update). */
  const HAZE = { kqHazeCol: { value: new THREE.Color(0xcfe0ee) }, kqHaze: { value: 0.5 } };
  /**
   * Clone a material with fog off and a shader tweak that blends toward the shared haze colour
   * (distant skyline haze).
   */
  function hazeMaterial(base) {
    const m = base.clone();
    m.fog = false;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, HAZE);
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform vec3 kqHazeCol;\nuniform float kqHaze;",
        )
        .replace(
          "#include <dithering_fragment>",
          "gl_FragColor.rgb = mix( gl_FragColor.rgb, kqHazeCol, kqHaze );\n#include <dithering_fragment>",
        );
    };
    m.customProgramCacheKey = () => "kqHaze";
    m.userData.kqSkip = true; // keep the Surface patch from replacing the haze hook
    return m;
  }
  /** Set the haze colour (linear fog colour) and strength. */
  function setHaze(col, night) {
    HAZE.kqHazeCol.value.copy(col);
    HAZE.kqHaze.value = 0.56 - 0.21 * night;
  }

  /** The cheerful HDB pastels (cream, mint, peach, lemon, sky blue, blush) for the far blocks. */
  const PASTEL = [0xfff6e6, 0xcdeedd, 0xffd9c2, 0xfff0a8, 0xcfe4fa, 0xf8d6e4];

  /** A point `d` metres outside the playable rectangle, `u` (0..1) of the way round its perimeter, and the way it faces. */
  function aroundBounds(b, u, d) {
    const w = b.x1 - b.x0;
    const h = b.z1 - b.z0;
    const t = u * 2 * (w + h);
    if (t < w) return { x: b.x0 + t, z: b.z0 - d, face: 0 };
    if (t < w + h) return { x: b.x1 + d, z: b.z0 + (t - w), face: Math.PI / 2 };
    if (t < 2 * w + h) return { x: b.x1 - (t - w - h), z: b.z1 + d, face: 0 };
    return { x: b.x0 - d, z: b.z1 - (t - 2 * w - h), face: Math.PI / 2 };
  }

  /** Is this skyline spot in the water (the bay, the sea north of Pasir Ris), in the town or in front of the far shore's landmarks? */
  function inBay(at) {
    const { gelam: G, pasir: S } = P.LAYOUT;
    const strait = at.x > G.quay - 30 && at.x < G.far.x0 + 70;
    const Z = S.zone;
    const town = at.x > Z.x0 && at.x < Z.x1 + 25 && at.z < Z.z1 + 25;
    const L = P.LAYOUT.bounds; // Pasir Ris's own ring crosses the older towns: a tower stood in Gelam Bay's station
    const old = at.x > L.x0 - 40 && at.x < L.x1 && at.z > L.z0 - 40 && at.z < L.z1 + 40;
    return strait || town || old || (at.x > G.far.x0 && at.z < S.shore.north + 20);
  }

  /** A far block's geometry (town_set.py) with the far-window picture wrapped round it: 22 m and 12 floors a repeat. */
  function farGeometry(name) {
    const g = P.Env.geometry(name, { c: { wall: 0xffffff, band: 0xdcae86 } });
    const [p, n, uv] = ["position", "normal", "uv"].map((k) => g.attributes[k]);
    for (let i = 0; i < p.count; i += 1) {
      const side = Math.abs(n.getX(i)) > 0.5;
      const flat = Math.abs(n.getY(i)) > 0.5;
      uv.setXY(i, flat ? 0.02 : (side ? p.getZ(i) : p.getX(i)) / 11, flat ? 0.02 : p.getY(i) / 11);
    }
    return g;
  }

  /** Two rings of distant HDB slabs and point blocks round the whole town (rect, PLAY-018), hazed towards the fog colour. */
  function skyline(group, mats) {
    const r = P.rng(2024);
    const lists = { far_slab: [], far_point: [] };
    const ring = (b, n, d0, d1, tone) => {
      for (let i = 0; i < n; i++) {
        const at = aroundBounds(b, (i + r() * 0.8) / n, d0 + r() * (d1 - d0));
        const point = r() < 0.3;
        const c = 0.76 + r() * 0.24;
        const ry = at.face + (r() - 0.5) * 0.5;
        const s = 0.8 + r() * 0.45;
        const tint = new THREE.Color(PASTEL[Math.floor(r() * PASTEL.length)]);
        if (inBay(at)) continue;
        const o = { x: at.x, y: -1, z: at.z, ry, sx: s, sy: 0.75 + r() * 0.75, sz: 1 };
        lists[point ? "far_point" : "far_slab"].push(
          Object.assign(o, { color: tint.multiplyScalar(c * tone).getHex() }),
        );
      }
    };
    [P.LAYOUT.bounds, P.LAYOUT.pasir.zone].forEach((b) => {
      ring(b, 44, 60, 100, 0.95);
      ring(b, 60, 150, 230, 0.88);
    });
    const mat = mats.skyline.userData.far ? hazeMaterial(mats.skyline) : mats.skyline;
    mat.vertexColors = true;
    Object.keys(lists).forEach((k) => {
      const im = P.instanced(farGeometry(k), mat, lists[k], { cast: false, receive: false });
      im.name = "skyline";
      group.add(im);
    });
    mats.skyline = mat; // the night-glow fader drives the hazed clone
  }

  P.Detail = { contactShadows, roadWear, skyline, decalMat, flat, setHaze, HAZE };
})((window.KQ = window.KQ || {}));
