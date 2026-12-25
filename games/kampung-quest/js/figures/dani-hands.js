/* ============================================================================
 * FILE: dani-hands.js
 * PURPOSE: Dani's hands in the prayer: palms on the mat, the knees and the thighs, and tilted to the face in doa,
 *          as everyone else's (prayer-hands.js). His model and his clothes are as they were.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-13).
 * HOW IT WORKS: wraps F.pose for a rig that wears his body. The arms are solved once per look, from the points of
 *   his body and clothes as they are drawn; F.wearDani forgets the fits.
 * DEPENDENCIES: THREE (r147), prayer-hands.js, dani-body.js, animator.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** Forehead and palms rest this high (m): the thickness of a mat. */
  const REST = 0.006;
  const plainPose = F.pose;

  /** The strongest bone of a vertex. */
  function mainBone(g, i) {
    const w = g.attributes.skinWeight.array;
    let best = i * 4;
    for (let k = best + 1; k < i * 4 + 4; k += 1) if (w[k] > w[best]) best = k;
    return g.attributes.skinIndex.array[best];
  }

  /** The points of his body and clothes as drawn, in the figure's space, by bone (`skin`: without the clothes). */
  function points(rig, skin) {
    const names = F.DaniBodyData.bones;
    const out = {};
    names.forEach((n) => (out[n] = []));
    rig.group.updateMatrixWorld(true);
    rig.daniBody.skeleton.update();
    const p = new THREE.Vector3();
    [rig.daniBody, skin ? null : rig.daniClothes].forEach(function (mesh) {
      if (!mesh || !mesh.visible) return;
      const used = new Set(mesh.geometry.index.array); // skin under cloth is left out of the index
      used.forEach(function (i) {
        mesh.boneTransform(i, p.fromBufferAttribute(mesh.geometry.attributes.position, i));
        out[names[mainBone(mesh.geometry, i)]].push([p.x, p.y, p.z]);
      });
    });
    return out;
  }

  /** The plain posture with the palms turned, for the solver. */
  function strike(rig, name, phase) {
    plainPose(rig, name, phase, 1);
    F.PrayerHands.palms(rig, name, 1);
  }

  /** The lowest of some points. */
  const lowest = (list) => list.reduce((low, q) => Math.min(low, q[1]), Infinity);

  /** Once per look and hat: what the sujud solver must be told so his palms (not a long cuff) come to rest on the mat. */
  function fitSujud(rig, phase) {
    const { sujud } = rig.daniHands;
    const { headContour } = rig.dims;
    if (!sujud.has(headContour)) {
      const fit = (rig.dims.kneel = { hip: 0, head: 0, palm: 0 });
      F.PrayerHands.aside(rig, function () {
        for (let i = 0; i < 8; i += 1) {
          strike(rig, "sujud", phase);
          fit.palm -= (lowest(points(rig, true).handL) - REST) * 0.6;
        }
      });
      sujud.set(headContour, fit);
      sujud.set(rig.dims.headContour, fit); // his cap has turned peak-back meanwhile
    }
    rig.dims.kneel = sujud.get(headContour);
  }

  F.pose = function (rig, name, phase01, weight) {
    if (!F.isDaniV2(rig)) return plainPose(rig, name, phase01, weight);
    const hands = rig.daniHands;
    if (name === "sujud") fitSujud(rig, phase01);
    F.PrayerHands.fit(rig, name, phase01, hands);
    plainPose(rig, name, phase01, weight);
    const w = weight === undefined ? 1 : Math.max(0, Math.min(1, weight));
    F.PrayerHands.rest(rig, name, w, hands);
  };

  const plainWear = F.wearDani;
  /** New clothes: the hands are fitted again when they are next needed. */
  F.wearDani = function (rig, look) {
    rig.daniHands = {
      J: F.DaniBodyData.joints,
      pose: strike,
      points,
      round: 0,
      sujud: new Map(),
    };
    return plainWear.call(F, rig, look);
  };
})((window.KQ = window.KQ || {}));
