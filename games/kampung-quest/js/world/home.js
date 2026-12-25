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

  /** The model sets of the inside. */
  const SETS = ["lift", "corr", "home"];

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
        pillowTop: 0.695,
        heading: Math.PI / 2,
      }),
      desk: deskOf(K),
      liftCall: w(S.liftCall),
      button: w(S.button),
      leave: w(S.leave),
      sink: sinkOf(K),
    };
  }

  /** The chair at the child's desk, as a seat (model "desk_chair"). */
  function deskOf(K) {
    const { x, z } = Plan().SPOTS.desk;
    const table = Object.assign(K.world(x, -0.42), { top: 0.745 });
    const fit = { y: 0.46, heading: 0, kind: "chair", back: 0.155, front: 0.21 };
    return Object.assign(K.world(x, z), fit, { table });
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

  /** The storey's number on the parapet opposite the lift: what one sees when the doors open. Returns `show(n)`. */
  function storeySign(home) {
    const draw = function (c, n) {
      c.clearRect(0, 0, 160, 160);
      c.fillStyle = "#1f2a4d";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "bold 118px system-ui, sans-serif";
      c.fillText(String(n), 80, 70);
      c.font = "600 28px system-ui, sans-serif";
      c.fillText("storey", 80, 142);
    };
    const sign = Kit().signCanvas(160, 160, (c) => draw(c, home.topFloor));
    const m = Kit().signMesh(sign, 0.62, 0.62);
    m.position.set(home.origin.x - 0.3, 0.46, home.origin.z + Plan().CORR.z1 - 0.012);
    m.rotation.y = Math.PI;
    home.group.add(m);
    return function (n) {
      draw(sign.ctx, n);
      sign.tex.needsUpdate = true;
    };
  }

  /** The lift of the landing: doors, displays, buttons, and the sign one sees through the open doors. */
  function buildLift(home) {
    const { x, z } = home.origin;
    const at = { x, y: 0, z: z + Plan().LIFT_Z, car: true, name: home.street.name };
    home.doors = P.HomeLift.moving(
      home.group,
      Object.assign(at, { floors: home.street.floors, color: home.doorColor }),
    );
    home.storey = storeySign(home);
    showFloor(home, home.topFloor, 0);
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
    buildLift(home);
    const blanket = blanketMesh(home.mats, K, home.kind === "makkah" ? 0x3f7fb5 : 0x4a86c5);
    const beacon = Kit().beacon(0x2f8cff);
    beacon.position.set(8.6 + ox, 0, 1.0 + oz);
    home.group.add(blanket, beacon);
    Object.assign(home, { blanket, beacon });
    home.sleepLook = (on) => {
      blanket.visible = on;
      home.made.forEach((m) => (m.visible = !on));
    };
    home.plants = K.plants; // world positions of every potted plant (a test keeps the doors clear of them)
    home.spots = spotsOf(K);
    home.spots.meal = mealOf(K, style.MEAL);
    home.inside = interactablesOf(home.spots);
    home.liftBlock = {
      minX: ox - 0.6,
      maxX: ox + 0.6,
      minZ: oz - 0.1,
      maxZ: oz + 0.1,
      kind: "prop",
    };
    home.colliders.push(home.liftBlock);
    home.cut = P.HomeCut.apply(home.group);
    home.built = true;
    return home;
  }

  /** Show the storey (its direction, the storeys whose buttons are lit) on the lift's displays, the panel and the landing. */
  function showFloor(home, n, dir, lit) {
    if (n !== home.floor) home.storey(n);
    home.floor = n;
    home.doors.show(n, dir, lit);
    if (home.beacon) home.beacon.visible = n === home.topFloor;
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
      floor: 0,
      doorColor: o.doorColor,
    };
    home.group.name = "home:" + o.kind;
    home.group.visible = false;
    o.scene.add(home.group);
    home.build = () => (home.built ? home : buildSet(home));
    home.setVisible = (v) => (home.group.visible = Boolean(v));
    home.setCut = (on) => home.cut && (home.cut.uCut.value = on ? 1 : 0);
    home.aimCut = (pos, yaw) => home.cut && P.HomeCut.aim(home.cut, pos, yaw);
    home.showFloor = (n, dir, lit) => showFloor(home, n, dir, lit);
    const files = SETS.map(KQ.Files.envFile);
    /** Fetch the models of the inside (they are not needed at the start of the game), again if that failed before. */
    home.fetch = () => files.forEach(KQ.Files.retry);
    /** Is the fetching over? Then `whole()` tells whether all of them came. */
    home.ready = function () {
      files.forEach(KQ.Files.load);
      return files.every(KQ.Files.settled);
    };
    home.whole = () => files.every(KQ.Files.has);
    home.update = (t, still) => home.built && Kit().animateBeacon(home.beacon, t, still);
    return home;
  }

  P.Home = { create };
})((window.KQ = window.KQ || {}));
