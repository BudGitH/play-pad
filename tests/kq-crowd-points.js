// Browser-side test helper: what the instanced crowd draws, read back from the kit's own buffers.
// `KQCrowd.posed(kit)` repeats the vertex shader of js/figures/crowd-body.js on the CPU for every person drawn in
// the last frame: the bones from the kit's bone picture, the girth, the belly and the seat offset.
// Used by kampung-quest-crowd-model.spec.mjs, -quality-scale.spec.mjs and kq-seating-probe.mjs.
(function () {
  "use strict";
  const HEAD = 15;
  const NAMES = () => window.KQ.Figures.VillagerKit.bones.concat("head");

  /** One corner in the person's own space. */
  function bend(g, i, bones, row, mode, girth) {
    const p = g.attributes.position;
    const look = g.attributes.aLook;
    let z = p.getZ(i) + (Math.max(0, girth - 1.05) * 0.75 * look.getZ(i)) / 255;
    if (mode === 2) z += g.attributes.aSeat.getX(i);
    if (mode === 3) z += g.attributes.aSeat.getY(i);
    const free = mode === 1 ? look.getY(i) / 255 : 0;
    const mix = new Float64Array(12);
    let headed = 0;
    let top = [0, 0];
    const add = (bone, w) => {
      for (let k = 0; k < 12; k += 1) mix[k] += w * bones[(row * 16 + bone) * 12 + k];
    };
    for (let k = 0; k < 4; k += 1) {
      const bone = g.attributes.aBone.array[i * 4 + k];
      const w = g.attributes.aShare.array[i * 4 + k] / 255;
      if (bone === 8 || bone === HEAD) headed += w;
      if (w > top[1]) top = [bone, w];
      const hung = bone >= 1 && bone <= 6 ? free : 0;
      add(bone, w * (1 - hung));
      add(0, w * hung);
    }
    const thin = 1 + (girth - 1) * Math.min(1, headed);
    const v = [p.getX(i) / thin, p.getY(i), z / thin, 1];
    const at = [0, 1, 2].map((r) => v.reduce((s, c, k) => s + c * mix[r * 4 + k], 0));
    return { at, bone: top[0] };
  }

  /** Every body and head piece drawn: { name, person (row), points: [[x, y, z, part]], index }. */
  function posed(kit) {
    const out = [];
    const m = new window.THREE.Matrix4();
    Object.keys(kit.meshes).forEach(function (name) {
      const mesh = kit.meshes[name];
      if (!mesh.userData.figure) return;
      const g = mesh.geometry;
      for (let n = 0; n < mesh.count; n += 1) {
        const [, code, girth, row] = g.attributes.iWear.array.slice(n * 4, n * 4 + 4);
        mesh.getMatrixAt(n, m);
        const v = new window.THREE.Vector3();
        const points = [];
        for (let i = 0; i < g.attributes.position.count; i += 1) {
          const { at, bone } = bend(g, i, kit.bones.image.data, row, (code >> 6) & 3, girth);
          v.set(...at).applyMatrix4(m);
          points.push([v.x, v.y, v.z, NAMES()[bone].replace("foot", "knee")]);
        }
        out.push({ name, person: row, points, index: g.index.array });
      }
    });
    return out;
  }

  window.KQCrowd = { posed };
})();
