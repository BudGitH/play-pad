/* ============================================================================
 * FILE: villager-mesh.js
 * PURPOSE: Turns the villager kit (one canonical body, clothes, hair) into one villager's own mesh: takes the
 *          pieces of a look, bends them to that villager's traced build, and joins them into one set of arrays.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-1..AC-3): ten new neighbours in many
 *   looks, at the quality of Dani, for the download of one model.
 * HOW IT WORKS: a build is a handful of small tables (js/figures/villager-builds.js, fitted to the reference
 *   outlines by features/kampung-quest-villagers/tools/fit.mjs): where each height goes, and how wide / deep the
 *   body is there. A point is bent as trunk, leg, arm or head, blended by its own bone weights, so cloth,
 *   hair and joints all move with the body they sit on. Triangles hidden under cloth are left out.
 * DEPENDENCIES: villager-kit-data.js (generated). No THREE: the fit tool runs this file in Node. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** Canonical heights (m) of the knots each build table is written at. */
  const KNOTS = {
    y: [0, 0.272, 0.445, 0.745, 0.84, 0.885, 1.38],
    trunk: [0.05, 0.16, 0.272, 0.36, 0.445, 0.55, 0.65, 0.745, 0.83],
    head: [0.885, 0.93, 0.98, 1.03, 1.08, 1.13, 1.18, 1.23, 1.28, 1.33, 1.38],
    arm: [0.122, 0.2374, 0.3446, 0.469],
  };
  /** Height of the eyes on the shared head. */
  const EYE_Y = 1.08;
  const MID_Z = 0.03;
  const ARM = { y: 0.7527, z: 0.035 };
  /** How deep (m) the canonical skull is, front and back of its middle. */
  const SKULL_Z = 0.225;
  const EAR = { x: 0.225, y: 1.005, z: -0.03 };
  /** Middle of the lower leg: [height, |x|]. */
  const SHIN = [
    [0, 0.114],
    [0.1, 0.112],
    [0.24, 0.096],
    [0.33, 0.088],
  ];
  /** Pieces that follow the two legs below the shorts; every other piece hangs as one shape. */
  const LEGGY = /^(body|trousers|threeq|shorthem|slippers|shoes|socks)$/;
  const SKIRTED = /^(sarong|skirt|thobe|abaya|baju|kurung|kurunglong|apron|coat|sampin|pinafore)$/;
  /** Pieces that hang open, so their inside shows. */
  const OPEN = /^vest$/;
  /** How far (m) covered skin is pulled in at the edge of a garment. */
  const TUCK = 0.009;
  const BONES = 15;
  const HEAD_BONE = 8;
  const FIRST_ARM = 9;

  const clamp01 = (t) => Math.max(0, Math.min(1, t));
  const ramp = (x, a, b) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  /** Piecewise linear table; past the ends it runs on with `slope` (default flat). */
  function table(xs, ys, x, slope) {
    const last = xs.length - 1;
    if (x <= xs[0]) return ys[0] + (slope ? (x - xs[0]) * slope : 0);
    if (x >= xs[last]) return ys[last] + (slope ? (x - xs[last]) * slope : 0);
    let i = 1;
    while (x > xs[i]) i += 1;
    return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
  }

  /** The same knots joined by a smooth curve that never overshoots them: round bodies have no creases. */
  function smooth(xs, ys, x) {
    const n = xs.length - 1;
    if (x <= xs[0] || x >= xs[n]) return x <= xs[0] ? ys[0] : ys[n];
    let i = 1;
    while (x > xs[i]) i += 1;
    const slope = (k) => (ys[k] - ys[k - 1]) / (xs[k] - xs[k - 1]);
    const at = function (k) {
      if (k === 0 || k === n) return 0;
      const [a, b] = [slope(k), slope(k + 1)];
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    };
    const h = xs[i] - xs[i - 1];
    const t = (x - xs[i - 1]) / h;
    const [t2, t3] = [t * t, t * t * t];
    return (
      ys[i - 1] * (2 * t3 - 3 * t2 + 1) +
      ys[i] * (3 * t2 - 2 * t3) +
      h * (at(i - 1) * (t3 - 2 * t2 + t) + at(i) * (t3 - t2))
    );
  }

  const heightOf = (b, y) =>
    table(KNOTS.y, b.y, y, y > 1 ? (b.y[6] - b.y[5]) / (KNOTS.y[6] - KNOTS.y[5]) : 1);

  /** A point of the trunk, or of a skirt. */
  function trunkPoint(b, x, y, z) {
    const d = z - MID_Z;
    const depth = smooth(KNOTS.trunk, d > 0 ? b.front : b.back, y);
    return [x * smooth(KNOTS.trunk, b.wide, y), heightOf(b, y), MID_Z + d * depth];
  }

  /** A point of a leg or foot: scaled round the middle of its own leg. */
  function legPoint(b, x, y, z) {
    const c = table(
      SHIN.map((q) => q[0]),
      SHIN.map((q) => q[1]),
      y,
    );
    const foot = 1 - ramp(y, 0.06, 0.13);
    const k = b.leg + (b.foot - b.leg) * foot;
    const at = c * b.stance + (Math.abs(x) - c) * k;
    return [Math.sign(x) * at, heightOf(b, y), z * k];
  }

  /** A point of an arm in the T-pose: its length from the table, its thickness round the bone. */
  function armPoint(b, x, y, z) {
    const ax = Math.abs(x);
    const from = 0.122 * table(KNOTS.trunk, b.wide, 0.745);
    const at = table(KNOTS.arm, [from].concat(b.arm), ax, 1);
    const k = table(KNOTS.arm, b.armFat, ax);
    return [Math.sign(x) * at, heightOf(b, ARM.y) + (y - ARM.y) * k, ARM.z + (z - ARM.z) * k];
  }

  /** How far (m) the features of this face sit above the shared ones: full from mouth to eyes, nothing at chin and crown. */
  function faceLift(b, y, z) {
    const at = y < EYE_Y ? ramp(y, KNOTS.y[5] - 0.02, 1) : 1 - ramp(y, EYE_Y, 1.33);
    return (b.faceUp || 0) * at * ramp(z, -0.08, 0.12);
  }

  /** A point of the head, its hair or its hat. */
  function headPoint(b, x, y, z) {
    const w = table(KNOTS.head, b.headWide, y);
    const deep = table(KNOTS.head, z > 0 ? b.headFront : b.headBack, y);
    // the skull is scaled; what stands out from it (nose, hair, a brim) keeps its own size
    const skull = Math.max(-SKULL_Z, Math.min(SKULL_Z, z));
    return [x * w, heightOf(b, y) + faceLift(b, y, z), skull * deep + (z - skull)];
  }

  /** Half width of the canonical skull at a height. */
  function skullAt(y) {
    const rows = F.VillagerKit.head.sections;
    return table(
      rows.map((r) => r.y),
      rows.map((r) => r.rx),
      y,
    );
  }

  /** An ear: its own size, set on the side of this head. */
  function earPoint(b, x, y, z) {
    const s = Math.sign(x);
    const k = b.ear || 1;
    const at = EAR.y + ((b.earUp || 0) * 0.495) / (b.y[6] - b.y[5]); // the canonical height it moves to
    const c = headPoint(b, s * (EAR.x + skullAt(at) - skullAt(EAR.y)), at, EAR.z);
    const up = c[1] - faceLift(b, at, EAR.z); // an ear has its own height
    return [c[0] + (x - s * EAR.x) * k, up + (y - EAR.y) * k, c[2] + (z - EAR.z) * k];
  }

  /** Bend one canonical point: `share` = its weight on the head and arms, `leggy` = it belongs to one leg. */
  function bend(b, p, share, leggy) {
    const [x, y, z] = p;
    if (share.ear) return earPoint(b, x, y, z);
    const out = [0, 0, 0];
    const add = (q, w) => q.forEach((v, c) => (out[c] += v * w));
    const rest = Math.max(0, 1 - share.head - share.arm);
    if (share.head > 0) add(headPoint(b, x, y, z), share.head);
    if (share.arm > 0) add(armPoint(b, x, y, z), share.arm);
    if (rest <= 0) return out;
    const leg = leggy ? 1 - ramp(y, 0.255, 0.33) : 0;
    if (leg < 1) add(trunkPoint(b, x, y, z), rest * (1 - leg));
    if (leg > 0) add(legPoint(b, x, y, z), rest * leg);
    return out;
  }

  /** Base64 to a typed array. */
  function unpack(text, Type) {
    const raw = atob(text);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    return new Type(bytes.buffer);
  }

  /** The bucket hat is the sun hat with its brim taken in and turned down (m, on the shared head). */
  const BUCKET = { from: 0.262, keep: 0.5, drop: 0.4 };
  /** Pieces made from another piece of the kit. */
  const MADE = {
    bucket() {
      const q = piece("sunhat");
      const p = Float32Array.from(q.p);
      for (let i = 0; i < p.length; i += 3) {
        const r = Math.hypot(p[i], p[i + 2]);
        const out = r - BUCKET.from;
        if (out <= 0) continue;
        const k = (BUCKET.from + out * BUCKET.keep) / r;
        [p[i], p[i + 2]] = [p[i] * k, p[i + 2] * k];
        p[i + 1] -= out * BUCKET.drop;
      }
      return Object.assign({}, q, { p });
    },
  };

  const opened = {};
  /** A kit piece as typed arrays (unpacked once). */
  function piece(name) {
    if (opened[name]) return opened[name];
    if (F.Hats.isHelmet(name)) return (opened[name] = F.helmetKitPiece(name));
    if (MADE[name]) return (opened[name] = MADE[name]());
    const K = F.VillagerKit;
    const d = name === "body" ? K.body : K.pieces[name];
    if (!d) throw new Error("villager kit has no piece " + name);
    const q = unpack(d.p, Uint16Array);
    const p = new Float32Array(q.length);
    for (let i = 0; i < q.length; i += 1)
      p[i] = K.lo[i % 3] + (q[i] / 65535) * (K.hi[i % 3] - K.lo[i % 3]);
    const out = { n: d.n, p, bones: unpack(d.si, Uint8Array), shares: unpack(d.sw, Uint8Array) };
    out.light = unpack(d.ao, Uint8Array);
    out.from = unpack(d.sv, Uint16Array);
    out.zone = unpack(d.sz, Uint8Array);
    out.uv = unpack(d.uv, Uint16Array);
    out.t = unpack(d.t, Uint16Array);
    out.hide = d.hide ? unpack(d.hide, Uint8Array) : null;
    out.ear = d.ear ? unpack(d.ear, Uint8Array) : null;
    opened[name] = out;
    return out;
  }

  const bit = (bits, i) => (bits[i >> 3] >> (i & 7)) & 1;

  /** How much of a point belongs to the head and to the arms. */
  function shareOf(q, i) {
    const s = { head: 0, arm: 0, ear: q.ear ? bit(q.ear, i) : 0 };
    for (let c = 0; c < 4; c += 1) {
      const w = q.shares[i * 4 + c] / 255;
      const b = q.bones[i * 4 + c];
      if (b === HEAD_BONE) s.head += w;
      else if (b >= FIRST_ARM) s.arm += w;
    }
    return s;
  }

  /** How much of the seat's depth a robe keeps at each height below it, hem first. */
  const SEAT_FALL = [0.82, 0.88, 0.95, 1];
  const robed = new Map();
  /** The build a skirt or a robe hangs on: below the hips it falls straight, whatever the legs do. */
  function robeOf(b) {
    if (robed.has(b)) return robed.get(b);
    // from the belly if that is the fullest part, so the cloth has no crease under it
    const fall = (t, i) => Math.max(t[4], 0.94 * t[5]) * (1.06 - 0.015 * i);
    const out = Object.assign({}, b, {
      wide: b.wide.map((v, i) => (i < 5 ? fall(b.wide, i) : v)),
      front: b.front.map((v, i) => (i < 5 ? fall(b.front, i) : v)),
      // the seat keeps its own depth (it carries the figure on a bench) and the cloth falls from there
      back: b.back.map((v, i) => (i < 4 ? Math.max(fall(b.back, i), b.back[3] * SEAT_FALL[i]) : v)),
    });
    robed.set(b, out);
    return out;
  }

  /** A piece's points bent to a build. */
  function bentPoints(own, name, q) {
    const b = SKIRTED.test(name) && !own.skirt ? robeOf(own) : own;
    const out = new Float32Array(q.n * 3);
    const leggy = LEGGY.test(name);
    for (let i = 0; i < q.n; i += 1)
      out.set(bend(b, q.p.subarray(i * 3, i * 3 + 3), shareOf(q, i), leggy), i * 3);
    return out;
  }

  /** Smooth normals of the welded points. */
  function normalsOf(p, q) {
    const n = new Float32Array(p.length);
    for (let k = 0; k < q.t.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((e) => q.from[q.t[k + e]] * 3);
      const u = [0, 1, 2].map((e) => p[b + e] - p[a + e]);
      const v = [0, 1, 2].map((e) => p[c + e] - p[a + e]);
      const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      [a, b, c].forEach((i) => f.forEach((x, e) => (n[i + e] += x)));
    }
    for (let i = 0; i < n.length; i += 3) {
      const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
      for (let e = 0; e < 3; e += 1) n[i + e] /= l;
    }
    return n;
  }

  /** The body triangles some piece of this look covers. */
  function hiddenBy(names) {
    const bits = new Uint8Array(Math.ceil(piece("body").t.length / 24));
    names.forEach(function (name) {
      const h = piece(name).hide;
      if (h) h.forEach((v, i) => (bits[i] |= v));
    });
    return bits;
  }

  /** Pull the skin at the edge of a covered patch in under the cloth, so no sliver shows when it moves. */
  function tuck(b, q, p, n, hidden) {
    const by = TUCK * Math.max(1, table(KNOTS.trunk, b.wide, 0.6));
    const edge = new Set();
    for (let k = 0; k < q.t.length; k += 3)
      if (bit(hidden, k / 3)) [0, 1, 2].forEach((e) => edge.add(q.from[q.t[k + e]]));
    edge.forEach(function (i) {
      for (let e = 0; e < 3; e += 1) p[i * 3 + e] -= n[i * 3 + e] * by;
    });
  }

  /** Hats that sit close on the skull all round (there is room for hair in a space helmet). */
  const pressesHair = (type) => F.Hats.brimmed(type) && !F.Hats.isGlobe(type);
  const LOCKS = /^(bob|braids|ponytail|buns?|longhair)$/;
  /** Middle of the skull, how far the hair is pressed, between which heights (m, on the shared body), and the tilt of the hat. */
  const PRESS = { y: 1.12, by: 0.032, from: 1.14, to: 1.2, tilt: 0.2 };
  const pressed = new Map();
  /** Long hair under a hat with a brim: flat on the skull above the brim, free below it. */
  function underHat(name) {
    if (pressed.has(name)) return pressed.get(name);
    const q = piece(name);
    const p = Float32Array.from(q.p);
    for (let i = 0; i < p.length; i += 3) {
      const t = Math.max(
        0,
        Math.min(1, (p[i + 1] - PRESS.tilt * p[i + 2] - PRESS.from) / (PRESS.to - PRESS.from)),
      );
      const r = Math.hypot(p[i], p[i + 1] - PRESS.y, p[i + 2]);
      const k = 1 - (PRESS.by * t) / r;
      p[i] *= k;
      p[i + 1] = PRESS.y + (p[i + 1] - PRESS.y) * k;
      p[i + 2] *= k;
    }
    pressed.set(name, Object.assign({}, q, { p }));
    return pressed.get(name);
  }

  const LEGS = /^(trousers|threeq|skirt|sampin)$/;
  const PINNED = /^(tee|longtee)$/;
  /** The hem of each shirt (m, on the shared body), and how far up under it the lower clothes go on. */
  const HEMS = { tee: 0.445, longtee: 0.445, raglan: 0.445, coat: 0.4, baju: 0.37, kurung: 0.385 };
  HEMS.kurunglong = 0.3;
  /** What an open jacket hides of the clothes below: to its shirt's hem in front, a little higher all round. */
  function underJacket(y, z, x) {
    if (z > 0.09 && Math.abs(x) < 0.1) return y > 0.466;
    return y > (z < 0 && Math.abs(x) < 0.035 ? 0.483 : 0.49);
  }
  const UNDER = 0.012;

  const picked = {};
  /** Bits of the triangles of a piece whose middle passes the test (cached by key). */
  function pick(name, key, test) {
    const id = name + key;
    if (picked[id]) return picked[id];
    const q = piece(name);
    const bits = new Uint8Array(Math.ceil(q.t.length / 24));
    const mid = (k, e) => (corner(k, e) + corner(k + 1, e) + corner(k + 2, e)) / 3;
    const corner = (k, e) => q.p[q.from[q.t[k]] * 3 + e];
    for (let k = 0; k < q.t.length; k += 3)
      if (test(mid(k, 1), mid(k, 2), mid(k, 0))) bits[(k / 3) >> 3] |= 1 << ((k / 3) & 7);
    return (picked[id] = bits);
  }

  /** The triangles of a piece that lie under another: left out, they cannot come through it when he bows. */
  function covered(name, names) {
    if (PINNED.test(name) && names.includes("pinafore"))
      return pick(name, "pinafore", (y, z, x) => y < 0.64 && Math.abs(x) < 0.14);
    if (name === "tee" && names.includes("vest"))
      return pick(name, "vest", (y, z, x) => y < 0.72 && z < 0 && Math.abs(x) < 0.1);
    if (!LEGS.test(name)) return null;
    const hem = Math.min(...names.map((w) => HEMS[w] || 9));
    if (hem > 1 && names.includes("inner")) return pick(name, "inner", underJacket);
    if (hem > 1) return null;
    // an open coat shows what is worn in front
    const open = names.includes("coat");
    const seen = (z, x) => open && z > 0 && Math.abs(x) < 0.09;
    return pick(name, (open ? "coat<" : "<") + hem, (y, z, x) => y > hem + UNDER && !seen(z, x));
  }

  /** Append one bent piece to the joined arrays; `hidden` = triangle bits to leave out. */
  function append(acc, b, name, hidden, flat) {
    const q = flat ? underHat(name) : piece(name);
    const p = bentPoints(b, name, q);
    const n = normalsOf(p, q);
    if (hidden && name === "body") tuck(b, q, p, n, hidden);
    const base = acc.zone.length;
    for (let i = 0; i < q.from.length; i += 1) {
      const v = q.from[i];
      for (let e = 0; e < 3; e += 1) {
        acc.position.push(p[v * 3 + e]);
        acc.normal.push(n[v * 3 + e]);
      }
      for (let e = 0; e < 4; e += 1) {
        acc.bones.push(q.bones[v * 4 + e]);
        acc.shares.push(q.shares[v * 4 + e]);
      }
      acc.uv.push(q.uv[i * 2] / 65535, q.uv[i * 2 + 1] / 65535);
      acc.zone.push(q.zone[i]);
      acc.light.push(q.light[v] / 255);
      acc.ear.push(q.ear ? bit(q.ear, v) : 0);
      acc.hung.push(SKIRTED.test(name) ? 1 : 0);
    }
    for (let k = 0; k < q.t.length; k += 3)
      if (!hidden || !bit(hidden, k / 3))
        acc.index.push(base + q.t[k], base + q.t[k + 1], base + q.t[k + 2]);
  }

  /**
   * Cloth whose inside is seen in the bows of the prayer: the small of the back, where a shirt folds over, and the
   * back of a hijab's cape; and the skirt of a long tunic, which opens over the lap of a seated child.
   */
  const FOLDS = [
    [/^kurunglong$/, 0.28, 0.45, 1],
    [/^kurung$/, 0.46, 0.62, -0.045],
    [/^(tee|longtee|raglan|baju|jacket|thobe|abaya|pinafore)$/, 0.43, 0.66, 0.02],
    [/^tudung/, 0.4, 0.8, -0.04],
  ];
  /** The triangles of a piece that need no inside, or null when it needs none at all. */
  function offFold(name) {
    const f = FOLDS.find(([re]) => re.test(name));
    if (!f) return null;
    const bits = pick(name, "fold", (y, z) => y > f[1] && y < f[2] && z < f[3]);
    return bits.map((v) => ~v);
  }

  /** The inside of an open piece, or of the part of it that `skip` leaves: the same cloth turned round. */
  function lining(acc, b, name, skip) {
    const [from, first] = [acc.zone.length, acc.index.length];
    append(acc, b, name, skip || null);
    for (let i = from * 3; i < acc.normal.length; i += 1) acc.normal[i] *= -1;
    for (let k = first; k < acc.index.length; k += 3)
      [acc.index[k], acc.index[k + 1]] = [acc.index[k + 1], acc.index[k]];
  }

  /**
   * The mesh of a look on a build, in the T-pose (metres).
   * @param {object} b the build (villager-builds.js)
   * @param {string[]} names the kit pieces worn over the body
   * @returns {object} flat arrays: position, normal, uv (inside the zone's picture), zone, light, bones, shares, index,
   *   hung (1 on a skirt or robe)
   */
  function compose(b, names) {
    const acc = { position: [], normal: [], uv: [], zone: [], light: [], ear: [], hung: [] };
    Object.assign(acc, { bones: [], shares: [], index: [] });
    append(acc, b, "body", hiddenBy(names));
    names.forEach(function (n) {
      const under = covered(n, names);
      const back = under && PINNED.test(n) ? null : offFold(n);
      append(acc, b, n, under, LOCKS.test(n) && names.some((w) => pressesHair(w)));
      if (OPEN.test(n)) lining(acc, b, n);
      else if (back) lining(acc, b, n, back);
    });
    return acc;
  }

  /** The kit's joints on a build: name -> [x, y, z] in metres. */
  function joints(b) {
    const out = {};
    const J = F.VillagerKit.joints;
    Object.keys(J).forEach(function (k) {
      const side = /^(arm|fore|hand|leg|knee|foot)/.exec(k);
      const arm = side && /arm|fore|hand/.test(side[1]) ? 1 : 0;
      const [x, y, z] = J[k];
      if (side && !arm) out[k] = legPoint(b, x, y, z);
      else out[k] = bend(b, J[k], { head: 0, arm, ear: 0 }, false);
      if (!side) out[k][2] = z;
    });
    return out;
  }

  F.VillagerMesh = { KNOTS, BONES, compose, joints, bend, piece, unpack, table };
})((window.KQ = window.KQ || {}));
