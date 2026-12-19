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
      [bottom, d.legX + g * 0.97, g * 1.34],
      [
        bottom * 0.5,
        wb * 1.14 + (d.legX + g * 0.97 - wb * 1.14) * 0.5,
        dz * 1.3 + (g * 1.34 - dz * 1.3) * 0.5,
      ],
      [d.hipBlockH * 0.1, wb * 1.04, dz * 1.1],
      [d.hipBlockH * 0.9, wb * 0.86, dz * 0.94],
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

  /** The garment of a leg part: an open, softly flared tube from y top to y bottom. */
  function garment(top, bottom, rTop, rBottom, hex, segs) {
    const rows = [0, 0.3, 0.66, 1].map((t) => {
      const r = rTop + (rBottom - rTop) * Math.pow(t, 1.25);
      return { y: top + (bottom - top) * t, rx: r, rz: r * 0.96 };
    });
    return H.tube(rows, segs, hex, null, true);
  }

  /** Thigh: the leg tube in trousers (or skin), or just the skirt / robe / tunic panel over it. */
  function thigh(spec, d, kit) {
    const mode = kit.legMode(spec);
    const skin = kit.skinOf(spec);
    if (spec.bare || mode === "plain") return G.merge([H.thighTube(d, LOD, fem(spec), skin)]);
    if (mode === "trousers") return G.merge([H.thighTube(d, LOD, fem(spec), spec.legs)]);
    const g = kneeGarmentR(spec, d) * 0.66; // inside the bell, which carries the look (a swung leg stays under it)
    return G.merge([garment(0.012, -d.thigh + 0.004, 0.066 * d.limb, g, spec.skirt.upper, 12)]);
  }

  /** The shin colour: trousers, or bare skin. */
  function shinHex(spec, kit, mode) {
    if (spec.bare) return kit.skinOf(spec);
    return mode === "trousers" || mode === "tunic" ? spec.legs : kit.skinOf(spec);
  }

  /** Shin: the calf and ankle (a robe's hem covers them), and a shoe. */
  function shin(spec, d, kit) {
    const mode = kit.legMode(spec);
    const k = d.limb;
    const list = [];
    if (mode !== "robe") list.push(H.shinTube(d, LOD, fem(spec), shinHex(spec, kit, mode)));
    if (mode === "robe") {
      const hem = -d.shin + d.footH + 0.004;
      const robe = garment(0.012, hem, 0.092 * k, 0.112 * k, spec.skirt.lower, 24);
      list.push(kit.waveHem(ripple(robe, 0.007, 8, 0.012, hem), hem, 0.007));
    }
    return G.merge(list.concat(H.shoe(d, LOD, spec.shoes || "#3a2c26")));
  }

  /** Torso: one oval loft with the print wrapped on it, a neck, an optional neckerchief. */
  function torso(spec, d, kit) {
    const body = H.tube(
      H.torsoRings(d, F.isFemaleSpec(spec), LOD),
      LOD.torso,
      "#ffffff",
      "htorso",
      true,
    );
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
    const dd = sleeved ? Object.assign({}, d, { limb: d.limb * 1.08 }) : d; // a sleeve is a little wider than the arm
    const list = H.upperArm(dd, LOD, fem(spec), hex, short ? kit.skinOf(spec) : null, 0.6);
    return G.merge(list);
  }

  /** Forearm. */
  function fore(spec, d, kit) {
    const long = !spec.bare && spec.sleeves === "long";
    const dd = long ? Object.assign({}, d, { limb: d.limb * 1.08 }) : d;
    return G.merge([H.foreArm(dd, LOD, fem(spec), sleeveHex(spec, kit, "fore"))]);
  }

  /** Hand: a flattened mitten with a thumb. */
  function hand(spec, d, kit) {
    return G.merge(H.handParts(d, LOD, fem(spec), spec.hands || kit.skinOf(spec)));
  }

  /** The merged part geometries of one natural humanoid spec. */
  F.humanNaturalParts = function (spec, d, kit) {
    return {
      hips: hips(spec, d, kit),
      thighL: thigh(spec, d, kit),
      thighR: thigh(spec, d, kit),
      shinL: shin(spec, d, kit),
      shinR: shin(spec, d, kit),
      torso: torso(spec, d, kit),
      head: kit.partHead(spec),
      upper: upper(spec, d, kit),
      fore: fore(spec, d, kit),
      hand: hand(spec, d, kit),
    };
  };
})((window.KQ = window.KQ || {}));
