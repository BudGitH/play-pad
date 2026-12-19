// Kampung Quest — humanoid body kit, part 3: the part builders. F.humanParts(spec, d) returns the
// same keys as the toy parts in build.js (hips, thighL/R, shinL/R, torso, head, upper, fore, hand),
// so the rig, the poses and the dressing code treat both bodies alike. Smooth organic shapes: a
// rounded torso with the vest printed on it, shorts, flip-flops, real hands, a round head with
// ears and a nose and the face print wrapped on the front.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = F.Geo;
  const H = F.HShape;

  /** The leg garment of a spec: "shorts" (printed), "plain" (bare-shin shorts), "tunic", "robe" or "trousers". */
  function legMode(spec) {
    const sk = spec.skirt;
    if (sk && sk.lower) return "robe";
    if (sk && sk.upper) return "tunic";
    if (spec.shorts) return "shorts";
    return spec.bareShins ? "plain" : "trousers";
  }
  F.humanLegMode = legMode;

  /** Torso rings (origin = waist; the top ring is the pole above the shoulders). Shared with the atlas. */
  F.humanTorsoRings = function (d) {
    const wb = d.torsoWB / 2;
    const dz = d.torsoD / 2;
    const th = d.torsoH;
    const f = [
      [-0.12, 1.03, 1.02],
      [0, 1.04, 1.03],
      [0.12, 1.03, 1.02],
      [0.42, 0.98, 0.98],
      [0.68, 0.93, 0.94],
      [0.84, 0.84, 0.88],
      [0.94, 0.68, 0.78],
      [1.0, 0.5, 0.62],
      [1.03, 0.42, 0.5],
      [1.05, 0, 0],
    ];
    return f.map((r) => ({ y: th * r[0], rx: wb * r[1], rz: dz * r[2] }));
  };

  /** The skin tone of a spec, or the bare (ihram) skin. */
  const skinOf = (spec) => spec.skin;
  /** The darker shell inside the ears. */
  const EAR_INNER = "#e3a47c";

  /** Pelvis block under the torso: shorts (or trousers / skirt top) over the hips, closed underneath. */
  function partHips(spec, d) {
    const mode = legMode(spec);
    const wb = d.torsoWB / 2;
    const dz = d.torsoD / 2;
    const y0 = -d.thigh * 0.28;
    const rings = [
      { y: y0 - 0.004, rx: 0, rz: 0 },
      { y: y0, rx: wb * 0.6, rz: dz * 0.62 },
      { y: y0 * 0.4, rx: wb * 0.98, rz: dz * 0.97 },
      { y: 0, rx: wb, rz: dz },
      { y: d.hipBlockH, rx: wb * 0.97, rz: dz * 0.97 },
    ];
    if (spec.bare) return G.merge([H.tube(rings, 12, skinOf(spec))]);
    if (mode === "shorts") return G.merge([H.tube(rings, 12, "#ffffff", "hthigh")]);
    const top = spec.skirt ? spec.skirt.top || spec.skirt.upper : spec.legs;
    return G.merge([H.tube(rings, 12, top || spec.legs)].concat(satchel(spec, d)));
  }

  /** A satchel on the figure's left hip (the postman's bag): a soft block with a flap. */
  function satchel(spec, d) {
    if (!spec.bag) return [];
    const x = d.torsoWB / 2 + 0.03;
    return [
      H.at(H.blob(0.03, 0.055, 0.065, 8, 5, spec.bag), [x, -0.03, 0.01]),
      H.at(H.blob(0.032, 0.022, 0.067, 8, 4, spec.bagFlap || spec.bag), [x + 0.002, 0.02, 0.01]),
    ];
  }

  /** The bare thigh: a tapered tube from the hip down to a rounded knee. */
  function skinThigh(d, hex) {
    const k = d.limb;
    const t = d.thigh;
    const rings = [
      { y: 0.012, rx: 0.047 * k, rz: 0.047 * k },
      { y: -0.03, rx: 0.048 * k, rz: 0.048 * k },
      { y: -t * 0.62, rx: 0.045 * k, rz: 0.045 * k },
      { y: -t, rx: 0.041 * k, rz: 0.041 * k },
      { y: -t - 0.012, rx: 0, rz: 0 },
    ];
    return H.tube(rings, 10, hex);
  }

  /** A flared, open-ended garment tube (shorts leg, tunic, robe) from y top to y bottom. */
  function garment(top, bottom, rTop, rBottom, hex, region) {
    const rings = [
      { y: top, rx: rTop, rz: rTop },
      { y: (top + bottom) / 2, rx: (rTop + rBottom) / 2, rz: (rTop + rBottom) / 2 },
      { y: bottom, rx: rBottom, rz: rBottom },
    ];
    return H.tube(rings, 10, hex, region);
  }

  /** Thigh (hip pivot to knee): skin plus the leg garment. */
  function partThigh(spec, d) {
    const k = d.limb;
    const mode = legMode(spec);
    const t = d.thigh;
    if (spec.bare) return G.merge([skinThigh(d, skinOf(spec))]);
    if (mode === "trousers") return G.merge([skinThigh(d, spec.legs)]);
    const list = [skinThigh(d, skinOf(spec))];
    if (mode === "shorts" || mode === "plain") {
      const hem = -t * 0.74;
      const hex = mode === "shorts" ? "#ffffff" : spec.legs;
      list.push(
        garment(0.012, hem, 0.066 * k, 0.082 * k, hex, mode === "shorts" ? "hthigh" : null),
      );
    } else {
      const lower = mode === "robe";
      list.push(
        garment(0.012, -t + 0.004, 0.062 * k, (lower ? 0.085 : 0.074) * k, spec.skirt.upper),
      );
    }
    return G.merge(list);
  }

  /** The shin colour: skin, trouser or (for a robe) none worth showing. */
  function shinHex(spec, mode) {
    if (spec.bare) return skinOf(spec);
    return mode === "trousers" || mode === "tunic" ? spec.legs : skinOf(spec);
  }

  /** The shin tube from a rounded knee to the ankle. */
  function shinTube(spec, d, mode) {
    const k = d.limb;
    const yA = -d.shin + d.footH + 0.013;
    const rings = [
      { y: 0.012, rx: 0, rz: 0 },
      { y: 0.004, rx: 0.036 * k, rz: 0.034 * k },
      { y: -0.035, rx: 0.036 * k, rz: 0.034 * k },
      { y: yA * 0.55, rx: 0.03 * k, rz: 0.029 * k },
      { y: yA, rx: 0.026 * k, rz: 0.025 * k },
      { y: yA - 0.006, rx: 0, rz: 0 },
    ];
    return H.tube(rings, 10, shinHex(spec, mode));
  }

  /** Foot geometry numbers shared by the shoe builders. */
  function footBox(d) {
    const len = d.legD + 0.03;
    return { rz: len / 2, z: len / 2 - d.legD / 2, rx: 0.03 * d.limb, floor: -d.shin };
  }

  /** Flip-flops: a thin sole, a toe post and two straps over a bare foot. */
  function flipFlop(spec, d, list) {
    const b = footBox(d);
    const sole = spec.sole || "#1d3f8f";
    const foot = H.blob(b.rx, 0.018, b.rz, 8, 4, skinOf(spec));
    list.push(H.at(foot, [0, b.floor + 0.012 + 0.015, b.z]));
    list.push(
      H.at(H.blob(b.rx + 0.007, 0.0065, b.rz + 0.008, 8, 3, sole), [0, b.floor + 0.0065, b.z]),
    );
    const top = b.floor + 0.012 + 0.026;
    const post = [0, top - 0.004, b.z + b.rz * 0.62];
    list.push(H.rod([0, b.floor + 0.012, post[2]], post, 0.0045, 0.0045, 5, sole));
    [-1, 1].forEach((s) =>
      list.push(
        H.rod(post, [s * b.rx * 0.95, b.floor + 0.02, b.z - b.rz * 0.05], 0.004, 0.004, 5, sole),
      ),
    );
  }

  /** A closed shoe: a rounded upper over a white sole. */
  function closedShoe(spec, d, list) {
    const b = footBox(d);
    list.push(
      H.at(H.blob(b.rx + 0.003, 0.024, b.rz + 0.004, 10, 5, spec.shoes || "#3a2c26"), [
        0,
        b.floor + 0.032,
        b.z,
      ]),
    );
    list.push(
      H.at(H.blob(b.rx + 0.006, 0.0075, b.rz + 0.008, 10, 3, "#f4f1e8"), [
        0,
        b.floor + 0.0075,
        b.z,
      ]),
    );
  }

  /** Shin + foot (knee pivot to sole). */
  function partShin(spec, d) {
    const mode = legMode(spec);
    const list = [shinTube(spec, d, mode)];
    if (mode === "robe") {
      list.push(
        garment(0.012, -d.shin + d.footH + 0.002, 0.085 * d.limb, 0.095 * d.limb, spec.skirt.lower),
      );
    }
    if (spec.footwear === "shoe" && !spec.bare) closedShoe(spec, d, list);
    else flipFlop(spec, d, list);
    return G.merge(list);
  }

  /** The neck tube (skin) and the neckerchief, if any. Origin = waist. */
  function neckParts(spec, d) {
    const th = d.torsoH;
    const k = d.limb;
    const neck = H.tube(
      [
        { y: th - 0.03, rx: 0.05 * k, rz: 0.05 * k },
        { y: th + d.neckH + 0.03, rx: 0.048 * k, rz: 0.048 * k },
      ],
      10,
      skinOf(spec),
    );
    return [neck].concat(spec.scarf ? scarf(spec.scarf, d) : []);
  }

  /** A neckerchief: a collar band, a knot at the front with two tails and a triangle down the back. */
  function scarf(hex, d) {
    const th = d.torsoH;
    const dz = d.torsoD / 2;
    const band = H.tube(
      [
        { y: th - 0.03, rx: 0.088, rz: 0.075 },
        { y: th - 0.005, rx: 0.07, rz: 0.062 },
        { y: th + 0.02, rx: 0.058, rz: 0.054 },
      ],
      12,
      hex,
    );
    const list = [band, H.at(H.blob(0.03, 0.024, 0.02, 6, 4, hex), [0, th - 0.034, dz * 0.98])];
    [-1, 1].forEach((s) =>
      list.push(
        H.rod(
          [s * 0.01, th - 0.04, dz * 1.0],
          [s * 0.034, th - 0.1, dz * 0.92],
          0.015,
          0.008,
          5,
          hex,
        ),
      ),
    );
    const back = H.tube(
      [
        { y: th - 0.15, rx: 0, rz: 0 },
        { y: th - 0.13, rx: 0.02, rz: 0.005, z: -dz * 0.98 },
        { y: th - 0.05, rx: 0.065, rz: 0.005, z: -dz * 0.95 },
        { y: th + 0.005, rx: 0.075, rz: 0.005, z: -dz * 0.85 },
      ],
      6,
      hex,
    );
    list.push(back);
    return list;
  }

  /** Torso: the vest (a print on a rounded body), neck, and the neckerchief. Origin = waist. */
  function partTorso(spec, d) {
    const body = H.tube(F.humanTorsoRings(d), 18, "#ffffff", "htorso");
    return G.merge([body].concat(neckParts(spec, d)));
  }

  /** The head's silhouette radius at height y (unit space; a slightly full egg). */
  F.humanHeadRadius = function (y) {
    const s = (y - 0.097) / 0.095;
    const q = Math.min(1, Math.pow(Math.abs(s), 2.4));
    return 0.105 * Math.pow(1 - q, 1 / 2.4);
  };

  /** Rows of the head lathe, evenly spaced in y so the face print maps linearly in height. */
  function headProfile(rows) {
    const pairs = [];
    for (let j = 0; j <= rows; j += 1) {
      const y = (0.19 * j) / rows;
      pairs.push(j === 0 || j === rows ? 0 : F.humanHeadRadius(y), y);
    }
    return pairs;
  }

  /**
   * Project the face print straight onto the front half of the head (u from x, v from y): the print
   * keeps its shape at any angle (no smearing near the chin), like a decal.
   */
  function planarFace(g) {
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i += 1)
      uv.setXY(i, (pos.getX(i) / 0.105) * 0.5 + 0.5, pos.getY(i) / 0.19);
    return g;
  }

  /** The head: a front half-lathe with the face print, a back half in plain skin, ears and a nose. */
  function partHead(spec) {
    const skin = skinOf(spec);
    const prof = headProfile(10);
    const front = H.paint(
      planarFace(G.lathe(prof, H.n(11), -Math.PI / 2, Math.PI)),
      "#ffffff",
      "hface",
    );
    const back = H.paint(G.lathe(prof, H.n(11), Math.PI / 2, Math.PI), skin);
    const hooded = spec.head && /^(tudung|tudung_kid|hijab)/.test(spec.head.type);
    const list = hooded ? [front] : [front, back]; // the hood covers the back of the head and the ears
    const nose = H.blob(0.011, 0.009, 0.011, 6, 4, skin);
    list.push(H.at(nose, [0, 0.06, F.humanHeadRadius(0.06) + 0.001]));
    if (!hooded)
      [-1, 1].forEach((s) => list.push.apply(list, ear(s, skin, spec.earInner || EAR_INNER)));
    return G.merge(list);
  }

  /** One big round ear (outer skin and a darker inner shell) on side s (+1 = the figure's left). */
  function ear(s, skin, inner) {
    const y = 0.085;
    const x = F.humanHeadRadius(y) + 0.003;
    const outer = H.at(
      H.blob(0.012, 0.034, 0.025, 8, 5, skin),
      [s * x, y, -0.006],
      [0, s * 0.45, s * 0.12],
    );
    const hollow = H.at(
      H.blob(0.006, 0.023, 0.016, 6, 4, inner),
      [s * (x + 0.0105), y, -0.002],
      [0, s * 0.45, s * 0.12],
    );
    return [outer, hollow];
  }

  /** Sleeve colour of an arm segment: the sleeve colour or skin. */
  function armHex(spec, part) {
    if (spec.bare) return skinOf(spec);
    const sl = spec.sleeves;
    if (sl === "long" || (sl === "short" && part === "upper")) return spec.arms || spec.torso;
    return skinOf(spec);
  }

  /** Upper arm: rounded shoulder cap down to the elbow. Origin = shoulder pivot. */
  function partUpperArm(spec, d) {
    const k = d.limb;
    const u = d.upperArm;
    const rings = [
      { y: -u, rx: 0.026 * k, rz: 0.026 * k },
      { y: -u * 0.55, rx: 0.029 * k, rz: 0.029 * k },
      { y: -0.005, rx: 0.032 * k, rz: 0.032 * k },
      { y: 0.02, rx: 0.024 * k, rz: 0.024 * k },
      { y: 0.03, rx: 0, rz: 0 },
    ];
    return G.merge([H.tube(rings, 10, armHex(spec, "upper"))]);
  }

  /** Forearm: a round elbow and a tapering forearm to the wrist. Origin = elbow pivot. */
  function partForearm(spec, d) {
    const k = d.limb;
    const f = d.forearm;
    const rings = [
      { y: 0.014, rx: 0, rz: 0 },
      { y: 0.006, rx: 0.026 * k, rz: 0.026 * k },
      { y: -f * 0.45, rx: 0.025 * k, rz: 0.025 * k },
      { y: -f, rx: 0.02 * k, rz: 0.02 * k },
      { y: -f - 0.004, rx: 0, rz: 0 },
    ];
    return G.merge([H.tube(rings, 10, armHex(spec, "fore"))]);
  }

  /** A mitten hand with a thumb on the front; origin = wrist, hangs down. */
  function partHand(spec, d) {
    const hex = spec.hands || skinOf(spec);
    const k = d.limb;
    const palm = H.at(H.blob(0.029 * k, 0.037 * k, 0.019 * k, 8, 5, hex), [0, -0.028, 0]);
    const thumb = H.blob(0.012 * k, 0.022 * k, 0.012 * k, 6, 4, hex);
    H.at(thumb, [0, -0.026, 0.0165 * k], [-0.45, 0, 0]);
    return G.merge([palm, thumb]);
  }

  /**
   * All the merged part geometries for one humanoid spec (shared by every instance of that spec).
   * @returns the keys build.js expects: hips, thighL, thighR, shinL, shinR, torso, head, upper, fore, hand
   */
  F.humanParts = function (spec, d) {
    H.palette = {};
    H.detail = spec.detail || 1;
    [
      [spec.legs, "hlegs"],
      [spec.arms, "harms"],
      [spec.skin, "hskin"],
      [spec.earInner || EAR_INNER, "hear"],
    ].forEach((p) => {
      if (p[0]) H.palette[p[0].toLowerCase()] = p[1];
    });
    const parts = {
      hips: partHips(spec, d),
      thighL: partThigh(spec, d),
      thighR: partThigh(spec, d),
      shinL: partShin(spec, d),
      shinR: partShin(spec, d),
      torso: partTorso(spec, d),
      head: partHead(spec),
      upper: partUpperArm(spec, d),
      fore: partForearm(spec, d),
      hand: partHand(spec, d),
    };
    H.palette = {};
    H.detail = 1;
    return parts;
  };
})((window.KQ = window.KQ || {}));
