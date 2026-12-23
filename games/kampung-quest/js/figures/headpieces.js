// Kampung Quest — sculpted head pieces (separate, swappable meshes like toy hair / hat pieces):
// cap (with a crescent badge), songkok, kopiah, and the fitted hoods (tudung, the girl hero's hijabs).
// Hair pieces live in headpieces-hair.js and register into the same table. All original sculpts — no
// spikes, no quills.
// Fit rules (checked by features/kampung-quest-playability/figures/audit.mjs and
// tests/kampung-quest-figures.spec.mjs): every piece is measured against the real head lathe
// (F.headProfile: radius 0.105, top 0.19 in head units). Hats sit 2-6 mm off the head with their
// lower rim no more than 3 mm away (no floating brims, no head showing through); hoods frame a
// rounded face opening whose lip tucks into the head; lathes use 48 segments and smoothed seams.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = F.Geo;
  const TAU = Math.PI * 2;
  const pieceCache = {};

  /**
   * A small ellipsoid of size s at position p (turned by r), used for hair tufts, buns and buttons.
   */
  function blob(s, p, r, hex) {
    return G.place(G.paint(new THREE.SphereGeometry(1, 14, 9), hex), p, r, s);
  }
  /** A crescent outline (outer circle minus an offset inner circle) as an extruded, bevelled badge. */
  function crescentBadge(R, hex) {
    const r = R * 0.84;
    const dx = R * 0.42;
    const ix = (R * R - r * r + dx * dx) / (2 * dx);
    const iy = Math.sqrt(R * R - ix * ix);
    const a = Math.atan2(iy, ix);
    const b = Math.atan2(iy, ix - dx);
    const s = new THREE.Shape();
    s.absarc(0, 0, R, a, TAU - a, false);
    s.absarc(dx, 0, r, TAU - b, b, true);
    const opts = {
      depth: 0.004,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.0015,
      bevelSegments: 1,
      curveSegments: 8,
    };
    return G.paint(G.smoothNormals(new THREE.ExtrudeGeometry(s, opts)), hex);
  }

  /** A lathe with smooth normals across its back seam (no crease line down the back of a hood or cap). */
  function smoothLathe(pairs, segs, phiStart, phiLength) {
    const g = G.lathe(pairs, segs, phiStart, phiLength);
    g.computeVertexNormals();
    return G.smoothNormals(g);
  }

  /** A closed ring (a band round a hat) between radii r0..r1 and heights y0..y1. */
  function ring(r0, r1, y0, y1, hex) {
    const g = G.lathe([r0, y0, r1, y0, r1, y1, r0, y1, r0, y0], 48);
    g.computeVertexNormals();
    return G.paint(g, hex);
  }

  /**
   * A dome profile [r, y ...] from (r, y0) curving up to the crown at y0 + h (a quarter ellipse),
   * appended to `out`.
   */
  function domeProfile(out, r, y0, h, steps) {
    for (let i = 1; i <= steps; i += 1) {
      const a = (i / steps) * (Math.PI / 2);
      out.push(i === steps ? 0 : r * Math.cos(a), y0 + h * Math.sin(a));
    }
    return out;
  }

  /**
   * Baseball-style cap: one shell (snug lower rim, round crown), a band, the peak, a button and a
   * small crescent badge on the front, plus short hair at the nape.
   */
  function cap(hd) {
    const shell = domeProfile([0.1075, 0.142, 0.1105, 0.166], 0.1105, 0.166, 0.068, 10);
    const list = [G.paint(smoothLathe(shell, 48), hd.colour)];
    list.push(ring(0.1092, 0.1125, 0.143, 0.165, hd.band || hd.colour));
    const front = [];
    const peak = new THREE.CylinderGeometry(0.09, 0.09, 0.011, 24, 1, false, -Math.PI / 2, Math.PI);
    front.push(
      G.place(G.paint(peak, hd.peak || hd.colour), [0, 0.15, 0.058], [0.13, 0, 0], [1, 1, 1.36]),
    );
    if (hd.badge)
      front.push(G.place(crescentBadge(0.021, hd.badge), [0.0, 0.19, 0.0995], [-0.6, 0, 0]));
    // worn peak-back (hd.reversed, for the prayer postures): the peak and badge turn, the hair stays
    if (hd.reversed) front.forEach((g) => G.place(g, null, [0, Math.PI, 0]));
    list.push(...front, blob([0.014, 0.008, 0.014], [0, 0.233, 0], null, hd.colour));
    if (hd.hair) list.push(F.napeHair(hd.hair, 0.146));
    return list;
  }

  /** The songkok: a lathed flat-topped cap (slightly oval), with short hair at the nape. */
  function songkok(hd) {
    const prof = [0, 0.146, 0.111, 0.146, 0.1125, 0.2, 0.11, 0.214, 0.099, 0.221, 0, 0.221];
    const list = [G.place(G.paint(smoothLathe(prof, 48), hd.colour), null, null, [1, 1, 0.965])];
    if (hd.hair) list.push(F.napeHair(hd.hair, 0.15));
    return list;
  }

  /** The kopiah: a lathed cap with three thin trim rings in the accent colour. */
  function kopiah(hd) {
    const prof = [0, 0.146, 0.1095, 0.146, 0.1105, 0.198, 0.104, 0.214, 0.09, 0.222, 0, 0.222];
    const list = [G.paint(smoothLathe(prof, 48), hd.colour)];
    [0.163, 0.183, 0.201].forEach(function (y) {
      const ring = new THREE.TorusGeometry(
        y > 0.2 ? 0.1085 : 0.1105,
        0.0022,
        3,
        Math.round(48 * G.segScale),
      );
      list.push(G.place(G.paint(ring, hd.accent || hd.colour), [0, y, 0], [Math.PI / 2, 0, 0]));
    });
    return list;
  }

  /** Re-sample a [r, y, r, y ...] profile so no step is longer than `step` (smooth carving needs it). */
  function densify(pairs, step) {
    const out = [pairs[0], pairs[1]];
    for (let i = 2; i < pairs.length; i += 2) {
      const dr = pairs[i] - pairs[i - 2];
      const dy = pairs[i + 1] - pairs[i - 1];
      const n = Math.max(1, Math.ceil(Math.hypot(dr, dy) / step));
      for (let k = 1; k <= n; k++)
        out.push(pairs[i - 2] + (dr * k) / n, pairs[i - 1] + (dy * k) / n);
    }
    return out;
  }

  /**
   * Sculpt a face opening into a hood: vertices inside a front oval (half-angle `ang`, y0..y1) are pulled
   * in towards radius rIn, with a smooth roll so the edge reads as a thick, rounded moulded lip.
   */
  function carve(g, ang, y0, y1, rIn) {
    const pos = g.attributes.position;
    const cy = (y0 + y1) / 2;
    const hy = (y1 - y0) / 2;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const th = Math.atan2(x, z) / ang;
      const ey = (pos.getY(i) - cy) / hy;
      const t = Math.max(0, Math.min(1, (1.12 - (th * th + ey * ey)) / 0.42));
      const r = Math.hypot(x, z);
      if (t <= 0 || r < 1e-5) continue;
      const k = t * t * (3 - 2 * t);
      const ri = typeof rIn === "function" ? rIn(pos.getY(i)) : rIn;
      const f = (r + (ri - r) * k) / r;
      pos.setX(i, x * f);
      pos.setZ(i, z * f);
    }
    return g;
  }

  /**
   * The hoods: [hem, fall] of each one's shoulder drape (how low it reaches, how far it slopes
   * forward-down over the chest). The drape is its own mesh on the torso (F.headDrapeGeometry,
   * placed by build.js), so it stays on the shoulders when the head turns or nods, and only the
   * hood itself moves with the head: no gap at the neck, no drape swinging through the shoulders.
   */
  const DRAPES = {
    tudung: [-0.095, 0.5],
    tudung_kid: [-0.072, 0.3],
    hijab: [-0.085, 0.42],
    hijab_sport: [-0.06, 0.25],
    hijab_flower: [-0.085, 0.42],
    hijab_print: [-0.085, 0.42],
    hijab_bawal: [-0.115, 0.5],
    hijab_instant: [-0.062, 0.22],
    hijab_shawl: [-0.13, 0.55],
  };

  /** Tudung: one sculpted hood (crown, face frame, under-chin) over a shoulder drape. */
  function tudung(hd) {
    return hood(hd);
  }

  /**
   * The fitted hood's profile: snug over the head (8-11 mm off it, the cloth's thickness), closed
   * under the chin, its lower edge tucked inside the drape.
   */
  const HOOD_PROFILE = [
    0.116, -0.03, 0.119, -0.015, 0.114, 0.01, 0.1135, 0.06, 0.1135, 0.15, 0.111, 0.172, 0.103,
    0.188, 0.086, 0.2, 0.05, 0.208, 0, 0.211,
  ];

  /** A humanoid's hood: a smooth dome that follows the skull (a centimetre of cloth off it) down to the neck. */
  const HOOD_PROFILE_HUMAN = [
    0.118, -0.03, 0.121, -0.016, 0.115, 0.012, 0.112, 0.06, 0.118, 0.1, 0.113, 0.13, 0.105, 0.15,
    0.09, 0.17, 0.068, 0.185, 0.04, 0.197, 0, 0.206,
  ];

  /** Squash the part of a hood or drape below the jaw front to back (the toy's shoulders are flat). */
  function squashLow(g, fall, hem) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y >= 0) continue;
      const z = pos.getZ(i) * 0.82;
      pos.setXYZ(i, pos.getX(i), y - Math.max(0, z) * fall * (y / hem), z);
    }
    g.computeVertexNormals();
    return G.smoothNormals(g);
  }

  /**
   * Turn a round bell into a cape that rests on the shoulders: below the chin it is squeezed front to
   * back to the thin toy torso, a little wider than the neck at the shoulders, with the front falling
   * over the chest.
   */
  function shoulderCape(g, fall, hem) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y >= 0) continue;
      const k = Math.min(1, -y / 0.05);
      const z = pos.getZ(i) * (1 - 0.3 * k);
      const drop = Math.max(0, z) * fall * (y / hem) * 0.6;
      pos.setXYZ(i, pos.getX(i) * (1 - 0.08 * k), y - drop, z);
    }
    g.computeVertexNormals();
    return G.smoothNormals(g);
  }

  /**
   * Cloth folds for a humanoid's hood or cape (displaced along the normal, darker in the valleys, deeper
   * towards the shoulders), so the scarf reads as draped fabric and not as a smooth dome.
   * `low` is the height above which the cloth is smooth (the crown of the hood).
   */
  function humanFolds(g, amp, low) {
    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    const col = g.attributes.color;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const a = Math.atan2(x, z);
      const f = 0.6 * Math.sin(a * 7 + y * 16) + 0.4 * Math.sin(a * 12 - y * 11 + 1.3);
      const env = Math.min(1, Math.max(0.25, (low - y) * 6 + 0.25));
      const d = amp * f * env;
      pos.setXYZ(i, x + nrm.getX(i) * d, y + nrm.getY(i) * d, z + nrm.getZ(i) * d);
      if (col) {
        const k = 0.78 + 0.22 * (f * 0.5 + 0.5) * (0.6 + 0.4 * env);
        col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
      }
    }
    g.computeVertexNormals();
    return G.smoothNormals(g);
  }

  /** The hood itself (moves with the head); its drape is F.headDrapeGeometry. */
  function hood(hd) {
    const g = G.lathe(
      densify(hd.human ? HOOD_PROFILE_HUMAN : HOOD_PROFILE, hd.human ? 0.02 : 0.012),
      hd.human ? 64 : 56,
    );
    // a rounded face opening that frames the printed face (the humanoid face reaches lower: chin and mouth)
    if (hd.human) carve(g, 0.95, -0.02, 0.172, (y) => F.humanHeadRadius(Math.max(0, y)) - 0.014);
    else carve(g, 1.02, -0.004, 0.176, 0.086);
    const painted = G.paint(squashLow(g, 0, -1), hd.colour);
    const list = [hd.human ? humanFolds(painted, 0.0055, 0.1) : painted];
    if (hd.accent) list.push(blob([0.011, 0.011, 0.006], [0, -0.002, 0.113], null, hd.accent));
    if (hd.under) list.push(underScarf(hd.under, hd.human));
    return list;
  }

  /** The thin under-scarf line across the brow, inside the face opening. */
  function underScarf(hex, human) {
    // the humanoid head tapers above the brow: the line follows its surface
    const y = human ? 0.15 : 0.166;
    const r = human ? F.humanHeadRadius(y) + 0.0035 : 0.1052;
    const t = new THREE.TorusGeometry(r, 0.0045, 6, 40, 1.7);
    return G.place(G.paint(t, hex), [0, y, 0], [Math.PI / 2, 0, Math.PI / 2 - 0.85]);
  }

  /** The girl hero's plain hijab: a snug hood to the shoulders with a little pin at the chin. */
  function hijab(hd) {
    return hood(hd);
  }

  /** A sporty hijab: shorter and snug, with a band hugging the crown in the second colour. */
  function hijabSport(hd) {
    const list = hood({ type: "hijab", colour: hd.colour });
    const band = new THREE.TorusGeometry(0.1158, 0.0055, 6, 56);
    list.push(G.place(G.paint(band, hd.accent || hd.colour), [0, 0.152, -0.006], [1.48, 0, 0]));
    return list;
  }

  /** A five-petal flower of little blobs on the hood surface at angle `a` from the face, height y. */
  function flower(a, y, r, petal, centre) {
    const R = 0.1145;
    const p = [Math.sin(a) * R, y, Math.cos(a) * R];
    const list = [];
    for (let i = 0; i < 5; i += 1) {
      const b = (i / 5) * TAU;
      const q = [
        p[0] + Math.cos(b) * r * Math.cos(a),
        y + Math.sin(b) * r,
        p[2] - Math.cos(b) * r * Math.sin(a),
      ];
      list.push(blob([r * 0.8, r * 0.8, r * 0.45], q, [0, a, 0], petal));
    }
    list.push(blob([r * 0.55, r * 0.55, r * 0.5], p, [0, a, 0], centre));
    return list;
  }

  /** A flower hijab: the plain one with a cluster of little flowers on the side of the hood. */
  function hijabFlower(hd) {
    const list = hood({ type: "hijab", colour: hd.colour });
    const petal = hd.accent || "#ffffff";
    const centre = "#f2c230";
    return list.concat(
      flower(1.12, 0.15, 0.014, petal, centre),
      flower(1.32, 0.112, 0.01, petal, centre),
      flower(0.98, 0.186, 0.009, petal, centre),
    );
  }

  /** The kufi: a soft knitted cap hugging the head, with a patterned band and a ring of little knit dots. */
  function kufi(hd) {
    const prof = [0, 0.146, 0.1095, 0.146, 0.1105, 0.18, 0.106, 0.203, 0.09, 0.217, 0, 0.222];
    const list = [G.paint(smoothLathe(prof, 48), hd.colour)];
    list.push(ring(0.1092, 0.1125, 0.146, 0.17, hd.accent || hd.colour));
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      list.push(
        blob(
          [0.007, 0.007, 0.005],
          [Math.sin(a) * 0.104, 0.19, Math.cos(a) * 0.104],
          [0, a, 0],
          hd.accent || hd.colour,
        ),
      );
    }
    if (hd.hair) list.push(F.napeHair(hd.hair, 0.15));
    return list;
  }

  /** A straw sun hat: a round crown, a band in the outfit colour and a soft wide brim tipped down a touch. */
  function sunhat(hd) {
    const crown = [0.1075, 0.142, 0.111, 0.19, 0.103, 0.218, 0.07, 0.234, 0, 0.238];
    const list = [G.paint(smoothLathe(crown, 48), hd.colour)];
    const brim = [
      0.105, 0.152, 0.15, 0.148, 0.19, 0.134, 0.192, 0.13, 0.15, 0.141, 0.105, 0.144, 0.105, 0.152,
    ];
    list.push(G.paint(smoothLathe(brim, 48), hd.colour));
    list.push(ring(0.1095, 0.1135, 0.15, 0.172, hd.accent || "#d8403a"));
    if (hd.hair) list.push(F.napeHair(hd.hair, 0.146));
    return list;
  }

  /** A beanie: a round knitted hat with a turned-up band and a bobble. */
  function beanie(hd) {
    const prof = [0, 0.146, 0.1095, 0.146, 0.1115, 0.17, 0.11, 0.188, 0.1035, 0.205, 0.091, 0.219];
    prof.push(0.07, 0.23, 0.042, 0.236, 0, 0.238);
    const list = [G.paint(smoothLathe(prof, 48), hd.colour)];
    list.push(ring(0.1095, 0.1165, 0.144, 0.174, hd.accent || hd.colour));
    list.push(blob([0.02, 0.02, 0.02], [0, 0.246, 0], null, hd.accent || hd.colour));
    if (hd.hair) list.push(F.napeHair(hd.hair, 0.15));
    return list;
  }

  /** A bucket hat: a cloth crown with a flat top and a short brim that slopes down. */
  function bucket(hd) {
    const crown = [0.1075, 0.142, 0.111, 0.186, 0.102, 0.222, 0.09, 0.23, 0, 0.233];
    const brim = [
      0.105, 0.152, 0.132, 0.144, 0.152, 0.128, 0.153, 0.124, 0.13, 0.137, 0.105, 0.144, 0.105,
      0.152,
    ];
    const list = [crown, brim].map((prof) => G.paint(smoothLathe(prof, 48), hd.colour));
    list.push(ring(0.1095, 0.1125, 0.15, 0.158, hd.accent || hd.colour));
    if (hd.hair) list.push(F.napeHair(hd.hair, 0.146));
    return list;
  }

  /** A printed hijab: the plain one with flowers all over the hood. */
  function hijabPrint(hd) {
    const list = hood({ type: "hijab", colour: hd.colour });
    const spots = [
      [1.12, 0.13],
      [1.05, 0.19],
      [-1.1, 0.13],
      [-1.0, 0.19],
      [0.35, 0.205],
      [-0.35, 0.205],
    ];
    return list.concat(
      ...spots.map(([a, y]) => flower(a, y, 0.009, hd.accent || "#ffffff", "#f2c230")),
    );
  }

  /** Bawal: a square scarf folded over, a longer drape and a brooch pin at the chin. */
  function hijabBawal(hd) {
    const list = hood({ type: "hijab", colour: hd.colour, human: hd.human });
    list.push(blob([0.013, 0.013, 0.008], [0.05, -0.004, 0.112], null, hd.accent || "#e2b13c"));
    return list;
  }

  /** Instant hijab: a smooth slip-on with an inner band across the brow and a short drape. */
  function hijabInstant(hd) {
    const list = hood({ type: "hijab", colour: hd.colour, human: hd.human });
    list.push(underScarf(hd.accent || "#ffffff", hd.human));
    return list;
  }

  /** Shawl drape: the plain hood with one long end draped over the shoulder. */
  function hijabShawl(hd) {
    const list = hood({ type: "hijab", colour: hd.colour, human: hd.human });
    list.push(blob([0.04, 0.055, 0.03], [-0.1, -0.03, 0.03], [0, 0, -0.3], hd.colour));
    list.push(blob([0.036, 0.06, 0.028], [-0.112, -0.1, 0.03], [0, 0, -0.1], hd.colour));
    if (hd.accent) list.push(blob([0.012, 0.012, 0.008], [0.05, -0.004, 0.112], null, hd.accent));
    return list;
  }

  const PIECES = {
    cap: cap,
    songkok: songkok,
    kopiah: kopiah,
    tudung: tudung,
    tudung_kid: tudung,
    hijab: hijab,
    hijab_sport: hijabSport,
    hijab_flower: hijabFlower,
    hijab_bawal: hijabBawal,
    hijab_instant: hijabInstant,
    hijab_shawl: hijabShawl,
    kufi: kufi,
    sunhat: sunhat,
    beanie: beanie,
    bucket: bucket,
    hijab_print: hijabPrint,
  };
  F.HEAD_PIECE_FN = PIECES; // headpieces-hair.js adds the hair pieces
  F.HeadKit = { blob, densify, carve, smoothLathe };

  const drapeCache = {};
  /**
   * The shoulder drape of a hood (tudung, hijab), or null for every other piece. Head units with the
   * head's origin (the top of the neck): build.js puts it on the torso at the neck, scaled like the
   * head. Its top edge tucks inside the hood.
   */
  F.headDrapeGeometry = function (hd) {
    const d = hd && DRAPES[hd.type];
    if (!d) return null;
    const key = hd.type + "|" + hd.colour + (hd.human ? "|h" : "");
    if (drapeCache[key]) return drapeCache[key];
    const hem = d[0];
    if (hd.human) {
      const cape = G.paint(softCape(hd.type === "tudung_kid" ? 0.78 : 1), hd.colour);
      drapeCache[key] = G.merge([humanFolds(cape, 0.009, 0)]);
      return drapeCache[key];
    }
    const prof = [
      0.116,
      hem,
      0.128,
      hem + 0.01,
      0.126,
      hem * 0.62,
      0.12,
      hem * 0.3,
      0.113,
      -0.012,
      0.114,
      0.004,
    ];
    G.segScale = 1;
    const g = shoulderCape(G.lathe(densify(prof, 0.012), 56), d[1], hem);
    drapeCache[key] = G.merge([G.paint(g, hd.colour)]);
    return drapeCache[key];
  };

  /**
   * A humanoid's hood cape: a soft oval loft that rests on the shoulders (wider than it is deep, like
   * the body under it), covers the shoulders and falls to the middle of the chest in front, shorter
   * behind. Head units, origin = the top of the neck; `k` scales it for a child.
   */
  function softCape(k) {
    const rows = [
      [-0.155, 0.112, 0.1, 0.045],
      [-0.115, 0.145, 0.108, 0.03],
      [-0.07, 0.165, 0.112, 0.012],
      [-0.035, 0.152, 0.104, 0.004],
      [-0.008, 0.108, 0.092, 0],
      [0.012, 0.085, 0.085, 0],
    ];
    const rings = rows.map((r) => ({ y: r[0] * k, rx: r[1] * k, rz: r[2] * k, z: r[3] * k }));
    const g = F.HShape.tube(rings, 30, "#ffffff", null, true);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      const z = pos.getZ(i) / k;
      const side = Math.abs(pos.getX(i)) / k;
      if (y >= -0.02 * k) continue;
      // the hem rises over the shoulders at the sides and is shorter behind than in front
      const lift = 0.5 * side * side * 6 + (z < 0 ? -z * 0.6 : 0);
      pos.setY(i, Math.min(-0.02 * k, y + lift * k * (-y / (0.155 * k))));
    }
    g.computeVertexNormals();
    return g;
  }

  /** The humanoid head is a little narrower than the toy head the hats were drawn for. */
  const HUMAN_FIT = 0.915;

  /**
   * Finish a humanoid neighbour's head piece: hats drawn for the toy head are drawn in a touch
   * (hair and hoods are already cut for the humanoid head), and every uv goes to the white strip.
   */
  function fitHuman(g, hd) {
    if (!/^(human_|tudung|hijab)/.test(hd.type))
      g.applyMatrix4(new THREE.Matrix4().makeScale(HUMAN_FIT, 1, HUMAN_FIT));
    whiteUv(g);
  }

  /**
   * Point every uv of a humanoid neighbour's hat at the white strip of the human atlas, so the hat is
   * drawn with the body's own material (one material, one draw call per merged figure).
   */
  function whiteUv(g) {
    const b = F.HShape.uvBox("hwhite");
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5, (b.v0 + b.v1) / 2);
  }

  /** The short hair at the nape of a hat, grown on the hero skull. */
  function skullNape(hd) {
    const top = F.Hats.brimmed(hd.type) ? 0.146 : 0.15;
    const strip = F.heroFitHead(
      F.napeHair(hd.hair, top, top - (hd.long ? 0.08 : 0.024)),
      false,
      undefined,
      hd.nape,
    ); // a fringe under the rim, not a panel
    if (hd.human) whiteUv(strip);
    return strip;
  }

  /** Facial hair that grows on the hero skull (hero-body.js) and not on the toy egg: its surface is the skull's. */
  function withSkull(facial) {
    return Object.assign({}, facial, { radius: F.heroHeadRadius });
  }

  /** Geometry for a head-piece spec { type, colour, ... } (cached by its content). Origin = head origin. */
  F.headPieceGeometry = function (hd) {
    const key = JSON.stringify(hd);
    if (pieceCache[key]) return pieceCache[key];
    if (F.Hats.isHelmet(hd.type)) {
      pieceCache[key] = F.helmetPiece(hd);
      if (hd.human) whiteUv(pieceCache[key]);
      return pieceCache[key];
    }
    const make = PIECES[hd.type] || PIECES.hair_short;
    const real = Boolean(hd.hero && F.heroFitHead);
    // on the hero's skull the nape hair of a hat is fitted on its own (soft), after the hat: the hat's fitting
    // (scaled in for the humanoid head, or rigid) would sink the thin strip into the scalp (PLAY-022)
    const bare = real && hd.hair && hd.nape ? Object.assign({}, hd, { hair: undefined }) : hd;
    G.segScale = hd.human ? 0.5 : 1; // a humanoid neighbour's hat is built with fewer segments
    pieceCache[key] = G.merge(make(bare));
    G.segScale = 1;
    if (hd.human) fitHuman(pieceCache[key], hd);
    if (real)
      F.heroFitHead(pieceCache[key], hd.type !== "cap" && F.Hats.is(hd.type), undefined, hd.nape); // the hero's own head is not the toy egg (hero-body.js)
    if (real && hd.hair && hd.nape) pieceCache[key] = G.merge([pieceCache[key], skullNape(hd)]);
    if (hd.human && hd.facial && F.humanFacialHair)
      pieceCache[key] = G.merge([
        pieceCache[key],
        F.humanFacialHair(hd.hero && F.heroHeadRadius ? withSkull(hd.facial) : hd.facial),
      ]);
    return pieceCache[key];
  };
})((window.KQ = window.KQ || {}));
