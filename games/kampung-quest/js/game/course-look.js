/* ============================================================================
 * FILE: course-look.js
 * PURPOSE: What a course looks like in the world (G.CourseLook): tall gates of light with an arrow to the next one,
 *          things to catch or bring (balloons, papers, cups, boxes, bottles), the runaway trolley, and a quick burst
 *          when one is passed.
 * BUSINESS CONTEXT: PLAY-035. A gate must be readable at 45 km/h from a car and on a small phone: it is as wide as the
 *   place that counts, taller than a car, gold for the next one and faint white for the one after.
 * RULES: at most two gates or eight things are drawn; everything is made once and then only shown and hidden; nothing
 *   here is solid. Reduced motion: no bobbing, no burst.
 * DEPENDENCIES: THREE, KQ.Figures.Geo (paint, place, merge), util.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const GOLD = 0xffc933;
  const PALE = 0xffffff;
  const TALL = 4;
  const L = { group: null, gates: [], things: {}, rings: [], burst: null, burstT: 1, mats: null };

  /* ------------------------------ shapes ------------------------------ */

  /** One painted piece: a geometry in a colour, moved to its place. */
  function piece(geo, hex, p, r, s) {
    const Geo = KQ.Figures.Geo;
    return Geo.place(Geo.paint(geo, hex, 0, 0), p, r, s);
  }

  const box = (w, h, d, hex, p) => piece(new THREE.BoxGeometry(w, h, d), hex, p);
  const tube = (a, b, h, hex, p, r) => piece(new THREE.CylinderGeometry(a, b, h, 14), hex, p, r);
  const ball = (r, hex, p, s) => piece(new THREE.SphereGeometry(r, 14, 10), hex, p, null, s);

  /** The big arrow over a gate, pointing along +z. */
  const arrowParts = () => [
    box(0.22, 0.16, 0.8, "#ffffff", [0, 0, -0.25]),
    piece(new THREE.ConeGeometry(0.42, 0.62, 4), "#ffffff", [0, 0, 0.42], [Math.PI / 2, 0, 0]),
  ];

  const BALLOONS = ["#f0554a", "#3f8cf0", "#ffc933", "#4bb36a", "#e8789a", "#9a6be0"];

  /** The things a course can be made of, by their look: a list of painted pieces, standing on the ground. */
  const THINGS = {
    balloon: (i) => [
      ball(0.34, BALLOONS[i % BALLOONS.length], [0, 1.75, 0], [1, 1.18, 1]),
      piece(new THREE.ConeGeometry(0.06, 0.1, 8), BALLOONS[i % BALLOONS.length], [0, 1.32, 0]),
      tube(0.008, 0.008, 0.9, "#ffffff", [0, 0.86, 0]),
    ],
    paper: () => [
      tube(0.13, 0.13, 0.7, "#f6f2e6", [0, 1.5, 0], [0, 0, Math.PI / 2]),
      tube(0.136, 0.136, 0.1, "#d2413a", [0, 1.5, 0], [0, 0, Math.PI / 2]),
      tube(0.05, 0.05, 0.71, "#cfc8b4", [0, 1.5, 0], [0, 0, Math.PI / 2]),
    ],
    cup: () => [
      tube(0.22, 0.16, 0.52, "#c98a4b", [0, 1.5, 0]),
      tube(0.24, 0.24, 0.06, "#f7f3ea", [0, 1.78, 0]),
      tube(0.025, 0.025, 0.4, "#3f8cf0", [0.06, 1.95, 0], [0, 0, -0.2]),
      box(0.12, 0.12, 0.12, "#dff3ff", [-0.05, 1.8, 0.04]),
    ],
    box: () => [
      box(0.8, 0.62, 0.62, "#c79a62", [0, 1.4, 0]),
      box(0.82, 0.64, 0.12, "#e8d2a4", [0, 1.4, 0]),
      box(0.5, 0.4, 0.42, "#b5854e", [0.05, 1.9, 0]),
    ],
    water: () => [
      tube(0.17, 0.17, 0.52, "#7ccdf2", [0, 1.45, 0]),
      tube(0.08, 0.17, 0.14, "#a5defa", [0, 1.78, 0]),
      tube(0.08, 0.08, 0.1, "#2f7fd6", [0, 1.9, 0]),
      tube(0.176, 0.176, 0.18, "#ffffff", [0, 1.45, 0]),
    ],
    trolley: () => trolleyParts(),
  };

  /** A shopping trolley full of oranges: a wire-blue basket on four wheels, the handle behind. */
  function trolleyParts() {
    const wheel = (x, z) => tube(0.07, 0.07, 0.05, "#2b2f38", [x, 0.07, z], [0, 0, Math.PI / 2]);
    const side = (x) => box(0.03, 0.34, 0.8, "#4a90d9", [x, 0.62, 0]);
    const leg = (x) => box(0.035, 0.42, 0.035, "#9aa4b2", [x, 0.28, -0.3]);
    const fruit = [
      [-0.14, 0.72, -0.2],
      [0.13, 0.74, -0.14],
      [-0.1, 0.75, 0.1],
      [0.14, 0.72, 0.2],
      [0, 0.84, 0],
    ];
    return [
      box(0.52, 0.03, 0.8, "#4a90d9", [0, 0.46, 0]),
      side(-0.26),
      side(0.26),
      box(0.52, 0.34, 0.03, "#4a90d9", [0, 0.62, 0.4]),
      box(0.52, 0.34, 0.03, "#4a90d9", [0, 0.62, -0.4]),
      box(0.46, 0.04, 0.72, "#9aa4b2", [0, 0.14, 0]),
      leg(-0.2),
      leg(0.2),
      tube(0.022, 0.022, 0.52, "#d2413a", [0, 0.9, -0.52], [0, 0, Math.PI / 2]),
      box(0.03, 0.2, 0.14, "#9aa4b2", [-0.24, 0.83, -0.46]),
      box(0.03, 0.2, 0.14, "#9aa4b2", [0.24, 0.83, -0.46]),
      wheel(-0.2, 0.3),
      wheel(0.2, 0.3),
      wheel(-0.2, -0.3),
      wheel(0.2, -0.3),
    ].concat(fruit.map((p) => ball(0.13, "#f28c28", p)));
  }

  /* ------------------------------ building ------------------------------ */

  /** A strip that is solid at the bottom and gone at the top. */
  function fadeTexture() {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 64;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 64, 0, 0);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.1, "rgba(255,255,255,0.72)");
    g.addColorStop(0.55, "rgba(255,255,255,0.34)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 64);
    return new THREE.CanvasTexture(c);
  }

  /** A plain see-through colour that ignores light and fog. */
  function glow(hex, opacity, more) {
    const base = { color: hex, transparent: true, opacity, depthWrite: false, toneMapped: false };
    return new THREE.MeshBasicMaterial(
      Object.assign(base, { fog: false, side: THREE.DoubleSide }, more),
    );
  }

  /** One gate: the wall of light, the ring on the ground and the arrow over it. */
  function makeGate(map, hex, opacity) {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(L.mats.wall, glow(hex, opacity, { map }));
    const ring = new THREE.Mesh(L.mats.ring, glow(hex, opacity));
    ring.position.y = 0.05;
    const arrow = new THREE.Mesh(L.mats.arrow, glow(hex, Math.min(1, opacity + 0.1)));
    [wall, ring, arrow].forEach((m) => (m.renderOrder = 3));
    g.add(wall, ring, arrow);
    g.userData = { wall, ring, arrow };
    g.visible = false;
    L.group.add(g);
    return g;
  }

  /** Make the shared pieces and the two gates once. */
  function ensure() {
    if (L.group && L.group.parent === S().scene) return;
    L.group = new THREE.Group();
    L.group.name = "course";
    S().scene.add(L.group);
    L.mats = {
      wall: new THREE.CylinderGeometry(1, 1, TALL, 40, 1, true).translate(0, TALL / 2, 0),
      ring: new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2),
      arrow: KQ.Figures.Geo.merge(arrowParts()),
      thing: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    };
    const map = fadeTexture();
    L.gates = [makeGate(map, GOLD, 0.85), makeGate(map, PALE, 0.32)];
    L.burst = new THREE.Mesh(L.mats.ring, glow(GOLD, 0));
    L.burst.visible = false;
    L.group.add(L.burst);
    L.things = {};
    L.rings = [];
  }

  /** The `n`-th thing of a look (made on first use). */
  function thing(look, n) {
    const list = (L.things[look] = L.things[look] || []);
    while (list.length <= n) {
      const mesh = new THREE.Mesh(KQ.Figures.Geo.merge(THINGS[look](list.length)), L.mats.thing);
      mesh.castShadow = true;
      mesh.visible = false;
      L.group.add(mesh);
      list.push(mesh);
    }
    return list[n];
  }

  /** The `n`-th thin ring on the ground, under a thing. */
  function ring(n) {
    while (L.rings.length <= n) {
      const m = new THREE.Mesh(L.mats.ring, glow(GOLD, 0.8));
      m.renderOrder = 3;
      L.group.add(m);
      L.rings.push(m);
    }
    return L.rings[n];
  }

  /* ------------------------------ showing ------------------------------ */

  /** Hide everything of the course. */
  function hide() {
    if (!L.group) return;
    L.group.children.forEach((m) => (m.visible = false));
  }

  /** Stand a gate at a point; `to` = the point after it (null at the last one: the arrow points down). */
  function setGate(gate, p, r, to, t) {
    const u = gate.userData;
    gate.visible = true;
    gate.position.set(p[0], S().world.heightAt(p[0], p[1]), p[1]);
    u.wall.scale.set(r, 1, r);
    u.ring.scale.set(r, 1, r);
    const size = Math.max(0.9, Math.min(2.2, r * 0.55));
    u.arrow.scale.setScalar(size);
    u.arrow.position.y = 1.9 + size * 0.5 + (G.Settings.reduced() ? 0 : Math.sin(t * 4) * 0.12);
    u.arrow.rotation.set(to ? 0 : Math.PI / 2, to ? Math.atan2(to[0] - p[0], to[1] - p[1]) : 0, 0);
  }

  /** Show the next gate of a course, and the one after it. */
  function gates(at, next, r, t) {
    ensure();
    L.gates.forEach((g) => (g.visible = false));
    if (at[next]) setGate(L.gates[0], at[next], r, at[next + 1] || null, t);
    if (at[next + 1]) setGate(L.gates[1], at[next + 1], r, at[next + 2] || null, t);
  }

  /** Show the things that are left: `left` = indexes into `at`; they turn and bob slowly. */
  function things(look, at, left, r, t) {
    ensure();
    const still = G.Settings.reduced();
    at.forEach(function (p, i) {
      const on = left.indexOf(i) !== -1;
      const m = thing(look, i);
      const c = ring(i);
      m.visible = c.visible = on;
      if (!on) return;
      const y = S().world.heightAt(p[0], p[1]);
      m.position.set(p[0], y + (still ? 0 : Math.sin(t * 2 + i) * 0.1), p[1]);
      m.rotation.y = still ? 0 : t * 1.2 + i;
      c.position.set(p[0], y + 0.05, p[1]);
      c.scale.set(r * 0.6, 1, r * 0.6);
    });
  }

  /** The trolley at a point, rolling along `yaw`. Returns its mesh. */
  function trolley(p, yaw) {
    ensure();
    const m = thing("trolley", 0);
    m.visible = true;
    m.position.set(p.x, S().world.heightAt(p.x, p.z), p.z);
    m.rotation.y = yaw;
    return m;
  }

  /** A ring of light runs out from a point that was just passed. */
  function burst(x, z, r) {
    ensure();
    if (G.Settings.reduced()) return;
    L.burst.position.set(x, S().world.heightAt(x, z) + 0.08, z);
    L.burst.userData.r = r;
    L.burst.visible = true;
    L.burstT = 0;
  }

  /** Per frame: the burst grows and fades. */
  function update(dt) {
    if (!L.burst || !L.burst.visible) return;
    L.burstT += dt / 0.5;
    if (L.burstT >= 1) return void (L.burst.visible = false);
    const k = L.burst.userData.r * (0.6 + L.burstT * 1.3);
    L.burst.scale.set(k, 1, k);
    L.burst.material.opacity = 0.9 * (1 - L.burstT);
  }

  /** What is on show, for tests. */
  function debug() {
    const shown = L.group ? L.group.children.filter((m) => m.visible) : [];
    return { shown: shown.length, gates: L.gates.filter((g) => g.visible).length };
  }

  G.CourseLook = { gates, things, trolley, burst, hide, update, debug };
})((window.KQ = window.KQ || {}));
