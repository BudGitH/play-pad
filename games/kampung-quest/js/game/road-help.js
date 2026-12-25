/* ============================================================================
 * FILE: road-help.js
 * PURPOSE: A kind neighbour moves a vehicle of the hero's that keeps the bus or the traffic waiting: they walk up from
 *          the one that waits, get in and drive it along the road out of sight, and it stands in its parking place
 *          again. A bicycle or a motorbike is pushed to the side of the road.
 * BUSINESS CONTEXT: features/kampung-quest-town-life/requirements.md (AC-H1..H4). When is in js/sim/road-help.js.
 *   Nobody is scolded, nobody is pulled out: whoever sits idle at the wheel gets out by the usual scene first.
 * HOW IT WORKS: the bus and the traffic tell what holds them (`heldBy`), with the line of the road ahead of it as a
 *   function of the metres. The vehicle is lent out (G.Vehicles.lend: no longer solid, not offered to the hero), its
 *   driver is one of the crowd's people (G.Occupants), and G.Vehicles.bringHome ends it.
 * DEPENDENCIES: vehicles.js, bus.js, traffic.js, vehicle-occupants.js, crowd-walkers.js, ui-core.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const Rule = () => KQ.Sim.RoadHelp;
  /** How often the road is looked at (s). */
  const LOOK = 0.5;
  /** Speeds (m/s): walking up, driving away forward, in reverse, pushing a bicycle. */
  const PACE = { walk: 2.4, drive: 7, back: 3.6, push: 1.5 };
  const PULL_AWAY = 2;
  /** The vehicle is home again this far from the hero (m) when nobody looks, and in any case after LONG metres or LATE s. */
  const GONE = 45;
  const LONG = 160;
  const LATE = 60;
  /** It eases from where it stands onto the lane over these metres. */
  const EASE = 9;
  const TWO_WHEELS = /^(bike|moto)$/;
  const NOUN = { car: "car", lorry: "lorry", bus: "bus", bike: "bicycle", moto: "motorbike" };
  const H = { lookT: 0, count: null, job: null, helped: 0, words: 0 };

  /** Has the player left it somewhere else than in its own parking place? */
  const moved = (v) => U.dist(v.sim.x, v.sim.z, v.home.x, v.home.z) > 0.5;

  /** What waits, and behind which vehicle: { v, at(d), x, z, name } (at = the road ahead, d metres from the vehicle), or null. */
  function waiting() {
    const list = G.Vehicles.all().filter(moved);
    const by = (G.Bus && G.Bus.heldBy(list)) || G.Traffic.heldBy(list);
    return by && !by.v.lent ? by : null;
  }

  /** Is the player doing something about that vehicle (driving it, or getting in or out)? */
  function acting(v, move) {
    if (G.Vehicles.entering() || G.Vehicles.exiting()) return true;
    if (G.Vehicles.current() !== v) return false;
    return Math.abs(v.sim.speed) > 0.3 || Math.hypot(move.x, move.y) > 0.12;
  }

  /** The friendly word before anybody comes. */
  function word(by) {
    H.words += 1;
    const noun = NOUN[by.v.kind];
    G.UI.toast("The " + by.name + " is waiting behind your " + noun + ". Can you move it?", "hint");
    if (G.VehicleSound) G.VehicleSound.honkAt(by);
  }

  /* ------------------------------ the neighbour ------------------------------ */

  /** A world point in the vehicle's own frame, as the people's walks need it. */
  function local(v, p) {
    const [dx, dz] = [p.x - v.sim.x, p.z - v.sim.z];
    const [s, c] = [Math.sin(v.sim.heading), Math.cos(v.sim.heading)];
    return { lat: dx * c - dz * s, z: dx * s + dz * c, y: 0 };
  }

  /** The way round the body from where the neighbour comes to the driver's door. */
  function wayTo(v, from) {
    const spec = v.sim.spec;
    const start = local(v, from);
    const i = G.Occupants.driverSeat(v);
    const right = i >= 0 ? Math.sign(G.Occupants.seatsOf(v)[i].x || -1) : -1;
    const side = right * (spec.halfWid + 0.55);
    const end = Math.sign(start.z || -1) * (spec.halfLen + 0.6);
    return [start, { lat: side, z: end, y: 0 }, { lat: side, z: 0.3, y: 0 }];
  }

  /** Somebody sets off from beside the bus or the car that waits. */
  function begin(by) {
    const { v } = by;
    G.MissionLift.letOut(v);
    G.Vehicles.lend(v);
    G.Occupants.register(v);
    const J = { v, by, stage: "walk", d: 0, t: 0, speed: 0 };
    H.job = J;
    J.person = G.Occupants.makePerson("adult", false);
    const from = { x: by.x, z: by.z };
    G.Occupants.walkIn(v, J.person, wayTo(v, from), PACE.walk, (p, at) => atDoor(J, p, at));
    const where = TWO_WHEELS.test(v.kind) ? "beside the road" : "in its parking place";
    G.UI.toast(
      "A kind neighbour is moving your " + NOUN[v.kind] + ". You will find it " + where + ".",
      "hint",
      5000,
    );
  }

  /** At the vehicle: get in by the door, onto a big one's seat at once, or take the handlebars. */
  function atDoor(J, person, at) {
    const { v } = J;
    if (H.job !== J) return;
    if (TWO_WHEELS.test(v.kind)) return void start(J, "push");
    const seat = G.Occupants.driverSeat(v);
    const go = () => start(J, "drive");
    if (v.kind !== "bus" && seat >= 0) return void G.Occupants.enterCar(v, person, at, seat, go);
    if (seat >= 0) G.Occupants.seat(v, person, seat);
    go();
  }

  /** Where the vehicle stood on the road when it sets off, and which gear it leaves in. */
  function start(J, stage) {
    const { sim } = J.v;
    const p = J.by.at(0);
    const q = J.by.at(1);
    const way = Math.atan2(q.x - p.x, q.z - p.z);
    J.stage = stage;
    J.way = way;
    J.t = 0;
    J.off = { x: sim.x - p.x, z: sim.z - p.z };
    J.gear = Rule().gearFor(sim.heading, way);
    if (stage === "push") J.to = roadside(J, p, way);
  }

  /** The nearest free place beside the road for something with two wheels (its own side first), or null. */
  function roadside(J, p, way) {
    const out = [Math.cos(way), -Math.sin(way)];
    const own = Math.sign(J.off.x * out[0] + J.off.z * out[1]) || 1;
    const cols = S().world.colliders;
    for (let m = 4.2; m <= 8.5; m += 0.5)
      for (const side of [own, -own]) {
        const x = p.x + out[0] * m * side;
        const z = p.z + out[1] * m * side;
        const people = G.Vehicles.peopleNear(x, z);
        const open = !G.Collide.blockedAt(cols, x, z, 0.8);
        if (open && people.every((o) => U.dist(o.x, o.z, x, z) > 0.9)) return { x, z };
      }
    return null;
  }

  /** How fast it may go now: everybody on foot and every other vehicle ahead of it along the road comes first. */
  function capOf(J) {
    const sim = Object.assign({}, J.v.sim, { heading: J.way, speed: J.speed });
    const people = G.Vehicles.peopleNear(sim.x, sim.z).concat(S().player.pos);
    return Math.min(KQ.Sim.Vehicle.speedCap(sim, people), G.Traffic.capAhead(sim, J.v.id));
  }

  /** One step of driving along the road. */
  function drive(J, dt) {
    const { sim } = J.v;
    const top = Math.min(J.gear > 0 ? PACE.drive : PACE.back, capOf(J));
    J.speed =
      J.speed > top ? Math.max(top, J.speed - 9 * dt) : Math.min(top, J.speed + PULL_AWAY * dt);
    J.d += J.speed * dt;
    const p = J.by.at(J.d);
    const k = 1 - U.clamp(J.d / EASE, 0, 1);
    const ease = k * k * (3 - 2 * k);
    const x = p.x + J.off.x * ease;
    const z = p.z + J.off.z * ease;
    const face = Math.atan2(J.gear * (x - sim.x), J.gear * (z - sim.z));
    if (J.speed > 0.05) sim.heading = U.dampAngle(sim.heading, face, 4, dt);
    Object.assign(sim, { x, z, speed: J.speed * J.gear });
    G.Vehicles.show(J.v, dt, { engine: true });
    const hero = S().player.pos;
    const far = U.dist(x, z, hero.x, hero.z) > GONE;
    if ((far && !looking(x, z)) || J.d > LONG || J.t > LATE || p.end) done(J);
  }

  /** Can the camera see the ground at x, z? */
  function looking(x, z) {
    const C = S().crowd;
    return Boolean(C && C.canSee && C.canSee(x, z));
  }

  /** One step of pushing something with two wheels to the side, the neighbour walking beside it. */
  function push(J, dt) {
    const { sim } = J.v;
    const { to } = J;
    if (!to) return done(J);
    const gap = Math.hypot(to.x - sim.x, to.z - sim.z);
    const go = Math.min(gap, PACE.push * dt);
    if (gap > 0.02) {
      sim.x += ((to.x - sim.x) / gap) * go;
      sim.z += ((to.z - sim.z) / gap) * go;
      if (gap > 0.6)
        sim.heading = U.dampAngle(sim.heading, Math.atan2(to.x - sim.x, to.z - sim.z), 3, dt);
    }
    sim.speed = go / Math.max(dt, 1e-3);
    G.Vehicles.show(J.v, dt, {});
    if (gap <= 0.02 || J.t > LATE) setDown(J);
  }

  /** The neighbour beside the handlebars, for the crowd's drawing (called with the crowd's kit). */
  function walker() {
    const J = H.job;
    if (!J || J.stage !== "push") return null;
    const at = G.Rig.toWorld(J.v, -0.55, 0, 0.15);
    return { person: J.person, at: { x: at.x, y: J.v.y, z: at.z, heading: J.v.sim.heading } };
  }

  /** The bicycle stands at the side of the road; the neighbour walks on. */
  function setDown(J) {
    const at = walker().at;
    if (S().crowd) G.CrowdWalkers.adopt(S().crowd, J.person.outfit, at.x, at.z);
    G.Vehicles.setDown(J.v);
    finish(J);
  }

  /** Out of sight: it stands in its own parking place again. */
  function done(J) {
    G.Vehicles.bringHome(J.v);
    finish(J);
  }

  /** The end of it. */
  function finish(J) {
    G.Occupants.unregister(J.v);
    H.job = null;
    H.helped += 1;
  }

  /* ------------------------------ every step ------------------------------ */

  /** Whoever sits idle at the wheel gets out first; then the neighbour comes. */
  function help(by) {
    if (G.Vehicles.current() !== by.v) return begin(by);
    G.UI.toast(
      "A kind neighbour will move the " + NOUN[by.v.kind] + " for you. Everybody can pass then!",
    );
    H.next = by;
    return G.Vehicles.press("vehicle:exit");
  }

  /** Look at the road and count. */
  function look(dt, move) {
    const by = waiting();
    const now = { id: by ? by.v.id : null, acting: Boolean(by) && acting(by.v, move) };
    const what = Rule().step(H.count, dt, now);
    if (what === "word") word(by);
    if (what === "help") help(by);
  }

  /** Called every sim step (from Vehicles.update). `move` is the player's stick. */
  function update(dt, move) {
    H.count = H.count || Rule().create();
    const J = H.job;
    if (J) {
      J.t += dt;
      if (J.stage === "drive") drive(J, dt);
      else if (J.stage === "push") push(J, dt);
      else if (J.t > LATE) done(J);
      return;
    }
    if (H.next && !G.Vehicles.mounted()) {
      const by = H.next;
      H.next = null;
      begin(by);
      return;
    }
    H.lookT += dt;
    if (H.lookT < LOOK) return;
    look(H.lookT, move);
    H.lookT = 0;
  }

  /** Test hook: the count, the scene and how often it happened. */
  const debug = () => ({
    count: H.count ? Object.assign({}, H.count) : null,
    stage: H.job ? H.job.stage : null,
    vehicle: H.job ? H.job.v.id : null,
    helped: H.helped,
    words: H.words,
  });

  G.RoadHelp = { update, walker, debug };
})((window.KQ = window.KQ || {}));
