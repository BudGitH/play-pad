/* ============================================================================
 * FILE: shadow-cast.js
 * PURPOSE: Keeps the shadow pass of the static town small (KQ.WorldParts.ShadowCast). A merged mesh holds a whole ground
 *          cell, door handles and all, and three.js draws all of it again into the shadow map.
 * HOW: the index of such a mesh starts with the triangles that throw a visible shadow (batch-build.js). While the shadow
 *      map is drawn, only those are, and a mesh whose casters stand outside the sun's view is left out. On the high tier
 *      (a shadow map of FULL_MAP pixels) small things keep their shadows too.
 * DEPENDENCIES: THREE r147 (WebGLShadowMap.render, LightShadow.updateMatrices / getFrustum).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const FULL_MAP = 2048;
  const list = [];

  /** Register a merged mesh. cast = { n: index entries that throw shadows, box: the box round them }. */
  function add(mesh, cast) {
    list.push({ mesh, cast });
  }

  /** Forget a mesh that has left the town. */
  function drop(mesh) {
    const i = list.findIndex((it) => it.mesh === mesh);
    if (i !== -1) list.splice(i, 1);
  }

  /** Set one mesh up for the shadow pass. Returns: false when it has nothing to throw into the sun's view. */
  function prepare(it, frustum, full) {
    const n = full ? it.mesh.geometry.index.count : it.cast.n;
    if (!n || (!full && !frustum.intersectsBox(it.cast.box))) return false;
    it.mesh.geometry.drawRange.count = n;
    return true;
  }

  /** Make a renderer draw only the casters of the registered meshes into the sun's shadow map. */
  function attach(renderer) {
    const map = renderer.shadowMap;
    const render = map.render;
    map.render = function (lights, scene, camera) {
      if (lights.length !== 1 || !map.enabled || !(map.autoUpdate || map.needsUpdate))
        return render.call(map, lights, scene, camera);
      const shadow = lights[0].shadow;
      shadow.updateMatrices(lights[0]);
      const used = list.filter((it) => it.mesh.castShadow && it.mesh.visible);
      used.forEach((it) => {
        it.mesh.castShadow = prepare(it, shadow.getFrustum(), shadow.mapSize.x >= FULL_MAP);
      });
      render.call(map, lights, scene, camera);
      used.forEach((it) => {
        it.mesh.castShadow = true;
        it.mesh.geometry.drawRange.count = Infinity;
      });
    };
  }

  P.ShadowCast = { add, drop, attach };
})((window.KQ = window.KQ || {}));
