/* ============================================================================
 * FILE: dress-extras.js
 * PURPOSE: Kampung Quest - the wardrobe's small extras as geometry merged into the hero's own body
 *          parts (no new mesh, no new draw call): a backpack and a sling bag into the torso, a watch
 *          into the LEFT forearm only (parts.foreL). Glasses are not here: they are printed on the face.
 * BUSINESS CONTEXT: owner request "add variety when changing clothes": cheap accessories, each a few
 *   dozen triangles, within the triangle and draw-call budgets.
 * DEPENDENCIES: F.Geo (geometry.js), the part dims of the rig (works for the toy and the humanoid body).
 * HOW TO TEST: npx playwright test tests/kampung-quest-wardrobe.spec.mjs (extras on the rig, no extra calls).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = F.Geo;

  /** A painted rounded box. */
  function box(w, h, d, hex, p, r) {
    return G.place(G.paint(G.roundedBox(w, h, d, Math.min(w, h, d) * 0.35, 1), hex), p, r || null);
  }

  /** A school backpack on the back, with two straps and a shoulder band that show from the front. */
  function backpack(d, hex, dark) {
    const w = d.torsoWT * 0.82;
    const z = -(d.torsoD / 2 + 0.034);
    const list = [box(w, d.torsoH * 0.62, 0.076, hex, [0, d.torsoH * 0.52, z])];
    list.push(box(w * 0.6, d.torsoH * 0.22, 0.03, dark, [0, d.torsoH * 0.36, z - 0.04]));
    const top = d.torsoH * 0.96;
    [-1, 1].forEach((s) => {
      list.push(box(0.022, 0.012, d.torsoD + 0.05, dark, [s * d.torsoWT * 0.27, top, 0]));
      list.push(
        box(0.022, d.torsoH * 0.5, 0.012, dark, [
          s * d.torsoWT * 0.27,
          d.torsoH * 0.7,
          d.torsoD / 2 + 0.006,
        ]),
      );
    });
    return list;
  }

  /** A sling bag: a strap across the chest and a small bag at the hip. */
  function sling(d, hex, dark) {
    const front = d.torsoD / 2 + 0.006;
    const len = Math.hypot(d.torsoWT * 0.7, d.torsoH * 0.9);
    const tilt = Math.atan2(d.torsoWT * 0.7, d.torsoH * 0.9);
    const list = [box(0.022, len, 0.012, dark, [0, d.torsoH * 0.5, front], [0, 0, tilt])];
    list.push(
      box(d.torsoWT * 0.36, d.torsoH * 0.3, 0.05, hex, [
        -d.torsoWT * 0.3,
        d.torsoH * 0.2,
        front + 0.016,
      ]),
    );
    list.push(
      box(d.torsoWT * 0.36, 0.014, 0.054, dark, [-d.torsoWT * 0.3, d.torsoH * 0.31, front + 0.016]),
    );
    return list;
  }

  /** A watch: a band round the wrist and a small face on the outside of the arm. Forearm origin = elbow. */
  function watch(d, hex, dark) {
    const y = -d.forearm + 0.026;
    const band = G.paint(new THREE.CylinderGeometry(0.037, 0.034, 0.017, 14, 1), dark);
    const list = [G.place(band, [0, y, 0])];
    list.push(box(0.012, 0.026, 0.026, hex, [0.036, y, 0]));
    return list;
  }

  /**
   * Merge a spec's extras into the part geometries (in place): the torso, and parts.foreL for the
   * watch. spec.extraInk is the colour that goes with the outfit; the straps are a darker shade.
   */
  F.addExtras = function (parts, spec, d) {
    const ex = spec.extras || [];
    if (!ex.length) return;
    const hex = spec.extraInk || "#e0693a";
    const dark = F.shadeHex ? F.shadeHex(hex, -0.35) : "#5a3a2a";
    const torso = [parts.torso];
    if (ex.indexOf("backpack") !== -1) torso.push(...backpack(d, hex, dark));
    if (ex.indexOf("sling") !== -1) torso.push(...sling(d, hex, dark));
    if (torso.length > 1) parts.torso = G.merge(torso);
    if (ex.indexOf("watch") !== -1)
      parts.foreL = G.merge([parts.fore].concat(watch(d, "#e8e6df", "#2a2b30")));
  };

  /** Mix a #rrggbb colour towards black (k < 0) or white (k > 0). */
  F.shadeHex = function (hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const to = k >= 0 ? 255 : 0;
    const ch = (v) => Math.round(v + (to - v) * Math.abs(k));
    return (
      "#" +
      ((1 << 24) | (ch((n >> 16) & 255) << 16) | (ch((n >> 8) & 255) << 8) | ch(n & 255))
        .toString(16)
        .slice(1)
    );
  };
})((window.KQ = window.KQ || {}));
