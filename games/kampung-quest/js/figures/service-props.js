// Kampung Quest — what cooks and customers hold (KQ.Figures, for the instanced crowd): a turner, a ladle, tongs and a
// palm fan, bread dough that flies and spreads, noodles tossed out of the wok, two mugs with a ribbon of tea between
// them, a cloth, a plate of food, a cup with a straw. Sizes are real metres. Each shape is one InstancedMesh, drawn
// only while somebody holds it. Joined to F.crowdExtraGeometries / F.CROWD_PROPS (crowd-pilgrim-props.js). PLAY-033.
// A hand's own axes: -y runs on from the forearm, +z is up when the forearm is level.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = F.Geo;
  const PI = Math.PI;
  const TAU = PI * 2;
  const STEEL = "#c4c9ce";
  const WOOD = "#8a5a34";

  const box = (w, h, d, hex, pos, rot) => G.place(G.paint(new THREE.BoxGeometry(w, h, d), hex), pos, rot || [0, 0, 0]); // prettier-ignore
  /** A cylinder along z (up in a level hand), centred at `pos`. */
  const pin = (r0, r1, h, seg, hex, pos) => G.place(G.paint(new THREE.CylinderGeometry(r0, r1, h, seg, 1), hex), pos, [PI / 2, 0, 0]); // prettier-ignore

  /** A flat turner: a wooden handle in the fist and a steel blade ahead and below. */
  function turner() {
    return G.merge([
      box(0.022, 0.16, 0.016, WOOD, [0, -0.08, 0.02]),
      box(0.014, 0.16, 0.008, STEEL, [0, -0.22, -0.015], [0.42, 0, 0]),
      box(0.09, 0.1, 0.006, STEEL, [0, -0.33, -0.055], [0.2, 0, 0]),
    ]);
  }

  /** A ladle: a long steel handle and a round bowl. */
  function ladle() {
    const bowl = new THREE.SphereGeometry(0.052, 9, 5, 0, TAU, PI / 2, PI / 2);
    return G.merge([
      box(0.016, 0.3, 0.01, STEEL, [0, -0.16, 0.0], [0.28, 0, 0]),
      G.place(G.paint(bowl, "#aab0b6"), [0, -0.33, -0.03], [PI / 2, 0, 0]),
      pin(0.045, 0.045, 0.004, 9, "#8a3b1a", [0, -0.33, -0.032]),
    ]);
  }

  /** Long tongs. */
  function tongs() {
    return G.merge([
      box(0.014, 0.3, 0.006, STEEL, [0.012, -0.18, 0.01], [0.3, 0, 0.05]),
      box(0.014, 0.3, 0.006, STEEL, [-0.012, -0.18, 0.01], [0.3, 0, -0.05]),
    ]);
  }

  /** A woven palm fan on a stick. */
  function palmFan() {
    return G.merge([
      box(0.018, 0.16, 0.012, WOOD, [0, -0.07, 0]),
      G.place(G.paint(new THREE.CylinderGeometry(0.13, 0.11, 0.008, 9, 1), "#d9b26a"), [0, -0.24, 0], [PI / 2, 0, 0]), // prettier-ignore
      G.place(G.paint(new THREE.CylinderGeometry(0.075, 0.075, 0.011, 9, 1), "#b5472e"), [0, -0.24, 0], [PI / 2, 0, 0]), // prettier-ignore
    ]);
  }

  /** A round of dough, one metre across so that it can be stretched to any size. */
  function dough() {
    return G.merge([G.paint(new THREE.CylinderGeometry(0.5, 0.42, 0.06, 16, 1), "#f3e3bd")]);
  }

  /** A little heap of noodles, greens, prawns and egg in the air. */
  function morsels() {
    const bits = [
      ["#e2a83a", 0, 0, 0, 0.055],
      ["#d9942c", 0.07, 0.03, 0.02, 0.042],
      ["#5b9a3c", -0.06, 0.05, 0.03, 0.034],
      ["#e8743c", 0.02, 0.08, -0.05, 0.03],
      ["#e2a83a", -0.05, -0.02, -0.05, 0.045],
      ["#f3dc7a", 0.05, 0.09, 0.05, 0.028],
    ];
    return G.merge(
      bits.map(([hex, x, y, z, r]) => G.place(G.paint(new THREE.IcosahedronGeometry(r, 0), hex), [x, y, z], [x * 20, y * 20, 0])), // prettier-ignore
    );
  }

  /** A steel mug, standing on its base at the origin, open to +y. */
  function mug() {
    const cup = new THREE.CylinderGeometry(0.052, 0.044, 0.12, 12, 1, true);
    const inner = new THREE.CylinderGeometry(0.044, 0.05, 0.118, 12, 1, true);
    inner.scale(1, 1, -1);
    return G.merge([
      G.place(G.paint(cup, "#d3d8dc"), [0, 0.06, 0], [0, 0, 0]),
      G.place(G.paint(inner, "#8d949a"), [0, 0.06, 0], [0, 0, 0]),
      G.place(G.paint(new THREE.CylinderGeometry(0.046, 0.046, 0.006, 12, 1), "#b5713a"), [0, 0.082, 0], [0, 0, 0]), // prettier-ignore
      box(0.012, 0.075, 0.03, "#aab0b6", [0, 0.06, -0.066]),
    ]);
  }

  /** The ribbon of tea, one metre long from the origin along +y. */
  function ribbon() {
    const g = new THREE.CylinderGeometry(0.011, 0.007, 1, 7, 1);
    g.translate(0, 0.5, 0);
    return G.merge([G.paint(g, "#c9854a")]);
  }

  /** A cloth, folded once. */
  function cloth() {
    return G.merge([box(0.17, 0.012, 0.12, "#7fb6d9", [0, 0, 0]), box(0.1, 0.012, 0.12, "#a9d0ea", [0.03, 0.01, 0.004])]); // prettier-ignore
  }

  /** A plate with rice, a curry, greens, half an egg and a slice of cucumber; faces +z. */
  function plate() {
    const heap = (r, hex, x, y, z) => {
      const g = new THREE.SphereGeometry(r, 9, 4, 0, TAU, 0, PI / 2);
      g.scale(1, 0.6, 1);
      return G.place(G.paint(g, hex), [x, y, z], [PI / 2, 0, 0]);
    };
    return G.merge([
      pin(0.115, 0.075, 0.018, 16, "#f7f4ec", [0, 0, 0]),
      pin(0.09, 0.09, 0.004, 16, "#e3ded0", [0, 0, 0.009]),
      heap(0.05, "#fbf7ea", -0.022, 0.022, 0.01),
      heap(0.042, "#a8521f", 0.038, 0.012, 0.01),
      heap(0.032, "#4f8f3a", 0.004, -0.045, 0.01),
      heap(0.022, "#f4c542", -0.052, -0.03, 0.01),
    ]);
  }

  /** A tall cup of iced tea with a lid and a straw, standing up in a level hand. */
  function tumbler() {
    return G.merge([
      pin(0.04, 0.032, 0.13, 12, "#c98a4e", [0, -0.075, 0.03]),
      pin(0.043, 0.041, 0.035, 12, "#f3e6d2", [0, -0.075, 0.1]),
      pin(0.045, 0.045, 0.008, 12, "#ffffff", [0, -0.075, 0.12]),
      pin(0.005, 0.005, 0.09, 6, "#e23b3b", [0.01, -0.075, 0.16]),
    ]);
  }

  const prev = F.crowdExtraGeometries;
  F.crowdExtraGeometries = function () {
    const mine = { turner, ladle, tongs, palmFan, dough, morsels, mug, ribbon, cloth, plate, tumbler }; // prettier-ignore
    const out = prev ? prev() : {};
    Object.keys(mine).forEach((k) => (out[k] = mine[k]()));
    return out;
  };

  /* ------------------------------------------------------------------------------- how they are held ------------------------------------------------------------------------------- */

  const R = 13;
  const L = 12;
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const [V, S] = [new THREE.Vector3(), new THREE.Vector3()];
  const UP = new THREE.Vector3(0, 1, 0);

  /** Where a hand is, in the figure's own space: its wrist moved `out` metres along the forearm. */
  function handAt(m, slot, out) {
    const e = slot * 16;
    return new THREE.Vector3(
      m[e + 12] - m[e + 4] * out,
      m[e + 13] - m[e + 5] * out,
      m[e + 14] - m[e + 6] * out,
    );
  }

  /** A matrix from a place, three turns and one or three sizes. */
  function pose(v, rx, ry, rz, sx, sy, sz) {
    Q.setFromEuler(E.set(rx, ry, rz));
    return M.compose(v, Q, S.set(sx, sy || sx, sz || sx)).elements;
  }

  /** Smooth 0..1..0 bump (as in service-poses.js). */
  function bump(p, c, w) {
    const x = Math.max(0, 1 - Math.abs(((p - c + 1.5) % 1) - 0.5) / w);
    return x * x * (3 - 2 * x);
  }

  const hold = (name, slot) => (kit, g, m, t, p, T) => T.put(kit, name, g, T.at(m, slot, 0, 0, 0), T.ID); // prettier-ignore

  /** The dough between both hands: it leaves them, turns and spreads in the air, and comes down wider. */
  function flyDough(kit, g, m, t, p, T) {
    const a = handAt(m, R, 0.08);
    const up = bump(p.phase, 0.5, 0.24);
    V.addVectors(a, handAt(m, L, 0.08)).multiplyScalar(0.5);
    V.y += 0.03 + 0.42 * up;
    V.z += 0.05;
    const wide = 0.24 + 0.24 * (p.phase < 0.5 ? p.phase * 2 : 2 - p.phase * 2);
    T.put(kit, "dough", g, pose(V, 0.35 * up, p.phase * TAU * 2, 0.25 * up, wide, 0.3, wide), T.ID);
  }

  /** The wok: a ladle in the left hand, and the noodles leaving the pan at every jerk. */
  function wokWork(kit, g, m, t, p, T) {
    T.put(kit, "ladle", g, T.at(m, L, 0, 0, 0), T.ID);
    const q = (p.phase * 2) % 1;
    const f = (q - 0.28) / 0.42;
    if (f < 0 || f > 1 || !p.held) return;
    const k = 1 / p.scale;
    V.set(-0.27 * k, (p.held.y + 0.26 + 1.5 * f * (1 - f)) * k, (p.held.z + 0.1 - 0.16 * f) * k);
    T.put(kit, "morsels", g, pose(V, -f * 5, f * 2, 0, 0.9 + 0.5 * f * (1 - f)), T.ID);
  }

  /** Pulling tea: the upper mug tips forward, the lower one waits, and the tea stretches between them. */
  function pullTea(kit, g, m, t, p, T) {
    const up = bump(p.phase, 0.5, 0.42);
    const hi = handAt(m, R, 0.07);
    const lo = handAt(m, L, 0.07);
    const tip = 1.75 * Math.min(1, up * 1.6);
    T.put(kit, "mug", g, pose(V.copy(hi), tip, 0, 0, 1), T.ID);
    T.put(kit, "mug", g, pose(V.copy(lo).setY(lo.y - 0.05), 0, 0, 0, 1), T.ID);
    if (up < 0.3) return;
    hi.y += 0.12 * Math.cos(tip);
    hi.z += 0.12 * Math.sin(tip);
    lo.y += 0.04;
    V.subVectors(hi, lo);
    const len = V.length();
    Q.setFromUnitVectors(UP, V.divideScalar(len));
    T.put(kit, "ribbon", g, M.compose(lo, Q, S.set(1, len, 1)).elements, T.ID);
  }

  /** The satay grill: the fan in the left hand, tongs in the right. */
  function grillWork(kit, g, m, t, p, T) {
    T.put(kit, "palmFan", g, T.at(m, L, 0, 0, 0), T.ID);
    T.put(kit, "tongs", g, T.at(m, R, 0, 0, 0), T.ID);
  }

  /** A plate set down at `held` (metres above the feet and ahead), for somebody at a table. */
  function meal(kit, g, m, t, p, T) {
    if (!p.held) return;
    const k = 1 / p.scale;
    T.put(kit, "plate", g, pose(V.set(0, (p.held.y + 0.012) * k, p.held.z * k), -PI / 2, 0, 0, k), T.ID); // prettier-ignore
  }

  /** The cloth under the right hand, flat on the counter. */
  function wipeCloth(kit, g, m, t, p, T) {
    const h = handAt(m, R, 0.1);
    h.y -= 0.03;
    T.put(kit, "cloth", g, pose(h, 0, 0, 0, 1), T.ID);
  }

  F.CROWD_PROPS = Object.assign(F.CROWD_PROPS || {}, {
    turner: hold("turner", R),
    ladle: hold("ladle", R),
    scoop(kit, g, m, t, p, T) {
      T.put(kit, "ladle", g, T.at(m, R, 0, 0, 0), T.ID);
      T.put(kit, "plate", g, T.at(m, L, 0, -0.13, 0.035), T.ID);
    },
    plate: (kit, g, m, t, p, T) => T.put(kit, "plate", g, T.at(m, R, 0, -0.13, 0.035), T.ID),
    tumbler: hold("tumbler", R),
    dough: flyDough,
    wokwork: wokWork,
    pulltea: pullTea,
    grillwork: grillWork,
    cloth: wipeCloth,
    meal,
  });
})((window.KQ = window.KQ || {}));
