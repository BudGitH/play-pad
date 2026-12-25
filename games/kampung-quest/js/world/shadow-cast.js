/* ============================================================================
 * FILE: shadow-cast.js
 * PURPOSE: Keeps the shadow pass of the static town small (KQ.WorldParts.ShadowCast). A merged mesh holds a whole ground
 *          cell, door handles and all, and three.js draws all of it again into the shadow map.
 * HOW: the index of such a mesh starts with the triangles that throw a visible shadow (batch-build.js). While the shadow
 *      map is drawn, only those are, and a mesh whose casters stand outside the sun's view, or throw
 *      their shadow outside the picture (sight.js), is left out. On the high tier
 *      (a shadow map of FULL_MAP pixels) small things keep their shadows too; on the low tier (LOW_MAP) hedges throw none:
 *      they are the finest meshes of the town and stand on their own dark soil.
 * DEPENDENCIES: THREE r147 (WebGLShadowMap.render, LightShadow.updateMatrices / getFrustum).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const FULL_MAP = 2048;
  const LOW_MAP = 1024;
  const HEDGE = /^batch:hedge/;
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
  function prepare(it, frustum, map, seen) {
    const full = map >= FULL_MAP;
    if (map <= LOW_MAP && HEDGE.test(it.mesh.name)) return false;
    const n = full ? it.mesh.geometry.index.count : it.cast.n;
    if (!n || (!full && !(frustum.intersectsBox(it.cast.box) && seen(it.cast.box)))) return false;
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
      // only the game's own frames: the title backdrop draws its shadows once and looks at them from all sides
      const seen = P.ShadowCast.forOneView ? P.Sight.box : () => true;
      used.forEach((it) => {
        it.mesh.castShadow = prepare(it, shadow.getFrustum(), shadow.mapSize.x, seen);
      });
      render.call(map, lights, scene, camera);
      used.forEach((it) => {
        it.mesh.castShadow = true;
        it.mesh.geometry.drawRange.count = Infinity;
      });
    };
  }

  /** `forOneView`: the shadows are drawn for the view that P.Sight looks at, and anew for the next (draw-list.js). */
  P.ShadowCast = { add, drop, attach, forOneView: false };
})((window.KQ = window.KQ || {}));
