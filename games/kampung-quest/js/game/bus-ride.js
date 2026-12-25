/* ============================================================================
 * FILE: bus-ride.js
 * PURPOSE: Ride bus 21 yourself (G.BusRide). At a stop where the bus stands with its doors open, "Bus" walks the hero
 *          to the front door, in, taps the card reader, to a free seat and sits; the doors close and the bus drives
 *          the real road through all the towns, stop after stop, turning round at both ends of the line. The hero may
 *          stay on as long as he likes. "Ring the bell" makes him get off at the next stop (out of the same front
 *          door); "Pick a town" skips the ride: the bus is there at once.
 * BUSINESS CONTEXT: PLAY-018 ("we should also be able to go into the bus, which will go to the other town").
 *   The hero is held (Player.lock) the whole time; the bus's body is out of the world's colliders while he is aboard.
 *   PLAY-036: the owner asked for the whole line in one ride, a bell to stop, and a choice of town to skip to.
 *   Routes: westbound Pasir Ris -> Gelam Bay -> town centre -> kampung, eastbound the other way (bus.js `routeOf`).
 * DEPENDENCIES: bus.js (setRider, jumpTo, stopInfo, model), vehicle-rig.js (toWorld), vehicle-occupants.js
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
      bell: false,
      moved: false,
      next: null,
      sat: 0,
    };
  }

  const bus = () => G.Bus.model();
  const car = () => bus().B.car;
  /** Seats before this z (m, bus frame) are the front row, behind the box over the front wheels. */
  const FRONT_ROW = 2;
  const floorOf = () => G.Occupants.BUS_FLOOR;
  /** The towns of the line from west to east, by their stop (the north side's stop has "_n" behind it). */
  const TOWNS = {
    bus_stop: "Kampung",
    bus_town: "Town Centre",
    bus_bay: "Gelam Bay",
    bus_pasir: "Pasir Ris",
    bus_483: "Block 483",
  };
  const townOf = (id) => String(id).replace(/_n$/, "");
  const nameOf = (id) => TOWNS[townOf(id)] || "the next stop";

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

  /** In his seat: the view along the window beside him; `cut` = jump there. */
  const seatShot = (cut) => G.CamScene.seat(car().sim.heading, R.seat || { x: 1 }, cut);

  /** The bus itself, for the scenic view. */
  const place = () => ({ x: car().sim.x, y: car().y, z: car().sim.z, heading: car().sim.heading });

  /** On his feet in the bus: from farther back in the aisle, with the driver's end behind him. */
  function aisleShot() {
    G.Camera.shot({
      target: S().player.pos,
      yaw: car().sim.heading,
      pitch: 0.12,
      dist: 1.6,
      lift: 0.72,
      minDist: 1.8,
      rate: 8,
      cut: true,
      follow: true,
      open: true,
    });
  }

  /** At the door: from the pavement, so one sees him get in and out. */
  function doorShot(cut) {
    const yaw = car().sim.heading - Math.PI / 2 + 0.5;
    const near = G.CamScene.NEAR;
    G.Camera.shot({ target: S().player.pos, yaw, pitch: 0.2, dist: 3.6, lift: 0.9, rate: 4, cut, open: true, near }); // prettier-ignore
  }

  /** The free seat nearest the front door; it is reserved so nobody else takes it. */
  function pickSeat() {
    const b = bus().B;
    const taken = b.reserved || (b.reserved = []);
    const seats = G.Occupants.seatsOf(car());
    const free = G.Occupants.freeSeats(car(), "bus").filter((i) => taken.indexOf(i) === -1);
    if (!free.length) return null;
    const row = (i) => (seats[i].z > FRONT_ROW ? -99 : seats[i].z); // the front row last: it looks at a wall
    const inFront = (i, j) => row(j) - row(i);
    const byWindow = (i, j) => Math.abs(seats[j].x) - Math.abs(seats[i].x);
    free.sort((i, j) => inFront(i, j) || byWindow(i, j)); // far forward, by the window
    taken.push(free[0]);
    return Object.assign({ index: free[0] }, seats[free[0]]);
  }

  /** Walk to the door, in, to the reader. */
  function begin(from) {
    const P = S().player.pos;
    const c = car();
    const me = toLocal(c, P.x, P.z);
    const m = bus();
    const f = floorOf();
    R.phase = "door";
    R.from = from;
    R.seat = pickSeat();
    G.Bus.setRider("boarding");
    startWalk([
      { lat: me.lat, z: me.z, y: P.y - c.y },
      { lat: m.OUTSIDE, z: m.DOOR, y: 0 },
      { lat: 1.25, z: m.DOOR, y: f },
      { lat: READER.lat, z: READER.z + 0.1, y: f },
    ]);
    doorShot(false);
  }

  /** The tap and then the walk to the seat. */
  function tap() {
    R.phase = "tap";
    R.t = 0;
    G.Player.lock(S().player, null, "idle");
    G.Audio.play("ding");
    aisleShot();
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
    seatShot(true);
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
    buttons();
    G.Scenic.offer({ at: place, length: 18 });
    G.UI.toast("Enjoy the ride! Ring the bell when you want to get off.", "hint", 3600);
  }

  /** The two buttons of the ride: the bell and the list of towns. */
  function buttons() {
    const bell = R.bell
      ? { word: "🔔 Stopping", line: "The bus will stop at the next stop", lit: true, fn: () => {} }
      : { word: "🔔 Ring the bell", line: "Ring the bell to get off at the next stop", fn: ring };
    G.RideUI.bar([
      bell,
      { word: "⏩ Pick a town", line: "Skip the ride and pick a town", fn: pick },
    ]);
  }

  /** The bell: the bus stops at the next stop and the hero gets off there (at once when it stands at one). */
  function ring() {
    if (R.phase !== "wait" || R.bell) return;
    R.bell = true;
    G.Audio.play("ding");
    const at = G.Bus.stopInfo();
    const id = R.moved && at.here ? at.here : at.heading || at.next;
    G.UI.toast(id ? "Ding! Stopping at " + nameOf(id) + "." : "Ding! Stopping at the next stop.", "good", 2800); // prettier-ignore
    buttons();
  }

  /** The towns one can skip to. */
  function pick() {
    const info = G.Bus.stopInfo();
    const list = Object.keys(TOWNS)
      .filter((id) => id !== townOf(info.here || (R.moved ? "" : R.from)))
      .map((id) => ({ word: TOWNS[id], line: "Go to " + TOWNS[id] + " now", fn: () => jump(id) }));
    G.RideUI.bar(list.concat({ word: "Stay on", line: "Stay on the bus", fn: buttons }));
  }

  /** Skip the ride: the bus is at that town's stop now, and the hero gets off. */
  function jump(id) {
    if (R.phase !== "wait") return;
    G.RideUI.curtain();
    G.Bus.jumpTo(id);
    Object.assign(R, { bell: true, moved: true });
    buttons();
  }

  /** Say the next stop once the bus is on its way to it; at the end of the line it turns round. */
  function announce(info) {
    if (info.state !== "drive") return;
    if (!R.moved) R.moved = true;
    const next = info.heading || "turn";
    if (next === R.next) return;
    R.next = next;
    if (next !== "turn") G.UI.toast("Next stop: " + nameOf(next), "hint", 2600);
    else if (!R.bell) G.UI.toast("End of the line. The bus turns round here.", "hint", 3000);
  }

  /** Aboard: stay in the seat; once the bell has been rung and the bus stands with its doors open, get out. */
  function rideStep(dt) {
    const p = seatPoint();
    put(p.lat, p.z, seatY(), p.face);
    seatShot(false);
    R.sat += dt;
    const info = G.Bus.stopInfo();
    announce(info);
    if (R.bell && R.moved && info.here && info.doors > 0.6) leaveSeat(info.here);
  }

  /** Stand up and walk out of the door onto the pavement. */
  function leaveSeat(at) {
    const m = bus();
    R.to = at;
    const f = floorOf();
    const p = seatPoint();
    R.phase = "out";
    G.Scenic.end();
    G.Bus.setRider("boarding");
    G.RideUI.bar(null);
    G.Audio.play("ding");
    startWalk([
      { lat: p.lat, z: p.z, y: seatY() },
      { lat: 0, z: p.z, y: f },
      { lat: 0, z: m.DOOR - 0.6, y: f },
      { lat: 0.8, z: m.DOOR, y: f },
      { lat: 1.25, z: m.DOOR, y: f },
      { lat: m.OUTSIDE, z: m.DOOR, y: 0 },
    ]);
    aisleShot();
    R.outside = false;
  }

  /** On the way out: on the step the view changes to the pavement. True when he stands on it. */
  function outStep(dt) {
    const done = stepWalk(dt);
    const P = S().player.pos;
    if (R.outside || toLocal(car(), P.x, P.z).lat < 1) return done;
    R.outside = true;
    doorShot(true);
    return done;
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
    G.Camera.clearShot(); // he comes towards the camera, which stays where there is room: behind him stands the bus
    G.RideUI.bar(null);
    Object.assign(R, idle());
    G.UI.toast("Welcome to " + (townOf(to) === "bus_stop" ? "the kampung" : nameOf(to)) + "!", "hint", 2600); // prettier-ignore
    G.MissionFlow.notify({ type: "take", target: townOf(to) });
  }

  /** Called every frame (from the loop). */
  function update(dt) {
    if (R.phase === "idle") return;
    if (R.phase === "door" && stepWalk(dt)) tap();
    else if (R.phase === "tap" && (R.t += dt) > 0.9) toSeat();
    else if (R.phase === "seat" && stepWalk(dt)) sit();
    else if (R.phase === "sit") sitStep(dt);
    else if (R.phase === "wait") rideStep(dt);
    else if (R.phase === "out" && outStep(dt)) finish();
  }

  /** Take the bus at stop `stopId`: it serves every town, whichever way it is going. */
  function board(stopId) {
    if (R.phase !== "idle") return false;
    const P = S().player;
    if (G.Vehicles.mounted() || G.Mounts.riding() || P.locked || (G.Mrt && G.Mrt.busy())) {
      G.UI.toast("Finish this first, then take the bus.", "hint", 3000);
      return false;
    }
    const info = G.Bus.stopInfo();
    if (!info.ready || info.here !== stopId || info.doors < 0.6) {
      if (G.Bus.call(stopId)) G.RideUI.curtain(); // nobody waits long: it comes round the corner
      G.UI.toast("Bus 21 is coming!", "hint", 2600);
      return false;
    }
    begin(stopId);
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
      bell: R.bell,
      hero: { x: P.x, y: P.y, z: P.z },
      bus: G.Bus.stopInfo(),
    };
  }

  G.BusRide = { board, update, debug, busy: () => R.phase !== "idle" };
})((window.KQ = window.KQ || {}));
