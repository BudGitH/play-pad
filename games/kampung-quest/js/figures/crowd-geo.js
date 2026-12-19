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
  const tube = (rings, segs) => H.tube(rings, segs, WHITE);

  /** Pelvis: origin = hip pivot. */
  function hips() {
    const wb = D.torsoWB / 2;
    const dz = D.torsoD / 2;
    const y0 = -D.thigh * 0.28;
    return G.merge([
      tube(
        [
          { y: y0 - 0.004, rx: 0, rz: 0 },
          { y: y0, rx: wb * 0.56, rz: dz * 0.6 },
          { y: 0, rx: wb * 0.92, rz: dz * 0.95 },
          { y: D.hipBlockH, rx: wb * 0.95, rz: dz * 0.96 },
        ],
        TRUNK_SEGS,
      ),
    ]);
  }

  /** The thigh (hip -> knee): a tapered tube ending in a round knee. */
  function thigh() {
    const t = D.thigh;
    return G.merge([
      tube(
        [
          { y: 0.012, rx: 0.047 * K, rz: 0.047 * K },
          { y: -t * 0.6, rx: 0.046 * K, rz: 0.046 * K },
          { y: -t, rx: 0.041 * K, rz: 0.041 * K },
          { y: -t - 0.012, rx: 0, rz: 0 },
        ],
        LIMB_SEGS,
      ),
    ]);
  }

  /** A closed shoe: a dark rounded blob under the ankle. */
  function shoe() {
    const len = D.legD + 0.03;
    const b = H.blob(0.031 * K, 0.024, len / 2 + 0.004, 5, 2, SHOE);
    return H.at(b, [0, -D.shin + 0.03, len / 2 - D.legD / 2]);
  }

  /** The shin (knee -> sole) with a dark shoe. */
  function shin() {
    const yA = -D.shin + D.footH + 0.013;
    return G.merge([
      tube(
        [
          { y: 0.012, rx: 0, rz: 0 },
          { y: 0.004, rx: 0.036 * K, rz: 0.034 * K },
          { y: yA, rx: 0.026 * K, rz: 0.025 * K },
          { y: yA - 0.006, rx: 0, rz: 0 },
        ],
        LIMB_SEGS,
      ),
      shoe(),
    ]);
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
    const rings = F.humanTorsoRings(D);
    return G.merge([
      tube(
        [1, 4, 6, 8, 9].map((i) => rings[i]),
        TRUNK_SEGS,
      ),
    ]);
  }

  /** The crowd head's lathe profile [r, y, ...] and segment count (shared with the head-fit checks). */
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

  /** Head with a neck and two ears; the face is a texture (crowd-face.js). Origin = top of the neck. */
  function head() {
    const R = D.headR;
    const hp = F.crowdHeadProfile();
    const skull = faceUvs(G.paint(G.lathe(hp.pairs, hp.segs), WHITE));
    const list = [skull];
    list.push(
      G.place(
        G.paint(new THREE.CylinderGeometry(0.044, 0.046, D.neckH + 0.034, 5, 1, true), WHITE),
        [0, -D.neckH / 2 - 0.012, 0],
      ),
    );
    [-1, 1].forEach((s) => {
      const x = F.humanHeadRadius(0.085) + 0.0005;
      list.push(H.at(H.blob(0.009, 0.03, 0.022, 5, 2, WHITE), [s * x, 0.085, -0.006]));
    });
    return G.merge(list);
  }

  // Head fit (checked by features/kampung-quest-playability/figures/audit.mjs and
  // tests/kampung-quest-figures.spec.mjs): the crowd head is a 14-sided lathe of radius 0.105 (top 0.19).
  // Full-turn hats use the same 14 segments and seam, so their facets run parallel to the head's; every
  // open rim is tucked just inside the head (r 0.1035) so no edge stands off it and nothing pokes through.

  /** The crowd head's radius at a height (its coarse profile, linear between the rows). */
  function headRAt(y) {
    const p = F.crowdHeadProfile().pairs;
    for (let i = 2; i < p.length; i += 2) {
      if (y <= p[i + 1])
        return p[i - 2] + ((p[i] - p[i - 2]) * (y - p[i - 1])) / (p[i + 1] - p[i - 1]);
    }
    return 0;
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
      const rIn = (headRAt(y) + 0.001) / (fit || 1);
      const k = (rIn + (r - rIn) * (edge / width)) / r;
      pos.setX(i, pos.getX(i) * k);
      pos.setZ(i, pos.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  }
  F.CrowdHood = { partial, tuck };
  F.CROWD_HAT_FIT = HAT_FIT;

  /**
   * Short hair: a crown cap whose front rim tucks into the brow, the back and sides of the head
   * (edges tucked in front of the ears), and a fringe.
   */
  function hairPieces() {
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
    const brow = [0.0976, 0.148, 0.115, 0.17, 0.08, 0.222, 0, 0.237];
    const chin = [0.13, -0.06, 0.11, 0.0, 0.1, 0.02, 0.09, 0.04];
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
    return G.merge([
      tube(
        [
          { y: -D.upperArm, rx: 0.026 * K, rz: 0.026 * K },
          { y: -0.005, rx: 0.032 * K, rz: 0.032 * K },
          { y: 0.03, rx: 0, rz: 0 },
        ],
        LIMB_SEGS,
      ),
    ]);
  }

  /** Forearm: a round elbow tapering to the wrist; origin = elbow. */
  function fore() {
    const f = D.forearm;
    return G.merge([
      tube(
        [
          { y: 0.014, rx: 0, rz: 0 },
          { y: 0.004, rx: 0.026 * K, rz: 0.026 * K },
          { y: -f, rx: 0.02 * K, rz: 0.02 * K },
          { y: -f - 0.004, rx: 0, rz: 0 },
        ],
        LIMB_SEGS,
      ),
    ]);
  }

  /** A mitten hand: origin = wrist. */
  function hand() {
    return G.merge([H.at(H.blob(0.029 * K, 0.037 * K, 0.019 * K, 5, 2, WHITE), [0, -0.028, 0])]);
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
    G.segScale = HAT_SEG_SCALE; // low-poly hats: the same fewer segments as the head
    Object.keys(HATS).forEach((k) => (geo["hat_" + k] = G.merge(HATS[k]())));
    G.segScale = 1;
    if (F.crowdExtraGeometries) Object.assign(geo, F.crowdExtraGeometries());
    Object.keys(geo).forEach((k) => /^hat_(?!hair|bun)/.test(k) && fitHat(geo[k]));
    F._crowdGeo = geo;
    return geo;
  };
})((window.KQ = window.KQ || {}));
