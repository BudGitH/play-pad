// Kampung Quest — humanoid body kit, part 2b: the soft natural body of a grown-up or a kid (the
// neighbours; Dani and Iqbal keep their chibi build). Everything is a smooth oval loft with rounded
// ends, shared by the cast and, at a cheaper level of detail, by the instanced crowd:
//   torso   a waist, a full chest (a bust for women), sloping shoulders into the neck, one oval loft
//   pelvis  one smooth egg that blends into both thighs (no box, no crotch band)
//   limbs   tapered capsules, round at the shoulder, elbow, knee and ankle, so a bent joint has no gap
//   hand    a flattened mitten with a thumb      foot  a rounded, squashed shoe
// Every limb ends in a sphere of the radius where the next one starts, so the joints overlap.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const H = F.HShape;
  const HALF_PI = Math.PI / 2;

  /** The people who are women or girls (the rest of the specs are men and boys). */
  const FEMALE = {
    nenek: 1,
    makcik_siti: 1,
    aunty_mei: 1,
    hawker_aminah: 1,
    dr_nurul: 1,
    librarian_farah: 1,
    kid_aisyah: 1,
  };

  /** True for a woman or a girl: by id, or by the head she wears (a hood, a bun). */
  F.isFemaleSpec = function (spec) {
    if (!spec) return false;
    if (spec.female !== undefined) return Boolean(spec.female);
    if (FEMALE[spec.id] || FEMALE[spec.base]) return true;
    const t = spec.head && spec.head.type;
    return /^(tudung|hijab)|bun$/.test(t || "");
  };

  /** Levels of detail: segments round and rings per rounded end / along the middle of a limb. */
  const LOD = {
    cast: { torso: 18, pelvis: 14, arm: 10, leg: 10, hand: 8, foot: 10, cap: 3, mid: 1, sub: 1 },
    crowd: {
      torso: 6,
      pelvis: 6,
      arm: 5,
      leg: 6,
      hand: 5,
      foot: 6,
      cap: 0,
      mid: 0,
      sub: 0,
      pick: [0, 2, 4, 6, 8],
      pelvisPick: [0, 2, 3, 6],
      noLip: true,
      openTop: true,
    },
  };
  F.HBodyLOD = LOD;

  // ---------- generic lofts ----------

  /** One Catmull-Rom value between p1 and p2 (p0 and p3 are the neighbours), t in 0..1. */
  function cr(p0, p1, p2, p3, t) {
    return (
      0.5 *
      (2 * p1 +
        (p2 - p0) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
        (3 * p1 - 3 * p2 + p3 - p0) * t * t * t)
    );
  }

  /** Resample a ring table [[y, rx, rz, z?]] with `sub` Catmull-Rom rings between every pair. */
  H.smoothTable = function (tab, sub) {
    if (!sub) return tab;
    const out = [];
    const at = (i) => tab[Math.max(0, Math.min(tab.length - 1, i))];
    for (let i = 0; i < tab.length - 1; i += 1) {
      out.push(tab[i]);
      for (let s = 1; s <= sub; s += 1) {
        const t = s / (sub + 1);
        out.push(
          [0, 1, 2, 3].map((k) =>
            cr(at(i - 1)[k] || 0, at(i)[k] || 0, at(i + 1)[k] || 0, at(i + 2)[k] || 0, t),
          ),
        );
      }
    }
    out.push(tab[tab.length - 1]);
    return out;
  };

  /** Ring objects from a table [[y, rx, rz, zOffset]] (closing poles are added by the caller). */
  function ringsOf(tab) {
    return tab.map((r) => ({ y: r[0], rx: r[1], rz: r[2], z: r[3] || 0 }));
  }

  /**
   * Rows of a tapered capsule, bottom to top: a rounded end below y = -len (depth `down`), the
   * tube from radius r1 at y = -len to r0 at y = 0 (a `bulge` fraction swells the middle), and a
   * rounded end above y = 0 (height `up`). `flat` squashes the depth (hands, feet).
   */
  H.capsuleRings = function (len, r0, r1, o) {
    const cap = o.cap === undefined ? 2 : o.cap;
    const mid = o.mid === undefined ? 2 : o.mid;
    const flat = o.flat || 1;
    const up = o.up === undefined ? r0 : o.up;
    const down = o.down === undefined ? r1 : o.down;
    const row = (y, r) => ({ y: y, rx: r, rz: r * flat });
    const rows = [row(-len - down, 0)];
    for (let j = 1; j <= cap; j += 1) {
      const a = (j / (cap + 1)) * HALF_PI;
      rows.push({
        y: -len - down * Math.cos(a),
        rx: r1 * Math.sin(a),
        rz: r1 * Math.sin(a) * flat,
      });
    }
    for (let j = 0; j <= mid + 1; j += 1) {
      const t = j / (mid + 1);
      const r =
        (r1 + (r0 - r1) * t) *
        (1 + (o.bulge || 0) * Math.sin(Math.PI * Math.min(1, Math.max(0, t + (o.bulgeAt || 0)))));
      rows.push(row(-len * (1 - t), r));
    }
    if (o.open) return rows; // the top ring stays open, hidden inside the sphere above
    for (let j = cap; j >= 1; j -= 1) {
      const a = (j / (cap + 1)) * HALF_PI;
      rows.push({ y: up * Math.cos(a), rx: r0 * Math.sin(a), rz: r0 * Math.sin(a) * flat });
    }
    rows.push(row(up, 0));
    return rows;
  };

  /** A capsule limb as a painted tube. */
  H.capsule = function (len, r0, r1, o, segs, hex) {
    return H.tube(H.capsuleRings(len, r0, r1, o), segs, hex, null, true);
  };

  /**
   * A capsule in two colours with a clean edge at height y (a sleeve hem): two tubes that share the
   * ring at y (the upper one a touch wider, like a cuff).
   */
  H.capsuleSplit = function (len, r0, r1, o, segs, hexTop, hexBottom, y, cuff) {
    const rows = H.capsuleRings(len, r0, r1, o);
    let i = 1;
    while (rows[i].y < y) i += 1;
    const a = rows[i - 1];
    const b = rows[i];
    const t = (y - a.y) / (b.y - a.y || 1);
    const cut = { y: y, rx: a.rx + (b.rx - a.rx) * t, rz: a.rz + (b.rz - a.rz) * t };
    const lower = rows.slice(0, i).concat([cut]);
    const upper = [{ y: y, rx: cut.rx * cuff, rz: cut.rz * cuff }].concat(rows.slice(i));
    return [H.tube(lower, segs, hexBottom, null, true), H.tube(upper, segs, hexTop, null, true)];
  };

  // ---------- body proportions ----------

  /** Torso rows [height / torsoH, width / half-width, depth / half-depth, forward offset / half-depth]. */
  const TORSO_MAN = [
    [-0.14, 1.04, 1.0, 0],
    [-0.02, 0.94, 0.95, 0],
    [0.15, 0.86, 0.92, 0],
    [0.36, 0.93, 1.0, 0],
    [0.58, 0.97, 1.04, 0],
    [0.76, 1.02, 1.0, 0],
    [0.875, 1.14, 0.9, 0],
    [0.93, 0.98, 0.8, 0],
    [0.975, 0.62, 0.6, 0],
    [1.02, 0.34, 0.46, 0],
  ];
  /** A woman's torso: a narrower waist and shoulders, a soft bust. */
  const TORSO_WOMAN = [
    [-0.14, 1.06, 1.0, 0],
    [-0.02, 0.92, 0.94, 0],
    [0.15, 0.8, 0.9, 0],
    [0.36, 0.88, 1.0, 0.02],
    [0.56, 0.93, 1.1, 0.07],
    [0.74, 0.97, 1.02, 0.03],
    [0.875, 1.08, 0.9, 0],
    [0.93, 0.94, 0.78, 0],
    [0.975, 0.58, 0.58, 0],
    [1.02, 0.32, 0.46, 0],
  ];
  /** A child's torso: straight sides (no waist to speak of), soft sloping shoulders. */
  const TORSO_KID = [
    [-0.14, 1.0, 1.0, 0],
    [-0.02, 0.97, 0.97, 0],
    [0.15, 0.94, 0.95, 0],
    [0.36, 0.95, 1.0, 0],
    [0.58, 0.97, 1.03, 0],
    [0.76, 1.0, 1.0, 0],
    [0.87, 1.08, 0.92, 0],
    [0.93, 0.92, 0.8, 0],
    [0.975, 0.6, 0.6, 0],
    [1.02, 0.34, 0.46, 0],
  ];
  /**
   * The torso's rings for a body (origin = the waist). It is a shirt: it flares to a hem over the
   * hips (a clean edge where the trousers emerge), narrows to the waist, swells at the chest and
   * slopes over the shoulders to the neck.
   */
  H.torsoRings = function (d, female, lod) {
    const wb = d.torsoWB / 2;
    const dz = d.torsoD / 2;
    const th = d.torsoH;
    const src = d.proportion === "kid" ? TORSO_KID : female ? TORSO_WOMAN : TORSO_MAN;
    const tab = lod.pick ? lod.pick.map((i) => src[i]) : H.smoothTable(src, lod.sub);
    const rings = tab.map((r) => ({
      y: th * r[0],
      rx: wb * r[1],
      rz: dz * r[2],
      z: dz * (r[3] || 0),
    }));
    const hem = rings[0];
    if (!lod.noLip) {
      rings.unshift({ y: hem.y - 0.004, rx: hem.rx * 0.96, rz: hem.rz * 0.96 });
      rings.unshift({ y: hem.y - 0.011, rx: hem.rx * 0.6, rz: hem.rz * 0.6 });
    }
    rings.unshift({ y: hem.y - 0.015, rx: 0, rz: 0 });
    rings.push({ y: th * 1.06, rx: 0, rz: 0 });
    return rings;
  };

  /** The pelvis: one smooth egg from under the seat up to the waist (origin = hip pivot). */
  H.pelvisRings = function (d, female, lod) {
    const wb = (d.torsoWB / 2) * (female ? 1.06 : 1);
    const dz = d.torsoD / 2;
    const top = d.hipBlockH;
    const tab = [
      [-d.thigh * 0.19, 0, 0],
      [-d.thigh * 0.17, 0.4, 0.5],
      [-d.thigh * 0.11, 0.7, 0.72],
      [-d.thigh * 0.04, 0.92, 0.86],
      [top * 0.3, 0.95, 0.9],
      [top * 0.6, 0.82, 0.86],
      [top, 0.7, 0.8],
    ];
    const rows = lod && lod.pelvisPick ? lod.pelvisPick.map((i) => tab[i]) : tab;
    return rows.map((r) => ({ y: r[0], rx: wb * r[1], rz: dz * r[2] }));
  };

  /** Limb radii of a body, scaled by its limb thickness (women and girls are a little slimmer). */
  function radii(d, female) {
    const k = d.limb * (female ? 0.93 : 1);
    return {
      shoulder: 0.034 * k,
      elbow: 0.027 * k,
      wrist: 0.0185 * k,
      hip: 0.052 * k * (female ? 1.04 : 1),
      knee: 0.038 * k,
      ankle: 0.0235 * k,
    };
  }
  H.limbRadii = radii;

  /**
   * Upper arm: a low deltoid cap on the shoulder pivot, a soft biceps, a round elbow. With a sleeve
   * colour above `cut` (a fraction of the arm, e.g. a short sleeve) and skin below it.
   */
  H.upperArm = function (d, lod, female, hexTop, hexBottom, cut) {
    const r = radii(d, female);
    const o = { cap: lod.cap, mid: lod.mid, up: r.shoulder * 0.85, bulge: 0.04, bulgeAt: -0.15 };
    if (!hexBottom) return [H.capsule(d.upperArm, r.shoulder, r.elbow, o, lod.arm, hexTop)];
    const y = -d.upperArm * cut;
    return H.capsuleSplit(d.upperArm, r.shoulder, r.elbow, o, lod.arm, hexTop, hexBottom, y, 1.05);
  };

  /** Forearm: a round elbow, a tapering forearm. */
  H.foreArm = function (d, lod, female, hex) {
    const r = radii(d, female);
    const o = { cap: lod.cap, mid: lod.mid, bulge: 0.05, bulgeAt: -0.35, open: true };
    return H.capsule(d.forearm, r.elbow * 0.88, r.wrist, o, lod.arm, hex);
  };

  /** Thigh: round at the hip (it sinks into the pelvis), a full thigh, a round knee. */
  H.thighTube = function (d, lod, female, hex) {
    const r = radii(d, female);
    const o = {
      cap: lod.cap,
      mid: lod.mid,
      up: r.hip * 0.85,
      bulge: 0.04,
      bulgeAt: -0.3,
      open: lod.openTop,
    };
    return H.capsule(d.thigh, r.hip, r.knee, o, lod.leg, hex);
  };

  /** Shin: a round knee, a calf, a slim ankle (the end sinks into the shoe). */
  H.shinTube = function (d, lod, female, hex) {
    const r = radii(d, female);
    const len = d.shin - d.footH - 0.012;
    const o = {
      cap: lod.cap,
      mid: lod.mid,
      bulge: 0.08,
      bulgeAt: -0.3,
      down: r.ankle * 0.8,
      open: true,
    };
    return H.capsule(len, r.knee * 0.94, r.ankle, o, lod.leg, hex);
  };

  /** Four separate fingers (index to little) hanging from the palm, slightly curled, for the cast's hands. */
  function fingers(k, hex) {
    const x = [-0.0125, -0.0043, 0.0043, 0.0125];
    const len = [0.034, 0.04, 0.037, 0.028];
    return x.map((fx, i) => {
      const top = [fx * k, -0.04 * k, 0.0005];
      const bot = [fx * k * 0.92, -(0.04 + len[i]) * k, 0.006 * k];
      return H.rod(top, bot, 0.0058 * k, 0.0046 * k, 6, hex);
    });
  }

  /**
   * A hand hanging from the wrist. The cast's hand has a palm, four separate fingers and a thumb; the
   * crowd's is a flat mitten (a palm with a thumb), a few triangles.
   */
  H.handParts = function (d, lod, female, hex) {
    const k = d.limb * (female ? 0.93 : 1);
    const cast = lod.cap > 0;
    const palm = H.capsule(
      (cast ? 0.036 : 0.056) * k,
      0.0215 * k,
      0.0215 * k,
      {
        cap: lod.cap,
        mid: 0,
        up: 0.012 * k,
        down: cast ? 0.006 * k : 0.022 * k,
        flat: 0.55,
        bulge: cast ? 0.1 : 0.28,
        bulgeAt: -0.1,
      },
      lod.hand,
      hex,
    );
    const thumb = H.blob(0.0115 * k, 0.024 * k, 0.0115 * k, cast ? 7 : 5, cast ? 5 : 3, hex);
    H.at(thumb, [0.0, -0.034 * k, 0.0125 * k], [-0.5, 0, 0]);
    return [palm, thumb].concat(cast ? fingers(k, hex) : []);
  };

  /**
   * A shoe: a rounded upper that is narrow and high at the heel, tallest at the instep and tapering to
   * a low, rounded toe, on a pale sole that curls up a little at the toe. Lies along z.
   */
  H.shoe = function (d, lod, upperHex, soleHex) {
    const len = d.legD + (d.footExtra || 0.03);
    const heel = -d.legD / 2 - 0.004;
    const w = 0.031 * d.limb;
    // [position along the foot, width, height, lift of the centre line]
    const tab = [
      [0, 0, 0, 0],
      [0.03, 0.62, 0.5, 0],
      [0.14, 0.8, 0.95, 0],
      [0.36, 0.92, 1.12, 0.003],
      [0.6, 1.0, 0.86, 0],
      [0.82, 0.88, 0.6, -0.002],
      [0.96, 0.58, 0.4, -0.004],
      [1, 0, 0, -0.004],
    ];
    const rings = tab.map((r) => ({ y: len * r[0], rx: w * r[1], rz: 0.027 * r[2], z: r[3] }));
    const shoe = H.tube(rings, lod.foot, upperHex, null, true);
    const sole = H.tube(
      tab.map((r, i) => ({
        y: len * r[0] * 1.01,
        rx: w * r[1] * 1.04,
        rz: i === 0 || i === tab.length - 1 ? 0 : 0.0075,
        z: r[3] + 0.0235 * Math.min(1, r[2] * 1.2),
      })),
      lod.foot,
      soleHex || "#e9e4da",
      null,
      true,
    );
    const parts = [shoe, sole];
    parts.forEach((g) => {
      H.at(g, [0, 0, 0], [HALF_PI, 0, 0]);
      g.translate(0, -d.shin + 0.034, heel + 0.002); // the sole stands on the floor, not 4 mm in it
    });
    return parts;
  };
})((window.KQ = window.KQ || {}));
