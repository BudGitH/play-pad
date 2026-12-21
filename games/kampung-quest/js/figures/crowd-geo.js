// Kampung Quest — low-poly part geometry for the instanced crowd. The same humanoid proportions as the cast
// (F.humanDims), but about a quarter of the triangles, and every part is painted WHITE so one instance colour
// tints it (skin, shirt, trousers, hat). Dark details (shoes, eyes, mouth) are painted dark and stay dark.
// Each builder returns a merged BufferGeometry whose origin is the joint pivot, like the cast parts.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = F.Geo;
  const TAU = Math.PI * 2;
  const WHITE = "#ffffff";
  const SHOE = "#2a2420";
  /** The adult proportions every crowd part is built to (kids scale the leg parts at pose time). */
  F.CROWD_DIMS = F.humanDims({ id: "crowd", proportion: "adult" });
  F.CROWD_KID_DIMS = F.humanDims({ id: "crowd_kid", proportion: "kid" });
  F.CROWD_DIMS.heroShape = F.CROWD_KID_DIMS.heroShape = true; // the heroes' shoulders (hero-body.js, PLAY-021)
  const D = F.CROWD_DIMS;

  /** A bevelled painted box with one segment of rounding. */
  function box(w, h, d, r, hex) {
    return G.paint(G.roundedBox(w, h, d, r, 1), hex || WHITE);
  }

  /** A painted ellipsoid of size s at p (a low-poly sphere). */
  function blob(s, p, hex, segs) {
    const g = new THREE.SphereGeometry(1, segs || 6, 3);
    return G.place(G.paint(g, hex || WHITE), p, null, s);
  }

  // ---- the humanoid body: smooth organic parts (the humanoid kit's tubes), a fraction of the cast's
  // triangles, painted WHITE so one instance colour tints each part. Same joints as the cast rig.
  const H = F.HShape;
  const K = D.limb;
  /** Segments round for the limbs / the trunk (low: a crowd figure is small on screen). */
  const LIMB_SEGS = 5;
  const TRUNK_SEGS = 7;
  const HEAD_SEGS = 8;
  /** The humanoid head is a little narrower than the toy head the hats were drawn for. */
  const HAT_FIT = 0.96;

  /** An elliptical tube through rings, painted white. */
  const tube = (rings, segs) => H.tube(rings, segs, WHITE, null, true);

  const L = F.HBodyLOD.crowd;

  /** Pelvis: origin = hip pivot. */
  function hips() {
    return G.merge([tube(H.pelvisRings(D, false, L), L.pelvis)]);
  }

  /** The thigh (hip -> knee): a tapered capsule ending in a round knee. */
  function thigh() {
    return G.merge([H.thighTube(D, L, false, WHITE)]);
  }

  /** A closed shoe: a dark rounded blob under the ankle. */
  function shoe() {
    const len = D.legD + 0.03;
    const b = H.blob(0.031 * K, 0.024, len / 2 + 0.004, 5, 2, SHOE);
    return H.at(b, [0, -D.shin + 0.03, len / 2 - D.legD / 2]);
  }

  /** The shin (knee -> sole) with a dark shoe. */
  function shin() {
    return G.merge([H.shinTube(D, L, false, WHITE), shoe()]);
  }

  /** The upper half of a skirt / robe (hip -> knee): one flared tube round the leg. */
  function skirtThigh() {
    const t = D.thigh;
    return G.merge([
      tube(
        [
          { y: 0.012, rx: 0.064 * K, rz: 0.064 * K },
          { y: -t * 0.5, rx: 0.074 * K, rz: 0.074 * K },
          { y: -t + 0.004, rx: 0.084 * K, rz: 0.084 * K },
        ],
        LIMB_SEGS + 1,
      ),
    ]);
  }

  /** The lower half of a skirt / robe (knee -> hem) plus the shoe peeping out. */
  function skirtShin() {
    const hem = -D.shin + D.footH + 0.002;
    return G.merge([
      tube(
        [
          { y: 0.012, rx: 0.084 * K, rz: 0.084 * K },
          { y: hem / 2, rx: 0.09 * K, rz: 0.09 * K },
          { y: hem, rx: 0.098 * K, rz: 0.098 * K },
        ],
        LIMB_SEGS + 1,
      ),
      shoe(),
    ]);
  }

  /** Rounded torso with shoulders: origin = waist. */
  function torso() {
    return G.merge([tube(H.torsoRings(D, false, L), L.torso)]);
  }

  // The crowd skull (PLAY-021): a coarse loft through the hero's skull table (the Blender model's, exported to
  // hero-body-data.js), so the extras have the same head as the heroes: deeper than wide, a jaw, a chin that
  // sits forward. 8 sides (the hats and hoods are cut on the same 45 degree facets) and 8 rings, about 130 triangles in the loft (the head part, with neck, ears and nose, is ~230). Without the table the old 8-sided lathe stays.
  const SKULL_ROWS = [0.02, 0.04, 0.065, 0.092, 0.12, 0.148, 0.168, 0.182];
  const SKULL_SEGS = 8;
  const SKULL_TOP = 0.19;
  const skullData = () => Boolean(F.heroHeadRadius && F.HeroBodyData && F.HeroBodyData.headR);

  /** The skull's ring vertex k (angle from the face, +x = the figure's left) at a height. */
  function skullVertex(y, k) {
    const a = (k / SKULL_SEGS) * TAU;
    const r = Math.max(0.004, F.heroHeadRadius(y, a));
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  }

  /** The loft: rings bottom to top, a fan under the chin and a fan over the crown. */
  function skullLoft() {
    const up = (i) => i + SKULL_SEGS;
    const pos = [];
    SKULL_ROWS.forEach((y) => {
      for (let k = 0; k < SKULL_SEGS; k += 1) pos.push(...skullVertex(y, k));
    });
    const top = pos.length / 3;
    pos.push(0, SKULL_TOP, -0.003, 0, 0.016, 0.03);
    const idx = [];
    for (let j = 0; j < SKULL_ROWS.length - 1; j += 1)
      for (let k = 0; k < SKULL_SEGS; k += 1) {
        const a = j * SKULL_SEGS + k;
        const b = j * SKULL_SEGS + ((k + 1) % SKULL_SEGS);
        idx.push(a, b, up(a), b, up(b), up(a));
      }
    const last = (SKULL_ROWS.length - 1) * SKULL_SEGS;
    for (let k = 0; k < SKULL_SEGS; k += 1) {
      const a = last + k;
      const b = last + ((k + 1) % SKULL_SEGS);
      idx.push(a, b, top, (k + 1) % SKULL_SEGS, k, top + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /** The skull's lathe stand-in when the table is missing: the old coarse 8-sided head. */
  function plainSkull() {
    const hp = F.crowdHeadProfile();
    return G.lathe(hp.pairs, hp.segs);
  }

  /** The crowd head's lathe profile [r, y, ...] and segment count (the old head and the hats' egg space). */
  F.crowdHeadProfile = function () {
    const rows = 5;
    const pairs = [];
    for (let j = 0; j <= rows; j += 1) {
      const y = (D.headH * j) / rows;
      pairs.push(j === 0 || j === rows ? 0 : F.humanHeadRadius(y), y);
    }
    return { pairs: pairs, segs: HEAD_SEGS };
  };

  /**
   * Point the head's uvs at the crowd face atlas cell: the front of the head gets a planar projection of
   * the face (u from x, v from y), everything behind the ears a white skin corner (crowd-face.js).
   */
  function faceUvs(g) {
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i += 1) {
      const front = pos.getZ(i) > -0.2 * D.headR;
      const u = Math.min(0.98, Math.max(0.02, (pos.getX(i) / D.headR) * 0.5 + 0.5));
      const v = Math.min(0.98, Math.max(0.02, pos.getY(i) / D.headH));
      uv.setXY(i, front ? u : 0.02, front ? v : 0.98);
    }
    return g;
  }

  /** Head with a neck, a nose and two ears; the face is a texture (crowd-face.js). Origin = top of the neck. */
  function head() {
    const skull = faceUvs(G.paint(skullData() ? skullLoft() : plainSkull(), WHITE));
    const list = [skull];
    list.push(
      G.place(
        G.paint(new THREE.CylinderGeometry(0.044, 0.046, D.neckH + 0.064, 5, 1, true), WHITE),
        [0, -D.neckH / 2 + 0.003, 0],
      ),
    );
    const real = skullData();
    [-1, 1].forEach((s) => {
      const x =
        (real ? F.heroHeadRadius(0.085, (s * Math.PI) / 2) : F.humanHeadRadius(0.085)) + 0.0005;
      list.push(
        H.at(H.blob(0.009, 0.03, 0.022, 5, 2, WHITE), [s * x, 0.085, real ? -0.012 : -0.006]),
      );
    });
    if (real)
      list.push(
        H.at(H.blob(0.011, 0.014, 0.014, 4, 1, WHITE), [
          0,
          0.085,
          F.heroHeadRadius(0.085, 0) + 0.002,
        ]),
      );
    return G.merge(list);
  }

  // Head fit (checked by features/kampung-quest-playability/figures/audit.mjs and
  // tests/kampung-quest-figures.spec.mjs): the crowd head is an 8-sided skull (`skullLoft`, below; the old 14-sided lathe
  // of radius 0.105 is the fallback without the hero table). Hats are built on 8 segments so their facets run
  // parallel to the head's; every open rim is tucked just inside `crowdHeadRadius` so no edge stands off it
  // and nothing pokes through.

  /** The crowd head's radius at a height (its coarse profile, linear between the rows). */
  function headRAt(y) {
    const p = F.crowdHeadProfile().pairs;
    for (let i = 2; i < p.length; i += 2) {
      if (y <= p[i + 1])
        return p[i - 2] + ((p[i] - p[i - 2]) * (y - p[i - 1])) / (p[i + 1] - p[i - 1]);
    }
    return 0;
  }

  /**
   * The crowd head's faceted surface at a height and an angle from the front (the hair rides on it, never
   * inside it): the chord between the two ring vertices either side of the angle (the 8-sided skull), or
   * the old 8-sided lathe's.
   */
  function crowdHeadRadius(y, a) {
    if (!skullData()) {
      const step = TAU / HEAD_SEGS;
      const d = (((a % step) + step) % step) - step / 2;
      return (headRAt(y) * Math.cos(step / 2)) / Math.cos(d);
    }
    const step = TAU / SKULL_SEGS;
    const aw = ((a % TAU) + TAU) % TAU; // 0..2PI from the face
    const k = Math.floor(aw / step);
    const a0 = k * step;
    const r0 = Math.max(0.004, F.heroHeadRadius(y, a0));
    const r1 = Math.max(0.004, F.heroHeadRadius(y, a0 + step));
    return (r0 * r1 * Math.sin(step)) / (r0 * Math.sin(aw - a0) + r1 * Math.sin(a0 + step - aw));
  }
  F.crowdHeadRadius = crowdHeadRadius;

  /** The surface a beard hangs from: the skull's chin ring held down below it (under the chin the loft closes to a pole). */
  function beardSurface(y, a) {
    return crowdHeadRadius(Math.max(y, SKULL_ROWS[0] + 0.002), a);
  }

  /** A white lathe over part of a turn (phi from the face, +z), with smooth normals. */
  function partial(prof, segs, phiStart, phiLength) {
    const g = G.lathe(prof, segs, phiStart, phiLength);
    g.computeVertexNormals();
    return g;
  }

  /**
   * Roll the open side edges of a partial lathe into the head (radius rIn) over `width` radians, for
   * heights y0..y1, so the face opening of a hood hugs the cheeks instead of standing off them.
   */
  function tuck(g, phiStart, phiLength, width, y0, y1, fit) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      if (y < y0 || y > y1) continue;
      const phi = Math.atan2(pos.getX(i), pos.getZ(i));
      const off = (((phi - phiStart) % TAU) + TAU) % TAU;
      const edge = Math.min(off, TAU - off, Math.abs(phiLength - off));
      if (edge >= width) continue;
      const r = Math.hypot(pos.getX(i), pos.getZ(i));
      const rIn = ((skullData() ? crowdHeadRadius(y, phi) : headRAt(y)) + 0.001) / (fit || 1);
      const k = (rIn + (r - rIn) * (edge / width)) / r;
      pos.setX(i, pos.getX(i) * k);
      pos.setZ(i, pos.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  }
  /**
   * How much narrower a hood's brow band is drawn on the skull than on the old round head: the face is flatter
   * (front radius 0.081 against 0.098 at the brow), and the band's rim sits on it.
   */
  function browK() {
    return skullData() ? 0.872 : 1;
  }
  F.CrowdHood = { partial, tuck, browK };
  F.CROWD_HAT_FIT = HAT_FIT;

  /**
   * Short hair: a crown cap whose front rim tucks into the brow, the back and sides of the head
   * (edges tucked in front of the ears), and a fringe.
   */
  function hairPieces() {
    if (F.crowdHairShell) return [F.crowdHairShell("short", crowdHeadRadius)];
    const crown = [
      0.1025, 0.12, 0.1015, 0.13, 0.1, 0.15, 0.085, 0.166, 0.06, 0.18, 0.03, 0.192, 0, 0.198,
    ];
    const back = [0.1025, 0.076, 0.1115, 0.092, 0.111, 0.115, 0.103, 0.125];
    const start = Math.PI / 2; // the side edges sit on head corners (45 degree facets)
    return [
      G.paint(partial(crown, 14), WHITE),
      G.paint(tuck(partial(back, 4, start, Math.PI), start, Math.PI, 0.3, 0, 0.125), WHITE),
      blob([0.075, 0.026, 0.04], [0, 0.17, 0.07], WHITE),
    ];
  }

  /**
   * A tudung: a fitted hood round the head and shoulders (it covers the ears), open at a rounded face
   * whose edges hug the cheeks, with a covered brow and a cloth under the chin.
   */
  function tudung() {
    const hood = [0.13, -0.06, 0.127, 0.06, 0.12, 0.15, 0.1, 0.2, 0.06, 0.226, 0, 0.234];
    const k = browK();
    const brow = [0.0976 * k, 0.148, 0.115 * k, 0.17, 0.08, 0.222, 0, 0.237];
    const chin = [0.13, -0.06, 0.11, 0.0, 0.1, 0.02, skullData() ? 0.0875 : 0.09, 0.04];
    const q = Math.PI / 4; // the face opening runs along head corners (the head has 45 degree facets)
    const keep = G.segScale;
    G.segScale = 1; // exact 22.5 degree steps so the cut edges meet the head's corners
    const parts = [
      G.paint(
        tuck(partial(hood, 12, q, TAU - 2 * q), q, TAU - 2 * q, 0.32, 0.016, 0.1625, HAT_FIT),
        WHITE,
      ),
      G.paint(tuck(partial(brow, 2, -q, 2 * q), -q, 2 * q, 0.24, 0.14, 0.18, HAT_FIT), WHITE),
      G.paint(partial(chin, 2, -q, 2 * q), WHITE),
    ];
    G.segScale = keep;
    return parts;
  }

  /** A small book (a Quran) held at the chest. */
  function book() {
    return G.merge([G.place(box(0.15, 0.03, 0.2, 0.006, WHITE), [0, 0, 0])]);
  }

  /** A baseball cap with a short peak: a snug crown whose rim tucks into the head. */
  function cap() {
    const prof = [0.1005, 0.142, 0.112, 0.16, 0.1, 0.2, 0.06, 0.226, 0, 0.233];
    return [
      G.paint(partial(prof, 14), WHITE),
      G.place(G.paint(new THREE.BoxGeometry(0.15, 0.012, 0.085), WHITE), [0, 0.15, 0.125]),
    ];
  }

  /** A songkok: a flat-topped felt cap just wider than the head (no head showing at its rim). */
  function songkok() {
    const prof = [0, 0.152, 0.1095, 0.152, 0.1105, 0.228, 0.104, 0.237, 0, 0.237];
    return [G.paint(partial(prof, 14), WHITE)];
  }

  /** A white kopiah: a close round cap. */
  function kopiah() {
    const prof = [0.0976, 0.148, 0.1095, 0.156, 0.1095, 0.174, 0.102, 0.198, 0.084, 0.214];
    prof.push(0.045, 0.226, 0, 0.229);
    return [G.paint(partial(prof, 14), WHITE)];
  }

  const HAT_SEG_SCALE = 0.572; // 14 -> 8 segments: the same facets as the 8-sided head

  /** Draw a hat in towards the humanoid head (x and z only; heights stay). */
  function fitHat(g) {
    return g.applyMatrix4(new THREE.Matrix4().makeScale(HAT_FIT, 1, HAT_FIT));
  }

  const HATS = {
    hair: hairPieces,
    bun: () => hairPieces().concat([blob([0.05, 0.048, 0.05], [0, 0.2, -0.08], WHITE)]),
    tudung: tudung,
    tudung_kid: tudung,
    cap: cap,
    songkok: songkok,
    kopiah: kopiah,
  };
  F.CROWD_HATS = Object.keys(HATS);

  /** Upper arm: a rounded shoulder cap down to the elbow; origin = shoulder pivot. */
  function upper() {
    return G.merge(H.upperArm(D, L, false, WHITE));
  }

  /** Forearm: a round elbow tapering to the wrist; origin = elbow. */
  function fore() {
    return G.merge([H.foreArm(D, L, false, WHITE)]);
  }

  /** A mitten hand: origin = wrist. */
  function hand() {
    return G.merge([H.at(H.blob(0.026 * K, 0.034 * K, 0.017 * K, 5, 2, WHITE), [0, -0.027, 0])]);
  }

  /** A carrier bag held at the grip: origin = the hand's grip point, the bag hangs below. */
  function bag() {
    return G.merge([
      G.place(box(0.13, 0.15, 0.06, 0.012), [0, -0.12, 0.02]),
      G.place(box(0.05, 0.05, 0.012, 0.004), [0, -0.02, 0.02]),
    ]);
  }

  /** A broom standing on its bristles: origin = the floor under the bristles, the stick leans up +y. */
  function broom() {
    const stick = new THREE.CylinderGeometry(0.009, 0.009, 0.78, 6, 1);
    return G.merge([
      G.place(G.paint(stick, "#c9a96a"), [0, 0.43, 0]),
      G.place(box(0.17, 0.06, 0.05, 0.01, "#e8c968"), [0, 0.03, 0]),
    ]);
  }

  /** A thin bar from p0 to p1 as a box geometry (for bicycle tubes). */
  function strut(p0, p1, w) {
    const a = new THREE.Vector3(p0[0], p0[1], p0[2]);
    const b = new THREE.Vector3(p1[0], p1[1], p1[2]);
    const g = G.paint(new THREE.BoxGeometry(w, w, a.distanceTo(b)), WHITE);
    const m = new THREE.Matrix4().lookAt(b, a, new THREE.Vector3(0, 1, 0));
    m.setPosition(a.clone().add(b).multiplyScalar(0.5));
    return g.applyMatrix4(m);
  }

  /** A small bicycle frame, saddle and handlebar: origin = the ground at the middle of the wheelbase, faces +z. */
  function bikeFrame() {
    return G.merge([
      strut([0, 0.16, -0.3], [0, 0.17, 0.3], 0.02),
      strut([0, 0.16, -0.3], [0, 0.3, -0.06], 0.02),
      strut([0, 0.3, -0.06], [0, 0.31, 0.2], 0.022),
      strut([0, 0.16, -0.02], [0, 0.31, 0.2], 0.02),
      strut([0, 0.31, 0.2], [0, 0.17, 0.3], 0.02),
      G.place(box(0.07, 0.02, 0.11, 0.006), [0, 0.32, -0.08]),
      G.place(box(0.24, 0.02, 0.02, 0.006), [0, 0.36, 0.2]),
    ]);
  }

  /** A wheel: a dark tyre ring lying in the YZ plane. */
  function bikeWheel() {
    const t = new THREE.TorusGeometry(0.15, 0.022, 6, 14);
    t.rotateY(Math.PI / 2);
    return G.merge([G.paint(t, "#2b2b30")]);
  }

  const RIGID_HATS = ["cap", "songkok", "kopiah", "doppi"];

  /**
   * The close-fitting hats were drawn for the old round head: scale each, per angle, to the hero skull
   * (PLAY-021) the way the cast's are (F.heroFitHead), so the rim sits on the head. Hoods and the ghutra
   * are tucked to the skull where they are built (`tuck`); bundles (wrap, turban) and the hair shell (built
   * on the skull) need nothing.
   */
  function fitHatsToSkull(geo) {
    if (!skullData() || !F.heroFitHead) return;
    RIGID_HATS.forEach((k) => geo["hat_" + k] && F.heroFitHead(geo["hat_" + k], true));
  }

  /** All the crowd's part geometries by name, built once on first use. */
  F.crowdGeometries = function () {
    if (F._crowdGeo) return F._crowdGeo;
    const geo = {
      hips: hips(),
      thigh: thigh(),
      shin: shin(),
      skThigh: skirtThigh(),
      skShin: skirtShin(),
      torso: torso(),
      head: head(),
      upper: upper(),
      fore: fore(),
      hand: hand(),
      bag: bag(),
      broom: broom(),
      book: book(),
      bikeFrame: bikeFrame(),
      bikeWheel: bikeWheel(),
    };
    if (F.crowdBeardGeometry) geo.beard = F.crowdBeardGeometry("short", beardSurface);
    G.segScale = HAT_SEG_SCALE; // low-poly hats: the same fewer segments as the head
    Object.keys(HATS).forEach((k) => (geo["hat_" + k] = G.merge(HATS[k]())));
    G.segScale = 1;
    if (F.crowdExtraGeometries) Object.assign(geo, F.crowdExtraGeometries());
    Object.keys(geo).forEach((k) => /^hat_(?!hair|bun)/.test(k) && fitHat(geo[k]));
    fitHatsToSkull(geo);
    F._crowdGeo = geo;
    return geo;
  };
})((window.KQ = window.KQ || {}));
