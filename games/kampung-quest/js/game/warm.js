/* ============================================================================
 * FILE: warm.js
 * PURPOSE: Gets the shaders of the first view ready while the game is still being built (KQ.Game.Warm).
 * BUSINESS CONTEXT: PLAY-039: three.js compiles one shader, waits for it, then starts the next: 30 of them are the
 *   longest single wait of the start. Here all of them are handed to the graphics driver first, which works on them at
 *   the same time and beside the page's own work; three.js then finds them finished.
 * HOW: three r147 has no call for this. `renderer.compile` makes the program and at once asks for its uniforms, and that
 *   question is what waits. During `link` the question is refused (NOT_YET is thrown and caught again per object): three
 *   keeps the program, has not read it yet, and does so in the first real draw. Without the browser's parallel
 *   compiler (KHR_parallel_shader_compile) nothing is lost: the first draw waits as it always did.
 * DEPENDENCIES: THREE r147 (look at this file again when it is updated). Used by boot.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const NOT_YET = new Error("the program is still being linked");
  /** The longest (ms) to wait for the driver before the first draw is made anyway. */
  const PATIENCE = 4000;

  /** Everything the camera sees now: meshes, points and sprites. */
  function inView(scene, camera) {
    const eye = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const list = [];
    scene.traverseVisible(function (o) {
      if (!o.layers.test(camera.layers)) return;
      if (o.isSprite) list.push(o);
      else if (!o.isMesh && !o.isPoints && !o.isLine) return;
      else if (!o.frustumCulled || eye.intersectsObject(o)) list.push(o);
    });
    return list;
  }

  /** Draws every object in one flat colour, its number: which of them can really be seen (`seen`). */
  const NUMBER = new THREE.ShaderMaterial({
    uniforms: { id: { value: 0 } },
    vertexShader:
      "#include <common>\nvoid main() {\n#include <begin_vertex>\n#include <project_vertex>\n}",
    fragmentShader:
      "uniform float id;\nvoid main() { gl_FragColor = vec4(id / 255.0, 0.0, 0.0, 1.0); }",
    side: THREE.DoubleSide,
  });
  const MAP = 96;
  /** A material that covers less than this share of the picture may come a moment later. */
  const ENOUGH = 0.008;

  /** The points each number has in a small picture of `scene` (index = number, 0 = the background). */
  function countPoints(renderer, scene, camera) {
    const target = new THREE.WebGLRenderTarget(MAP, MAP);
    const shadows = renderer.shadowMap.enabled;
    const px = new Uint8Array(MAP * MAP * 4);
    renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, MAP, MAP, px);
    renderer.setRenderTarget(null);
    renderer.shadowMap.enabled = shadows;
    target.dispose();
    const points = new Array(256).fill(0);
    for (let i = 0; i < px.length; i += 4) points[px[i]] += 1;
    return points;
  }

  /**
   * The materials that make up the picture: of all solid ones among `objects`, those that cover enough of it, with
   * everything in front of them taken into account. (In the void deck two thirds of what the camera points at is
   * behind a pillar or a hedge.)
   */
  function seen(renderer, camera, objects) {
    const solid = objects.filter(
      (o) => o.isMesh && !Array.isArray(o.material) && !o.material.transparent,
    );
    const mats = [...new Set(solid.map((o) => o.material))].slice(0, 255);
    const flat = new THREE.Scene();
    const colours = mats.map(function (m, i) {
      const c = NUMBER.clone();
      c.uniforms.id.value = i + 1;
      return c;
    });
    // each object again, in its number: same place and shape, nothing copied
    flat.children = solid.map((o) =>
      Object.create(o, {
        material: { value: colours[mats.indexOf(o.material)], writable: true },
        children: { value: [] },
        parent: { value: flat, writable: true },
        matrixWorldAutoUpdate: { value: false, writable: true },
      }),
    );
    const points = countPoints(renderer, flat, camera);
    return new Set(mats.filter((m, i) => points[i + 1] > ENOUGH * MAP * MAP));
  }

  /** Refuse to read a program until `fn` is through. */
  function withoutReading(renderer, fn) {
    const gl = renderer.getContext();
    const { debug } = renderer;
    const check = debug.checkShaderErrors;
    debug.checkShaderErrors = false;
    gl.getProgramParameter = function () {
      throw NOT_YET;
    };
    try {
      fn();
    } finally {
      delete gl.getProgramParameter; // the browser's own again
      debug.checkShaderErrors = check;
    }
  }

  /** Hand one object to three's compiler. A see-through material with two sides is drawn as two shaders. */
  function submit(o, compile) {
    const mats = [].concat(o.material);
    const sides = mats.map((m) => m.side);
    const twice = mats.some((m) => m.transparent && m.side === THREE.DoubleSide);
    (twice ? [THREE.BackSide, THREE.FrontSide] : [null]).forEach(function (side) {
      if (side !== null) mats.forEach((m) => Object.assign(m, { side, needsUpdate: true }));
      try {
        compile(o);
      } catch (err) {
        if (err !== NOT_YET) throw err;
      }
    });
    if (twice) mats.forEach((m, i) => Object.assign(m, { side: sides[i], needsUpdate: true }));
  }

  /** Start building the shaders of `objects`, lit and fogged as in `scene`; does not wait for them. */
  function link(renderer, scene, camera, objects) {
    // the scene as it is, except that a walk through it meets only these objects
    const view = Object.create(scene, {
      traverse: { value: (compile) => objects.forEach((o) => submit(o, compile)) },
      traverseVisible: { value: (fn) => scene.traverseVisible(fn) },
    });
    withoutReading(renderer, () => renderer.compile(view, camera));
  }

  /**
   * The same for materials in use, under other lights than those of the picture (a quality tier not in play yet).
   * three takes the lights of a material for settled when it has compiled it: make it look again at the next draw.
   */
  function linkOther(renderer, scene, camera, objects) {
    link(renderer, scene, camera, objects);
    objects.forEach((o) =>
      [].concat(o.material).forEach((m) => (renderer.properties.get(m).lightsStateVersion = -1)),
    );
  }

  const plain = new Map(); // what it depends on -> a depth material like the one three draws shadows with
  /** The material an object's shadow is drawn with: its own, or one like three's (WebGLShadowMap, getDepthMaterial). */
  function depthOf(o) {
    const m = [].concat(o.material)[0];
    const cut = m.alphaTest > 0 && Boolean(m.map || m.alphaMap); // three takes a plain copy for cut-out leaves
    if (o.customDepthMaterial && !cut) return o.customDepthMaterial;
    const turned = [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide][m.side];
    const side = m.shadowSide === null ? turned : m.shadowSide;
    const key = [side, m.alphaTest > 0, Boolean(m.map), Boolean(m.alphaMap)].join();
    if (!plain.has(key)) {
      const { map, alphaMap, alphaTest } = m;
      const like = { depthPacking: THREE.RGBADepthPacking, side, map, alphaMap, alphaTest };
      plain.set(key, new THREE.MeshDepthMaterial(like));
    }
    return plain.get(key);
  }

  /** One stand-in for every way a shadow is drawn in the scene, to be handed to `linkShadows`. */
  function casters(scene) {
    const kinds = new Map();
    scene.traverse(function (o) {
      if (!o.isMesh || !(o.castShadow || o.isSkinnedMesh)) return; // (a person far away casts none for now)
      const material = depthOf(o);
      const key = [material.uuid, o.isInstancedMesh, Boolean(o.instanceColor), o.isSkinnedMesh];
      kinds.set(key.join(), Object.create(o, { material: { value: material } }));
    });
    return [...kinds.values()];
  }

  /** `linkOther` for the shaders that draw the shadows: into a texture and without fog, both part of what three compiles. */
  function linkShadows(renderer, scene, camera, stands) {
    const target = new THREE.WebGLRenderTarget(1, 1);
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    linkOther(renderer, Object.create(scene, { fog: { value: null } }), camera, stands);
    renderer.setRenderTarget(was);
    target.dispose();
  }

  /** Resolves when the driver has finished (or cannot tell); the page keeps drawing meanwhile. */
  async function linked(renderer, breathe) {
    const gl = renderer.getContext();
    const ext = gl.getExtension("KHR_parallel_shader_compile");
    const t0 = performance.now();
    const busy = () =>
      renderer.info.programs.some(
        (p) => !gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR),
      );
    while (ext && performance.now() - t0 < PATIENCE && busy()) await breathe();
    return Boolean(ext);
  }

  /** What waits for its shader is on this layer, which no camera draws. */
  const LATER = 9;
  const waiting = new Map(); // material -> the objects that wait for it

  /** How large a thing is (m): the sky and the ground come before a stool. */
  function size(o) {
    if (!o.geometry) return 0;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    return o.geometry.boundingSphere.radius;
  }

  /** Keep the objects of a material out of the picture until `show`, which begins with the largest. */
  function hold(objects) {
    const large = new Map(objects.map((o) => [o, size(o)]));
    [...objects]
      .sort((a, b) => large.get(b) - large.get(a))
      .forEach(function (o) {
        if (!waiting.has(o.material)) waiting.set(o.material, []);
        waiting.get(o.material).push(o);
        o.layers.set(LATER);
      });
  }

  /** Bring back what waits for the next material; false when nothing waits. */
  function show() {
    const [first] = waiting;
    if (!first) return false;
    waiting.delete(first[0]);
    first[1].forEach((o) => o.layers.set(0));
    return true;
  }

  G.Warm = {
    inView,
    seen,
    link,
    linkOther,
    casters,
    linkShadows,
    linked,
    hold,
    show,
    waiting: () => [...waiting.values()].flat(),
  };
})((window.KQ = window.KQ || {}));
