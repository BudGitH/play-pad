/* ============================================================================
 * FILE: shop-finish.js
 * PURPOSE: The finishes of a shop's room (KQ.WorldParts.ShopFinish): the patterned floor with its border, the panelled
 *          dado, the papered or plastered walls, the cornice, the boarded ceiling with beams, a carpet, and the light of
 *          its lamps, worked out per corner while the town is built: pools under the lamps, dark edges, soft shadows
 *          round everything that stands on the floor. No light source and no extra draw call: it is all vertex colour in
 *          the shared "shop" material.
 * BUSINESS CONTEXT: PLAY-033 ("the inside of the shophouses, please improve it").
 * DEPENDENCIES: shop-art.js (pictures), geo.js (Batch.geo takes corner colours), env-kit.js (the lamps are models).
 * HOW TO TEST: tests/kampung-quest-shops.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const KEY = "shop~shop"; // the shop material, drawn only from close by (env-kit.js)
  const still = new THREE.Matrix4();
  const tint = new THREE.Color();

  /**
   * What a room needs to be finished. F: the shop's axes (shop-room.js, `at(a, d)`); a0..a1 across, d0..d1 deep, y0 its
   * floor, y1 its ceiling; lamps: [{ a, d, h, k }] in the same axes; things: [{ a0, a1, d0, d1, top }] standing in it.
   */
  function sheetOf(R) {
    return { R, pos: [], nor: [], uv: [], col: [], ix: [] };
  }

  /** The light at a point of the room with a normal, 0..1: the lamps, and a little from everywhere. */
  function lightAt(R, p, n) {
    let e = 0.36;
    // plain numbers: this runs for every corner of every room while the player waits (PLAY-039)
    for (const l of R.lamps) {
      const x = l.a - p[0];
      const y = l.h - p[1];
      const z = l.d - p[2];
      const r = Math.sqrt(x * x + y * y + z * z) || 1e-3;
      const face = (x * n[0] + y * n[1] + z * n[2]) / r;
      e += ((0.25 + 0.75 * Math.max(0, face)) * (l.k || 1) * 1.25) / (1 + (r * r) / 1.5);
    }
    return e * edges(R, p, n);
  }

  const dip = (t, reach, deep) => 1 - deep * Math.exp(-Math.max(0, t) / reach);
  /** Corners of the room and the feet of the furniture are darker. */
  function edges(R, p, n) {
    let k = 1;
    if (Math.abs(n[0]) < 0.5) k *= dip(p[0] - R.a0, 0.3, 0.3) * dip(R.a1 - p[0], 0.3, 0.3);
    if (Math.abs(n[1]) < 0.5) k *= dip(p[1] - R.y0, 0.18, 0.4) * dip(R.y1 - p[1], 0.24, 0.36);
    if (Math.abs(n[2]) < 0.5) k *= dip(R.d1 - p[2], 0.3, 0.3);
    if (n[1] > 0.5)
      for (const b of R.things) {
        const x = Math.max(b.a0 - p[0], 0, p[0] - b.a1);
        const z = Math.max(b.d0 - p[2], 0, p[2] - b.d1);
        k *= dip(Math.sqrt(x * x + z * z), 0.17, 0.52);
      }
    return k;
  }

  /** (u x v) . n */
  function facing(u, v, n) {
    const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return c[0] * n[0] + c[1] * n[1] + c[2] * n[2];
  }

  /**
   * A flat piece: from corner `o` along `u` and `v` ([a, h, d] each, metres), cut into nu x nv fields. Every field shows
   * the picture `art(i, j)` whole, in the colour `hex(i, j)`; `n` is the way it faces.
   */
  function field(S, o, u, v, n, nu, nv, art, hex) {
    const { R } = S;
    const N = R.F.dir(n);
    const back = facing(u, v, n) > 0; // the shop's axes are left-handed: these corners would run the wrong way round
    const at = (s, t) => [0, 1, 2].map((i) => o[i] + (u[i] * s) / nu + (v[i] * t) / nv);
    for (let j = 0; j < nv; j += 1)
      for (let i = 0; i < nu; i += 1) {
        const r = P.ShopArt.rect(art(i, j));
        tint.set(hex(i, j));
        const first = S.pos.length / 3;
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ].forEach(([s, t]) => {
          const p = at(i + s, j + t);
          const w = R.F.at(p[0], p[2]);
          const e = Math.min(1, lightAt(R, p, n));
          S.pos.push(w.x, p[1], w.z);
          S.nor.push(N.x, n[1], N.z);
          S.uv.push(s ? r[2] : r[0], t ? r[3] : r[1]);
          S.col.push(tint.r * e, tint.g * e, tint.b * e);
        });
        const turn = back ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
        S.ix.push(...turn.map((k) => first + k));
      }
  }

  /** A long bar (a rail, a beam, a skirting) from a0..a1, h0..h1, d0..d1, its faces cut every ~0.6 m, in wood or plain. */
  function bar(S, [a0, a1], [h0, h1], [d0, d1], art, hex) {
    const [w, h, d] = [a1 - a0, h1 - h0, d1 - d0];
    const cut = (m) => Math.max(1, Math.round(m / 0.7));
    const pic = () => art;
    const col = () => hex;
    const alongD = d > w;
    const n = cut(Math.max(w, d));
    if (alongD) {
      field(S, [a0, h0, d1], [0, 0, -d], [0, h, 0], [-1, 0, 0], n, 1, pic, col);
      field(S, [a1, h0, d0], [0, 0, d], [0, h, 0], [1, 0, 0], n, 1, pic, col);
      field(S, [a0, h1, d1], [0, 0, -d], [w, 0, 0], [0, 1, 0], n, 1, pic, col);
      field(S, [a0, h0, d0], [0, 0, d], [w, 0, 0], [0, -1, 0], n, 1, pic, col);
      return;
    }
    field(S, [a1, h0, d1], [-w, 0, 0], [0, h, 0], [0, 0, 1], n, 1, pic, col);
    field(S, [a0, h0, d0], [w, 0, 0], [0, h, 0], [0, 0, -1], n, 1, pic, col);
    field(S, [a0, h1, d0], [w, 0, 0], [0, 0, d], [0, 1, 0], n, 1, pic, col);
    field(S, [a0, h0, d1], [w, 0, 0], [0, 0, -d], [0, -1, 0], n, 1, pic, col);
  }

  /** The three walls: [origin, across, normal], seen from inside, left to right. */
  function wallsOf(R) {
    const [w, d] = [R.a1 - R.a0, R.d1 - R.d0];
    return [
      { o: [R.a0, R.d0], u: [0, 0, d], n: [1, 0, 0], len: d },
      { o: [R.a0, R.d1], u: [w, 0, 0], n: [0, 0, -1], len: w },
      { o: [R.a1, R.d1], u: [0, 0, -d], n: [-1, 0, 0], len: d },
    ];
  }

  /** Dado, wall and the rails between them. look: see `room`. */
  function walls(S, look) {
    const { R } = S;
    const mid = R.y0 + (look.dado ? 0.95 : 0);
    const white = () => 0xffffff;
    wallsOf(R).forEach(({ o, u, n, len }) => {
      const from = (h) => [o[0], h, o[1]];
      const rows = Math.max(1, Math.round((R.y1 - mid) / 0.55));
      const cols = Math.max(1, Math.round(len / 0.55));
      const wall = () => look.wallArt || "plaster";
      const paint = look.wallArt && look.wallArt.startsWith("paper") ? white : () => look.wall;
      field(S, from(mid), u, [0, R.y1 - mid, 0], n, cols, rows, wall, paint);
      if (!look.dado) return;
      const art = look.dadoArt || "panel";
      const tall = art === "panel" ? 1 : 2;
      const own = art.startsWith("wtile") ? white : () => look.dado;
      const m = Math.round(len / (0.95 / (art === "panel" ? 1.5 : 2)));
      field(S, from(R.y0), u, [0, 0.95, 0], n, m, tall, () => art, own);
    });
    if (look.dado) rail(S, [mid - 0.03, mid + 0.04], 0.035, look.wood);
    rail(S, [R.y0, R.y0 + 0.1], 0.025, look.wood);
    rail(S, [R.y1 - 0.12, R.y1], 0.06, look.trim || look.wood);
  }

  /** A moulding right round the three walls. */
  function rail(S, hh, out, hex) {
    const { R } = S;
    bar(S, [R.a0, R.a0 + out], hh, [R.d0, R.d1], "wood", hex);
    bar(S, [R.a1 - out, R.a1], hh, [R.d0, R.d1], "wood", hex);
    bar(S, [R.a0, R.a1], hh, [R.d1 - out, R.d1], "wood", hex);
  }

  /** The floor: figured tiles, a border of plain ones, `size` metres each. */
  function floor(S, look) {
    const { R } = S;
    const [w, d] = [R.a1 - R.a0, R.d1 - R.d0];
    const size = look.tile || 0.42;
    const [nu, nv] = [Math.round(w / size), Math.round(d / size)];
    const rim = (i, j) => look.border && (i === 0 || i === nu - 1 || j === nv - 1);
    const art = (i, j) => (rim(i, j) ? "floor|plain|#f4f0ea" : look.floor);
    const hex = (i, j) => (rim(i, j) ? look.border : look.floorTint || 0xf0e8dc);
    field(S, [R.a1, R.y0, R.d0], [-w, 0, 0], [0, 0, d], [0, 1, 0], nu, nv, art, hex);
  }

  /** The boarded ceiling and its beams. */
  function ceiling(S, look) {
    const { R } = S;
    const [w, d] = [R.a1 - R.a0, R.d1 - R.d0];
    const n = [Math.round(w / 0.62), Math.round(d / 0.62)];
    const top = look.ceil || 0xe8dcc6;
    field(S, [R.a0, R.y1, R.d0], [w, 0, 0], [0, 0, d], [0, -1, 0], n[0], n[1], () => look.ceilArt || "boards", () => top); // prettier-ignore
    const beams = look.beams === undefined ? 3 : look.beams;
    for (let i = 0; i < beams; i += 1) {
      const at = R.d0 + (d * (i + 0.5)) / beams;
      bar(S, [R.a0, R.a1], [R.y1 - 0.14, R.y1], [at - 0.06, at + 0.06], "wood", look.wood);
    }
  }

  /** A carpet on the floor: its middle (a, d), size across and deep. */
  function carpet(S, [a, d, w, l, k]) {
    const y = S.R.y0 + 0.012;
    const o = [a + w / 2, y, d - l / 2];
    if (l > w) field(S, o, [-w, 0, 0], [0, 0, l], [0, 1, 0], 1, 1, () => "rug|" + k, () => 0xffffff); // prettier-ignore
    else field(S, [a + w / 2, y, d + l / 2], [0, 0, -l], [-w, 0, 0], [0, 1, 0], 1, 1, () => "rug|" + k, () => 0xffffff); // prettier-ignore
  }

  /** The finished sheet as one primitive of the batch. */
  function lay(B, S) {
    const g = new THREE.BufferGeometry();
    const put = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n));
    put("position", S.pos, 3);
    put("normal", S.nor, 3);
    put("uv", S.uv, 2);
    put("color", S.col, 3);
    g.setIndex(S.ix);
    B.geo(KEY, g, still);
    g.dispose();
  }

  /**
   * Finish a room. look: { floor, border, tile, floorTint (pictures and colour of the floor), dado, dadoArt, wall,
   * wallArt, wood, trim, ceil, ceilArt, beams, carpet: [a, d, w, l, rug] }.
   */
  function room(B, R, look) {
    B.later(null, function () {
      const S = sheetOf(R);
      floor(S, look);
      walls(S, look);
      ceiling(S, look);
      if (look.carpet) carpet(S, look.carpet);
      lay(B, S);
    });
  }

  P.ShopFinish = { room, lightAt };
})((window.KQ = window.KQ || {}));
