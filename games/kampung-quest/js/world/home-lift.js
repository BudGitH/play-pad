/* ============================================================================
 * FILE: home-lift.js
 * PURPOSE: The HDB lift (KQ.WorldParts.HomeLift) after its reference page: what stands still (`fixed`: architrave, car,
 *          rear wall, call plate, storey sign) goes into the caller's static batch; what moves or lights up (`moving`):
 *          the two leaves of a door, which slide sideways INTO the wall, the red storey display, the call buttons, the
 *          button panel inside the car. Used by the lobbies in the street and by the landing of the home.
 * BUSINESS CONTEXT: PLAY-037 L1-L4. A lift's own axes: origin on the floor in the middle of the door opening, in the
 *   plane of the wall; +z = out to the landing; the car lies behind (-z).
 * DEPENDENCIES: env-kit.js (set "lift"), home-kit.js (canvas signs), stream.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  /** The opening (half width, height), the car (half width, depth behind the wall, height), the wall's skin before the pocket. */
  const DIM = { open: 0.55, h: 2.1, half: 0.85, deep: 1.87, top: 2.3, skin: 0.02 };
  /** Both pairs of leaves: how far behind the wall's face they run. The landing's pair is seen from outside, the car's from inside. */
  const LANDING_Z = -0.05;
  const CAR_Z = -0.143;
  const LEAF = 0.28; // from the middle to the middle of a shut leaf
  const TRAVEL = 0.55;
  /** Where the call plate stands beside the door, and the storey sign above it. */
  const CALL = { x: 1.2, up: 1.13, down: 1.03 };
  const SIGN_Y = 2.36;
  const RED = "#ff4632";

  /**
   * What stands still. `put(model, x, y, z)` places a model in the lift's own axes; `o.call` / `o.car` false = without the
   * call plate / with nothing behind the door; `o.back` false = the car's rear wall is the caller's (moving, `car: true`).
   */
  function fixed(put, o) {
    const w = o || {};
    put("lift_frame", 0, 0, 0);
    put("lift_sign", 0, SIGN_Y, 0);
    if (w.call !== false) put("lift_call", CALL.x, 0, 0);
    if (w.car === false) return;
    put("lift_car", 0, 0, 0);
    if (w.back !== false) put("lift_back", 0, 0, 0);
  }

  /** A lift one never enters: its doors are shut for good, just proud of the wall. */
  function shut(put, o) {
    fixed(put, Object.assign({ car: false }, o));
    put("lift_leaf_l", -LEAF, 0, -0.012);
    put("lift_leaf_r", LEAF, 0, -0.012);
  }

  let leafMat = null;
  /** The one material of all leaves (their colours are in the corners). */
  function leafMaterial() {
    if (!leafMat)
      leafMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.42,
        metalness: 0.12,
        envMapIntensity: 0.7,
      });
    return leafMat;
  }

  /** One sliding leaf (made when the lift's models are there). */
  function leaf(group, name, z, color) {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), leafMaterial());
    m.name = name;
    m.position.z = z;
    m.receiveShadow = true;
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = true;
    group.add(m);
    P.Stream.whenSet("lift", group, function () {
      m.geometry = P.Env.geometry(name, { c: color ? { door: color } : undefined });
    });
    return m;
  }

  /** The door: leaves at each of the depths `at`; `set(k)`: 0 shut .. 1 open (every leaf inside the wall). */
  function door(group, at, color) {
    const pairs = at.map((z) =>
      ["lift_leaf_l", "lift_leaf_r"].map((n) => leaf(group, n, z, color)),
    );
    const D = { group, open: 0, leaves: pairs.flat() };
    D.set = function (k) {
      D.open = Math.max(0, Math.min(1, k));
      const x = LEAF + D.open * TRAVEL;
      pairs.forEach(([l, r]) => {
        l.position.x = -x;
        r.position.x = x;
      });
    };
    D.set(0);
    return D;
  }

  /** A sign of canvas in the lift's axes; `draw(ctx, w, h, state)` runs again whenever `show(state)` is called. */
  function screen(group, o, draw) {
    const sign = P.HomeKit.signCanvas(o.px[0], o.px[1], () => {});
    const mesh = P.HomeKit.signMesh(sign, o.w, o.h);
    mesh.position.set(o.x, o.y, o.z);
    mesh.rotation.y = o.back ? Math.PI : 0;
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = true;
    group.add(mesh);
    let last = "";
    return function (state) {
      const key = JSON.stringify(state);
      if (key === last) return;
      last = key;
      draw(sign.ctx, o.px[0], o.px[1], state);
      sign.tex.needsUpdate = true;
    };
  }

  /** The red storey display: an arrow, the storey, the block's name. state: { n, dir, name }. */
  function drawStorey(c, w, h, s) {
    c.fillStyle = "#12161b";
    c.fillRect(0, 0, w, h);
    c.fillStyle = RED;
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.font = "bold " + Math.round(h * 0.82) + "px monospace";
    if (s.dir) c.fillText(s.dir > 0 ? "\u25B2" : "\u25BC", w * 0.1, h * 0.54);
    c.fillText(String(s.n), w * 0.3, h * 0.55);
    c.font = "bold " + Math.round(h * 0.46) + "px monospace";
    c.fillText(s.name, w * 0.7, h * 0.55);
  }

  /** A round steel button at (x, y), radius r; lit = its ring and mark glow red. */
  function button(c, x, y, r, mark, lit) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = lit ? "#fff0e6" : "#eef1f3";
    c.fill();
    c.lineWidth = Math.max(2, r * 0.22);
    c.strokeStyle = lit ? RED : "#7d8288";
    c.stroke();
    c.fillStyle = lit ? RED : "#2b2f35";
    c.font = "bold " + Math.round(r * 1.05) + "px system-ui, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(mark, x, y + r * 0.08);
  }

  /** The call plate's two buttons. state: 1 up lit, -1 down lit, 0 none. */
  function drawCall(c, w, h, s) {
    c.clearRect(0, 0, w, h);
    button(c, w / 2, h * 0.27, w * 0.36, "\u25B2", s === 1);
    button(c, w / 2, h * 0.73, w * 0.36, "\u25BC", s === -1);
  }

  /** The panel in the car: small display on top, the storeys in rows of three from the bottom up, doors and bell. state: { n, dir, name, floors, lit }. */
  function drawPanel(c, w, h, s) {
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(w * 0.08, h * 0.02);
    drawStorey(c, w * 0.84, h * 0.07, { n: s.n, dir: s.dir, name: "" });
    c.restore();
    c.fillStyle = "#2b2f35";
    c.font = "600 " + Math.round(w * 0.085) + "px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText("15 persons  1000 kg", w / 2, h * 0.13);
    const r = w * 0.115;
    const col = (i) => w * (0.2 + 0.3 * (i % 3));
    for (let i = 0; i < s.floors; i += 1)
      button(
        c,
        col(i),
        h * 0.72 - Math.floor(i / 3) * r * 2.9,
        r,
        String(i + 1),
        s.lit.includes(i + 1),
      );
    ["\u25C0\u25B6", "\u25B6\u25C0", "\u266A"].forEach((m, i) =>
      button(c, col(i), h * 0.85, r, m, false),
    );
  }

  /**
   * What moves and lights up, as a group in the lift's axes. o: { x, y, z, rot, name ("BLOCK 483"), floors, color of the
   * leaves, car: true = also the car's own leaves, display and panel (the ride's inside) }.
   */
  function moving(parent, o) {
    const group = new THREE.Group();
    group.name = "homeLift";
    group.position.set(o.x, o.y || 0, o.z);
    group.rotation.y = o.rot || 0;
    parent.add(group);
    const L = door(group, o.car ? [LANDING_Z, CAR_Z] : [LANDING_Z], o.color);
    const shows = [
      screen(group, { w: 0.57, h: 0.135, px: [256, 60], x: 0, y: SIGN_Y, z: 0.0525 }, drawStorey),
    ];
    const call = screen(
      group,
      { w: 0.11, h: 0.2, px: [70, 128], x: CALL.x, y: (CALL.up + CALL.down) / 2, z: 0.0225 },
      drawCall,
    );
    let panel = null;
    if (o.car) {
      L.back = leaf(group, "lift_back", 0);
      shows.push(screen(group, { w: 0.6, h: 0.142, px: [256, 60], x: 0, y: 2.2, z: -0.2075, back: true }, drawStorey)); // prettier-ignore
      panel = screen(group, { w: 0.225, h: 1.07, px: [202, 960], x: -0.7, y: 1.25, z: -0.1875, back: true }, drawPanel); // prettier-ignore
    }
    const at = { n: 1, dir: 0, lit: [] };
    L.show = function (n, dir, lit) {
      Object.assign(at, { n, dir, lit: lit || [] });
      shows.forEach((f) => f({ n, dir, name: L.name }));
      if (panel) panel(Object.assign({ floors: L.floors, name: L.name }, at));
    };
    L.light = call;
    L.name = o.name;
    L.floors = o.floors;
    L.show(1, 0);
    call(0);
    return L;
  }

  P.HomeLift = { fixed, shut, moving, DIM, CALL };
})((window.KQ = window.KQ || {}));
