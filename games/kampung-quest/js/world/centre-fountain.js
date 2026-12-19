/* Kampung Quest — the mall atrium's running fountain (KQ.WorldParts.CentreFountain), PLAY-018.
   Three draw calls: a marble lip, a rippling water disc (a ring texture that spins and scrolls) and ONE Points cloud of drops whose
   arcs are computed in the vertex shader from a time uniform (a tall central jet, eight arching jets from the column
   and a ring of low bubblers), so the water moves smoothly with no CPU work per drop. Drops fade as they land,
   where a small splash ring flickers. Pure decoration: no colliders, no sound (the mall's own hum covers it). */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const TAU = Math.PI * 2;
  const BASE = 0.55;
  const COLUMN = 2.05;

  /** A soft concentric-ring texture for the basin: bright rings, slightly broken, tileable. */
  function rippleTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#2a8fd0";
    g.fillRect(0, 0, 256, 256);
    for (let r = 14; r < 128; r += 13) {
      g.strokeStyle = "rgba(255,255,255," + (0.5 - r / 330).toFixed(2) + ")";
      g.lineWidth = 2 + (r % 3);
      g.beginPath();
      g.arc(128, 128, r, 0.2 * r, TAU - 0.35 * r);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  /** The water disc: a flat circle just under the rim, its texture turning slowly. */
  function basin(cx, cz, rippleMap) {
    const mat = new THREE.MeshBasicMaterial({ map: rippleMap, transparent: true, opacity: 0.88 });
    const m = new THREE.Mesh(new THREE.CircleGeometry(2.5, 36), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(cx, BASE, cz);
    m.name = "fountainWater";
    return m;
  }

  /** The raised marble lip round the pool (a lathe: outer wall, flat top, inner wall). */
  function rim(cx, cz) {
    const prof = [
      [2.72, 0.45],
      [2.72, 0.78],
      [2.42, 0.78],
      [2.42, 0.5],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const mat = new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.55, metalness: 0 });
    const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), mat);
    m.position.set(cx, 0, cz);
    m.name = "fountainRim";
    return m;
  }

  /** One jet's description: where it starts, how far it throws, how high, its drop count and size. */
  function jets() {
    const out = [{ a: 0, r0: 0.05, y0: COLUMN, range: 0.18, peak: 1.5, n: 46, size: 0.1 }];
    for (let i = 0; i < 8; i += 1)
      out.push({
        a: (i / 8) * TAU,
        r0: 0.45,
        y0: COLUMN - 0.15,
        range: 1.75,
        peak: 0.85,
        n: 30,
        size: 0.085,
      });
    for (let i = 0; i < 12; i += 1)
      out.push({
        a: ((i + 0.5) / 12) * TAU,
        r0: 2.0,
        y0: BASE,
        range: 0.35,
        peak: 0.75,
        n: 14,
        size: 0.07,
      });
    return out;
  }

  /** The drops' attributes: per drop its jet's numbers and a phase along the arc (0..1) plus a little jitter. */
  function dropGeometry() {
    const list = jets();
    const total = list.reduce((n, j) => n + j.n, 0);
    const pos = new Float32Array(total * 3);
    const arc = new Float32Array(total * 4); // angle, r0, range, peak
    const mix = new Float32Array(total * 4); // y0, phase, size, jitter seed
    let k = 0;
    list.forEach((j) => {
      for (let i = 0; i < j.n; i += 1, k += 1) {
        arc.set([j.a, j.r0, j.range, j.peak], k * 4);
        mix.set([j.y0, i / j.n, j.size, ((k * 7919) % 97) / 97], k * 4);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aArc", new THREE.BufferAttribute(arc, 4));
    g.setAttribute("aMix", new THREE.BufferAttribute(mix, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 4);
    return g;
  }

  const VERT = [
    "uniform float uTime; uniform float uScale;",
    "attribute vec4 aArc; attribute vec4 aMix;",
    "varying float vFade;",
    "void main() {",
    "  float t = fract(uTime * 0.55 + aMix.y);",
    "  float run = aArc.z * (0.9 + 0.2 * aMix.w);",
    "  float r = aArc.y + run * t;",
    "  float h = aMix.x + aArc.w * 4.0 * t * (1.0 - t) - (aMix.x - 0.66) * t * t;",
    "  float wob = 0.05 * sin(uTime * 6.0 + aMix.w * 40.0) * t;",
    "  vec3 p = vec3(cos(aArc.x) * r + wob, h, sin(aArc.x) * r + wob);",
    "  vec4 mv = modelViewMatrix * vec4(p, 1.0);",
    "  gl_Position = projectionMatrix * mv;",
    "  gl_PointSize = aMix.z * uScale / max(0.5, -mv.z) * (1.0 + 0.5 * smoothstep(0.85, 1.0, t));",
    "  vFade = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.9, 1.0, t));",
    "}",
  ].join("\n");

  const FRAG = [
    "varying float vFade;",
    "void main() {",
    "  vec2 d = gl_PointCoord - 0.5;",
    "  float a = smoothstep(0.5, 0.15, length(d)) * vFade;",
    "  if (a < 0.02) discard;",
    "  gl_FragColor = vec4(0.82, 0.94, 1.0, a * 0.9);",
    "}",
  ].join("\n");

  /** The drops as one Points object. `scale` turns a size in metres into pixels (set from the renderer height). */
  function drops(cx, cz) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 900 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
    });
    const pts = new THREE.Points(dropGeometry(), mat);
    pts.position.set(cx, 0, cz);
    pts.name = "fountainDrops";
    return pts;
  }

  /**
   * Build the fountain at (cx, cz). Returns { group, update(dt), state() }; `group` is added to the world group
   * after the static batches are frozen (like the train).
   */
  function create(cx, cz) {
    const group = new THREE.Group();
    group.name = "fountain";
    const map = rippleTexture();
    const water = basin(cx, cz, map);
    const spray = drops(cx, cz);
    group.add(rim(cx, cz), water, spray);
    let time = 0;
    return {
      group,
      update(dt) {
        time += dt;
        spray.material.uniforms.uTime.value = time;
        spray.material.uniforms.uScale.value = window.innerHeight || 800;
        map.rotation = time * 0.12;
        map.offset.set(Math.sin(time * 0.4) * 0.05, time * 0.03);
        map.repeat.set(1.5, 1.5);
      },
      state: () => ({
        time: Number(time.toFixed(2)),
        drops: spray.geometry.attributes.position.count,
      }),
    };
  }

  P.CentreFountain = { create };
})((window.KQ = window.KQ || {}));
