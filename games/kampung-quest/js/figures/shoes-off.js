/* ============================================================================
 * FILE: shoes-off.js
 * PURPOSE: Shoes come off (F.shoesOff): the shoes, sandals and soles of a drawn figure take the colour of its skin, or
 *          of its socks, and get their own colour back.
 * BUSINESS CONTEXT: features/kampung-quest-town-life/requirements.md (AC-M2): nobody stands on the carpet of a mosque
 *   in shoes. Children learn from what they see here.
 * HOW IT WORKS: whoever builds a geometry (villager-rig.js, dani-wear.js) calls F.markShoes with the corners of the
 *   shoes and both colours; F.shoesOff writes the wanted one into the colour attribute, only when it changes. The
 *   people of the crowd have a number in the shader for it instead (crowd-body.js, code 1024).
 * DEPENDENCIES: THREE (r147). Classic script; loaded before dani-wear.js and villager-rig.js.
 * HOW TO TEST: tests/kampung-quest-mosque.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  /**
   * Remember which corners of a geometry are shoes.
   * @param {THREE.BufferGeometry} g with its colours as worn
   * @param {{i:number, off:number[]}[]} corners index and the linear rgb without the shoe
   */
  F.markShoes = function (g, corners) {
    const { color } = g.attributes;
    const worn = corners.map((c) => [0, 1, 2].map((k) => color.array[c.i * 3 + k]));
    color.shoes = { corners, worn, off: false };
  };

  /** Take the shoes of a figure off, or put them on again. Cheap when nothing changes. */
  F.shoesOff = function (rig, off) {
    [rig.villagerBody, rig.daniClothes].forEach(function (mesh) {
      const color = mesh && mesh.visible && mesh.geometry.attributes.color;
      const s = color && color.shoes;
      if (!s || s.off === off) return;
      s.off = off;
      s.corners.forEach((c, n) => color.array.set(off ? c.off : s.worn[n], c.i * 3));
      color.needsUpdate = true;
    });
  };
})((window.KQ = window.KQ || {}));
