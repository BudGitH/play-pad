// Kampung Quest — the things the crowd carries and rides (bag, broom, book, bicycle), as small painted geometries.
// A part painted WHITE takes the colour of its instance. The people themselves are crowd-body.js; what pilgrims and
// workers carry is in crowd-pilgrim-props.js and crowd-worker-props.js (F.crowdExtraGeometries).
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = F.Geo;
  const WHITE = "#ffffff";

  /** A bevelled painted box with one segment of rounding. */
  function box(w, h, d, r, hex) {
    return G.paint(G.roundedBox(w, h, d, r, 1), hex || WHITE);
  }

  /** A small book (a Quran) held at the chest. */
  function book() {
    return G.merge([G.place(box(0.15, 0.03, 0.2, 0.006, WHITE), [0, 0, 0])]);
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

  /** All the crowd's props by name, built once on first use. */
  F.crowdGeometries = function () {
    if (F._crowdGeo) return F._crowdGeo;
    const geo = {
      bag: bag(),
      broom: broom(),
      book: book(),
      bikeFrame: bikeFrame(),
      bikeWheel: bikeWheel(),
    };
    F._crowdGeo = Object.assign(geo, F.crowdExtraGeometries ? F.crowdExtraGeometries() : {});
    return F._crowdGeo;
  };
})((window.KQ = window.KQ || {}));
