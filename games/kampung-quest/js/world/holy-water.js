/* ============================================================================
 * FILE: holy-water.js
 * PURPOSE: Moving water for Makkah (KQ.WorldParts.HolyWater): two plaza fountains with a tall centre jet,
 *          arcing jets, rippling basins and a ring of splash droplets; the oasis pond's ripples; the Zamzam
 *          taps' running streams. ALL of it is three draw calls for the whole city: one mesh of every water
 *          surface (ripple shader), one mesh of every jet and stream (flowing-packet shader), one Points
 *          cloud of droplets (parabolas computed in the vertex shader). Nothing is updated per frame in
 *          JavaScript except two uniforms (time, daylight).
 * BUSINESS CONTEXT: PLAY-018 owner request "if there's a fountain, water flows through it, fluid motion"
 *   (~2-3 draw calls each; here 3 in total).
 * HOW IT FITS: holy-makkah.js calls basins(c) for the stone; holy-world.js calls build(group) after the static
 *   batch and update(dt, night) from world.update. Fog is honoured (the shaders include three's fog chunks).
 * DEPENDENCIES: three.js ShaderMaterial, holy-kit.js (solid colliders).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const TAU = Math.PI * 2;
  /**
   * The plaza fountains (centres) in front of the Haram, and their stone. Their rims (collider ±3.7 m)
   * clear the souq kiosks' backs on the plaza's south edge (z -66.7), so the keepers stand free.
   */
  const FOUNTAINS = [
    { x: -18, z: -62.5 },
    { x: 18, z: -62.5 },
  ];
  const RIM_R = 3.6;
  const WATER_R = 3.3;
  const WATER_Y = 0.76;
  const POND = { x: -172, z: 106, r: 6.4, y: 0.095 };
  /** Zamzam taps: the spout positions (x, y, z) the streams fall from, down to the counter. */
  const ZAMZAM = { x: -22, z: -24 };
  const U = { time: { value: 0 }, light: { value: 1 } };

  /** Static stone of the fountains: a marble basin, a pedestal, a small bowl, and a collider. */
  function basins(c) {
    const B = c.B;
    FOUNTAINS.forEach(function (f) {
      B.cyl("marble", f.x, WATER_Y / 2, f.z, RIM_R, WATER_Y, 28, 0xf1ece0);
      B.cyl("marble", f.x, 0.8, f.z, 0.5, 1.6, 12, 0xf6f1e4);
      B.cyl("marble", f.x, 1.25, f.z, 1.0, 0.1, 16, 0xe6dfcd);
      P.HolyKit.solid(c.colliders, f.x - 3.7, f.z - 3.7, f.x + 3.7, f.z + 3.7, "fountain");
    });
  }

  /* ------------------------------ geometry ------------------------------ */

  /** A growing set of vertex arrays for one merged geometry. */
  const acc = () => ({ pos: [], a: [], b: [], c: [], idx: [], n: 0 });

  /** Water surfaces: a disc of `r` at (x, y, z); attribute aL = (local x, local z, splash ring radius). */
  function disc(g, x, y, z, r, ring) {
    const seg = 28;
    g.pos.push(x, y, z);
    g.a.push(0, 0, ring);
    for (let i = 0; i <= seg; i += 1) {
      const t = (i / seg) * TAU;
      g.pos.push(x + Math.cos(t) * r, y, z + Math.sin(t) * r);
      g.a.push(Math.cos(t) * r, Math.sin(t) * r, ring);
    }
    for (let i = 1; i <= seg; i += 1) g.idx.push(g.n, g.n + i, g.n + i + 1);
    g.n += seg + 2;
  }

  /** One flowing ribbon along `path(u)` (u 0..1), `width` wide in direction `off` {x, y, z}. */
  function ribbon(g, path, off, width, seed) {
    const N = 14;
    for (let i = 0; i <= N; i += 1) {
      const p = path(i / N);
      [-1, 1].forEach(function (side) {
        g.pos.push(
          p.x + off.x * width * side * 0.5,
          p.y + off.y * width * side * 0.5,
          p.z + off.z * width * side * 0.5,
        );
        g.a.push(i / N);
        g.b.push(seed);
        g.c.push(side);
      });
    }
    for (let i = 0; i < N; i += 1) {
      const k = g.n + i * 2;
      g.idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    g.n += (N + 1) * 2;
  }

  /** A ribbon drawn twice, across and up, so it has body from every side. */
  function jet(g, path, dir, width, seed) {
    ribbon(g, path, dir, width, seed);
    ribbon(g, path, { x: 0, y: 1, z: 0 }, width, seed + 0.37);
  }

  /** One fountain's jets: a centre column and two rings of arcs. */
  function fountainJets(g, f) {
    jet(g, (u) => ({ x: f.x, y: 1.6 + 2.8 * u, z: f.z }), { x: 1, y: 0, z: 0 }, 0.2, 0.1);
    for (let k = 0; k < 8; k += 1)
      arc(g, f, (k * TAU) / 8, { r0: 0.6, r1: 2.8, y0: 1.35, h: 1.5 }, k * 0.13);
    for (let k = 0; k < 6; k += 1)
      arc(g, f, (k * TAU) / 6 + 0.3, { r0: 0.4, r1: 1.7, y0: 1.5, h: 0.8 }, k * 0.17 + 0.5);
  }

  /** One arcing jet from the pedestal to the water, in direction `a` (radians). */
  function arc(g, f, a, o, seed) {
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const path = (u) => ({
      x: f.x + cx * (o.r0 + (o.r1 - o.r0) * u),
      y: o.y0 + (WATER_Y - o.y0) * u + 4 * o.h * u * (1 - u),
      z: f.z + cz * (o.r0 + (o.r1 - o.r0) * u),
    });
    jet(g, path, { x: -cz, y: 0, z: cx }, 0.1, seed);
  }

  /** The Zamzam taps' streams: six short falls from the spouts onto the counter. */
  function streams(g) {
    for (let i = 0; i < 6; i += 1) {
      const x = ZAMZAM.x - 2.5 + i;
      const z = ZAMZAM.z - 0.45;
      jet(
        g,
        (u) => ({ x, y: 1.1 - 0.2 * u, z: z + 0.1 * u }),
        { x: 1, y: 0, z: 0 },
        0.05,
        i * 0.21,
      );
    }
  }

  /** Droplets: [x, y, z, vx, vy, vz, phase] per point, round each fountain's landing ring. */
  function droplets() {
    const out = [];
    const r = P.rng(5);
    FOUNTAINS.forEach(function (f) {
      for (let i = 0; i < 70; i += 1) {
        const a = r() * TAU;
        const ring = 2.4 + r() * 0.8;
        const vy = 1.4 + r() * 2.2;
        out.push(f.x + Math.cos(a) * ring, WATER_Y, f.z + Math.sin(a) * ring);
        out.push(Math.cos(a) * 0.5 * (r() - 0.3), vy, Math.sin(a) * 0.5 * (r() - 0.3), r());
      }
    });
    return out;
  }

  /* ------------------------------ shaders ------------------------------ */

  const VERT_FOG = "#include <fog_pars_vertex>\n";
  const FRAG_FOG = "#include <common>\n#include <fog_pars_fragment>\n";

  const WATER_V = `${VERT_FOG}
attribute vec3 aL; varying vec3 vL;
void main(){ vL = aL; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

  const WATER_F = `${FRAG_FOG}
uniform float uTime; uniform float uLight; varying vec3 vL;
void main(){
  float d = length(vL.xy);
  float r1 = sin(d * 5.0 - uTime * 2.6) * 0.5 + 0.5;
  float r2 = sin(d * 9.0 - uTime * 3.7 + 1.7) * 0.5 + 0.5;
  float w = sin(vL.x * 3.1 + uTime * 0.9) * sin(vL.y * 2.7 - uTime * 1.1) * 0.5 + 0.5;
  float k = 0.4 * r1 + 0.3 * r2 + 0.3 * w;
  vec3 col = mix(vec3(0.10, 0.40, 0.50), vec3(0.45, 0.82, 0.88), k);
  col += vec3(0.9) * pow(r1 * r2, 6.0) * 0.45;
  float ring = vL.z > 0.0 ? exp(-pow(d - vL.z, 2.0) * 2.5) * (0.5 + 0.5 * sin(uTime * 8.0 + d * 7.0)) : 0.0;
  col += vec3(0.8, 0.95, 1.0) * ring * 0.55;
  gl_FragColor = vec4(col * uLight, 1.0);
  #include <fog_fragment>
}`;

  const JET_V = `${VERT_FOG}
attribute float aU; attribute float aSeed; attribute float aSide;
uniform float uTime; varying float vU; varying float vSeed; varying float vSide;
void main(){ vU = aU; vSeed = aSeed; vSide = aSide;
  vec3 p = position;
  p.xz += vec2(sin(uTime * 7.0 + aU * 9.0 + aSeed * 6.0), cos(uTime * 6.0 + aU * 8.0 + aSeed * 5.0)) * 0.025 * aU;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

  const JET_F = `${FRAG_FOG}
uniform float uTime; uniform float uLight; varying float vU; varying float vSeed; varying float vSide;
void main(){
  float flow = fract(vU * 2.5 - uTime * 1.6 + vSeed);
  float packet = smoothstep(0.0, 0.2, flow) * (1.0 - smoothstep(0.55, 1.0, flow));
  float a = (0.34 + 0.5 * packet) * (1.0 - abs(vSide)) * (1.0 - 0.3 * smoothstep(0.85, 1.0, vU));
  vec3 col = mix(vec3(0.55, 0.8, 0.9), vec3(1.0), packet);
  gl_FragColor = vec4(col * uLight, a);
  #include <fog_fragment>
}`;

  const DROP_V = `${VERT_FOG}
attribute vec4 aV; uniform float uTime; varying float vA;
void main(){
  float life = max(0.2, aV.y * 0.204);
  float tt = mod(uTime + aV.w * life, life);
  vec3 p = position + vec3(aV.x * tt, aV.y * tt - 4.9 * tt * tt, aV.z * tt);
  vA = 1.0 - tt / life * 0.6;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = clamp(0.05 * 520.0 / -mvPosition.z, 1.5, 9.0);
  #include <fog_vertex>
}`;

  const DROP_F = `${FRAG_FOG}
uniform float uLight; varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vec3(0.85, 0.95, 1.0) * uLight, 0.8 * vA * (1.0 - d * 2.0));
  #include <fog_fragment>
}`;

  /** A fog-aware shader material sharing the time and daylight uniforms. */
  function material(vertex, fragment, transparent) {
    const m = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        { uTime: { value: 0 }, uLight: { value: 1 } },
      ]),
      vertexShader: vertex,
      fragmentShader: fragment,
      fog: true,
      transparent,
      depthWrite: !transparent,
      side: transparent ? THREE.FrontSide : THREE.DoubleSide, // see-through meshes are two-sided in their index (r147 draws a double-sided one twice)
    });
    m.uniforms.uTime = U.time;
    m.uniforms.uLight = U.light;
    return m;
  }

  /** A mesh from merged arrays: positions plus named attributes. */
  function meshOf(g, attrs, mat, name, kind) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(g.pos, 3));
    Object.keys(attrs).forEach((k) =>
      geo.setAttribute(k, new THREE.Float32BufferAttribute(attrs[k][0], attrs[k][1])),
    );
    if (g.idx.length) geo.setIndex(g.idx);
    const mesh = kind === "points" ? new THREE.Points(geo, mat) : new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = kind === "water" ? 0 : 2;
    return mesh;
  }

  /** Build the three meshes (water, jets, droplets) into the world group. */
  function build(group) {
    const w = acc();
    FOUNTAINS.forEach((f) => disc(w, f.x, WATER_Y + 0.01, f.z, WATER_R, 2.8));
    disc(w, POND.x, POND.y, POND.z, POND.r, 0);
    const j = acc();
    FOUNTAINS.forEach((f) => fountainJets(j, f));
    streams(j);
    const d = droplets();
    const parts = [
      meshOf(w, { aL: [w.a, 3] }, material(WATER_V, WATER_F, false), "holyWater", "water"),
      meshOf(
        j,
        { aU: [j.a, 1], aSeed: [j.b, 1], aSide: [j.c, 1] },
        material(JET_V, JET_F, true),
        "holyJets",
        "jets",
      ),
      dropMesh(d),
    ];
    parts.forEach((m) => group.add(m));
    return parts;
  }

  /** The droplet cloud (positions and per-point velocity + phase). */
  function dropMesh(d) {
    const pos = [];
    const v = [];
    for (let i = 0; i < d.length; i += 7) {
      pos.push(d[i], d[i + 1], d[i + 2]);
      v.push(d[i + 3], d[i + 4], d[i + 5], d[i + 6]);
    }
    return meshOf(
      { pos, idx: [] },
      { aV: [v, 4] },
      material(DROP_V, DROP_F, true),
      "holyDrops",
      "points",
    );
  }

  /** Per frame: only the shared time and daylight change (night 0..1 from the lighting rig). */
  function update(dt, night) {
    U.time.value += dt;
    U.light.value = 1 - 0.55 * Math.max(0, Math.min(1, night || 0));
  }

  P.HolyWater = { basins, build, update, FOUNTAINS, uniforms: U };
})((window.KQ = window.KQ || {}));
