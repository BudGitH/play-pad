// Kampung Quest — humanoid body kit, part 3b: the natural body parts of a neighbour, assembled from
// the soft lofts of humanoid-body.js and dressed (sleeves, trousers, a skirt or robe, shoes). The
// same part keys as the chibi build (hips, thighL/R, shinL/R, torso, head, upper, fore, hand), so the
// rig and every pose work unchanged. F.humanNaturalParts(spec, d, kit) is called by F.humanParts.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = F.Geo;
  const H = F.HShape;
  const LOD = F.HBodyLOD.cast;

  /** The kit's soft hem wave (set when a shin is built). */
  let kit_waveHem = null;

  /** True for a woman or a girl. */
  const fem = F.isFemaleSpec;

  /** The colour of the pelvis / trousers: the skirt's top, the trousers, or skin for a bare body. */
  function hipHex(spec, kit) {
    if (spec.bare) return kit.skinOf(spec);
    return spec.skirt ? spec.skirt.top || spec.skirt.upper : spec.legs;
  }

  /** The hem radius of a skirt panel at the knee: a robe is wider than a tunic. */
  const kneeGarmentR = (spec, d) => (spec.skirt && spec.skirt.lower ? 0.098 : 0.088) * d.limb;

  /**
   * One flared bell from the waist to the knees that closes the gap between the two legs under a
   * skirt, robe or long coat; the panels on the thighs sit inside it, so it reads as one skirt.
   */
  function skirtRows(spec, d) {
    const wb = d.torsoWB / 2;
    const dz = d.torsoD / 2;
    const g = kneeGarmentR(spec, d);
    const bottom = -d.thigh + 0.004;
    const rows = [
      [bottom, d.legX + g * 0.8, g * 1.1],
      [
        bottom * 0.5,
        wb * 1.1 + (d.legX + g * 0.8 - wb * 1.1) * 0.5,
        dz * 1.25 + (g * 1.12 - dz * 1.25) * 0.5,
      ],
      // the top stays inside the torso's hem, which overhangs it: the two used to cross at the hip as a
      // ragged, notched line (PLAY-023)
      [d.hipBlockH * 0.1 - 0.012, wb * 0.92, dz * 0.97],
      [d.hipBlockH * 0.9, wb * 0.76, dz * 0.84],
    ];
    return rows;
  }

  /** The bell as a mesh. */
  function skirtBell(spec, d) {
    const rows = skirtRows(spec, d);
    const rings = H.smoothTable(rows, 2).map(toRing);
    const bell = H.tube(rings, 30, spec.skirt.top || spec.skirt.upper, null, true);
    return ripple(bell, 0.006, 7, d.hipBlockH, rows[0][0]);
  }

  /** The bell's [y, rx, rz] rows in the hips frame (the clip probe checks thighs against them). */
  H.skirtRows = skirtRows;

  /** A ring from a [y, rx, rz] row. */
  function toRing(r) {
    return { y: r[0], rx: r[1], rz: r[2] };
  }

  /**
   * Soft vertical folds in a skirt or robe: a ripple round the garment that grows from nothing at the
   * hip to `amp` at the hem (radial, along the normal-ish direction), so it hangs in cloth, not a panel.
   */
  function ripple(g, amp, n, top, bottom) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const t = Math.min(1, Math.max(0, (top - pos.getY(i)) / (top - bottom)));
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const a = Math.atan2(x, z);
      const k = 1 + (amp * t * t * Math.sin(a * n + t * 2.2)) / (Math.hypot(x, z) || 1);
      pos.setXYZ(i, x * k, pos.getY(i), z * k);
    }
    g.computeVertexNormals();
    return g;
  }

  /** Pelvis (+ skirt bell + satchel). */
  function hips(spec, d, kit) {
    const female = F.isFemaleSpec(spec);
    const list = [H.tube(H.pelvisRings(d, female, LOD), LOD.pelvis, hipHex(spec, kit), null, true)];
    if (spec.skirt && !spec.bare) list.push(skirtBell(spec, d));
    return G.merge(list.concat(kit.satchel(spec, d)));
  }

  /**
   * The rings (along the thigh, so y here is "forward from the hip") of the lap cloth of a seated skirt: a low sheet
   * that fills the valley between the two thigh panels (it stays inside their outline, so the thighs show as two
   * soft ridges and nothing flares out like a ring).
   */
  function lapRings(spec, d) {
    const r0 = 0.042 * d.limb;
    const r1 = kneeGarmentR(spec, d) * 0.78;
    const bottom = -0.96 * r1; // level with the thigh panel's underside at the knee, the whole way: the lap rests on the seat
    const at = (t, k) => {
      const r = r0 + (r1 - r0) * t;
      const top = 0.5 * r; // inside the panels' own tops
      return {
        y: t * d.thigh,
        rx: (d.legX + r * 0.55) * k,
        rz: ((top - bottom) / 2) * k,
        z: -(top + bottom) / 2,
      };
    };
    const rows = [{ y: 0, rx: 0, rz: 0 }, at(0.12, 0.9), at(0.4, 1), at(0.7, 1), at(0.95, 0.9)];
    const end = rows[rows.length - 1];
    rows.push({ y: end.y + 0.01, rx: end.rx * 0.5, rz: end.rz * 0.5, z: end.z });
    rows.push({ y: end.y + 0.014, rx: 0, rz: 0, z: end.z });
    return rows;
  }

  /**
   * The hips of a seated skirt: the pelvis and a lap sheet over the thighs falling at the knees, in place of the
   * standing bell (which hangs rigid from the hips, straight down through the seat, like a drum). Swapped in by
   * F.pose while the thighs are level (animator.js).
   */
  function seatedHips(spec, d, kit) {
    const female = F.isFemaleSpec(spec);
    const pelvis = H.tube(H.pelvisRings(d, female, LOD), LOD.pelvis, hipHex(spec, kit), null, true);
    const lap = H.tube(lapRings(spec, d), 26, spec.skirt.upper || spec.skirt.top, null, true);
    lap.rotateX(Math.PI / 2); // the loft runs along y: lay it along +z, the way level thighs point
    return G.merge([pelvis, lap].concat(kit.satchel(spec, d)));
  }

  /** The garment of a leg part: an open, softly flared tube from y top to y bottom. */
  function garment(top, bottom, rTop, rBottom, hex, segs, deep) {
    const rows = [0, 0.3, 0.66, 1].map((t) => {
      const r = rTop + (rBottom - rTop) * Math.pow(t, 1.25);
      return { y: top + (bottom - top) * t, rx: r, rz: r * (deep || 0.96) };
    });
    const end = rows[rows.length - 1];
    rows.push({ y: end.y - 0.007, rx: end.rx * 0.8, rz: end.rz * 0.8 }); // a rounded end: no open mouth when the lap is seen from the front
    rows.push({ y: end.y - 0.011, rx: 0, rz: 0 });
    return H.tube(rows, segs, hex, null, true);
  }

  /** The leg of a pair of knee-length shorts: a short, slightly flared tube over the thigh (the shin below is skin). */
  function shortsLeg(spec, d) {
    const k = d.hero ? 0.88 : d.limb; // the baked hero thigh is slimmer than the procedural one
    return garment(0.012, -d.thigh * 0.8, 0.059 * k, 0.054 * k, spec.legs, 14);
  }

  /** Thigh: the leg tube in trousers (or skin), or just the skirt / robe / tunic panel over it. */
  function thigh(spec, d, kit) {
    const mode = kit.legMode(spec);
    const skin = kit.skinOf(spec);
    if (spec.bare) return G.merge([H.thighTube(d, LOD, fem(spec), skin)]);
    if (mode === "plain")
      return G.merge([H.thighTube(d, LOD, fem(spec), skin), shortsLeg(spec, d)]);
    if (mode === "trousers") return G.merge([H.thighTube(d, LOD, fem(spec), spec.legs)]);
    const g = kneeGarmentR(spec, d) * 0.78; // inside the bell, which carries the look (a swung leg stays under it)
    return G.merge([garment(0.012, -d.thigh + 0.004, 0.04 * d.limb, g, spec.skirt.upper, 12)]);
  }

  /** The shin colour: trousers, or bare skin. */
  function shinHex(spec, kit, mode) {
    if (spec.bare) return kit.skinOf(spec);
    return mode === "trousers" || mode === "tunic" ? spec.legs : kit.skinOf(spec);
  }

  /**
   * A leg's share of a long skirt's lower part: an open tube centred on the figure's middle (the right
   * one a centimetre inside the left), so standing still the two close into ONE skirt that continues the
   * bell above the knee, narrowing a little to the hem; walking, they slide past each other like a slit.
   */
  function halfSkirt(spec, d, hem, side, seated) {
    const g = kneeGarmentR(spec, d);
    // seated, each leg's kain hugs its own shin (the two overlap like one skirt hanging from the knees)
    const outerK = seated ? g * 1.02 : d.legX + g * 0.8; // standing: the bell's hem half-width
    const deepK = seated ? g * 0.98 : g * 1.1;
    // an A-line kain: narrow where the top's hem overhangs it, flaring to the floor, a rounded hem
    const rows = [1, 1, 0.66, 0.3, 0].map((t, i) => {
      const k = Math.pow(t, 1.25);
      const inset = side > 0 ? 0 : 0.009;
      const curl = i === 0 ? 0.94 : 1; // the hem rolls in a little
      return {
        y: i === 0 ? hem : i === 1 ? hem + 0.012 : 0.012 + (hem - 0.012) * t,
        rx: outerK * (0.86 + 0.12 * k) * curl - inset,
        rz: deepK * (0.84 + 0.1 * k) * curl - inset,
        x: seated ? 0 : -side * d.legX,
      };
    });
    const top = rows[rows.length - 1];
    [
      [0.006, 0.88],
      [0.016, 0.62],
      [0.026, 0.3],
      [0.03, 0],
    ].forEach(([up, k]) => rows.push({ y: top.y + up, rx: top.rx * k, rz: top.rz * k, x: top.x })); // a domed top, so a seated skirt is a soft drape, not a bucket
    const robe = H.tube(rows, 26, spec.skirt.lower, null, true);
    return kit_waveHem(ripple(robe, 0.006, 8, 0.012, hem), hem, 0.006);
  }

  /** Shin: the calf and ankle (a robe's hem covers them), and a shoe. */
  function shin(spec, d, kit, side, seated) {
    const mode = kit.legMode(spec);
    const list = [];
    if (mode !== "robe") list.push(H.shinTube(d, LOD, fem(spec), shinHex(spec, kit, mode)));
    if (mode === "robe") {
      kit_waveHem = kit.waveHem;
      list.push(halfSkirt(spec, d, -d.shin + d.footH + 0.004, side, seated));
    }
    const foot = spec.bare
      ? H.shoe(d, LOD, kit.skinOf(spec), "#7a5434")
      : H.shoe(d, LOD, spec.shoes || "#3a2c26"); // ihram: bare feet in sandals
    return G.merge(list.concat(foot));
  }

  /** Torso: one oval loft with the print wrapped on it, a neck, an optional neckerchief. */
  function torso(spec, d, kit) {
    const body = d.hero
      ? F.heroTorso() // the baked hero torso (hero-body.js)
      : H.tube(H.torsoRings(d, F.isFemaleSpec(spec), LOD), LOD.torso, "#ffffff", "htorso", true);
    kit.printFromWaist(body, d);
    return G.merge([body].concat(kit.neckParts(spec, d)));
  }

  /** The colour of an arm part: the sleeve colour or skin. */
  function sleeveHex(spec, kit, part) {
    const sl = spec.sleeves;
    if (spec.bare) return kit.skinOf(spec);
    if (sl === "long" || (sl === "short" && part === "upper")) return spec.arms || spec.torso;
    return kit.skinOf(spec);
  }

  /** Upper arm; a short sleeve ends part-way down it (skin below the hem). */
  function upper(spec, d, kit) {
    const hex = sleeveHex(spec, kit, "upper");
    const short = spec.sleeves === "short" && !spec.bare;
    const sleeved = !spec.bare && spec.sleeves !== "bare";
    const dd = sleeved ? Object.assign({}, d, { limb: d.limb * 1.04 }) : d; // a sleeve is a little wider than the arm
    const list = H.upperArm(dd, LOD, fem(spec), hex, short ? kit.skinOf(spec) : null, 0.6);
    return G.merge(list);
  }

  /** Forearm. */
  function fore(spec, d, kit) {
    const long = !spec.bare && spec.sleeves === "long";
    const dd = long ? Object.assign({}, d, { limb: d.limb * 1.04 }) : d;
    return G.merge([H.foreArm(dd, LOD, fem(spec), sleeveHex(spec, kit, "fore"))]);
  }

  /** Hand: a flattened mitten with a thumb. */
  function hand(spec, d, kit) {
    const g = G.merge(H.handParts(d, LOD, fem(spec), spec.hands || kit.skinOf(spec)));
    if ((d.hero || d.heroLimbs) && F.mirrorHand) g.userData.sidedHand = true; // a left hand: build / merge mirror it
    return g;
  }

  /** The seated twins of a skirt's hips (and of a kain's shins): swapped in by F.pose while sitting (animator.js). */
  function seatedParts(spec, d, kit) {
    if (!spec.skirt || spec.bare) return {};
    const out = { hipsSeated: seatedHips(spec, d, kit) };
    if (kit.legMode(spec) === "robe") {
      out.shinSeatedL = shin(spec, d, kit, 1, true);
      out.shinSeatedR = shin(spec, d, kit, -1, true);
    }
    return out;
  }

  /** The merged part geometries of one natural humanoid spec. */
  F.humanNaturalParts = function (spec, d, kit) {
    const seated = seatedParts(spec, d, kit);
    return Object.assign(seated, {
      hips: hips(spec, d, kit),
      thighL: thigh(spec, d, kit),
      thighR: thigh(spec, d, kit),
      shinL: shin(spec, d, kit, 1),
      shinR: shin(spec, d, kit, -1),
      torso: torso(spec, d, kit),
      head: (spec.heroBody || spec.heroLook) && F.heroHead ? F.heroHead(spec) : kit.partHead(spec),
      upper: upper(spec, d, kit),
      fore: fore(spec, d, kit),
      hand: hand(spec, d, kit),
    });
  };
})((window.KQ = window.KQ || {}));
