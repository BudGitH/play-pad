// Kampung Quest — turning the hero's rig into Dani and back, in place. The rig keeps its
// joints, poses, animator and every reference the game holds; only the dims, the joint offsets, the
// part geometries and the material change (the same idea as F.dressHero for the toy clothes).
//   F.dressHuman(rig, base, over)   -> base = F.DANI, over = tailor overrides or null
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

  /** Remember the first body of the rig once (dims, geometries, material; the heroes' own humanoid build, or the toy). */
  function rememberToy(rig) {
    if (rig.toy) return;
    if (F.undressHero) F.undressHero(rig);
    rig.toy = {
      dims: Object.assign({}, rig.dims),
      material: rig.material,
      geo: {},
      faceSpec: rig.faceSpec,
      id: rig.faceSpec ? rig.spec.id : null,
    };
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
    if (spec.sleeves === "bare" && base.proportion === "kid") {
      // the heroes' own jacket (and a recoloured classic) has short sleeves on the humanoid body
      spec.sleeves = "short";
      spec.arms = over.arms || over.torso || base.arms;
    }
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
   * Dress the hero's rig as a humanoid: Dani (or his tailor / ihram look).
   * @param rig the hero's rig  @param {object} base F.DANI
   * @param {object|null} over tailor overrides (KQ.Sim.Wardrobe.specFor) or { bare: true } for ihram
   */
  F.dressHuman = function (rig, base, over) {
    rememberToy(rig);
    const look =
      over && over.bare
        ? Object.assign({}, base, { bare: true, shorts: false, hands: null })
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
    rig.hipsStand = parts.hips; // a skirt's seated lap goes with the new look (animator.js seatSkirt)
    rig.hipsSeated = parts.hipsSeated || null;
    rig.shinSeated = parts.shinSeatedL ? [parts.shinSeatedL, parts.shinSeatedR] : null;
    rig.shinStand = [parts.shinL, parts.shinR];
    const mat = F.bodyMaterial(look);
    swapMaterial(rig, rig.bodyMat || rig.material, mat);
    rig.bodyMat = mat;
    const keep = rig.expression || look.expression;
    rig.faceSpec = look;
    rig.expression = null; // the cached atlas may show another face: repaint
    F.setExpression(rig, keep);
    rig.humanId = id;
    rig.dressId = over && !over.bare ? id : null; // "dressed" = a tailor look other than the body's own (the ihram's bare body is not one)
    rig.accessory.material = F.humanHairMaterial();
    dropIhram(rig);
    if (prev && prev !== id && prev !== rig.toy.id) F.releaseHuman(prev);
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
    if (rig.humanId !== rig.toy.id) F.releaseHuman(rig.humanId);
    rig.humanId = null;
    rig.dressId = null;
    rig.bodyMat = null;
    rig.faceSpec = rig.toy.faceSpec; // the heroes' own build is humanoid: keep its face
    rig.expression = null;
    if (rig.faceSpec) F.setExpression(rig, rig.faceSpec.expression || "happy");
    dropIhram(rig);
  };

  /**
   * The default heroes' version of F.dressHero: a tailor / girl look goes on through dressHuman, and
   * "null" (the hero's own clothes) is the build the rig started with.
   */
  F.dressHumanHero = function (rig, over, base) {
    if (over) F.dressHuman(rig, base, over);
    else F.restoreToy(rig);
  };

  const HATS = /^(songkok|kopiah|kufi|cap|sunhat|beanie|bucket)$/;
  const HOODS = /^(tudung|hijab)/;
  const HAIR = "#2a1c14"; // under a hat whose look names no hair colour
  const plainSetHeadPiece = F.setHeadPiece;
  /** A head spec for a humanoid; a hero's hat comes with hair grown on the skull down to the nape. */
  function humanHead(headSpec, hero) {
    const out = F.humanizeHead(headSpec, hero);
    if (!hero || HOODS.test(out.type)) return out;
    const more = { nape: true }; // more rows at the nape, or the scalp shows through the hair there
    if (HATS.test(out.type)) Object.assign(more, { long: true, hair: out.hair || HAIR });
    if (out.shaved) delete more.hair;
    return Object.assign({}, out, more);
  }

  /** A humanoid rig wears the humanoid version of any hair the game asks for (the barber's toy hair types). */
  F.setHeadPiece = function (rig, headSpec) {
    const hero = Boolean(rig.faceSpec && (rig.faceSpec.heroBody || rig.faceSpec.heroLook)); // the heroes' own head is refitted
    plainSetHeadPiece(rig, rig.faceSpec && headSpec ? humanHead(headSpec, hero) : headSpec);
    if (hero && F.heroReheadFor) F.heroReheadFor(rig, headSpec);
  };

  // ---------- the ihram on a natural humanoid body (the heroes' own build) ----------
  const CLOTH = "#f7f6f1";
  const BELT = "#b9a98a";

  /** Add a painted geometry as a named mesh under a parent, on the rig's body material. */
  function clothMesh(rig, name, parent, geo) {
    const m = new THREE.Mesh(geo, rig.bodyMat || rig.material);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /** The waist wrap (izar): a soft bell on the hips down to below the knees, and a belt. */
  function humanWrap(rig) {
    const d = rig.dims;
    const H = F.HShape;
    const wb = d.torsoWB / 2;
    const dz = d.torsoD / 2;
    const top = d.hipBlockH + 0.014;
    const hem = -d.thigh - 0.018; // just below the knee: a longer wrap goes through the floor in julus
    const rows = [
      { y: hem, rx: d.legX + 0.07 * d.limb, rz: 0.098 * d.limb },
      { y: -d.thigh * 0.55, rx: d.legX + 0.069 * d.limb, rz: dz * 1.5 },
      { y: 0, rx: d.legX + 0.066 * d.limb, rz: dz * 1.4 },
      { y: top, rx: wb * 1.12, rz: dz * 1.2 },
    ];
    const wrap = H.tube(
      H.smoothTable(
        rows.map((r) => [r.y, r.rx, r.rz]),
        2,
      ).map(ringOf),
      28,
      CLOTH,
      null,
      true,
    );
    const belt = H.tube(
      [top - 0.026, top - 0.012, top + 0.012].map((y) => ({
        y,
        rx: wb * 1.12 + 0.01,
        rz: dz * 1.2 + 0.01,
      })),
      28,
      BELT,
      null,
      true,
    );
    return clothMesh(rig, "ihramWrap", rig.hips, F.Geo.merge([wrap, belt]));
  }

  /** A ring from a [y, rx, rz] row. */
  function ringOf(r) {
    return { y: r[0], rx: r[1], rz: r[2] };
  }

  /** The upper cloth (rida): wrapped under the arms, one end over the left shoulder, the right shoulder bare. */
  function humanUpperCloth(rig) {
    const d = rig.dims;
    const H = F.HShape;
    const th = d.torsoH;
    const dz = d.torsoD / 2;
    const k = d.limb;
    const body = H.torsoRings(d, false, F.HBodyLOD.cast).filter((r) => r.rx > 0 && r.y <= th * 0.8);
    const rows = body.map((r) => ({ y: r.y, rx: r.rx * 1.07, rz: r.rz * 1.08, z: r.z }));
    const last = rows[rows.length - 1];
    rows.push(
      { y: th * 0.84, rx: last.rx * 0.95, rz: last.rz * 0.95 },
      { y: th * 0.86, rx: 0, rz: 0 },
    );
    const sx = d.shoulderX * 0.92;
    const list = [H.tube(rows, 24, CLOTH, null, true)];
    list.push(
      H.rod(
        [-0.03, th * 0.78, dz * 1.04],
        [sx, th * 0.95, dz * 0.45],
        0.03 * k,
        0.034 * k,
        8,
        CLOTH,
      ),
    );
    list.push(
      H.rod(
        [sx, th * 0.95, -dz * 0.4],
        [-0.02, th * 0.78, -dz * 1.04],
        0.034 * k,
        0.03 * k,
        8,
        CLOTH,
      ),
    );
    list.push(H.at(H.blob(0.05 * k, 0.034 * k, 0.052 * k, 10, 6, CLOTH), [sx, th * 0.935, 0]));
    return clothMesh(rig, "ihramCloth", rig.torso, F.Geo.merge(list));
  }

  /** Build the two white cloths for the rig's body, hidden. */
  function buildHumanIhram(rig) {
    rig.ihram = { parts: [humanWrap(rig), humanUpperCloth(rig)] };
    return rig.ihram;
  }

  const plainSetIhram = F.setIhram;
  /**
   * The ihram on a natural humanoid hero: the body goes bare (skin, sandals) under the two cloths, and
   * the stride shortens so the wrap sways instead of being walked through. Dani's is part of his clothes mesh (dani-wear.js).
   */
  F.setIhram = function (rig, on) {
    if (!rig.faceSpec || rig.dims.proportion === "chibi") return plainSetIhram(rig, on);
    if (!rig.ihram && !on) return;
    if (on && !rig.faceSpec.bare) {
      F.dressHuman(rig, rig.spec, { bare: true });
      rig.dressId = null; // the white cloths are not a tailor look: the wardrobe reads "not dressed"
    }
    const set = rig.ihram || buildHumanIhram(rig);
    set.parts.forEach((m) => (m.visible = Boolean(on)));
    set.on = Boolean(on);
    rig.dims.longSkirt = Boolean(on) || Boolean(rig.faceSpec.skirt);
  };

  const plainFitLegs = F.fitLegs;
  /** A sculpted knee and shoe sit deeper than the leg box the kneeling poses assume: kneel a little higher. */
  const KNEEL_PAD = 0.03;
  /**
   * The kneeling hip height reads d.kneelHalf; a humanoid's rounded knee and long shoe need more room
   * than the toy block, so the prayer and cross-legged poses keep it off the floor.
   * @param {object} d the rig's dims
   * @param {object} spec the outfit spec
   */
  F.fitLegs = function (d, spec) {
    plainFitLegs(d, spec);
    if (d.human) d.kneelHalf = Math.max(d.kneelHalf, d.legD / 2 + KNEEL_PAD);
  };
})((window.KQ = window.KQ || {}));
