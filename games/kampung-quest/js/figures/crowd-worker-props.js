// Kampung Quest — the little tools a shopkeeper holds in the instanced crowd: a wok (pan with a handle) and a
// food tray. Each is one InstancedMesh that draws only while someone holds it, so a town with nobody cooking
// costs nothing. Joined to F.crowdExtraGeometries / F.CROWD_PROPS of crowd-pilgrim-props.js (loaded first).
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = F.Geo;
  const WHITE = "#ffffff";

  /** A wok / frying pan: a shallow dark bowl (axis up = the hand's z) at the end of a long handle (the hand's -y, the forearm's way). */
  function pan() {
    return G.merge([
      G.place(
        G.paint(new THREE.CylinderGeometry(0.1, 0.075, 0.035, 10, 1), "#2a2a2e"),
        [0, -0.2, 0],
        [Math.PI / 2, 0, 0],
      ),
      G.place(G.paint(new THREE.BoxGeometry(0.025, 0.14, 0.02), "#6b4a2e"), [0, -0.07, 0]),
    ]);
  }

  /** A food tray with a plate of food (tinted by the person's bag colour), flat when the forearm is level. */
  function tray() {
    return G.merge([
      G.place(G.paint(new THREE.BoxGeometry(0.2, 0.16, 0.015), "#c8ccd0"), [0, -0.1, 0]),
      G.place(
        G.paint(new THREE.CylinderGeometry(0.055, 0.045, 0.02, 8, 1), WHITE),
        [0.02, -0.1, 0.015],
        [Math.PI / 2, 0, 0],
      ),
    ]);
  }

  const prev = F.crowdExtraGeometries;
  F.crowdExtraGeometries = function () {
    return Object.assign(prev ? prev() : {}, { pan: pan(), tray: tray() });
  };
  F.CROWD_PROPS = Object.assign(F.CROWD_PROPS || {}, {
    pan: (kit, g, m, t, p, T) => T.put(kit, "pan", g, T.at(m, 13, 0, -0.03, 0.02), T.ID),
    tray: (kit, g, m, t, p, T) => T.put(kit, "tray", g, T.at(m, 13, 0, -0.03, 0.02), t.bag),
  });
})((window.KQ = window.KQ || {}));
