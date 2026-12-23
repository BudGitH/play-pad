/* ============================================================================
 * FILE: dani-extras.js
 * PURPOSE: The wardrobe's small extras on Dani: backpack, sling bag, watch and glasses, as pieces of his
 *          clothes mesh (dani-wear.js), so they cost no extra draw.
 * BUSINESS CONTEXT: features/kampung-quest-dani-default/requirements.md (AC-4). The other heroes' extras are
 *   merged into rigid parts (dress-extras.js) that he does not have.
 * HOW IT WORKS: straps are strips cut from his own body and pushed out over the shirt; bags, the watch face and
 *   the glasses are small solids that follow one bone. Places are in the T-pose, in metres.
 * DEPENDENCIES: THREE (r147), dani-cloth.js, dani-body-data.js, geometry.js, dress-extras.js (shadeHex).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const C = F.Cloth;
  /** Bone numbers (DaniBodyData.bones). */
  const BONE = { torso: 7, head: 8, foreL: 10 };
  const INK = "#22242b";

  /** A solid that follows one bone, as a piece. */
  function solid(geo, at, turn, bone, hex) {
    geo.applyMatrix4(
      new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(turn || [0, 0, 0]))),
    );
    geo.translate(...at);
    const { position, normal } = geo.attributes;
    const w = new Array(F.DaniBodyData.bones.length).fill(0);
    w[bone] = 1;
    const v = [];
    for (let i = 0; i < position.count; i += 1)
      v.push({
        p: [position.getX(i), position.getY(i), position.getZ(i)],
        n: [normal.getX(i), normal.getY(i), normal.getZ(i)],
        w,
      });
    const t = geo.index ? Array.from(geo.index.array) : v.map((_, i) => i);
    geo.dispose();
    return { cloth: { v, t }, hex };
  }

  /** A soft box piece. */
  const box = (size, at, bone, hex) =>
    solid(F.Geo.roundedBox(...size, Math.min(...size) * 0.35, 1), at, null, bone, hex);

  /** A strip of the body where every field is >= 0, pushed out by `out`. */
  function strip(body, fields, out, hex) {
    const cut = fields.reduce((M, f) => C.clip(M, f), body);
    return { cloth: C.normals(C.inflate(C.copy(cut), out)), hex };
  }

  /** On the trunk, not on the arms or the neck. */
  const TRUNK = [(q) => 0.125 - Math.abs(q.p[0]), (q) => 0.815 - q.p[1], (q) => q.p[1] - 0.52];

  /** A school backpack with two straps over the shoulders. */
  function backpack(body, hex, dark) {
    const straps = TRUNK.concat(
      (q) => Math.abs(q.p[0]) - 0.058,
      (q) => 0.088 - Math.abs(q.p[0]),
    );
    return [
      strip(body, straps, 0.019, dark),
      box([0.215, 0.24, 0.1], [0, 0.645, -0.12], BONE.torso, hex),
      box([0.14, 0.09, 0.035], [0, 0.59, -0.178], BONE.torso, dark),
    ];
  }

  /** A sling bag: a strap from the left shoulder to a small bag at the right hip. */
  function sling(body, hex, dark) {
    const line = (q) => 0.016 - Math.abs(q.p[1] - 0.685 - 1.25 * q.p[0]) / 1.6;
    return [
      strip(body, TRUNK.concat(line), 0.02, dark),
      box([0.105, 0.085, 0.045], [-0.105, 0.53, 0.165], BONE.torso, hex),
      box([0.107, 0.014, 0.049], [-0.105, 0.56, 0.166], BONE.torso, dark),
    ];
  }

  /** A watch on the left wrist, over a long cuff when there is one. */
  function watch(body, long) {
    const out = long ? 0.018 : 0.006;
    const wrist = [(q) => q.p[0] - 0.303, (q) => 0.323 - q.p[0], (q) => 0.9 - q.p[1]]; // not his ear, as far out
    return [
      strip(body, wrist, out, "#2a2b30"),
      box([0.03, 0.01, 0.034], [0.313, 0.776 + out, 0.036], BONE.foreL, "#e8e6df"),
    ];
  }

  /** A scarf: a soft roll round the neck and one end down the chest. */
  function scarf(body, hex, dark) {
    const roll = new THREE.TorusGeometry(0.098, 0.03, 8, 26);
    roll.scale(1, 0.92, 0.95);
    const ring = solid(roll, [0, 0.828, 0.034], [Math.PI / 2 + 0.16, 0, 0], BONE.torso, hex);
    const at = (q) => q.p[0] - 0.045;
    const end = (low, high) => [
      (q) => 0.027 - Math.abs(at(q)),
      (q) => q.p[2] - 0.05,
      (q) => q.p[1] - low,
      (q) => high - q.p[1],
    ];
    return [
      ring,
      strip(body, end(0.655, 0.83), 0.024, hex),
      strip(body, end(0.635, 0.655), 0.024, dark),
    ];
  }

  /** Round glasses in front of his eyes, with arms back to the ears; `big` = a wide bright frame. */
  function glasses(big) {
    const FRAME = big ? "#c8322c" : INK;
    const out = [];
    [-1, 1].forEach(function (s) {
      const ring = new THREE.TorusGeometry(big ? 0.064 : 0.057, big ? 0.0085 : 0.0052, 6, 22);
      out.push(solid(ring, [s * 0.103, 1.103, 0.232], [0, s * 0.36, 0], BONE.head, FRAME));
      const arm = new THREE.CylinderGeometry(0.0045, 0.0045, 0.12, 6);
      out.push(solid(arm, [s * 0.187, 1.112, 0.16], [Math.PI / 2, 0, 0], BONE.head, FRAME));
      const [a, b] = [out[out.length - 1].cloth.v, 0.5];
      a.forEach((q) => (q.p[0] += s * (0.128 - q.p[2]) * b)); // splayed to clear the cheek
    });
    const bridge = new THREE.CylinderGeometry(0.0045, 0.0045, 0.1, 6);
    out.push(solid(bridge, [0, 1.108, 0.252], [0, 0, Math.PI / 2], BONE.head, FRAME));
    return out;
  }

  /**
   * The pieces of a look's extras.
   * @param {object} look an outfit spec with `extras` and `extraInk`
   * @param {object} body his body as a cloth
   */
  F.daniExtras = function (look, body) {
    const on = (k) => (look.extras || []).indexOf(k) !== -1;
    const hex = look.extraInk || "#e0693a";
    const dark = F.shadeHex(hex, -0.35);
    return [].concat(
      on("backpack") ? backpack(body, hex, dark) : [],
      on("sling") ? sling(body, hex, dark) : [],
      on("watch") ? watch(body, look.sleeves === "long") : [],
      on("scarf") ? scarf(body, hex, dark) : [],
      on("glasses") || on("glasses_big") ? glasses(on("glasses_big")) : [],
    );
  };
})((window.KQ = window.KQ || {}));
