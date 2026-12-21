// Kampung Quest — the default heroes' body (PLAY-020), modelled in Blender and baked to
// hero-body-data.js (base64 arrays, so it loads under file:// with no network request or model loader).
// A spec with `heroBody` (the boy Adam and the girl Aina, see humanizeHero) gets its torso, thighs,
// shins, shoes, arms and hands from that data instead of the procedural lofts; the rig, the poses,
// the atlas paint (skin / sleeve / trouser swatches, the torso print) and the garments are unchanged.
//   F.heroBodyDims(d)   -> d overridden with the baked body's measurements (sets d.hero)
// Hooks: H.torsoRings (the dress code wraps the same silhouette), H.thighTube, H.shinTube, H.shoe,
// H.upperArm, H.foreArm and H.handParts return the baked parts when `d.hero` is set.
// The generator is features/kampung-quest-hero-model/models/kq-hero-body/kq-hero-body_model.py.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const H = F.HShape;
  const DATA = F.HeroBodyData;
  const EAR_INNER = "#e3a47c"; // the colour of the inner ear, as in humanoid-parts.js
  if (!DATA || !H || DATA.v !== 1) return; // no data (or another format): the procedural body stays

  /** Decoded typed arrays per part / zone (decoded once; every build copies them into a new geometry). */
  const decoded = {};

  /** A base64 string as a typed array (the data is little-endian, like every browser's CPU). */
  function decode(b64, Type) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return new Type(bytes.buffer);
  }

  /** The baked zone of a part as plain float arrays (positions in figure units, unit normals, uv 0..1). */
  function zoneArrays(part, zone) {
    const key = part + "/" + zone;
    if (decoded[key]) return decoded[key];
    const z = DATA.parts[part][zone];
    const p16 = decode(z.p, Int16Array);
    const g16 = decode(z.g, Int16Array);
    const u16 = z.u ? decode(z.u, Uint16Array) : null;
    const pos = new Float32Array(p16.length);
    const nrm = new Float32Array(g16.length);
    for (let i = 0; i < p16.length; i += 1) pos[i] = p16[i] / 10000;
    for (let i = 0; i < g16.length; i += 3) {
      const x = g16[i];
      const y = g16[i + 1];
      const w = g16[i + 2];
      const l = Math.hypot(x, y, w) || 1;
      nrm[i] = x / l;
      nrm[i + 1] = y / l;
      nrm[i + 2] = w / l;
    }
    const uv = new Float32Array(z.n * 2).fill(0.5); // no print: the middle of the swatch, never its edge
    if (u16) for (let i = 0; i < uv.length; i += 1) uv[i] = u16[i] / 65535;
    decoded[key] = { pos: pos, nrm: nrm, uv: uv, idx: decode(z.i, Uint16Array) };
    return decoded[key];
  }

  /** One painted geometry of a baked zone. */
  function zoneGeo(part, zone, hex, region) {
    const a = zoneArrays(part, zone);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(a.pos.slice(), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(a.nrm.slice(), 3));
    g.setAttribute("uv", new THREE.BufferAttribute(a.uv.slice(), 2));
    g.setIndex(new THREE.BufferAttribute(a.idx.slice(), 1));
    return H.paint(g, hex, region);
  }

  /** Override a body's dimensions with the baked body's (the geometry was modelled at exactly these). */
  F.heroBodyDims = function (d) {
    Object.assign(d, DATA.dims, { hero: true });
    return d;
  };

  /** The torso's silhouette [height / torsoH, width / half-width, depth / half-depth, forward offset / half-depth]. */
  const TORSO_HERO = [
    [-0.14, 1.0, 1.0, 0.0],
    [-0.02, 0.97, 0.98, 0.0],
    [0.15, 0.88, 0.95, 0.02],
    [0.38, 0.93, 1.02, 0.05],
    [0.6, 0.97, 1.05, 0.05],
    [0.74, 1.06, 1.02, 0.02],
    [0.81, 1.14, 0.94, -0.02],
    [0.875, 1.0, 0.84, -0.04],
    [0.93, 0.74, 0.7, -0.04],
    [0.965, 0.62, 0.62, -0.03],
    [1.0, 0.56, 0.56, -0.01],
    [1.03, 0.3, 0.4, 0.0],
  ];

  /** Wrap a builder: the baked part when the body is a hero's, the procedural one otherwise. */
  function hook(name, baked, also) {
    const plain = H[name];
    H[name] = function (d) {
      return d && (d.hero || (also && d[also]))
        ? baked.apply(null, arguments)
        : plain.apply(this, arguments);
    };
  }

  /** The crowd's torso keeps these silhouette rows (hem, waist, ribs, shoulder, neck base). */
  const CROWD_PICK = [0, 2, 4, 6, 8];

  /**
   * The silhouette rows for a body. The crowd's dims (`d.heroShape`, PLAY-021) put the shoulder joint at
   * 0.874 of the torso, the heroes' at 0.8: the rows between the chest and the neck are stretched so the
   * widest row (the shoulder) lands on the joint, and the hero's own rows are not touched.
   */
  function silhouette(d) {
    if (d.hero || !d.shoulderY) return TORSO_HERO;
    const at = d.shoulderY / d.torsoH;
    const from = TORSO_HERO[6][0];
    const k = (y) =>
      y <= 0.6
        ? y
        : y < from
          ? 0.6 + ((y - 0.6) * (at - 0.6)) / (from - 0.6)
          : at + ((y - from) * (1.03 - at)) / (1.03 - from);
    return TORSO_HERO.map((r) => [k(r[0]), r[1], r[2], r[3]]);
  }

  hook(
    "torsoRings",
    function (d, female, lod) {
      const table = silhouette(d);
      const pick = d.heroShape && lod.pick ? CROWD_PICK : lod.pick;
      const rows = pick ? pick.map((i) => table[i]) : H.smoothTable(table, lod.sub);
      const rings = rows.map((r) => ({
        y: d.torsoH * r[0],
        rx: (d.torsoWB / 2) * r[1],
        rz: (d.torsoD / 2) * r[2],
        z: (d.torsoD / 2) * r[3],
      }));
      const hem = rings[0];
      if (!lod.noLip) {
        rings.unshift({ y: hem.y - 0.004, rx: hem.rx * 0.96, rz: hem.rz * 0.96 });
        rings.unshift({ y: hem.y - 0.011, rx: hem.rx * 0.6, rz: hem.rz * 0.6 });
      }
      rings.unshift({ y: hem.y - 0.015, rx: 0, rz: 0 });
      rings.push({ y: d.torsoH * 1.06, rx: 0, rz: 0 });
      return rings;
    },
    "heroShape",
  );
  /** The baked torso body, painted white on the torso print region (the caller re-maps the print). */
  F.heroTorso = function () {
    return zoneGeo("torso", "body", "#ffffff", "htorso");
  };
  /**
   * Scale a baked part to another body (PLAY-022, a neighbour that is not the hero): `kt` across the limb, then
   * moved down by `dy` (a shoe follows the longer shin). Along the limb only the shaft between the two joint
   * caps is stretched (`cap`: [top, bottom] lengths kept as baked), so a long adult arm keeps a round shoulder
   * instead of a tall pad (PLAY-023). Without `cap` the whole part is stretched by `ky`. Normals follow.
   */
  function fitPart(geo, ky, kt, dy, cap) {
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    const y0 = cap ? cap[2] : 0;
    const y1 = cap ? cap[3] : 0;
    const top = cap ? Math.min(cap[0], (y0 - y1) * 0.4) : 0;
    const bot = cap ? Math.min(cap[1], (y0 - y1) * 0.4) : 0;
    const shaft = y0 - y1 - top - bot;
    // the far joint (cap[4] below the pivot) lands where the plain stretch put it: -cap[4] * ky
    const kShaft = cap && shaft > 1e-4 ? 1 + (cap[4] * (ky - 1)) / shaft : ky;
    const mapY = (y) => {
      if (!cap) return y * ky;
      const a = y0 - top;
      const b = y1 + bot;
      if (y >= a) return y; // the top cap (a shoulder, a hip) stays as modelled
      if (y > b) return a - (a - y) * kShaft;
      return a - shaft * kShaft - (b - y); // the bottom cap rides the end of the stretched shaft
    };
    for (let i = 0; i < p.count; i += 1) {
      const y = p.getY(i);
      p.setXYZ(i, p.getX(i) * kt, mapY(y) + (dy || 0), p.getZ(i) * kt);
      const k = cap ? (y < y0 - top && y > y1 + bot ? kShaft : 1) : ky;
      const x = n.getX(i) / kt;
      const ny = n.getY(i) / k;
      const z = n.getZ(i) / kt;
      const l = Math.hypot(x, ny, z) || 1;
      n.setXYZ(i, x / l, ny / l, z / l);
    }
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    return geo;
  }

  const DIM = DATA.dims;
  /** How much thicker than the hero a body's limbs are (its limb factor and its width, the square root of it). */
  // A grown-up's arm is slimmer for its body than a child's (PLAY-023: the widened kid arm read as shoulder pads).
  const limbK = (d) =>
    (d.limb / DIM.limb) * (d.proportion !== "adult" ? Math.sqrt(d.torsoWB / DIM.torsoWB) : 0.9);
  /** The same for a leg: by the leg width (the kid set's 0.095 is the hero's). */
  const legK = (d) => (d.legW * d.limb) / (0.095 * DIM.limb);
  /** A baked zone fitted to the body `d` (identity for the hero's own). */
  const part = (d, name, zone, hex, ky, kt, dy, cap) => {
    const g = zoneGeo(name, zone, hex);
    return d.hero ? g : fitPart(g, ky, kt, dy, cap);
  };
  /** The vertical span [top, bottom] of a baked part over all its zones (the zones must stretch alike). */
  function span(name) {
    let hi = -9;
    let lo = 9;
    Object.keys(DATA.parts[name]).forEach((zone) => {
      const a = zoneArrays(name, zone).pos;
      for (let i = 1; i < a.length; i += 3) {
        hi = Math.max(hi, a[i]);
        lo = Math.min(lo, a[i]);
      }
    });
    return [hi, lo];
  }
  /** The joint caps of a baked arm segment kept unstretched (about the joint ball's radius), its span and length. */
  const armCap = (name, len) => [0.03, 0.022].concat(span(name), [len]);
  const shinK = (d) => (d.shin - d.footH) / (DIM.shin - DIM.footH);
  hook(
    "thighTube",
    (d, lod, female, hex) => part(d, "thigh", "leg", hex, d.thigh / DIM.thigh, legK(d)),
    "heroLimbs",
  );
  hook(
    "shinTube",
    (d, lod, female, hex) => part(d, "shin", "leg", hex, shinK(d), legK(d)),
    "heroLimbs",
  );
  hook(
    "shoe",
    (d, lod, upperHex, soleHex) => {
      const dy = -(d.shin - DIM.shin); // the foot stays on the floor under a longer shin
      return [
        part(d, "shin", "shoe", upperHex, 1, legK(d), dy),
        part(d, "shin", "sole", soleHex || "#f4f1e8", 1, legK(d), dy),
      ];
    },
    "heroLimbs",
  );
  hook(
    "upperArm",
    (d, lod, female, hexTop, hexBottom) => [
      part(
        d,
        "upper",
        "top",
        hexTop,
        d.upperArm / DIM.upperArm,
        limbK(d),
        0,
        armCap("upper", DIM.upperArm),
      ),
      part(
        d,
        "upper",
        "bot",
        hexBottom || hexTop,
        d.upperArm / DIM.upperArm,
        limbK(d),
        0,
        armCap("upper", DIM.upperArm),
      ),
    ],
    "heroLimbs",
  );
  hook(
    "foreArm",
    (d, lod, female, hex) =>
      part(
        d,
        "fore",
        "fore",
        hex,
        d.forearm / DIM.forearm,
        limbK(d),
        0,
        armCap("fore", DIM.forearm),
      ),
    "heroLimbs",
  );
  /**
   * The baked mitten has its thumb in the middle of a palm that faces forward, so from the front every figure
   * showed a flat paddle with a thumb pointing at the camera (PLAY-023, "inverted hands"). Reshape it into a
   * LEFT hand: the thumb moves to the palm's edge and the hand turns so the palm faces the thigh, thumb forward
   * (a relaxed arm). The right hand is its mirror (F.mirrorHand, applied by build.js and rig-merge.js).
   */
  function leftHand(geo) {
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    const turn = -Math.PI / 2 + 0.22; // palm to the thigh, turned a little back, as a hanging hand rests
    const c = Math.cos(turn);
    const sn = Math.sin(turn);
    for (let i = 0; i < p.count; i += 1) {
      let x = p.getX(i);
      let z = p.getZ(i);
      const w = smooth(0.006, 0.02, z); // the thumb stands out of the palm's front
      x += 0.026 * w;
      z -= 0.011 * w;
      p.setXYZ(i, x * c + z * sn, p.getY(i), -x * sn + z * c);
      const nx = n.getX(i);
      const nz = n.getZ(i);
      n.setXYZ(i, nx * c + nz * sn, n.getY(i), -nx * sn + nz * c);
    }
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    return geo;
  }
  hook(
    "handParts",
    (d, lod, female, hex) => [
      leftHand(
        d.hero ? zoneGeo("hand", "hand", hex) : part(d, "hand", "hand", hex, limbK(d), limbK(d)),
      ),
    ],
    "heroLimbs",
  );

  /** The right hand of a sided (left) hand geometry: mirrored across x, winding flipped; cached on the left one. */
  F.mirrorHand = function (geo) {
    if (!geo || !geo.userData.sidedHand) return geo;
    if (geo.userData.mirrorHand) return geo.userData.mirrorHand;
    const m = geo.clone();
    m.userData = {};
    const p = m.attributes.position;
    const n = m.attributes.normal;
    for (let i = 0; i < p.count; i += 1) {
      p.setX(i, -p.getX(i));
      if (n) n.setX(i, -n.getX(i));
    }
    const idx = m.index;
    if (idx)
      for (let i = 0; i < idx.count; i += 3) {
        const a = idx.getX(i + 1);
        idx.setX(i + 1, idx.getX(i + 2));
        idx.setX(i + 2, a);
      }
    m.computeBoundingSphere();
    m.computeBoundingBox();
    geo.userData.mirrorHand = m;
    return m;
  };

  /**
   * The hero's head: a skull, jaw, chin, brow, nose and two ears modelled in Blender. The front carries the
   * face print (projected straight on, as for the toy head); a hood covers the back and the ears.
   */
  const HOOD_TYPE = /^(tudung|tudung_kid|hijab)/;

  /** The head's painted zones, with or without the scalp and ears (a hood covers them). */
  function headZones(spec, hooded) {
    const list = [zoneGeo("head", "face", "#ffffff", "hface"), zoneGeo("head", "nose", spec.skin)];
    if (!hooded) {
      list.push(zoneGeo("head", "skin", spec.skin));
      list.push(
        zoneGeo("head", "ear", spec.skin),
        zoneGeo("head", "earin", spec.earInner || EAR_INNER),
      );
    }
    const geo = H.weldNormals(F.Geo.merge(list), 0.1);
    geo.userData.heroHooded = hooded;
    return geo;
  }

  /**
   * Both heads are painted now, while the atlas palette is the one of this look (the swatch lookup is by
   * colour at build time): the one the spec wears, and the other kept as `userData.heroAlt` for
   * F.heroReheadFor, because a hair style is put on the girl's hooded rig after it was built.
   */
  F.heroHead = function (spec) {
    const hooded = Boolean(spec.head && HOOD_TYPE.test(spec.head.type));
    const geo = headZones(spec, hooded);
    const alt = headZones(spec, !hooded);
    geo.userData.heroAlt = alt;
    alt.userData.heroAlt = geo;
    return geo;
  };

  /**
   * Keep the head mesh in step with what is worn on it: a hood needs no scalp or ears, hair, a cap or a
   * hat needs both (the caller re-merges the rig with F.refreshRig).
   */
  F.heroReheadFor = function (rig, headSpec) {
    const look = rig.faceSpec;
    if (!look || !(look.heroBody || look.heroLook) || !headSpec || !rig.head) return;
    const geo = rig.head.geometry;
    if (geo.userData.heroHooded === HOOD_TYPE.test(headSpec.type) || !geo.userData.heroAlt) return;
    rig.head.geometry = geo.userData.heroAlt;
  };

  const HR = DATA.headR;
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const HR_ROWS = HR ? decode(HR.r, Int16Array) : null;

  /**
   * The hero skull's radius from the head axis at height y and angle a (0 = the face, + = the figure's left;
   * omit a for the narrowest side to side, the safe value for a hat's rim). Hair, hats and hoods are fitted to it.
   */
  F.heroHeadRadius = function (y, a) {
    if (!HR_ROWS) return F.humanHeadRadius(y);
    const row = (j) => {
      const k = Math.max(0, Math.min(HR.rows - 1, j)) * (HR.na + 1);
      if (a === undefined)
        return Math.min(HR_ROWS[k + HR.na / 4], HR_ROWS[k + (3 * HR.na) / 4]) / 10000;
      const t = (((((a + Math.PI) / (2 * Math.PI)) % 1) + 1) % 1) * HR.na;
      const i0 = Math.min(HR.na - 1, Math.floor(t));
      const f = t - Math.floor(t);
      return (HR_ROWS[k + i0] * (1 - f) + HR_ROWS[k + i0 + 1] * f) / 10000;
    };
    const u = Math.max(0, y) / HR.dy;
    const j = Math.min(HR.rows - 2, Math.floor(u));
    const f = Math.min(1, u - j);
    return row(j) * (1 - f) + row(j + 1) * f;
  };
  /** Where a rigid hat sits on the head (the rim of the toy hats), in head units. */
  const SEAT_Y = 0.146;
  /** The neck's radius where it enters the head (the generator's `neck_rings`) plus a skin's thickness. */
  const NECK_R = 0.048;

  /**
   * Refit a head piece (hair, hat, hood), built for the toy head's egg, to the hero's head. Soft pieces (hair,
   * hoods, a cap): every vertex above the jaw moves in or out by the difference between the two skulls at its
   * height and angle, so the standoff from the head is kept; the crown keeps its volume. Rigid hats (`rigid`: a
   * songkok, a kopiah, a kufi, a sun hat) keep their upright walls and are only scaled, per angle, by how much
   * narrower the hero's skull is than the egg at the hat's seat, so they sit on the head instead of floating.
   * Done once per cached piece.
   */
  F.heroFitHead = function (g, rigid, fade, nape) {
    const top = fade || [0.15, 0.188]; // where a soft piece stops following the skull (a crown keeps its volume)
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const rho = Math.hypot(x, z);
      if (rho < 1e-4) continue;
      const a = Math.atan2(x, z);
      let r;
      if (rigid) {
        r = rho * (F.heroHeadRadius(SEAT_Y, a) / F.humanHeadRadius(SEAT_Y));
      } else {
        const w = smooth(0.012, 0.04, y) * (1 - smooth(top[0], top[1], y));
        if (w <= 0) continue;
        const egg = F.humanHeadRadius(y);
        const hero = F.heroHeadRadius(y, a);
        // outside the egg: keep the standoff; inside it (a crown, a cap's dome): scale with the skull
        const to = rho >= egg ? hero + (rho - egg) : egg > 1e-4 ? (rho * hero) / egg : rho;
        const lift = nape ? 0.0007 * (1 - smooth(0.03, 0.095, y)) : 0; // a neighbour's hem stands a little clear at the nape (the skull mesh is faceted)
        r = Math.max(0.004, rho + w * (to - rho + 0.0012 + lift)); // 1.2 mm over the skull (the mesh is faceted, the table smooth)
        if (y < 0.075) r = Math.max(r, Math.min(rho, NECK_R)); // never inside the neck (a nape, a hood's hem)
      }
      pos.setXYZ(i, (x / rho) * r, y, (z / rho) * r);
    }
    pos.needsUpdate = true;
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  };
})((window.KQ = window.KQ || {}));
