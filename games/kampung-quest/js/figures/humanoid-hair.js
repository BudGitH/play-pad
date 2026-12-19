// Kampung Quest — humanoid hair: short real hair that follows the humanoid head (head units, origin =
// chin / top of the neck, like every head piece). Registered into the head-piece table, so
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
  /** Hairline height by angle from the front: high on the forehead, low at the nape. */
  const HAIRLINE = [
    [0, 0.15],
    [0.5, 0.148],
    [1.0, 0.142],
    [1.5, 0.135],
    [1.9, 0.11],
    [2.5, 0.066],
    [Math.PI, 0.05],
  ];

  /** Height of the hairline at an angle. */
  function hairline(a) {
    const x = Math.abs(a);
    for (let i = 1; i < HAIRLINE.length; i += 1) {
      const p = HAIRLINE[i - 1];
      const q = HAIRLINE[i];
      if (x <= q[0]) return p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]);
    }
    return HAIRLINE[HAIRLINE.length - 1][1];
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

  /** A hair cap: a skin-hugging shell from the hairline to the crown, off the head by `off`. */
  function cap(off, hex, lift) {
    const cols = 18;
    const rows = 5;
    const pos = [];
    for (let j = 0; j <= rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const a = -Math.PI + (TAU * i) / cols;
        const y0 = hairline(a) + (lift || 0);
        const y = j === rows ? TOP + off : y0 + (TOP - 0.002 - y0) * Math.sin((j / rows) * 1.45);
        const t = Math.min(1, (j / rows) * 3); // the rim at the hairline lies on the head, the crown stands off
        const r =
          j === rows ? 0 : F.humanHeadRadius(Math.min(y, TOP)) + 0.0008 + (off - 0.0008) * t;
        pos.push(r * Math.sin(a), y, r * Math.cos(a));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2),
    );
    g.setIndex(ringIndex(cols, rows));
    g.computeVertexNormals();
    const nrm = g.attributes.normal;
    for (let i = 0; i < cols; i += 1) nrm.setXYZ(rows * cols + i, 0, 1, 0);
    return H.paint(g, hex);
  }

  /** A hair tuft: a flat blob at a position, tilted forward. */
  /** Short crop: a full cap and a small forward fringe tuft. */
  function crop(hd) {
    const hex = hd.colour || "#1c1511";
    return [cap(0.004, hex)];
  }

  /** Close buzz: a thin cap and a tiny fringe. */
  function buzz(hd) {
    const hex = hd.colour || "#241c18";
    return [cap(0.0015, hex, 0.012)];
  }

  /** Neat short hair: a full cap and a soft side-swept fringe over the forehead (the grown-ups' hair). */
  function short(hd) {
    const hex = hd.colour || "#1c1511";
    const fringe = H.at(
      H.blob(0.075, 0.02, 0.04, 10, 5, hex),
      [0.012, 0.152, 0.082],
      [0.35, 0, -0.14],
    );
    return [cap(0.006, hex, 0.004), fringe];
  }

  /** A bun: the short cap with a round knot on the crown, towards the back (and a pin when asked). */
  function bun(hd) {
    const hex = hd.colour || "#1f1a1a";
    const list = [cap(0.006, hex, 0.004)];
    list.push(H.at(H.blob(0.05, 0.046, 0.048, 10, 6, hex), [0, 0.196, -0.07]));
    if (hd.accent) list.push(H.at(H.blob(0.01, 0.01, 0.03, 6, 4, hd.accent), [0, 0.2, -0.108]));
    return list;
  }

  /** A quiff: the short cap with a tuft swept up and forward (the boys' hair). */
  function quiff(hd) {
    const hex = hd.colour || "#1d1410";
    const tuft = H.at(
      H.blob(0.056, 0.026, 0.05, 10, 5, hex),
      [0.01, 0.19, 0.066],
      [-0.5, 0, -0.16],
    );
    return [cap(0.006, hex, 0.004), tuft];
  }

  /** Side part: a swept fringe over one brow and a parting ridge. */
  function side(hd) {
    const hex = hd.colour || "#1c1511";
    const fringe = H.at(
      H.blob(0.09, 0.024, 0.045, 10, 5, hex),
      [0.03, 0.152, 0.082],
      [0.35, 0, -0.3],
    );
    const ridge = H.at(H.blob(0.07, 0.012, 0.04, 10, 5, hex), [-0.045, 0.2, 0.05], [0.1, 0, 0.5]);
    return [cap(0.006, hex, 0.004), fringe, ridge];
  }

  /** Curly hair: the cap under little curls. */
  function curly(hd) {
    const hex = hd.colour || "#1c1511";
    const list = [cap(0.006, hex, 0.004)];
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      list.push(
        H.at(H.blob(0.03, 0.026, 0.03, 8, 5, hex), [
          Math.sin(a) * 0.066,
          0.196,
          Math.cos(a) * 0.064,
        ]),
      );
    }
    for (let i = 0; i < 8; i += 1) {
      const a = 0.8 + (i / 7) * (TAU - 1.6);
      const y = 0.15;
      const r = F.humanHeadRadius(y) + 0.012;
      list.push(
        H.at(H.blob(0.029, 0.029, 0.029, 8, 5, hex), [Math.sin(a) * r, y, Math.cos(a) * r]),
      );
    }
    for (let i = -1; i <= 1; i += 1)
      list.push(H.at(H.blob(0.026, 0.023, 0.026, 8, 5, hex), [i * 0.048, 0.168, 0.088]));
    return list;
  }

  /** Spiky hair: soft little tufts standing up from the cap. */
  function spiky(hd) {
    const hex = hd.colour || "#1c1511";
    const list = [cap(0.006, hex, 0.004)];
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      const rx = Math.sin(a);
      const rz = Math.cos(a);
      list.push(
        H.at(
          H.blob(0.02, 0.05, 0.02, 8, 5, hex),
          [rx * 0.06, 0.208, rz * 0.058],
          [rz * 0.55, 0, -rx * 0.55],
        ),
      );
    }
    list.push(H.at(H.blob(0.022, 0.048, 0.022, 8, 5, hex), [0, 0.226, 0]));
    return list;
  }

  /** A full fringe: overlapping locks across the forehead. */
  function fringe(hd) {
    const hex = hd.colour || "#1c1511";
    const list = [cap(0.006, hex, 0.004)];
    for (let i = -2; i <= 2; i += 1) {
      const z = 0.086 - Math.abs(i) * 0.012;
      list.push(
        H.at(
          H.blob(0.03, 0.034, 0.016, 8, 5, hex),
          [i * 0.036, 0.15 - Math.abs(i) * 0.004, z],
          [0.35, i * -0.25, 0],
        ),
      );
    }
    return list;
  }

  /** Slicked back: a smooth cap with a swept-up wave at the front. */
  function slick(hd) {
    const hex = hd.colour || "#1c1511";
    const wave = H.at(H.blob(0.082, 0.03, 0.05, 10, 5, hex), [0, 0.196, 0.044], [-0.38, 0, 0]);
    return [cap(0.006, hex, 0.004), wave];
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
  });
})((window.KQ = window.KQ || {}));
