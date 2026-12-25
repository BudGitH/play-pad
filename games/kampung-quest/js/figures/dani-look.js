/* ============================================================================
 * FILE: dani-look.js
 * PURPOSE: What Dani (dani-body.js) wears on his head and face: every hair and hat of the game refitted
 *          to his skull, and his painted expressions.
 * BUSINESS CONTEXT: features/kampung-quest-dani-v2/requirements.md (AC-3, 7, 8, 11).
 * HOW IT WORKS: a head piece is modelled on the chibi skull (F.humanHeadRadius). Each vertex keeps its
 *   direction from the skull's centre and its height over the scalp in proportion; only the skull under it
 *   changes. Faces are painted over the blank atlas; open eyes and brows are copied from the happy one.
 * DEPENDENCIES: THREE (r147), dani-body-data.js, dani-body.js, humanoid-parts.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  // ---------- the head piece on his skull ----------
  const OLD_Y = 0.097;
  /** His skull's sections and centre in head units (origin = the neck joint), from the model. */
  let measured = null;
  const skull = function () {
    if (measured) return measured; // (his body is loaded by itself, js/data/files.js: not there yet while scripts run)
    const D = F.DaniBodyData;
    const k = 0.105 / D.head.radii[0];
    const [, y0, z0] = D.joints.head;
    measured = {
      cy: (D.head.centre[1] - y0) * k,
      top: (D.head.crown - y0) * k,
      rows: D.head.sections.map((s) => [
        (s.y - y0) * k,
        s.rx * k,
        s.rz * k,
        (s.cz - z0) * k + 0.0012,
      ]),
    };
    return measured;
  };

  /** The skull's section at a height: [rx, rz, cz], closing to a point at the crown. */
  function sectionAt(y) {
    const R = skull().rows;
    if (y <= R[0][0]) return R[0].slice(1);
    for (let i = 1; i < R.length; i += 1) {
      if (y > R[i][0]) continue;
      const f = (y - R[i - 1][0]) / (R[i][0] - R[i - 1][0]);
      return [1, 2, 3].map((c) => R[i - 1][c] * (1 - f) + R[i][c] * f);
    }
    const last = R[R.length - 1];
    const s = Math.sqrt(Math.max(0, (skull().top - y) / (skull().top - last[0])));
    return [last[1] * s, last[2] * s, last[3]];
  }

  /** Is a point inside his skull? */
  function inside(x, y, z) {
    if (y >= skull().top) return false;
    const [rx, rz, cz] = sectionAt(y);
    return (x / rx) ** 2 + ((z - cz) / rz) ** 2 < 1;
  }

  /** Distance from a centre along a unit direction to where `test` stops being true. */
  function reach(test, d, cy, cz) {
    let lo = 0;
    let hi = 0.2;
    for (let i = 0; i < 14; i += 1) {
      const m = (lo + hi) / 2;
      if (test(d.x * m, cy + d.y * m, cz + d.z * m)) lo = m;
      else hi = m;
    }
    return lo;
  }

  const inOld = (x, y, z) => y > 0 && y < 0.192 && Math.hypot(x, z) < F.humanHeadRadius(y);
  /** Extra height over the scalp (head units): the light mesh's flat faces must not show through. */
  const LIFT = 0.0022;
  const fitted = new WeakMap();

  /** His forehead is taller: turn a direction up, most at the front of the hairline, not at the crown or the back. */
  function raiseFront(d) {
    const flat = Math.hypot(d.x, d.z);
    const front = Math.min(1, Math.max(0, d.z / 0.6));
    const e = Math.atan2(d.y, flat) + 0.17 * front * flat * flat;
    const k = Math.cos(e) / Math.max(flat, 1e-6);
    d.set(d.x * k, Math.sin(e), d.z * k);
  }

  /**
   * The top of a head piece is a fan of long triangles from one point: fine on the old flat crown, a cone on
   * his round one. A new geometry with a ring of points added half way along the fan (no open edges).
   */
  function splitCrown(geo) {
    const pos = geo.attributes.position;
    const n = pos.count;
    const at = geo.index ? (i) => geo.index.getX(i) : (i) => i;
    const total = geo.index ? geo.index.count : n;
    const apex = (i) =>
      pos.getY(i) > OLD_Y + 0.08 && Math.hypot(pos.getX(i), pos.getZ(i)) < 0.002 ? 1 : 0;
    const index = [];
    const mids = [];
    for (let t = 0; t < total; t += 3) {
      const v = [at(t), at(t + 1), at(t + 2)];
      const flags = v.map(apex);
      const k = flags.indexOf(1);
      if (flags[0] + flags[1] + flags[2] !== 1) index.push(...v);
      else {
        const [a, b, c] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]];
        const m = n + mids.push([a, b], [a, c]) - 2;
        index.push(a, m, m + 1, m, b, c, m, c, m + 1);
      }
    }
    return withMidpoints(geo, mids, index);
  }

  /** A copy of a geometry with the middles of some vertex pairs appended, and a new index. */
  function withMidpoints(geo, mids, index) {
    const out = new THREE.BufferGeometry();
    Object.keys(geo.attributes).forEach(function (key) {
      const a = geo.attributes[key];
      const w = a.itemSize;
      const get = (i, c) => a[["getX", "getY", "getZ", "getW"][c]](i);
      const v = new Float32Array((a.count + mids.length) * w);
      for (let i = 0; i < a.count * w; i += 1) v[i] = get(Math.floor(i / w), i % w);
      mids.forEach(([p, q], m) => {
        for (let c = 0; c < w; c += 1) v[(a.count + m) * w + c] = (get(p, c) + get(q, c)) / 2;
      });
      out.setAttribute(key, new THREE.BufferAttribute(v, w));
    });
    out.setIndex(index);
    return out;
  }

  /** A head piece's geometry refitted to his skull (cached per geometry). */
  F.daniHeadPiece = function (geo) {
    if (fitted.has(geo)) return fitted.get(geo);
    const out = splitCrown(splitCrown(geo));
    const pos = out.attributes.position;
    const d = new THREE.Vector3();
    const cz = skull().rows[4][3];
    for (let i = 0; i < pos.count; i += 1) {
      d.set(pos.getX(i), pos.getY(i) - OLD_Y, pos.getZ(i));
      const len = d.length();
      if (len < 1e-5) continue;
      d.divideScalar(len);
      const was = reach(inOld, d, OLD_Y, 0);
      raiseFront(d);
      const now = reach(inside, d, skull().cy, cz);
      const r = (len / was) * now + (len > was * 0.97 ? LIFT : 0);
      pos.setXYZ(i, d.x * r, skull().cy + d.y * r, cz + d.z * r);
    }
    if (pos.count) out.computeVertexNormals();
    out.computeBoundingSphere();
    fitted.set(geo, out);
    return out;
  };

  /** Triangles of a hair piece below a height and behind the temples (nothing on the brow). */
  function nape(geo, y) {
    const { position } = geo.attributes;
    const g = geo.clone();
    const keep = [];
    for (let k = 0; k < geo.index.count; k += 3) {
      const t = [0, 1, 2].map((e) => geo.index.getX(k + e));
      if (t.every((i) => position.getY(i) < y && position.getZ(i) < TEMPLE_Z)) keep.push(...t);
    }
    g.setIndex(keep);
    return g;
  }

  /** How far his hair runs up under a hat's rim (head units). */
  const TUCK = 0.014;
  const TEMPLE_Z = 0.03;
  const hatted = {};
  /** His crop with more hair at the back: the low rim of a helmet hides all of the short one. */
  function longer(colour) {
    const g = F.headPieceGeometry({ type: "human_crop", human: true, colour }).clone();
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const low = Math.min(1, Math.max(0, (0.12 - pos.getY(i)) / 0.04));
      const back = Math.min(1, Math.max(0, (0.07 - pos.getZ(i)) / 0.04));
      pos.setY(i, pos.getY(i) - 0.03 * low * back);
    }
    return g;
  }

  /** A helmet over his own short hair: it is modelled on the shared head, which is his, so nothing is bent. */
  function helmeted(spec) {
    const key = JSON.stringify(spec);
    if (hatted[key]) return hatted[key];
    const D = F.DaniBodyData;
    const k = 0.105 / D.head.radii[0];
    const helmet = F.helmetGeometry(spec, { k, y: skull().cy, z: -D.joints.head[2] * k });
    const hair = spec.hair || F.DANI.head.colour;
    const crop = F.daniHeadPiece(longer(hair));
    // the plain spot of the picture the hair is drawn with
    const [u, v] = [crop.attributes.uv.getX(0), crop.attributes.uv.getY(0)];
    const { uv } = helmet.attributes;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u, v);
    return (hatted[key] = F.Geo.merge([crop.clone(), helmet]));
  }

  /**
   * The fitted piece for a head spec. The toy hats carry a strip of nape hair for the toy's head, which leaves
   * his neck and temples bare: he keeps his own crop under a hat instead.
   * @param {object} spec the head spec @param {object} geo its plain geometry (used when it has no hair)
   */
  F.daniHeadFor = function (spec, geo) {
    if (spec && F.Hats.isHelmet(spec.type)) return helmeted(spec);
    if (!spec || !F.Hats.is(spec.type)) return F.daniHeadPiece(geo);
    const key = JSON.stringify(spec);
    if (hatted[key]) return hatted[key];
    const hat = F.daniHeadPiece(F.headPieceGeometry(Object.assign({}, spec, { hair: undefined })));
    if (spec.shaved) return hat; // after the Umrah: nothing under it
    const crop = F.daniHeadPiece(
      F.headPieceGeometry({ type: "human_crop", colour: F.DANI.head.colour }),
    );
    hat.computeBoundingBox();
    const rim = F.Hats.wide(spec.type) ? skull().cy + 0.05 : hat.boundingBox.min.y;
    hatted[key] = F.Geo.merge([hat.clone(), nape(crop, rim + TUCK)]);
    return hatted[key];
  };

  /** Hair under a car's roof is pressed down to this height, from there up (head units; his crop ends at 0.242). */
  const ROOF = { from: 0.2, to: 0.246 };
  const pressed = new WeakMap();

  /** A hair piece with its tall locks pressed down, as under a low roof (cached per geometry; short hair stays as it is). */
  F.daniLowHair = function (geo) {
    if (pressed.has(geo)) return pressed.get(geo);
    geo.computeBoundingBox();
    const top = geo.boundingBox.max.y;
    const out = top > ROOF.to ? geo.clone() : geo;
    if (out !== geo) {
      const k = (ROOF.to - ROOF.from) / (top - ROOF.from);
      const pos = out.attributes.position;
      for (let i = 0; i < pos.count; i += 1)
        if (pos.getY(i) > ROOF.from) pos.setY(i, ROOF.from + (pos.getY(i) - ROOF.from) * k);
      out.computeVertexNormals();
    }
    pressed.set(geo, out);
    return out;
  };

  // ---------- the face ----------
  /** Atlas rectangles (px): the painted face, one eye with its lashes (his right, his left), the brows. */
  const FACE = [130, 540, 430, 352];
  const EYES = [
    [156, 650, 156, 96],
    [374, 650, 156, 96],
  ];
  const BROWS = [
    [144, 582, 148, 50],
    [394, 582, 148, 50],
  ];
  const INK = "#0d0503";
  const LIP = "#d9795a";
  const DARK = "#43100f";
  const MID = 342.5;

  /** Copy a rectangle of the happy atlas, shifted and turned about its middle. */
  function stamp(c, img, r, dy, turn) {
    c.save();
    c.translate(r[0] + r[2] / 2, r[1] + r[3] / 2 + (dy || 0));
    c.rotate(turn || 0);
    c.drawImage(img, r[0], r[1], r[2], r[3], -r[2] / 2, -r[3] / 2, r[2], r[3]);
    c.restore();
  }

  /** A soft stroke through three points. */
  function arc(c, p, width, colour) {
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.quadraticCurveTo(p[2], p[3], p[4], p[5]);
    c.lineWidth = width;
    c.lineCap = "round";
    c.strokeStyle = colour;
    c.stroke();
  }

  /** A closed eye: the lashes on a curve, down (blink) or up (a laughing eye). */
  function shutEye(c, i, up) {
    const x = EYES[i][0] + EYES[i][2] / 2;
    const y = up ? 712 : 700;
    arc(c, [x - 54, y, x, y + (up ? -56 : 40), x + 54, y], 10, INK);
  }

  /** An open mouth: a dark shape with the upper teeth and, wide open, the tongue. */
  function openMouth(c, w, h, tongue) {
    const y = 806;
    c.save();
    c.beginPath();
    c.moveTo(MID - w, y);
    c.quadraticCurveTo(MID, y + 16, MID + w, y);
    c.quadraticCurveTo(MID + w * 0.7, y + h, MID, y + h);
    c.quadraticCurveTo(MID - w * 0.7, y + h, MID - w, y);
    c.closePath();
    c.lineWidth = 9;
    c.lineJoin = "round";
    c.strokeStyle = LIP;
    c.stroke();
    c.fillStyle = DARK;
    c.fill();
    c.clip();
    c.fillStyle = "#f5f5f0";
    c.fillRect(MID - w * 0.76, y, w * 1.52, 23);
    if (tongue) {
      c.beginPath();
      c.ellipse(MID, y + h, w * 0.5, h * 0.36, 0, 0, Math.PI * 2);
      c.fillStyle = "#d8655c";
      c.fill();
    }
    c.restore();
  }

  /** A small round "oh". */
  function ohMouth(c) {
    c.beginPath();
    c.ellipse(MID, 834, 25, 31, 0, 0, Math.PI * 2);
    c.fillStyle = DARK;
    c.fill();
    c.lineWidth = 8;
    c.strokeStyle = LIP;
    c.stroke();
  }

  const both = (fn) => [0, 1].forEach(fn);
  /** The painted faces over the blank atlas; "happy" is the model's own and is copied whole. */
  const PAINT = {
    blink(c, img) {
      stamp(c, img, FACE);
      both((i) => F.daniErase(c, EYES[i]));
      both((i) => shutEye(c, i, false));
    },
    wink(c, img) {
      stamp(c, img, FACE);
      F.daniErase(c, EYES[1]);
      shutEye(c, 1, true);
    },
    laugh(c, img) {
      both((i) => stamp(c, img, BROWS[i], -12));
      both((i) => shutEye(c, i, true));
      openMouth(c, 88, 72, true);
    },
    surprised(c, img) {
      both((i) => stamp(c, img, EYES[i]));
      both((i) => stamp(c, img, BROWS[i], -20));
      ohMouth(c);
    },
    sad(c, img) {
      both((i) => stamp(c, img, EYES[i]));
      both((i) => stamp(c, img, BROWS[i], 4, i ? 0.24 : -0.24));
      arc(c, [MID - 52, 846, MID, 806, MID + 52, 846], 9, "#8c3a2c");
    },
  };

  let blank = null;
  /** Clear a rectangle back to plain skin. */
  F.daniErase = (c, r) => stamp(c, blank, r);

  /** Paint a named face on the atlas canvas from the happy and the blank picture. */
  F.daniPaintFace = function (canvas, happy, plain, name) {
    const c = canvas.getContext("2d");
    blank = plain;
    stamp(c, PAINT[name] ? plain : happy, FACE);
    if (PAINT[name]) PAINT[name](c, happy);
  };
})((window.KQ = window.KQ || {}));
