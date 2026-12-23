/* ============================================================================
 * FILE: vehicle-rig.js
 * PURPOSE: One guarded door to what a built vehicle model (the "rig") offers: its doors that open, its seats,
 *          its lights, its exhaust pipe (and the bicycle's pedals, wheels and steering). Every call here checks the
 *          feature is there and does nothing (or uses the numbers the model has always had) when it is not, so the
 *          game code and the test stubs (a plain record with the same names) work with or without a built rig.
 * RIG API it relies on (names exactly as figures/vehicle-rig.js builds them):
 *   rig.doors   [{side:"L"|"R", seat, pivot, open(t 0..1)}]
 *   rig.seats   [{pos (local Vector3), heading, kind:"driver"|"front"|"rear"|"bus"}]
 *   rig.lights  {setBrake(on), setHead(on), setIndicator("L"|"R"|null, t), setReverse(on)}
 *   rig.exhaust {pos (local), fuel:"petrol"|"diesel"|"electric"}
 * BUSINESS CONTEXT: AC-P26 and AC-P27 (features/kampung-quest-playability/requirements.md): the doors, lamps, seats
 *   and exhaust that traffic, the bus, the get-in scene and the sounds drive; notes-vehicle-life.md ("Rig API").
 * DEPENDENCIES: KQ.Figures.Vehicles (SEAT, setDoors), KQ.Sim.VehicleLife (fuel).
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicle-rig.spec.mjs tests/kampung-quest-vehicle-life.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const NOOP_LIGHTS = {
    setBrake: () => null,
    setHead: () => null,
    setIndicator: () => null,
    setReverse: () => null,
  };
  /** Height of a bus seat's top above the ground (m), used when the rig lists no seats. */
  const BUS_SEAT_TOP = 0.9;
  const AUTHORED_DROP = 0.27;
  /** The circle (m) a vehicle on a path drives at full lock. */
  const FULL_LOCK = 5;
  /** Where the bus's seats are when the rig lists none: [lateral (+ left), z]. */
  const BUS_SEATS = [
    [-0.75, -3.8],
    [-0.75, -2.6],
    [-0.75, -1.4],
    [-0.75, -0.2],
    [-0.75, 1.0],
    [-0.75, 2.2],
    [0.75, -3.8],
    [0.75, -2.6],
    [0.75, -1.4],
    [0.75, 1.7],
    [0.75, 2.6],
  ];

  /** The rig of a built model: `mesh.rig` (the looks branch), or the record itself (a stub in a test). */
  const rigOf = (mesh) => (mesh && mesh.rig) || mesh;

  /** Does this value look like the new door API (an object with an open function)? */
  const isDoor = (d) => Boolean(d) && typeof d.open === "function";

  /** The rig's doors in the new API shape, or []. */
  function doorsOf(mesh) {
    const rig = rigOf(mesh);
    return rig && Array.isArray(rig.doors) ? rig.doors.filter(isDoor) : [];
  }

  /** Is this a seat that sits on the left (+x) or right (-x) of the middle? */
  const sideOf = (pos) => (pos.x >= 0 ? "L" : "R");

  /** The door for a side, preferring the one the seat names; null when the rig has no doors. */
  function doorFor(mesh, side, seat) {
    const all = doorsOf(mesh);
    const named = seat && all.find((d) => d.seat === seat.index || d.seat === seat.kind);
    if (named && named.side === side) return named;
    const list = all.filter((d) => d.side === side);
    return list.length ? list[0] : null;
  }

  /** Open a door by t 0..1 (a no-op for null). */
  function openDoor(door, t) {
    if (isDoor(door)) door.open(Math.max(0, Math.min(1, t)));
  }

  /** Open or close every door of the bus: the new API when it has it, the old plug-door slide otherwise. */
  function setBusDoors(mesh, t) {
    const doors = doorsOf(mesh);
    if (doors.length) {
      doors.forEach((d) => d.open(Math.max(0, Math.min(1, t))));
      return;
    }
    if (mesh && Array.isArray(mesh.doors) && mesh.doors.every((d) => d && d.mesh))
      KQ.Figures.Vehicles.setDoors(mesh, t);
  }

  /** The seats of a vehicle as {x, z, y (seat top above the ground), heading, kind, side, index}. */
  function seatsOf(v) {
    const rig = rigOf(v.mesh);
    if (rig && Array.isArray(rig.seats) && rig.seats.length) return fromRig(v, rig.seats);
    return fallbackSeats(v);
  }

  /** Seats the rig lists, in the vehicle's frame. */
  function fromRig(v, list) {
    const drop = heroDrop();
    return list.map(function (s, i) {
      const p = s.pos || { x: 0, y: 0, z: 0 };
      const y = (typeof p.y === "number" ? p.y : 0) + drop; // pos is the seated figure's origin: add his drop to the seat
      return {
        x: p.x,
        z: p.z,
        y,
        heading: s.heading || 0,
        kind: s.kind || "front",
        side: sideOf(p),
        index: i,
      };
    });
  }

  /**
   * The drop from a seated figure's origin to the seat top that every model's rig seats are listed with
   * (vehicle-traced-specs.js DROP). It is a property of the MODEL, not of whoever sits: a taller hero used to push
   * the seat surface (and every passenger on it) up through the roof.
   */
  function heroDrop() {
    return AUTHORED_DROP;
  }

  /** The seat top height of a kind: the hero's seat origin plus his drop to the seat. */
  function seatTop(kind) {
    if (kind === "bus") return BUS_SEAT_TOP;
    const seat = KQ.Figures.Vehicles.SEAT[kind];
    return (seat ? seat.y : 0.3) + heroDrop();
  }

  /** Where the rear seats of a car are when the rig lists none (z, m). */
  const REAR_ROW = -0.84;

  /** The seats of a car without a rig: the driver, a front passenger and a rear row. */
  function fallbackSeats(v) {
    if (v.kind === "bus") return busSeats();
    if (v.kind !== "car" && v.kind !== "lorry") return [];
    const x = v.mesh.seatX || -0.34;
    const top = seatTop(v.kind);
    const z = v.kind === "lorry" ? KQ.Figures.Vehicles.SEAT.lorry.z : 0;
    const list = [seat(x, z, top, "driver"), seat(-x, z, top, "front")];
    if (v.kind === "car")
      list.push(seat(x, REAR_ROW, top, "rear"), seat(-x, REAR_ROW, top, "rear"));
    return list.map((s, i) => Object.assign(s, { index: i }));
  }

  /** One seat record. */
  function seat(x, z, y, kind) {
    return { x, z, y, heading: 0, kind, side: x >= 0 ? "L" : "R" };
  }

  /** The bus's seats in its own frame: the driver's (right-hand seat at the front) and the passengers'. */
  function busSeats() {
    const list = [seat(-0.6, 4.05, 0.95, "driver")];
    BUS_SEATS.forEach((s) => list.push(seat(s[0], s[1], BUS_SEAT_TOP, "bus")));
    return list.map((s, i) => Object.assign(s, { index: i }));
  }

  /** The rig's lights, or an object whose methods do nothing. */
  function lightsOf(mesh) {
    const l = rigOf(mesh) && rigOf(mesh).lights;
    return l && typeof l.setBrake === "function" ? l : NOOP_LIGHTS;
  }

  /** Does the rig have its own lights (so the lit state is real)? */
  const hasLights = (mesh) =>
    Boolean(rigOf(mesh) && rigOf(mesh).lights && typeof rigOf(mesh).lights.setBrake === "function");

  /** Where the exhaust pipe is in the vehicle's frame, and what it burns: {x, y, z, fuel} or null (a bicycle). */
  function exhaustOf(v) {
    const rig = rigOf(v.mesh);
    const fuel =
      rig.exhaust && rig.exhaust.fuel
        ? rig.exhaust.fuel
        : KQ.Sim.VehicleLife.fuelOf(v.kind, v.style);
    const p = rig.exhaust && rig.exhaust.pos;
    if (p) return { x: p.x, y: p.y, z: p.z, fuel };
    if (v.kind === "bike" || rig.exhaust === null) return null;
    if (rig.exhaust && fuel === "electric") return { x: 0, y: 0, z: 0, fuel }; // no pipe, never puffs
    const f = v.mesh.foot || { mid: 0, hl: 1 };
    const back = f.mid - f.hl;
    const at = { car: [0.45, 0.28], lorry: [0.7, 0.42], moto: [-0.15, 0.3], bus: [0.7, 0.5] }[
      v.kind
    ];
    return { x: at[0], y: at[1], z: v.kind === "moto" ? -0.95 : back, fuel };
  }

  /**
   * How far the front wheels of a vehicle that follows a path point into its turn (steer, > 0 = right), from how its
   * heading changes. Keeps its own memory on the vehicle's record.
   */
  function steerFor(v, dt) {
    const { heading, speed } = v.sim;
    const was = v.pathHeading === undefined ? heading : v.pathHeading;
    v.pathHeading = heading;
    const turned = G.U.angleDiff(was, heading);
    if (!(dt > 0) || Math.abs(speed) < 0.2 || Math.abs(turned) > 0.3) return v.pathSteer || 0;
    const curve = turned / (speed * dt); // 1 / radius
    const want = G.U.clamp(-curve * FULL_LOCK, -1, 1);
    v.pathSteer = G.U.damp(v.pathSteer || 0, want, 8, dt);
    return v.pathSteer;
  }

  /** A local point of a vehicle in the world: {x, y, z}, ignoring pitch and roll. */
  function toWorld(v, x, y, z) {
    const h = v.sim.heading;
    return {
      x: v.sim.x + Math.sin(h) * z + Math.cos(h) * x,
      y: (v.y || 0) + y,
      z: v.sim.z + Math.cos(h) * z - Math.sin(h) * x,
    };
  }

  /** Put the rider's helmet on (or take it off) when the model has one (two-wheelers: the looks branch). */
  function helmet(mesh, figureGroup, on) {
    const h = rigOf(mesh) && rigOf(mesh).helmet;
    if (!h) return;
    if (on && typeof h.wear === "function") h.wear(figureGroup);
    if (!on && typeof h.remove === "function") h.remove(figureGroup);
  }

  /** Drive the lamps ourselves (the rig's automatic brake / reverse lamps off), for vehicles whose lights we run. */
  function takeLights(mesh) {
    const rig = rigOf(mesh);
    if (rig && "auto" in rig) rig.auto = false;
  }

  G.Rig = {
    doorsOf,
    doorFor,
    openDoor,
    setBusDoors,
    seatsOf,
    seatTop,
    lightsOf,
    hasLights,
    exhaustOf,
    toWorld,
    steerFor,
    helmet,
    takeLights,
    rigOf,
    sideOf,
  };
})((window.KQ = window.KQ || {}));
