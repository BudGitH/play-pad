/* ============================================================================
 * FILE: vehicle-meshes.js
 * PURPOSE: Kampung Quest: the vehicles as the game uses them (F.Vehicles): one call builds any kind, one animates it.
 *            build(kind, colourHex, {style, color2, lhd, low}) -> { group, kind, style, seatX, wheels, pivots, rig ... }
 *            animate(v, dt, speed, steer, heading)  wheels roll, the front end steers, the bus bends, auto lamps
 *            suspend(v, off)     each tyre stands on its own ground (AC-P11)
 *            setOccupied(v, on)  somebody drives: the wheel turns, the roof fades, the stand goes up
 *            rest(v)             everything straight again (it was put back in its parking place)
 *            repaint(v, colour, second)  other colours
 *            SEAT[kind]          where the hero sits (local y of the figure's origin, local z)
 *          kind: "car" | "bike" | "moto" | "lorry" | "bus". A car's style is sedan | taxi | mpv | buzz, a bike's bike | mobot; `lhd` puts the driver
 *          on the left (Saudi Arabia drives on the right, Singapore on the left). Cars, lorry, bus and motorcycle are
 *          the traced models (vehicle-build.js), so is the folding e-bike
 *          (vehicle-ebike.js); the city bicycle is drawn in code (vehicle-two-wheel-geo.js).
 *          Geometries and materials are cached and shared. Each record also carries `contacts` (where the tyres touch
 *          the ground, {fwd, lat}, for Sim.Vehicle.groundPose: AC-P11) and `foot` (the body's footprint {mid, hl, hw},
 *          the parked collider: AC-P12). Local frame: the vehicle faces +z, its left is +x, the origin is on the
 *          ground in the middle of the wheelbase.
 * BUSINESS CONTEXT: AC-H6, the realism pass (features/kampung-quest-playability/) and the traced models (PLAY-032).
 * DEPENDENCIES: KQ.Figures.VehicleBuild, VehicleMoving, VehicleRig, VehicleTwoWheel, VehicleSpecs, VehicleMats.
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicles-all.spec.mjs tests/kampung-quest-vehicle-models.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const TW = () => F.VehicleTwoWheel;
  const Mats = () => F.VehicleMats;
  const Rig = () => F.VehicleRig;
  const Moving = () => F.VehicleMoving;
  const Build = () => F.VehicleBuild;
  const rad = THREE.MathUtils.degToRad;
  /** The bicycle's wheel radius, and how far its bar turns. */
  const BIKE = { r: 0.28, lock: 0.35 };
  /** How far the steering wheel turns at full lock (radians). */
  const WHEEL_TURN = 1.25;

  /**
   * The figure's origin when seated: the seat's top minus the drop to the thighs (see F.seatDrop), and its z. The
   * traced vehicles' own seats come from their specs.
   */
  function seatTable() {
    const at = (name) => {
      const { pos } = F.VehicleSpecs.seats(name, -1)[0];
      return { y: pos[1], z: pos[2] };
    };
    return {
      car: at("seal"),
      bike: { y: 0.2, z: -0.1 },
      moto: at("vstrom"),
      lorry: at("dyna"),
      bus: at("bus"),
    };
  }

  /** A mesh, casting a shadow unless told not to. */
  function mesh(geo, mat, name, shadow) {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.castShadow = shadow !== false;
    return m;
  }

  /** Put one of the bicycle's wheels on a group. */
  function addWheel(v, parent, geo, at) {
    const pivot = new THREE.Group();
    pivot.position.set(at[0], at[1], at[2]);
    // the body's shadow is enough; wheels would double the shadow pass
    pivot.add(mesh(geo, Mats().sharedTrim(), "wheel", false));
    parent.add(pivot);
    v.wheels.push(pivot.children[0]);
    v.feet.push({ pivot, at: [0, -at[1], 0] });
    return pivot;
  }

  /** Build the bicycle: frame (paint), trim (lamps), the rear wheel and a turning front end, its rig. */
  function bicycle(hex, low) {
    const geo = TW().bike(TW().basketFor(hex), low);
    const v = Build().record("bike", "bike");
    v.paintMat = Mats().paint(hex, low ? "low" : "hi");
    v.trimMat = Mats().trim();
    v.twoGeo = geo;
    v.wheelR = BIKE.r;
    v.trimMesh = mesh(geo.trimFor(0), v.trimMat, "trim", !low);
    v.group.add(mesh(geo.frame, v.paintMat, "frame"), v.trimMesh);
    addWheel(v, v.group, geo.rearWheel || geo.wheel, [0, geo.wheelY, geo.rearZ]);
    const fork = new THREE.Group();
    fork.position.set(0, 0, geo.pivotZ);
    fork.add(mesh(geo.fork, v.trimMat, "fork", false));
    addWheel(v, fork, geo.wheel, [0, geo.wheelY, geo.frontZ - geo.pivotZ]);
    v.group.add(fork);
    v.pivots.push(fork);
    v.contacts = [
      { fwd: geo.frontZ, lat: 0 },
      { fwd: geo.rearZ, lat: 0 },
    ];
    v.fork = { z: geo.pivotZ, reach: geo.frontZ - geo.pivotZ };
    v.foot = geo.foot;
    v.group.add(F.VehicleParts.blob(geo.foot.hw * 2 + 0.3, geo.foot.hl * 2 + 0.3));
    TW().rig(v, hex);
    return v;
  }

  /** Somebody gets in or out: the wheel wakes and the roof over it fades, the lamps wake, the stand goes up. */
  function setOccupied(v, on) {
    v.occupied = Boolean(on);
    v.lastBrake = undefined;
    if (!v.rig) return;
    v.rig.lights.setRunning(on);
    if (!on) v.rig.lights.setBrake(false);
    if (v.geoSet) Moving().occupy(v, on);
    if (v.rig.kickstand) v.rig.kickstand(!on);
  }

  /**
   * Make a vehicle of a kind in a body colour (a CSS / three hex), or null for an unknown kind.
   * @param {string} kind "car" | "bike" | "moto" | "lorry" | "bus"
   * @param {number} [hex] the body colour (the reference sheet's own when left out)
   * @param {{style?:string, color2?:number, lhd?:boolean, low?:boolean, plain?:boolean}} [opts] a car's body style,
   *   the second colour (the lorry's bed, the motorcycle's panels), which side the driver sits, the low tier, no
   *   badges or signs
   * @returns {{group:THREE.Group, kind:string, style:string, seatX:number, rig:object}|null}
   */
  function build(kind, hex, opts) {
    const o = Object.assign({}, opts, { low: Boolean(opts && opts.low) });
    const B = Build();
    if (kind === "bike") {
      const color = hex === undefined ? 0x2f8f5b : hex;
      if (o.style === "mobot") return F.VehicleEbike.build(hex, o);
      return F.VehicleParts.withDetail(o.low, () => bicycle(color, o.low));
    }
    const make = { car: B.car, lorry: B.lorry, bus: B.bus, moto: B.moto }[kind];
    return make ? make(hex, o) : null;
  }

  /** Open the bus's (or any vehicle's) doors by `open` (0 shut .. 1 open). */
  function setDoors(v, open) {
    if (v.rig) v.rig.doors.forEach((d) => d.open(open));
  }

  /**
   * A touch of suspension (AC-P11): `off` is how far the ground under each contact lies above (+) or below (-)
   * the plane the body sits on, in the order of `contacts` (front right, front left, rear right, rear left). Each
   * front wheel drops or lifts on its own, the rear axle tilts, so all four tyres touch a kerb. Two-wheelers rest on
   * both tyres already (two points always fit a plane).
   */
  function suspend(v, off) {
    if (!v.axle || !off || off.length !== 4) return;
    const c = (k) => Math.max(-0.12, Math.min(0.12, off[k] || 0));
    const r = v.wheelR;
    v.pivots[0].position.y = r + c(0);
    v.pivots[1].position.y = r + c(1);
    v.axle.position.y = r + (c(2) + c(3)) / 2;
    v.axle.rotation.z = Math.atan2(c(3) - c(2), 2 * v.rearTrack);
  }

  /** The front tyre of a two-wheeler swings round the steering axis; keep its ground contact where it really is. */
  function swingFront(v, yaw) {
    v.contacts[0].fwd = v.fork.z + v.fork.reach * Math.cos(yaw);
    v.contacts[0].lat = v.fork.reach * Math.sin(yaw);
  }

  /**
   * Roll the wheels by the distance travelled, turn the front end (steer > 0 = right), pedal, bend the bus (when its
   * heading is given), swing the stand, auto lamps.
   */
  function animate(v, dt, speed, steer, heading) {
    v.rolled += (speed * dt) / v.wheelR;
    v.wheels.forEach((w) => (w.rotation.x = v.rolled));
    const yaw = -steer * (v.spec ? rad(v.spec.lock) : BIKE.lock);
    v.pivots.forEach((p) => (p.rotation.y = yaw));
    if (v.steering) v.steering.rotation.z = -steer * WHEEL_TURN;
    if (v.fork) swingFront(v, yaw);
    if (v.rear && heading !== undefined) Moving().follow(v, dt, speed, heading);
    if (v.tick) v.tick(dt);
    if (v.rig && v.rig.pedals && Math.abs(speed) > 0.05) v.rig.pedals(v.rolled * 0.55);
    Rig().autoLights(v, dt, speed);
  }

  /** Front wheels straight, the bus unbent. */
  function rest(v) {
    v.pivots.forEach((p) => (p.rotation.y = 0));
    if (v.steering) v.steering.rotation.z = 0;
    if (v.fork) swingFront(v, 0);
    Moving().bend(v, 0);
    v.lastHeading = undefined;
  }

  F.Vehicles = {
    build,
    animate,
    rest,
    repaint: (v, color, color2) => Build().repaint(v, color, color2),
    suspend,
    setDoors,
    setOccupied,
    SEAT: seatTable(),
    STYLES: () => Build().STYLES,
  };
})((window.KQ = window.KQ || {}));
