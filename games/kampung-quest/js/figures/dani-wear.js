/* ============================================================================
 * FILE: dani-wear.js
 * PURPOSE: Dani's wardrobe: every tailor outfit, the ihram and the small extras as clothes cut from his own
 *          body (dani-cloth.js), drawn as one more skinned mesh on the same bones.
 * BUSINESS CONTEXT: features/kampung-quest-dani-default/requirements.md (AC-3, AC-4). Before this file a
 *   change of clothes swapped him for the old jointed body.
 * HOW IT WORKS: an outfit spec (KQ.Sim.Wardrobe.specFor, merged into rig.faceSpec by F.dressHuman) becomes a
 *   list of pieces { cloth, hex, print }. A printed piece samples the torso wrap of the look's atlas, the
 *   rest are plain vertex colours, so the whole outfit is one draw. The body's triangles under the cloth are
 *   left out of its index, so skin or his own vest can never poke through.
 * DEPENDENCIES: THREE (r147), dani-body.js, dani-cloth.js, dani-trims.js, dress-extras.js, humanoid-shapes.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const C = F.Cloth;
  const TAU = Math.PI * 2;
  /** His skin as painted on the body's atlas. */
  const SKIN = "#f2ac7d";
  const SOCK = "#f6f5f0";
  const IHRAM = { cloth: "#f7f6f1", belt: "#b9a98a", sole: "#7a5434", strap: "#a8794b" };
  // T-pose landmarks (m)
  const WAIST = 0.5;
  const SLEEVE = { short: 0.215, long: 0.35 };
  /** Where a shoulder ends and the sleeve's own colour starts. */
  const ARMHOLE = 0.135;
  const MID_Z = 0.03;
  /** The print's height range on the torso wrap: fraction 0 at the waist joint, 1 at the neck joint. */
  const PRINT = { y0: 0.5, h: 0.34 };
  /** The line round the neck, a little lower in front. */
  const NECK = (q) => 0.822 - 0.1 * (q.p[2] - MID_Z) - q.p[1];
  /** Middle of the lower leg: [height, |x|, z]. */
  const SHIN = [
    [0, 0.114, 0.002],
    [0.1, 0.112, 0],
    [0.14, 0.1055, 0],
    [0.24, 0.096, 0.005],
    [0.31, 0.09, 0.02],
  ];

  const clamp01 = (t) => Math.max(0, Math.min(1, t));
  /** Smooth 0..1 between two heights (either order). */
  const ramp = (x, a, b) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  /** Centre of a leg at a height. */
  function shinAt(y) {
    let i = 1;
    while (i < SHIN.length - 1 && y > SHIN[i][0]) i += 1;
    const [a, b] = [SHIN[i - 1], SHIN[i]];
    const t = clamp01((y - a[0]) / (b[0] - a[0]));
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  let body = null;
  /** His body as one welded cloth (cut once), the source of every garment. */
  function bodyCloth(geo) {
    if (body) return body;
    const { position, skinIndex, skinWeight } = geo.attributes;
    const bones = F.DaniBodyData.bones.length;
    body = C.weld(position, geo.index, function (i) {
      const w = new Array(bones).fill(0);
      for (let c = 0; c < 4; c += 1)
        w[skinIndex.array[i * 4 + c]] += skinWeight.array[i * 4 + c] / 255;
      return w;
    });
    return body;
  }

  /** A strip of the body between two heights, not the arms. */
  function band(low, high) {
    const a = C.clip(body, (q) => q.p[1] - low);
    return C.copy(C.clip(a, (q) => high - q.p[1]));
  }

  /** Weights of a trouser leg: thigh and shin, softer over the knee than the skin. */
  function legWeights(side, y) {
    const w = new Array(F.DaniBodyData.bones.length).fill(0);
    const knee = ramp(y, 0.3, 0.2);
    const at = side > 0 ? 1 : 4;
    w[at] = 1 - knee;
    w[at + 1] = knee;
    return w;
  }

  /** Weights of a skirt: the hips at the top, then both legs, shared across the middle. */
  function skirtWeights(x, y) {
    const w = new Array(F.DaniBodyData.bones.length).fill(0);
    const left = ramp(x, -0.12, 0.12);
    const legs = ramp(y, 0.47, 0.33);
    w[0] = 1 - legs;
    [left, 1 - left].forEach(function (s, i) {
      const own = legWeights(i ? -1 : 1, y);
      own.forEach((v, b) => (w[b] += v * s * legs));
    });
    return w;
  }

  /** Shirt, robe top or coat: the trunk with sleeves, cut at the neck, the wrists and `low`. */
  function shirt(sleeve, low) {
    let M = C.clip(body, NECK);
    M = C.clip(M, (q) => q.p[1] - low);
    M = C.copy(C.clip(M, (q) => sleeve - Math.abs(q.p[0])));
    const long = sleeve > 0.3;
    C.inflate(M, function (q) {
      const out = ramp(Math.abs(q.p[0]), 0.13, sleeve);
      const close = 0.005 * ramp(q.p[1], 0.76, 0.82); // sits closer at the collar
      const loose = 0.007 * ramp(q.p[1], 0.56, 0.46); // hangs clear of the waistband
      return 0.011 - close + loose + out * (long ? 0.003 : 0.007);
    });
    C.smooth(M, 3);
    C.loopsWhere(M, (c) => c[1] > 0.6).forEach((r) => C.hem(M, r, 0.007));
    return M;
  }

  /** Turn the lower rim(s) of a garment in. */
  function finish(M, below) {
    C.loopsWhere(M, (c) => c[1] < below).forEach((r) => C.hem(M, r, 0.007));
    return C.normals(M);
  }

  /**
   * Trousers (hem at the ankle) or shorts (hem at the knee) from the shape of his own shorts.
   * `trim` = how much narrower than those (0..1); under a skirt they must not push it out.
   */
  function trousers(hemY, trim) {
    const M = band(0.31, WAIST - 0.02);
    C.inflate(M, 0.002);
    M.v.forEach(function (q) {
      const s = Math.sign(q.p[0]);
      const slim = trim * ramp(q.p[1], 0.4, 0.31) * ramp(Math.abs(q.p[0]), 0.02, 0.1);
      q.p[0] += (s * shinAt(0.31)[0] - q.p[0]) * slim;
      q.p[2] += (shinAt(0.31)[1] - q.p[2]) * slim;
    });
    const long = hemY < 0.12;
    const steps = [0.285, 0.26, 0.235, 0.2, 0.165, 0.13, 0.1, 0.066].filter(
      (y) => y > hemY + 0.012,
    );
    C.loopsWhere(M, (c) => c[1] < 0.35).forEach(function (ring) {
      C.extrude(M, ring, steps.concat(hemY), function (q, y) {
        const s = Math.sign(q.p[0]);
        const [cx, cz] = shinAt(y);
        const [c0, z0] = shinAt(0.31);
        const k = Math.max(trim, (long ? 0.95 : 0.4) * ramp(y, 0.33, 0.09)) - trim;
        const dx = Math.abs(q.p[0]) - c0;
        const dz = q.p[2] - z0;
        const r = Math.hypot(dx / 0.053, dz / 0.06);
        const f = 1 - k + k / r;
        return { p: [s * (cx + dx * f), y, cz + dz * f], w: legWeights(s, y) };
      });
    });
    return finish(M, 0.4);
  }

  /** Skirt shape by height: half width, half depth. */
  const BELL = [
    [0.06, 0.196, 0.136],
    [0.2, 0.202, 0.142],
    [0.3, 0.197, 0.141],
    [0.38, 0.186, 0.135],
    [0.46, 0.168, 0.126],
  ];

  /** Let a garment's waist rim fall as a skirt to `hemY`, in soft folds. */
  function drape(M, hemY, extra) {
    const more = extra || 0;
    const heights = [0.46, 0.42, 0.38, 0.33, 0.28, 0.24, 0.2, 0.15, 0.1].filter(
      (y) => y > hemY + 0.015,
    );
    C.loopsWhere(M, (c) => c[1] < WAIST + 0.03).forEach(function (ring) {
      C.extrude(M, ring, heights.concat(hemY), function (q, y) {
        let i = 1;
        while (i < BELL.length - 1 && y > BELL[i][0]) i += 1;
        const t = clamp01((y - BELL[i - 1][0]) / (BELL[i][0] - BELL[i - 1][0]));
        const at = (c) => BELL[i - 1][c] + (BELL[i][c] - BELL[i - 1][c]) * t + more;
        const a = Math.atan2(q.p[0] / 0.162, (q.p[2] - 0.038) / 0.128);
        const fold = 1 + 0.022 * Math.sin(a * 9) * ramp(y, 0.42, 0.2);
        const p = [at(1) * fold * Math.sin(a), y, MID_Z + at(2) * fold * Math.cos(a)];
        return { p, w: skirtWeights(p[0], y) };
      });
    });
    return finish(M, 0.45);
  }

  /** The top line of a shoe: under the ankle bones. */
  const COLLAR = (q) => 0.08 - q.p[1];

  /** The skin of his feet as a closed shoe: puffed, ironed, flat underneath. */
  function shoes() {
    const M = C.copy(C.clip(body, COLLAR));
    C.inflate(M, 0.012);
    C.smooth(M, 3);
    M.v.forEach((q) => (q.p[1] = q.p[1] < 0.007 ? 0 : q.p[1]));
    return finish(M, 0.2);
  }

  /** Two soles and two straps over the instep, the straps in the pair's own colour. */
  function sandals(strapHex) {
    const sole = C.copy(C.clip(body, (q) => 0.014 - q.p[1]));
    C.inflate(sole, 0.006);
    sole.v.forEach((q) => (q.p[1] = q.p[1] < 0.007 ? 0 : 0.012));
    let strap = C.clip(body, (q) => 0.1 - q.p[1]);
    strap = C.clip(strap, (q) => q.p[2] - 0.045);
    strap = C.clip(strap, (q) => 0.078 - q.p[2]);
    const M = C.inflate(C.copy(C.clip(strap, (q) => q.p[1] - 0.008)), 0.005);
    return [
      { cloth: C.normals(sole), hex: IHRAM.sole },
      { cloth: C.normals(C.smooth(M, 1)), hex: strapHex || IHRAM.strap },
    ];
  }

  /** Split a piece at a height: [above, below]. */
  function split(M, y) {
    return [C.clip(M, (q) => q.p[1] - y), C.clip(M, (q) => y - q.p[1])];
  }

  /** A shirt's pieces: the printed trunk and the plain sleeves. */
  function shirtPieces(M, look) {
    // the armhole leans out below the armpit, so his flanks stay on the printed trunk
    const armhole = (q) => Math.abs(q.p[0]) - ARMHOLE - Math.max(0, 0.68 - q.p[1]);
    const sleeves = C.clip(M, armhole);
    const trunk = C.clip(M, (q) => -armhole(q));
    return [
      { cloth: C.clip(trunk, (q) => q.p[0]), hex: "#ffffff", print: 1 },
      { cloth: C.clip(trunk, (q) => -q.p[0]), hex: "#ffffff", print: -1 },
      { cloth: sleeves, hex: look.arms || look.torso, part: "sleeve" },
    ];
  }

  /** Top of an outfit: a shirt, or a shirt that runs on into a tunic, a coat or a robe. */
  function topPieces(look) {
    const sleeve = look.sleeves === "long" ? SLEEVE.long : SLEEVE.short;
    const sk = look.skirt;
    const tucked = sk || (look.print && look.print.apron);
    if (!sk || !sk.top)
      return shirtPieces(finish(shirt(sleeve, tucked ? 0.478 : 0.445), WAIST), look);
    const M = drape(shirt(sleeve, WAIST), sk.lower ? 0.06 : 0.215);
    const [upper, skirt] = split(M, 0.462);
    return shirtPieces(upper, look).concat({ cloth: skirt, hex: sk.lower || sk.upper });
  }

  /** The lower half of an apron: the front of a wrap to the knee, its edges turned in. */
  function apron() {
    const wrap = C.inflate(band(WAIST - 0.025, WAIST + 0.008), 0.021);
    const front = C.clip(drape(wrap, 0.25, 0.007), (q) => q.p[2] - 0.055);
    const slim = C.copy(
      C.clip(
        C.clip(front, (q) => 0.15 - q.p[0]),
        (q) => 0.15 + q.p[0],
      ),
    );
    C.loopsWhere(slim, () => true).forEach((r) => C.hem(slim, r, 0.006));
    return C.normals(slim);
  }

  /** What he wears below the waist, with the cloth round the hips of a baju Melayu. */
  function lowerPieces(look) {
    const out = [];
    const robe = look.skirt && look.skirt.lower;
    const hemY = look.bareShins ? 0.222 : 0.07;
    const legs = trousers(robe ? 0.12 : hemY, look.skirt ? 0.3 : 0.1);
    out.push({ cloth: legs, hex: look.legs, part: "leg" });
    if (look.skirt && !look.skirt.top) {
      const wrap = C.inflate(band(WAIST - 0.025, WAIST + 0.008), 0.021);
      const cloth = drape(wrap, robe ? 0.09 : 0.27, robe ? 0 : 0.007);
      out.push({ cloth, hex: look.skirt.upper, part: "wrap" });
    }
    if (look.print && look.print.apron) out.push({ cloth: apron(), hex: look.print.apron });
    return out;
  }

  /** Closed shoes with a sole, and white socks under shorts. */
  function feetPieces(look) {
    if (look.sandals) return sandals(look.shoes);
    const [upper, sole] = split(shoes(), 0.016);
    const light = F.trueLin(look.shoes || SKIN).g > 0.72;
    const off = look.bareShins ? SOCK : SKIN; // what shows with the shoes off (shoes-off.js)
    const out = [
      { cloth: upper, hex: look.shoes, off },
      {
        off,
        cloth: sole,
        hex: light ? "#c9c5ba" : F.shadeHex(look.shoes, look.bareShins ? 0.85 : -0.4),
      },
    ];
    if (look.bareShins) {
      const sock = C.smooth(C.inflate(band(0.07, 0.128), 0.004), 1);
      out.push({ cloth: finish(sock, 0.2), hex: SOCK });
    }
    return out;
  }

  /** The ihram: the lower cloth with a belt, the upper cloth over the left shoulder, sandals. */
  function ihramPieces() {
    const chest = C.copy(C.clip(C.clip(body, NECK), (q) => q.p[1] - 0.46));
    const skin = C.clip(chest, (q) => ARMHOLE + 0.03 - Math.abs(q.p[0]));
    let rida = C.clip(chest, (q) => 0.755 + 0.95 * (q.p[0] - 0.02) - q.p[1]);
    rida = C.copy(C.clip(rida, (q) => 0.2 - q.p[0]));
    rida = C.clip(rida, (q) => q.p[0] + 0.16);
    C.smooth(C.inflate(rida, 0.014), 3);
    C.loopsWhere(rida, () => true).forEach((r) => C.hem(rida, r, 0.01));
    const wrap = drape(C.inflate(band(WAIST - 0.02, WAIST + 0.025), 0.017), 0.165, 0.004);
    const belt = C.normals(C.inflate(band(WAIST - 0.012, WAIST + 0.014), 0.022));
    return [
      { cloth: C.normals(skin), hex: SKIN },
      { cloth: C.normals(rida), hex: IHRAM.cloth },
      { cloth: wrap, hex: IHRAM.cloth },
      { cloth: belt, hex: IHRAM.belt },
    ].concat(sandals());
  }

  // ---------- from pieces to one skinned geometry ----------
  /** Texture coordinates of a point on the torso wrap (`half` = +1 his left, -1 his right). */
  function wrapUV(q, half) {
    const b = F.HShape.uvBox("htorso");
    const a = half * Math.abs(Math.atan2(q.p[0], q.p[2] - 0.045));
    const f = Math.max(-0.1, Math.min(1.04, (q.p[1] - PRINT.y0) / PRINT.h));
    return [b.u0 + (0.5 + a / TAU) * (b.u1 - b.u0), b.v0 + ((f + 0.12) / 1.17) * (b.v1 - b.v0)];
  }

  /** The four strongest bones of a point and their shares. */
  function strongest(w) {
    const order = w.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
    const top = order.slice(0, 4);
    const sum = top.reduce((s, e) => s + e[0], 0) || 1;
    return { bones: top.map((e) => (e[0] > 0 ? e[1] : 0)), shares: top.map((e) => e[0] / sum) };
  }

  /** Append a piece to the arrays of the outfit's geometry. */
  function addPiece(acc, piece) {
    const base = acc.position.length / 3;
    const plain = F.HShape.uvBox("hwhite");
    const c = F.trueLin(piece.hex);
    const off = piece.off && F.trueLin(piece.off).toArray();
    piece.cloth.v.forEach(function (q, i) {
      if (off) acc.shoes.push({ i: base + i, off });
      const s = strongest(q.w);
      acc.position.push(...q.p);
      acc.normal.push(...q.n);
      acc.uv.push(...(piece.print ? wrapUV(q, piece.print) : [0.5, (plain.v0 + plain.v1) / 2]));
      acc.color.push(c.r, c.g, c.b);
      acc.skinIndex.push(...s.bones);
      acc.skinWeight.push(...s.shares);
    });
    piece.cloth.t.forEach((i) => acc.index.push(base + i));
  }

  /** One geometry from all pieces. */
  function geometryOf(pieces) {
    const acc = {
      position: [],
      normal: [],
      uv: [],
      color: [],
      shoes: [],
      skinIndex: [],
      skinWeight: [],
      index: [],
    };
    pieces.forEach((p) => addPiece(acc, p));
    const g = new THREE.BufferGeometry();
    const set = (k, size) => g.setAttribute(k, new THREE.Float32BufferAttribute(acc[k], size));
    set("position", 3);
    set("normal", 3);
    set("uv", 2);
    set("color", 3);
    F.markShoes(g, acc.shoes);
    set("skinWeight", 4);
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(acc.skinIndex, 4));
    g.setIndex(acc.index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.3);
    return g;
  }

  /** Is a body point under the cloth of this look (with a margin at every rim)? */
  function coverOf(look) {
    const sleeve = look.sleeves === "long" ? SLEEVE.long : SLEEVE.short;
    const leg = look.bareShins ? 0.24 : 0.09;
    if (look.bare)
      return (q) =>
        (q.p[1] > 0.262 && q.p[1] < 0.49 && Math.abs(q.p[0]) < 0.25) ||
        (q.p[1] >= 0.46 && Math.abs(q.p[0]) < ARMHOLE + 0.03 && NECK(q) > 0);
    const foot = look.sandals ? () => false : (q) => COLLAR(q) > 0.003;
    if (look.ownClothes) return look.shoes ? foot : () => false;
    return function (q) {
      const [ax, y] = [Math.abs(q.p[0]), q.p[1]];
      if (y > 0.46) return ax < sleeve - 0.012 && NECK(q) > 0.008;
      return y > leg || foot(q);
    };
  }

  /** The body's index without the triangles the cloth hides (all three corners covered). */
  function bareIndex(geo, look) {
    const covered = coverOf(look);
    const { position } = geo.attributes;
    const hidden = [];
    for (let i = 0; i < position.count; i += 1)
      hidden.push(covered({ p: [position.getX(i), position.getY(i), position.getZ(i)] }));
    const index = [];
    for (let k = 0; k < geo.index.count; k += 3) {
      const t = [0, 1, 2].map((e) => geo.index.getX(k + e));
      if (!t.every((i) => hidden[i])) index.push(...t);
    }
    return index;
  }

  /** The body geometry with fewer triangles: the same buffers, its own index. */
  function trimmed(full, look) {
    const g = new THREE.BufferGeometry();
    Object.keys(full.attributes).forEach((k) => g.setAttribute(k, full.attributes[k]));
    g.setIndex(bareIndex(full, look));
    g.boundingSphere = full.boundingSphere;
    return g;
  }

  /** The skinned mesh that carries his clothes (made once per rig). */
  function clothesMesh(rig) {
    if (rig.daniClothes) return rig.daniClothes;
    const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), rig.bodyMat);
    mesh.name = "daniClothes";
    mesh.castShadow = mesh.receiveShadow = true;
    rig.group.add(mesh);
    mesh.bind(rig.daniBody.skeleton, new THREE.Matrix4());
    rig.daniClothes = mesh;
    return mesh;
  }

  /** The pieces of a look: the ihram, or a tailor outfit with its extras. */
  function piecesOf(look) {
    if (look.bare) return ihramPieces();
    const extras = F.daniExtras(look, body);
    if (look.ownClothes) return (look.shoes ? feetPieces(look) : []).concat(extras);
    const clothes = [].concat(topPieces(look), lowerPieces(look), feetPieces(look));
    return [].concat(...clothes.map((p) => F.daniTrim(p, look)), extras);
  }

  /**
   * Put a look's clothes on the new body, or take them off (his own vest and shorts are part of the body).
   * @param {object} rig a rig that wears the new body
   * @param {object} full the whole body geometry
   * @param {object|null} look the merged outfit spec (rig.faceSpec; `ownClothes` = only its extras), or null for none
   */
  F.daniClothe = function (rig, full, look) {
    const old = rig.daniClothes && rig.daniClothes.geometry;
    if (rig.daniBody.geometry !== full) rig.daniBody.geometry.dispose();
    rig.daniBody.geometry = full;
    if (rig.daniClothes) rig.daniClothes.visible = Boolean(look);
    if (!look) return;
    bodyCloth(full);
    const mesh = clothesMesh(rig);
    mesh.visible = true;
    mesh.geometry = geometryOf(piecesOf(look));
    mesh.material = rig.bodyMat;
    if (old) old.dispose();
    if (!look.ownClothes || look.shoes) rig.daniBody.geometry = trimmed(full, look);
  };
})((window.KQ = window.KQ || {}));
