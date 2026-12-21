// Kampung Quest — humanoid hair: short real hair that follows the humanoid head (head units, origin =
// chin / top of the neck, like every head piece). Strand-ridged shells with painted roots and sheen. Registered into the head-piece table, so
// F.setHeadPiece(rig, { type: "human_crop", colour }) works like any toy head piece:
//   human_crop (short crop with a fringe tuft), human_buzz (close buzz with a tiny fringe),
//   human_bald (nothing, for the tahallul shave).
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = F.Geo;
  const H = F.HShape;
  const TAU = Math.PI * 2;
  const TOP = 0.19;
  const SKIN = "#e0a982";
  /** Hairline height by angle from the front (symmetric): forehead, temple, sideburn, above the ear, nape. */
  const HAIRLINE = [
    [0, 0.146],
    [0.5, 0.144],
    [0.95, 0.136],
    [1.18, 0.126],
    [1.27, 0.098],
    [1.36, 0.09],
    [1.45, 0.118],
    [1.62, 0.128],
    [1.8, 0.11],
    [2.2, 0.078],
    [2.7, 0.056],
    [Math.PI, 0.05],
  ];

  /** Detail of a cut: neighbours (hd.human) get half the columns. */
  function kOf(hd) {
    if (hd.nape) return 0.6; // a neighbour on the hero skull: more rows down the steep nape, so no chord cuts into the scalp
    return hd.human ? 0.5 : 1;
  }

  /** Smooth step 0..1 between e0 and e1. */
  function sstep(e0, e1, x) {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  /** The base hairline height at an angle (linear between the key points). */
  function baseLine(a) {
    const x = Math.abs(a);
    for (let i = 1; i < HAIRLINE.length; i += 1) {
      const p = HAIRLINE[i - 1];
      const q = HAIRLINE[i];
      if (x <= q[0]) return p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]);
    }
    return HAIRLINE[HAIRLINE.length - 1][1];
  }

  /**
   * The hairline of a cut: `front` lowers the forehead edge (a fringe), `jag` is the depth of the
   * little irregular locks along it, `part` an angle where a side part sweeps the front lower on one side.
   */
  function hairline(a, o) {
    let y = baseLine(a);
    const w = 1 - sstep(0.9, 1.25, Math.abs(a)); // the fringe zone: the front of the head only
    y -= (o.front || 0) * w + (o.drop || 0) * sstep(1.2, 1.9, Math.abs(a)); // drop: a lower side / nape edge

    const lock = 0.5 + 0.5 * Math.sin(a * 11 + 1.1) * Math.sin(a * 5.3 + 0.4);
    y -= (o.jag || 0) * w * lock * lock;
    if (o.part !== undefined) y -= (o.sweep || 0.012) * sstep(o.part - 0.1, o.part - 0.7, a) * w;
    return o.floor === undefined ? y : Math.max(y, o.floor); // a long cut stops above the neck, never below the jaw
  }

  /** Strand ridges: -1..1, running from the hairline to the crown with a gentle wobble (periodic in a). */
  function ridge(a, t, k) {
    const n = Math.round(10 * k);
    const m = Math.round(17 * k);
    return (
      0.6 * Math.sin(n * a + 1.3 * Math.sin(2 * a + t * 3) + t * 2.5) +
      0.4 * Math.sin(m * a + 2.1 * Math.sin(3 * a - t * 2) + t * 4)
    );
  }

  /** Triangles of a closed-round grid (cols wrap, rows bottom to top). */
  function ringIndex(cols, rows) {
    const idx = [];
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const a = j * cols + i;
        const b = j * cols + ((i + 1) % cols);
        idx.push(a, b, b + cols, a, b + cols, a + cols);
      }
    }
    return idx;
  }

  /** Linear colour of a hair vertex: the strand tone, the sheen band, the scalp showing at the rim. */
  function tone(hex, skin, r, sheen, fade) {
    const c = F.lin(hex);
    const s = F.lin(skin);
    const k = 0.62 + 0.62 * (r * 0.5 + 0.5);
    const lift = sheen * 0.9;
    const rr = c.r * k + lift * (0.04 + c.r * 1.4);
    const gg = c.g * k + lift * (0.034 + c.g * 1.3);
    const bb = c.b * k + lift * (0.03 + c.b * 1.2);
    const f = fade * 0.3;
    return [rr + (s.r * 0.55 - rr) * f, gg + (s.g * 0.45 - gg) * f, bb + (s.b * 0.4 - bb) * f];
  }

  /** The crowd's grey-scale shading (it is tinted by the instance colour): strand ridges, a soft root. */
  function mono(r, sheen, fade) {
    const f = Math.min(1, (0.66 + 0.3 * (r * 0.5 + 0.5)) * (1 - fade * 0.18) + sheen * 0.1);
    return [f, f, f];
  }

  /**
   * A hair shell: follows the skull from the hairline to the crown (2 to 7 mm off it, thinner at the
   * sides and the nape), displaced by strand ridges so it reads as clumps, with a darker root and a
   * soft sheen band painted in vertex colours. `o`: colour, skin, thick, amp, front, jag, part, sweep,
   * vol (extra height at the front of the crown), fade, sheen, k (detail 0.5..1).
   */
  function shell(o) {
    const k = o.k || 1;
    const cols = o.radius ? 32 : Math.round(96 * k); // the faceted crowd head: columns on its 8 corners
    const rows = o.radius ? 8 : k < 0.55 ? 7 : 10;
    const pos = [];
    const col = [];
    for (let j = 0; j <= rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const a = -Math.PI + (TAU * i) / cols;
        const v = shellVertex(o, a, j / rows, j === rows, k);
        pos.push(v.p[0], v.p[1], v.p[2]);
        col.push(v.c[0], v.c[1], v.c[2]);
      }
    }
    return finish(pos, col, ringIndex(cols, rows), cols, rows);
  }

  /** How far a point of the shell stands off the skull: the thickness, the strand ridges, the part groove. */
  function standOff(o, a, t, yy, rv) {
    const taper = 0.5 + 0.5 * sstep(0.08, 0.15, yy);
    let off = (o.radius ? 0.002 : 0.0012) + (o.thick || 0.006) * taper * sstep(0, 0.4, t);
    off += (o.amp || 0.002) * 1.6 * rv * Math.sin(Math.PI * Math.min(1, t * 1.05)) * taper;
    if (o.vol) off += o.vol * sstep(-0.9, 0.2, Math.cos(a)) * Math.sin(Math.PI * t) * t;
    if (o.flare)
      off += o.flare * Math.pow(1 - t, 2) * sstep(0.02, 0.3, t) * sstep(0.8, 1.6, Math.abs(a)); // a bob swings out below its rim, which stays on the head
    if (o.part === undefined) return off;
    const d = Math.abs(a - o.part);
    const g = Math.exp(-(d * d) / 0.004) * sstep(0.05, 0.25, t);
    off -= g * 0.0035;
    return g > 0.3 ? Math.max(off, 0.0009) : off;
  }

  /** One vertex of a shell at angle a and height fraction t: its position and its linear colour. */
  function shellVertex(o, a, t, crown, k) {
    const y0 = hairline(a, o);
    const y = crown ? TOP : y0 + (TOP - y0) * Math.sin(t * 1.5);
    const yy = Math.min(y, TOP);
    const rv = ridge(a, t, k);
    const off = standOff(o, a, t, yy, rv);
    const r = crown ? 0 : (o.radius ? o.radius(yy, a) : F.humanHeadRadius(yy)) + off;
    const p = [r * Math.sin(a), y + (crown ? off : 0), r * Math.cos(a)];
    const fz = (o.fade || 0.14) * (1 + 0.9 * sstep(0.9, 1.5, Math.abs(a)));
    const sheen = Math.exp(-Math.pow((t - 0.66) / 0.2, 2)) * (0.45 + 0.55 * Math.cos(a - 0.5));
    const part =
      o.part === undefined ? 0 : Math.exp(-Math.pow((a - o.part) / 0.05, 2)) * sstep(0.05, 0.3, t);
    const fade = Math.max(1 - sstep(0, fz, t), part * 0.9);
    const sh = (o.sheen === undefined ? 1 : o.sheen) * sheen;
    return {
      p: p,
      c: o.mono ? mono(rv, sheen, fade) : tone(o.colour, o.skin || SKIN, rv, sh, fade),
    };
  }

  /** The crowd's hair: a coarse white shell of a cut (`short`, `crop`, `side`), shaded in grey. */
  F.crowdHairShell = function (kind, radius) {
    const o = {
      radius: radius,
      colour: "#ffffff",
      mono: true,
      k: 0.3,
      thick: 0.0078,
      amp: 0.0016,
      front: 0.008,
      jag: 0.01,
      vol: 0.0025,
      fade: 0.12,
      drop: 0.02,
    };
    if (kind === "bun") Object.assign(o, { front: -0.004, jag: 0.003, vol: 0 });
    const g = shell(o);
    const col = g.attributes.color;
    const keep = Float32Array.from(col.array);
    F.Geo.paint(g, "#ffffff"); // the crowd's uvs (its own white strip) and attributes
    g.attributes.color.array.set(keep);
    return g;
  };

  /** Build the geometry of a shell: smooth normals (the crown pole up), white-strip uvs, vertex colours. */
  function finish(pos, col, index, cols, rows) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2),
    );
    g.setIndex(index);
    g.computeVertexNormals();
    const nrm = g.attributes.normal;
    for (let i = 0; i < cols; i += 1) nrm.setXYZ(rows * cols + i, 0, 1, 0);
    H.paint(g, "#ffffff");
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  }

  /** Re-colour a painted blob with strand stripes round its own axis (a bun, a curl, a tuft). */
  function strands(g, hex, k) {
    const c = F.lin(hex);
    const pos = g.attributes.position;
    const col = g.attributes.color;
    for (let i = 0; i < pos.count; i += 1) {
      const r = Math.sin(Math.atan2(pos.getX(i), pos.getZ(i)) * (k || 7) + pos.getY(i) * 70);
      const up = Math.max(0, pos.getY(i)) * 14;
      const f = 0.62 + 0.5 * (r * 0.5 + 0.5) + up * 0.5;
      col.setXYZ(
        i,
        c.r * f + 0.008 * (1 + up),
        c.g * f + 0.006 * (1 + up),
        c.b * f + 0.005 * (1 + up),
      );
    }
    return g;
  }

  /** A strand-shaded blob at a position, turned by r. */
  function lock(hex, s, p, r, segs) {
    const b = H.blob(s[0], s[1], s[2], segs || 10, 6, hex);
    return H.at(strands(b, hex), p, r);
  }

  /** Short crop (Dani): a close natural crop, a short irregular fringe, tapered sides and nape. */
  function crop(hd) {
    return [
      shell({
        colour: hd.colour || "#1c1410",
        skin: hd.skin,
        k: kOf(hd),
        thick: 0.0055,
        amp: 0.002,
        front: 0.006,
        jag: 0.012,
        vol: 0.0015,
        fade: 0.13,
      }),
    ];
  }

  /** Close buzz: a thin cap, skin showing through at the sides. */
  function buzz(hd) {
    return [
      shell({
        colour: hd.colour || "#241c18",
        skin: hd.skin,
        k: kOf(hd),
        thick: 0.0025,
        amp: 0.0007,
        fade: 0.5,
        sheen: 0.5,
      }),
    ];
  }

  /** Neat short hair (the grown-ups'): a soft side-swept fringe over the forehead. */
  function short(hd) {
    return [
      shell({
        colour: hd.colour || "#1c1511",
        skin: hd.skin,
        k: kOf(hd),
        thick: 0.0065,
        amp: 0.0022,
        front: 0.01,
        jag: 0.012,
        part: 0.45,
        sweep: 0.012,
        vol: 0.003,
      }),
    ];
  }

  /** Side part (Iqbal): a swept fringe over one brow and a parting line. */
  function side(hd) {
    return [
      shell({
        colour: hd.colour || "#1c1410",
        skin: hd.skin,
        k: kOf(hd),
        thick: 0.0075,
        amp: 0.0022,
        front: 0.004,
        jag: 0.008,
        part: 0.4,
        sweep: 0.016,
        vol: 0.004,
        fade: 0.12,
      }),
    ];
  }

  /** A bun: hair combed back, with a round knot on the crown, towards the back (and a pin when asked). */
  function bun(hd) {
    const hex = hd.colour || "#1f1a1a";
    const list = [
      shell({
        colour: hex,
        skin: hd.skin,
        k: kOf(hd),
        thick: 0.0065,
        amp: 0.0018,
        front: -0.004,
        jag: 0.004,
        fade: 0.13,
      }),
    ];
    list.push(lock(hex, [0.052, 0.046, 0.05], [0, 0.198, -0.072], [0.3, 0, 0], 14));
    list.push(lock(hex, [0.034, 0.02, 0.034], [0, 0.222, -0.074], [0.3, 0, 0], 10));
    if (hd.accent)
      list.push(
        H.at(H.blob(0.008, 0.008, 0.034, 6, 4, hd.accent), [0.01, 0.2, -0.114], [0, 0.4, 0.3]),
      );
    return list;
  }

  /** A quiff: the cap with a tuft swept up and forward (the boys' hair), in overlapping strands. */
  function quiff(hd) {
    const hex = hd.colour || "#1d1410";
    const list = [
      shell({
        colour: hex,
        skin: hd.skin,
        k: kOf(hd),
        thick: 0.0065,
        amp: 0.002,
        front: 0.006,
        jag: 0.006,
        vol: 0.004,
      }),
    ];
    list.push(lock(hex, [0.05, 0.022, 0.044], [0.006, 0.193, 0.062], [-0.5, 0, -0.14]));
    list.push(lock(hex, [0.034, 0.02, 0.034], [0.03, 0.187, 0.074], [-0.65, 0, -0.35], 8));
    return list;
  }

  /** Curly hair: the cap under little curls. */
  function curly(hd) {
    const hex = hd.colour || "#1c1511";
    const list = [
      shell({
        colour: hex,
        skin: hd.skin,
        k: kOf(hd),
        thick: 0.005,
        amp: 0.001,
        front: 0.004,
        jag: 0.006,
      }),
    ];
    const mk = (s, p) => list.push(lock(hex, [s, s * 0.9, s], p, null, 8));
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      mk(0.03, [Math.sin(a) * 0.066, 0.196, Math.cos(a) * 0.064]);
    }
    for (let i = 0; i < 8; i += 1) {
      const a = 0.8 + (i / 7) * (TAU - 1.6);
      const r = F.humanHeadRadius(0.15) + 0.012;
      mk(0.029, [Math.sin(a) * r, 0.15, Math.cos(a) * r]);
    }
    for (let i = -1; i <= 1; i += 1) mk(0.026, [i * 0.048, 0.168, 0.088]);
    return list;
  }

  /** Spiky hair: soft little tufts standing up from the cap. */
  function spiky(hd) {
    const hex = hd.colour || "#1c1511";
    const list = [
      shell({
        colour: hex,
        skin: hd.skin,
        k: kOf(hd),
        thick: 0.005,
        amp: 0.0015,
        front: 0.004,
        jag: 0.008,
      }),
    ];
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      const rx = Math.sin(a);
      const rz = Math.cos(a);
      list.push(
        lock(
          hex,
          [0.02, 0.05, 0.02],
          [rx * 0.06, 0.208, rz * 0.058],
          [rz * 0.55, 0, -rx * 0.55],
          8,
        ),
      );
    }
    list.push(lock(hex, [0.022, 0.048, 0.022], [0, 0.226, 0], null, 8));
    return list;
  }

  /** A full fringe: a low, toothed hairline across the forehead. */
  function fringe(hd) {
    return [
      shell({
        colour: hd.colour || "#1c1511",
        skin: hd.skin,
        k: kOf(hd),
        thick: 0.0065,
        amp: 0.002,
        front: 0.03,
        jag: 0.012,
        vol: 0.002,
      }),
    ];
  }

  /** Slicked back: a smooth glossy cap with a swept-up wave at the front. */
  function slick(hd) {
    const hex = hd.colour || "#1c1511";
    const list = [
      shell({
        colour: hex,
        skin: hd.skin,
        k: kOf(hd),
        thick: 0.0065,
        amp: 0.0012,
        front: -0.006,
        jag: 0.003,
        vol: 0.003,
        sheen: 1.6,
      }),
    ];
    list.push(lock(hex, [0.08, 0.026, 0.046], [0, 0.194, 0.046], [-0.38, 0, 0], 12));
    return list;
  }

  // ---------- the girl hero's own hair (ponytail, braids, bun, bob) ----------

  /** The cap the girls' styles share: a smooth shell with a soft fringe. */
  function girlCap(hd, extra) {
    return shell(
      Object.assign(
        {
          colour: hd.colour || "#2a1c14",
          skin: hd.skin,
          k: kOf(hd),
          thick: 0.0075,
          amp: 0.0016,
          front: 0.01,
          jag: 0.006,
          fade: 0.13,
          vol: 0.003,
          drop: 0.07,
          floor: 0.04,
        },
        extra,
      ),
    );
  }

  /** A hair tie or scrunchie: a small torus in the accent colour. */
  function tie(hd, p, r, size) {
    const t = new THREE.TorusGeometry(size, 0.006, 6, 14);
    return H.at(H.paint(t, hd.accent || "#e46f9c"), p, r);
  }

  /** A ponytail: tied high at the back of the crown, the tail swinging down past her right side. */
  function ponytail(hd) {
    const hex = hd.colour || "#2a1c14";
    const list = [girlCap(hd), tie(hd, [0, 0.205, -0.084], [1.0, 0, 0], 0.024)];
    list.push(lock(hex, [0.04, 0.034, 0.04], [0, 0.224, -0.098], null, 10));
    const chain = [
      [
        [-0.03, 0.18, -0.122],
        [0.03, 0.05, 0.03],
        [-0.5, 0, 0.4],
      ],
      [
        [-0.066, 0.128, -0.124],
        [0.028, 0.05, 0.028],
        [-0.3, 0, 0.35],
      ],
      [
        [-0.092, 0.076, -0.112],
        [0.025, 0.046, 0.025],
        [-0.2, 0, 0.3],
      ],
      [[-0.104, 0.03, -0.098], [0.018, 0.034, 0.018], null],
    ];
    chain.forEach((c) => list.push(lock(hex, c[1], c[0], c[2], 8)));
    return list;
  }

  /** Two short braids behind the ears, tied off with ribbons in her accent colour. */
  function braids(hd) {
    const hex = hd.colour || "#2a1c14";
    const list = [girlCap(hd)];
    [-1, 1].forEach((s) => {
      for (let k = 0; k < 3; k += 1) {
        const y = 0.074 - k * 0.032;
        const p = [s * (F.humanHeadRadius(Math.max(0.01, y)) + 0.012), y, -0.012 + k * 0.014];
        list.push(lock(hex, [0.022, 0.02, 0.022], p, [0.3, 0, s * 0.2], 8));
      }
      list.push(tie(hd, [s * 0.116, -0.012, 0.034], [Math.PI / 2 - 0.3, 0, 0], 0.012));
      list.push(lock(hex, [0.015, 0.018, 0.015], [s * 0.116, -0.028, 0.04], null, 6));
    });
    return list;
  }

  /** A bun on top at the back, with a scrunchie. */
  function girlBun(hd) {
    const list = bun(hd);
    list.push(tie(hd, [0, 0.205, -0.07], [Math.PI / 2 - 0.5, 0, 0], 0.034));
    return list;
  }

  /** A bob: a smooth cap that falls to the jaw round the sides and back and swings out at the ends, a clip in her accent colour. */
  function bob(hd) {
    const cap = girlCap(hd, { drop: 0.1, floor: 0.04, thick: 0.009, flare: 0.012, amp: 0.0022 });
    const clip = H.blob(0.012, 0.02, 0.008, 6, 4, hd.accent || hd.colour || "#2a1c14");
    return [cap, H.at(clip, [0.08, 0.16, 0.07], [0, 0.7, 0.4])];
  }

  /** Nothing visible (a tiny skin-coloured speck inside the head). */
  function bald(hd) {
    return [G.place(H.blob(0.002, 0.002, 0.002, 4, 3, hd.colour || "#f2c49b"), [0, 0.1, 0])];
  }

  Object.assign(F.HEAD_PIECE_FN, {
    human_crop: crop,
    human_buzz: buzz,
    human_bald: bald,
    human_short: short,
    human_bun: bun,
    human_quiff: quiff,
    human_side: side,
    human_curly: curly,
    human_spiky: spiky,
    human_fringe: fringe,
    human_slick: slick,
    human_ponytail: ponytail,
    human_braids: braids,
    human_gbun: girlBun,
    human_bob: bob,
  });
})((window.KQ = window.KQ || {}));
