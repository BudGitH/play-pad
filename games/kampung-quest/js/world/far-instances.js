/* Kampung Quest — trees, stools and pigeons by part of the world (KQ.WorldParts.FarInstances), PLAY-036: each of these is
   one instanced mesh for the whole world, and three.js cannot leave out the instances that are out of sight. Since the
   world grew by Pasir Ris, the old town drew every tree of the new one behind the fog. Here each such mesh is cut in two
   at the edge of the new town; the half that lies wholly in the fog is not drawn. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});

  /** Between Gelam Bay (x to 372 m) and Pasir Ris (from 478 m). */
  const CUT = 430;
  /** The meshes that stand still, all over the world. */
  const STILL =
    /^(treeTrunks|treeTrunksStreet|treeLeafCards|treeLeafCardsStreet|treeCanopy|shrubs|grassTufts|tableTops|tableLegs|stools|tableDrinks|chopePackets|pigeons)$/;
  const SMALL = /^(grassTufts|table|stools|chopePackets|pigeons)/;
  /** Beyond this (m) nothing is seen: small things are less than a pixel or two, the rest has the colour of the fog (its end is at 340). */
  const REACH = { small: 180, tall: 345 };

  /** An instanced mesh like `im` with the instances `ids` of it, in the same order, and the ground they cover. */
  function part(im, ids) {
    const out = new THREE.InstancedMesh(im.geometry, im.material, ids.length);
    const box = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    ids.forEach(function (from, to) {
      im.getMatrixAt(from, m);
      out.setMatrixAt(to, m);
      const [x, z] = [m.elements[12], m.elements[14]];
      Object.assign(box, { x0: Math.min(box.x0, x), x1: Math.max(box.x1, x) });
      Object.assign(box, { z0: Math.min(box.z0, z), z1: Math.max(box.z1, z) });
      if (!im.instanceColor) return;
      im.getColorAt(from, c);
      out.setColorAt(to, c);
    });
    const { name, castShadow, receiveShadow, frustumCulled, customDepthMaterial, renderOrder } = im;
    Object.assign(out, { name, castShadow, receiveShadow, frustumCulled, renderOrder });
    if (customDepthMaterial) out.customDepthMaterial = customDepthMaterial;
    Object.assign(out.userData, im.userData, { fullCount: ids.length, span: box });
    return out;
  }

  /** The things ({ x, z }) of the one and of the other side of the cut, as far as there are any. */
  const sides = (list) =>
    [list.filter((o) => o.x < CUT), list.filter((o) => o.x >= CUT)].filter((s) => s.length);

  /** Note on a mesh that stands on one side only which ground it covers, so that `show` can leave it out. */
  function span(im) {
    const e = im.instanceMatrix.array;
    const box = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
    for (let i = 0; i < im.count; i += 1) {
      const [x, z] = [e[i * 16 + 12], e[i * 16 + 14]];
      Object.assign(box, { x0: Math.min(box.x0, x), x1: Math.max(box.x1, x) });
      Object.assign(box, { z0: Math.min(box.z0, z), z1: Math.max(box.z1, z) });
    }
    im.userData.span = box;
    return im;
  }

  /** Cut every such mesh of the world's group in two; a mesh on one side only stays as it is. */
  function split(group) {
    group.children
      .filter((o) => o.isInstancedMesh && !o.userData.span && STILL.test(o.name))
      .forEach(function (im) {
        const sides = [[], []];
        const m = new THREE.Matrix4();
        for (let i = 0; i < im.count; i += 1) {
          im.getMatrixAt(i, m);
          sides[m.elements[12] < CUT ? 0 : 1].push(i);
        }
        if (!sides[0].length || !sides[1].length) return;
        group.remove(im);
        group.add(...sides.map((ids) => part(im, ids)));
        im.dispose();
      });
  }

  /** Show the halves that reach out of the fog at (x, z). */
  function show(meshes, x, z) {
    meshes.forEach(function (m) {
      const b = m.userData.span;
      const dx = Math.max(b.x0 - x, x - b.x1, 0);
      const dz = Math.max(b.z0 - z, z - b.z1, 0);
      m.visible = Math.hypot(dx, dz) < (SMALL.test(m.name) ? REACH.small : REACH.tall);
    });
  }

  P.FarInstances = { split, show, sides, span };
})((window.KQ = window.KQ || {}));
