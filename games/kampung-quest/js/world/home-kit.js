/* ============================================================================
 * FILE: home-kit.js
 * PURPOSE: The building kit for the hero's home (KQ.WorldParts.HomeKit): a builder bound to the
 *          home's off-map origin (local x east, z south, y up), walls with doorways and windows,
 *          sliding lift doors that open and close, canvas signs (nameplates, the lift's floor
 *          display) and the blue "this is your door" beacon.
 * BUSINESS CONTEXT: PLAY-016 H1-H3 (a realistic way home: lift, corridor, flat). The home is built
 *   once, lazily, as ONE interior set far outside the street map (home.js); the street world is
 *   hidden while the hero is inside, so the interior owns the frame's draw-call budget.
 * DEPENDENCIES: geo.js (Batch, collide), materials.js (UV_SCALES), canvas.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  /** Ceiling height of a flat and the thickness of its walls. */
  const H = 2.7;
  const T = 0.2;
  /** A doorway is open up to this height; the wall carries on above it as a lintel. */
  const DOOR_H = 2.15;

  /**
   * A builder bound to an origin. Coordinates given to its methods are local (x east, z south);
   * `col` receives the colliders (world coordinates), `B` is the Batch the meshes merge into.
   */
  function make(origin, col) {
    const B = new P.Batch(P.Materials.UV_SCALES, null);
    const ox = origin.x;
    const oz = origin.z;
    const K = { B, col, ox, oz, H, T, plants: [] };
    K.box = (key, x, y, z, sx, sy, sz, color, rot) =>
      B.box(key, x + ox, y, z + oz, sx, sy, sz, color, rot);
    K.aabb = (key, x0, y0, z0, x1, y1, z1, color) =>
      B.aabb(key, x0 + ox, y0, z0 + oz, x1 + ox, y1, z1 + oz, color);
    K.cyl = (key, x, y, z, r, h, seg, color) => B.cyl(key, x + ox, y, z + oz, r, h, seg, color);
    K.plane = (key, x, y, z, w, h, rot, color) =>
      B.plane(key, x + ox, y, z + oz, w, h, rot, null, color);
    K.solid = (x0, x1, z0, z1, kind) =>
      P.collide(col, x0 + ox, x1 + ox, z0 + oz, z1 + oz, kind || "prop");
    K.world = (x, z) => ({ x: x + ox, z: z + oz });
    return K;
  }

  /** The solid pieces of a span [from, to] once the openings (sorted [a, b, y0, y1]) are cut out. */
  function pieces(from, to, cuts) {
    const out = [];
    let at = from;
    cuts.forEach((c) => {
      if (c[0] > at) out.push([at, c[0], 0, H]);
      if (c[2] > 0) out.push([c[0], c[1], 0, c[2]]);
      if (c[3] < H) out.push([c[0], c[1], c[3], H]);
      at = c[1];
    });
    if (at < to) out.push([at, to, 0, H]);
    return out;
  }

  /**
   * A wall along an axis: `axis` "x" runs east-west at z = `at`, "z" runs north-south at x = `at`,
   * between `from` and `to`. `gaps` [[u0, u1]] are doorways, `wins` [[u0, u1, y0, y1]] windows (the
   * wall stays solid for walking); `kind` is the collider kind ("shop-wall" also blocks the camera).
   */
  function wall(K, a) {
    const t = a.t || T;
    const cuts = (a.gaps || [])
      .map((g) => [g[0], g[1], 0, DOOR_H])
      .concat((a.wins || []).map((w) => [w[0], w[1], w[2], w[3]]))
      .sort((p, q) => p[0] - q[0]);
    const key = a.key || "paint";
    const seg = (u0, u1, y0, y1) =>
      a.axis === "x"
        ? K.aabb(key, u0, y0, a.at - t / 2, u1, y1, a.at + t / 2, a.color)
        : K.aabb(key, a.at - t / 2, y0, u0, a.at + t / 2, y1, u1, a.color);
    pieces(a.from, a.to, cuts).forEach((p) => seg(p[0], p[1], p[2], p[3]));
    solidSpans(K, a, t);
  }

  /** Colliders for a wall: every span except the doorways, a little thicker than the drawn wall. */
  function solidSpans(K, a, t) {
    const gaps = (a.gaps || []).slice().sort((p, q) => p[0] - q[0]);
    let at = a.from;
    const put = (u0, u1) => {
      if (u1 - u0 < 0.02) return;
      const h = t / 2 + 0.05;
      if (a.axis === "x") K.solid(u0, u1, a.at - h, a.at + h, a.kind || "shop-wall");
      else K.solid(a.at - h, a.at + h, u0, u1, a.kind || "shop-wall");
    };
    gaps.forEach((g) => {
      put(at, g[0]);
      at = g[1];
    });
    put(at, a.to);
  }

  /** Floor slab (top at y = 0) and ceiling slab (underside at `h`) over a rectangle. */
  function slabs(K, r, floorKey, floorColor, ceilColor, h) {
    K.aabb(floorKey, r.x0, -0.2, r.z0, r.x1, 0, r.z1, floorColor);
    K.aabb("plaster", r.x0, h || H, r.z0, r.x1, (h || H) + 0.2, r.z1, ceilColor || 0xf6f0e4);
  }

  /** A canvas texture drawn by `draw(ctx, w, h)`, or the canvas itself for a later redraw. */
  function signCanvas(w, h, draw) {
    const c = P.Canvas.canvas(w, h);
    const ctx = c.getContext("2d");
    draw(ctx, w, h);
    return { canvas: c, ctx, tex: P.Canvas.tex(c, true) };
  }

  /** An unlit sign plane (own material, so it is bright indoors at any hour). */
  function signMesh(sign, w, h) {
    const mat = new THREE.MeshBasicMaterial({
      map: sign.tex,
      transparent: true,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }

  /** A rounded plate with a coloured border and one or two lines of text (nameplates, "Rumah / Home"). */
  function plate(o) {
    return signCanvas(o.w || 256, o.h || 96, function (ctx, w, h) {
      ctx.fillStyle = o.bg || "#fff6e0";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = o.edge || "#2a62c9";
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = o.ink || "#1d2b4a";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold " + (o.px || 44) + "px system-ui, sans-serif";
      ctx.fillText(o.text, w / 2, o.sub ? h * 0.38 : h / 2);
      if (!o.sub) return;
      ctx.font = "600 " + Math.round((o.px || 44) * 0.62) + "px system-ui, sans-serif";
      ctx.fillText(o.sub, w / 2, h * 0.74);
    });
  }

  /** A sign mesh from plate options, placed at local (x, y, z) facing yaw `rot`, w x h metres. */
  function plateAt(group, K, o, x, y, z, w, h, rot) {
    const sign = plate(o);
    const m = signMesh(sign, w, h);
    m.position.set(x + K.ox, y, z + K.oz);
    m.rotation.y = rot || 0;
    group.add(m);
    return m;
  }

  /** The lift's floor display: a dark LED box showing a number and an arrow; `show(n, dir)` redraws it. */
  function floorDisplay(group, K, x, y, z, rot) {
    const sign = signCanvas(128, 96, () => {});
    const m = signMesh(sign, 0.5, 0.38);
    m.position.set(x + K.ox, y, z + K.oz);
    m.rotation.y = rot;
    group.add(m);
    const show = function (n, dir) {
      const c = sign.ctx;
      c.fillStyle = "#14161c";
      c.fillRect(0, 0, 128, 96);
      c.fillStyle = "#ff3b30";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "bold 66px monospace";
      c.fillText(String(n), 64, 50);
      c.font = "bold 26px sans-serif";
      c.fillText(dir > 0 ? "\u25B2" : dir < 0 ? "\u25BC" : "", 108, 22);
      sign.tex.needsUpdate = true;
    };
    show(1, 0);
    return { mesh: m, show };
  }

  /** One sliding door leaf: a metal panel mesh (own Batch bucket, so it can move). */
  function leafMesh(mats, w, h, color) {
    const B = new P.Batch(P.Materials.UV_SCALES, null);
    const steel = color || 0xbfc6cd;
    B.box("plastic", 0, h / 2, 0, w, h, 0.07, steel);
    [0.28, 0.5, 0.72].forEach((f) =>
      B.box("plastic", (f - 0.5) * w, h / 2, 0.037, 0.012, h * 0.96, 0.004, 0x8c949b),
    );
    B.box("plastic", 0, h * 0.06, 0.04, w * 0.96, 0.1, 0.01, 0xa3abb2);
    const mesh = B.build(mats, null)[0];
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = true;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }

  /**
   * A pair of sliding lift doors centred at world (x, z), facing yaw `rot` (0 faces +z), `w` metres of
   * opening and `h` tall. `set(k)`: 0 closed .. 1 fully open. The leaves slide in front of the wall.
   */
  function liftDoors(mats, o) {
    const group = new THREE.Group();
    group.position.set(o.x, o.y || 0, o.z);
    group.rotation.y = o.rot || 0;
    const half = o.w / 2;
    const left = leafMesh(mats, half, o.h, o.color);
    const right = leafMesh(mats, half, o.h, o.color);
    group.add(left, right);
    const set = function (k) {
      const kk = Math.max(0, Math.min(1, k));
      left.position.x = -half / 2 - kk * (half - 0.06);
      right.position.x = half / 2 + kk * (half - 0.06);
      left.position.z = 0.0;
      right.position.z = 0.04;
      group.userData.open = kk;
    };
    set(0);
    return {
      group,
      set,
      get open() {
        return group.userData.open;
      },
    };
  }

  /** The blue beacon over a door: a soft beam, a floor ring and a bobbing gem (unlit, no fog). */
  function beacon(color) {
    const mat = (op) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: op,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      });
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.5, 16, 1, true), mat(0.2));
    beam.position.y = 1.25;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.62, 28), mat(0.65));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    const gem = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.36, 4), mat(0.95));
    gem.rotation.x = Math.PI;
    gem.position.y = 2.25;
    g.add(beam, ring, gem);
    g.userData = { gem, ring };
    return g;
  }

  /** Bob the beacon's gem and breathe its ring (reduced motion: still). */
  function animateBeacon(b, t, still) {
    const k = still ? 0 : Math.sin(t * 3);
    b.userData.gem.position.y = 2.25 + 0.08 * k;
    b.userData.gem.rotation.y = still ? 0 : t * 1.5;
    b.userData.ring.scale.setScalar(1 + 0.08 * k);
  }

  P.HomeKit = {
    H,
    T,
    DOOR_H,
    make,
    wall,
    slabs,
    plate,
    plateAt,
    signMesh,
    signCanvas,
    floorDisplay,
    liftDoors,
    beacon,
    animateBeacon,
  };
})((window.KQ = window.KQ || {}));
