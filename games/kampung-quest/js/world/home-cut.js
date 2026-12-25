/* ============================================================================
 * FILE: home-cut.js
 * PURPOSE: The "dollhouse" look of the home interior (KQ.WorldParts.HomeCut): the set's materials are
 *          cloned and patched so that, while the camera looks down from above, the ceiling and every
 *          surface on the camera's side of the hero above waist height are cut away (a fragment
 *          discard, no extra draw calls, no per-wall meshes). Also the indoor finish: a finer, darker
 *          teak for the wood.
 * BUSINESS CONTEXT: PLAY-016 H3 / H7 (the child must SEE the room: furniture, bed, wardrobe).
 * DEPENDENCIES: three.js only; used by home.js, driven each frame by game/home.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  /** Fragments above this height are the ceiling (always cut in the dollhouse view). */
  const CEIL = 2.62;
  /** Walls on the camera's side are cut above this height. */
  const WAIST = 1.25;

  /** The shared uniforms: hero position, unit vector hero -> camera on the floor plan, on/off. */
  function uniforms() {
    return {
      uHero: { value: new THREE.Vector3() },
      uCamDir: { value: new THREE.Vector2(0, -1) },
      uCut: { value: 0 },
    };
  }

  /** Patch one standard material's shader with the cut-away test. */
  function patch(mat, U) {
    mat.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCutPos;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvCutPos = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        );
      const test =
        "if (uCut > 0.5) { float s = dot(vCutPos.xz - uHero.xz, uCamDir);" +
        " if (vCutPos.y > " +
        CEIL.toFixed(2) +
        " || (vCutPos.y > " +
        WAIST.toFixed(2) +
        " && s > 0.4)) discard; }";
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vCutPos;\nuniform vec3 uHero;\nuniform vec2 uCamDir;\nuniform float uCut;",
        )
        .replace("void main() {", "void main() {\n" + test);
    };
    mat.customProgramCacheKey = () => "kq-home-cut";
  }

  /** Darker, finer teak: the wood photo is shot for a toy world and reads orange with a huge grain indoors. */
  function teak(mat) {
    mat.color.multiplyScalar(0.62);
    ["map", "roughnessMap", "normalMap"].forEach(function (k) {
      if (!mat[k]) return;
      mat[k] = P.Tex.copy(mat[k]);
      mat[k].repeat.set(2.4, 2.4);
      mat[k].needsUpdate = true;
    });
  }

  /** Clone the standard materials under `root`, finish them and patch their shaders. Returns the uniforms. */
  function apply(root) {
    const U = uniforms();
    const done = new Map();
    root.traverse(function (o) {
      const m = o.material;
      if (!o.isMesh || !m || !(m.isMeshStandardMaterial || m.isMeshBasicMaterial)) return;
      if (!done.has(m)) {
        const c = m.clone();
        if (o.name === "batch:wood") teak(c);
        patch(c, U);
        done.set(m, c);
      }
      o.material = done.get(m);
    });
    return U;
  }

  /** Aim the cut: hero position and camera yaw (the camera sits behind the hero along -forward). */
  function aim(U, pos, yaw) {
    U.uHero.value.set(pos.x, pos.y, pos.z);
    U.uCamDir.value.set(-Math.sin(yaw), -Math.cos(yaw));
  }

  P.HomeCut = { apply, aim, uniforms, teak };
})((window.KQ = window.KQ || {}));
