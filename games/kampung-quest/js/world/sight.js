/* ============================================================================
 * FILE: sight.js
 * PURPOSE: What can the picture show? (KQ.WorldParts.Sight.) A thing far to the side of the camera still costs a walk
 *          through all its parts, and its shadow a draw. `aim` takes the camera and the sun once a frame; `sphere` and
 *          `box` then tell whether a thing, or the shadow it throws, can reach the picture at all.
 * BUSINESS CONTEXT: AC-14: the hawker centre stays smooth on a slow phone (PLAY-044). Nothing that could be seen may be
 *   left out, so every answer errs on the side of "yes".
 * DEPENDENCIES: THREE. Used by js/world/shadow-cast.js and js/game/draw-list.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  /** The lowest floor (m) a shadow can fall on: the train platform below the street. */
  const LOWEST = -12;
  const frustum = new THREE.Frustum();
  const m = new THREE.Matrix4();
  /** The way a shadow falls, per metre of height. */
  const fall = new THREE.Vector3();
  let lit = false;

  /** Look through `camera`, with the sun in `light` (a directional light; without one there are no shadows). */
  function aim(camera, light) {
    camera.updateMatrixWorld();
    m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(m);
    lit = Boolean(light);
    if (!lit) return;
    fall.subVectors(light.target.position, light.position);
    fall.multiplyScalar(1 / Math.max(0.02, -fall.y));
  }

  /** How much nearer to the inside of a plane a shadow gets on its way down from height `top`. */
  const gain = (n, top) => (lit ? Math.max(0, n.dot(fall) * Math.max(0, top - LOWEST)) : 0);

  /** Can a ball of radius `r` around (x, y, z), or its shadow, be in the picture? */
  function sphere(x, y, z, r) {
    return frustum.planes.every(function (p) {
      const n = p.normal;
      return n.x * x + n.y * y + n.z * z + p.constant + r + gain(n, y + r) >= 0;
    });
  }

  /** Can what stands inside a THREE.Box3, or its shadow, be in the picture? */
  function box(b) {
    return frustum.planes.every(function (p) {
      const n = p.normal;
      const x = n.x > 0 ? b.max.x : b.min.x;
      const y = n.y > 0 ? b.max.y : b.min.y;
      const z = n.z > 0 ? b.max.z : b.min.z;
      return n.x * x + n.y * y + n.z * z + p.constant + gain(n, b.max.y) >= 0;
    });
  }

  P.Sight = { aim, sphere, box };
})((window.KQ = window.KQ || {}));
