/* Kampung Quest — runtime lighting rig (KQ.WorldParts.Lighting): sky dome, sun/moon with a
   tight PCF-soft shadow frustum that follows a target, hemisphere light, fog, PMREM
   environment re-baked as the light changes, and night glow for emissive materials. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const S = () => P.Sky;
  const tmpGrey = new THREE.Color();

  /**
   * The colour grade (AC-P20): ACES flattens colour, so every tone-mapped material gets a small
   * saturation lift just before the tone curve. It is one line in the shared shader chunk (no
   * extra pass, no per-frame cost); unlit HUD markers and the sky shader are untouched.
   */
  const GRADE = 1.22;
  /** Patch three.js's shared tone-mapping chunk once so every lit material gets the grade. */
  function patchGrade() {
    const chunk = THREE.ShaderChunk.tonemapping_fragment;
    if (chunk.indexOf("kqGrade") !== -1) return;
    THREE.ShaderChunk.tonemapping_fragment = chunk.replace(
      "toneMapping( gl_FragColor.rgb )",
      "toneMapping( max( mix( vec3( dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) )," +
        " gl_FragColor.rgb, " +
        GRADE.toFixed(2) +
        " ), 0.0 ) ) /* kqGrade */",
    );
  }
  patchGrade();

  /** Shadow/env settings per quality tier. */
  const TIERS = {
    low: { map: 1024, span: 28, envEvery: 120, pixelRatio: 1 },
    med: { map: 1536, span: 32, envEvery: 45, pixelRatio: 1.5 },
    high: { map: 2048, span: 44, envEvery: 20, pixelRatio: 2 },
  };

  /** The sky dome: a big back-faced sphere with the sky shader, drawn first and never culled. */
  function makeSkyMesh(uniforms) {
    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: S().VERT,
      fragmentShader: S().FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), mat);
    mesh.renderOrder = -10;
    mesh.frustumCulled = false;
    mesh.name = "sky";
    mesh.onBeforeRender = (r, s, cam) => {
      mesh.position.copy(cam.position);
      mesh.updateMatrixWorld();
    };
    return mesh;
  }

  /**
   * The shadow-casting sun light with its bias and range set, at the given quality tier's shadow
   * settings.
   */
  function makeSun(tier) {
    const sun = new THREE.DirectionalLight(0xffffff, 3);
    sun.castShadow = true;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 260;
    applyShadowTier(sun, tier);
    return sun;
  }

  /**
   * Resize the sun's shadow camera and map to a quality tier, freeing the old shadow map so it is
   * rebuilt.
   */
  function applyShadowTier(sun, tier) {
    const t = TIERS[tier] || TIERS.med;
    const cam = sun.shadow.camera;
    cam.left = cam.bottom = -t.span;
    cam.right = cam.top = t.span;
    cam.updateProjectionMatrix();
    sun.shadow.mapSize.set(t.map, t.map);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }

  /** Create the rig and add it to `scene`. */
  function create(scene, renderer, tier) {
    const uniforms = {
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSunCol: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uNight: { value: 0 },
      uLinear: { value: 0 },
      uSunVis: { value: 1 },
    };
    const rig = {
      tier,
      uniforms,
      renderer,
      scene,
      sky: makeSkyMesh(uniforms),
      sun: makeSun(tier),
      hemi: new THREE.HemisphereLight(0xffffff, 0x444444, 0.8),
      target: new THREE.Vector3(0, 0, 0),
      dir: new THREE.Vector3(0, 1, 0),
      night: 0,
      envMinute: -999,
      envRT: null,
      glow: [],
    };
    scene.add(rig.sky, rig.sun, rig.sun.target, rig.hemi);
    scene.fog = new THREE.Fog(0xcfe0ee, 70, 340);
    rig.pmrem = renderer ? new THREE.PMREMGenerator(renderer) : null;
    return rig;
  }

  /** Point the sun at the current target (snapped to shadow texels to reduce shimmer). */
  function placeSun(rig) {
    const t = TIERS[rig.tier] || TIERS.med;
    const texel = (t.span * 2) / t.map;
    const tx = Math.round(rig.target.x / texel) * texel;
    const tz = Math.round(rig.target.z / texel) * texel;
    rig.sun.target.position.set(tx, 0, tz);
    rig.sun.position.set(tx + rig.dir.x * 120, rig.dir.y * 120, tz + rig.dir.z * 120);
    rig.sun.target.updateMatrixWorld();
  }

  /** Apply sky colours, sun direction/colour, hemi, fog and glow for `minute`. */
  function apply(rig, minute) {
    const k = S().lerpKeys(minute);
    const sd = S().sunDirection(minute, rig.dir);
    const u = rig.uniforms;
    u.uZenith.value.copy(k.zenith);
    u.uHorizon.value.copy(k.horizon);
    u.uSunCol.value.copy(k.sun);
    u.uSunDir.value.copy(rig.dir);
    rig.night = S().nightFactor(minute);
    u.uNight.value = rig.night;
    u.uSunVis.value = sd.isMoon ? 0 : 1;
    rig.sun.color.copy(k.sun).convertSRGBToLinear();
    rig.sun.intensity = k.sunI;
    rig.hemi.color.copy(k.hemiSky).convertSRGBToLinear();
    rig.hemi.groundColor.copy(k.hemiGround).convertSRGBToLinear();
    rig.hemi.intensity = k.hemiI;
    const fog = rig.scene.fog.color.copy(k.horizon).lerp(k.zenith, 0.15);
    const grey = fog.r * 0.3 + fog.g * 0.55 + fog.b * 0.15;
    // Keep dusk fog from tinting the town pink, but let the daytime haze stay sky-blue.
    fog.lerp(tmpGrey.setRGB(grey, grey, grey), 0.12 + 0.18 * (1 - k.sunI / 3.75));
    rig.scene.fog.far = 340 - rig.night * 80;
    rig.glow.forEach((g) => (g.mat.emissiveIntensity = g.base * rig.night));
    placeSun(rig);
  }

  /** Re-bake the PMREM environment from the sky when the light has moved enough. */
  function maybeBakeEnv(rig, minute, force) {
    if (!rig.pmrem) return;
    const every = (TIERS[rig.tier] || TIERS.med).envEvery;
    const due =
      force || rig.envMinute < -100 || (every > 0 && Math.abs(minute - rig.envMinute) >= every);
    if (!due) return;
    const envScene = new THREE.Scene();
    const sky = makeSkyMesh(rig.uniforms);
    sky.onBeforeRender = () => {};
    envScene.add(sky);
    rig.uniforms.uLinear.value = 1;
    const rt = rig.pmrem.fromScene(envScene, 0, 0.1, 100);
    rig.uniforms.uLinear.value = 0;
    sky.geometry.dispose();
    if (rig.envRT) rig.envRT.dispose();
    rig.envRT = rt;
    rig.scene.environment = rt.texture;
    rig.envMinute = minute;
  }

  /**
   * Indoors (a home, js/world/home*.js): the lights are "on" whatever the hour. A fixed warm sun
   * from above-left plus a bright sky fill, so a room is evenly lit at noon and at midnight; the
   * home's meshes cast and receive no shadows (the ceiling must not shade its own room).
   */
  function indoor(rig) {
    rig.dir.set(0.35, 0.85, 0.4).normalize();
    rig.sun.color.setRGB(1, 0.93, 0.82);
    rig.sun.intensity = 1.15;
    rig.hemi.color.setRGB(1, 0.97, 0.92);
    rig.hemi.groundColor.setRGB(0.62, 0.55, 0.48);
    rig.hemi.intensity = 0.8;
    if (rig.lampsOff) dimmed(rig);
    rig.scene.fog.far = 340;
    placeSun(rig);
  }

  /** The hero's lamps are off: what comes through the windows, soft and a little blue, bright enough to find the switch. */
  function dimmed(rig) {
    rig.sun.color.setRGB(0.72, 0.8, 1);
    rig.sun.intensity = 0.42;
    rig.hemi.color.setRGB(0.7, 0.8, 1);
    rig.hemi.intensity = 0.42;
  }

  /** Materials of lamp light that is painted on the finished picture (pools on the ground, halos round the lamps). */
  const painted = [];

  /** Register such a material. It is drawn with THREE.AdditiveBlending; see `markPainted`. */
  function paintedLight(material) {
    material.blendSrc = THREE.SrcAlphaFactor;
    material.blendDst = THREE.OneFactor;
    material.blendSrcAlpha = THREE.ZeroFactor;
    material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    painted.push(material);
  }

  /**
   * While `on`, painted light also lowers the picture's alpha where it lies, so that the extra effects can tell it from
   * bright things (it has its own glow). Only for a picture that goes to a texture: on the canvas the page would show through.
   */
  function markPainted(on) {
    painted.forEach((m) => (m.blending = on ? THREE.CustomBlending : THREE.AdditiveBlending));
  }

  P.Lighting = {
    GRADE,
    paintedLight,
    markPainted,
    create,
    apply,
    indoor,
    maybeBakeEnv,
    placeSun,
    applyShadowTier,
    TIERS,
  };
})((window.KQ = window.KQ || {}));
