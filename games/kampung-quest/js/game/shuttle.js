/* ============================================================================
 * FILE: shuttle.js
 * PURPOSE: The pilgrims' shuttle on Makkah's Hajj road (G.Shuttle): at a stop the hero picks a destination
 *          (the Haram, Mina, Muzdalifah, Arafat), the bus pulls in, its doors open, he climbs aboard, sits in
 *          a furnished interior with a few pilgrims (white ihram for the men, modest dress for the women),
 *          rides along the road (Skip jumps to the stop), and gets off at the chosen stop. A scripted scene on
 *          G.HomeSeq; the hero is held for the whole trip.
 * BUSINESS CONTEXT: PLAY-018 M3 owner request "we should also be able to go into the bus, which will go to the
 *   other town": the Hajj road is long (Arafat is about 600 m from the Haram), the shuttle makes it a ride.
 * HOW IT FITS: interact.js sends `shuttle_<stop>` to press(); home.js calls update(dt) after the scene step;
 *   the bus is the KQ.Figures.Vehicles bus (one front door, seats, poles, windows) shown only during a
 *   trip; its people are crowd instances drawn by vehicle-occupants.js (no extra draw calls per person).
 * DEPENDENCIES: home-seq.js, vehicle-rig.js, vehicle-occupants.js, vehicle-lights.js, camera.js, ui-menus.js,
 *   KQ.WorldParts.HolyShuttle (stops), KQ.Sim.Vehicle.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const Q = () => G.HomeSeq;
  const H = () => KQ.WorldParts.HolyShuttle;
  const SV = () => KQ.Sim.Vehicle;
  /**
   * The road's middle line, east then south (the parked cars stand in the two lanes, so the bus rides between
   * them and never passes through one). Back is the same line the other way.
   */
  const FWD = [
    [100, -106],
    [300, -106],
    [315, -91],
    [315, 452],
  ];
  const BACK = FWD.slice().reverse();
  /** How far back the bus starts its pull-in and how far it drives on when it leaves (m). */
  const PULL = 34;
  const LEAVE = 60;
  /** From a stop's kerb to the road's middle (m), and the way it takes the bus to swing there, clear of parked cars. */
  const SWING = 3.6;
  const SWING_WAY = 20;
  /** The pilgrims' bus is plain white, left-hand drive with its door on the right, without the marks of a Singapore bus. */
  const LIVERY = 0xf2f3f1;
  /** How far ahead of the hero the inside camera may stand in the aisle, best first (m): a sight line clear of the poles wins. */
  const PITCH = 0.6;
  const AISLE_AHEAD = [1.7, 2.1, 1.3, 2.5, 1.0];
  const T = {
    car: null,
    active: false,
    seated: false,
    seat: -1,
    from: null,
    to: null,
    trips: 0,
    serial: 0,
    last: { x: 0, z: 0 },
    dr: null,
    skip: null,
    riding: false,
    clock: 0,
  };

  /* ------------------------------ the route ------------------------------ */

  /** Arc length of the whole polyline, and each segment's start arc. */
  function measure(poly) {
    const arcs = [0];
    for (let i = 1; i < poly.length; i += 1)
      arcs.push(arcs[i - 1] + Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]));
    return arcs;
  }

  /** The arc position of the point of the polyline nearest to (x, z). */
  function project(poly, x, z) {
    const arcs = measure(poly);
    let best = { d: 1e9, s: 0 };
    for (let i = 1; i < poly.length; i += 1) {
      const a = poly[i - 1];
      const dx = poly[i][0] - a[0];
      const dz = poly[i][1] - a[1];
      const len = Math.hypot(dx, dz);
      const u = U.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (len * len), 0, 1);
      const d = Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z);
      if (d < best.d) best = { d, s: arcs[i - 1] + u * len };
    }
    return best.s;
  }

  /** The point at arc `s` of the polyline: {x, z}. */
  function at(poly, s) {
    const arcs = measure(poly);
    const v = U.clamp(s, 0, arcs[arcs.length - 1]);
    let i = 1;
    while (i < poly.length - 1 && arcs[i] < v) i += 1;
    const a = poly[i - 1];
    const b = poly[i];
    const u = (v - arcs[i - 1]) / (arcs[i] - arcs[i - 1]);
    return { x: U.lerp(a[0], b[0], u), z: U.lerp(a[1], b[1], u) };
  }

  /** The heading at arc `s` (smoothed over 8 m so the corner turns gradually). */
  function headingAt(poly, s) {
    const p = at(poly, s - 4);
    const q = at(poly, s + 4);
    return Math.atan2(q.x - p.x, q.z - p.z);
  }

  /** Which lane and arcs a trip between two stops uses. */
  function routeOf(a, b) {
    const stops = H().STOPS;
    const poly = stops.indexOf(a) < stops.indexOf(b) ? FWD : BACK;
    const arc = (st) => project(poly, st.bus.x, st.bus.z);
    return { poly, s0: arc(a), s1: arc(b) };
  }

  /* ------------------------------ the bus and its people ------------------------------ */

  /** Build the bus once (hidden); its people are registered with the occupants. */
  function ensure() {
    if (T.car) return T.car;
    const mesh = KQ.Figures.Vehicles.build("bus", LIVERY, { lhd: true });
    mesh.group.visible = false;
    S().scene.add(mesh.group);
    const sim = SV().create("bus", 0, 0, 0);
    T.car = { id: "shuttle", kind: "bus", style: "bus", sim, mesh, y: 0, occ: [] };
    G.Occupants.register(T.car);
    T.dr = {
      open: 0,
      set(v) {
        this.open = v;
        G.Rig.setBusDoors(mesh, v);
      },
    };
    return T.car;
  }

  /** A seated pilgrim: dressed by the Hajj code (white ihram for men, modest dress for women). */
  function pilgrim(i) {
    T.serial += 1;
    const seed = "shuttle:" + T.serial + ":" + i;
    const outfit = KQ.Sim.Crowd.outfit(seed, i % 7 === 5 ? "elder" : "adult", i % 3 === 2);
    return {
      id: seed,
      outfit,
      kid: outfit.kid,
      scale: outfit.scale,
      pose: "sit",
      phase: G.Occupants.rng(),
      rate: G.CrowdMembers.rateOf("sit"),
    };
  }

  /** The hero's seat: a free passenger seat near the middle (so the camera behind him stays inside). */
  function pickSeat(car) {
    const seats = G.Occupants.seatsOf(car);
    const free = G.Occupants.freeSeats(car, "bus").filter(
      (i) => seats[i].z > -1.5 && seats[i].z < 2,
    );
    return free.length ? free[0] : G.Occupants.freeSeats(car, "bus")[0];
  }

  /** Put a fresh driver and a few pilgrims in the bus (the hero's seat stays free). */
  function stock() {
    const car = ensure();
    car.occ.length = 0;
    T.seat = pickSeat(car);
    const taken = T.seat;
    const free = G.Occupants.freeSeats(car, "bus").filter((i) => i !== taken);
    const n = Math.min(free.length, 5 + Math.floor(G.Occupants.rng() * 3));
    free.sort(() => G.Occupants.rng() - 0.5);
    free.slice(0, n).forEach((idx, i) => G.Occupants.seat(car, pilgrim(i), idx));
    const d = G.Occupants.driverSeat(car);
    if (d >= 0) G.Occupants.seat(car, pilgrim(99), d);
  }

  /** Move the bus: position, heading, and the speed its wheels roll at (from how far it moved). */
  function put(x, z, heading) {
    const sim = ensure().sim;
    sim.x = x;
    sim.z = z;
    sim.heading = heading;
  }

  /** Put the model where the bus is (on the ground under its wheels) and keep its lamps and wheels going. */
  function syncMesh(dt) {
    const car = T.car;
    const sim = car.sim;
    const moved = Math.hypot(sim.x - T.last.x, sim.z - T.last.z);
    sim.speed = dt > 0 ? Math.min(40, moved / dt) : 0;
    T.last.x = sim.x;
    T.last.z = sim.z;
    const F = KQ.Figures.Vehicles;
    const pose = SV().groundPose(sim, car.mesh.contacts, S().world.heightAt);
    const g = car.mesh.group;
    g.position.set(sim.x, pose.y, sim.z);
    g.rotation.order = "YXZ";
    g.rotation.set(-pose.pitch, sim.heading, pose.roll);
    car.y = pose.y;
    F.suspend(car.mesh, pose.off);
    F.animate(car.mesh, dt, sim.speed, G.Rig.steerFor(car, dt), sim.heading);
    G.VehicleLights.update(car, dt, {
      engine: true,
      braking: sim.speed < 0.5,
      indicator: null,
      t: T.clock,
    });
  }

  /** Where the hero sits: the seat in the world, and the heading he faces. */
  function seatSpot() {
    const car = T.car;
    const s = G.Occupants.seatsOf(car)[T.seat];
    const w = G.Rig.toWorld(car, s.x, 0, s.z);
    const drop = KQ.Figures.seatDrop(S().player.rig);
    return { x: w.x, y: car.y + s.y - drop, z: w.z, heading: car.sim.heading + (s.heading || 0) };
  }

  /* ------------------------------ the scene ------------------------------ */

  /** Put the bus `u` metres past a stop (minus: before it): it swings in from the road's middle, and out to it again. */
  function putNear(st, u) {
    const { x, z, heading } = st.bus;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const out = (d) => SWING * smooth(U.clamp(Math.abs(d) / SWING_WAY, 0, 1));
    const left = out(u);
    const turn = Math.atan((out(u + 0.05) - out(u - 0.05)) / 0.1);
    put(x + sin * u + cos * left, z + cos * u - sin * left, heading + turn);
  }

  /** A step that drives the bus from `a` to `b` metres past a stop in `dur` s with an easing function of k. */
  function slide(st, a, b, dur, ease) {
    return { dur, tick: (k) => putNear(st, U.lerp(a, b, ease(k))) };
  }

  const easeOut = (k) => 1 - (1 - k) * (1 - k);
  const easeIn = (k) => k * k;
  const smooth = (k) => k * k * (3 - 2 * k);

  /** The camera looks from the stop towards the door while the hero boards. */
  function boardShot(st) {
    const yaw = Math.atan2(st.door.x - st.stand.x, st.door.z - st.stand.z);
    G.Camera.shot({ target: S().player.pos, yaw, pitch: 0.42, dist: 4.6, lift: 0.9, rate: 4 });
  }

  /** How far (m) the sight line from `cam` to `hero` (bus frame {x, z}) passes from the nearest aisle pole where it crosses the pole planes. */
  function poleClearance(hero, cam) {
    const { x, z } = KQ.Figures.VehicleSpecs.bus.poles;
    let best = 1;
    [-x, x].forEach(function (px) {
      const t = (px - hero.x) / (cam.x - hero.x || 1e-6);
      if (t <= 0 || t >= 1) return;
      const crossing = hero.z + t * (cam.z - hero.z);
      z.forEach((pole) => (best = Math.min(best, Math.abs(pole - crossing))));
    });
    return best;
  }

  /** How far ahead of the hero the camera stands: the first of AISLE_AHEAD with a clear sight line past the poles. */
  function aisleAhead(seat) {
    const hero = { x: seat.x, z: seat.z };
    let best = AISLE_AHEAD[0];
    let bestClear = -1;
    AISLE_AHEAD.some(function (ahead) {
      const clear = poleClearance(hero, { x: 0, z: seat.z + ahead });
      if (clear > bestClear) {
        bestClear = clear;
        best = ahead;
      }
      return clear >= 0.15;
    });
    return best;
  }

  /**
   * Inside the bus: a three-quarter view from the middle of the aisle, a little ahead of the seated hero and above,
   * looking back at him. The camera stands in the aisle (the seats are at the sides), at a spot whose sight line
   * to his head slips between the yellow poles, so neither a seat back nor a pole is in the way.
   */
  function insideShot() {
    const car = T.car;
    const seat = G.Occupants.seatsOf(car)[T.seat];
    const h = car.sim.heading;
    const ox = -seat.x; // from him to the aisle's middle (bus frame, +x left)
    const oz = aisleAhead(seat);
    const wx = ox * Math.cos(h) + oz * Math.sin(h);
    const wz = -ox * Math.sin(h) + oz * Math.cos(h);
    G.Camera.shot({
      target: S().player.pos,
      yaw: Math.atan2(-wx, -wz),
      pitch: PITCH,
      dist: Math.hypot(wx, wz) / Math.cos(PITCH) / G.Camera.FIG, // Camera.shot scales dist and lift by FIG
      lift: 0.4,
      minDist: 1.8, // the aisle is no place for the default 3.2 m arm
      rate: 8,
      follow: true,
    });
  }

  /** The way from the door along the aisle to the hero's seat (bus frame: lateral, z, height). */
  function aisleWay() {
    const { DOOR_LAT: lat, DOOR_Z: z } = H();
    const floor = G.Occupants.BUS_FLOOR;
    const s = G.Occupants.seatsOf(T.car)[T.seat];
    return [
      { lat: lat - 0.45 * Math.sign(lat), z, y: floor },
      { lat: 0, z: z - 0.6, y: floor },
      { lat: 0, z: s.z, y: floor },
      { lat: s.x * 0.6, z: s.z, y: floor },
    ];
  }

  /** A step that walks the hero to a place inside the standing bus, given in the bus frame ({lat, z, y}). */
  function walkAboard(to) {
    const P = () => S().player;
    const end = () => {
      const w = G.Rig.toWorld(T.car, to.lat, 0, to.z);
      return { x: w.x, y: T.car.y + to.y, z: w.z };
    };
    let from = null;
    let len = 0;
    const place = function (k) {
      const e = end();
      P().pos.set(U.lerp(from.x, e.x, k), U.lerp(from.y, e.y, k), U.lerp(from.z, e.z, k));
      G.Player.sync(P());
    };
    return {
      get dur() {
        return Math.max(0.05, len / 1.9);
      },
      start() {
        from = P().pos.clone();
        const e = end();
        len = Math.hypot(e.x - from.x, e.z - from.z);
        if (len > 0.05) P().heading = Math.atan2(e.x - from.x, e.z - from.z);
        G.Player.lock(P(), null, len > 0.05 ? "walk" : "idle");
      },
      tick: place,
      end: () => place(1),
    };
  }

  /** The hero walks to the door, up the step, along the aisle to his seat and sits down. */
  function boardSteps(st) {
    const steps = [{ dur: 0.05, start: () => boardShot(st) }, Q().walk(st.door)];
    return steps.concat(aisleWay().map(walkAboard), [
      {
        dur: 0.5,
        start() {
          const sp = seatSpot();
          G.Player.lock(S().player, sp, "sit");
          T.seated = true;
          insideShot();
        },
      },
      Q().doors(() => T.dr, 0, 0.7, false),
    ]);
  }

  /** Pull the bus in to a stop from behind, brake, open the doors. At the end of the road it is there after a fade. */
  function pullIn(st) {
    const from = -(st.pull || PULL);
    const step = slide(st, from, 0, 2.6, easeOut);
    const show = function () {
      putNear(st, from);
      T.car.mesh.group.visible = true;
    };
    const rest = [step, Q().doors(() => T.dr, 1, 0.8, true)];
    if (st.pull)
      return [Q().fade(true, 0.3), { dur: 0.05, start: show }, Q().fade(false, 0.3), ...rest];
    step.start = show;
    return rest;
  }

  /** Drive the whole way: fade out, jump the bus onto the road lane, ride, fade back at the stop. */
  function rideSteps(a, b) {
    const r = routeOf(a, b);
    const len = Math.abs(r.s1 - r.s0);
    const dir = Math.sign(r.s1 - r.s0);
    const dur = Math.max(3.5, len / Math.max(24, len / 14) + 1.5);
    return [
      Q().fade(true, 0.3),
      { dur: 0.05, start: () => startRide(r, dir) },
      Q().fade(false, 0.3),
      {
        dur,
        start() {
          T.riding = true;
          showSkip(true);
        },
        tick(k) {
          const s = r.s0 + dir * len * smooth(k);
          const p = at(r.poly, s);
          put(p.x, p.z, headingAt(r.poly, s + dir * 0));
        },
        end() {
          T.riding = false;
          showSkip(false);
        },
      },
      Q().fade(true, 0.3),
    ];
  }

  /** The bus is on the road, doors shut, the hero in his seat. */
  function startRide(r, dir) {
    const p = at(r.poly, r.s0);
    put(p.x, p.z, headingAt(r.poly, r.s0 + dir * 1));
    insideShot();
  }

  /** The arrival: the bus is at the stop, doors open; the hero stands up and walks out to the stop. */
  function alightSteps(st) {
    const out = aisleWay().slice(0, 3).reverse().map(walkAboard);
    return [
      {
        dur: 0.05,
        start() {
          put(st.bus.x, st.bus.z, st.bus.heading);
          T.dr.set(1);
          standUp();
          boardShot({ door: st.stand, stand: st.door });
        },
      },
      Q().fade(false, 0.3),
      ...out,
      stepDown(st.door),
      Q().walk(st.stand),
      Q().turn(st.stand.heading, 0.3),
      Q().doors(() => T.dr, 0, 0.7, false),
      leave(st),
    ];
  }

  /** The hero gets off the seat: on the ground at the seat's place, held standing. */
  function standUp() {
    const P = S().player;
    const sp = seatSpot();
    T.seated = false;
    const y = T.car.y + G.Occupants.BUS_FLOOR;
    G.Player.lock(P, { x: sp.x, y, z: sp.z, heading: sp.heading }, "idle");
  }

  /** Off the bus's floor on to the ground at the door. */
  function stepDown(door) {
    const step = Q().walk(door);
    const { start } = step;
    let y = 0;
    return {
      get dur() {
        return step.dur;
      },
      start() {
        y = S().player.pos.y;
        start();
      },
      tick(k) {
        S().player.pos.y = U.lerp(y, S().world.heightAt(door.x, door.z), smooth(k));
        step.tick(k);
      },
      end() {
        S().player.pos.y = S().world.heightAt(door.x, door.z);
        step.end();
      },
    };
  }

  /** The bus drives on and is gone. */
  const leave = (st) => slide(st, 0, LEAVE, 2.4, easeIn);

  /** Begin a trip: the bus is stocked, the hero held. */
  function begin() {
    T.active = true;
    stock();
    T.dr.set(0);
    G.Player.lock(S().player, null, "idle");
  }

  /** Hand the hero back at the stop: free, camera behind, the bus hidden. */
  function finish(st) {
    const P = S().player;
    G.Player.release(P);
    G.Camera.clearShot();
    G.Camera.snapBehind(st.stand.heading);
    T.car.mesh.group.visible = false;
    T.active = false;
    T.seated = false;
    T.riding = false;
    showSkip(false);
    S().root.classList.remove("kq-fading");
    G.MissionFlow.notify({ type: "take", target: st.id });
  }

  /** Ride from one stop to another (ids). Does nothing when a scene is already running. */
  function ride(fromId, toId) {
    const a = H().byId(fromId);
    const b = H().byId(toId);
    if (!a || !b || a === b || T.active || Q().busy()) return false;
    begin();
    T.from = a;
    T.to = b;
    T.trips += 1;
    const steps = pullIn(a).concat(boardSteps(a), rideSteps(a, b), alightSteps(b));
    Q().play(steps, () => finish(b), "shuttle");
    return true;
  }

  /* ------------------------------ the chooser and the skip button ------------------------------ */

  /** The Skip button (built once): jumps to the stop. */
  function showSkip(on) {
    if (!T.skip && on) {
      T.skip = G.UI.btn("Skip", { cls: "primary", onClick: () => Q().skip() });
      T.skip.id = "kqShuttleSkip";
      T.skip.style.cssText =
        "position:absolute;top:96px;left:50%;transform:translateX(-50%);z-index:70;pointer-events:auto";
      S().root.appendChild(T.skip);
    }
    if (T.skip) T.skip.hidden = !on;
  }

  /** "Take the shuttle" at a stop: ask where to, then ride. */
  function press(id) {
    const from = String(id).replace("shuttle_", "");
    if (T.active || Q().busy() || !H().byId(from)) return;
    const others = H().STOPS.filter((s) => s.id !== from);
    G.Menus.card({
      title: "Pilgrims' shuttle",
      paragraphs: ["Where would you like to go? The bus runs along the Hajj road and back."],
      buttons: others
        .map((s, i) => ({ label: s.name, primary: i === 0, onClick: () => ride(from, s.id) }))
        .concat([{ label: "Not now" }]),
    });
  }

  /** Per frame (after the scene step): the bus follows its pose, a seated hero rides with it. */
  function update(dt) {
    if (!T.active || !T.car) return;
    T.clock += dt;
    syncMesh(dt);
    if (!T.seated) return;
    insideShot(); // follows the bus round the corner
    const P = S().player;
    const sp = seatSpot();
    P.pos.set(sp.x, sp.y, sp.z);
    P.heading = sp.heading;
    G.Player.sync(P);
  }

  /** Test hook: where the trip is. */
  function debug() {
    const car = T.car;
    return {
      active: T.active,
      seated: T.seated,
      riding: T.riding,
      trips: T.trips,
      from: T.from && T.from.id,
      to: T.to && T.to.id,
      doors: T.dr ? T.dr.open : 0,
      visible: Boolean(car && car.mesh.group.visible),
      aboard: car ? car.occ.length : 0,
      wheels: car ? car.mesh.wheels.length : 0,
      bus: car ? { x: car.sim.x, z: car.sim.z, heading: car.sim.heading } : null,
      skip: Boolean(T.skip && !T.skip.hidden),
    };
  }

  G.Shuttle = { press, ride, update, debug, routeOf, putNear, FWD, BACK, PULL, LEAVE };
})((window.KQ = window.KQ || {}));
