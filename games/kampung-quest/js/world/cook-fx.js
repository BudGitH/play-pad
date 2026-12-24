/* ============================================================================
 * FILE: cook-fx.js
 * PURPOSE: Fire, sparks, smoke and steam of every kitchen in the world (KQ.WorldParts.CookFx): two instanced meshes of
 *          camera-facing cards, moved and shaded on the GPU, so the whole town's cooking costs two draw calls near a
 *          stall and none elsewhere. A fire goes out, and its smoke stops, when its stall is shut.
 * BUSINESS CONTEXT: PLAY-033 ("improve the fidelity where cooking: fire showing, smoke").
 * DEPENDENCIES: world/cook.js fills the lists; the world's per-frame update calls `update`.
 * HOW TO TEST: tests/kampung-quest-shops.spec.mjs (draw calls, fires out at night).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  /** Cards beyond this distance from the hero are not drawn at all (m). */
  const NEAR = 48;
  /** How many of each source's cards a tier draws (the lists are ordered card by card). */
  const LAYERS = { low: 0.5, med: 0.8, high: 1 };

  /* Kinds of fire card: 0 flame (yellow to red), 1 gas (blue cone), 2 spark, 3 glow (light on what stands round it). */
  const FIRE_VERT = `
    attribute vec3 aPos; attribute vec4 aShape; attribute vec2 aKind;
    uniform float uTime; varying vec2 vUv; varying float vSeed; varying float vKind; varying float vLife;
    void main() {
      vUv = uv; vSeed = aShape.z; vKind = aKind.x; vLife = 1.0;
      vec3 p = aPos; float w = aShape.x; float h = aShape.y;
      float t = uTime + aShape.z * 17.0;
      if (vKind < 0.5) {
        float flare = pow(max(0.0, sin(t * 1.9)), 10.0) * aShape.w;
        h *= 0.72 + 0.2 * sin(t * 9.0) + 0.14 * sin(t * 15.7 + 1.0) + flare;
        w *= 0.9 + 0.12 * sin(t * 11.0 + 2.0) + 0.25 * flare;
      } else if (vKind > 1.5 && vKind < 2.5) {
        float u = fract(t * (0.5 + 0.3 * aShape.z));
        vLife = 1.0 - u;
        p += vec3(sin(t * 3.1) * 0.12 * u + (aShape.z - 0.5) * aShape.w, u * h, cos(t * 2.3) * 0.12 * u);
        h = w;
      } else if (vKind > 2.5) {
        vLife = 0.8 + 0.12 * sin(t * 8.0) + 0.08 * sin(t * 13.0);
      }
      h *= aKind.y; w *= step(0.01, aKind.y);
      vec4 c = modelViewMatrix * vec4(p, 1.0);
      vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      vec3 side = normalize(cross(up, normalize(-c.xyz)));
      if (vKind > 1.5) { up = vec3(0.0, 1.0, 0.0); side = vec3(1.0, 0.0, 0.0); c.xyz -= up * h * 0.5; }
      c.xyz += side * (uv.x - 0.5) * w + up * uv.y * h;
      gl_Position = projectionMatrix * c;
    }`;
  const FIRE_FRAG = `
    uniform float uTime; varying vec2 vUv; varying float vSeed; varying float vKind; varying float vLife;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    void main() {
      vec2 q = vec2(vUv.x * 2.0 - 1.0, vUv.y);
      if (vKind > 2.5) {
        float g = max(0.0, 1.0 - length(vUv * 2.0 - 1.0)); g *= g * vLife;
        gl_FragColor = vec4(vec3(1.0, 0.45, 0.12) * g * 0.55, 0.0); return;
      }
      if (vKind > 1.5) {
        float s = max(0.0, 1.0 - length(vUv * 2.0 - 1.0)) * vLife;
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.2) * s, s * 0.6); return;
      }
      float t = uTime * (vKind < 0.5 ? 1.7 : 3.0) + vSeed * 31.0;
      float n = noise(vec2(q.x * 2.2 + vSeed * 9.0, q.y * 3.0 - t * 1.6)) * 0.65 + noise(vec2(q.x * 5.0, q.y * 6.5 - t * 2.7)) * 0.35;
      q.x += (n - 0.5) * 0.9 * q.y;
      float wide = vKind < 0.5 ? 0.86 * pow(max(0.0, 1.0 - q.y), 0.62) * smoothstep(-0.12, 0.16, q.y) : 0.8 * (1.0 - q.y) * smoothstep(-0.1, 0.1, q.y);
      float d = 1.0 - abs(q.x) / max(wide, 0.001) + (n - 0.55) * 0.7 * q.y;
      if (d <= 0.0) discard;
      float a = smoothstep(0.0, 0.42, d) * smoothstep(1.0, 0.62, q.y + (0.5 - n) * 0.4);
      float hot = clamp(d * 1.15 - q.y * 0.55 + 0.1, 0.0, 1.0);
      vec3 c = vKind < 0.5
        ? mix(mix(vec3(0.86, 0.16, 0.03), vec3(1.0, 0.55, 0.08), smoothstep(0.0, 0.45, hot)), vec3(1.0, 0.93, 0.55), smoothstep(0.42, 0.95, hot))
        : mix(vec3(0.1, 0.3, 0.95), vec3(0.62, 0.86, 1.0), smoothstep(0.35, 1.0, hot));
      gl_FragColor = vec4(c * a, a * (vKind < 0.5 ? 0.82 : 0.5));
    }`;

  /* Smoke and steam: a puff grows, thins and drifts while it rises. aTint: 0 steam (white) to 1 smoke (grey). */
  const PUFF_VERT = `
    attribute vec3 aPos; attribute vec4 aShape; attribute vec3 aLook;
    uniform float uTime; varying vec2 vUv; varying float vFade; varying float vTint; varying float vRise;
    void main() {
      float rate = aLook.y > 0.5 ? 0.24 : 0.36;
      float u = fract(uTime * rate + aShape.z);
      float s = aShape.x * (0.35 + 1.25 * u);
      vec3 p = aPos;
      p.y += u * aShape.y;
      p.x += sin(u * 4.0 + aShape.z * 6.28) * 0.1 * aShape.y * u + aLook.y * u * 0.35;
      p.z += cos(u * 3.3 + aShape.z * 9.0) * 0.08 * aShape.y * u;
      vFade = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.45, 1.0, u)) * aShape.w * aLook.z;
      vTint = aLook.y; vRise = u;
      float a = aShape.z * 6.28 + uTime * 0.25 * (aShape.z - 0.5);
      vec2 q = (uv - 0.5) * s;
      vec4 c = modelViewMatrix * vec4(p, 1.0);
      c.xy += vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
      vUv = uv;
      gl_Position = projectionMatrix * c;
      if (vFade < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`;
  const PUFF_FRAG = `
    uniform sampler2D uMap; uniform float uLight; varying vec2 vUv; varying float vFade; varying float vTint; varying float vRise;
    void main() {
      float a = texture2D(uMap, vUv).a * vFade;
      if (a < 0.004) discard;
      vec3 c = mix(vec3(0.97, 0.98, 1.0), vec3(0.66, 0.65, 0.64), vTint) * uLight;
      c = mix(c, vec3(1.0, 0.62, 0.32), vTint * 0.5 * smoothstep(0.28, 0.0, vRise));
      gl_FragColor = vec4(c, a);
    }`;

  /** A billowy puff: a cluster of soft blobs. */
  function puffTexture() {
    const c = P.Canvas.canvas(128, 128);
    const g = c.getContext("2d");
    const r = P.rng(12);
    for (let k = 0; k < 16; k += 1) {
      const a = r() * Math.PI * 2;
      const d = 28 * Math.sqrt(r());
      const [x, y, s] = [64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 16 + r() * 16];
      const f = g.createRadialGradient(x, y, 0, x, y, s);
      f.addColorStop(0, "rgba(255,255,255,0.4)");
      f.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = f;
      g.fillRect(0, 0, 128, 128);
    }
    return P.Canvas.tex(c, true);
  }

  /** One instanced mesh of cards: rows are arrays laid out as the attributes say ([name, size] pairs). */
  function cards(rows, attrs, material, name) {
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute("position", q.attributes.position);
    g.setAttribute("uv", q.attributes.uv);
    let off = 0;
    attrs.forEach(([key, size]) => {
      const a = new Float32Array(rows.length * size);
      rows.forEach((r, i) => a.set(r.v.slice(off, off + size), i * size));
      g.setAttribute(key, new THREE.InstancedBufferAttribute(a, size));
      off += size;
    });
    g.instanceCount = rows.length;
    const mesh = new THREE.Mesh(g, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }

  /** Cards of all sources, ordered first card of each, then the second ones: a lower tier draws a prefix. */
  function rowsOf(sources, expand) {
    const rows = [];
    sources.forEach((s) => expand(s).forEach((v, k) => rows.push({ v, k, s })));
    return rows.sort((a, b) => a.k - b.k);
  }

  /** The cards of one fire: { x, y, z, w, h, kind: "fire" | "gas" | "spark" | "glow", flare }. */
  function fireCards(s) {
    const kind = { fire: 0, gas: 1, spark: 2, glow: 3 }[s.kind];
    const n = { fire: 2, gas: 1, spark: 4, glow: 1 }[s.kind];
    const seed = Math.abs(Math.sin(s.x * 12.9 + s.z * 78.2 + s.h * 7)) % 1;
    return Array.from({ length: n }, (_, k) => {
      const w = s.w * (k && kind === 0 ? 0.62 : 1);
      const x = s.x + (k && kind === 0 ? s.w * 0.22 : 0);
      return [x, s.y, s.z, w, s.h * (k && kind === 0 ? 0.7 : 1), (seed + k * 0.37) % 1, s.flare || 0, kind, 1]; // prettier-ignore
    });
  }

  /** The cards of one plume: { x, y, z, w, rise, a (opacity), smoke (0 steam, 1 smoke) }. */
  function puffCards(s) {
    const n = s.smoke ? 9 : 6;
    const seed = Math.abs(Math.sin(s.x * 3.1 + s.z * 5.7)) % 1;
    return Array.from({ length: n }, (_, k) => [s.x, s.y, s.z, s.w, s.rise, (seed + k / n) % 1, s.a, s.w, s.smoke || 0, 1]); // prettier-ignore
  }

  /** The two materials. */
  function materials() {
    const fire = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: FIRE_VERT,
      fragmentShader: FIRE_FRAG,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      side: THREE.DoubleSide,
    });
    const puff = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uLight: { value: 1 }, uMap: { value: puffTexture() } },
      vertexShader: PUFF_VERT,
      fragmentShader: PUFF_FRAG,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    return { fire, puff };
  }

  /**
   * Make the effects of a world.
   * @param {THREE.Group} group the world's group
   * @param {{fires: Array, plumes: Array}} list the sources; each may carry `store`, the stall it belongs to
   * @returns {{update: Function, debug: Function}}
   */
  function build(group, list) {
    const mats = materials();
    const parts = [
      { rows: rowsOf(list.fires, fireCards), key: "aKind", at: 1, size: 2 },
      { rows: rowsOf(list.plumes, puffCards), key: "aLook", at: 2, size: 3 },
    ];
    const FA = [["aPos", 3], ["aShape", 4], ["aKind", 2]]; // prettier-ignore
    const PA = [["aPos", 3], ["aShape", 4], ["aLook", 3]]; // prettier-ignore
    parts[0].mesh = cards(parts[0].rows, FA, mats.fire, "cookFire");
    parts[1].mesh = cards(parts[1].rows, PA, mats.puff, "cookSmoke");
    parts.forEach((p) => p.mesh.geometry.instanceCount && group.add(p.mesh));
    const s = { mats, parts, time: 0, block: -1, spots: list.fires.concat(list.plumes) };
    return { update: (o) => update(s, o), debug: () => describe(s) };
  }

  /** Light or put out every card by its stall's opening hours (checked once a game quarter-hour). */
  function tend(s, minute) {
    const block = Math.floor(minute / 15);
    if (block === s.block) return;
    s.block = block;
    s.parts.forEach((p) => {
      const a = p.mesh.geometry.attributes[p.key];
      p.rows.forEach((r, i) => {
        const rec = r.s.store && KQ.Stores.get(r.s.store);
        a.array[i * p.size + p.at] = rec && !KQ.Stores.isOpen(rec, minute) ? 0 : 1;
      });
      a.needsUpdate = true;
    });
  }

  /** Per frame: { dt, target: {x, z}, minute, night (0..1), tier }. */
  function update(s, o) {
    s.time = (s.time + o.dt) % 3600;
    const near = s.spots.some(
      (p) => Math.abs(p.x - o.target.x) < NEAR && Math.abs(p.z - o.target.z) < NEAR,
    );
    s.parts.forEach((p) => {
      p.mesh.visible = near;
      p.mesh.geometry.instanceCount = Math.ceil(p.rows.length * LAYERS[o.tier]);
    });
    if (!near) return;
    tend(s, o.minute);
    s.mats.fire.uniforms.uTime.value = s.time;
    s.mats.puff.uniforms.uTime.value = s.time;
    s.mats.puff.uniforms.uLight.value = 1 - 0.55 * o.night;
  }

  /** For tests: how many cards each mesh holds, how many are lit, and whether they are drawn. */
  function describe(s) {
    return s.parts.map((p) => {
      const a = p.mesh.geometry.attributes[p.key].array;
      const lit = p.rows.filter((_, i) => a[i * p.size + p.at] > 0).length;
      return { name: p.mesh.name, cards: p.rows.length, lit, visible: p.mesh.visible };
    });
  }

  P.CookFx = { build, NEAR };
})((window.KQ = window.KQ || {}));
