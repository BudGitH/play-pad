/* ============================================================================
 * FILE: vehicle-build.js
 * PURPOSE: Kampung Quest: puts a traced vehicle together (F.VehicleBuild): its layers (vehicle-traced.js) in their
 *          materials (vehicle-mats.js), the wheels on their pivots, the steering wheel, the seats, doors, gates,
 *          stand and the bus's joint (numbers: vehicle-traced-specs.js; movement: vehicle-moving.js).
 *            car / taxi  BYD Seal ("sedan", "taxi"), Toyota Alphard ("mpv"), VW ID. Buzz ("buzz")      lorry  Toyota Dyna
 *            bus         the articulated SG bus                                moto   Suzuki V-Strom 250 SX
 *          Draw calls of a parked car: paint, trim, glass, marks, two front wheels, the rear axle, the ground blob.
 *          Moving parts are cut out of the merged layers only while they move. Local frame as vehicle-meshes.js.
 * BUSINESS CONTEXT: PLAY-032, features/kampung-quest-vehicle-models/ (AC-1 to AC-7).
 * DEPENDENCIES: KQ.Figures.VehicleTraced, VehicleSpecs, VehicleMats, VehicleMoving, VehicleParts,
 *   VehicleTaxiSign; THREE.
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicle-models.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const Mats = () => F.VehicleMats;
  const Moving = () => F.VehicleMoving;
  const Traced = () => F.VehicleTraced;
  const rad = THREE.MathUtils.degToRad;
  /** Which model a body style is; an unknown style is a sedan. */
  const MODEL = { sedan: "seal", taxi: "seal", mpv: "alphard", buzz: "buzz" };
  /** The colour of a vehicle whose spot names none: the reference sheet's own. */
  const FIRST = { car: 0x6782af, buzz: 0xc8bc22, lorry: 0xe8e8e7, bus: 0xa8fc00, moto: 0x0074dc };
  const SECOND = { buzz: 0xeeeeed, lorry: 0xe8e8e7, moto: 0xdadde2 };

  /** A mesh, casting a shadow unless told not to. */
  function mesh(geo, mat, name, shadow) {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.castShadow = shadow !== false;
    return m;
  }

  /** A fresh vehicle record around a group. */
  function record(kind, style) {
    const group = new THREE.Group();
    group.name = "vehicle-" + kind;
    const v = { group, kind, style, wheels: [], pivots: [], steering: null, rolled: 0, seatX: 0 };
    // the record (and its rig) from the scene graph (tests, the game layer); not enumerable, so clone() still works
    Object.defineProperty(group.userData, "vehicle", { value: v, enumerable: false });
    return Object.assign(v, { contacts: [], feet: [], foot: null });
  }

  /** The material of a vehicle's marks; a bus's depends on its paint. */
  const marksOn = (v, color) => Mats().decal(false, v.kind === "bus" ? color : undefined);

  /** The materials of a vehicle by layer. */
  function materials(v, color, color2, low) {
    v.colour = color;
    v.colour2 = color2;
    v.tier = low ? "low" : "hi";
    v.paintMat = Mats().paint(color, v.tier);
    v.trimMat = Mats().trim(color, color2);
    v.mats = {
      paint: v.paintMat,
      trim: v.trimMat,
      glass: Mats().tracedGlass(),
      decal: marksOn(v, color),
      led: Mats().decal(true),
    };
  }

  /** The merged layers as meshes, without the parts in `mask` (they get meshes of their own). */
  function addLayers(v, set, mask, o) {
    const low = o.low;
    v.geoSet = set;
    v.mask = mask;
    v.layers = [];
    const marks = Traced().decals && !o.plain;
    Traced().LAYERS.forEach(function (layer) {
      const g = set.variant(layer, mask);
      if (!g || (!marks && (layer === "decal" || layer === "led"))) return;
      // one shadow draw on the low tier: the trim has the roof, the floor and the bed
      const solid = layer === "trim" || (layer === "paint" && !low);
      const m = mesh(g, v.mats[layer], layer === "paint" ? "body" : layer, solid);
      if (layer === "decal" || layer === "led") m.renderOrder = 1;
      m.userData.layer = layer;
      v.layers.push(m);
      v.group.add(m);
    });
  }

  /** Put a wheel (or an axle) on a parent; a steering one turns with its pivot. */
  function addWheel(v, parent, geo, at, opts) {
    const o = opts || {};
    const pivot = new THREE.Group();
    pivot.position.set(at[0], at[1], at[2]);
    // the body's shadow is enough; wheels would double the shadow pass
    const wheel = mesh(geo, o.mat || Mats().sharedTrim(), "wheel", false);
    pivot.add(wheel);
    parent.add(pivot);
    v.wheels.push(wheel);
    if (o.steers) v.pivots.push(pivot);
    // where each tyre touches the ground, in the pivot's frame (an axle mesh has a tyre on each side)
    (o.sides || [0]).forEach((x) => v.feet.push({ pivot, at: [x, -at[1], 0] }));
    return pivot;
  }

  /** The four wheels: each front one on its own pivot, the rear pair as one mesh on `rear` (the bus's rear section). */
  function addAxles(v, set, rear) {
    const front = set.wheels.F.at;
    const back = set.wheels.R.at;
    const [x, r, z] = front[0];
    v.wheelR = r;
    v.track = x;
    [-1, 1].forEach((s) =>
      addWheel(v, v.group, set.wheel("F", s), [s * x, r, z], { steers: true }),
    );
    const [bx, br, bz] = back[0];
    v.rearTrack = bx;
    v.axle = addWheel(v, rear || v.group, set.axle("R"), [0, br, bz - (v.jointZ || 0)], {
      sides: [-bx, bx],
    });
    v.contacts = [
      { fwd: z, lat: -x },
      { fwd: z, lat: x },
      { fwd: bz, lat: -bx },
      { fwd: bz, lat: bx },
    ];
  }

  /**
   * The driver's wheel: `v.steering` turns about its column (rotation.z > 0 = to the left); the rim is the merged
   * layer's own triangles, shown apart from it while somebody drives.
   */
  function addSteering(v, set, spec, side) {
    const t = rad(spec.wheel.tilt - 180);
    const column = new THREE.Group();
    const hub = [spec.hip[1] + spec.wheel.hub[0], spec.hip[2] + spec.wheel.hub[1]];
    column.position.set(spec.hip[0] * side, hub[0], hub[1]);
    column.rotation.x = t;
    v.steering = new THREE.Group();
    v.steering.name = "steering";
    const rim = mesh(set.part("trim", Traced().BIT.steer), v.trimMat, "steering-rim", false);
    rim.rotation.x = -t;
    rim.position
      .copy(column.position)
      .negate()
      .applyAxisAngle(new THREE.Vector3(1, 0, 0), -t);
    v.steering.add(rim);
    v.steering.visible = false;
    column.add(v.steering);
    v.group.add(column);
    v.seatX = column.position.x;
  }

  /** The seat a car door serves: a front door the one beside it, a rear one the nearest rear seat on its side. */
  function doorSeat(k, driverDoor, seats) {
    if (k < 2) return k === driverDoor ? 0 : 1;
    const left = k === 3;
    return seats.findIndex((s, i) => i > 1 && s.pos[0] > 0 === left);
  }

  /** A car's or lorry's doors for the rig: [front right, front left, rear right, rear left]. */
  function doorList(spec, seats, side) {
    const out = [];
    [spec.doors.front, spec.doors.rear].forEach(function (d, row) {
      if (!d) return;
      [-1, 1].forEach(function (s, i) {
        const k = row * 2 + i;
        const [x, z] = d.hinge || [0, 0];
        out.push({
          bit: 1 << k,
          side: s > 0 ? "L" : "R",
          sx: s,
          seat: doorSeat(k, side > 0 ? 1 : 0, seats),
          hinge: [x * s, 0, z],
          kind: d.slide ? "slide" : "hinge",
          angle: rad(d.angle || 0),
          slide: d.slide,
        });
      });
    });
    return out;
  }

  /** The shared last steps of a four-wheeler: footprint, ground shadow, rig. */
  function finish(v, spec, seats, doors) {
    v.spec = spec;
    v.foot = spec.foot;
    const blob = F.VehicleParts.blob(spec.foot.hw * 2 + 0.5, spec.foot.hl * 2 + 0.5);
    blob.position.z = spec.foot.mid;
    v.group.add(blob);
    Moving().attach(v, { seats, doors, exhaust: spec.exhaust, fuel: spec.fuel, gates: spec.gates });
    return v;
  }

  /** Build a car or the lorry. */
  function fourWheels(kind, name, style, color, o) {
    const spec = F.VehicleSpecs[name];
    const side = o.lhd ? 1 : -1;
    const set = Traced().set(name, o);
    const v = record(kind, style);
    materials(v, color, o.color2 === undefined ? SECOND[name] || SECOND[kind] : o.color2, o.low);
    addLayers(v, set, 0, o);
    addSteering(v, set, spec, side);
    addAxles(v, set);
    const seats = F.VehicleSpecs.seats(name, side);
    return finish(v, spec, seats, doorList(spec, seats, side));
  }

  /** Build a car of a body style. */
  function car(color, o) {
    const style = MODEL[o.style] ? o.style : "sedan";
    const v = fourWheels(
      "car",
      MODEL[style],
      style,
      color === undefined ? FIRST[style] || FIRST.car : color,
      o,
    );
    if (style === "taxi") {
      const sign = mesh(F.VehicleTaxiSign.geometry(), v.trimMat, "taxi-sign", false);
      sign.position.set(0, 1.44, -0.3);
      v.group.add(sign);
    }
    return v;
  }

  /** Build the lorry. */
  const lorry = (color, o) =>
    fourWheels("lorry", "dyna", "lorry", color === undefined ? FIRST.lorry : color, o);

  /**
   * Build the bus: its rear section hangs on a joint that bends in a turn, its front door has two leaves. For a
   * left-hand-drive country (`o.lhd`) it is mirrored, door and all, and has no lettering.
   */
  function bus(color, o) {
    const spec = F.VehicleSpecs.bus;
    const side = o.lhd ? 1 : -1;
    const set = Traced().set("bus", o);
    const v = record("bus", "bus");
    materials(v, color === undefined ? FIRST.bus : color, undefined, o.low);
    addLayers(v, set, 0, { low: o.low, plain: o.plain || o.lhd });
    addSteering(v, set, spec, side);
    v.jointZ = (spec.joint.from + spec.joint.to) / 2;
    v.rear = new THREE.Group();
    v.rear.name = "rear-section";
    v.rear.position.z = v.jointZ;
    v.group.add(v.rear);
    addAxles(v, set, v.rear);
    const seats = F.VehicleSpecs.seats("bus", side);
    const leaf = (part) => ({
      bit: Traced().BIT[part],
      sx: -side,
      hinge: [-side * spec.leaves[part].hinge[0], 0, spec.leaves[part].hinge[1]],
      angle: rad(spec.leaves[part].angle),
    });
    // everybody uses the front door, the driver too
    const door = {
      side: o.lhd ? "R" : "L",
      sx: -side,
      seat: 0,
      kind: "fold",
      leaves: [leaf("door1"), leaf("door3")],
    };
    return finish(v, spec, seats, [door]);
  }

  /** A two-wheeler's front end: the fork, bars and front wheel turn about the raked steering head. */
  function addFork(v, set, spec) {
    const rake = rad(spec.rake);
    const head = new THREE.Group();
    head.position.set(0, spec.head[0], spec.head[1]);
    head.rotation.x = -rake;
    const column = new THREE.Group();
    const front = new THREE.Group();
    front.rotation.x = rake;
    front.position
      .set(0, -spec.head[0], -spec.head[1])
      .applyAxisAngle(new THREE.Vector3(1, 0, 0), rake);
    addPart(v, front, Traced().BIT.fork, "fork");
    head.add(column);
    column.add(front);
    v.group.add(head);
    v.pivots.push(column);
    v.front3 = front;
    addWheel(v, front, set.wheel("F", 1), set.wheels.F.at[0], { mat: v.trimMat });
    // the steering axis meets the ground ahead of the tyre: the contact swings about that point
    const ground = spec.head[1] + spec.head[0] * Math.tan(rake);
    v.fork = { z: ground, reach: set.wheels.F.at[0][2] - ground };
  }

  /** The triangles of some parts as meshes of their own on a group, one for each layer that has any. */
  function addPart(v, parent, bits, name) {
    ["trim", "paint"].forEach(function (layer) {
      const g = v.geoSet.part(layer, bits);
      if (!g) return;
      const m = mesh(g, v.mats[layer], name, false);
      Object.assign(m.userData, { layer, part: bits });
      parent.add(m);
    });
  }

  /**
   * Build a two-wheeler: the body, the front end on its raked head, two wheels, the side stand.
   * @param {object} v its record @param {string} name the model @param {number} color @param {object} o build options
   */
  function twoWheels(v, name, color, o) {
    const spec = F.VehicleSpecs[name];
    const set = Traced().set(name, { low: o.low });
    const { BIT } = Traced();
    materials(v, color, o.color2 === undefined ? SECOND[v.kind] : o.color2, o.low);
    addLayers(v, set, BIT.fork | BIT.stand, o);
    addFork(v, set, spec);
    const back = set.wheels.R.at[0];
    addWheel(v, v.group, set.wheel("R", 1), back, { mat: v.trimMat });
    v.wheelR = back[1];
    v.contacts = [
      { fwd: set.wheels.F.at[0][2], lat: 0 },
      { fwd: back[2], lat: 0 },
    ];
    v.stand = new THREE.Group();
    v.stand.position.fromArray(spec.stand.at);
    addPart(v, v.stand, BIT.stand, "stand");
    v.stand.children.forEach((leg) => leg.position.copy(v.stand.position).negate());
    v.group.add(v.stand);
    finish(v, spec, F.VehicleSpecs.seats(name, -1), []);
    Moving().motorcycle(v, spec, color);
    return v;
  }

  /** Build the motorcycle. */
  const moto = (color, o) =>
    twoWheels(record("moto", "moto"), "vstrom", color === undefined ? FIRST.moto : color, o);

  /** Give a built vehicle another body colour (a traffic car on its next trip), and another second colour if given. */
  function repaint(v, color, color2) {
    if (v.layers && color2 !== undefined) {
      v.colour2 = color2;
      v.trimMat.userData.uPaintB.value.set(color2);
      v.fade = null; // the see-through roof is made again in the new colours
    }
    if (!v.layers || color === undefined || color === v.colour) return;
    const old = v.paintMat;
    const marks = v.mats.decal;
    v.colour = color;
    v.paintMat = v.mats.paint = Mats().paint(color, v.tier);
    v.trimMat.userData.uPaintA.value.set(color);
    v.mats.decal = marksOn(v, color);
    v.group.traverse(function (m) {
      if (m.material === old) m.material = v.paintMat;
      else if (m.material === marks) m.material = v.mats.decal;
    });
    v.fade = null;
  }

  F.VehicleBuild = {
    car,
    lorry,
    bus,
    moto,
    twoWheels,
    record,
    repaint,
    STYLES: Object.keys(MODEL),
  };
})((window.KQ = window.KQ || {}));
