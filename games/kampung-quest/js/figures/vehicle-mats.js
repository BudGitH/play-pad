/* ============================================================================
 * FILE: vehicle-mats.js
 * PURPOSE: Kampung Quest — the vehicles' materials (F.VehicleMats).
 *          - trim(): ONE material for all of a vehicle's dark trim, chrome, rubber, interior and lamps. Each vertex
 *            carries a class in its aSkin attribute (F.VehicleParts.tag) and the shader picks roughness, metalness
 *            and glow from it, so a car's trim, lamps and interior are one draw call. The lamp classes light up by
 *            group from two per-vehicle uniforms (head, DRL, tail, brake | indicator L, indicator R, reverse,
 *            sign): turning a brake light on is a uniform write, no new light, no recompile (all vehicles share
 *            one shader program; each has its own material instance for its own lamp state).
 *          - paint(hex, tier): clearcoat paint (MeshPhysicalMaterial) on med / high, plain standard paint on low;
 *            silvers, greys and deep colours get a metallic flake. Shared per colour and tier.
 *          - roof(hex, tier): the same paint, one instance per vehicle (its roof fades while the hero drives).
 *          - tracedGlass(): see-through glass with sky reflections, the tint in the vertices (people inside show).
 *          - decal(led, on): badges, plates and the bus's sign.
 * BUSINESS CONTEXT: owner's realism pass (lights that come on, clearcoat paint, see-through glass),
 *   features/kampung-quest-playability/notes-vehicles.md, "Realism pass".
 * DEPENDENCIES: THREE (r147). Reads scene.environment through the renderer (the sky's PMREM, world/lighting.js).
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicle-rig.spec.mjs (lamp levels change on setBrake ...)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  /** Material classes (the aSkin value of a vertex). Lamps are 10+, in the order of the two uniform vectors. */
  const CLS = {
    matte: 0,
    satin: 1,
    gloss: 2,
    chrome: 3,
    rubber: 4,
    lens: 5,
    metal: 6,
    paint1: 7,
    paint2: 8,
    head: 10,
    drl: 11,
    tail: 12,
    brake: 13,
    indL: 14,
    indR: 15,
    reverse: 16,
    sign: 17,
    screen: 18,
    brakeDark: 19,
  };
  const cache = { paint: {} };
  /** The bodies are thin shells: both sides cast, or the sun would shine through a roof on to the road. */
  const SOLID = { shadowSide: THREE.DoubleSide };

  const VERT_HEAD = "attribute float aSkin;\nvarying float vCls;\n";
  const FRAG_HEAD = [
    "varying float vCls;",
    "uniform vec4 uLampA;",
    "uniform vec4 uLampB;",
    "uniform vec3 uPaintA;",
    "uniform vec3 uPaintB;",
    "float kqLamp(float c) {",
    "  if (c < 9.5) return 0.0;",
    "  if (c < 10.5) return uLampA.x;",
    "  if (c < 11.5) return uLampA.y;",
    "  if (c < 12.5) return uLampA.z;",
    "  if (c < 13.5) return uLampA.w;",
    "  if (c < 14.5) return uLampB.x;",
    "  if (c < 15.5) return uLampB.y;",
    "  if (c < 16.5) return uLampB.z;",
    "  if (c < 17.5) return uLampB.w;",
    "  if (c < 18.5) return 0.3;",
    "  return uLampA.w;",
    "}",
    "",
  ].join("\n");
  const ROUGH = [
    "float kqC = floor(vCls + 0.5);",
    "roughnessFactor = kqC < 0.5 ? 0.62 : kqC < 1.5 ? 0.4 : kqC < 2.5 ? 0.1 : kqC < 3.5 ? 0.22 :",
    "  kqC < 4.5 ? 0.86 : kqC < 5.5 ? 0.07 : kqC < 8.5 ? 0.34 : 0.07;",
  ].join("\n");
  const METAL = "metalnessFactor = kqC == 3.0 ? 0.92 : kqC == 6.0 ? 0.7 : 0.0;";
  /** Parts in the body's first or second paint that are drawn with the trim (a wheel's rim, the lorry's bed). */
  const PAINTED = [
    "float kqP = floor(vCls + 0.5);",
    "if (kqP == 7.0) diffuseColor.rgb *= uPaintA;",
    "if (kqP == 8.0) diffuseColor.rgb *= uPaintB;",
  ].join("\n");
  /** A lit lamp shines in its own colour; a dark brake lens has a red lamp behind it. */
  const GLOW = [
    "vec3 kqGlow = kqC == 19.0 ? vec3(0.62, 0.01, 0.012) : diffuseColor.rgb;",
    "totalEmissiveRadiance += kqGlow * kqLamp(kqC) * 2.4;",
  ].join("\n");

  /** Patch the standard shader: per-vertex class -> roughness, metalness and lamp glow. */
  function patch(shader, mat) {
    shader.uniforms.uLampA = mat.userData.uLampA;
    shader.uniforms.uLampB = mat.userData.uLampB;
    shader.uniforms.uPaintA = mat.userData.uPaintA;
    shader.uniforms.uPaintB = mat.userData.uPaintB;
    const v = shader.vertexShader;
    shader.vertexShader =
      VERT_HEAD + v.replace("#include <begin_vertex>", "#include <begin_vertex>\nvCls = aSkin;");
    shader.fragmentShader =
      FRAG_HEAD +
      shader.fragmentShader
        .replace("#include <color_fragment>", "#include <color_fragment>\n" + PAINTED)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + ROUGH)
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n" + METAL)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + GLOW);
  }

  /**
   * A vehicle's own trim material (its lamp state lives in its uniforms).
   * @param {number|string} [paintA] the body colour, @param {number|string} [paintB] its second colour, for the
   *   painted parts drawn with the trim
   */
  function trim(paintA, paintB) {
    const m = new THREE.MeshStandardMaterial(
      Object.assign({ vertexColors: true, roughness: 0.6, metalness: 0 }, SOLID),
    );
    m.userData.uLampA = { value: new THREE.Vector4(0, 0, 0, 0) };
    m.userData.uLampB = { value: new THREE.Vector4(0, 0, 0, 0) };
    m.userData.uPaintA = { value: new THREE.Color(paintA === undefined ? 0xffffff : paintA) };
    m.userData.uPaintB = { value: new THREE.Color(paintB === undefined ? 0xffffff : paintB) };
    m.onBeforeCompile = (shader) => patch(shader, m);
    m.customProgramCacheKey = () => "kq-vehicle-trim";
    m.name = "vehicle-trim";
    return m;
  }

  /** A trim material shared by the parts that never light up (wheels, a parked steering wheel). */
  function sharedTrim() {
    return cache.trim || (cache.trim = trim());
  }

  /** How metallic a paint colour is: silvers, greys and deep saturated colours have flake; white / black solid. */
  function flake(hex) {
    const hsl = new THREE.Color(hex).getHSL({});
    if (hsl.l > 0.86 || hsl.l < 0.1) return 0.08;
    return hsl.s < 0.15 ? 0.6 : 0.45;
  }

  /** A new paint material: clearcoat on med / high, plain on low. */
  function makePaint(hex, tier) {
    const metal = flake(hex);
    const o = {
      color: hex,
      vertexColors: true,
      roughness: metal > 0.3 ? 0.36 : 0.26,
      metalness: metal,
      ...SOLID,
    };
    if (tier === "low") return new THREE.MeshStandardMaterial(o);
    return new THREE.MeshPhysicalMaterial(
      Object.assign(o, { clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.1 }),
    );
  }

  /** The shared paint of a colour on a tier. */
  function paint(hex, tier) {
    const key = hex + ":" + (tier === "low" ? "low" : "hi");
    return cache.paint[key] || (cache.paint[key] = makePaint(hex, tier));
  }

  /** The traced vehicles' glass (shared): colour and see-through from the vertices (a windscreen, dark rear glass). */
  function tracedGlass() {
    if (cache.traced) return cache.traced;
    cache.traced = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      depthWrite: false,
    });
    return cache.traced;
  }

  /** The picture with the badges, the plates and the bus's sign. */
  function atlas() {
    if (cache.atlas) return cache.atlas;
    const image = new Image();
    const t = (cache.atlas = new THREE.Texture(image));
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    image.onload = () => (t.needsUpdate = true);
    image.src = F.VehicleAtlas;
    return t;
  }

  /** Is this paint so red that the heart of SG(heart)BUS would vanish on it? */
  function isRed(hex) {
    const [r, g, b] = [16, 8, 0].map((k) => (hex >> k) & 255);
    return r > 140 && Math.max(g, b) < 90;
  }

  /** The red of a mark drawn white, for a red bus. */
  function whiteHeart(shader) {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      float redness = diffuseColor.r - max(diffuseColor.g, diffuseColor.b);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9), smoothstep(0.2, 0.4, redness));`,
    );
  }

  /**
   * Badges and plates (shared): laid on the paint. @param {boolean} led the bus's sign, which shines by itself
   * @param {number} [on] the paint under a bus's marks: on red the heart is white
   */
  function decal(led, on) {
    const white = on !== undefined && isRed(on);
    const key = led ? "led" : white ? "decal-white" : "decal";
    if (cache[key]) return cache[key];
    const o = { map: atlas(), transparent: true, depthWrite: false };
    const m = led
      ? new THREE.MeshBasicMaterial(o)
      : new THREE.MeshStandardMaterial(Object.assign(o, { roughness: 0.4 }));
    if (white) m.onBeforeCompile = whiteHeart;
    Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    return (cache[key] = m);
  }

  F.VehicleMats = {
    CLS,
    trim,
    sharedTrim,
    paint,
    roof: makePaint,
    tracedGlass,
    decal,
  };
})((window.KQ = window.KQ || {}));
