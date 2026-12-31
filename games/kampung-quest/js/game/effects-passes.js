/* ============================================================================
 * FILE: effects-passes.js
 * PURPOSE: Draws a frame with the extra effects (KQ.Game.EffectsPasses): the town into a texture, then up to 11
 *          full-picture passes with the shaders of effects-shaders.js.
 * BUSINESS CONTEXT: PLAY-047, AC-2, AC-3, AC-8, AC-9. Only High with the switch on comes here (effects.js decides).
 * HOW: three.js r147 picks a material's shader by the encoding of the target it draws to. A target marked as an XR one
 *   keeps the encoding of its texture, so with sRGB there the town's own shaders are used as they are: nothing is
 *   compiled anew and the colours are the finished ones of the canvas. The texture itself is plain RGBA8 (named by hand,
 *   or three would make it an sRGB texture and the colours would be converted twice).
 * COST: 8-bit targets: about 40 bytes a pixel with 4 samples, a quarter less than with half-float light values.
 * DEPENDENCIES: THREE r147 with WebGL 2 (look at `makeTown` again when three.js changes).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  /** Blur sizes of the glow, as parts of the picture's size: small, middle, wide. */
  const GLOW_PARTS = [4, 8, 16];
  const ACROSS = new THREE.Vector2(1, 0);
  const DOWN = new THREE.Vector2(0, 1);

  /** How far contact shading looks: 0.3 m at 0, 0.7 m at 50, 1.5 m at 100, as on the owner's sliders. */
  const metres = (reach) => (reach < 50 ? 0.3 + reach * 0.008 : 0.7 + (reach - 50) * 0.016);

  /** The texture the town is drawn into: smooth edges, its depth kept, finished colours. */
  function makeTown(renderer, w, h) {
    const town = new THREE.WebGLRenderTarget(w, h, {
      samples: 4,
      encoding: THREE.sRGBEncoding,
      depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
    });
    town.isXRRenderTarget = true;
    town.texture.internalFormat = "RGBA8";
    // some phones smooth edges while drawing and then drop the depth, which the effects read: have it kept there
    renderer.properties.get(town).__useRenderToTexture = false;
    return town;
  }

  /** A target for one pass, at a part of the picture's size. */
  function makeTarget(w, h, part) {
    const size = (n) => Math.max(1, Math.ceil(n / part));
    return new THREE.WebGLRenderTarget(size(w), size(h), { depthBuffer: false });
  }

  /** All targets for a picture of w x h pixels. */
  function makeTargets(renderer, w, h) {
    const pair = (part) => [makeTarget(w, h, part), makeTarget(w, h, part)];
    return {
      w,
      h,
      town: makeTown(renderer, w, h),
      air: pair(2),
      bright: makeTarget(w, h, 2),
      glow: GLOW_PARTS.map(pair),
    };
  }

  /** Give the memory of a set of targets back. */
  function freeTargets(t) {
    t.town.depthTexture.dispose();
    [t.town, t.bright].concat(t.air, ...t.glow).forEach((target) => target.dispose());
  }

  /** Every value the shaders read, shared by all of them. */
  function makeUniforms() {
    const names =
      "tDepth tShadow tMap tAir tGlow0 tGlow1 tGlow2 proj cameraWorld shadowMatrix hazeOn reach glowFrom " +
      "shade haze glow bright contrast warm colour edge";
    const u = {};
    names.split(" ").forEach((name) => (u[name] = { value: null }));
    u.texel = { value: new THREE.Vector2() };
    u.dir = { value: new THREE.Vector2() };
    u.eye = { value: new THREE.Vector3() };
    u.sunDir = { value: new THREE.Vector3() };
    u.sunLight = { value: new THREE.Vector3() };
    u.fogRange = { value: new THREE.Vector2() };
    return u;
  }

  /** The full-picture triangle, its scene and one material per pass. */
  function makeStage() {
    const uniforms = makeUniforms();
    const shaders = G.EffectsShaders;
    const materials = {};
    ["air", "smooth", "bright", "glow", "final"].forEach(function (name) {
      materials[name] = new THREE.ShaderMaterial({
        name: "effects-" + name,
        uniforms,
        vertexShader: shaders.VERT,
        fragmentShader: shaders[name],
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
        toneMapped: false,
      });
    });
    const triangle = new THREE.BufferGeometry();
    triangle.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); // prettier-ignore
    triangle.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const mesh = new THREE.Mesh(triangle, materials.final);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    return { uniforms, materials, mesh, scene, camera: new THREE.Camera() };
  }

  /** Give all targets back (the switch is off, or the size changed). */
  function free(x) {
    if (x.targets) freeTargets(x.targets);
    x.targets = null;
  }

  /** Targets of the canvas's size now, made anew after a resize. */
  function fit(x) {
    const { width, height } = x.renderer.domElement;
    if (x.targets && x.targets.w === width && x.targets.h === height) return;
    free(x);
    x.targets = makeTargets(x.renderer, width, height);
  }

  /** Run one pass from `source` (a target or null) into `out` (null: the canvas); a blur also has its direction. */
  function pass(x, name, source, out, dir) {
    const u = x.uniforms;
    x.mesh.material = x.materials[name];
    u.tMap.value = source ? source.texture : null;
    const width = out ? out.width : x.targets.w;
    const height = out ? out.height : x.targets.h;
    u.texel.value.set(1 / width, 1 / height);
    if (dir) u.dir.value.copy(dir);
    x.renderer.setRenderTarget(out);
    x.renderer.render(x.scene, x.camera);
  }

  /** Tell the shaders about the camera, the sun and its shadows. */
  function look(x, scene, camera, sun) {
    const u = x.uniforms;
    u.tDepth.value = x.targets.town.depthTexture;
    u.proj.value = camera.projectionMatrix;
    u.cameraWorld.value = camera.matrixWorld;
    u.eye.value.setFromMatrixPosition(camera.matrixWorld);
    u.fogRange.value.set(scene.fog.near, scene.fog.far);
    u.sunLight.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity);
    u.sunDir.value.copy(sun.position).sub(sun.target.position).normalize();
    u.tShadow.value = sun.shadow.map ? sun.shadow.map.texture : null;
    u.shadowMatrix.value = sun.shadow.matrix;
  }

  /** Hand the look's per cents to the shaders, in the units the owner's sliders had. */
  function grade(x, mood) {
    const u = x.uniforms;
    u.shade.value = mood.ao / 100;
    u.reach.value = metres(mood.reach);
    u.haze.value = u.tShadow.value ? 0.6 * (mood.haze / 100) ** 2 : 0;
    u.hazeOn.value = u.haze.value > 0 ? 1 : 0;
    u.glow.value = mood.bloom / 100;
    u.glowFrom.value = 0.4 * 2 ** ((mood.start / 100) * 3);
    u.bright.value = mood.exp / 100;
    u.contrast.value = (mood.con / 100) * 0.8;
    u.warm.value = mood.warm / 100;
    u.colour.value = mood.sat / 100;
    u.edge.value = mood.edge / 100;
  }

  /** Contact shading and haze, blurred without crossing edges. */
  function airPasses(x) {
    const [air, half] = x.targets.air;
    pass(x, "air", null, air);
    pass(x, "smooth", air, half, ACROSS);
    pass(x, "smooth", half, air, DOWN);
    x.uniforms.tAir.value = air.texture;
  }

  /** What glows, blurred three times, each wider than the last. */
  function glowPasses(x) {
    let from = x.targets.bright;
    pass(x, "bright", x.targets.town, from);
    x.targets.glow.forEach(function ([out, half], i) {
      pass(x, "glow", from, half, ACROSS);
      pass(x, "glow", half, out, DOWN);
      x.uniforms["tGlow" + i].value = out.texture;
      from = out;
    });
  }

  /**
   * Draw the town into its texture as it would be on the canvas. Two things differ there by themselves: three.js writes
   * the fog's and the background's colour as light values into any texture, so they are handed over as finished colours.
   */
  function drawTown(x, scene, camera) {
    const { markPainted } = KQ.WorldParts.Lighting;
    const plain = [scene.fog && scene.fog.color, scene.background].filter((c) => c && c.isColor);
    const kept = plain.map((color) => color.clone());
    try {
      plain.forEach((color) => color.convertLinearToSRGB());
      markPainted(true);
      x.renderer.setRenderTarget(x.targets.town);
      x.renderer.render(scene, camera);
    } finally {
      markPainted(false);
      plain.forEach((color, i) => color.copy(kept[i]));
    }
  }

  /** One frame: the town, then the passes, then the canvas. The canvas is the target again afterwards, whatever happens. */
  function draw(x, scene, camera, sun, mood) {
    fit(x);
    try {
      drawTown(x, scene, camera);
      look(x, scene, camera, sun);
      grade(x, mood);
      airPasses(x);
      glowPasses(x);
      pass(x, "final", x.targets.town, null);
    } finally {
      x.renderer.setRenderTarget(null);
    }
  }

  /** Create the pass runner for a renderer. Returns: { draw(scene, camera, sun, mood), free(), size() }. */
  function create(renderer) {
    const x = Object.assign(makeStage(), { renderer, targets: null });
    return {
      draw: (scene, camera, sun, mood) => draw(x, scene, camera, sun, mood),
      free: () => free(x),
      size: () => (x.targets ? { w: x.targets.w, h: x.targets.h } : null),
    };
  }

  G.EffectsPasses = { create };
})((window.KQ = window.KQ || {}));
