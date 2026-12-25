/* ============================================================================
 * FILE: markers.js
 * PURPOSE: World markers: a tall floating beacon over the mission target (pink) and over the
 *          mosque when a prayer is due (green), a dotted footprint trail along the walk path to the
 *          mosque, and the star above mission givers. Also lists minimap markers.
 * BUSINESS CONTEXT: AC-11 (a world marker for the active mission), AC-7/AC-8 (guidance arrow to
 *   the mosque while a prayer is due), AC-15 (reduced motion: no bob / pulse; footprints appear
 *   at once and stay still).
 * DEPENDENCIES: THREE, util.js, pathing.js. Materials are unlit (toneMapped false).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const TRAIL_MAX = 26;

  /** Unlit, translucent, fog-free material so beacons read clearly at any time of day. */
  function beaconMaterial(color, opacity) {
    return new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
  }

  /**
   * Build a beacon: a tall see-through beam, a ground ring and a floating gem, all in one colour.
   */
  function makeBeacon(color) {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 9, 18, 1, true),
      beaconMaterial(color, 0.22),
    );
    beam.position.y = 4.5;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 28), beaconMaterial(color, 0.6));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), beaconMaterial(color, 0.95));
    gem.position.y = 2.6;
    g.add(beam, ring, gem);
    g.userData = { gem, ring, beam };
    g.visible = false;
    return g;
  }

  /** How far the middle of the star is above the head (m). */
  const STAR_GAP = 0.36;

  /** How many arrows the way on the ground can have (nav-guide.js uses fewer). */
  const WAY_MAX = 16;

  /** The arrows of the way on the ground: flat chevrons, one draw call, empty at first. */
  function makeWay(scene) {
    const v = [0, 0.8, 0.46, -0.05, 0.46, -0.6, 0, 0.2, -0.46, -0.6, -0.46, -0.05];
    const pos = [];
    for (let i = 0; i < v.length; i += 2) pos.push(v[i], 0, v[i + 1]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex([0, 1, 3, 1, 2, 3, 0, 3, 5, 5, 3, 4]);
    const mat = beaconMaterial(0xffffff, 0.92);
    mat.side = THREE.DoubleSide;
    const mesh = new THREE.InstancedMesh(geo, mat, WAY_MAX);
    mesh.name = "wayArrows";
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    return mesh;
  }

  /** Lay the way's arrows: `way` = { color, big (at the wheel), list: [{x, z, yaw}] }, or null to clear. */
  function showWay(M, way, heightAt) {
    const list = way ? way.list.slice(0, WAY_MAX) : [];
    M.way.count = list.length;
    M.way.visible = list.length > 0;
    if (!list.length) return;
    M.way.material.color.set(way.color);
    list.forEach(function (d, i) {
      DUMMY.position.set(d.x, heightAt(d.x, d.z) + 0.07, d.z);
      DUMMY.rotation.set(0, d.yaw, 0);
      DUMMY.scale.setScalar(way.big ? 2.4 : 1);
      DUMMY.updateMatrix();
      M.way.setMatrixAt(i, DUMMY.matrix);
    });
    DUMMY.scale.setScalar(1);
    M.way.instanceMatrix.needsUpdate = true;
  }

  /** Draw the gold star canvas texture used above mission givers. */
  function starTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d");
    ctx.translate(32, 33);
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 ? 11 : 26;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = "#f6c945";
    ctx.strokeStyle = "#7a4d00";
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  /**
   * Create the instanced footprint mesh (capped at TRAIL_MAX prints) added to the scene, empty at
   * first.
   */
  function makeTrail(scene) {
    const geo = new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2).scale(1, 1, 1.5);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x30d158,
      transparent: true,
      opacity: 0.85,
      toneMapped: false,
      depthWrite: false,
      fog: false,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, TRAIL_MAX);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    return mesh;
  }

  /**
   * Build the marker set: mission (pink), mosque (green) and hawker-centre (amber) beacons, the
   * footprint trail and the giver-star store.
   */
  function create(scene) {
    const M = {
      mission: makeBeacon(0xff6b85),
      mosque: makeBeacon(0x30d158),
      food: makeBeacon(0xff9f0a),
      goto: makeBeacon(0x38bdf8), // the "go here" place picked on the full map (blue; the mission stays pink)
      trail: makeTrail(scene),
      way: makeWay(scene),
      starTex: starTexture(),
      trailPts: [],
      time: 0,
      stars: {},
    };
    scene.add(M.mission, M.mosque, M.food, M.goto);
    return M;
  }

  /** A gold star sprite above an NPC (cached per id). */
  function starFor(M, agent) {
    if (M.stars[agent.id]) return M.stars[agent.id];
    const mat = new THREE.SpriteMaterial({
      map: M.starTex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(0.42, 0.42, 1);
    spr.userData.up = G.Greetings.castHead(agent) + STAR_GAP;
    spr.position.y = spr.userData.up;
    spr.visible = false;
    agent.group.add(spr);
    M.stars[agent.id] = spr;
    return spr;
  }

  /**
   * Show a beacon at a position (bobbing and pulsing unless motion is reduced), or hide it when
   * there is none. With `hero` given its beam grows with the distance: seen over the roofs from far, slim close by.
   */
  function placeBeacon(beacon, pos, y, t, still, hero) {
    if (!pos) {
      beacon.visible = false;
      return;
    }
    beacon.visible = true;
    beacon.position.set(pos.x, y, pos.z);
    const u = beacon.userData;
    u.gem.position.y = 2.6 + (still ? 0 : Math.sin(t * 2.4) * 0.15);
    u.gem.rotation.y = still ? 0 : t * 1.6;
    const s = still ? 1 : 1 + Math.sin(t * 3) * 0.08;
    u.ring.scale.set(s, s, 1);
    const far = hero ? Math.hypot(pos.x - hero.x, pos.z - hero.z) : 0;
    const wide = U.clamp(far / 25, 1, 4);
    const tall = U.clamp(far / 18, 1, 5);
    u.beam.scale.set(wide, tall, wide);
    u.beam.position.y = 4.5 * tall;
  }

  const DUMMY = new THREE.Object3D();

  /**
   * Lay footprints along the path points at even spacing, each turned to face the walking
   * direction.
   */
  function setTrail(M, pts) {
    M.trailPts = pts || [];
    const out = [];
    for (let i = 1; i < M.trailPts.length; i += 1) {
      const a = M.trailPts[i - 1];
      const b = M.trailPts[i];
      const len = U.dist(a.x, a.z, b.x, b.z);
      for (let d = 0.8; d < len; d += 1.7)
        out.push({
          x: a.x + ((b.x - a.x) * d) / len,
          z: a.z + ((b.z - a.z) * d) / len,
          yaw: Math.atan2(b.x - a.x, b.z - a.z),
        });
    }
    return out;
  }

  /** Lay footprints along `pts` (hero-to-goal waypoints); pass null to clear. */
  function showTrail(M, pts, heightAt) {
    const dots = pts ? setTrail(M, pts).slice(0, TRAIL_MAX) : [];
    dots.forEach(function (d, i) {
      DUMMY.position.set(d.x, heightAt(d.x, d.z) + 0.05, d.z);
      DUMMY.rotation.set(0, d.yaw, 0);
      DUMMY.updateMatrix();
      M.trail.setMatrixAt(i, DUMMY.matrix);
    });
    M.trail.count = dots.length;
    M.trail.instanceMatrix.needsUpdate = true;
  }

  /**
   * Per-frame: animate beacons, pulse the footprints and bob the giver stars (all still under
   * reduced motion).
   */
  function update(M, dt, view) {
    M.time += dt;
    const still = view.reduced;
    placeBeacon(M.mission, view.mission, view.missionY || 0, M.time, still, view.hero);
    placeBeacon(M.mosque, view.mosque, view.mosqueY || 0, M.time, still);
    placeBeacon(M.food, view.food, view.foodY || 0, M.time, still);
    placeBeacon(M.goto, view.goto, view.gotoY || 0, M.time, still, view.hero);
    M.trail.material.opacity = still ? 0.8 : 0.55 + Math.sin(M.time * 4) * 0.3;
    Object.keys(M.stars).forEach(function (id) {
      const spr = M.stars[id];
      spr.position.y = spr.userData.up + (still ? 0 : Math.sin(M.time * 2.2 + id.length) * 0.06);
    });
  }

  G.Markers = { create, update, showTrail, showWay, starFor };
})((window.KQ = window.KQ || {}));
