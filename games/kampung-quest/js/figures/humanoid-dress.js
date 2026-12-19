// Kampung Quest — turning the hero's rig into Dani / Iqbal and back, in place. The rig keeps its
// joints, poses, animator and every reference the game holds; only the dims, the joint offsets, the
// part geometries and the material change (the same idea as F.dressHero for the toy clothes).
//   F.dressHuman(rig, base, over)   -> base = F.DANI / F.IQBAL, over = tailor overrides or null
//   F.restoreToy(rig)               -> back to the toy hero
//   F.humanHead(headSpec, base)     -> the humanoid version of a toy head spec (hair types)
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const IDS = ["-look-a", "-look-b"];
  /** [rig joint, parts key]: every body part that changes with the body or the clothes. */
  const SLOTS = [
    ["hips", "hips"],
    ["legL", "thighL"],
    ["legR", "thighR"],
    ["kneeL", "shinL"],
    ["kneeR", "shinR"],
    ["torso", "torso"],
    ["head", "head"],
    ["armL", "upper"],
    ["armR", "upper"],
    ["foreL", "foreL"],
    ["foreR", "fore"],
    ["handL", "hand"],
    ["handR", "hand"],
  ];

  /** Remember the toy body of the rig once (dims, geometries, material). */
  function rememberToy(rig) {
    if (rig.toy) return;
    if (F.undressHero) F.undressHero(rig);
    rig.toy = { dims: Object.assign({}, rig.dims), material: rig.material, geo: {} };
    SLOTS.forEach((s) => (rig.toy.geo[s[0]] = rig[s[0]].geometry));
  }

  /** Every mesh of the rig that wears `from` now wears `to`. */
  function swapMaterial(rig, from, to) {
    rig.root.traverse((o) => {
      if (o.isMesh && o.material === from) o.material = to;
    });
  }

  /** Replace the contents of the rig's dims object (the poses hold the same object). */
  function setDims(rig, d) {
    Object.keys(rig.dims).forEach((k) => delete rig.dims[k]);
    Object.assign(rig.dims, d);
  }

  /** The ihram meshes are built for one set of dims: drop them so they are rebuilt for the new body. */
  function dropIhram(rig) {
    if (!rig.ihram) return;
    rig.ihram.parts.forEach((m) => m.parent && m.parent.remove(m));
    rig.ihram = null;
  }

  /**
   * The humanoid look of a base spec with the tailor's overrides: the tailor's colours and print,
   * their sleeves and trousers or robe, a closed shoe; gloves and bands do not exist on a human body.
   */
  F.humanLook = function (base, over) {
    if (!over) return Object.assign({}, base);
    const spec = Object.assign({}, base, over, { shorts: false, stripe: null, hands: null });
    spec.band = null;
    spec.footwear = over.shoes ? "shoe" : base.footwear;
    spec.sleeves = over.sleeves || "bare";
    spec.skirt = over.skirt || null;
    spec.bareShins = Boolean(over.bareShins);
    F.withGlasses(spec);
    return spec;
  };

  /** The humanoid head for a toy head spec: hair types become the humanoid hair, hats stay. */
  F.humanHead = function (head, base) {
    if (!head) return base.head;
    if (!/^hair_/.test(head.type)) return head;
    const kind = head.type.slice(5);
    const known = ["buzz", "bald", "crop", "side", "curly", "spiky", "fringe", "slick"];
    const type = "human_" + (known.indexOf(kind) !== -1 ? kind : "crop");
    const out = { type, colour: head.colour || base.head.colour };
    return out;
  };

  /**
   * Dress the hero's rig as a humanoid: Dani / Iqbal (or their tailor look / ihram look).
   * @param rig the hero's rig  @param {object} base F.DANI or F.IQBAL
   * @param {object|null} over tailor overrides (KQ.Sim.Wardrobe.specFor) or { bare: true } for ihram
   */
  F.dressHuman = function (rig, base, over) {
    rememberToy(rig);
    const look =
      over && over.bare
        ? Object.assign({}, base, { bare: true, shorts: false })
        : F.humanLook(base, over);
    const id = base.id + (over ? (rig.humanId === base.id + IDS[0] ? IDS[1] : IDS[0]) : "");
    look.id = id;
    const prev = rig.humanId;
    const d = F.humanDims(look);
    setDims(rig, d);
    F.layoutRig(rig, rig.dims);
    F.fitLegs(rig.dims, look);
    const parts = F.partsFor(look, rig.dims);
    parts.foreL = parts.foreL || parts.fore;
    SLOTS.forEach((s) => (rig[s[0]].geometry = parts[s[1]]));
    const mat = F.bodyMaterial(look);
    swapMaterial(rig, rig.bodyMat || rig.material, mat);
    rig.bodyMat = mat;
    const keep = rig.expression || look.expression;
    rig.faceSpec = look;
    rig.expression = null; // the cached atlas may show another face: repaint
    F.setExpression(rig, keep);
    rig.humanId = id;
    rig.accessory.material = F.humanHairMaterial();
    dropIhram(rig);
    if (prev && prev !== id) F.releaseHuman(prev);
  };

  /** Back to the toy hero (its own dims, geometry and material). */
  F.restoreToy = function (rig) {
    if (!rig.toy || !rig.humanId) return;
    setDims(rig, rig.toy.dims);
    F.layoutRig(rig, rig.dims);
    SLOTS.forEach((s) => (rig[s[0]].geometry = rig.toy.geo[s[0]]));
    swapMaterial(rig, rig.bodyMat, rig.toy.material);
    rig.accessory.material = rig.toy.material;
    F.fitLegs(rig.dims, rig.spec);
    F.releaseHuman(rig.humanId);
    rig.humanId = null;
    rig.bodyMat = null;
    rig.faceSpec = null;
    rig.expression = null;
    dropIhram(rig);
  };
})((window.KQ = window.KQ || {}));
