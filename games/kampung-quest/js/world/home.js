/* ============================================================================
 * FILE: home.js
 * PURPOSE: The hero's home as a world object (KQ.WorldParts.Home.create): ONE interior set (lift car,
 *          common corridor, furnished flat) built lazily, on first visit, at an off-map origin far from
 *          the street, plus the lift doors, floor display, door beacon and blanket that move. The
 *          street side (a lobby lift, with its own doors) is handed in by the world that owns it.
 * BUSINESS CONTEXT: PLAY-016 H1-H4 (a realistic home trip). The set owns its colliders (added to the
 *   world's list only while the hero is inside) and casts / receives no shadows, so the ceiling cannot
 *   shade its own rooms (Lighting.indoor).
 * DEPENDENCIES: home-kit.js, home-plan.js, home-hdb.js / home-makkah.js, geo.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Plan = () => P.HomePlan;
  const Kit = () => P.HomeKit;

  /** Public spots in world coordinates from the plan's local ones. */
  function spotsOf(K) {
    const S = Plan().SPOTS;
    const w = (s, y) => Plan().world(K, s, y);
    return {
      carIn: w(S.carIn),
      carDoor: w(S.carDoor),
      lobby: w(S.lobby),
      flatDoorOut: w(S.flatDoorOut, 0),
      flatIn: w(S.flatIn),
      bedStand: Object.assign(w(S.bedStand), { heading: -Math.PI / 2 }),
      wardrobe: Object.assign(w(S.wardrobe), { heading: Math.PI / 2 }),
      bedLie: Object.assign(w({ x: 3.5, z: S.bed.z }, 0.55), { heading: Math.PI / 2 }),
      // the bed as a body is fitted to it (F.SeatFit.lie): where the head rests (the pillow's centre 3.04, 9 cm on towards
      // the foot so the shoulders clear the pillow's edge), the mattress and pillow tops (home-furn.js bedding)
      bed: Object.assign(w({ x: 3.13, z: S.bed.z }, 0), {
        top: 0.57,
        pillowTop: 0.665,
        heading: Math.PI / 2,
      }),
      liftCall: w(S.liftCall),
      leave: w(S.leave),
      sink: sinkOf(K),
    };
  }

  /** The bathroom sink's water point in world coordinates: where to stand, the facing, the spout. */
  function sinkOf(K) {
    const k = P.HomeBath.SINK;
    const at = K.world(k.x, k.z);
    const tip = K.world(k.spout.x, k.spout.z);
    return {
      x: at.x,
      z: at.z,
      y: 0,
      heading: k.heading,
      spout: { x: tip.x, y: k.spout.y, z: tip.z },
    };
  }

  /** The meal places of the style in world coordinates: every seat knows its table, the cook's spot, the cushions. */
  function mealOf(K, m) {
    const w = (s) => ({ x: s.x + K.ox, z: s.z + K.oz });
    const table = Object.assign(w(m.table), { top: m.table.top });
    const seat = (s) => Object.assign({}, s, w(s), { table });
    return {
      table,
      seats: m.seats.map(seat),
      sofa: m.sofa.map(seat),
      cushion: m.cushion.map(seat),
      kitchen: Object.assign({}, m.kitchen, w(m.kitchen)),
      extras: m.extras,
    };
  }

  /** The interactables inside the home (ids understood by interact.js / action-words.js). */
  function interactablesOf(sp) {
    const at = (s) => new THREE.Vector3(s.x, 0, s.z);
    return [
      { id: "home_lift_down", poi: "home", pos: at(sp.liftCall), label: "Take the lift down" },
      { id: "home_leave", poi: "home", pos: at(sp.leave), label: "Leave home" },
      { id: "home_bed", poi: "home", pos: at(sp.bedStand), label: "Sleep" },
      { id: "home_wardrobe", poi: "home", pos: at(sp.wardrobe), label: "Open your wardrobe" },
      { id: "home_eat", poi: "home", pos: at(sp.meal.table), label: "Eat", range: 2.9 },
      {
        id: "home_wudu",
        poi: "home",
        pos: at(sp.sink),
        label: "Take wudu",
        range: 1.5,
        water: { side: "any", heading: sp.sink.heading, spout: sp.sink.spout },
      },
    ];
  }

  /** Switch off shadows on every mesh of the set (the room is lit by the indoor rig). */
  function noShadows(meshes) {
    meshes.forEach((m) => {
      m.castShadow = false;
      m.receiveShadow = false;
    });
  }

  /** Smooth 0..1 ramp between a and b. */
  const smooth = (a, b, v) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  /**
   * The sleeping duvet: a plane the size of the mattress (16 x 10 cells) from the chest line to the foot of the
   * bed, lying a hair above the mattress with a smooth bump along the body's centre line, the edges draped down.
   */
  function sleepDuvetGeo(len, wid) {
    const g = new THREE.PlaneGeometry(len, wid, 16, 10);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let v = 0; v < p.count; v += 1) {
      const u = (p.getX(v) + len / 2) / len; // 0 at the chest line, 1 at the foot
      const dz = p.getZ(v);
      const bump =
        0.34 * Math.exp(-(dz * dz) / (2 * 0.2 * 0.2)) * smooth(0, 0.08, u) * (1 - 0.35 * u);
      const drape = 0.12 * smooth(wid / 2 - 0.1, wid / 2, Math.abs(dz)) + 0.12 * smooth(0.92, 1, u);
      p.setY(v, 0.02 + bump - drape);
    }
    g.computeVertexNormals();
    return g.toNonIndexed();
  }

  /** The sleeping duvet mesh (the made-up bed hides while it shows). */
  function blanketMesh(mats, K, color) {
    const B = new P.Batch(P.Materials.UV_SCALES, null);
    const len = 1.52;
    const wid = 1.27;
    const geo = sleepDuvetGeo(len, wid);
    P.HomeSoft.put({ B, ox: 0, oz: 0 }, "paint", geo, { x: 0, y: 0, z: 0 }, color, { tint: 0.08 });
    const m = B.build(mats, null)[0];
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = true;
    m.position.set(4.12 + K.ox, 0.57, Plan().SPOTS.bed.z + K.oz);
    m.visible = false;
    return m;
  }

  /** The lift's lit button panel on the car's east wall: numbered round buttons, 7 lit for the home floor. */
  function carPanel(group, K) {
    const sign = Kit().signCanvas(96, 192, function (c, w, h) {
      c.fillStyle = "#1c1f24";
      c.fillRect(0, 0, w, h);
      c.font = "bold 30px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      for (let i = 0; i < 8; i += 1) {
        const x = 26 + (i % 2) * 44;
        const y = 150 - Math.floor(i / 2) * 42;
        c.fillStyle = i === 6 ? "#ffcf5a" : "#d9dde2";
        c.beginPath();
        c.arc(x, y, 16, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#1c1f24";
        c.fillText(String(i + 1), x, y + 1);
      }
    });
    const m = Kit().signMesh(sign, 0.3, 0.6);
    m.position.set(1.18 + K.ox, 1.25, -0.5 + K.oz);
    m.rotation.y = -Math.PI / 2;
    group.add(m);
  }

  /** Build the interior set into `home.group` (once). */
  function buildSet(home) {
    const style = home.kind === "makkah" ? P.HomeMakkah : P.HomeHdb;
    const K = Kit().make(home.origin, home.colliders);
    Plan().build(K, style.STYLE);
    style.dress(K, home.group);
    noShadows(K.B.build(home.mats, home.group));
    home.made = K.made ? K.made.build(home.mats, home.group) : [];
    noShadows(home.made);
    P.HomeSoft.shadows(K, home.group);
    const ox = K.ox;
    const oz = K.oz;
    const doors = Kit().liftDoors(home.mats, { x: ox, z: oz + 0.02, rot: 0, w: 2.2, h: 2.15 });
    const inner = Kit().floorDisplay(home.group, K, 0, 2.3, -0.08, Math.PI);
    const outer = Kit().floorDisplay(home.group, K, 0, 2.35, 0.1, 0);
    carPanel(home.group, K);
    const blanket = blanketMesh(home.mats, K, home.kind === "makkah" ? 0x3f7fb5 : 0x4a86c5);
    const beacon = Kit().beacon(0x2f8cff);
    beacon.position.set(8.6 + ox, 0, 1.0 + oz);
    home.group.add(doors.group, blanket, beacon);
    Object.assign(home, { doors, displays: [inner, outer], blanket, beacon });
    home.sleepLook = (on) => {
      blanket.visible = on;
      home.made.forEach((m) => (m.visible = !on));
    };
    home.plants = K.plants; // world positions of every potted plant (a test keeps the doors clear of them)
    home.spots = spotsOf(K);
    home.spots.meal = mealOf(K, style.MEAL);
    home.inside = interactablesOf(home.spots);
    home.liftBlock = {
      minX: ox - 1.25,
      maxX: ox + 1.25,
      minZ: oz - 0.1,
      maxZ: oz + 0.1,
      kind: "prop",
    };
    home.colliders.push(home.liftBlock);
    home.cut = P.HomeCut.apply(home.group);
    home.built = true;
    return home;
  }

  /** Show the floor number (and direction) on both displays. */
  function showFloor(home, n, dir) {
    home.floor = n;
    home.displays.forEach((d) => d.show(n, dir));
  }

  /**
   * A home. `o`: { kind: "hdb" | "makkah", mats (the world's material catalogue), scene, origin: {x, z},
   * floors: the top floor shown on the display, street: the lobby lift (see game/home.js) }.
   */
  function create(o) {
    const home = {
      kind: o.kind,
      mats: o.mats,
      origin: o.origin,
      topFloor: o.topFloor || 7,
      street: o.street, // the lift in use; `streets`: every lift that leads here, by its action id
      streets: o.streets || { home_door: o.street },
      group: new THREE.Group(),
      colliders: [],
      built: false,
      floor: 1,
    };
    home.group.name = "home:" + o.kind;
    home.group.visible = false;
    o.scene.add(home.group);
    home.build = () => (home.built ? home : buildSet(home));
    home.setVisible = (v) => (home.group.visible = Boolean(v));
    home.setCut = (on) => home.cut && (home.cut.uCut.value = on ? 1 : 0);
    home.aimCut = (pos, yaw) => home.cut && P.HomeCut.aim(home.cut, pos, yaw);
    home.showFloor = (n, dir) => showFloor(home, n, dir);
    home.update = (t, still) => home.built && Kit().animateBeacon(home.beacon, t, still);
    return home;
  }

  P.Home = { create };
})((window.KQ = window.KQ || {}));
