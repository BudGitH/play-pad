/* ============================================================================
 * FILE: bus-ride.js
 * PURPOSE: Ride bus 21 yourself (G.BusRide). At a stop where the bus stands with its doors open, "Bus" walks the hero
 *          to the front door, in, taps the card reader, to a free seat and sits; the doors close, the bus drives the
 *          real road to the next stop (the inside camera looks along the aisle), the doors open, the hero stands up
 *          and walks out of the same front door. A "Skip ride" button puts the bus at the next stop at once.
 * BUSINESS CONTEXT: PLAY-018 ("we should also be able to go into the bus, which will go to the other town").
 *   The hero is held (Player.lock) the whole time; the bus's body is out of the world's colliders while he is aboard.
 *   Routes: westbound Gelam Bay -> town centre -> kampung; eastbound kampung (north side stop) -> town centre ->
 *   Gelam Bay (bus.js `routeOf`); the hero rides one stop at a time.
 * DEPENDENCIES: bus.js (setRider, skipToStop, stopInfo, model), vehicle-rig.js (toWorld), vehicle-occupants.js
 *   (seats), player.js, camera.js, ride-ui.js, audio.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const WALK = 2.0;
  /** Seat cushion top in the bus frame; the reader stands by the front door. */
  const CUSHION = 0.855;
  const READER = { lat: 0.3, z: 3.55 };
  const R = idle();

  /** A fresh state: nothing going on. */
  function idle() {
    return {
      phase: "idle",
      t: 0,
      walk: null,
      seat: null,
      from: null,
      to: null,
      skipped: false,
      sat: 0,
    };
  }

  const bus = () => G.Bus.model();
  const car = () => bus().B.car;
  const floorOf = () => G.Occupants.BUS_FLOOR;
  const NAMES = {
    bus_stop: "the kampung",
    bus_stop_n: "the kampung",
    bus_town: "Town Centre",
    bus_town_n: "Town Centre",
    bus_bay: "Gelam Bay",
    bus_bay_n: "Gelam Bay",
  };

  /** The hero's place in the bus frame: { lat, z } (lat is to the bus's left). */
  function toLocal(c, x, z) {
    const h = c.sim.heading;
    const dx = x - c.sim.x;
    const dz = z - c.sim.z;
    return { lat: dx * Math.cos(h) - dz * Math.sin(h), z: dx * Math.sin(h) + dz * Math.cos(h) };
  }

  /** Put the hero at a bus-frame point; `face` is a heading relative to the bus. */
  function put(lat, z, y, face) {
    const c = car();
    const w = G.Rig.toWorld(c, lat, y, z);
    const P = S().player;
    P.pos.set(w.x, w.y, w.z);
    P.base = w.y;
    if (face !== undefined) P.heading = c.sim.heading + face;
    G.Player.sync(P);
  }

  /** Start walking a list of bus-frame points ({lat, z, y}). */
  function startWalk(pts, pose) {
    const lens = pts.slice(1).map((p, i) => Math.hypot(p.lat - pts[i].lat, p.z - pts[i].z));
    R.walk = { pts, lens, total: lens.reduce((a, b) => a + b, 0), d: 0 };
    G.Player.lock(S().player, null, pose || "walk");
  }

  /** The point `d` metres along a walk, and the way it faces (relative to the bus). */
  function pointAt(w, d) {
    let left = d;
    for (let i = 0; i < w.lens.length; i += 1) {
      if (left <= w.lens[i] || i === w.lens.length - 1) {
        const u = w.lens[i] > 0 ? U.clamp(left / w.lens[i], 0, 1) : 1;
        const a = w.pts[i];
        const b = w.pts[i + 1];
        const face = Math.atan2(b.lat - a.lat, b.z - a.z);
        return {
          lat: U.lerp(a.lat, b.lat, u),
          z: U.lerp(a.z, b.z, u),
          y: U.lerp(a.y, b.y, u),
          face,
        };
      }
      left -= w.lens[i];
    }
    return { lat: 0, z: 0, y: 0, face: 0 };
  }

  /** One step of the current walk; true when the hero has arrived. */
  function stepWalk(dt) {
    const w = R.walk;
    w.d = Math.min(w.total, w.d + WALK * dt);
    const p = pointAt(w, w.d);
    put(p.lat, p.z, p.y, p.face);
    return w.d >= w.total;
  }

  /** The inside shot: from the aisle across to the hero's window seat, so he and the road going by both show. */
  function insideShot() {
    const c = car();
    const side = R.seat && R.seat.x > 0 ? -1 : 1; // the camera looks toward the window the hero sits at
    const yaw = c.sim.heading + (R.seat ? -side * (Math.PI / 2) : 0);
    G.Camera.shot({ target: S().player.pos, yaw, pitch: 0.1, dist: 1.7, lift: 1.1, rate: 6 });
  }

  /** The free seat nearest the front door; it is reserved so nobody else takes it. */
  function pickSeat() {
    const b = bus().B;
    const taken = b.reserved || (b.reserved = []);
    const seats = G.Occupants.seatsOf(car());
    const free = G.Occupants.freeSeats(car(), "bus").filter((i) => taken.indexOf(i) === -1);
    if (!free.length) return null;
    free.sort((i, j) => seats[j].z - seats[i].z);
    taken.push(free[0]);
    return Object.assign({ index: free[0] }, seats[free[0]]);
  }

  /** Walk to the door, in, to the reader. */
  function begin(from, to) {
    const P = S().player.pos;
    const c = car();
    const me = toLocal(c, P.x, P.z);
    const m = bus();
    const f = floorOf();
    R.phase = "door";
    R.from = from;
    R.to = to;
    R.skipped = false;
    R.seat = pickSeat();
    G.Bus.setRider("boarding");
    startWalk([
      { lat: me.lat, z: me.z, y: P.y - c.y },
      { lat: m.OUTSIDE, z: m.DOOR, y: 0 },
      { lat: 1.25, z: m.DOOR, y: f },
      { lat: READER.lat, z: READER.z + 0.1, y: f },
    ]);
  }

  /** The tap and then the walk to the seat. */
  function tap() {
    R.phase = "tap";
    R.t = 0;
    G.Player.lock(S().player, null, "idle");
    G.Audio.play("ding");
    insideShot();
  }

  /** Walk on to the seat. */
  function toSeat() {
    const s = R.seat;
    const f = floorOf();
    R.phase = "seat";
    if (!s) return sit();
    startWalk([
      { lat: READER.lat, z: READER.z + 0.1, y: f },
      { lat: 0, z: READER.z - 0.5, y: f },
      { lat: 0, z: s.z, y: f },
      { lat: s.x, z: s.z, y: f },
    ]);
  }

  /** Sit down: the hero eases onto the cushion. */
  function sit() {
    R.phase = "sit";
    R.t = 0;
    G.Player.lock(S().player, null, "sit");
  }

  const seatY = () => CUSHION - KQ.Figures.seatDrop(S().player.rig);

  /** Where the hero sits (the seat, or the aisle spot when the bus is full). */
  function seatPoint() {
    const s = R.seat;
    return s ? { lat: s.x, z: s.z, face: s.heading } : { lat: 0.1, z: 1.5, face: 0 };
  }

  /** Easing onto the seat, then the bus is let go. */
  function sitStep(dt) {
    R.t += dt;
    const k = U.clamp(R.t / 0.6, 0, 1);
    const p = seatPoint();
    put(p.lat, p.z, U.lerp(floorOf(), seatY(), k), p.face);
    if (k < 1) return;
    R.phase = "wait";
    R.sat = 0;
    G.Bus.setRider("riding");
    G.RideUI.skip(true, "Skip ride to " + NAMES[R.to], () => {
      R.skipped = true;
    });
  }

  /** Aboard: stay in the seat; when the bus has stopped at the end and its doors are open, get out. */
  function rideStep(dt) {
    const p = seatPoint();
    put(p.lat, p.z, seatY(), p.face);
    insideShot();
    R.sat += dt;
    if (R.skipped && R.sat > 0.3) {
      R.skipped = false;
      G.Bus.skipToStop();
    }
    const info = G.Bus.stopInfo();
    if (R.sat > 1.5 && info.here === R.to && info.doors > 0.6) leaveSeat();
  }

  /** Stand up and walk out of the door onto the pavement. */
  function leaveSeat() {
    const m = bus();
    const f = floorOf();
    const p = seatPoint();
    R.phase = "out";
    G.Bus.setRider("boarding");
    G.RideUI.skip(false);
    G.Audio.play("ding");
    startWalk([
      { lat: p.lat, z: p.z, y: seatY() },
      { lat: 0, z: p.z, y: f },
      { lat: 0, z: m.DOOR - 0.6, y: f },
      { lat: 0.8, z: m.DOOR, y: f },
      { lat: 1.25, z: m.DOOR, y: f },
      { lat: m.OUTSIDE, z: m.DOOR, y: 0 },
    ]);
  }

  /** On the pavement: the hero is free, the bus goes on its way. */
  function finish() {
    const P = S().player;
    const to = R.to;
    P.pos.y = S().world.heightAt(P.pos.x, P.pos.z);
    P.base = P.pos.y;
    G.Player.sync(P);
    G.Player.release(P);
    G.Bus.setRider(null);
    G.Camera.clearShot();
    G.Camera.snapBehind(P.heading);
    G.RideUI.skip(false);
    Object.assign(R, idle());
    G.UI.toast("Welcome to " + NAMES[to] + "!", "hint", 2600);
    G.MissionFlow.notify({ type: "take", target: String(to).replace(/_n$/, "") });
  }

  /** Called every frame (from the loop). */
  function update(dt) {
    if (R.phase === "idle") return;
    if (R.phase === "door" && stepWalk(dt)) tap();
    else if (R.phase === "tap" && (R.t += dt) > 0.9) toSeat();
    else if (R.phase === "seat" && stepWalk(dt)) sit();
    else if (R.phase === "sit") sitStep(dt);
    else if (R.phase === "wait") rideStep(dt);
    else if (R.phase === "out" && stepWalk(dt)) finish();
  }

  /** Why the hero cannot ride just now, in a line for a child; null when a ride may start. */
  function whyNot(stopId, info) {
    if (info.here !== stopId || info.doors < 0.6) return "Bus 21 is on its way. Wait at the stop.";
    if (!info.next && stopId === "bus_bay_n")
      return "This bus goes on over the bridge. For the Town Centre, take the bus from across the road.";
    if (!info.next)
      return "This bus goes on out of town. For the Town Centre, take the bus from the stop by the mosque.";
    return null;
  }

  /** Take the bus from stop `stopId` to the next one. */
  function board(stopId) {
    if (R.phase !== "idle") return false;
    const P = S().player;
    if (G.Vehicles.mounted() || G.Mounts.riding() || P.locked || (G.Mrt && G.Mrt.busy())) {
      G.UI.toast("Finish this first, then take the bus.", "hint", 3000);
      return false;
    }
    const info = G.Bus.stopInfo();
    const why = G.Bus.stopInfo().ready
      ? whyNot(stopId, info)
      : "Bus 21 is on its way. Wait at the stop.";
    if (why) {
      G.UI.toast(why, "hint", 3200);
      return false;
    }
    begin(stopId, info.next);
    return true;
  }

  /** The state for the hooks and tests. */
  function debug() {
    const P = S().player.pos;
    const c = G.Bus.model().B.car;
    const me = c ? toLocal(c, P.x, P.z) : { lat: 99, z: 99 };
    const aboard =
      ["tap", "seat", "sit", "wait"].indexOf(R.phase) >= 0 ||
      (R.phase === "door" && Math.abs(me.lat) < 1.3);
    const inside = aboard && Math.abs(me.lat) < 1.3 && Math.abs(me.z) < 5.47 && P.y - c.y > 0.3;
    return {
      phase: R.phase,
      inside,
      from: R.from,
      to: R.to,
      skipped: R.skipped,
      hero: { x: P.x, y: P.y, z: P.z },
      bus: G.Bus.stopInfo(),
    };
  }

  G.BusRide = { board, update, debug, busy: () => R.phase !== "idle" };
})((window.KQ = window.KQ || {}));
